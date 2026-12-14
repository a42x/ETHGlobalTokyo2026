import { env } from "cloudflare:workers";
import { parseConfig } from "../src/config";

/** The Config the Worker builds from wrangler.toml, for tests that call createApp directly. */
export const testConfig = parseConfig(env);
