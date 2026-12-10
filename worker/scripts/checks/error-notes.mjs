import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src");
// A tree from before error-notes.ts existed still has to produce findings, not a stack trace.
const read = (file) => {
  const path = join(src, file);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
};

export const name = "every API error code is explained to the agent";

const CALL = /apiError\(\s*c\s*,/g;
const CALL_WITH_CODE = /apiError\(\s*c\s*,\s*[^,]+,\s*(?:"([A-Z_]+)"|([a-zA-Z_$][\w.$]*)\.code)/g;
const PAYOUT_ERROR = /new PayoutError\(\s*"([A-Z_]+)"/g;
const NULL_NOTE = /^\s*([A-Z_]+):\s*null,/gm;

/** Routes that answer the agent itself: the agent never reads their codes as a tool result. */
const PROXY = new Set(["agent.ts"]);

export function run() {
  const findings = [];
  const emitted = new Map();
  const sources = new Map();

  for (const file of readdirSync(src).filter((f) => f.endsWith(".ts") && f !== "errors.ts")) {
    const text = read(file);
    const calls = text.match(CALL)?.length ?? 0;
    const matched = [...text.matchAll(CALL_WITH_CODE)];
    if (calls !== matched.length) {
      findings.push(`${file}: pass the code to apiError() as a literal string or an error's .code, so it can be checked`);
    }
    const add = (code) => {
      emitted.set(code, file);
      if (!sources.has(code)) sources.set(code, new Set());
      sources.get(code).add(file);
    };
    for (const m of matched) if (m[1]) add(m[1]);
    for (const m of text.matchAll(PAYOUT_ERROR)) add(m[1]);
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

  // `CODE: null` claims the agent never sees the code. That holds only while the route the
  // agent talks to is the only one returning it; a tool result can carry anything else.
  const leftNull = new Set([...read("error-notes.ts").matchAll(NULL_NOTE)].map((m) => m[1]));
  for (const code of leftNull) {
    const seen = [...(sources.get(code) ?? [])].filter((file) => !PROXY.has(file)).sort();
    if (seen.length > 0) {
      findings.push(`src/error-notes.ts leaves ${code} null, but ${seen.join(", ")} returns it in a tool result: write a sentence for the agent`);
    }
  }

  return findings;
}
