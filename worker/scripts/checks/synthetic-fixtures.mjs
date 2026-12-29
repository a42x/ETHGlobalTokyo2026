import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const worker = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const canonical = "zk-age-verifier/fixtures/synthetic";
const names = new Set(["proof.hex", "second-proof.hex", "inputs.txt"]);
const skip = new Set(["node_modules", ".wrangler", "evidence", "dist"]);

export const name = "the synthetic fixtures have one copy under zk-age-verifier/fixtures/synthetic";

export function check({ files }) {
  return files
    .filter((file) => names.has(file.split("/").at(-1)) && !file.startsWith(`${canonical}/`))
    .map((file) => {
      const name = file.split("/").at(-1);
      return `${file} duplicates ${canonical}/${name}: delete the copy and read the one under ${canonical}`;
    });
}

function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return skip.has(entry.name) ? [] : filesUnder(join(dir, entry.name));
    return [join(dir, entry.name)];
  });
}

export function run() {
  if (!existsSync(worker)) return [];
  const files = filesUnder(worker).map((file) => file.slice(worker.length + 1));
  return check({ files: files.map((file) => `worker/${file}`) });
}
