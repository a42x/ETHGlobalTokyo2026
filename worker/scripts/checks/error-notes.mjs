import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src");
const read = (file) => readFileSync(join(src, file), "utf8");

export const name = "every API error code is explained to the agent";

const CALL = /\bapiError\(c,/g;
const CALL_WITH_CODE = /apiError\(\s*c,\s*[^,]+,\s*(?:"([A-Z_]+)"|([a-zA-Z_$][\w.$]*)\.code)/g;
const PAYOUT_ERROR = /new PayoutError\(\s*"([A-Z_]+)"/g;

export function run() {
  const findings = [];
  const emitted = new Map();

  for (const file of readdirSync(src).filter((f) => f.endsWith(".ts") && f !== "errors.ts")) {
    const text = read(file);
    const calls = text.match(CALL)?.length ?? 0;
    const matched = [...text.matchAll(CALL_WITH_CODE)];
    if (calls !== matched.length) {
      findings.push(`${file}: pass the code to apiError() as a literal string or an error's .code, so it can be checked`);
    }
    for (const m of matched) if (m[1]) emitted.set(m[1], file);
    for (const m of text.matchAll(PAYOUT_ERROR)) emitted.set(m[1], file);
  }

  const prompt = ["agent.ts", "error-notes.ts"]
    .map(read)
    .join("\n")
    .split("\n")
    .filter((line) => !line.includes("apiError("))
    .join("\n");

  for (const [code, file] of emitted) {
    if (!prompt.includes(code)) {
      findings.push(`${file} returns ${code}, but the agent has no sentence for it: add one to ERROR_NOTES in src/error-notes.ts`);
    }
  }

  return findings;
}
