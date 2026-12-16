import Anthropic from "@anthropic-ai/sdk";
import { createPublicClient, createWalletClient, defineChain, getAddress, http, isHex, size } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createApp, type Deps } from "./app";
import { parseConfig } from "./config";
import { onchainReader } from "./onchain";
import { benefitOfficePayout, unconfiguredPayout, type Payout } from "./payout";
import { gateVerifier, type Verifier } from "./verify";

const unconfiguredVerifier: Verifier = {
  verifyClaimAge: async () => {
    throw new Error("BENEFIT_AGE_GATE_ADDRESS is not set");
  },
};

function llmFor(apiKey: string) {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 60_000 });
  return (params: Anthropic.MessageCreateParamsNonStreaming) => client.messages.create(params);
}

function deps(env: Cloudflare.Env): Deps {
  const config = parseConfig(env);
  const chain = defineChain({
    id: config.chainId,
    name: `chain ${config.chainId}`,
    nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
    rpcUrls: { default: { http: [env.RPC_URL] } },
  });
  // Poll receipts often enough to settle inside receiptWaitMs.
  const client = createPublicClient({ chain, transport: http(env.RPC_URL), pollingInterval: 1_000 });

  let payout: Payout;
  const key = env.OPERATOR_PRIVATE_KEY;
  if (!config.office) {
    payout = unconfiguredPayout("BENEFIT_OFFICE_ADDRESS is not set");
  } else if (!key || !isHex(key, { strict: true }) || size(key) !== 32) {
    payout = unconfiguredPayout("OPERATOR_PRIVATE_KEY is not a 32-byte hex secret");
  } else {
    const wallet = createWalletClient({ account: privateKeyToAccount(key), chain, transport: http(env.RPC_URL) });
    payout = benefitOfficePayout(client, wallet, config.office);
  }

  return {
    config,
    verifier: config.gate ? gateVerifier(client, config.gate) : unconfiguredVerifier,
    payout,
    now: () => Math.floor(Date.now() / 1000),
    receiptWaitMs: 8000,
    llm: env.ANTHROPIC_API_KEY ? llmFor(env.ANTHROPIC_API_KEY) : null,
    agentModel: env.AGENT_MODEL,
    onchain:
      config.office && config.token
        ? onchainReader(client, config.chainId, config.office, config.token)
        : undefined,
    agentOnchainTools: String(env.AGENT_ONCHAIN_TOOLS) === "true",
  };
}

let app: ReturnType<typeof createApp> | undefined;

export default {
  fetch(request: Request, env: Cloudflare.Env, ctx?: ExecutionContext) {
    app ??= createApp(deps(env));
    return app.fetch(request, env, ctx);
  },
};
