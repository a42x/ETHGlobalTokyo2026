import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./verify-skill-routes.mjs";

const readme = `| Feature | Routes | File |
| --- | --- | --- |
| Benefit list | \`GET /benefit-office/v1/benefits\` | [benefits.md](benefits.md) |
| Claims | \`POST /benefit-office/v1/claims\`, \`GET /benefit-office/v1/claims/:id\` | [claims.md](claims.md) |
| Chain reads | \`GET /benefit-office/v1/onchain/eligibility\`, \`GET /benefit-office/v1/claims/:id/onchain\` | [onchain.md](onchain.md) |
`;

const drivenWithoutEligibility = `call GET /benefit-office/v1/benefits 200
call POST /benefit-office/v1/claims 201
call GET "/benefit-office/v1/claims/$id" 200
call GET "/benefit-office/v1/claims/$id/onchain" 200
`;

test("a route in the features table that verify.sh never calls is reported", () => {
  assert.deepEqual(check({ readme, script: drivenWithoutEligibility }), [
    "features/README.md lists GET /benefit-office/v1/onchain/eligibility, but scripts/verify.sh never calls it: add a call(), or remove the route from the table",
  ]);
});

test("a :id route is matched by the script's $id", () => {
  const script = `${drivenWithoutEligibility}call GET "/benefit-office/v1/onchain/eligibility?benefit_id=x" 200
`;
  assert.deepEqual(check({ readme, script }), []);
});

test("a query string in the script does not hide the route", () => {
  const script = `${drivenWithoutEligibility}call GET "/benefit-office/v1/onchain/eligibility?benefit_id=x&wallet_address=y" 200
`;
  assert.deepEqual(check({ readme, script }), []);
});

test("a route driven with a different method is reported", () => {
  const script = `${drivenWithoutEligibility}call POST /benefit-office/v1/onchain/eligibility 200
`;
  assert.deepEqual(check({ readme, script }), [
    "features/README.md lists GET /benefit-office/v1/onchain/eligibility, but scripts/verify.sh never calls it: add a call(), or remove the route from the table",
  ]);
});

test("a call named only in a comment or a message does not count as driving the route", () => {
  const script = `${drivenWithoutEligibility}# call GET /benefit-office/v1/onchain/eligibility 200
say "GET /benefit-office/v1/onchain/eligibility"
`;
  assert.equal(check({ readme, script }).length, 1);
});
