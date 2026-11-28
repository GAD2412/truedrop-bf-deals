import {
  classifyDealVerdict,
  computeDiscountPct,
  computeDollarSavings,
  formatCheckTime,
  formatUsd,
} from './verdict.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderAuditSummary(summary, catalogMeta) {
  return `
    <div class="sp"><b>${summary.totalDeals}</b><span>Verified Deals</span></div>
    <div class="sp"><b>${summary.storeCount}</b><span>Retailers</span></div>
    <div class="sp hi"><b>${summary.allTimeLows}</b><span>All-Time Lows</span></div>
    <div class="sp wn"><b>${summary.warnings}</b><span>Routine / Inflated</span></div>
    <div class="sp"><b>${escapeHtml(catalogMeta.lastVerifiedShort)}</b><span>Re-Audited</span></div>`;
}

export function renderAuditAlert(compareCount, warningCount) {
  return `
    <div class="alb ok">
      <span><strong>Top Spreads:</strong> MacBook Air M5 -$299 vs B&amp;H · PS5 Pro -$30 at PS Direct</span>
      <button type="button" class="abtn" data-action="view-compare">Compare ${compareCount}</button>
    </div>
    <div class="alb ng">
      <span><strong>Price-Hike Traps:</strong> DDR5 RAM $448 vs $109 pre-crisis · Beats Fake MSRP</span>
      <button type="button" class="abtn" data-action="view-warnings">${warningCount} Warnings</button>
    </div>`;
}

export function renderFilterToolbar(state, facets, compareCount, warningCount, mobileFiltersOpen) {
  const catOptions = facets.categories
    .map(([name, n]) => `<option value="${escapeHtml(name)}" ${state.category === name ? 'selected' : ''}>${escapeHtml(name)} (${n})</option>`)
    .join('');
  const storeOptions = facets.stores
    .map(([name, n]) => `<option value="${escapeHtml(name)}" ${state.store === name ? 'selected' : ''}>${escapeHtml(name)} (${n})</option>`)
    .join('');
  const isWarningsTab = state.view === 'deals' && state.verdict === 'warnings';

  return `
    <div class="tb">
      <div class="tg" role="tablist" aria-label="Deal views">
        <button type="button" class="tbtn ${state.view === 'deals' && !isWarningsTab ? 'on' : ''}" data-action="view-deals">All Verified Deals</button>
        <button type="button" class="tbtn ${state.view === 'compare' ? 'on' : ''}" data-action="view-compare">Cross-Store Compare (${compareCount})</button>
        <button type="button" class="tbtn ${isWarningsTab ? 'on' : ''}" data-action="view-warnings">Routine &amp; Inflated Audit (${warningCount})</button>
      </div>
      <button type="button" class="rst" data-action="reset-filters">Reset filters</button>
    </div>
    <div class="ct ${mobileFiltersOpen ? '' : 'col'}">
      <div class="fd">
        <label for="f-search">Search deals</label>
        <input id="f-search" type="search" value="${escapeHtml(state.q)}" placeholder="Product, brand, store, code...">
      </div>
      <div class="fd">
        <label for="f-category">Category</label>
        <select id="f-category"><option value="all">All categories</option>${catOptions}</select>
      </div>
      <div class="fd">
        <label for="f-store">Store</label>
        <select id="f-store"><option value="all">All stores</option>${storeOptions}</select>
      </div>
      <div class="fd">
        <label for="f-discount">Min discount</label>
        <select id="f-discount">
          <option value="0" ${state.minDiscount === 0 ? 'selected' : ''}>Any % off</option>
          <option value="20" ${state.minDiscount === 20 ? 'selected' : ''}>20%+ off</option>
          <option value="30" ${state.minDiscount === 30 ? 'selected' : ''}>30%+ off</option>
          <option value="40" ${state.minDiscount === 40 ? 'selected' : ''}>40%+ off</option>
          <option value="50" ${state.minDiscount === 50 ? 'selected' : ''}>50%+ off</option>
        </select>
      </div>
      <div class="fd">
        <label for="f-verdict">Deal signal</label>
        <select id="f-verdict">
          <option value="all" ${state.verdict === 'all' ? 'selected' : ''}>All verdicts</option>
          <option value="all-time-low" ${state.verdict === 'all-time-low' ? 'selected' : ''}>★ All-Time Low</option>
          <option value="strong-deal" ${state.verdict === 'strong-deal' ? 'selected' : ''}>✓ Strong Deal</option>
          <option value="routine-sale" ${state.verdict === 'routine-sale' ? 'selected' : ''}>~ Routine Sale</option>
          <option value="inflated-msrp" ${state.verdict === 'inflated-msrp' ? 'selected' : ''}>⚠ Inflated MSRP</option>
          <option value="warnings" ${state.verdict === 'warnings' ? 'selected' : ''}>⚠ Routine + Inflated</option>
        </select>
      </div>
      <div class="fd">
        <label for="f-sort">Sort by</label>
        <select id="f-sort">
          <option value="best-value" ${state.sort === 'best-value' ? 'selected' : ''}>Best Verified Value</option>
          <option value="biggest-pct" ${state.sort === 'biggest-pct' ? 'selected' : ''}>Biggest % Off</option>
          <option value="biggest-usd" ${state.sort === 'biggest-usd' ? 'selected' : ''}>Biggest $ Saved</option>
          <option value="lowest-price" ${state.sort === 'lowest-price' ? 'selected' : ''}>Lowest Price</option>
        </select>
      </div>
    </div>
    <button type="button" class="mtog" data-action="toggle-mobile-filters">
      <span>Filter &amp; Sort (Category, Store, % Off)</span>
      <span>${mobileFiltersOpen ? 'Hide ▲' : 'Show ▼'}</span>
    </button>`;
}

