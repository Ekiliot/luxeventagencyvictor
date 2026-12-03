import { Currency, ClientDossier } from './types';

export type PriceLang = 'ru' | 'ro' | 'en';

export interface ParsedPrice {
  amount: string;
  numericAmount: number;
  currency: Currency;
  priceFrom: boolean;
}

/**
 * Extracts normalized amount, currency (EUR/MDL), and priceFrom flag
 * from either structured DB fields or legacy free-text price strings (e.g. "от 280 €", "5000 MDL").
 */
export function parsePriceFields(
  rawPrice?: string | number | null,
  explicitCurrency?: Currency | string | null,
  explicitPriceFrom?: boolean | null
): ParsedPrice {
  const str = rawPrice !== undefined && rawPrice !== null ? String(rawPrice).trim() : '';
  const lower = str.toLowerCase();

  // Detect currency
  let currency: Currency = 'EUR';
  if (explicitCurrency === 'MDL' || explicitCurrency === 'EUR') {
    currency = explicitCurrency;
  } else if (
    lower.includes('mdl') ||
    lower.includes('лей') ||
    lower.includes('леев') ||
    lower.includes('lei') ||
    lower.includes('leu')
  ) {
    currency = 'MDL';
  } else if (lower.includes('€') || lower.includes('eur') || lower.includes('евро')) {
    currency = 'EUR';
  }

  // Detect "from" prefix
  const hasFromInText =
    /^(от|de\s+la|from)\b/i.test(lower) ||
    /\b(от|de\s+la|from)\s+\d/i.test(lower);

  const priceFrom =
    typeof explicitPriceFrom === 'boolean' ? explicitPriceFrom : hasFromInText;

  // Extract clean numeric part (strip prefixes & currency words/symbols)
  const stripped = str
    .replace(/^(от|de\s+la|from)\s+/i, '')
    .replace(/(€|eur|евро|mdl|леев|лей|lei|leu|\$)/gi, '')
    .trim();

  // Parse numeric value for formatting & calculations
  const numericMatch = stripped.replace(/\s+/g, '').replace(',', '.').match(/\d+(\.\d+)?/);
  const numericAmount = numericMatch ? parseFloat(numericMatch[0]) : 0;

  return {
    amount: stripped || (numericAmount ? String(numericAmount) : ''),
    numericAmount,
    currency,
    priceFrom,
  };
}

/**
 * Formats a number with thin spaces for thousands (e.g. 15000 -> "15 000").
 */
export function formatAmountNumber(num: number): string {
  if (!Number.isFinite(num)) return '0';
  const rounded = Math.round(num * 100) / 100;
  const parts = String(rounded).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return parts.join('.');
}

/**
 * Returns the localized currency unit label.
 */
export function getCurrencyLabel(currency: Currency, lang: PriceLang = 'ru'): string {
  if (currency === 'EUR') {
    return '€';
  }
  if (lang === 'ro') return 'lei';
  if (lang === 'en') return 'MDL';
  return 'лей';
}

/**
 * Returns the localized "from" prefix.
 */
export function getFromPrefix(lang: PriceLang = 'ru'): string {
  if (lang === 'ro') return 'de la';
  if (lang === 'en') return 'from';
  return 'от';
}

/**
 * Formats a catalog item's price for display on the website or admin panel.
 * Respects DB currency (EUR / MDL) and priceFrom ("от" / "de la" / "from") toggle.
 */
export function formatPrice(
  item: { price: string; currency?: Currency; priceFrom?: boolean },
  lang: PriceLang = 'ru'
): string {
  const parsed = parsePriceFields(item.price, item.currency, item.priceFrom);
  const unit = getCurrencyLabel(parsed.currency, lang);
  const prefix = parsed.priceFrom ? `${getFromPrefix(lang)} ` : '';

  // If the cleaned amount is purely numeric (e.g. "280", "5000", "15 000"), format nicely
  const compact = parsed.amount.replace(/\s+/g, '').replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(compact)) {
    const formattedNum = formatAmountNumber(parseFloat(compact));
    return `${prefix}${formattedNum} ${unit}`;
  }

  // Fallback for custom range strings like "200 - 350"
  if (parsed.amount) {
    return `${prefix}${parsed.amount} ${unit}`;
  }

  return item.price || '';
}

/**
 * Localizes bundle discount badges that were typed in Russian in the admin panel
 * (e.g. "-15% КОМБО" → "-15% COMBO" for RO/EN).
 */
