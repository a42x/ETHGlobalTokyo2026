import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { code, readSources, withoutComments } from "./source.mjs";

test("withoutComments keeps a // inside a string literal and drops a line comment", () => {
  assert.equal(
    withoutComments('const url = "https://amoy.example.com"; // gone\nconst b = 1;'),
    'const url = "https://amoy.example.com"; \nconst b = 1;',
  );
});

test("withoutComments drops a block comment and keeps the code after it", () => {
  assert.equal(withoutComments("/* apiError(c, 400, \"X\", \"\") */ return 1;"), " return 1;");
});

test("withoutComments keeps a code literal, so a check can still find it", () => {
  assert.equal(withoutComments('apiError(c, 400, "CLAIM_EXPIRED", "x")'), 'apiError(c, 400, "CLAIM_EXPIRED", "x")');
});

test("withoutComments keeps template text and its expressions", () => {
  assert.equal(withoutComments("const s = `chain ${env.CHAIN_ID} of ${n + 1}`; // gone"), "const s = `chain ${env.CHAIN_ID} of ${n + 1}`; ");
});

test("withoutComments does not treat a // inside a template literal as a comment", () => {
  assert.equal(withoutComments("const s = `https://x/${id}`; const b = 1;"), "const s = `https://x/${id}`; const b = 1;");
});

test("code keeps code and drops comments and plain string literals", () => {
  assert.equal(
    code('const a = "x // y"; // gone\n/* gone */ const b = env["K"];'),
    'const a = ; \n const b = env["K"];',
  );
});

test("code keeps interpolated expressions and drops template text", () => {
  assert.equal(code("`chain ${env.CHAIN_ID} of ${n + 1}`"), " env.CHAIN_ID  n + 1 ");
});

test("code keeps a binding read through env[`KEY`]", () => {
  assert.equal(code("env[`READ_SECRET`]"), "env[`READ_SECRET`]");
});

test("readSources returns nested files keyed by their path under the directory", () => {
  const dir = mkdtempSync(join(tmpdir(), "garden-sources-"));
  writeFileSync(join(dir, "a.ts"), "a");
  mkdirSync(join(dir, "nested"));
  writeFileSync(join(dir, "nested", "b.ts"), "b");
  writeFileSync(join(dir, "notes.md"), "not source");

  assert.deepEqual([...readSources(dir)].sort(), [
    ["a.ts", "a"],
    ["nested/b.ts", "b"],
  ]);
});
