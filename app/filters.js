import { computeDiscountPct, computeDollarSavings, scoreDealAuthenticity } from './verdict.js';

export const DEFAULT_FILTERS = {
  q: '',
  category: 'all',
  store: 'all',
  minDiscount: 0,
  verdict: 'all',
  sort: 'best-value',
  view: 'deals',
  dealId: null,
};

export function buildFacetOptions(deals) {
  const categories = new Map();
  const stores = new Map();
  const verdicts = new Map();
  for (const d of deals) {
    categories.set(d.category, (categories.get(d.category) || 0) + 1);
    stores.set(d.store, (stores.get(d.store) || 0) + 1);
    verdicts.set(d.verdict, (verdicts.get(d.verdict) || 0) + 1);
  }
  return {
    categories: [...categories.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    stores: [...stores.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    verdicts,
  };
}

export function filterDeals(deals, state) {
  const needle = (state.q || '').trim().toLowerCase();
  const minOff = Number(state.minDiscount) || 0;
  return deals.filter((deal) => {
    if (state.category !== 'all' && deal.category !== state.category) return false;
    if (state.store !== 'all' && deal.store !== state.store) return false;
    if (state.verdict === 'warnings') {
      if (deal.verdict !== 'routine-sale' && deal.verdict !== 'inflated-msrp') return false;
    } else if (state.verdict !== 'all' && deal.verdict !== state.verdict) {
      return false;
    }
    const pct = computeDiscountPct(deal.salePrice, deal.usualPrice);
    if (pct < minOff) return false;
    if (needle) {
      const hay = `${deal.product} ${deal.store} ${deal.category} ${deal.evidence} ${deal.promo || ''} ${deal.promoCode || ''} ${deal.sourceName}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}

export function diversifyTopDeals(sortedDeals) {
  const picked = [];
  const seenCats = new Set();
  const seenStores = new Set();
  const seenGroups = new Set();
  const pickedIds = new Set();
  // Prefer flagship high-savings deals across distinct categories and stores for the top 6 shelf
  for (const pass of ['strict', 'cat-only']) {
    for (const deal of sortedDeals) {
      if (picked.length >= 6) break;
      if (pickedIds.has(deal.id) || seenCats.has(deal.category)) continue;
      if (deal.compareGroup && seenGroups.has(deal.compareGroup)) continue;
      if (pass === 'strict' && seenStores.has(deal.store)) continue;
      picked.push(deal);
      pickedIds.add(deal.id);
      seenCats.add(deal.category);
      seenStores.add(deal.store);
      if (deal.compareGroup) seenGroups.add(deal.compareGroup);
    }
  }
  return [...picked, ...sortedDeals.filter((d) => !pickedIds.has(d.id))];
}

export function sortDeals(deals, sortBy, state = DEFAULT_FILTERS) {
  const copy = [...deals];
  if (state.verdict === 'warnings' && sortBy === 'best-value') {
    copy.sort((a, b) => {
      const aInf = a.verdict === 'inflated-msrp' ? 1 : 0;
      const bInf = b.verdict === 'inflated-msrp' ? 1 : 0;
      const aHw = a.priceUnit ? 0 : 1;
      const bHw = b.priceUnit ? 0 : 1;
      const aGap = a.streetBaseline ? (a.salePrice / a.streetBaseline) : 0;
      const bGap = b.streetBaseline ? (b.salePrice / b.streetBaseline) : 0;
      return bInf - aInf
        || bHw - aHw
        || bGap - aGap
        || computeDiscountPct(b.salePrice, b.usualPrice) - computeDiscountPct(a.salePrice, a.usualPrice);
    });
    return copy;
  }
  copy.sort((a, b) => {
    if (sortBy === 'biggest-pct') {
      return computeDiscountPct(b.salePrice, b.usualPrice) - computeDiscountPct(a.salePrice, a.usualPrice)
        || computeDollarSavings(b.salePrice, b.usualPrice) - computeDollarSavings(a.salePrice, a.usualPrice);
    }
    if (sortBy === 'biggest-usd') {
      return computeDollarSavings(b.salePrice, b.usualPrice) - computeDollarSavings(a.salePrice, a.usualPrice)
        || computeDiscountPct(b.salePrice, b.usualPrice) - computeDiscountPct(a.salePrice, a.usualPrice);
    }
    if (sortBy === 'lowest-price') {
      return a.salePrice - b.salePrice || scoreDealAuthenticity(b) - scoreDealAuthenticity(a);
    }
    return scoreDealAuthenticity(b) - scoreDealAuthenticity(a) || a.product.localeCompare(b.product);
  });
  const isDefaultFeed = sortBy === 'best-value'
    && state.category === 'all'
    && state.store === 'all'
    && state.verdict === 'all'
    && !state.q
    && Number(state.minDiscount) === 0;
  return isDefaultFeed ? diversifyTopDeals(copy) : copy;
}

export function summarizeCatalog(allDeals, visibleDeals) {
  const stores = new Set(allDeals.map((d) => d.store));
  let allTimeLows = 0;
  let strongDeals = 0;
  let routineSales = 0;
  let inflatedMsrp = 0;
  for (const d of allDeals) {
    if (d.verdict === 'all-time-low') allTimeLows += 1;
    else if (d.verdict === 'strong-deal') strongDeals += 1;
    else if (d.verdict === 'routine-sale') routineSales += 1;
    else inflatedMsrp += 1;
  }
  return {
    totalDeals: allDeals.length,
    visibleDeals: visibleDeals.length,
    storeCount: stores.size,
    allTimeLows,
    strongDeals,
    routineSales,
    inflatedMsrp,
    warnings: routineSales + inflatedMsrp,
  };
}

export function parseHashState(hash) {
  const clean = (hash || '').replace(/^#\/?/, '');
  if (clean.startsWith('deal/')) {
    return { ...DEFAULT_FILTERS, dealId: decodeURIComponent(clean.slice(5)) };
  }
  const [route, query = ''] = clean.split('?');
  const params = new URLSearchParams(query);
  return {
    q: params.get('q') || '',
    category: params.get('cat') || 'all',
    store: params.get('store') || 'all',
    minDiscount: Number(params.get('min')) || 0,
    verdict: params.get('verdict') || 'all',
    sort: params.get('sort') || 'best-value',
    view: route === 'compare' ? 'compare' : 'deals',
    dealId: params.get('deal') || null,
  };
}

export function serializeHashState(state) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.category !== 'all') params.set('cat', state.category);
  if (state.store !== 'all') params.set('store', state.store);
  if (Number(state.minDiscount) > 0) params.set('min', String(state.minDiscount));
  if (state.verdict !== 'all') params.set('verdict', state.verdict);
  if (state.sort !== 'best-value') params.set('sort', state.sort);
  if (state.dealId) params.set('deal', state.dealId);
  const prefix = state.view === 'compare' ? '#/compare' : '#/';
  const qs = params.toString();
  return qs ? `${prefix}?${qs}` : prefix;
}
