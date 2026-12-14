import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { visibleCode } from "./config-keys.mjs";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src");

export const name = "the routes take the parsed config instead of reading the environment";

const READ = /\benv\.([A-Z][A-Z0-9_]*)/g;

/** Whatever parseConfig() reads must not be read again by a route. */
export function check({ config, routes }) {
  const parsed = new Set([...visibleCode(config).matchAll(READ)].map((m) => m[1]));
  const findings = [];
  for (const [file, text] of routes) {
    const seen = new Set();
    for (const m of visibleCode(text).matchAll(READ)) {
      if (!parsed.has(m[1]) || seen.has(m[1])) continue;
      seen.add(m[1]);
      findings.push(`src/${file} reads env.${m[1]}; parseConfig() in src/config.ts already did: take Config instead`);
    }
  }
  return findings;
}

export function run() {
  const files = readdirSync(src, { recursive: true }).filter((f) => f.endsWith(".ts") && f !== "config.ts");
  return check({
    config: readFileSync(join(src, "config.ts"), "utf8"),
    routes: files.map((f) => [f, readFileSync(join(src, f), "utf8")]),
  });
}
