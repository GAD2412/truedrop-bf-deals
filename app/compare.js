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
  groups.sort((a, b) => b.spread - a.spread || a.label.localeCompare(b.label));
  return groups;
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

export function renderComparisonMatrix(groups, escapeHtml) {
  if (!groups.length) return '';
  const cards = groups.map((group) => {
    const spreadBadge = group.spread > 0
      ? `Save up to ${formatUsd(group.spread)} by picking store`
      : 'Exact price match across stores';
    const rows = group.offers.map((offer) => {
      const isBest = offer.salePrice === group.lowestPrice;
      const diff = Number((offer.salePrice - group.lowestPrice).toFixed(2));
      const pct = computeDiscountPct(offer.salePrice, offer.usualPrice);
      const verdict = classifyDealVerdict(offer.verdict);
      const deltaText = isBest
        ? `Lowest · -${pct}%`
        : `+${formatUsd(diff)} more · ${verdict.label}`;
      return `
        <div class="cmp-row ${isBest ? 'best' : ''}">
          <span class="cmp-st">${escapeHtml(offer.store)}</span>
          <span class="cmp-pr">${formatUsd(offer.salePrice)}</span>
          <span class="cmp-dl">${escapeHtml(deltaText)}</span>
          <a class="cmp-go" href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer">Shop ↗</a>
        </div>`;
    }).join('');
    return `
      <article class="cmp-card" data-compare-group="${escapeHtml(group.id)}">
        <div class="cmp-top">
          <h3 class="cmp-t">${escapeHtml(group.label)}</h3>
          <span class="cmp-sp">${escapeHtml(spreadBadge)}</span>
        </div>
        <div class="cmp-rows">${rows}</div>
      </article>`;
  }).join('');

  return `
    <div class="cmp-hd">
      <h2>Side-by-Side Cross-Store Price Compare (${groups.length} matched products)</h2>
      <p>Identical models audited across multiple retailers so you avoid overpaying.</p>
    </div>
    <div class="cmp-grid">${cards}</div>`;
}
