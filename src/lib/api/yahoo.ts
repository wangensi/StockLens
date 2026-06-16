import type { StockQuote, IndexQuote, Market } from "@/types/stock";

const YAHOO_BASE = "https://query1.finance.yahoo.com/v8/finance/chart";

interface YahooResponse {
  chart: {
    result: Array<{
      meta: {
        symbol: string;
        regularMarketPrice: number;
        previousClose: number;
        chartPreviousClose: number;
        regularMarketDayHigh: number;
        regularMarketDayLow: number;
        regularMarketVolume: number;
        regularMarketOpen: number;
      };
      timestamp: number[];
      indicators: {
        quote: Array<{
          close: (number | null)[];
        }>;
      };
    }>;
  };
}

// Cache for deduplication
const pendingRequests = new Map<string, Promise<StockQuote | null>>();

async function fetchYahoo(symbol: string): Promise<StockQuote | null> {
  try {
    const url = `${YAHOO_BASE}/${encodeURIComponent(symbol)}?interval=1m&range=1d&includePrePost=false`;
    const res = await fetch(url);

    if (!res.ok) return null;

    const data: YahooResponse = await res.json();
    const result = data.chart?.result?.[0];
    if (!result) return null;

    const { meta, timestamp, indicators } = result;
    const quotes = indicators.quote[0];
    const closes = quotes.close.filter((c): c is number => c !== null);

    // Build sparkline from closes
    const sparkline = closes.length > 0 ? closes : [meta.regularMarketPrice];

    return {
      symbol,
      name: symbol, // Will be overridden by watchlist
      market: getMarketFromSymbol(symbol),
      price: meta.regularMarketPrice,
      change: meta.regularMarketPrice - (meta.chartPreviousClose || meta.previousClose || 0),
      changePercent:
        (meta.chartPreviousClose || meta.previousClose) > 0
          ? ((meta.regularMarketPrice - (meta.chartPreviousClose || meta.previousClose)) /
              (meta.chartPreviousClose || meta.previousClose)) *
            100
          : 0,
      high: meta.regularMarketDayHigh,
      low: meta.regularMarketDayLow,
      open: meta.regularMarketOpen || sparkline[0] || meta.regularMarketPrice,
      prevClose: meta.chartPreviousClose || meta.previousClose || 0,
      volume: meta.regularMarketVolume,
      timestamp: timestamp?.[timestamp.length - 1] ?? Date.now() / 1000,
      sparkline,
    };
  } catch {
    return null;
  }
}

function getMarketFromSymbol(symbol: string): Market {
  if (symbol.endsWith(".SS") || symbol.endsWith(".SZ")) return "CN";
  if (symbol.endsWith(".HK")) return "HK";
  return "US";
}

export async function getStockQuote(symbol: string): Promise<StockQuote | null> {
  // Deduplicate concurrent requests for the same symbol
  const pending = pendingRequests.get(symbol);
  if (pending) return pending;

  const promise = fetchYahoo(symbol);
  pendingRequests.set(symbol, promise);

  try {
    const result = await promise;
    return result;
  } finally {
    pendingRequests.delete(symbol);
  }
}

export async function getMultipleQuotes(
  symbols: string[]
): Promise<Map<string, StockQuote>> {
  const results = await Promise.all(symbols.map((s) => getStockQuote(s)));
  const map = new Map<string, StockQuote>();
  results.forEach((quote, i) => {
    if (quote) map.set(symbols[i], quote);
  });
  return map;
}

export async function getIndexQuotes(
  indices: IndexQuote[]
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

// Search for stocks using Yahoo Finance auto-complete
export async function searchStocks(query: string): Promise<
  Array<{ symbol: string; name: string; market: Market }>
> {
  try {
    const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=8&newsCount=0`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const results: Array<{ symbol: string; name: string; market: Market }> = [];
    for (const q of data.quotes || []) {
      if (!q.symbol || q.symbol.includes("=") || q.symbol.includes("^")) continue;
      const market = getYahooMarket(q);
      if (!market) continue;
      results.push({
        symbol: q.symbol,
        name: q.shortname || q.longname || q.symbol,
        market,
      });
    }
    return results;
  } catch {
    return [];
  }
}

function getYahooMarket(q: { exchange?: string; symbol: string }): Market | null {
  const ex = q.exchange || "";
  if (["SHA", "SHH", "SHZ", "SHE"].includes(ex)) return "CN";
  if (ex === "HKG") return "HK";
  if (["NYQ", "NMS", "ASE", "NCM", "NGM", "NYQ", "BTS"].includes(ex)) return "US";
  if (q.symbol.endsWith(".SS") || q.symbol.endsWith(".SZ")) return "CN";
  if (q.symbol.endsWith(".HK")) return "HK";
  // For US stocks without explicit exchange
  if (!q.symbol.includes(".")) return "US";
  return null;
}
