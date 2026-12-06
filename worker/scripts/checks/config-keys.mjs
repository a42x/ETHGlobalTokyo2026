import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const worker = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const srcDir = join(worker, "src");

export const name = "every binding in wrangler.toml and src/env.d.ts is read by the Worker";

export function run() {
  const toml = readFileSync(join(worker, "wrangler.toml"), "utf8");
  const vars = toml.split(/^\[vars\]$/m)[1]?.split(/^\[/m)[0] ?? "";
  const bindings = [...vars.matchAll(/^([A-Z][A-Z0-9_]*)\s*=/gm)].map((m) => ["wrangler.toml", m[1]]);

  const envTypes = readFileSync(join(srcDir, "env.d.ts"), "utf8");
  for (const m of envTypes.matchAll(/^\s+([A-Z][A-Z0-9_]*)\??:/gm)) bindings.push(["src/env.d.ts", m[1]]);

  const src = readdirSync(srcDir)
    .filter((f) => f.endsWith(".ts") && f !== "env.d.ts")
    .map((f) => readFileSync(join(srcDir, f), "utf8"))
    .join("\n");

  return bindings
    .filter(([, key]) => !new RegExp(`\\b${key}\\b`).test(src))
    .map(([file, key]) => `${file} declares ${key}, but nothing in worker/src reads it: delete the binding, or read it`);
}
