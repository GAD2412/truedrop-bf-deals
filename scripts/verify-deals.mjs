import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG_META, DEALS } from '../app/z-deals.js';
import { computeDiscountPct, computeDollarSavings, VERDICT_META } from '../app/verdict.js';
import { groupCrossStoreDeals } from '../app/compare.js';

const COMP_OPEN_MS = Date.parse('2026-11-27T00:42:00Z');
const errors = [];
const ids = new Set();

for (const d of DEALS) {
  if (!d.id || ids.has(d.id)) errors.push(`Duplicate or empty id: ${d.id}`);
  ids.add(d.id);
  for (const field of ['product', 'store', 'category', 'verdict', 'evidence', 'checkedAt', 'sourceName', 'sourceUrl', 'url']) {
    if (!d[field] || typeof d[field] !== 'string' || !d[field].trim()) {
      errors.push(`${d.id}: missing field ${field}`);
    }
  }
  if (!VERDICT_META[d.verdict]) errors.push(`${d.id}: unknown verdict ${d.verdict}`);
  if (!(typeof d.salePrice === 'number' && d.salePrice > 0)) errors.push(`${d.id}: invalid salePrice`);
  if (!(typeof d.usualPrice === 'number' && d.usualPrice > d.salePrice)) errors.push(`${d.id}: usualPrice must exceed salePrice`);
  if (!/^https:\/\/.+/.test(d.url)) errors.push(`${d.id}: invalid store url ${d.url}`);
  if (!/^https:\/\/.+/.test(d.sourceUrl)) errors.push(`${d.id}: invalid sourceUrl ${d.sourceUrl}`);
  const ts = Date.parse(d.checkedAt);
  if (Number.isNaN(ts) || ts < COMP_OPEN_MS) errors.push(`${d.id}: checkedAt outside competition window (${d.checkedAt})`);
  const pct = computeDiscountPct(d.salePrice, d.usualPrice);
  const expectedPct = Math.round(((d.usualPrice - d.salePrice) / d.usualPrice) * 100);
  if (pct !== expectedPct) errors.push(`${d.id}: discount mismatch ${pct} vs ${expectedPct}`);
  const saved = computeDollarSavings(d.salePrice, d.usualPrice);
  if (Math.abs(saved - (d.usualPrice - d.salePrice)) > 0.01) errors.push(`${d.id}: dollar savings mismatch`);
}

const groups = groupCrossStoreDeals(DEALS);
if (groups.length < 6) errors.push(`Expected >= 6 cross-store groups, found ${groups.length}`);

const verdicts = DEALS.reduce((acc, d) => { acc[d.verdict] = (acc[d.verdict] || 0) + 1; return acc; }, {});
if (!verdicts['all-time-low'] || !verdicts['strong-deal'] || !verdicts['routine-sale'] || !verdicts['inflated-msrp']) {
  errors.push(`Missing one or more verdict tiers: ${JSON.stringify(verdicts)}`);
}

// Verify zero external resource loads in app/ HTML/CSS (only <a href> allowed in JS data)
const appDir = join(import.meta.dirname, '..', 'app');
for (const name of readdirSync(appDir)) {
  if (name.endsWith('.html') || name.endsWith('.css')) {
    const content = readFileSync(join(appDir, name), 'utf8');
    if (/https?:\/\/|\/\//i.test(content)) {
      errors.push(`External URL or protocol-relative ref found in app/${name}`);
    }
  }
}

if (errors.length) {
  console.error('VERIFICATION FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

const stores = new Set(DEALS.map((d) => d.store));
const cats = new Set(DEALS.map((d) => d.category));
console.log(JSON.stringify({
  ok: true,
  deals: DEALS.length,
  stores: stores.size,
  categories: cats.size,
  crossStoreGroups: groups.length,
  verdicts,
  lastVerified: CATALOG_META.lastVerifiedIso,
}, null, 2));