export function localizeBundleBadge(
  badge: string | undefined,
  pct: number,
  lang: PriceLang = 'ru'
): string {
  const raw = (badge || '').trim();
  if (!raw) return `-${pct}%`;
  if (lang === 'ru') return raw;
  const dict: Record<string, { ro: string; en: string }> = {
    КОМБО: { ro: 'COMBO', en: 'COMBO' },
    ДУЭТ: { ro: 'DUO', en: 'DUO' },
    ТРИО: { ro: 'TRIO', en: 'TRIO' },
    СКИДКА: { ro: 'REDUCERE', en: 'DISCOUNT' },
    ВЫГОДА: { ro: 'AVANTAJ', en: 'DEAL' },
    ПАКЕТ: { ro: 'PACHET', en: 'BUNDLE' },
    НАБОР: { ro: 'SET', en: 'SET' },
  };
  return raw.replace(/[А-Яа-яЁё]+/g, (word) => {
    const hit = dict[word.toUpperCase()];
    return hit ? hit[lang] : word;
  });
}

/**
 * Sums all "<amount> €/лей/lei/MDL" occurrences in free text into EUR and MDL totals.
 */
export function sumAmountsInText(text: string): { eur: number; mdl: number } {
  let eur = 0;
  let mdl = 0;
  const re = /(\d[\d\s]*(?:[.,]\d+)?)\s*(€|eur|лей|леев|lei|mdl)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text || '')) !== null) {
    const num = parseFloat(m[1].replace(/\s+/g, '').replace(',', '.'));
    if (!Number.isFinite(num)) continue;
    if (m[2] === '€' || m[2].toLowerCase() === 'eur') eur += num;
    else mdl += num;
  }
  return { eur, mdl };
}

/**
 * Formats a monetary total (for dashboard KPIs, revenue, profit, budgets).
 */
export function formatMoney(
  amount: number,
  currency: Currency,
  lang: PriceLang = 'ru'
): string {
  const formatted = formatAmountNumber(amount);
  const unit = getCurrencyLabel(currency, lang);
  return `${formatted} ${unit}`;
}

/**
 * Converts an amount between EUR and MDL using the BNM exchange rate.
 */
export function convertCurrencyAmount(
  amount: number,
  from: Currency,
  to: Currency,
  eurToMdlRate = 19.5
): number {
  if (from === to) return amount;
  if (from === 'EUR' && to === 'MDL') return Math.round(amount * eurToMdlRate);
  if (from === 'MDL' && to === 'EUR') {
    return eurToMdlRate > 0 ? Math.round((amount / eurToMdlRate) * 100) / 100 : amount;
  }
  return amount;
}

/**
 * Returns the automatic BNM MDL equivalent label for EUR items (or EUR equivalent for MDL items).
 */
export function formatSecondaryEquivalent(
  item: { price: string; currency?: Currency; priceFrom?: boolean },
  eurToMdlRate: number,
  lang: PriceLang = 'ru'
): string | null {
  if (!eurToMdlRate || eurToMdlRate <= 0) return null;
  const parsed = parsePriceFields(item.price, item.currency, item.priceFrom);
  if (!parsed.numericAmount || parsed.numericAmount <= 0) return null;

  const targetCurrency: Currency = parsed.currency === 'EUR' ? 'MDL' : 'EUR';
  const converted = convertCurrencyAmount(
    parsed.numericAmount,
    parsed.currency,
    targetCurrency,
    eurToMdlRate
  );
  const prefix = parsed.priceFrom ? `${getFromPrefix(lang)} ` : '';
  return `≈ ${prefix}${formatAmountNumber(converted)} ${getCurrencyLabel(targetCurrency, lang)}`;
}

/**
 * Extracts numeric revenue, expenses, and currency from a ClientDossier
 * (supports both new structured fields and legacy free-text `budget`).
 */
export function parseClientFinancials(client: ClientDossier): {
  revenue: number;
  expenses: number;
  profit: number;
  currency: Currency;
} {
  const parsedLegacy = parsePriceFields(client.budget, client.budgetCurrency, false);
  const currency: Currency =
    client.budgetCurrency === 'MDL' || client.budgetCurrency === 'EUR'
      ? client.budgetCurrency
      : parsedLegacy.currency;

  const revenue =
    typeof client.budgetAmount === 'number' && client.budgetAmount > 0
      ? client.budgetAmount
      : parsedLegacy.numericAmount;

  const expenses =
    typeof client.expensesAmount === 'number' && client.expensesAmount > 0
      ? client.expensesAmount
      : 0;

  return {
    revenue,
    expenses,
    profit: revenue - expenses,
    currency,
  };
}
