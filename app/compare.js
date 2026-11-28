import { classifyDealVerdict, computeDiscountPct, formatUsd } from './verdict.js';

export function groupCrossStoreDeals(deals) {
  const map = new Map();
  for (const deal of deals) {
    if (!deal.compareGroup) continue;
    const list = map.get(deal.compareGroup) || [];
    list.push(deal);
    map.set(deal.compareGroup, list);
  }
  const groups = [];
  for (const [id, offers] of map.entries()) {
    if (offers.length < 2) continue;
    const sorted = [...offers].sort((a, b) => a.salePrice - b.salePrice);
    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];
    groups.push({
      id,
      label: lowest.compareLabel || lowest.product,
      category: lowest.category,
      lowestPrice: lowest.salePrice,
      highestPrice: highest.salePrice,
      bestStore: lowest.store,
      highestStore: highest.store,
      spread: Number((highest.salePrice - lowest.salePrice).toFixed(2)),
      offers: sorted,
    });
  }
  groups.sort((a, b) => b.spread - a.spread || b.offers.length - a.offers.length || a.label.localeCompare(b.label));
  // Interleave top 4 across distinct categories so the comparison showcase spans multiple product types
  const top = [];
  const seenCats = new Set();
  const seenIds = new Set();
  for (const g of groups) {
    if (top.length < 4 && !seenCats.has(g.category)) {
      top.push(g);
      seenCats.add(g.category);
      seenIds.add(g.id);
    }
  }
  return [...top, ...groups.filter((g) => !seenIds.has(g.id))];
}

export function buildCompareSummaryMap(groups) {
  const out = new Map();
  for (const g of groups) {
    out.set(g.id, {
      count: g.offers.length,
      lowestPrice: g.lowestPrice,
      highestPrice: g.highestPrice,
      bestStore: g.bestStore,
      highestStore: g.highestStore,
      spread: g.spread,
    });
  }
  return out;
}

export function findLowestStoreOffer(offers) {
  if (!offers || !offers.length) return null;
  return offers.reduce((best, cur) => (cur.salePrice < best.salePrice ? cur : best), offers[0]);
}

export function renderComparisonMatrix(groups, escapeHtml, maxVisible = 0) {
  if (!groups.length) return '';
  const shown = maxVisible > 0 ? groups.slice(0, maxVisible) : groups;
  const cards = shown.map((group) => {
    const spreadBadge = group.spread > 0
      ? `Save up to ${formatUsd(group.spread)}`
      : 'Exact price match';
    const rows = group.offers.map((offer) => {
      const isBest = offer.salePrice === group.lowestPrice;
      const diff = Number((offer.salePrice - group.lowestPrice).toFixed(2));
      const pct = computeDiscountPct(offer.salePrice, offer.usualPrice);
      const verdict = classifyDealVerdict(offer.verdict);
      const deltaText = isBest
        ? `Lowest · -${pct}%`
        : `+${formatUsd(diff)} more · ${verdict.label}`;
      return `
        <div class="cr ${isBest ? 'best' : ''}">
          <span><strong>${escapeHtml(offer.store)}</strong></span>
          <b>${formatUsd(offer.salePrice)}</b>
          <span class="cdl">${escapeHtml(deltaText)}</span>
          <a class="cgo" href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer">Shop ↗</a>
        </div>`;
    }).join('');
    return `
      <article class="cc" data-compare-group="${escapeHtml(group.id)}">
        <div class="ctop">
          <h3 class="cttl">${escapeHtml(group.label)}</h3>
          <span class="csp lo">${escapeHtml(spreadBadge)}</span>
        </div>
        <div class="crws">${rows}</div>
      </article>`;
  }).join('');

  return `
    <div class="chd">
      <h2>Cross-Store Price Compare (${groups.length} matched products${shown.length < groups.length ? `, top ${shown.length} shown` : ''})</h2>
      <p>Identical models checked at 2–3 stores so you pick the real lowest price.</p>
    </div>
    <div class="cg">${cards}</div>`;
}
