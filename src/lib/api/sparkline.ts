/**
 * Dedicated sparkline data fetching.
 *
 * Data sources (priority order):
 *   CN/HK: Sina 5-min K-line (best granularity) → Tencent daily K-line close (fallback)
 *   US:    Tencent daily K-line close (Yahoo is blocked in China)
 *
 * Returns 20-70 real intraday or daily price points for smooth MiniChart rendering.
 */

import { apiFetchJSON } from "./fetcher";
import { getDailyCloses } from "./dailyHistory";

// ---- Code conversion ------------------------------------------------

function toTcCode(symbol: string): string {
  if (symbol.endsWith(".SS")) return `sh${symbol.slice(0, -3)}`;
  if (symbol.endsWith(".SZ")) return `sz${symbol.slice(0, -3)}`;
  if (symbol.endsWith(".HK")) {
    const code = symbol.slice(0, -3).replace(/^0+/, "");
    return `hk${code.padStart(5, "0")}`;
  }
  return `us${symbol.replace(/\.(US|NASDAQ|NYSE|OQ|N|A)$/i, "")}`;
}

// ---- Sina Sparkline (CN/HK — 5-min intraday, best granularity) ------

interface SinaKLineItem {
  day: string;      // datetime "2026-06-23 14:40:00"
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  amount?: string;
}

const SINA_KLINE_BASE =
  "https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData";
const SINA_KLINE_HK_BASE =
  "https://quotes.sina.cn/cn/api/json_v2.php/HK_MarketDataService.getKLineData";

function toSinaSparkSymbol(symbol: string): {
  base: string;
  code: string;
} | null {
  if (symbol.endsWith(".SS")) {
    return { base: SINA_KLINE_BASE, code: `sh${symbol.replace(".SS", "")}` };
  }
  if (symbol.endsWith(".SZ")) {
    return { base: SINA_KLINE_BASE, code: `sz${symbol.replace(".SZ", "")}` };
  }
  if (symbol.endsWith(".HK")) {
    const code = symbol.replace(".HK", "").padStart(5, "0");
    return { base: SINA_KLINE_HK_BASE, code: `hk${code}` };
  }
  return null;
}

async function fetchSinaSparkline(symbol: string): Promise<number[] | null> {
  const info = toSinaSparkSymbol(symbol);
  if (!info) return null;

  try {
    const url = `${info.base}?symbol=${info.code}&scale=5&ma=no&datalen=72`;
    const data = await apiFetchJSON<SinaKLineItem[]>(
      url,
      undefined,
      5000,
      1,
    );

    if (!Array.isArray(data) || data.length === 0) return null;

    return data.map((item) => parseFloat(item.close)).filter((n) => !isNaN(n) && n > 0);
  } catch {
    return null;
  }
}

// ---- Tencent Sparkline (ALL markets — daily close prices) -----------

interface TencentKLineResponse {
  code: number;
  data: Record<string, {
    qfqday?: string[][];   // CN stocks
    day?: string[][];      // HK / US stocks
  }>;
}

const TC_KLINE_URL = "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get";

/**
 * Fetch sparkline from Tencent daily K-line close prices.
 * Works for ALL markets (CN/HK/US) — reliable, no proxy needed.
 * Returns last ~35 trading days of close prices.
 */
async function fetchTencentSparkline(symbol: string): Promise<number[] | null> {
  const tcCode = toTcCode(symbol);
  try {
    const url = `${TC_KLINE_URL}?param=${tcCode},day,,,35,qfq`;
    const data = await apiFetchJSON<TencentKLineResponse>(url, undefined, 5000, 1);

    if (data.code !== 0) return null;
    const stockData = data.data?.[tcCode];
    if (!stockData) return null;

    // CN stocks use qfqday (前复权), HK/US use day
    const raw = stockData.qfqday || stockData.day;
    if (!Array.isArray(raw) || raw.length === 0) return null;

    // Field order: [date, open, close, high, low, volume]
    const closes = raw
      .map((item) => parseFloat(item[2]))
      .filter((n) => !isNaN(n) && n > 0);

    return closes.length >= 5 ? closes : null;
  } catch {
    return null;
  }
}

// ---- Public API ----------------------------------------------------

/**
 * Get sparkline data for a single symbol.
 *
 * Strategy:
 *   CN/HK → Sina 5-min intraday first (high granularity), Tencent daily fallback
 *   US    → Tencent daily close prices (Yahoo blocked in China, Sina has no US kline)
 *
 * Returns array of price points, or null on failure.
 */
export async function getSparkline(symbol: string): Promise<number[] | null> {
  // For CN/HK, try Sina first (5-min intraday gives better detail)
  if (symbol.endsWith(".SS") || symbol.endsWith(".SZ") || symbol.endsWith(".HK")) {
    const sina = await fetchSinaSparkline(symbol);
    if (sina && sina.length >= 10) return sina;

    // Fallback to Tencent daily closes
    return fetchTencentSparkline(symbol);
  }

  // US stocks: try Tencent daily closes first, then accumulated history
  const tc = await fetchTencentSparkline(symbol);
  if (tc && tc.length >= 5) return tc;

  // Fallback: client-side accumulated daily close history
  const hist = getDailyCloses(symbol, 35);
  return hist.length >= 3 ? hist : null;
}

/**
 * Batch sparkline fetch. Returns Map<symbol, sparkline data[]>.
 * Missing/failed symbols are simply omitted from the map.
 */
export async function getSparklines(
  symbols: string[],
): Promise<Map<string, number[]>> {
  const results = await Promise.allSettled(
    symbols.map(async (sym) => ({ sym, data: await getSparkline(sym) })),
  );

  const map = new Map<string, number[]>();
  for (const r of results) {
    if (r.status === "fulfilled" && r.value.data) {
      map.set(r.value.sym, r.value.data);
    }
  }
  return map;
}
