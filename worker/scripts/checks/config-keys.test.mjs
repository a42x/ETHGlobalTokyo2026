import assert from "node:assert/strict";
import { test } from "node:test";
import { check, visibleCode } from "./config-keys.mjs";

const toml = `name = "benefit-office"

[vars]
READ_FROM_NESTED = "1"
UNREAD = "2"

[[d1_databases]]
binding = "CLAIMS"
`;

const envTypes = `declare namespace Cloudflare {
  interface Env {
    READ_SECRET?: string;
  }
}
`;

test("a binding read from a nested src file is not reported", () => {
  const findings = check({ toml, envTypes, sources: ["const a = 1;", 'env.READ_FROM_NESTED; env.READ_SECRET;'] });
  assert.deepEqual(findings, [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("a secret declared only in src/env.d.ts is reported when unread", () => {
  const findings = check({ toml, envTypes, sources: ["env.READ_FROM_NESTED; env.UNREAD;"] });
  assert.deepEqual(findings, [
    "src/env.d.ts declares READ_SECRET, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("a binding named only in a comment is reported", () => {
  const sources = ["env.READ_FROM_NESTED; env.READ_SECRET;", "// legacy: env.UNREAD was read here before"];
  const findings = check({ toml, envTypes, sources });
  assert.deepEqual(findings, [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("a block comment naming the binding is reported", () => {
  const sources = ["env.READ_FROM_NESTED; env.READ_SECRET;", "/* env.UNREAD */"];
  assert.equal(check({ toml, envTypes, sources }).length, 1);
});

test("a [vars] section that is not spelled [vars] is reported instead of passing silently", () => {
  const findings = check({ toml: toml.replace("[vars]", "[vars.staging]"), envTypes, sources: ["env.READ_SECRET;"] });
  assert.deepEqual(findings, ["wrangler.toml has no [vars] section, so its bindings cannot be checked"]);
});

test("a // inside a string literal does not hide the rest of the line", () => {
  const sources = ['const url = "https://polygon-amoy.example.com"; env.READ_FROM_NESTED; env.READ_SECRET;'];
  assert.deepEqual(check({ toml, envTypes, sources }), [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("a binding named only in a string literal is reported", () => {
  const sources = ["env.READ_FROM_NESTED; env.READ_SECRET;", 'console.log("using CORS_ORIGINS"); // env.UNREAD'];
  assert.deepEqual(check({ toml, envTypes, sources }), [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("a binding read through env[\"KEY\"] is not reported", () => {
  const sources = ['env["READ_FROM_NESTED"]; env[ "READ_SECRET" ];'];
  assert.deepEqual(check({ toml, envTypes, sources }), [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("visibleCode keeps code and drops comments and plain string literals", () => {
  assert.equal(
    visibleCode('const a = "x // y"; // gone\n/* gone */ const b = env["K"];'),
    "const a = ; \n const b = env[\"K\"];",
  );
});

test("a binding read inside a template literal is not reported", () => {
  const sources = ["const label = `chain ${env.READ_FROM_NESTED}`;", "const s = `${env.READ_SECRET}`;"];
  assert.deepEqual(check({ toml, envTypes, sources }), [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("a binding named only in template literal text is reported", () => {
  const sources = ["env.READ_FROM_NESTED; env.READ_SECRET;", "const s = `using UNREAD ${1}`;"];
  assert.deepEqual(check({ toml, envTypes, sources }), [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("visibleCode keeps interpolated expressions and drops template text", () => {
  assert.equal(visibleCode("`chain ${env.CHAIN_ID} of ${n + 1}`"), " env.CHAIN_ID  n + 1 ");
});

test("a binding read through env[`KEY`] is not reported", () => {
  const sources = ["env[`READ_FROM_NESTED`]; env[`READ_SECRET`];"];
  assert.deepEqual(check({ toml, envTypes, sources }), [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});

test("a trailing comment on the [vars] header still finds the section", () => {
  const findings = check({
    toml: toml.replace("[vars]", "[vars] # worker vars"),
    envTypes,
    sources: ["env.READ_FROM_NESTED; env.READ_SECRET;"],
  });
  assert.deepEqual(findings, [
    "wrangler.toml declares UNREAD, but nothing in worker/src reads it: delete the binding, or read it",
  ]);
});