export function renderResultsMeta(state, summary) {
  const chips = [];
  if (state.q) chips.push(`Query: "${state.q}"`);
  if (state.category !== 'all') chips.push(state.category);
  if (state.store !== 'all') chips.push(state.store);
  if (state.minDiscount > 0) chips.push(`${state.minDiscount}%+ off`);
  if (state.verdict !== 'all') chips.push(`Verdict: ${state.verdict}`);
  const right = chips.length
    ? chips.map((c) => `<span class="cp">${escapeHtml(c)}</span>`).join('')
    : `<span class="cp lo">★ ${summary.allTimeLows} Low</span><span class="cp sg">✓ ${summary.strongDeals} Strong</span><span class="cp rt">~ ${summary.routineSales} Routine</span><span class="cp inf">⚠ ${summary.inflatedMsrp} Inflated</span>`;
  return `<div><strong>Showing ${summary.visibleDeals} of ${summary.totalDeals} verified deals</strong></div><div class="ch">${right}</div>`;
}

export function renderDealCard(deal, compareMap) {
  const verdict = classifyDealVerdict(deal.verdict);
  const pct = computeDiscountPct(deal.salePrice, deal.usualPrice);
  const saved = computeDollarSavings(deal.salePrice, deal.usualPrice);
  const cmp = deal.compareGroup ? compareMap.get(deal.compareGroup) : null;
  const unit = deal.priceUnit ? `<span>${escapeHtml(deal.priceUnit)}</span>` : '';
  const barWidth = Math.max(6, Math.min(100, pct));
  const offClass = deal.verdict === 'inflated-msrp' ? 'inf' : 'lo';

  let cmpPill = '';
  if (cmp && cmp.count > 1) {
    const diff = Number((deal.salePrice - cmp.lowestPrice).toFixed(2));
    const label = diff > 0
      ? `Compare ${cmp.count} · +${formatUsd(diff)} vs ${cmp.bestStore}`
      : (cmp.spread > 0
        ? (cmp.highestStore === deal.store
          ? `Compare ${cmp.count} · Lowest by ${formatUsd(cmp.spread)}`
          : `Compare ${cmp.count} · Beats ${cmp.highestStore} by ${formatUsd(cmp.spread)}`)
        : `Compare ${cmp.count} · Matched`);
    cmpPill = `<button type="button" class="tag cm" data-action="view-compare">${escapeHtml(label)}</button>`;
  }

  return `
    <article class="cd ${verdict.cardClass}" data-deal-id="${escapeHtml(deal.id)}">
      <div class="top">
        <span class="vp ${verdict.cssClass}">${verdict.icon} ${escapeHtml(verdict.label)}</span>
        <span class="stg">${escapeHtml(deal.store)}</span>
      </div>
      <h3 class="ttl">${escapeHtml(deal.product)}</h3>
      <div class="pr">
        <span class="sl">${formatUsd(deal.salePrice)}${unit}</span>
        <span class="ws">${formatUsd(deal.usualPrice)}${unit}</span>
        <span class="of ${offClass}">-${pct}% · Save ${formatUsd(saved)}</span>
      </div>
      <div class="bar" aria-hidden="true"><i style="width:${barWidth}%"></i></div>
      <p class="ev">${escapeHtml(deal.evidence)}</p>
      <div class="tgs">
        <span class="tag">${escapeHtml(deal.category)}</span>
        ${deal.promoCode ? `<span class="tag co">CODE: ${escapeHtml(deal.promoCode)}</span>` : ''}
        ${deal.promo ? `<span class="tag pm">${escapeHtml(deal.promo)}</span>` : ''}
        ${cmpPill}
      </div>
      <div class="cft">
        <div class="chk">
          <div>Checked ${escapeHtml(formatCheckTime(deal.checkedAt))}</div>
          <div>Source: ${escapeHtml(deal.sourceName)}</div>
        </div>
        <div class="act">
          <button type="button" class="aud" data-action="open-audit" data-id="${escapeHtml(deal.id)}">Audit</button>
          <a class="cta" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(deal.store)} ↗</a>
        </div>
      </div>
    </article>`;
}

export function renderEmptyState(state) {
  return `
    <div class="emp">
      <h3>No verified deals match those filters</h3>
      <p>Try lowering the minimum discount or clearing "${escapeHtml(state.q || state.category)}".</p>
      <button type="button" class="tbtn on" data-action="reset-filters">Reset all filters</button>
    </div>`;
}

