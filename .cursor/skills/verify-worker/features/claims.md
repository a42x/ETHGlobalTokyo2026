# Claims

## Sub-features

- `POST /benefit-office/v1/claims` creates a claim and returns the challenge the wallet proves: `claimHash`, `nonce`, `referenceTime`, `expiresAt`.
- `GET /benefit-office/v1/claims/:id` reads it back, including `status` and the challenge.
- The challenge is bound to this benefit, this wallet and this office, and expires 900 seconds after `referenceTime`.
- A claim whose `expires_at` has passed reads back as `expired`.

## How to get to it (user POV)

The user agrees to prove their age; the mini app calls `create_claim`, then `get_claim` while the proof is being made or after a payout.

## Driving it with curl

```sh
curl -sS -X POST http://127.0.0.1:8899/benefit-office/v1/claims \
  -H 'content-type: application/json' \
  -d '{"benefit_id":"youth-support-2026","wallet_address":"0x1111111111111111111111111111111111111111"}'

curl -sS http://127.0.0.1:8899/benefit-office/v1/claims/<id>
```

Proves it works: `HTTP 201`, `status: "pending_proof"`, `claim.type` `age_over` with `minAge: 20`, `challenge.expiresAt - challenge.referenceTime == 900`, an `id` starting `clm_`, then `HTTP 200` on the read-back with the same challenge.

Refusals to check too:

```sh
curl -sS -X POST http://127.0.0.1:8899/benefit-office/v1/claims \
  -H 'content-type: application/json' -d '{"benefit_id":"senior-2026","wallet_address":"0x1111111111111111111111111111111111111111"}'
```

`HTTP 400 BENEFIT_UNSUPPORTED`, `welcome-2026` the same, an unknown id `HTTP 404 BENEFIT_NOT_FOUND`.

## Gotchas

- `wallet_address` must be a checksum-valid or all-lowercase address; the route returns `400 INVALID_REQUEST` otherwise.
- With `BENEFIT_OFFICE_ADDRESS` set, creating a claim reads the chain first and answers `409 CLAIM_ALREADY_PAID` if this wallet was already paid. That read is a public Amoy RPC call, so it can be slow.
- `expires_at` is computed from the Worker clock; to see `expired` you have to wait 900 seconds or move the clock in a test. `worker/test/claims.test.ts` does the latter.
