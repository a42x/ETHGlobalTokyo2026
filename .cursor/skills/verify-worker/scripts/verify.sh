#!/usr/bin/env bash
# Drives the benefit-office Worker over HTTP and writes every response to evidence/.
# Usage: scripts/verify.sh [port]   (default port 8899)
# Run `npm ci` in worker/ once before the first run.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
worker="$(cd "$here/../../.." && pwd)/worker"
port="${1:-8899}"
base="http://127.0.0.1:$port"
stamp="$(date +%Y%m%d-%H%M%S)"
out="$here/evidence/$stamp"
body="/tmp/verify-worker-body.$$"
mkdir -p "$out"

cd "$worker"
npx wrangler d1 migrations apply benefit-office --local > "$out/00-migrate.txt" 2>&1
npx wrangler dev --port "$port" --local > "$out/01-wrangler.log" 2>&1 &
pid=$!
cleanup() {
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  rm -f "$body"
}
trap cleanup EXIT

up=0
for _ in $(seq 1 60); do
  if curl -fsS -m 1 "$base/health" > /dev/null 2>&1; then up=1; break; fi
  sleep 0.5
done
if [ "$up" -ne 1 ]; then
  echo "wrangler dev did not answer $base/health within 30s; see $out/01-wrangler.log" >&2
  exit 1
fi

say() { printf '%s\n' "--- $1" >> "$out/02-drive.txt"; }

# call METHOD PATH EXPECTED_STATUS [JSON_BODY]
# Writes the exchange to 02-drive.txt, prints the body, and exits nonzero unless the
# status is EXPECTED_STATUS, so a route that regresses to 5xx fails the run.
call() {
  local method="$1" path="$2" want="$3" data="${4:-}"
  printf '\n$ %s %s\n' "$method" "$path" >> "$out/02-drive.txt"
  local args=(-sS -m 30 -o "$body" -w '%{http_code}' -X "$method" "$base$path")
  if [ -n "$data" ]; then args+=(-H 'content-type: application/json' -d "$data"); fi
  local code
  code=$(curl "${args[@]}") || { echo "curl failed: $method $path" >&2; exit 1; }
  printf 'HTTP %s\n' "$code" >> "$out/02-drive.txt"
  cat "$body" >> "$out/02-drive.txt"
  echo >> "$out/02-drive.txt"
  cat "$body"
  printf '\n'
  if [ "$code" != "$want" ]; then
    echo "expected HTTP $want from $method $path, got $code" >&2
    exit 1
  fi
}

say "health"
call GET /health 200
say "benefits in Japanese"
call GET /benefit-office/v1/benefits 200
say "benefits in English"
call GET "/benefit-office/v1/benefits?lang=en" 200
say "create a claim for a wallet"
claim=$(call POST /benefit-office/v1/claims 201 '{"benefit_id":"youth-support-2026","wallet_address":"0x1111111111111111111111111111111111111111"}')
id=$(printf '%s' "$claim" | sed -n 's/.*"id":"\(clm_[^"]*\)".*/\1/p')
if [ -z "$id" ]; then
  echo "POST /claims returned no claim id (the wallet may already be paid); see $out/02-drive.txt" >&2
  exit 1
fi
say "read the claim back (expect pending_proof and a 900 second challenge)"
call GET "/benefit-office/v1/claims/$id" 200
say "submit a malformed proof (expect 400 INVALID_PROOF_FORMAT)"
call POST "/benefit-office/v1/claims/$id/proof" 400 '{"proof_type":"groth16","proof":"0x12"}'
say "submit the fixture proof, which is bound to another claim (expect 403 PROOF_REJECTED)"
proof="$(tr -d '\n' < "$worker/test/fixtures/proof.hex")"
case "$proof" in 0x*) ;; *) proof="0x$proof" ;; esac
call POST "/benefit-office/v1/claims/$id/proof" 403 "{\"proof_type\":\"groth16\",\"proof\":\"$proof\",\"root_key_hash\":\"0xa5fad04a2d6cbb52ce03a55106a6e23be4fa4a771bb0bf81401833afc410b15e\",\"public_inputs\":[\"1\",\"2\",\"3\",\"4\",\"5\",\"6\",\"7\",\"8\"]}"
say "chain read: is this wallet eligible (expect amount 500 and claimable)"
call GET "/benefit-office/v1/onchain/eligibility?benefit_id=youth-support-2026&wallet_address=0x1111111111111111111111111111111111111111" 200
say "chain read for a claim with no payout (expect tx_hash null)"
call GET "/benefit-office/v1/claims/$id/onchain" 200
say "agent route without an API key (expect 503 AGENT_UNAVAILABLE)"
call POST /agent/v1/messages 503 '{"messages":[{"role":"user","content":"hi"}],"wallet_address":"0x1111111111111111111111111111111111111111"}'

echo "evidence: $out"
