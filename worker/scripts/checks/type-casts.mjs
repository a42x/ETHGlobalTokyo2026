import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src");

export const name = "no value is cast through unknown";

// A cast is code, not prose. Blank comments out before matching, keeping their
// newlines so the reported line numbers stay true to the file. A line comment
// only counts when no quote precedes it, so a URL in a string cannot hide a cast.
const blankComments = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ""))
    .replace(/^([^"'`\n]*?)\/\/.*$/gm, "$1");

export function run() {
  return readdirSync(srcDir, { recursive: true })
    .filter((file) => file.endsWith(".ts"))
    .sort()
    .flatMap((file) =>
      blankComments(readFileSync(join(srcDir, file), "utf8"))
        .split("\n")
        .flatMap((line, index) =>
          line.includes("as unknown as")
            ? [`src/${file}:${index + 1}: cast through unknown; give the value its real type where it is built`]
            : [],
        ),
    );
}
