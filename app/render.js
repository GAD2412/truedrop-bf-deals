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
    <div class="stat"><b>${summary.totalDeals}</b><span>Verified Deals</span></div>
    <div class="stat"><b>${summary.storeCount}</b><span>Retailers</span></div>
    <div class="stat lo"><b>${summary.allTimeLows}</b><span>All-Time Lows</span></div>
    <div class="stat wn"><b>${summary.warnings}</b><span>Routine / Inflated</span></div>
    <div class="stat"><b>${escapeHtml(catalogMeta.lastVerifiedShort)}</b><span>Last Audited</span></div>`;
}

export function renderAuditAlert(compareCount, warningCount) {
  return `
    <div><strong>Audit Alert:</strong> Amazon beats B&amp;H by $299 on MacBook Air M5 · Walmart beats Amazon by $61 on Ninja Crispi · Target +$31 on AirPods Pro 3.</div>
    <div class="alert-act">
      <button type="button" class="al-btn" data-action="view-compare">Compare ${compareCount}</button>
      <button type="button" class="al-btn" data-action="view-warnings">${warningCount} Warnings</button>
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
    <div class="tabs">
      <div class="tab-grp" role="tablist" aria-label="Deal views">
        <button type="button" class="tab ${state.view === 'deals' && !isWarningsTab ? 'on' : ''}" data-action="view-deals">All Verified Deals</button>
        <button type="button" class="tab ${state.view === 'compare' ? 'on' : ''}" data-action="view-compare">Cross-Store Compare (${compareCount})</button>
        <button type="button" class="tab ${isWarningsTab ? 'on' : ''}" data-action="view-warnings">Routine &amp; Inflated Audit (${warningCount})</button>
      </div>
      <button type="button" class="rst" data-action="reset-filters">Reset filters</button>
    </div>
    <div class="ctl-row ${mobileFiltersOpen ? '' : 'is-collapsed'}">
      <div class="fld">
        <label for="f-search">Search deals</label>
        <input id="f-search" type="search" value="${escapeHtml(state.q)}" placeholder="Product, brand, store, code...">
      </div>
      <div class="fld">
        <label for="f-category">Category</label>
        <select id="f-category"><option value="all">All categories</option>${catOptions}</select>
      </div>
      <div class="fld">
        <label for="f-store">Store</label>
        <select id="f-store"><option value="all">All stores</option>${storeOptions}</select>
      </div>
      <div class="fld">
        <label for="f-discount">Min discount</label>
        <select id="f-discount">
          <option value="0" ${state.minDiscount === 0 ? 'selected' : ''}>Any % off</option>
          <option value="20" ${state.minDiscount === 20 ? 'selected' : ''}>20%+ off</option>
          <option value="30" ${state.minDiscount === 30 ? 'selected' : ''}>30%+ off</option>
          <option value="40" ${state.minDiscount === 40 ? 'selected' : ''}>40%+ off</option>
          <option value="50" ${state.minDiscount === 50 ? 'selected' : ''}>50%+ off</option>
        </select>
      </div>
      <div class="fld">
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
      <div class="fld">
        <label for="f-sort">Sort by</label>
        <select id="f-sort">
          <option value="best-value" ${state.sort === 'best-value' ? 'selected' : ''}>Best Verified Value</option>
          <option value="biggest-pct" ${state.sort === 'biggest-pct' ? 'selected' : ''}>Biggest % Off</option>
          <option value="biggest-usd" ${state.sort === 'biggest-usd' ? 'selected' : ''}>Biggest $ Saved</option>
          <option value="lowest-price" ${state.sort === 'lowest-price' ? 'selected' : ''}>Lowest Price</option>
        </select>
      </div>
    </div>
    <button type="button" class="mob-tog" data-action="toggle-mobile-filters">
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
    ? chips.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('')
    : `<span class="chip c-lo">★ ${summary.allTimeLows} Low</span><span class="chip c-st">✓ ${summary.strongDeals} Strong</span><span class="chip c-rt">~ ${summary.routineSales} Routine</span><span class="chip c-in">⚠ ${summary.inflatedMsrp} Inflated</span>`;
  return `<div><strong>Showing ${summary.visibleDeals} of ${summary.totalDeals} verified deals</strong></div><div class="chips">${right}</div>`;
}

