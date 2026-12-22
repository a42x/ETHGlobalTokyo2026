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
  {
    printf 'HTTP %s\n' "$code"
    cat "$body"
    echo
  } >> "$out/02-drive.txt"
  cat "$body"
  printf '\n'
  if [ "$code" != "$want" ]; then
    echo "expected HTTP $want from $method $path, got $code" >&2
    exit 1
  fi
}

# expect_body WHAT EXPR
# Evaluates EXPR with the last response body parsed as `b` and exits nonzero unless it
# is truthy, so a body that stops matching features/ fails the run instead of passing.
expect_body() {
  local what="$1" expr="$2"
  if ! node -e '
    const fs = require("node:fs");
    const b = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    if (!eval(process.argv[2])) process.exit(1);
  ' "$body" "$expr"; then
    echo "response body does not prove: $what" >&2
    exit 1
  fi
}

say "health"
call GET /health 200
say "benefits in Japanese"
call GET /benefit-office/v1/benefits 200
expect_body "three Japanese benefits on chain 80002" 'b.data.items.length === 3 && b.data.items.every((i) => i.chain_id === 80002) && b.data.items.map((i) => i.name).join(",") === "若者応援給付,ウェルカム給付,シニア給付"'
benefits_ja=$(cat "$body")
say "benefits in English"
call GET "/benefit-office/v1/benefits?lang=en" 200
expect_body "three English benefits on chain 80002" 'b.data.items.length === 3 && b.data.items.every((i) => i.chain_id === 80002) && b.data.items.map((i) => i.name).join(",") === "Youth Support Benefit,Welcome Benefit,Senior Benefit"'
BENEFITS_JA="$benefits_ja" expect_body "English keeps the Japanese id, amount, requirements and status" '(() => { const ja = JSON.parse(process.env.BENEFITS_JA).data.items; return b.data.items.every((item, i) => item.id === ja[i].id && item.amount === ja[i].amount && JSON.stringify(item.requirements) === JSON.stringify(ja[i].requirements) && item.status === ja[i].status); })()'
say "create a claim for a wallet"
claim=$(call POST /benefit-office/v1/claims 201 '{"benefit_id":"youth-support-2026","wallet_address":"0x1111111111111111111111111111111111111111"}')
id=$(printf '%s' "$claim" | sed -n 's/.*"id":"\(clm_[^"]*\)".*/\1/p')
if [ -z "$id" ]; then
  echo "POST /claims returned no claim id (the wallet may already be paid); see $out/02-drive.txt" >&2
  exit 1
fi
expect_body "a pending claim whose challenge lasts 900 seconds for age 20" 'b.data.status === "pending_proof" && b.data.claim.type === "age_over" && b.data.claim.minAge === 20 && b.data.challenge.expiresAt - b.data.challenge.referenceTime === 900 && b.data.id.startsWith("clm_")'
say "read the claim back (expect pending_proof and a 900 second challenge)"
call GET "/benefit-office/v1/claims/$id" 200
CLAIM_ID="$id" CLAIM_JSON="$claim" expect_body "the read-back has the same challenge and stays pending_proof" 'b.data.id === process.env.CLAIM_ID && b.data.status === "pending_proof" && JSON.stringify(b.data.challenge) === JSON.stringify(JSON.parse(process.env.CLAIM_JSON).data.challenge)'
say "refuse a benefit the demo cannot pay"
call POST /benefit-office/v1/claims 400 '{"benefit_id":"senior-2026","wallet_address":"0x1111111111111111111111111111111111111111"}'
expect_body "senior-2026 is refused as BENEFIT_UNSUPPORTED" 'b.error.code === "BENEFIT_UNSUPPORTED"'
call POST /benefit-office/v1/claims 400 '{"benefit_id":"welcome-2026","wallet_address":"0x1111111111111111111111111111111111111111"}'
expect_body "welcome-2026 is refused as BENEFIT_UNSUPPORTED" 'b.error.code === "BENEFIT_UNSUPPORTED"'
say "refuse an unknown benefit"
call POST /benefit-office/v1/claims 404 '{"benefit_id":"no-such-benefit","wallet_address":"0x1111111111111111111111111111111111111111"}'
expect_body "an unknown benefit is refused as BENEFIT_NOT_FOUND" 'b.error.code === "BENEFIT_NOT_FOUND"'
say "submit a malformed proof (expect 400 INVALID_PROOF_FORMAT)"
call POST "/benefit-office/v1/claims/$id/proof" 400 '{"proof_type":"groth16","proof":"0x12"}'
expect_body "a malformed proof is refused as INVALID_PROOF_FORMAT" 'b.error.code === "INVALID_PROOF_FORMAT"'
say "submit the fixture proof, which is bound to another claim (expect 403 PROOF_REJECTED)"
proof="$(tr -d '\n' < "$worker/test/fixtures/proof.hex")"
case "$proof" in 0x*) ;; *) proof="0x$proof" ;; esac
call POST "/benefit-office/v1/claims/$id/proof" 403 "{\"proof_type\":\"groth16\",\"proof\":\"$proof\",\"root_key_hash\":\"0xa5fad04a2d6cbb52ce03a55106a6e23be4fa4a771bb0bf81401833afc410b15e\",\"public_inputs\":[\"1\",\"2\",\"3\",\"4\",\"5\",\"6\",\"7\",\"8\"]}"
expect_body "the fixture proof is refused as PROOF_REJECTED" 'b.error.code === "PROOF_REJECTED"'
say "the rejected proof leaves the claim pending"
call GET "/benefit-office/v1/claims/$id" 200
expect_body "a rejected proof leaves the claim pending_proof" 'b.data.status === "pending_proof"'
say "chain read: is this wallet eligible (expect amount 500 and claimable)"
call GET "/benefit-office/v1/onchain/eligibility?benefit_id=youth-support-2026&wallet_address=0x1111111111111111111111111111111111111111" 200
expect_body "an unpaid wallet is eligible for 500 with claimable equal to funded" 'b.data.amount === "500" && b.data.already_received === false && b.data.claimable === b.data.funded'
say "chain read for a claim with no payout (expect tx_hash null)"
call GET "/benefit-office/v1/claims/$id/onchain" 200
expect_body "a claim with no payout has tx_hash null and confirmed false" 'b.data.tx_hash === null && b.data.confirmed === false'
say "agent route without an API key (expect 503 AGENT_UNAVAILABLE)"
call POST /agent/v1/messages 503 '{"messages":[{"role":"user","content":"hi"}],"wallet_address":"0x1111111111111111111111111111111111111111"}'
expect_body "the agent route without a key answers AGENT_UNAVAILABLE" 'b.error.code === "AGENT_UNAVAILABLE"'

echo "evidence: $out"
