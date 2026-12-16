import { describe, expect, it } from "vitest";
import { parseConfig, type ConfigSource } from "../src/config";

const source = (over: Partial<ConfigSource> = {}): ConfigSource => ({
  CHAIN_ID: "80002",
  BENEFIT_OFFICE_ADDRESS: "0xe83485cb12bc6e6ed4a5b4b016afe119da5a55b2",
  BENEFIT_AGE_GATE_ADDRESS: "0x70bc454c84536f05934051ba7b7bb91e3c368588",
  JPYC_ADDRESS: "0xE7C3D8C9a439feDe00D2600032D5dB0Be71C3c29",
  CORS_ORIGINS: "https://miniapp-playground.web.app,https://miniapp-playground--*.web.app",
  ...over,
});

describe("parseConfig", () => {
  it("reads the chain id as a number and the addresses checksummed", () => {
    expect(parseConfig(source())).toEqual({
      chainId: 80002,
      office: "0xe83485CB12bc6E6Ed4A5b4B016AFe119dA5a55B2",
      gate: "0x70bC454c84536F05934051bA7B7Bb91e3C368588",
      token: "0xE7C3D8C9a439feDe00D2600032D5dB0Be71C3c29",
      corsOrigins: ["https://miniapp-playground.web.app", "https://miniapp-playground--*.web.app"],
    });
  });

  it("reads an unset address as null instead of the zero address", () => {
    const config = parseConfig(
      source({ BENEFIT_OFFICE_ADDRESS: "", BENEFIT_AGE_GATE_ADDRESS: "", JPYC_ADDRESS: "" }),
    );
    expect(config.office).toBeNull();
    expect(config.gate).toBeNull();
    expect(config.token).toBeNull();
  });

  it("trims the CORS origins and drops empty ones", () => {
    const config = parseConfig(source({ CORS_ORIGINS: " https://a.example , ,https://b.example " }));
    expect(config.corsOrigins).toEqual(["https://a.example", "https://b.example"]);
  });
});
