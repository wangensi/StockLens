/**
 * Yahoo Finance API — global stock data with intraday chart support.
 *
 * Endpoints:
 *   - Quotes:  https://query1.finance.yahoo.com/v8/finance/chart/{symbol}
 *   - Search:  https://query2.finance.yahoo.com/v1/finance/search?q=...
 *
 * Limitations:
 *   - May be blocked by GFW in mainland China
 *   - Rate limited for unauthenticated requests
 *   - Best used as fallback when Sina is unavailable
 */

import type { StockQuote, IndexQuote, Market } from "@/types/stock";
import { apiFetchJSON } from "./fetcher";

// ---- Types ---------------------------------------------------------

interface YahooMeta {
  symbol: string;
  regularMarketPrice: number;
  previousClose: number;
  chartPreviousClose: number;
  regularMarketDayHigh: number;
  regularMarketDayLow: number;
  regularMarketVolume: number;
  regularMarketOpen: number;
}

interface YahooResult {
  meta: YahooMeta;
  timestamp: number[];
  indicators: {
    quote: Array<{
      close: (number | null)[];
    }>;
  };
}

interface YahooResponse {
  chart: {
    result: YahooResult[];
    error?: { code: string; description: string } | null;
  };
}

// ---- Internal helpers ----------------------------------------------

const YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart";

function getMarketFromSymbol(symbol: string): Market {
  if (symbol.endsWith(".SS") || symbol.endsWith(".SZ")) return "CN";
  if (symbol.endsWith(".HK")) return "HK";
  return "US";
}

async function fetchYahooChart(
  symbol: string,
  interval = "2m",
  range = "1d",
): Promise<YahooResult | null> {
  try {
    const params = new URLSearchParams({
      interval,
      range,
      includePrePost: "false",
    });
    const url = `${YAHOO_CHART_URL}/${encodeURIComponent(symbol)}?${params}`;

    const data = await apiFetchJSON<YahooResponse>(url, undefined, 8000, 1);
    if (data.chart?.error) return null;

    const result = data.chart?.result?.[0];
    return result ?? null;
  } catch {
    return null;
  }
}

function buildQuote(symbol: string, result: YahooResult): StockQuote {
  const { meta } = result;
  const closes =
    result.indicators?.quote?.[0]?.close?.filter(
      (c): c is number => c !== null && c > 0,
    ) ?? [];

  const sparkline =
    closes.length >= 5 ? closes : [meta.regularMarketPrice];

  const prevClose = meta.chartPreviousClose || meta.previousClose || 0;
  const change = meta.regularMarketPrice - prevClose;
  const changePercent =
    prevClose > 0
      ? parseFloat(
          (((meta.regularMarketPrice - prevClose) / prevClose) * 100).toFixed(
            2,
          ),
        )
      : 0;

  return {
    symbol,
    name: symbol,
    market: getMarketFromSymbol(symbol),
    price: meta.regularMarketPrice,
    change,
    changePercent,
    high: meta.regularMarketDayHigh || meta.regularMarketPrice,
    low: meta.regularMarketDayLow || meta.regularMarketPrice,
    open: meta.regularMarketOpen || sparkline[0] || meta.regularMarketPrice,
    prevClose,
    volume: meta.regularMarketVolume || 0,
    timestamp: result.timestamp?.[result.timestamp.length - 1] ?? Date.now() / 1000,
    sparkline,
  };
}

// ---- Public API: Quotes --------------------------------------------

/**
 * Get a single stock quote from Yahoo Finance.
 * Returns null on any failure (network, rate limit, invalid symbol).
 */
export async function getStockQuote(
  symbol: string,
): Promise<StockQuote | null> {
  const result = await fetchYahooChart(symbol);
  if (!result) return null;
  return buildQuote(symbol, result);
}

/**
 * Fetch quotes for multiple symbols concurrently.
 * Returns Map<symbol, StockQuote> — missing/failed symbols are omitted.
 */
export async function getMultipleQuotes(
  symbols: string[],
): Promise<Map<string, StockQuote>> {
  const results = await Promise.allSettled(
    symbols.map((sym) =>
      fetchYahooChart(sym).then((r) =>
        r ? buildQuote(sym, r) : null,
      ),
    ),
  );

  const map = new Map<string, StockQuote>();
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status === "fulfilled" && r.value) {
      map.set(symbols[i], r.value);
    }
  }
  return map;
}

// ---- Public API: Indices -------------------------------------------

/**
 * Fetch index quotes. Used primarily for HK and US indices (CN indices
 * are handled by Sina).
 */
export async function getIndexQuotes(
  indices: IndexQuote[],
): Promise<IndexQuote[]> {
  const symbols = indices.map((i) => i.symbol);
  const quotes = await getMultipleQuotes(symbols);

  return indices.map((idx) => {
    const quote = quotes.get(idx.symbol);
    if (!quote) return idx;
    return {
      ...idx,
      price: quote.price,
      change: quote.change,
      changePercent: quote.changePercent,
    };
  });
}

// ---- Public API: Search ---------------------------------------------

const YAHOO_SEARCH_URL = "https://query2.finance.yahoo.com/v1/finance/search";

interface YahooSearchQuote {
  symbol?: string;
  shortname?: string;
  longname?: string;
  exchange?: string;
  quoteType?: string;
}

interface YahooSearchResponse {
  quotes?: YahooSearchQuote[];
}

export async function searchStocks(
  query: string,
): Promise<Array<{ symbol: string; name: string; market: Market }>> {
  try {
    const url = `${YAHOO_SEARCH_URL}?q=${encodeURIComponent(query)}&quotesCount=8&newsCount=0`;
    const data = await apiFetchJSON<YahooSearchResponse>(url, undefined, 6000, 1);

    const results: Array<{ symbol: string; name: string; market: Market }> = [];
    for (const q of data.quotes ?? []) {
      const symbol = q.symbol;
      if (!symbol || symbol.includes("=") || symbol.includes("^")) continue;

      const market = classifyYahooResult(q);
      if (!market) continue;

      results.push({
        symbol,
        name: q.shortname || q.longname || symbol,
        market,
      });
    }
    return results;
  } catch {
    return [];
  }
}

function classifyYahooResult(q: YahooSearchQuote): Market | null {
  const ex = q.exchange ?? "";
  const qt = q.quoteType ?? "";

  // A-shares
  if (["SHA", "SHH", "SHZ", "SHE"].includes(ex)) return "CN";
  // HK
  if (ex === "HKG") return "HK";
  // US
  if (["NYQ", "NMS", "ASE", "NCM", "NGM", "BTS", "NGM"].includes(ex))
    return "US";

  // Symbol-based heuristics
  if (q.symbol?.endsWith(".SS") || q.symbol?.endsWith(".SZ")) return "CN";
  if (q.symbol?.endsWith(".HK")) return "HK";
  if (qt === "EQUITY" && !q.symbol?.includes(".")) return "US";

  return null;
}
