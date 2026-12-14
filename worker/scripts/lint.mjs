import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "checks");

let failed = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs")).sort()) {
  const check = await import(pathToFileURL(join(dir, file)).href);
  // source.mjs is a helper the checks share, not a check.
  if (typeof check.run !== "function") continue;
  const findings = check.run();
  if (findings.length === 0) {
    console.log(`ok   ${check.name}`);
    continue;
  }
  failed += 1;
  console.log(`FAIL ${check.name}`);
  for (const finding of findings) console.log(`     ${finding}`);
}
process.exit(failed === 0 ? 0 : 1);
