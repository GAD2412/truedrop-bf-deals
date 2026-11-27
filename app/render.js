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
    <div class="stat-pill">
      <span class="stat-val">${summary.totalDeals}</span>
      <span class="stat-lbl">Verified Deals</span>
    </div>
    <div class="stat-pill">
      <span class="stat-val">${summary.storeCount}</span>
      <span class="stat-lbl">Retailers</span>
    </div>
    <div class="stat-pill is-low">
      <span class="stat-val">${summary.allTimeLows}</span>
      <span class="stat-lbl">All-Time Lows</span>
    </div>
    <div class="stat-pill is-warn">
      <span class="stat-val">${summary.warnings}</span>
      <span class="stat-lbl">Routine / Inflated</span>
    </div>
    <div class="stat-pill">
      <span class="stat-val">${escapeHtml(catalogMeta.lastVerifiedShort)}</span>
      <span class="stat-lbl">Last Audited</span>
    </div>`;
}

export function renderFilterToolbar(state, facets, compareCount, warningCount) {
  const catOptions = facets.categories
    .map(([name, n]) => `<option value="${escapeHtml(name)}" ${state.category === name ? 'selected' : ''}>${escapeHtml(name)} (${n})</option>`)
    .join('');
  const storeOptions = facets.stores
    .map(([name, n]) => `<option value="${escapeHtml(name)}" ${state.store === name ? 'selected' : ''}>${escapeHtml(name)} (${n})</option>`)
    .join('');
  const isWarningsTab = state.view === 'deals' && state.verdict === 'warnings';

  return `
    <div class="view-tabs">
      <div class="tab-group" role="tablist" aria-label="Deal views">
        <button type="button" class="tab-btn ${state.view === 'deals' && !isWarningsTab ? 'active' : ''}" data-action="view-deals">All Verified Deals</button>
        <button type="button" class="tab-btn ${state.view === 'compare' ? 'active' : ''}" data-action="view-compare">Cross-Store Compare (${compareCount})</button>
        <button type="button" class="tab-btn ${isWarningsTab ? 'active' : ''}" data-action="view-warnings">Routine &amp; Inflated Audit (${warningCount})</button>
      </div>
      <button type="button" class="reset-btn" data-action="reset-filters">Reset filters</button>
    </div>
    <div class="controls-grid">
      <div class="field">
        <label for="f-search">Search deals</label>
        <input id="f-search" type="search" value="${escapeHtml(state.q)}" placeholder="Product, brand, store, code...">
      </div>
      <div class="field">
        <label for="f-category">Category</label>
        <select id="f-category">
          <option value="all">All categories</option>
          ${catOptions}
        </select>
      </div>
      <div class="field">
        <label for="f-store">Store</label>
        <select id="f-store">
          <option value="all">All stores</option>
          ${storeOptions}
        </select>
      </div>
      <div class="field">
        <label for="f-discount">Min discount</label>
        <select id="f-discount">
          <option value="0" ${state.minDiscount === 0 ? 'selected' : ''}>Any % off</option>
          <option value="20" ${state.minDiscount === 20 ? 'selected' : ''}>20%+ off</option>
          <option value="30" ${state.minDiscount === 30 ? 'selected' : ''}>30%+ off</option>
          <option value="40" ${state.minDiscount === 40 ? 'selected' : ''}>40%+ off</option>
          <option value="50" ${state.minDiscount === 50 ? 'selected' : ''}>50%+ off</option>
        </select>
      </div>
      <div class="field">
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
      <div class="field">
        <label for="f-sort">Sort by</label>
        <select id="f-sort">
          <option value="best-value" ${state.sort === 'best-value' ? 'selected' : ''}>Best Verified Value</option>
          <option value="biggest-pct" ${state.sort === 'biggest-pct' ? 'selected' : ''}>Biggest % Off</option>
          <option value="biggest-usd" ${state.sort === 'biggest-usd' ? 'selected' : ''}>Biggest $ Saved</option>
          <option value="lowest-price" ${state.sort === 'lowest-price' ? 'selected' : ''}>Lowest Price</option>
        </select>
      </div>
    </div>`;
}

export function renderResultsMeta(state, visibleCount, totalCount) {
  const chips = [];
  if (state.q) chips.push(`Query: "${state.q}"`);
  if (state.category !== 'all') chips.push(state.category);
  if (state.store !== 'all') chips.push(state.store);
  if (state.minDiscount > 0) chips.push(`${state.minDiscount}%+ off`);
  if (state.verdict !== 'all') chips.push(`Verdict: ${state.verdict}`);
  const chipHtml = chips.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('');
  return `
    <div><strong>Showing ${visibleCount} of ${totalCount} verified deals</strong></div>
    <div class="active-chips">${chipHtml}</div>`;
}

export function renderDealCard(deal, compareLookup) {
  const verdict = classifyDealVerdict(deal.verdict);
  const pct = computeDiscountPct(deal.salePrice, deal.usualPrice);
  const saved = computeDollarSavings(deal.salePrice, deal.usualPrice);
  const peerCount = deal.compareGroup ? (compareLookup.get(deal.compareGroup) || 0) : 0;
  const priceSuffix = deal.priceUnit ? `<span>${escapeHtml(deal.priceUnit)}</span>` : '';

  return `
    <article class="deal-card ${verdict.cardClass}" data-deal-id="${escapeHtml(deal.id)}">
      <div class="card-top">
        <span class="verdict-pill ${verdict.cssClass}">${verdict.icon} ${escapeHtml(verdict.label)}</span>
        <span class="store-tag">${escapeHtml(deal.store)}</span>
      </div>
      <h3 class="deal-title">${escapeHtml(deal.product)}</h3>
      <div class="price-row">
        <span class="sale-price">${formatUsd(deal.salePrice)}${priceSuffix}</span>
        <span class="usual-price">${formatUsd(deal.usualPrice)}${priceSuffix}</span>
        <span class="off-badge">-${pct}% · Save ${formatUsd(saved)}</span>
      </div>
      <p class="evidence-line">${escapeHtml(deal.evidence)}</p>
      <div class="tag-row">
        <span class="meta-tag">${escapeHtml(deal.category)}</span>
        ${deal.promo ? `<span class="meta-tag is-promo">${escapeHtml(deal.promo)}</span>` : ''}
        ${peerCount > 1 ? `<button type="button" class="meta-tag is-cmp" data-action="view-compare">Compare ${peerCount} stores</button>` : ''}
      </div>
      <div class="card-foot">
        <div class="check-meta">
          <div>Checked ${escapeHtml(formatCheckTime(deal.checkedAt))}</div>
          <div>Source: ${escapeHtml(deal.sourceName)}</div>
        </div>
        <div class="card-actions">
          <button type="button" class="audit-btn" data-action="open-audit" data-id="${escapeHtml(deal.id)}">Audit</button>
          <a class="cta-link" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">Shop ↗</a>
        </div>
      </div>
    </article>`;
}

export function renderEmptyState(state) {
  return `
    <div class="empty-box">
      <h3>No verified deals match those filters</h3>
      <p>Try lowering the minimum discount or clearing "${escapeHtml(state.q || state.category)}".</p>
      <button type="button" class="tab-btn active" data-action="reset-filters">Reset all filters</button>
    </div>`;
}

export function renderDealGrid(deals, compareLookup, state) {
  if (!deals.length) return renderEmptyState(state);
  return deals.map((deal) => renderDealCard(deal, compareLookup)).join('');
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
             <div class="cmp-row ${isLowest ? 'is-best' : ''}">
               <span class="cmp-store">${escapeHtml(p.store)}${isCurrent ? ' (viewing)' : ''}</span>
               <span class="cmp-price">${formatUsd(p.salePrice)}</span>
               <span class="cmp-delta">${escapeHtml(isLowest ? 'Lowest · ' : '')}${escapeHtml(classifyDealVerdict(p.verdict).label)}</span>
               <a class="cmp-go" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>
             </div>`;
           }).join('')}
         </div>
       </div>`
    : '';

  return `
    <div class="drawer-panel">
      <div class="drawer-top">
        <span class="verdict-pill ${verdict.cssClass}">${verdict.icon} ${escapeHtml(verdict.label)}</span>
        <button type="button" class="close-btn" data-action="close-audit">Close ✕</button>
      </div>
      <h2 style="margin:0;font-size:19px;line-height:1.25">${escapeHtml(deal.product)}</h2>
      <div class="math-box">
        <div class="math-cell"><span>Sale Price</span><strong>${formatUsd(deal.salePrice)}${escapeHtml(unit)}</strong></div>
        <div class="math-cell"><span>Usual Price</span><strong>${formatUsd(deal.usualPrice)}${escapeHtml(unit)}</strong></div>
        <div class="math-cell"><span>Verified Drop</span><strong>-${pct}% (${formatUsd(saved)})</strong></div>
      </div>
      <dl class="audit-dl">
        <dt>Why this verdict</dt><dd>${escapeHtml(deal.evidence)} ${escapeHtml(verdict.summary)}</dd>
        <dt>Store</dt><dd>${escapeHtml(deal.store)}</dd>
        <dt>Category</dt><dd>${escapeHtml(deal.category)}</dd>
        <dt>Conditions</dt><dd>${escapeHtml(deal.promo || 'Direct store markdown; no promo code required.')}</dd>
        <dt>Price Checked</dt><dd>${escapeHtml(formatCheckTime(deal.checkedAt))} (${escapeHtml(deal.checkedAt)})</dd>
        <dt>Audit Source</dt><dd><a href="${escapeHtml(deal.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(deal.sourceName)} ↗</a></dd>
      </dl>
      ${peerHtml}
      <div style="margin-top:auto;display:flex;gap:8px">
        <a class="cta-link" style="flex:1;justify-content:center;padding:10px 14px;font-size:14px" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">Go to ${escapeHtml(deal.store)} Deal ↗</a>
      </div>
    </div>`;
}
