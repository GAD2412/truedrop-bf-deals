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
      spread: Number((highest.salePrice - lowest.salePrice).toFixed(2)),
      offers: sorted,
    });
  }
  groups.sort((a, b) => b.spread - a.spread || a.label.localeCompare(b.label));
  return groups;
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
        <div class="cmp-row ${isBest ? 'is-best' : ''}">
          <span class="cmp-store">${escapeHtml(offer.store)}</span>
          <span class="cmp-price">${formatUsd(offer.salePrice)}</span>
          <span class="cmp-delta">${escapeHtml(deltaText)}</span>
          <a class="cmp-go" href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer">Shop ↗</a>
        </div>`;
    }).join('');
    return `
      <article class="cmp-card" data-compare-group="${escapeHtml(group.id)}">
        <div class="cmp-top">
          <h3 class="cmp-title">${escapeHtml(group.label)}</h3>
          <span class="cmp-spread">${escapeHtml(spreadBadge)}</span>
        </div>
        <div class="cmp-rows">${rows}</div>
      </article>`;
  }).join('');

  return `
    <div class="compare-head">
      <h2>Side-by-Side Cross-Store Price Compare (${groups.length} matched products)</h2>
      <p>Identical models checked across multiple retailers so you avoid overpaying at a higher-priced store.</p>
    </div>
    <div class="compare-grid">${cards}</div>`;
}
