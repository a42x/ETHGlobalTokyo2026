# Agent proxy

## Sub-features

- `POST /agent/v1/messages` adds the fixed system prompt, the tool definitions and the Anthropic key, then returns the model's reply (`content`, `stop_reason`, `usage`).
- `locale: "en"` switches the prompt and tool descriptions to English; anything else keeps Japanese.
- The wallet address goes into the system prompt; the conversation stays in the browser.
- `check_eligibility` and `verify_payment` are added only when `AGENT_ONCHAIN_TOOLS` is `"true"`.

## How to get to it (user POV)

The mini app's agent loop calls this on every turn. The user sees the reply; the tools run in the browser.

## Driving it with curl

Without an API key, which is the default locally:

```sh
curl -sS -X POST http://127.0.0.1:8899/agent/v1/messages \
  -H 'content-type: application/json' \
  -d '{"messages":[{"role":"user","content":"hi"}],"wallet_address":"0x1111111111111111111111111111111111111111"}'
```

Proves it works: `HTTP 503 AGENT_UNAVAILABLE`.

The route answers `503` before it looks at the body, so the body checks are only reachable with a key. With `ANTHROPIC_API_KEY` in `worker/.dev.vars` the same call returns a real message, a malformed body answers `HTTP 400 INVALID_REQUEST`, and a body over 256 KiB answers `HTTP 413 PAYLOAD_TOO_LARGE`. `worker/test/agent.test.ts` proves the prompt, the tool list and the locale switch with a fake model.

## Gotchas

- Reading `worker/.dev.vars` means opening a secret file. The routes above need none.
- With a key, `messages` must hold 1 to 60 entries, start with a user turn, and carry a valid `wallet_address`, or the answer is `400`.
- A real model reply costs money and is not deterministic; assert on the shape (`stop_reason`, tool names), not on prose.
