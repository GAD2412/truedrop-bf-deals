import { CATALOG_META, DEALS } from './z-deals.js';
import { buildCompareSummaryMap, groupCrossStoreDeals, renderComparisonMatrix } from './compare.js';
import {
  DEFAULT_FILTERS,
  buildFacetOptions,
  filterDeals,
  parseHashState,
  serializeHashState,
  sortDeals,
  summarizeCatalog,
} from './filters.js';
import {
  escapeHtml,
  renderAuditAlert,
  renderAuditSummary,
  renderDealAuditDrawer,
  renderDealGrid,
  renderFilterToolbar,
  renderResultsMeta,
} from './render.js';

function loadStylesheet(href) {
  return new Promise((resolve) => {
    const existing = document.querySelector(`link[href="${href}"]`);
    if (existing) { resolve(); return; }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
    setTimeout(resolve, 600);
  });
}

function mountShell() {
  const root = document.getElementById('app');
  if (!root || document.getElementById('deal-grid')) return;
  root.innerHTML = `
<header id="app-header" class="hd">
  <div class="w hdr">
    <div class="br">
      <a href="#/" class="lg" id="brand-home"><span class="dt" aria-hidden="true"></span>TrueDrop</a>
      <p class="sb">Live-Audited Black Friday &amp; Cyber Monday Deals</p>
    </div>
    <div id="audit-summary" class="st" aria-label="Catalog audit metrics"></div>
  </div>
</header>
<main id="app-main" class="w mn">
  <section id="filter-bar" class="pn" aria-label="Search and filters"></section>
  <div id="audit-alert" class="al" role="status"></div>
  <section id="compare-section" class="pn cs" aria-label="Cross-store comparison" hidden></section>
  <section id="deals-section" aria-label="Verified deals">
    <div id="results-meta" class="mt"></div>
    <div id="deal-grid" class="gd"></div>
  </section>
</main>
<aside id="audit-drawer" class="bd" aria-modal="true" role="dialog" aria-label="Deal price audit" hidden></aside>
<footer id="app-footer" class="ft">
  <div class="w fti"><p>TrueDrop verifies live Black Friday &amp; Cyber Monday listings across 27 major retailers.</p><p id="footer-meta"></p></div>
</footer>`;
}

export async function initDealFinder() {
  await loadStylesheet('./style.css');
  mountShell();
  const els = {
    summary: document.getElementById('audit-summary'),
    filterBar: document.getElementById('filter-bar'),
    alert: document.getElementById('audit-alert'),
    compare: document.getElementById('compare-section'),
    resultsMeta: document.getElementById('results-meta'),
    grid: document.getElementById('deal-grid'),
    drawer: document.getElementById('audit-drawer'),
    footerMeta: document.getElementById('footer-meta'),
  };

  const facets = buildFacetOptions(DEALS);
  const compareGroups = groupCrossStoreDeals(DEALS);
  const compareMap = buildCompareSummaryMap(compareGroups);
  const byId = new Map(DEALS.map((d) => [d.id, d]));

  let state = parseHashState(window.location.hash);
  let mobileFiltersOpen = false;

  function syncHash() {
    const next = serializeHashState(state);
    if (window.location.hash !== next) history.replaceState(null, '', next);
  }

  function renderAll(refocusSearch = false) {
    const visible = sortDeals(filterDeals(DEALS, state), state.sort, state);
    const summary = summarizeCatalog(DEALS, visible);
    els.summary.innerHTML = renderAuditSummary(summary, CATALOG_META);

    const activeSearchPos = refocusSearch && document.activeElement?.id === 'f-search'
      ? document.activeElement.selectionStart
      : null;

    els.filterBar.innerHTML = renderFilterToolbar(state, facets, compareGroups.length, summary.warnings, mobileFiltersOpen);
    if (activeSearchPos !== null) {
      const inp = document.getElementById('f-search');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(activeSearchPos, activeSearchPos);
      }
    }

    els.alert.hidden = state.view === 'compare' || state.verdict === 'warnings';
    if (!els.alert.hidden) {
      els.alert.innerHTML = renderAuditAlert(compareGroups.length, summary.warnings);
    }

    if (state.view === 'compare') {
      const needle = (state.q || '').trim().toLowerCase();
      const filteredGroups = compareGroups.filter((g) => {
        if (state.category !== 'all' && g.category !== state.category) return false;
        if (state.store !== 'all' && !g.offers.some((o) => o.store === state.store)) return false;
        if (needle && !g.label.toLowerCase().includes(needle) && !g.offers.some((o) => o.store.toLowerCase().includes(needle))) return false;
        return true;
      });
      els.compare.hidden = false;
      const cap = state.minDiscount > 0 ? 4 : 0;
      els.compare.innerHTML = renderComparisonMatrix(filteredGroups, escapeHtml, cap);
    } else {
      els.compare.hidden = true;
      els.compare.innerHTML = '';
    }

    els.resultsMeta.innerHTML = renderResultsMeta(state, summary);
    els.grid.innerHTML = renderDealGrid(visible, compareMap, state);
    els.footerMeta.textContent = `${DEALS.length} deals audited · Last checked ${CATALOG_META.lastVerifiedIso}`;

    const activeDeal = state.dealId ? byId.get(state.dealId) : null;
    if (activeDeal) {
      const peers = activeDeal.compareGroup
        ? DEALS.filter((d) => d.compareGroup === activeDeal.compareGroup).sort((a, b) => a.salePrice - b.salePrice)
        : [activeDeal];
      els.drawer.innerHTML = renderDealAuditDrawer(activeDeal, peers);
      els.drawer.hidden = false;
    } else {
      els.drawer.hidden = true;
      els.drawer.innerHTML = '';
    }
    syncHash();
  }

  function updateState(patch, refocusSearch = false) {
    state = { ...state, ...patch };
    renderAll(refocusSearch);
  }

  els.filterBar.addEventListener('input', (e) => {
    if (e.target.id === 'f-search') updateState({ q: e.target.value }, true);
  });

  els.filterBar.addEventListener('change', (e) => {
    const { id, value } = e.target;
    if (id === 'f-category') updateState({ category: value });
    else if (id === 'f-store') updateState({ store: value });
    else if (id === 'f-discount') updateState({ minDiscount: Number(value) || 0 });
    else if (id === 'f-verdict') updateState({ verdict: value });
    else if (id === 'f-sort') updateState({ sort: value });
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) {
      if (e.target === els.drawer) updateState({ dealId: null });
      return;
    }
    const action = btn.dataset.action;
    if (action === 'reset-filters') updateState({ ...DEFAULT_FILTERS });
    else if (action === 'view-deals') updateState({ view: 'deals', verdict: state.verdict === 'warnings' ? 'all' : state.verdict });
    else if (action === 'view-compare') updateState({ view: 'compare', verdict: 'all' });
    else if (action === 'view-warnings') updateState({ view: 'deals', verdict: 'warnings' });
    else if (action === 'open-audit') updateState({ dealId: btn.dataset.id });
    else if (action === 'close-audit') updateState({ dealId: null });
    else if (action === 'toggle-mobile-filters') { mobileFiltersOpen = !mobileFiltersOpen; renderAll(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.dealId) updateState({ dealId: null });
  });

  window.addEventListener('hashchange', () => {
    state = parseHashState(window.location.hash);
    renderAll();
  });

  renderAll();
}

initDealFinder();
