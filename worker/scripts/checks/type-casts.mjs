import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "src");

export const name = "no value is cast through unknown";

export function run() {
  return readdirSync(srcDir)
    .filter((file) => file.endsWith(".ts"))
    .flatMap((file) =>
      readFileSync(join(srcDir, file), "utf8")
        .split("\n")
        .flatMap((line, index) =>
          line.includes("as unknown as")
            ? [`src/${file}:${index + 1}: cast through unknown; give the value its real type where it is built`]
            : [],
        ),
    );
}
