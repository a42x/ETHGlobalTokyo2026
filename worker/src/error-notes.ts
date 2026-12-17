import type { Lang } from "./benefits";
import type { ApiErrorCode } from "./errors";

/**
 * What the agent says when a tool call comes back with `error.code`.
 *
 * One entry per code, in both languages, so a new code cannot reach the user
 * unexplained. `null` means the code never reaches the agent: only the agent
 * route itself (src/agent.ts) answers it, so it is never a tool result.
 * `npm run lint` fails when a code other routes return is left null.
 */
export const ERROR_NOTES: Record<Lang, Record<ApiErrorCode, string | null>> = {
  ja: {
    INVALID_REQUEST:
      "INVALID_REQUEST: 送ったリクエストの benefit_id か wallet_address が足りないか不正だと伝え、値を確かめてやり直す。",
    PAYLOAD_TOO_LARGE: null,
    AGENT_UNAVAILABLE: null,
    AGENT_UPSTREAM_ERROR: null,
    BENEFIT_NOT_FOUND: "BENEFIT_NOT_FOUND: 給付金が見つからなかったと伝え、一覧を取り直してほしいと伝える。",
    BENEFIT_UNSUPPORTED: "BENEFIT_UNSUPPORTED: このデモでは申請できない給付金だと伝える。",
    CLAIM_ALREADY_PAID: "CLAIM_ALREADY_PAID: このウォレットは既に受け取り済みだと伝える。",
    CLAIM_NOT_FOUND: "CLAIM_NOT_FOUND: 申請が見つからないので、もう一度申請し直してほしいと伝える。",
    CLAIM_EXPIRED: "CLAIM_EXPIRED: 申請の有効期限が切れたので、もう一度申請し直してほしいと伝える。",
    INVALID_PROOF_FORMAT: "INVALID_PROOF_FORMAT: ウォレットが作った証明の形式が違うと伝え、やり直してほしいと伝える。",
    PROOF_REJECTED: "PROOF_REJECTED: 年齢の証明が受け付けられなかったと伝え、request_age_proof でやり直せることを添える。",
    VERIFIER_UNAVAILABLE: "VERIFIER_UNAVAILABLE: 証明の確認に時間がかかっていると伝え、少し待ってからやり直してほしいと伝える。",
    CHAIN_UNAVAILABLE: "CHAIN_UNAVAILABLE: チェーンを読めなかったと伝え、少し待ってからやり直してほしいと伝える。",
    OPERATOR_FUNDS_LOW:
      "OPERATOR_FUNDS_LOW: 窓口が送金の手数料 (POL) を払えず今は送れないので、少し待ってからやり直してほしいと伝える (証明は正しい)。",
    OFFICE_FUNDS_LOW: "OFFICE_FUNDS_LOW: 窓口の給付金 (JPYC) の残高が足りないと伝える。",
    PAYOUT_MISCONFIGURED: "PAYOUT_MISCONFIGURED: 窓口の設定に問題があり送金できないと伝える。",
    PAYOUT_FAILED: "PAYOUT_FAILED: 送金に失敗したことを message の要約とともに伝える。",
    NOT_FOUND: "NOT_FOUND: そのツールはこの窓口に無いと伝え、使えるツールでやり直す。",
  },
  en: {
    INVALID_REQUEST:
      "INVALID_REQUEST: say the benefit_id or wallet_address in the request was missing or malformed, and retry with valid values.",
    PAYLOAD_TOO_LARGE: null,
    AGENT_UNAVAILABLE: null,
    AGENT_UPSTREAM_ERROR: null,
    BENEFIT_NOT_FOUND: "BENEFIT_NOT_FOUND: say the benefit was not found, and offer to fetch the list again.",
    BENEFIT_UNSUPPORTED: "BENEFIT_UNSUPPORTED: say this benefit cannot be applied for in this demo.",
    CLAIM_ALREADY_PAID: "CLAIM_ALREADY_PAID: say this wallet has already received the benefit.",
    CLAIM_NOT_FOUND: "CLAIM_NOT_FOUND: say the claim was not found, and ask the user to apply again.",
    CLAIM_EXPIRED: "CLAIM_EXPIRED: say the claim expired, and ask the user to apply again.",
    INVALID_PROOF_FORMAT:
      "INVALID_PROOF_FORMAT: say the proof the wallet built was malformed, and ask the user to try again.",
    PROOF_REJECTED:
      "PROOF_REJECTED: say the age proof was not accepted, and add that request_age_proof can try again.",
    VERIFIER_UNAVAILABLE:
      "VERIFIER_UNAVAILABLE: say checking the proof is taking longer than usual, and ask the user to try again a little later.",
    CHAIN_UNAVAILABLE: "CHAIN_UNAVAILABLE: say the chain could not be read, and ask the user to try again a little later.",
    OPERATOR_FUNDS_LOW:
      "OPERATOR_FUNDS_LOW: say the office cannot pay the network fee (POL) right now, so the user should try again a little later; the proof itself was fine.",
    OFFICE_FUNDS_LOW: "OFFICE_FUNDS_LOW: say the office does not have enough JPYC left to pay the benefit.",
    PAYOUT_MISCONFIGURED: "PAYOUT_MISCONFIGURED: say the office is not set up correctly and cannot pay.",
    PAYOUT_FAILED: "PAYOUT_FAILED: say the payout failed and summarize the message.",
    NOT_FOUND: "NOT_FOUND: say that tool does not exist on this office, and retry with one that does.",
  },
};

/** The notes the agent should read, as one block of prompt text. */
export function errorNotes(lang: Lang): string {
  return Object.values(ERROR_NOTES[lang])
    .filter((note): note is string => note !== null)
    .join("\n");
}
