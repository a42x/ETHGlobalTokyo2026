import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./synthetic-fixtures.mjs";

test("a copied fixture under worker is reported", () => {
  assert.deepEqual(check({ files: ["worker/test/fixtures/proof.hex"] }), [
    "worker/test/fixtures/proof.hex duplicates zk-age-verifier/fixtures/synthetic/proof.hex: delete the copy and read the one under zk-age-verifier/fixtures/synthetic",
  ]);
});

test("the canonical fixture is not reported", () => {
  assert.deepEqual(check({ files: ["zk-age-verifier/fixtures/synthetic/proof.hex"] }), []);
});

test("other fixture files under worker are not reported", () => {
  assert.deepEqual(check({ files: ["worker/test/fixtures/other.json"] }), []);
});
