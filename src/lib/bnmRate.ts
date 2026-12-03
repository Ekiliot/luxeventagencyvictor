export interface BnmRateResult {
  rate: number;
  date: string;
  source: 'bnm' | 'fallback';
}

let cachedRate: { data: BnmRateResult; expiresAt: number } | null = null;

function formatDateForBnm(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

/**
 * Fetches the official EUR -> MDL exchange rate from Banca Națională a Moldovei (bnm.md).
 * Caches result in memory for 1 hour so pages and API stay instant.
 */
export async function getOfficialEurMdlRate(forceRefresh = false): Promise<BnmRateResult> {
  if (!forceRefresh && cachedRate && Date.now() < cachedRate.expiresAt) {
    return cachedRate.data;
  }

  const now = new Date();
  const dateStr = formatDateForBnm(now);

  // 1. Official National Bank of Moldova XML feed
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://www.bnm.md/ru/official_exchange_rates?get_xml=1&date=${dateStr}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 LuxeEventAgency/1.0' },
        cache: 'no-store',
      }
    );
    clearTimeout(timer);

    if (res.ok) {
      const xml = await res.text();
      // Match <Valute ...>...<CharCode>EUR</CharCode>...<Value>19.4321</Value>...</Valute>
      const valuteBlocks = xml.match(/<Valute[\s\S]*?<\/Valute>/gi) || [];
      for (const block of valuteBlocks) {
        if (/<CharCode>\s*EUR\s*<\/CharCode>/i.test(block)) {
          const valMatch = block.match(/<Value>\s*([\d.,]+)\s*<\/Value>/i);
          if (valMatch) {
            const parsed = parseFloat(valMatch[1].replace(',', '.'));
            if (Number.isFinite(parsed) && parsed > 10 && parsed < 40) {
              const dateAttr = xml.match(/Date="([^"]+)"/i);
              const result: BnmRateResult = {
                rate: Math.round(parsed * 100) / 100,
                date: dateAttr ? dateAttr[1] : dateStr,
                source: 'bnm',
              };
              cachedRate = { data: result, expiresAt: Date.now() + 60 * 60 * 1000 };
              return result;
            }
          }
        }
      }
    }
  } catch {
    // Fallback below
  }

  // 2. Secondary public exchange rate API fallback
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/EUR', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      const mdl = Number(json?.rates?.MDL);
      if (Number.isFinite(mdl) && mdl > 10 && mdl < 40) {
        const result: BnmRateResult = {
          rate: Math.round(mdl * 100) / 100,
          date: dateStr,
          source: 'fallback',
        };
        cachedRate = { data: result, expiresAt: Date.now() + 30 * 60 * 1000 };
        return result;
      }
    }
  } catch {
    // Ignore
  }

  // 3. Safe constant fallback
  return cachedRate?.data || { rate: 19.5, date: dateStr, source: 'fallback' };
}
