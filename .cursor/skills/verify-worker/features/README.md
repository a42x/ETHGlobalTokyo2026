# Features of the benefit-office Worker

One file per user-facing route group. Each answers what the feature is, how to reach it, how to drive it, and what proves it works. Drive them with `../scripts/verify.sh` or with the `curl` calls each file shows.

| Feature | Routes | File |
| --- | --- | --- |
| Benefit list | `GET /benefit-office/v1/benefits` | [benefits.md](benefits.md) |
| Claims | `POST /benefit-office/v1/claims`, `GET /benefit-office/v1/claims/:id` | [claims.md](claims.md) |
| Proof submission and payout | `POST /benefit-office/v1/claims/:id/proof` | [proof.md](proof.md) |
| Chain reads | `GET /benefit-office/v1/onchain/eligibility`, `GET /benefit-office/v1/claims/:id/onchain` | [onchain.md](onchain.md) |
| Agent proxy | `POST /agent/v1/messages` | [agent.md](agent.md) |
