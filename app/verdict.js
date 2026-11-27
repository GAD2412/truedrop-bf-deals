export const VERDICT_META = {
  'all-time-low': {
    label: 'All-Time Low',
    icon: '★',
    rankWeight: 4,
    cssClass: 'v-all-time-low',
    cardClass: 'is-low',
    summary: 'Matches or beats the lowest verified street price tracked.',
  },
  'strong-deal': {
    label: 'Strong Deal',
    icon: '✓',
    rankWeight: 3,
    cssClass: 'v-strong-deal',
    cardClass: '',
    summary: 'Genuine Black Friday cut below normal everyday selling price.',
  },
  'routine-sale': {
    label: 'Routine Sale',
    icon: '~',
    rankWeight: 2,
    cssClass: 'v-routine-sale',
    cardClass: '',
    summary: 'Modest markdown or beaten by another retailer today.',
  },
  'inflated-msrp': {
    label: 'Inflated MSRP',
    icon: '⚠',
    rankWeight: 1,
    cssClass: 'v-inflated-msrp',
    cardClass: 'is-inflated',
    summary: 'List price is higher than typical street pricing; check real savings.',
  },
};

export function computeDiscountPct(salePrice, usualPrice) {
  if (!usualPrice || usualPrice <= 0 || salePrice >= usualPrice) return 0;
  return Math.round(((usualPrice - salePrice) / usualPrice) * 100);
}

export function computeDollarSavings(salePrice, usualPrice) {
  return Math.max(0, Number((usualPrice - salePrice).toFixed(2)));
}

export function classifyDealVerdict(verdictKey) {
  return VERDICT_META[verdictKey] || VERDICT_META['strong-deal'];
}

export function scoreDealAuthenticity(deal) {
  const meta = classifyDealVerdict(deal.verdict);
  const pct = computeDiscountPct(deal.salePrice, deal.usualPrice);
  const saved = computeDollarSavings(deal.salePrice, deal.usualPrice);
  const dollarBonus = Math.min(34, Math.log10(saved + 1) * 12);
  const crossStoreBonus = deal.compareGroup && deal.store !== 'Walmart' ? 16 : (deal.compareGroup ? 9 : 0);
  if (deal.verdict === 'inflated-msrp') return 15 + Math.min(10, pct * 0.15);
  if (deal.verdict === 'routine-sale') return 35 + Math.min(20, pct * 0.5);
  return Number((meta.rankWeight * 25 + pct * 0.55 + dollarBonus + crossStoreBonus).toFixed(2));
}

export function formatUsd(amount) {
  const num = Number(amount);
  const hasCents = Math.abs(num - Math.round(num)) > 0.001;
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCheckTime(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${month} ${day}, ${hh}:${mm} UTC`;
}
