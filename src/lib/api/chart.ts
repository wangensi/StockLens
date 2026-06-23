/**
 * Chart data fetching layer
 *
 * Supports three chart views:
 *   分时 (Intraday) — Tencent minute API
 *   5日   (5-Day)     — Tencent daily K-line (all markets), Sina fallback (CN/HK)
 *   日K   (Daily K)   — Tencent daily K-line (all markets), Sina fallback (CN/HK)
 *
 * Data sources:
 * - Tencent minute:  ifzq.gtimg.cn/appstock/app/minute/query
 * - Tencent daily:   web.ifzq.gtimg.cn/appstock/app/fqkline/get  (ALL markets)
 * - Sina daily:      quotes.sina.cn/cn/api/json_v2.php/...getKLineData (CN/HK fallback)
 */

import { apiFetchJSON } from "./fetcher";
import { getDailyBars } from "./dailyHistory";

// ---- Types ----------------------------------------------------------

/** Single minute bar for 分时图 */
export interface MinuteBar {
  time: string;       // "0930", "1000", etc.
  price: number;
  volume: number;     // cumulative lots
  amount: number;     // cumulative amount (yuan)
  avgPrice: number;   // calculated average price
}

/** Daily K-line bar for 日K / 5日 */
export interface KLineBar {
  date: string;       // "2026-06-23"
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;     // lots
}

export interface MinuteData {
  bars: MinuteBar[];
  prevClose: number;
  date: string;       // "20260623"
}

// ---- Code conversion ------------------------------------------------

/**
 * Convert our symbol to Tencent API code.
 * sh600519, sz000858, hk00700, usAAPL
 */
function toTcCode(symbol: string): string {
  if (symbol.endsWith(".SS")) return `sh${symbol.slice(0, -3)}`;
  if (symbol.endsWith(".SZ")) return `sz${symbol.slice(0, -3)}`;
  if (symbol.endsWith(".HK")) {
    const code = symbol.slice(0, -3).replace(/^0+/, "");
    return `hk${code.padStart(5, "0")}`;
  }
  return `us${symbol.replace(/\.(US|NASDAQ|NYSE|OQ|N|A)$/i, "")}`;
}

// ---- Tencent Minute API (分时数据) ----------------------------------

interface TencentMinuteResponse {
  code: number;
  data: Record<string, {
    data: {
      data: string[];     // ["0930 1239.00 974 120678600.00", ...]
      date: string;       // "20260623"
    };
    qt: {
      [key: string]: string[];
    };
  }>;
}

/**
 * Fetch 分时 (intraday minute) data from Tencent.
 * Returns minute bars + prevClose, or null on failure.
 */
export async function fetchMinuteData(symbol: string): Promise<MinuteData | null> {
  const tcCode = toTcCode(symbol);
  const url = `https://ifzq.gtimg.cn/appstock/app/minute/query?code=${tcCode}`;

  try {
    const resp = await apiFetchJSON<TencentMinuteResponse>(url, undefined, 6000, 1);
    if (resp.code !== 0) return null;

    const stockData = resp.data?.[tcCode];
    if (!stockData?.data?.data || stockData.data.data.length === 0) return null;

    const raw = stockData.data.data;
    const date = stockData.data.date;

    // Get prevClose from qt: qt[4] = yesterday's close
    const qt = stockData.qt?.[tcCode];
    const prevClose = qt ? parseFloat(qt[4]) || 0 : 0;

    // Parse minute bars: "HHMM PRICE VOL CUMULATIVE_AMOUNT"
    const bars: MinuteBar[] = [];
    for (const line of raw) {
      const parts = line.split(" ");
      if (parts.length < 3) continue;
      const time = parts[0];
      const price = parseFloat(parts[1]);
      const volume = parseFloat(parts[2]) || 0;
      const amount = parseFloat(parts[3]) || 0;

      if (isNaN(price) || price <= 0) continue;

      // Average price = cumulative amount / cumulative volume / 100
      const avgPrice = volume > 0 ? amount / (volume * 100) : price;

      bars.push({ time, price, volume, amount, avgPrice });
    }

    if (bars.length === 0) return null;
    return { bars, prevClose, date };
  } catch {
    return null;
  }
}

// ---- Tencent Daily K-line (全市场日K数据) -----------------------------

const TC_KLINE_URL = "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get";

interface TencentKLineResponse {
  code: number;
  data: Record<string, {
    /** CN stocks use qfqday (前复权日K) */
    qfqday?: string[][];
    /** HK/US stocks use day */
    day?: string[][];
  }>;
}

/**
 * Tencent K-line field order: [date, open, close, high, low, volume]
 * Note: close at index 2, high at 3, low at 4 — different from Sina!
 */
function parseTencentKLineBar(item: string[]): KLineBar | null {
  if (item.length < 6) return null;
  const close = parseFloat(item[2]);
  if (isNaN(close) || close <= 0) return null;
  return {
    date: item[0],
    open: parseFloat(item[1]) || close,
    close,
    high: parseFloat(item[3]) || close,
    low: parseFloat(item[4]) || close,
    volume: parseFloat(item[5]) || 0,
  };
}

