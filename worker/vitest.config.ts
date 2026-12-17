import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: "./wrangler.toml" },
      remoteBindings: false,
      miniflare: {
        bindings: { TEST_MIGRATIONS: await readD1Migrations("./migrations") },
      },
    })),
  ],
  test: {
    // scripts/ holds the node-only repo checks; they have their own `npm run test:scripts`.
    exclude: ["**/node_modules/**", "**/dist/**", "scripts/**"],
    setupFiles: ["./test/apply-migrations.ts"],
  },
});
