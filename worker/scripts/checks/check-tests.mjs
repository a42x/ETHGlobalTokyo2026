import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));

export const name = "every check has a test of its own";

export function check(files) {
  const tested = new Set(files);
  return files
    .filter((file) => file.endsWith(".mjs") && !file.endsWith(".test.mjs"))
    .filter((file) => !tested.has(file.replace(/\.mjs$/, ".test.mjs")))
    .map((file) => {
      const test = file.replace(/\.mjs$/, ".test.mjs");
      return `scripts/checks/${file} has no ${test}: a check whose own parsing is untested is how the comment bug in #41 and #42 shipped twice`;
    });
}

export function run() {
  return check(readdirSync(dir).filter((file) => file.endsWith(".mjs")));
}
