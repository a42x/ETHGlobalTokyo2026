import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * Every code the Worker can return in `error.code`.
 *
 * The agent explains these codes to the user, so a new code needs a sentence in
 * error-notes.ts. `Record<ApiErrorCode, ...>` there fails to compile until it has one.
 * `npm run lint` also fails when a code is returned without a sentence.
 */
export const API_ERROR_CODES = [
  "INVALID_REQUEST",
  "PAYLOAD_TOO_LARGE",
  "AGENT_UNAVAILABLE",
  "AGENT_UPSTREAM_ERROR",
  "BENEFIT_NOT_FOUND",
  "BENEFIT_UNSUPPORTED",
  "CLAIM_ALREADY_PAID",
  "CLAIM_NOT_FOUND",
  "CLAIM_EXPIRED",
  "INVALID_PROOF_FORMAT",
  "PROOF_REJECTED",
  "VERIFIER_UNAVAILABLE",
  "CHAIN_UNAVAILABLE",
  "OPERATOR_FUNDS_LOW",
  "OFFICE_FUNDS_LOW",
  "PAYOUT_MISCONFIGURED",
  "PAYOUT_FAILED",
  "NOT_FOUND",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export function apiError(c: Context, status: ContentfulStatusCode, code: ApiErrorCode, message: string) {
  return c.json({ error: { code, message } }, status);
}
