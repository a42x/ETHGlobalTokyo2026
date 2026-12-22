import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const readmePath = join(root, ".cursor/skills/verify-worker/features/README.md");
const scriptPath = join(root, ".cursor/skills/verify-worker/scripts/verify.sh");

export const name = "every route in the verify-worker features table is driven by verify.sh";

const ROUTE = /`(GET|POST|PUT|PATCH|DELETE) (\/[^`\s]+)`/g;
const CALL = /\bcall\s+(GET|POST|PUT|PATCH|DELETE)\s+["']?([^\s"']+)/g;

function normalize(path) {
  return path
    .split("?")[0]
    .replace(/\$\{?[A-Za-z_][A-Za-z0-9_]*\}?/g, ":param")
    .replace(/:[A-Za-z_][A-Za-z0-9_]*/g, ":param");
}

export function check({ readme, script }) {
  const listed = new Map();
  for (const match of readme.matchAll(ROUTE)) {
    listed.set(`${match[1]} ${normalize(match[2])}`, `${match[1]} ${match[2]}`);
  }

  const driven = new Set();
  for (const line of script.split("\n")) {
    if (/^\s*#/.test(line)) continue;
    for (const match of line.matchAll(CALL)) {
      driven.add(`${match[1]} ${normalize(match[2])}`);
    }
  }

  const findings = [];
  for (const [key, route] of listed) {
    if (driven.has(key)) continue;
    findings.push(
      `features/README.md lists ${route}, but scripts/verify.sh never calls it: add a call(), or remove the route from the table`,
    );
  }
  return findings;
}

export function run() {
  return check({ readme: readFileSync(readmePath, "utf8"), script: readFileSync(scriptPath, "utf8") });
}