export function renderDealGrid(deals, compareMap, state) {
  if (!deals.length) return renderEmptyState(state);
  return deals.map((deal) => renderDealCard(deal, compareMap)).join('');
}

export function renderDealAuditDrawer(deal, peers) {
  const verdict = classifyDealVerdict(deal.verdict);
  const pct = computeDiscountPct(deal.salePrice, deal.usualPrice);
  const saved = computeDollarSavings(deal.salePrice, deal.usualPrice);
  const unit = deal.priceUnit || '';
  const minPeerPrice = peers.length ? Math.min(...peers.map((p) => p.salePrice)) : deal.salePrice;
  const maxRef = Math.max(deal.usualPrice, deal.streetBaseline || 0, deal.salePrice);
  const scale = (v) => Math.max(6, Math.round((v / maxRef) * 100));

  const truthRows = [
    `<div class="trr"><span>Claimed Usual</span><div class="tk"><i style="width:${scale(deal.usualPrice)}%;background:#9ca3af"></i></div><strong>${formatUsd(deal.usualPrice)}</strong></div>`,
    deal.streetBaseline
      ? `<div class="trr"><span>Typical Street</span><div class="tk"><i style="width:${scale(deal.streetBaseline)}%;background:#f59e0b"></i></div><strong>${formatUsd(deal.streetBaseline)}</strong></div>`
      : '',
    `<div class="trr"><span>${escapeHtml(deal.store)} Price</span><div class="tk"><i style="width:${scale(deal.salePrice)}%;background:${deal.verdict === 'inflated-msrp' ? '#dc2626' : '#059669'}"></i></div><strong>${formatUsd(deal.salePrice)}</strong></div>`,
    minPeerPrice < deal.salePrice
      ? `<div class="trr"><span>Best Store Price</span><div class="tk"><i style="width:${scale(minPeerPrice)}%;background:#059669"></i></div><strong>${formatUsd(minPeerPrice)}</strong></div>`
      : '',
  ].filter(Boolean).join('');

  const peerHtml = peers.length > 1
    ? `<div>
         <strong>Same product at other verified stores:</strong>
         <div class="crws" style="margin-top:6px">
           ${peers.map((p) => {
             const isLowest = p.salePrice === minPeerPrice;
             const isCurrent = p.id === deal.id;
             return `
             <div class="cr ${isLowest ? 'best' : ''}">
               <span><strong>${escapeHtml(p.store)}</strong>${isCurrent ? ' (viewing)' : ''}</span>
               <b>${formatUsd(p.salePrice)}</b>
               <span class="cdl">${escapeHtml(isLowest ? 'Lowest · ' : '')}${escapeHtml(classifyDealVerdict(p.verdict).label)}</span>
               <a class="cgo" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
             </div>`;
           }).join('')}
         </div>
       </div>`
    : '';

  return `
    <div class="dr">
      <div class="drt">
        <span class="vp ${verdict.cssClass}">${verdict.icon} ${escapeHtml(verdict.label)}</span>
        <button type="button" class="aud" data-action="close-audit">Close ✕</button>
      </div>
      <h2 style="margin:0;font-size:18px;line-height:1.25">${escapeHtml(deal.product)}</h2>
      <div class="mth">
        <div><span>Sale Price</span><strong>${formatUsd(deal.salePrice)}${escapeHtml(unit)}</strong></div>
        <div><span>Usual Price</span><strong>${formatUsd(deal.usualPrice)}${escapeHtml(unit)}</strong></div>
        <div><span>Verified Drop</span><strong>-${pct}% (${formatUsd(saved)})</strong></div>
      </div>
      <div class="trb"><strong>Price-Truth Breakdown</strong>${truthRows}</div>
      <dl class="dl">
        <dt>Why this verdict</dt><dd>${escapeHtml(deal.evidence)} ${escapeHtml(verdict.summary)}</dd>
        <dt>Store</dt><dd>${escapeHtml(deal.store)}</dd>
        <dt>Category</dt><dd>${escapeHtml(deal.category)}</dd>
        <dt>Promo / Terms</dt><dd>${deal.promoCode ? `<strong>Code ${escapeHtml(deal.promoCode)}</strong> — ` : ''}${escapeHtml(deal.promo || 'Direct store markdown; no promo code required.')}</dd>
        <dt>Price Checked</dt><dd>${escapeHtml(formatCheckTime(deal.checkedAt))} (${escapeHtml(deal.checkedAt)})</dd>
        <dt>Audit Source</dt><dd><a href="${escapeHtml(deal.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(deal.sourceName)} ↗</a></dd>
      </dl>
      ${peerHtml}
      <div style="margin-top:auto;display:flex;gap:8px">
        <a class="cta" style="flex:1;justify-content:center;padding:10px 14px;font-size:13.5px" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">Go to ${escapeHtml(deal.store)} Deal ↗</a>
      </div>
    </div>`;
}
