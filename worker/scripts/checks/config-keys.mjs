import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const worker = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const srcDir = join(worker, "src");
const envTypesPath = join(srcDir, "env.d.ts");

export const name = "every binding in wrangler.toml and src/env.d.ts is read by the Worker";

export function visibleCode(source) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (char === "`") {
      const template = templateCode(source, i);
      // `env[`KEY`]` reads a binding through the literal, so indexed literals stay whole.
      out += out.trimEnd().endsWith("[") ? source.slice(i, template.end) : template.code;
      i = template.end;
    } else if (char === '"' || char === "'") {
      const end = skipString(source, i);
      // `env["KEY"]` reads a binding through a string, so indexed literals stay.
      if (out.trimEnd().endsWith("[")) out += source.slice(i, end);
      i = end;
    } else if (source.startsWith("//", i)) {
      while (i < source.length && source[i] !== "\n") i += 1;
    } else if (source.startsWith("/*", i)) {
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? source.length : end + 2;
    } else {
      out += char;
      i += 1;
    }
  }
  return out;
}

function templateCode(source, start) {
  let code = "";
  let i = start + 1;
  while (i < source.length && source[i] !== "`") {
    if (source[i] === "\\") {
      i += 2;
      continue;
    }
    if (!source.startsWith("${", i)) {
      i += 1;
      continue;
    }
    let depth = 1;
    let j = i + 2;
    while (j < source.length && depth > 0) {
      const char = source[j];
      if (char === '"' || char === "'" || char === "`") {
        j = skipString(source, j);
        continue;
      }
      if (char === "{") depth += 1;
      if (char === "}") depth -= 1;
      j += 1;
    }
    code += ` ${source.slice(i + 2, j - 1)} `;
    i = j;
  }
  return { code, end: Math.min(i + 1, source.length) };
}

function skipString(source, start) {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length && source[i] !== quote) i += source[i] === "\\" ? 2 : 1;
  return Math.min(i + 1, source.length);
}

export function check({ toml, envTypes, sources }) {
  const findings = [];
  const vars = toml.split(/^\[vars\][ \t]*(?:#.*)?$/m)[1]?.split(/^\[/m)[0];
  if (vars === undefined) findings.push("wrangler.toml has no [vars] section, so its bindings cannot be checked");

  const bindings = [...(vars ?? "").matchAll(/^([A-Z][A-Z0-9_]*)\s*=/gm)].map((m) => ["wrangler.toml", m[1]]);
  for (const m of envTypes.matchAll(/^\s+([A-Z][A-Z0-9_]*)\??:/gm)) bindings.push(["src/env.d.ts", m[1]]);

  const body = visibleCode(sources.join("\n"));
  for (const [file, key] of bindings) {
    if (new RegExp(`\\b${key}\\b`).test(body)) continue;
    findings.push(`${file} declares ${key}, but nothing in worker/src reads it: delete the binding, or read it`);
  }
  return findings;
}

export function run() {
  const toml = readFileSync(join(worker, "wrangler.toml"), "utf8");
  const sources = readdirSync(srcDir, { recursive: true })
    .filter((f) => f.endsWith(".ts") && f !== "env.d.ts")
    .map((f) => readFileSync(join(srcDir, f), "utf8"));
  const envTypes = existsSync(envTypesPath) ? readFileSync(envTypesPath, "utf8") : null;
  const missing = envTypes === null ? ["src/env.d.ts is missing, so the secrets it declares cannot be checked"] : [];
  return [...missing, ...check({ toml, envTypes: envTypes ?? "", sources })];
}
