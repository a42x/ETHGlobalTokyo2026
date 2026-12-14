import { readSources, withoutComments } from "./source.mjs";

export const name = "every API error code is explained to the agent";

/** The route that answers the agent itself: the agent never reads its codes as a tool result. */
const AGENT_ROUTE = "agent.ts";
const PROMPT_FILES = [AGENT_ROUTE, "error-notes.ts"];

const CALL = /apiError\(\s*c\s*,/g;
const CALL_WITH_CODE = /apiError\(\s*c\s*,\s*[^,]+,\s*(?:"([A-Z_]+)"|([a-zA-Z_$][\w.$]*)\.code)/g;
const PAYOUT_ERROR = /new PayoutError\(\s*"([A-Z_]+)"/g;
const NULL_NOTE = /^\s*([A-Z_]+):\s*null\b/gm;

/** A tree from before error-notes.ts existed still has to produce findings, not a stack trace. */
const read = (sources, file) => withoutComments(sources.get(file) ?? "");

export function run(sources = readSources()) {
  const findings = [];
  const calls = new Map();
  const returned = new Map();

  for (const [file, text] of sources) {
    if (file === "errors.ts") continue;
    calls.set(file, withoutComments(text));
  }

  for (const [file, text] of calls) {
    const found = text.match(CALL)?.length ?? 0;
    const matched = [...text.matchAll(CALL_WITH_CODE)];
    if (found !== matched.length) {
      findings.push(`${file}: pass the code to apiError() as a literal string or an error's .code, so it can be checked`);
    }
    const add = (code) => {
      if (!returned.has(code)) returned.set(code, new Set());
      returned.get(code).add(file);
    };
    for (const m of matched) if (m[1]) add(m[1]);
    for (const m of text.matchAll(PAYOUT_ERROR)) add(m[1]);
  }

  const prompt = PROMPT_FILES.map((file) => read(sources, file))
    .join("\n")
    .split("\n")
    .filter((line) => !line.includes("apiError("))
    .join("\n");

  for (const [code, files] of returned) {
    if (!prompt.includes(code)) {
      findings.push(`${[...files].at(-1)} returns ${code}, but the agent has no sentence for it: add one to ERROR_NOTES in src/error-notes.ts`);
    }
  }

  // `CODE: null` claims the agent never sees the code. That holds only while the route the
  // agent talks to is the only one returning it; a tool result can carry anything else.
  const leftNull = new Set([...read(sources, "error-notes.ts").matchAll(NULL_NOTE)].map((m) => m[1]));
  for (const code of leftNull) {
    const seen = [...(returned.get(code) ?? [])].filter((file) => file !== AGENT_ROUTE).sort();
    if (seen.length > 0) {
      findings.push(`src/error-notes.ts leaves ${code} null, but ${seen.join(", ")} returns it in a tool result: write a sentence for the agent`);
    }
  }

  return findings;
}
