import { getAddress, type Address } from "viem";

/**
 * The addresses and the chain the Worker runs against, parsed once when it starts.
 *
 * `wrangler.toml` types every var as a string. Reading one at each call site is how
 * `Number(env.CHAIN_ID)` ended up in five places and how an unset address became a
 * zero address nobody meant to use. `npm run lint` fails when a route reads one again.
 */
export type Config = {
  chainId: number;
  /** null when the office is not configured; the routes then report the zero address. */
  office: Address | null;
  gate: Address | null;
  token: Address | null;
  corsOrigins: string[];
};

/** The environment keys the config reads. Narrow on purpose: a test needs no Worker bindings. */
export type ConfigSource = {
  CHAIN_ID: string;
  BENEFIT_OFFICE_ADDRESS: string;
  BENEFIT_AGE_GATE_ADDRESS: string;
  JPYC_ADDRESS: string;
  CORS_ORIGINS: string;
};

const optionalAddress = (value: string): Address | null => (value ? getAddress(value) : null);

export function parseConfig(env: ConfigSource): Config {
  return {
    chainId: Number(env.CHAIN_ID),
    office: optionalAddress(env.BENEFIT_OFFICE_ADDRESS),
    gate: optionalAddress(env.BENEFIT_AGE_GATE_ADDRESS),
    token: optionalAddress(env.JPYC_ADDRESS),
    corsOrigins: env.CORS_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}
