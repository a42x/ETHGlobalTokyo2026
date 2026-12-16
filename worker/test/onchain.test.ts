import { createPublicClient, custom, encodeAbiParameters, getAddress, toEventSelector, toFunctionSelector, type Address, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { onchainReader } from "../src/onchain";

// The test-card office on Polygon Amoy (contracts/deployments/amoy.json).
const OFFICE: Address = "0xe83485cb12bc6e6ed4a5b4b016afe119da5a55b2";
const JPYC: Address = "0xE7C3D8C9a439feDe00D2600032D5dB0Be71C3c29";
const PAID_WALLET: Address = "0x2Bd1bc8bdaC984E595a0bdeFd692fE254f33328C";
const OTHER_WALLET: Address = "0x1111111111111111111111111111111111111111";
const TX: Hex = "0x8287b5fd955ab2ad4cd5e894595a9cfebdb4bd27e4bd873327bc46a8e8708d33";

const AMOUNT = toFunctionSelector("benefitAmount(bytes32)");
const PAID = toFunctionSelector("paid(bytes32,address)");
const BALANCE = toFunctionSelector("balanceOf(address)");

const UINT = [{ type: "uint256" }] as const;

type State = {
  amount: bigint;
  paid: boolean;
  balance: bigint;
  receipt?: { status: "success" | "reverted"; transfers: { to: Address; amount: bigint }[] };
};

/** A node that answers the three reads onchainReader makes, with no network. */
function node(state: State) {
  return custom({
    async request({ method, params }: { method: string; params?: unknown }) {
      if (method === "eth_call") {
        const [{ to, data }] = params as [{ to: Address; data: Hex }];
        const selector = data.slice(0, 10);
        const target = getAddress(to);
        if (selector === AMOUNT || selector === PAID) {
          if (target !== getAddress(OFFICE)) throw new Error(`eth_call to ${to}, expected the office`);
          return selector === AMOUNT
            ? encodeAbiParameters(UINT, [state.amount])
            : encodeAbiParameters([{ type: "bool" }], [state.paid]);
        }
        if (selector === BALANCE) {
          if (target !== JPYC) throw new Error(`eth_call to ${to}, expected the token`);
          return encodeAbiParameters(UINT, [state.balance]);
        }
        throw new Error(`unexpected eth_call ${selector}`);
      }
      if (method === "eth_getTransactionReceipt" && state.receipt) {
        const [hash] = params as [Hex];
        if (hash !== TX) throw new Error(`eth_getTransactionReceipt for ${hash}, expected ${TX}`);
        return {
          transactionHash: TX,
          transactionIndex: "0x0",
          blockHash: `0x${"11".repeat(32)}`,
          blockNumber: "0x1234",
          from: OFFICE,
          to: OFFICE,
          cumulativeGasUsed: "0x1",
          gasUsed: "0x1",
          effectiveGasPrice: "0x1",
          contractAddress: null,
          logsBloom: `0x${"00".repeat(256)}`,
          status: state.receipt.status === "success" ? "0x1" : "0x0",
          type: "0x2",
          logs: state.receipt.transfers.map((transfer, index) => ({
            address: JPYC,
            topics: [
              toEventSelector("Transfer(address,address,uint256)"),
              `0x${OFFICE.slice(2).padStart(64, "0")}`,
              `0x${transfer.to.slice(2).padStart(64, "0")}`,
            ],
            data: encodeAbiParameters(UINT, [transfer.amount]),
            blockHash: `0x${"11".repeat(32)}`,
            blockNumber: "0x1234",
            transactionHash: TX,
            transactionIndex: "0x0",
            logIndex: `0x${index.toString(16)}`,
            removed: false,
          })),
        };
      }
      throw new Error(`unexpected ${method}`);
    },
  });
}

function reader(state: State) {
  return onchainReader(createPublicClient({ transport: node(state) }), 80002, OFFICE, JPYC);
}

const OFFICE_WITH_500 = { amount: 500n * 10n ** 18n, paid: false, balance: 1_000n * 10n ** 18n };

describe("onchainReader.eligibility", () => {
  it("reads the registered amount and the office balance in JPYC", async () => {
    const e = await reader(OFFICE_WITH_500).eligibility("youth-support-2026", OTHER_WALLET);
    expect(e).toMatchObject({
      chain_id: 80002,
      office_address: OFFICE,
      token_address: JPYC,
      amount: "500",
      office_balance: "1000",
      already_received: false,
      funded: true,
      claimable: true,
    });
  });

  it("reports a benefit with no registered amount as unfunded", async () => {
    const e = await reader({ ...OFFICE_WITH_500, amount: 0n }).eligibility("not-registered", OTHER_WALLET);
    expect(e).toMatchObject({ amount: "0", funded: false, claimable: false });
  });

  it("reports an office that cannot cover the amount as unfunded", async () => {
    const e = await reader({ ...OFFICE_WITH_500, balance: 1n }).eligibility("youth-support-2026", OTHER_WALLET);
    expect(e).toMatchObject({ funded: false, claimable: false });
  });

  it("reports a funded benefit as not claimable once the wallet has been paid", async () => {
    const e = await reader({ ...OFFICE_WITH_500, paid: true }).eligibility("youth-support-2026", PAID_WALLET);
    expect(e).toMatchObject({ already_received: true, funded: true, claimable: false });
  });
});

describe("onchainReader.checkPayment", () => {
  const receipt = (transfers: { to: Address; amount: bigint }[], status: "success" | "reverted" = "success") => ({
    ...OFFICE_WITH_500,
    receipt: { status, transfers },
  });

  it("confirms the payout that moved exactly the benefit amount to the wallet", async () => {
    const check = await reader(receipt([{ to: PAID_WALLET, amount: 500n * 10n ** 18n }])).checkPayment(
      TX,
      "youth-support-2026",
      PAID_WALLET,
    );
    expect(check).toMatchObject({ tx_hash: TX, status: "success", confirmed: true });
    expect(check.transfer).toMatchObject({ from: getAddress(OFFICE), to: PAID_WALLET, amount: "500" });
    expect(check.block_number).toBe(String(0x1234));
  });

  it("does not confirm the same transaction for another wallet", async () => {
    const check = await reader(receipt([{ to: PAID_WALLET, amount: 500n * 10n ** 18n }])).checkPayment(
      TX,
      "youth-support-2026",
      OTHER_WALLET,
    );
    expect(check).toMatchObject({ transfer: null, confirmed: false });
  });

  it("does not confirm a transfer of the wrong amount", async () => {
    const check = await reader(receipt([{ to: PAID_WALLET, amount: 1n }])).checkPayment(TX, "youth-support-2026", PAID_WALLET);
    expect(check).toMatchObject({ confirmed: false });
  });

  it("does not confirm a reverted transaction", async () => {
    const check = await reader(receipt([{ to: PAID_WALLET, amount: 500n * 10n ** 18n }], "reverted")).checkPayment(
      TX,
      "youth-support-2026",
      PAID_WALLET,
    );
    expect(check).toMatchObject({ status: "reverted", confirmed: false });
  });

  it("does not confirm when the transaction carries two matching transfers", async () => {
    const amount = 500n * 10n ** 18n;
    const check = await reader(
      receipt([
        { to: PAID_WALLET, amount },
        { to: PAID_WALLET, amount },
      ]),
    ).checkPayment(TX, "youth-support-2026", PAID_WALLET);
    expect(check).toMatchObject({ confirmed: false });
  });

  it("does not confirm a benefit with no registered amount", async () => {
    const check = await reader({ ...receipt([{ to: PAID_WALLET, amount: 500n * 10n ** 18n }]), amount: 0n }).checkPayment(
      TX,
      "not-registered",
      PAID_WALLET,
    );
    expect(check).toMatchObject({ confirmed: false });
  });
});