export function renderDealCard(deal, compareMap) {
  const verdict = classifyDealVerdict(deal.verdict);
  const pct = computeDiscountPct(deal.salePrice, deal.usualPrice);
  const saved = computeDollarSavings(deal.salePrice, deal.usualPrice);
  const cmp = deal.compareGroup ? compareMap.get(deal.compareGroup) : null;
  const unit = deal.priceUnit ? `<span>${escapeHtml(deal.priceUnit)}</span>` : '';
  const barWidth = Math.max(6, Math.min(100, pct));

  let cmpPill = '';
  if (cmp && cmp.count > 1) {
    const diff = Number((deal.salePrice - cmp.lowestPrice).toFixed(2));
    const label = diff > 0
      ? `Compare ${cmp.count} · +${formatUsd(diff)} vs ${cmp.bestStore}`
      : (cmp.spread > 0 ? `Compare ${cmp.count} · Beats ${cmp.highestStore} by ${formatUsd(cmp.spread)}` : `Compare ${cmp.count} · Matched`);
    cmpPill = `<button type="button" class="tg cm" data-action="view-compare">${escapeHtml(label)}</button>`;
  }

  return `
    <article class="card ${verdict.cardClass}" data-deal-id="${escapeHtml(deal.id)}">
      <div class="c-top">
        <span class="vp ${verdict.cssClass}">${verdict.icon} ${escapeHtml(verdict.label)}</span>
        <span class="st-tag">${escapeHtml(deal.store)}</span>
      </div>
      <h3 class="c-ttl">${escapeHtml(deal.product)}</h3>
      <div class="pr-row">
        <span class="sale">${formatUsd(deal.salePrice)}${unit}</span>
        <span class="was">${formatUsd(deal.usualPrice)}${unit}</span>
        <span class="off">-${pct}% · Save ${formatUsd(saved)}</span>
      </div>
      <div class="bar" aria-hidden="true"><i style="width:${barWidth}%"></i></div>
      <p class="ev">${escapeHtml(deal.evidence)}</p>
      <div class="tags">
        <span class="tg">${escapeHtml(deal.category)}</span>
        ${deal.promo ? `<span class="tg pr">${escapeHtml(deal.promo)}</span>` : ''}
        ${cmpPill}
      </div>
      <div class="c-ft">
        <div class="chk">
          <div>Checked ${escapeHtml(formatCheckTime(deal.checkedAt))}</div>
          <div>Source: ${escapeHtml(deal.sourceName)}</div>
        </div>
        <div class="acts">
          <button type="button" class="aud" data-action="open-audit" data-id="${escapeHtml(deal.id)}">Audit</button>
          <a class="cta" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(deal.store)} ↗</a>
        </div>
      </div>
    </article>`;
}

export function renderEmptyState(state) {
  return `
    <div class="empty">
      <h3>No verified deals match those filters</h3>
      <p>Try lowering the minimum discount or clearing "${escapeHtml(state.q || state.category)}".</p>
      <button type="button" class="tab on" data-action="reset-filters">Reset all filters</button>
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
  const peerHtml = peers.length > 1
    ? `<div>
         <strong>Same product at other verified stores:</strong>
         <div class="cmp-rows" style="margin-top:6px">
           ${peers.map((p) => {
             const isLowest = p.salePrice === minPeerPrice;
             const isCurrent = p.id === deal.id;
             return `
             <div class="cmp-row ${isLowest ? 'best' : ''}">
               <span class="cmp-st">${escapeHtml(p.store)}${isCurrent ? ' (viewing)' : ''}</span>
               <span class="cmp-pr">${formatUsd(p.salePrice)}</span>
               <span class="cmp-dl">${escapeHtml(isLowest ? 'Lowest · ' : '')}${escapeHtml(classifyDealVerdict(p.verdict).label)}</span>
               <a class="cmp-go" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
             </div>`;
           }).join('')}
         </div>
       </div>`
    : '';

  return `
    <div class="drawer">
      <div class="dr-top">
        <span class="vp ${verdict.cssClass}">${verdict.icon} ${escapeHtml(verdict.label)}</span>
        <button type="button" class="aud" data-action="close-audit">Close ✕</button>
      </div>
      <h2 style="margin:0;font-size:18px;line-height:1.25">${escapeHtml(deal.product)}</h2>
      <div class="math">
        <div><span>Sale Price</span><strong>${formatUsd(deal.salePrice)}${escapeHtml(unit)}</strong></div>
        <div><span>Usual Price</span><strong>${formatUsd(deal.usualPrice)}${escapeHtml(unit)}</strong></div>
        <div><span>Verified Drop</span><strong>-${pct}% (${formatUsd(saved)})</strong></div>
      </div>
      <dl class="dl">
        <dt>Why this verdict</dt><dd>${escapeHtml(deal.evidence)} ${escapeHtml(verdict.summary)}</dd>
        <dt>Store</dt><dd>${escapeHtml(deal.store)}</dd>
        <dt>Category</dt><dd>${escapeHtml(deal.category)}</dd>
        <dt>Conditions</dt><dd>${escapeHtml(deal.promo || 'Direct store markdown; no promo code required.')}</dd>
        <dt>Price Checked</dt><dd>${escapeHtml(formatCheckTime(deal.checkedAt))} (${escapeHtml(deal.checkedAt)})</dd>
        <dt>Audit Source</dt><dd><a href="${escapeHtml(deal.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(deal.sourceName)} ↗</a></dd>
      </dl>
      ${peerHtml}
      <div style="margin-top:auto;display:flex;gap:8px">
        <a class="cta" style="flex:1;justify-content:center;padding:10px 14px;font-size:13.5px" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">Go to ${escapeHtml(deal.store)} Deal ↗</a>
      </div>
    </div>`;
}
