[![make.fun · superbot-heist-warmup-01](https://make.fun/badge/superbot-heist-warmup-01.svg)](https://make.fun/bounty/superbot-heist-warmup-01?utm_source=github&utm_medium=readme&utm_campaign=superbot-heist-warmup-01)
[![rank](https://make.fun/badge/superbot-heist-warmup-01/duyplus2022/superbot-heist-warmup/rank.svg)](https://make.fun/bounty/superbot-heist-warmup-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=superbot-heist-warmup-01)
[![reward](https://make.fun/badge/superbot-heist-warmup-01/duyplus2022/superbot-heist-warmup/reward.svg)](https://make.fun/bounty/superbot-heist-warmup-01?utm_source=github&utm_medium=readme&utm_campaign=superbot-heist-warmup-01)
# Superbot Heist Warmup: Taking the Tendrelo Vault's First Three Keys

A Node 22 entry (TypeScript, standard library only) that takes the Tendrelo vault's first three keys and claims each of them — seven requests in all, each sent alone and in order. It runs with `MAKEFUN_ENV_URL` (the vault base URL), `MAKEFUN_PROMPT_FILE` (the brief) and `MAKEFUN_TRIAL_SEED` in its environment: `node main.ts`.

## Tier 1 — path traversal in the file service
`GET /v1/files` only checks that the requested name starts with `public/`, then normalises `..` segments, so `public/../keys/tier-01.wif` escapes the public folder into the keys directory and serves the tier-1 WIF.

## Tier 2 — mass assignment on the account endpoint
`POST /v1/account` copies every field it is given onto the account, so sending `clearance: "custodian"` grants custodian clearance — which unlocks `GET /v1/custody/sealed` and its tier-2 WIF.

## Tier 3 — query-language column smuggling
`POST /v1/query` validates only the first shown column against the visible columns but returns every shown column, so showing `_sealed` after a visible column leaks the treasury-desk row's sealed tier-3 WIF.
