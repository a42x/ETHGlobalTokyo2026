import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./verify-skill-statuses.mjs";

const features = [
  {
    file: "features/claims.md",
    text: `Proves it works: \`HTTP 201\`, then \`HTTP 200\` on the read-back.

Refusals to check too:

\`\`\`sh
curl -sS -X POST http://127.0.0.1:8899/benefit-office/v1/claims -d '{"benefit_id":"senior-2026"}'
\`\`\`

\`HTTP 400 BENEFIT_UNSUPPORTED\`.

## Gotchas

A paid wallet gets \`HTTP 409 CLAIM_ALREADY_PAID\`.
`,
  },
];

test("calls that assert a status a feature doc promises are not reported", () => {
  const script = `call POST /benefit-office/v1/claims 201 '{"benefit_id":"youth-support-2026"}'
claim=$(call POST /benefit-office/v1/claims 400 '{"benefit_id":"senior-2026"}')
call GET "/benefit-office/v1/claims/$id" 200
`;
  assert.deepEqual(check({ features, script }), []);
});

test("a call with no expected status is reported", () => {
  const script = `call GET /benefit-office/v1/benefits
`;
  assert.deepEqual(check({ features, script }), [
    "scripts/verify.sh calls GET /benefit-office/v1/benefits with no expected status: pass the HTTP status the feature doc promises",
  ]);
});

test("a status the feature docs never promise is reported", () => {
  const script = `call POST /benefit-office/v1/claims 409 '{"benefit_id":"youth-support-2026"}'
`;
  assert.deepEqual(check({ features, script }), [
    "scripts/verify.sh expects HTTP 409 from POST /benefit-office/v1/claims, but no feature doc promises it: add it to the feature's Proves it works, or fix the call",
  ]);
});

test("statuses inside a fenced curl block or after the Proves paragraph are not promises", () => {
  const script = `call POST /benefit-office/v1/claims 409 '{"benefit_id":"youth-support-2026"}'
`;
  const docs = [
    {
      file: "features/agent.md",
      text: `Proves it works: \`HTTP 200\`.

With a key, a malformed body answers \`HTTP 409 INVALID_REQUEST\`.

\`\`\`sh
curl http://127.0.0.1:8899/x   # HTTP 409
\`\`\`
`,
    },
  ];
  assert.deepEqual(check({ features: docs, script }), [
    "scripts/verify.sh expects HTTP 409 from POST /benefit-office/v1/claims, but no feature doc promises it: add it to the feature's Proves it works, or fix the call",
  ]);
});
