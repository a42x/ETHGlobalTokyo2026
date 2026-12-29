# Proof submission and payout

## Sub-features

- `POST /benefit-office/v1/claims/:id/proof` takes a Groth16 proof plus `root_key_hash` and eight `public_inputs`.
- The route checks the inputs against the claim before it calls the gate, then asks `BenefitAgeGate` on Amoy, then sends `BenefitOffice.claim()` from the operator key.
- `paid` carries `tx_hash`, `amount`, `token_symbol` and `explorer_url`; `verifying` (202) means the payout went out but the receipt did not arrive inside `receiptWaitMs`, so it settles in the background. A claim that is already `verifying` answers 202 too, which is what makes a second submission safe.
- Every failure carries an `error.code` the agent explains: `INVALID_PROOF_FORMAT`, `PROOF_REJECTED`, `VERIFIER_UNAVAILABLE`, `CLAIM_EXPIRED`, `CLAIM_ALREADY_PAID`, `OPERATOR_FUNDS_LOW`, `OFFICE_FUNDS_LOW`, `PAYOUT_MISCONFIGURED`, `PAYOUT_FAILED`.

## How to get to it (user POV)

After the phone builds the proof, the mini app calls `submit_proof`. The user sees either the amount and the transaction, or a sentence explaining why not.

## Driving it with curl

The fixture proof is bound to the claim it was made for, so against a freshly created claim it is refused. That refusal is the cheap check:

```sh
id=<claim id from POST /claims>
proof=$(tr -d '\n' < zk-age-verifier/fixtures/synthetic/proof.hex)
curl -sS -X POST "http://127.0.0.1:8899/benefit-office/v1/claims/$id/proof" \
  -H 'content-type: application/json' \
  -d "{\"proof_type\":\"groth16\",\"proof\":\"$proof\",\"root_key_hash\":\"0xa5fad04a2d6cbb52ce03a55106a6e23be4fa4a771bb0bf81401833afc410b15e\",\"public_inputs\":[\"1\",\"2\",\"3\",\"4\",\"5\",\"6\",\"7\",\"8\"]}"

curl -sS -X POST "http://127.0.0.1:8899/benefit-office/v1/claims/$id/proof" \
  -H 'content-type: application/json' -d '{"proof_type":"groth16","proof":"0x12"}'
```

Proves it works: the first is `HTTP 403 PROOF_REJECTED` with `public_inputs do not match this claim`, and the claim stays `pending_proof`; the second is `HTTP 400 INVALID_PROOF_FORMAT`.

## Gotchas

- `zk-age-verifier/fixtures/synthetic/proof.hex` already starts with `0x`; do not prefix it twice.
- A `paid` answer needs an operator key with POL and a proof whose inputs match this claim's challenge, so it is not reachable from a fresh local claim. `worker/test/claims.test.ts` covers it with a mock verifier and payout, and `worker/test/verify.test.ts` proves the real gate accepts the fixture inside its time window.
- `proof` must be 384 bytes and `root_key_hash` 32; the route rejects anything else as `INVALID_PROOF_FORMAT` before touching the chain.
