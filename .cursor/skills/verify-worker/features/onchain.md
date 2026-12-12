# Chain reads

## Sub-features

- `GET /benefit-office/v1/onchain/eligibility?benefit_id=...&wallet_address=...` reads the office's registered amount, its JPYC balance, and whether this wallet was already paid.
- `GET /benefit-office/v1/claims/:id/onchain` reads the payout transaction's receipt and its JPYC `Transfer` log and answers `confirmed`.
- Both answer `503 CHAIN_UNAVAILABLE` when `BENEFIT_OFFICE_ADDRESS` is unset.

## How to get to it (user POV)

The agent calls `check_eligibility` before reading a card, and `verify_payment` after a payout, so the user hears "the office sent you 500 JPYC" only when the chain says so.

## Driving it with curl

```sh
curl -sS "http://127.0.0.1:8899/benefit-office/v1/onchain/eligibility?benefit_id=youth-support-2026&wallet_address=0x1111111111111111111111111111111111111111"
curl -sS http://127.0.0.1:8899/benefit-office/v1/claims/<id>/onchain
```

Proves it works: the first is `HTTP 200` with `amount: "500"`, `already_received: false` and `claimable` equal to `funded` when nothing has been paid yet; the second is `HTTP 200` with `tx_hash: null` and `confirmed: false` before any payout.

## Gotchas

- These routes need the public Amoy RPC, so they are the slowest and the most likely to answer `502 CHAIN_UNAVAILABLE` when the network is unhappy. That is a real answer, not a bug in your change.
- `claimable` is `funded` and not `already_received`, so it is `false` on an already-paid wallet even while `funded` stays `true`.
- `already_received` is true on the deployed office for wallets used in the demo; use a fresh address if you want `false`.
- The Worker only offers `check_eligibility` and `verify_payment` to the model when `AGENT_ONCHAIN_TOOLS` is `"true"`.
