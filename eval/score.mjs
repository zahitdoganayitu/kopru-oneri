#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(resolve(__dir, 'golden.json'), 'utf8'));

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const recommendPath = resolve(process.cwd(), arg('--recommend', './src/recommend.js'));

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');
}

function titleHit(results, want) {
  const n = norm(want);
  return results.some((r) => norm(r.title).includes(n));
}

function scoreCase(c, out) {
  const fails = [];
  const results = out?.results ?? [];

  if (c.id === 'G11') {
    if (results.length > 0 && !out?.error) {
      fails.push('expected empty results or error');
    }
    return fails;
  }

  if (c.must_include?.length) {
    const hit = c.must_include.some((t) => titleHit(results, t));
    if (!hit) fails.push(`missing must_include any of [${c.must_include}]`);
  }

  if (c.match_types_any?.length) {
    const types = new Set(results.map((r) => r.match_type));
    if (!c.match_types_any.some((t) => types.has(t))) {
      fails.push(`match_type missing any of [${c.match_types_any}] got [${[...types]}]`);
    }
  }

  for (const pat of c.must_not_include_patterns ?? []) {
    const body = String(pat).replace(/^\(\?i\)/, '');
    const re = new RegExp(body, 'i');
    const bad = results.filter((r) => re.test(r.title));
    if (bad.length) {
      fails.push(`must_not_include hit: ${bad.map((b) => b.title).join(', ')}`);
    }
  }

  return fails;
}

const mod = await import(pathToFileURL(recommendPath).href).catch((e) => {
  console.error(JSON.stringify({ error: `module missing: ${e.message}`, path: recommendPath }));
  process.exit(2);
});

const recommend = mod.recommend ?? mod.default?.recommend;
if (typeof recommend !== 'function') {
  console.error(JSON.stringify({ error: 'export recommend missing', path: recommendPath }));
  process.exit(2);
}

let pass = 0;
let critical_fails = 0;
const rows = [];

for (const c of cases) {
  let out;
  try {
    out = await recommend({
      source: c.source,
      targetMedium: c.targetMedium,
    });
  } catch (e) {
    out = { results: [], error: String(e.message || e) };
  }
  if (!out || typeof out !== 'object') out = { results: [] };
  if (!Array.isArray(out.results)) out.results = [];

  const fails = scoreCase(c, out);
  const ok = fails.length === 0;
  if (ok) pass++;
  else if (c.critical) critical_fails++;
  rows.push(ok ? { id: c.id, ok: true } : { id: c.id, ok: false, fails });
}

const total = cases.length;
const summary = {
  pass,
  fail: total - pass,
  total,
  critical_fails,
  rate: +(pass / total).toFixed(3),
  gate: pass / total >= 10 / 12 && critical_fails === 0,
  rows,
};

console.log(JSON.stringify(summary, null, 2));
process.exit(summary.gate ? 0 : 1);
