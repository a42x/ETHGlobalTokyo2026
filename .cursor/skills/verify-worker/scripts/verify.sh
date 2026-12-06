#!/usr/bin/env bash
# Drives the benefit-office Worker over HTTP and writes every response to evidence/.
# Usage: scripts/verify.sh [port]   (default port 8899)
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

for _ in $(seq 1 60); do
  if curl -fsS -m 1 "$base/health" > /dev/null 2>&1; then break; fi
  sleep 0.5
done

say() { printf '%s\n' "--- $1" >> "$out/02-drive.txt"; }
call() {
  printf '\n$ %s %s\n' "$1" "$2" >> "$out/02-drive.txt"
  local args=(-sS -m 15 -o "$body" -w 'HTTP %{http_code}\n' -X "$1" "$base$2")
  if [ -n "${3:-}" ]; then args+=(-H 'content-type: application/json' -d "$3"); fi
  curl "${args[@]}" >> "$out/02-drive.txt"
  cat "$body" >> "$out/02-drive.txt"
  echo >> "$out/02-drive.txt"
  cat "$body"
  printf '\n'
}

say "health"
call GET /health
say "benefits in Japanese"
call GET /benefit-office/v1/benefits
say "benefits in English"
call GET "/benefit-office/v1/benefits?lang=en"
say "create a claim for a wallet"
claim=$(call POST /benefit-office/v1/claims '{"benefit_id":"youth-support-2026","wallet_address":"0x1111111111111111111111111111111111111111"}')
id=$(printf '%s' "$claim" | sed -n 's/.*"id":"\(clm_[^"]*\)".*/\1/p')
say "read the claim back (expect pending_proof and a 900 second challenge)"
call GET "/benefit-office/v1/claims/$id"
say "submit a malformed proof (expect 400 INVALID_PROOF_FORMAT)"
call POST "/benefit-office/v1/claims/$id/proof" '{"proof_type":"groth16","proof":"0x12"}'
say "submit the fixture proof, which is bound to another claim (expect 403 PROOF_REJECTED)"
proof="$(tr -d '\n' < "$worker/test/fixtures/proof.hex")"
case "$proof" in 0x*) ;; *) proof="0x$proof" ;; esac
call POST "/benefit-office/v1/claims/$id/proof" "{\"proof_type\":\"groth16\",\"proof\":\"$proof\",\"root_key_hash\":\"0xa5fad04a2d6cbb52ce03a55106a6e23be4fa4a771bb0bf81401833afc410b15e\",\"public_inputs\":[\"1\",\"2\",\"3\",\"4\",\"5\",\"6\",\"7\",\"8\"]}"
say "chain read for a claim with no payout (expect tx_hash null)"
call GET "/benefit-office/v1/claims/$id/onchain"
say "agent route without an API key (expect 503 AGENT_UNAVAILABLE)"
call POST /agent/v1/messages '{"messages":[{"role":"user","content":"hi"}],"wallet_address":"0x1111111111111111111111111111111111111111"}'

echo "evidence: $out"
