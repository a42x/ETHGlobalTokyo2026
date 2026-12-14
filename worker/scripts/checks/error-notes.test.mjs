import assert from "node:assert/strict";
import { test } from "node:test";
import { run } from "./error-notes.mjs";

const clean = new Map([
  ["agent.ts", 'apiError(c, 503, "AGENT_UNAVAILABLE", "ANTHROPIC_API_KEY is not set")'],
  ["error-notes.ts", "export const ERROR_NOTES = {\n  ja: {\n    AGENT_UNAVAILABLE: null,\n  },\n};"],
]);

test("a code the agent route returns with a null note is not reported", () => {
  assert.deepEqual(run(clean), []);
});

test("a code returned by another route with no sentence is reported", () => {
  const sources = new Map([...clean, ["app.ts", 'apiError(c, 409, "OFFICE_PAUSED", "paused")']]);
  assert.deepEqual(run(sources), [
    "app.ts returns OFFICE_PAUSED, but the agent has no sentence for it: add one to ERROR_NOTES in src/error-notes.ts",
  ]);
});

test("a code named only in a comment is not an explanation", () => {
  const sources = new Map([
    ...clean,
    ["app.ts", 'apiError(c, 409, "OFFICE_PAUSED", "paused")'],
    ["agent.ts", `${clean.get("agent.ts")}\n// OFFICE_PAUSED is explained by the wallet`],
  ]);
  assert.deepEqual(run(sources), [
    "app.ts returns OFFICE_PAUSED, but the agent has no sentence for it: add one to ERROR_NOTES in src/error-notes.ts",
  ]);
});

test("a commented-out apiError call is not a call with an unreadable code", () => {
  const sources = new Map([
    ["agent.ts", `${clean.get("agent.ts")}\n// apiError(c, 503, "AGENT_UNAVAILABLE", "used to live here")`],
    ["error-notes.ts", clean.get("error-notes.ts")],
  ]);
  assert.deepEqual(run(sources), []);
});

test("a code passed as a bare string is reported, so the next check can see it", () => {
  const sources = new Map([
    ["agent.ts", `${clean.get("agent.ts")}\napiError(c, 500, name, "x")`],
    ["error-notes.ts", clean.get("error-notes.ts")],
  ]);
  assert.deepEqual(run(sources), [
    "agent.ts: pass the code to apiError() as a literal string or an error's .code, so it can be checked",
  ]);
});

test("a code left null but returned in a tool result is reported", () => {
  const sources = new Map([
    ["agent.ts", clean.get("agent.ts")],
    ["error-notes.ts", clean.get("error-notes.ts")],
    ["claims.ts", 'apiError(c, 410, "AGENT_UNAVAILABLE", "x")'],
  ]);
  assert.deepEqual(run(sources), [
    "src/error-notes.ts leaves AGENT_UNAVAILABLE null, but claims.ts returns it in a tool result: write a sentence for the agent",
  ]);
});

test("a tree with no error-notes.ts reports findings instead of throwing", () => {
  const sources = new Map([["app.ts", 'apiError(c, 404, "CLAIM_NOT_FOUND", "Claim not found")']]);
  assert.deepEqual(run(sources), [
    "app.ts returns CLAIM_NOT_FOUND, but the agent has no sentence for it: add one to ERROR_NOTES in src/error-notes.ts",
  ]);
});

test("a PayoutError code counts as a code the route returns", () => {
  const sources = new Map([
    ...clean,
    ["payout.ts", 'throw new PayoutError("OPERATOR_FUNDS_LOW", "no POL")'],
  ]);
  assert.deepEqual(run(sources), [
    "payout.ts returns OPERATOR_FUNDS_LOW, but the agent has no sentence for it: add one to ERROR_NOTES in src/error-notes.ts",
  ]);
});
