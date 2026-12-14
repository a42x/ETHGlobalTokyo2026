import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { code, readSources, worker } from "./source.mjs";

const envTypesPath = join(worker, "src", "env.d.ts");

export const name = "every binding in wrangler.toml and src/env.d.ts is read by the Worker";

export { code as visibleCode };

export function check({ toml, envTypes, sources }) {
  const findings = [];
  const vars = toml.split(/^\[vars\][ \t]*(?:#.*)?$/m)[1]?.split(/^\[/m)[0];
  if (vars === undefined) findings.push("wrangler.toml has no [vars] section, so its bindings cannot be checked");

  const bindings = [...(vars ?? "").matchAll(/^([A-Z][A-Z0-9_]*)\s*=/gm)].map((m) => ["wrangler.toml", m[1]]);
  for (const m of envTypes.matchAll(/^\s+([A-Z][A-Z0-9_]*)\??:/gm)) bindings.push(["src/env.d.ts", m[1]]);

  const body = code(sources.join("\n"));
  for (const [file, key] of bindings) {
    if (new RegExp(`\\b${key}\\b`).test(body)) continue;
    findings.push(`${file} declares ${key}, but nothing in worker/src reads it: delete the binding, or read it`);
  }
  return findings;
}

export function run(sources = readSources()) {
  const toml = readFileSync(join(worker, "wrangler.toml"), "utf8");
  const envTypes = existsSync(envTypesPath) ? readFileSync(envTypesPath, "utf8") : null;
  const missing = envTypes === null ? ["src/env.d.ts is missing, so the secrets it declares cannot be checked"] : [];
  const read = [...sources].filter(([file]) => file !== "env.d.ts").map(([, text]) => text);
  return [...missing, ...check({ toml, envTypes: envTypes ?? "", sources: read })];
}
