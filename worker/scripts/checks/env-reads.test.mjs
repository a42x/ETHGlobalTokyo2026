import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./env-reads.mjs";

const config = `export function parseConfig(env: Cloudflare.Env): Config {
  return { chainId: Number(env.CHAIN_ID), office: optionalAddress(env.BENEFIT_OFFICE_ADDRESS) };
}`;

test("a route that reads a var the config already parsed is reported", () => {
  const routes = [["app.ts", "const chainId = Number(c.env.CHAIN_ID);"]];
  assert.deepEqual(check({ config, routes }), [
    "src/app.ts reads env.CHAIN_ID; parseConfig() in src/config.ts already did: take Config instead",
  ]);
});

test("a route that reads a parsed var through env[\"KEY\"] is reported", () => {
  const routes = [["app.ts", 'const chainId = Number(env["CHAIN_ID"]);']];
  assert.deepEqual(check({ config, routes }), [
    "src/app.ts reads env.CHAIN_ID; parseConfig() in src/config.ts already did: take Config instead",
  ]);
});

test("a route that reads a parsed var through env[`KEY`] is reported", () => {
  const routes = [["app.ts", "const chainId = Number(env[`CHAIN_ID`]);"]];
  assert.deepEqual(check({ config, routes }), [
    "src/app.ts reads env.CHAIN_ID; parseConfig() in src/config.ts already did: take Config instead",
  ]);
});

test("a route that reads a secret the config does not parse is not reported", () => {
  const routes = [["index.ts", "llm: env.ANTHROPIC_API_KEY ? llmFor(env.ANTHROPIC_API_KEY) : null"]];
  assert.deepEqual(check({ config, routes }), []);
});

test("a binding that is not a var is not reported", () => {
  const routes = [["app.ts", "await getClaim(c.env.CLAIMS, id);"]];
  assert.deepEqual(check({ config, routes }), []);
});

test("the same var read twice in one file is reported once", () => {
  const routes = [["app.ts", "Number(env.CHAIN_ID); Number(env.CHAIN_ID);"]];
  assert.equal(check({ config, routes }).length, 1);
});

test("a var named only in a comment is not reported", () => {
  const routes = [["app.ts", "// chainId comes from env.CHAIN_ID, set in wrangler.toml"]];
  assert.deepEqual(check({ config, routes }), []);
});

test("a var read in a nested file is reported", () => {
  const routes = [["routes/claims.ts", "const office = getAddress(env.BENEFIT_OFFICE_ADDRESS);"]];
  assert.deepEqual(check({ config, routes }), [
    "src/routes/claims.ts reads env.BENEFIT_OFFICE_ADDRESS; parseConfig() in src/config.ts already did: take Config instead",
  ]);
});
