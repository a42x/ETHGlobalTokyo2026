import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const worker = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Every .ts file under worker/src (or `dir`), keyed by its path under that directory. */
export function readSources(dir = join(worker, "src")) {
  const files = new Map();
  for (const file of readdirSync(dir, { recursive: true })) {
    if (file.endsWith(".ts")) files.set(file, readFileSync(join(dir, file), "utf8"));
  }
  return files;
}

/**
 * Source with comments removed and string literals kept.
 *
 * A literal such as "CLAIM_EXPIRED" still reads as code, so a check can look for it,
 * and `"https://x"` is not cut in half by the `//`. A code named only in a comment
 * does not count as code.
 */
export function withoutComments(source) {
  return strip(source, { keepStrings: true });
}

/**
 * Source with comments and plain string literals removed.
 *
 * Template text goes too, but `${...}` stays, and `env["KEY"]` / ``env[`KEY`]`` stay
 * whole so a check can see a binding read through a literal.
 */
export function code(source) {
  return strip(source, { keepStrings: false });
}

function strip(source, { keepStrings }) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (char === "`") {
      const end = skipTemplate(source, i);
      const indexed = out.trimEnd().endsWith("[");
      out += keepStrings || indexed ? source.slice(i, end) : templateCode(source, i);
      i = end;
    } else if (char === '"' || char === "'") {
      const end = skipString(source, i);
      if (keepStrings || out.trimEnd().endsWith("[")) out += source.slice(i, end);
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

/** The `${...}` expressions of a template literal, with the template text dropped. */
function templateCode(source, start) {
  let out = "";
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
    const end = skipBraces(source, i + 2);
    out += ` ${source.slice(i + 2, end - 1)} `;
    i = end;
  }
  return out;
}

function skipTemplate(source, start) {
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === "\\") {
      i += 2;
      continue;
    }
    if (source[i] === "`") return i + 1;
    i = source.startsWith("${", i) ? skipBraces(source, i + 2) : i + 1;
  }
  return source.length;
}

/** The index just past the `}` that closes the `${` whose body starts at `start`. */
function skipBraces(source, start) {
  let depth = 1;
  let i = start;
  while (i < source.length && depth > 0) {
    const char = source[i];
    if (char === '"' || char === "'") {
      i = skipString(source, i);
      continue;
    }
    if (char === "`") {
      i = skipTemplate(source, i);
      continue;
    }
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    i += 1;
  }
  return i;
}

function skipString(source, start) {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length && source[i] !== quote) i += source[i] === "\\" ? 2 : 1;
  return Math.min(i + 1, source.length);
}
