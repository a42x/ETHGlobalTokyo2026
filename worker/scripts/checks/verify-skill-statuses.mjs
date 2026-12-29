import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const featuresDir = join(root, ".cursor/skills/verify-worker/features");
const scriptPath = join(root, ".cursor/skills/verify-worker/scripts/verify.sh");

export const name = "every call in verify.sh asserts a status the feature docs promise";

const HTTP = /\bHTTP\s+(\d{3})\b/g;
const CALL = /^.*?\bcall\s+(GET|POST|PUT|PATCH|DELETE)\s+(?:"([^"]*)"|'([^']*)'|(\S+))(?:\s+(\d{3})\b)?/gm;

function promisedStatuses(doc) {
  const statuses = new Set();
  let inFence = false;
  let mode = "none";
  for (const line of doc.split("\n")) {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (/^#{1,6}\s/.test(line)) {
      mode = "none";
      continue;
    }
    if (line.startsWith("Proves it works")) mode = "proves";
    else if (line.startsWith("Refusals to check too")) mode = "refusals";
    else if (mode === "proves" && line.trim() === "") {
      mode = "none";
      continue;
    }
    if (mode === "none") continue;
    for (const match of line.matchAll(HTTP)) statuses.add(match[1]);
  }
  return statuses;
}

export function check({ features, script }) {
  const promised = new Set();
  for (const { text } of features) {
    for (const status of promisedStatuses(text)) promised.add(status);
  }

  const findings = [];
  for (const line of script.split("\n")) {
    if (/^\s*#/.test(line)) continue;
    for (const match of line.matchAll(CALL)) {
      const method = match[1];
      const path = match[2] ?? match[3] ?? match[4];
      const status = match[5];
      if (status === undefined) {
        findings.push(`scripts/verify.sh calls ${method} ${path} with no expected status: pass the HTTP status the feature doc promises`);
        continue;
      }
      if (promised.has(status)) continue;
      findings.push(`scripts/verify.sh expects HTTP ${status} from ${method} ${path}, but no feature doc promises it: add it to the feature's Proves it works, or fix the call`);
    }
  }
  return findings;
}

export function run() {
  const features = readdirSync(featuresDir)
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .sort()
    .map((file) => ({ file: `features/${file}`, text: readFileSync(join(featuresDir, file), "utf8") }));
  return check({ features, script: readFileSync(scriptPath, "utf8") });
}
