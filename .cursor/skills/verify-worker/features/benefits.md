# Benefit list

## Sub-features

- The demo office's three benefits, in Japanese or English, chosen by `?lang=`.
- `status: "unsupported"` marks the one benefit the demo cannot pay (it needs an age check other than 20).
- `chain_id` comes from the deployment config, not from the request.

## How to get to it (user POV)

The mini app opens the agent, which calls `search_benefits`, which calls this route. A user sees the names, amounts and descriptions in their own language.

## Driving it with curl

```sh
curl -sS http://127.0.0.1:8899/benefit-office/v1/benefits
curl -sS "http://127.0.0.1:8899/benefit-office/v1/benefits?lang=en"
curl -sS "http://127.0.0.1:8899/benefit-office/v1/benefits?lang=fr"   # unknown locale keeps Japanese
```

Proves it works: `HTTP 200`, three items, `chain_id: 80002`, the Japanese names by default, the English names for `lang=en`, and identical `id`, `amount`, `requirements` and `status` across both.

## Gotchas

- `lang` only accepts `en`; anything else is Japanese by design (`parseLang`), so `fr` returning Japanese is correct.
- `welcome-2026` has empty `requirements` and `senior-2026` has `status: "unsupported"`; both are refused by the claims route on purpose. Do not read that refusal as a bug.
