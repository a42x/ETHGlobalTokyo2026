import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src");

export const name = "no value is cast through unknown";

function skipString(source, start, quote) {
  let i = start + 1;
  while (i < source.length && source[i] !== quote) i += source[i] === "\\" ? 2 : 1;
  return Math.min(i + 1, source.length);
}

function readTemplate(source, start) {
  let out = " ";
  let i = start + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") {
      out += source[i + 1] === "\n" ? "\n" : " ";
      i += 2;
      continue;
    }
    if (ch === "`") return { code: `${out} `, end: i + 1 };
    if (ch === "$" && source[i + 1] === "{") {
      const expr = readCode(source, i + 2, true);
      out += ` ${expr.code} `;
      i = expr.end;
      continue;
    }
    out += ch === "\n" ? "\n" : " ";
    i += 1;
  }
  return { code: out, end: source.length };
}

function readCode(source, start, stopOnBrace) {
  let out = "";
  let i = start;
  let depth = 1;
  while (i < source.length) {
    const ch = source[i];
    if (stopOnBrace && ch === "{") {
      depth += 1;
      out += ch;
      i += 1;
    } else if (stopOnBrace && ch === "}") {
      depth -= 1;
      if (depth === 0) return { code: out, end: i + 1 };
      out += ch;
      i += 1;
    } else if (ch === "/" && source[i + 1] === "/") {
      while (i < source.length && source[i] !== "\n") {
        out += " ";
        i += 1;
      }
    } else if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      out += source.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (ch === '"' || ch === "'") {
      const end = skipString(source, i, ch);
      out += source.slice(i, end).replace(/[^\n]/g, " ");
      i = end;
    } else if (ch === "`") {
      const template = readTemplate(source, i);
      out += template.code;
      i = template.end;
    } else {
      out += ch;
      i += 1;
    }
  }
  return { code: out, end: source.length };
}

export function visibleCode(source) {
  return readCode(source, 0, false).code;
}

export function check(sources) {
  return Object.keys(sources)
    .sort()
    .flatMap((file) =>
      visibleCode(sources[file])
        .split("\n")
        .flatMap((line, index) =>
          line.includes("as unknown as")
            ? [`src/${file}:${index + 1}: cast through unknown; give the value its real type where it is built`]
            : [],
        ),
    );
}

export function run() {
  const sources = Object.fromEntries(
    readdirSync(srcDir, { recursive: true })
      .filter((file) => file.endsWith(".ts"))
      .map((file) => [file, readFileSync(join(srcDir, file), "utf8")]),
  );
  return check(sources);
}
