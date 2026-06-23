/**
 * Client-side daily OHLC history accumulator.
 *
 * Motivation: No free Chinese API provides full historical daily K-line for US stocks.
 * Tencent fqkline only returns 2 entries (split reference + latest).
 * This module builds history incrementally from real-time quote data stored in localStorage.
 *
 * Strategy:
 *   - Seeds initial bars from Tencent fqkline (even just 2 entries)
 *   - On each real-time poll, updates the current/last trading day's OHLC
 *   - Persists to localStorage keyed by symbol
 *   - Reaps bars older than 120 days
 *
 * Storage format (localStorage key: "stock-daily-{symbol}"):
 *   DailyBar[] where DailyBar = [date, open, close, high, low, volume]
 */

import { getStorageItem, setStorageItem } from "../utils";

// ---- Types ----------------------------------------------------------

/** Compact storage format: [date, open, close, high, low, volume] */
type StoredBar = [string, number, number, number, number, number];

export interface DailyBar {
  date: string;   // "2026-06-22"
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// ---- Constants -------------------------------------------------------

const MAX_BARS = 120;
const STORAGE_PREFIX = "stock-daily-";

// ---- Tencent seed data fetch ----------------------------------------

interface TencentSeedResponse {
  code: number;
  data: Record<string, {
    qfqday?: string[][];
    day?: string[][];
  }>;
}

/**
 * Try to seed initial bars from Tencent daily K-line.
 * Even if only 2 entries, it gives us a starting point.
 */
async function fetchTencentSeed(symbol: string): Promise<StoredBar[]> {
  const tcCode = toTcCodeForHistory(symbol);
  try {
    const resp = await fetch(
      `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${tcCode},day,,,35,qfq`,
    );
    if (!resp.ok) return [];
    const data: TencentSeedResponse = await resp.json();
    if (data.code !== 0) return [];

    const stockData = data.data?.[tcCode];
    if (!stockData) return [];

    const raw = stockData.qfqday || stockData.day;
    if (!Array.isArray(raw) || raw.length === 0) return [];

    return raw
      .map((item): StoredBar | null => {
        if (item.length < 6) return null;
        const close = parseFloat(item[2]);
        if (isNaN(close) || close <= 0) return null;
        return [
          item[0],
          parseFloat(item[1]) || close,
          close,
          parseFloat(item[3]) || close,
          parseFloat(item[4]) || close,
          parseFloat(item[5]) || 0,
        ];
      })
      .filter((b): b is StoredBar => b !== null);
  } catch {
    return [];
  }
}

function toTcCodeForHistory(symbol: string): string {
  if (symbol.endsWith(".SS")) return `sh${symbol.slice(0, -3)}`;
  if (symbol.endsWith(".SZ")) return `sz${symbol.slice(0, -3)}`;
  if (symbol.endsWith(".HK")) {
    const code = symbol.slice(0, -3).replace(/^0+/, "");
    return `hk${code.padStart(5, "0")}`;
  }
  return `us${symbol.replace(/\.(US|NASDAQ|NYSE|OQ|N|A)$/i, "")}`;
}

// ---- Core logic ------------------------------------------------------

function storageKey(symbol: string): string {
  return `${STORAGE_PREFIX}${symbol}`;
}

function loadBars(symbol: string): StoredBar[] {
  return getStorageItem<StoredBar[]>(storageKey(symbol), []);
}

function saveBars(symbol: string, bars: StoredBar[]): void {
  setStorageItem(storageKey(symbol), bars);
}

/** Deduplicate and sort bars by date ascending */
function dedupeBars(bars: StoredBar[]): StoredBar[] {
  const seen = new Set<string>();
  const result: StoredBar[] = [];
  for (const b of bars) {
    if (!seen.has(b[0])) {
      seen.add(b[0]);
      result.push(b);
    }
  }
  result.sort((a, b) => a[0].localeCompare(b[0]));
  return result;
}

/** Trim to MAX_BARS, removing oldest */
function trimBars(bars: StoredBar[]): StoredBar[] {
  if (bars.length <= MAX_BARS) return bars;
  return bars.slice(bars.length - MAX_BARS);
}

/**
 * Convert stored bar to DailyBar interface.
 */
export function toDailyBar(b: StoredBar): DailyBar {
  return {
    date: b[0],
    open: b[1],
    close: b[2],
    high: b[3],
    low: b[4],
    volume: b[5],
  };
}

// ---- Public API ------------------------------------------------------

let seedCache = new Map<string, boolean>();

/**
 * Initialize history for a symbol. Seeds from Tencent if no data exists.
 * Should be called once when a stock is first added or on page load.
 */
export async function initDailyHistory(symbol: string): Promise<void> {
  const existing = loadBars(symbol);
  if (existing.length > 0) return; // Already have data

  // Try Tencent seed
  if (!seedCache.has(symbol)) {
    const seed = await fetchTencentSeed(symbol);
    if (seed.length > 0) {
      saveBars(symbol, dedupeBars(seed));
      seedCache.set(symbol, true);
      return;
    }
    seedCache.set(symbol, false);
  }
}

/**
 * Update daily history from a real-time quote snapshot.
 * Call this on every poll cycle (every 3s).
 *
 * @param symbol  - stock symbol
 * @param price   - current price
 * @param open    - today's open (or yesterday's if market closed)
 * @param high    - today's high
 * @param low     - today's low
 * @param volume  - today's cumulative volume
 * @param date    - trading date string "2026-06-22" (from quote data)
 */
export function updateDailyHistory(
  symbol: string,
  price: number,
  open: number,
  high: number,
  low: number,
  volume: number,
  date: string,
): void {
  if (!date || price <= 0) return;

  const bars = loadBars(symbol);

  // Find or create today's bar
  const idx = bars.findIndex((b) => b[0] === date);
  if (idx >= 0) {
    // Update: expand high/low, update close to latest price
    bars[idx][2] = price;                    // close = latest price
    bars[idx][3] = Math.max(bars[idx][3], high, price);  // high
    bars[idx][4] = Math.min(bars[idx][4], low, price);   // low
    bars[idx][5] = volume;                   // cumulative volume
  } else {
    // New day
    bars.push([date, open, price, Math.max(high, price), Math.min(low, price), volume]);
  }

  saveBars(symbol, trimBars(dedupeBars(bars)));
}

/** Bulk update from a Map of quote data */
export function updateDailyHistoryBatch(
  updates: Map<string, {
    price: number;
    open: number;
    high: number;
    low: number;
    volume: number;
    date: string;
  }>,
): void {
  for (const [symbol, data] of updates) {
    updateDailyHistory(symbol, data.price, data.open, data.high, data.low, data.volume, data.date);
  }
}

/**
 * Get daily bars for chart rendering.
 * For CN/HK, this supplements the Tencent API data.
 * For US, this IS the primary data source.
 */
export function getDailyBars(symbol: string, count: number): DailyBar[] {
  const bars = loadBars(symbol);
  return bars.slice(Math.max(0, bars.length - count)).map(toDailyBar);
}

/**
 * Get sparkline data (close prices only).
 */
export function getDailyCloses(symbol: string, count: number): number[] {
  const bars = loadBars(symbol);
  return bars
    .slice(Math.max(0, bars.length - count))
    .map((b) => b[2])  // close price
    .filter((n) => n > 0);
}

/**
 * Check if we have enough accumulated data (indicates history is building).
 */
export function hasEnoughHistory(symbol: string, minBars = 5): boolean {
  return loadBars(symbol).length >= minBars;
}
