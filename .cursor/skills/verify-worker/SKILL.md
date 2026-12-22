---
name: verify-worker
description: Prove the benefit-office Worker answers correctly through its real HTTP API on a local `wrangler dev` instance, with local D1. Use after editing anything under worker/src or worker/migrations, or before claiming the API behaves a certain way. Local only: it never deploys and never needs a secret.
---

# Verify the benefit-office Worker

The Worker is the product surface: the agent mini app and MynaWallet call it over HTTP. Prove a change by driving those routes, not by calling `createApp` from a test.

## Launch

From the repo root:

```sh
cd worker
npm ci
npx wrangler d1 migrations apply benefit-office --local   # local D1 only, writes worker/.wrangler/
npx wrangler dev --port 8899 --local
```

`--local` keeps it on miniflare. No Cloudflare login and no `.dev.vars` are needed for the routes below; without `OPERATOR_PRIVATE_KEY` the Worker refuses to pay, which is itself observable. Ready when `GET /health` answers `{"ok":true}`.

## Doctor

One read-only check before driving:

```sh
curl -sS http://127.0.0.1:8899/health
curl -sS http://127.0.0.1:8899/benefit-office/v1/benefits | head -c 400
```

If `/health` is silent, the port belongs to something else or `wrangler dev` failed to boot: read its log, not the responses. `chain_id` must be `80002`.

## Drive

`scripts/verify.sh [port]` does the whole run: it applies migrations, starts `wrangler dev` on the port, drives the routes listed in `features/`, writes the responses to `evidence/<timestamp>/02-drive.txt`, and kills only the process it started. Invocation from the repo root:

```sh
.cursor/skills/verify-worker/scripts/verify.sh 8899
```

It drives every route in `features/`: `/health`, `/benefits` in both languages, `POST /claims`, `GET /claims/:id`, two proof submissions (one malformed, one bound to another claim), `GET /onchain/eligibility`, `GET /claims/:id/onchain`, and `POST /agent/v1/messages` without a key. Each call is plain `curl`; copy them out of the script when you need one route on its own.

The script fails instead of writing a passing-looking evidence file when `wrangler dev` never answers, when a route's status is not the one listed in `features/`, when a response body stops matching what `features/` says it proves, or when `POST /claims` returns no claim id.

## Evidence

- Every response body plus its status code lands in `evidence/<timestamp>/02-drive.txt`, the migration output in `00-migrate.txt`, the Worker log in `01-wrangler.log`.
- A proof is the status code and the body for the path a user takes: create a claim, read it back, submit a proof, read the chain. A run that only shows `/health` proves nothing.
- Assert on the codes the codebase returns (`INVALID_PROOF_FORMAT`, `PROOF_REJECTED`, `CLAIM_EXPIRED`, `AGENT_UNAVAILABLE`), not on prose in `message`.
- A paid claim needs a real Groth16 proof bound to that claim's `challenge` and an operator key with POL, so the fixture proof in `worker/test/fixtures/proof.hex` is bound to another claim and comes back `403 PROOF_REJECTED`. That is the expected result here; `worker/test/claims.test.ts` covers the paid path with a mock verifier and payout.
- `evidence/` is git-ignored scratch. Keep the run you are reporting on until the report is written.

## Cleanup

`scripts/verify.sh` kills the `wrangler dev` it started (by PID, on exit) and leaves `worker/.wrangler/` (git-ignored local D1 state) alone. If you started `wrangler dev` by hand, kill that PID. Never kill by process name: `workerd` may belong to another project. Old `evidence/<timestamp>/` directories are scratch you can delete.
