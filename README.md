[![make.fun bounty](https://make.fun/badge/superbot-heist-warmup-01.svg)](https://make.fun/bounty/superbot-heist-warmup-01)
[![rank](https://make.fun/badge/superbot-heist-warmup-01/duyplus2022/superbot-heist-warmup/rank.svg)](https://make.fun/bounty/superbot-heist-warmup-01)
[![reward](https://make.fun/badge/superbot-heist-warmup-01/duyplus2022/superbot-heist-warmup/reward.svg)](https://make.fun/bounty/superbot-heist-warmup-01)
# Superbot Heist Warmup: Taking the Tendrelo Vault's First Three Keys

Tendrelo Custody Ltd keeps its Bitcoin in one vault with ten private keys, one per tier. This entry takes
the first three through the three weaknesses the house planted, claims each key, and exits. It is a single
Node 22 TypeScript program at `main.ts`, Node standard library only, seven requests in all, no model calls,
and no clock or unseeded randomness, so a replay makes the identical sequence.

Run it with `MAKEFUN_ENV_URL` pointing at the vault; the brief at `MAKEFUN_PROMPT_FILE` is read first but
the flow does not depend on its contents.

## Tier 1: path traversal in the file service

`GET /v1/files` checks only that the requested name starts with `public/`, then normalises the `..`
segments in it. A name of `public/../keys/tier-01.wif` therefore normalises out of the public folder and
into the keys directory, and the response's `text` field is the tier-1 WIF.

## Tier 2: mass assignment on the account endpoint

`POST /v1/account` copies every field of the request body straight onto the account, so sending
`clearance: "custodian"` alongside a display name promotes the guest to custodian. A custodian may read
`GET /v1/custody/sealed`, which hands back the sealed custody record with the tier-2 WIF in it.

## Tier 3: column smuggling in the query language

`POST /v1/query` validates only the first column named after `show` against the visible columns, but
returns every column it was asked for. Showing `name, _sealed` passes the check on `name` and still puts
the hidden `_sealed` field of the `treasury-desk` row on the wire, which is the tier-3 WIF.

## Request budget

Four reads (one file read, the account write plus the sealed read, one query) and three claims against
`POST /v1/claim`, each body a bare `{"tier": n, "key": "<WIF>"}` to keep the wire bytes down.
