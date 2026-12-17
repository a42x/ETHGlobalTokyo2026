import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./type-casts.mjs";

const finding = (file, line) =>
  `src/${file}:${line}: cast through unknown; give the value its real type where it is built`;

test("reports a cast in a nested source file", () => {
  const sources = { "lib/helper.ts": "export const n = (x: unknown) => x as unknown as number;\n" };
  assert.deepEqual(check(sources), [finding("lib/helper.ts", 1)]);
});

test("reports a cast after a string containing //", () => {
  const sources = {
    "c.ts": 'const u = "https://x"; export const n = (v: unknown) => v as unknown as number;\n',
  };
  assert.deepEqual(check(sources), [finding("c.ts", 1)]);
});

test("does not report a cast written only in a line comment", () => {
  assert.deepEqual(check({ "c.ts": "// we used as unknown as before\nexport const k = 1;\n" }), []);
});

test("does not report a trailing comment after a string", () => {
  assert.deepEqual(check({ "c.ts": 'export const k = "x"; // we used as unknown as before\n' }), []);
});

test("a string containing /* does not hide a cast after it", () => {
  const sources = { "c.ts": 'const s = "/*"; export const n = (v: unknown) => v as unknown as number;\n' };
  assert.deepEqual(check(sources), [finding("c.ts", 1)]);
});

test("a block comment keeps the line number of the cast after it", () => {
  const sources = { "c.ts": "/*\nas unknown as\n*/\nexport const n = (v: unknown) => v as unknown as number;\n" };
  assert.deepEqual(check(sources), [finding("c.ts", 4)]);
});

test("does not report a cast written only inside a string literal", () => {
  assert.deepEqual(check({ "c.ts": 'export const s = "as unknown as";\n' }), []);
});

test("reports a cast inside a template interpolation", () => {
  const sources = { "c.ts": "export const s = `v=${(x as unknown as number)}`;\n" };
  assert.deepEqual(check(sources), [finding("c.ts", 1)]);
});

test("a template literal keeps the line number of the cast after it", () => {
  const sources = { "c.ts": "const s = `a\nb`;\nexport const n = (v: unknown) => v as unknown as number;\n" };
  assert.deepEqual(check(sources), [finding("c.ts", 3)]);
});