/**
 * Fetch daily K-line bars from Tencent (works for CN/HK/US).
 * @param count - number of trading days to fetch
 */
async function fetchTencentKLine(
  symbol: string,
  count: number,
): Promise<KLineBar[] | null> {
  const tcCode = toTcCode(symbol);
  try {
    const url = `${TC_KLINE_URL}?param=${tcCode},day,,,${count},qfq`;
    const data = await apiFetchJSON<TencentKLineResponse>(url, undefined, 6000, 1);

    if (data.code !== 0) return null;
    const stockData = data.data?.[tcCode];
    if (!stockData) return null;

    // CN stocks use qfqday, HK/US use day
    const raw = stockData.qfqday || stockData.day;
    if (!Array.isArray(raw) || raw.length === 0) return null;

    const bars = raw.map(parseTencentKLineBar).filter((b): b is KLineBar => b !== null);
    return bars.length > 0 ? bars : null;
  } catch {
    return null;
  }
}

// ---- Sina Daily K-line (CN/HK fallback) -----------------------------

interface SinaKLineItem {
  day: string;      // "2026-06-23" (scale=240)
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  amount?: string;
}

const SINA_DAILY_BASE =
  "https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData";
const SINA_DAILY_HK_BASE =
  "https://quotes.sina.cn/cn/api/json_v2.php/HK_MarketDataService.getKLineData";

function toSinaKlineCode(symbol: string): { base: string; code: string } | null {
  if (symbol.endsWith(".SS")) {
    return { base: SINA_DAILY_BASE, code: `sh${symbol.slice(0, -3)}` };
  }
  if (symbol.endsWith(".SZ")) {
    return { base: SINA_DAILY_BASE, code: `sz${symbol.slice(0, -3)}` };
  }
  if (symbol.endsWith(".HK")) {
    const code = symbol.slice(0, -3).padStart(5, "0");
    return { base: SINA_DAILY_HK_BASE, code: `hk${code}` };
  }
  return null;
}

async function fetchSinaKLine(symbol: string, count: number): Promise<KLineBar[] | null> {
  const info = toSinaKlineCode(symbol);
  if (!info) return null;

  try {
    const url = `${info.base}?symbol=${info.code}&scale=240&ma=no&datalen=${count}`;
    const data = await apiFetchJSON<SinaKLineItem[]>(url, undefined, 5000, 1);

    if (!Array.isArray(data) || data.length === 0) return null;

    return data
      .map((item) => ({
        date: item.day.slice(0, 10),
        open: parseFloat(item.open),
        high: parseFloat(item.high),
        low: parseFloat(item.low),
        close: parseFloat(item.close),
        volume: parseFloat(item.volume) || 0,
      }))
      .filter((b) => !isNaN(b.close) && b.close > 0);
  } catch {
    return null;
  }
}

// ---- Unified K-line fetch -------------------------------------------

/**
 * Fetch daily K-line bars — Tencent primary, client-side history supplement.
 *
 * CN/HK: Tencent returns full data → just use it.
 * US:    Tencent returns only 2 entries (split ref + latest).
 *        Supplement with client-side accumulated history from dailyHistory.
 *        Sina fallback for CN/HK only.
 *
 * @param count - number of trading days to request
 */
async function fetchDailyBars(symbol: string, count: number): Promise<KLineBar[] | null> {
  // Tencent works for ALL markets
  const tc = await fetchTencentKLine(symbol, count);

  // CN/HK: Tencent is usually sufficient, Sina as fallback
  if (symbol.endsWith(".SS") || symbol.endsWith(".SZ") || symbol.endsWith(".HK")) {
    if (tc && tc.length >= 3) return tc;
    const sina = await fetchSinaKLine(symbol, count);
    return sina || tc;
  }

  // US: Tencent returns at most 2 entries. Supplement with client history.
  const histBars = getDailyBars(symbol, count);
  if (tc && tc.length >= 1) {
    // Merge Tencent seed + client history, deduplicate by date
    const merged = new Map<string, KLineBar>();
    for (const b of histBars) merged.set(b.date, b);
    for (const b of tc) merged.set(b.date, b);
    const result = Array.from(merged.values()).sort((a, b) => a.date.localeCompare(b.date));
    return result.length > 0 ? result : null;
  }

  // Only client-side history available
  return histBars.length >= 2 ? histBars : tc;
}

// ---- Public API -----------------------------------------------------

/**
 * Fetch 5日 (last 5 trading days) OHLC data.
 */
export async function fetch5DayData(symbol: string): Promise<KLineBar[] | null> {
  const bars = await fetchDailyBars(symbol, 6);
  if (!bars || bars.length < 1) return null;
  return bars;
}

/**
 * Fetch 日K (daily candlestick) data — up to 60 trading days.
 */
export async function fetchDailyKData(symbol: string): Promise<KLineBar[] | null> {
  const bars = await fetchDailyBars(symbol, 70);
  if (!bars || bars.length < 1) return null;
  return bars;
}
