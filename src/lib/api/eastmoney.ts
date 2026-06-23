/**
 * 东方财富 EastMoney API
 *
 * 批量接口: https://push2.eastmoney.com/api/qt/ulist.np/get
 *   - 支持多个 secid 一次批量请求
 *   - 有 CORS 响应头
 *   - 返回 JSON
 *
 * 也可以用: https://push2.eastmoney.com/api/qt/clist/get
 *   但 clist 是按市场筛选，不适合自定义列表
 *
 * secid 格式:
 *   1.600519  = 上证股票
 *   0.000858  = 深证股票
 *   116.00700 = 港股
 *   105.AAPL  = 美股
 */

import type { StockQuote, IndexQuote, Market } from "@/types/stock";
import { apiFetchJSON } from "./fetcher";

// 批量行情接口
const EM_BATCH_URL = "https://push2.eastmoney.com/api/qt/ulist.np/get";
const EM_SINGLE_URL = "https://push2.eastmoney.com/api/qt/stock/get";

const FIELDS = "f43,f44,f45,f46,f47,f48,f57,f58,f60,f116,f117,f162,f167,f168";
// f43=现价 f44=最高 f45=最低 f46=开盘 f47=成交量 f48=成交额
// f57=换手率 f58=市盈率 f60=昨收 f116=总市值 f117=流通市值
// f162=振幅 f167=涨跌幅 f168=跌幅 

// ---- Symbol 转换 ---------------------------------------------------

function toSecId(symbol: string): string {
  if (symbol.endsWith(".SS")) return `1.${symbol.replace(".SS", "")}`;
  if (symbol.endsWith(".SZ")) return `0.${symbol.replace(".SZ", "")}`;
  if (symbol.endsWith(".HK")) {
    const code = symbol.replace(".HK", "");
    return `116.${code.padStart(5, "0")}`;
  }
  // 美股
  return `105.${symbol.replace(/\.(US|NASDAQ|NYSE)$/i, "")}`;
}

function getMarket(symbol: string): Market {
  if (symbol.endsWith(".SS") || symbol.endsWith(".SZ")) return "CN";
  if (symbol.endsWith(".HK")) return "HK";
  return "US";
}

const INDEX_SECID: Record<string, string> = {
  "000001.SS": "1.000001",
  "399001.SZ": "0.399001",
  "399006.SZ": "0.399006",
  "HSI.HK": "100.HSI",
  "HSCI.HK": "100.HSI",
  "^GSPC": "100.SPX",
  "^IXIC": "100.IXIC",
};

// ---- 批量行情接口 ---------------------------------------------------

interface EMItem {
  f43?: number;
  f44?: number;
  f45?: number;
  f46?: number;
  f47?: number;
  f48?: number;
  f57?: number;
  f60?: number;
  f116?: number;
  f117?: number;
  f167?: number;
}

interface EMBatchResponse {
  data?: {
    diff?: EMItem[];
  };
  rc?: number;
}

const BATCH_SIZE = 20;

export async function getEMQuotes(
  symbols: string[],
): Promise<Map<string, StockQuote>> {
  const results = new Map<string, StockQuote>();
  if (symbols.length === 0) return results;

  for (let i = 0; i < symbols.length; i += BATCH_SIZE) {
    const chunk = symbols.slice(i, i + BATCH_SIZE);
    await fetchEMBatch(chunk, results);
  }

  return results;
}

async function fetchEMBatch(
  symbols: string[],
  results: Map<string, StockQuote>,
): Promise<void> {
  const secids = symbols.map((s) => toSecId(s)).join(",");

  const params = new URLSearchParams({
    secids,
    fields: FIELDS,
    fltt: "2",   // 浮点数格式
    invt: "2",
    ut: "b2884a393a59ad64002292a3e90d46a5",
    np: "1",
  });

  const url = `${EM_BATCH_URL}?${params}`;

  try {
    const data = await apiFetchJSON<EMBatchResponse>(url, {}, 8000, 1);

    if (!data?.data?.diff) {
      console.warn("[EastMoney] batch response missing diff, rc=", data?.rc);
      return;
    }

    const items = data.data.diff;

    for (let i = 0; i < items.length && i < symbols.length; i++) {
      const d = items[i];
      const sym = symbols[i];

      const price = d.f43 ?? 0;
      if (price <= 0) continue;

      const prevClose = d.f60 ?? 0;
      const change = parseFloat((price - prevClose).toFixed(4));
      const changePercent = d.f167 ?? (prevClose > 0
        ? parseFloat(((price - prevClose) / prevClose * 100).toFixed(2))
        : 0);

      results.set(sym, {
        symbol: sym,
        name: "",   // 批量接口不返回名称，由 watchlist 元数据填充
        market: getMarket(sym),
        price,
        change,
        changePercent: parseFloat(String(changePercent)),
        high: d.f44 ?? price,
        low: d.f45 ?? price,
        open: d.f46 ?? price,
        prevClose,
        volume: d.f47 ?? 0,
        timestamp: Date.now() / 1000,
        sparkline: [],
      });
    }
  } catch (err) {
    console.warn("[EastMoney] batch error:", (err as Error).message);
    throw err;
  }
}

// ---- 指数接口 -------------------------------------------------------

export async function getEMIndices(
  indices: IndexQuote[],
): Promise<IndexQuote[]> {
  const updated = [...indices];

  const eligible: Array<{ secId: string; idx: number }> = [];
  for (let i = 0; i < updated.length; i++) {
    const secId = INDEX_SECID[updated[i].symbol] ?? toSecId(updated[i].symbol);
    if (secId) eligible.push({ secId, idx: i });
  }

  if (eligible.length === 0) return updated;

  const secids = eligible.map((e) => e.secId).join(",");
  const params = new URLSearchParams({
    secids,
    fields: FIELDS,
    fltt: "2",
    invt: "2",
    ut: "b2884a393a59ad64002292a3e90d46a5",
    np: "1",
  });

  const url = `${EM_BATCH_URL}?${params}`;

  try {
    const data = await apiFetchJSON<EMBatchResponse>(url, {}, 8000, 1);
    const items = data?.data?.diff ?? [];

    for (let i = 0; i < items.length && i < eligible.length; i++) {
      const d = items[i];
      const { idx } = eligible[i];

      const price = d.f43 ?? 0;
      if (price <= 0) continue;

      const prevClose = d.f60 ?? 0;
      const change = parseFloat((price - prevClose).toFixed(4));
      const changePercent = d.f167 ?? (prevClose > 0
        ? parseFloat(((price - prevClose) / prevClose * 100).toFixed(2))
        : 0);

      updated[idx] = {
        ...updated[idx],
        price,
        change,
        changePercent: parseFloat(String(changePercent)),
      };
    }
  } catch (err) {
    console.warn("[EastMoney] indices error:", (err as Error).message);
  }

  return updated;
}

// ---- 搜索接口 -------------------------------------------------------

export async function searchEMStocks(
  query: string,
): Promise<Array<{ symbol: string; name: string; market: Market }>> {
  if (!query.trim()) return [];

  try {
    const params = new URLSearchParams({
      input: query.trim(),
      type: "14",
      token: "D43BF722C8E33BDC906FB84D85E326E8",
      count: "10",
    });
    const url = `https://searchapi.eastmoney.com/api/suggest/get?${params}`;

    const data = await apiFetchJSON<{
      QuotationCodeTable?: Array<{
        Code: string;
        Name: string;
      }>;
    }>(url, {}, 4000, 0);

    return (data.QuotationCodeTable ?? []).flatMap((item) => {
      const parts = item.Code.split(".");
      if (parts.length !== 2) return [];

      const [mktId, code] = parts;
      let internalSymbol: string;
      let market: Market;

      switch (mktId) {
        case "1":
          internalSymbol = `${code}.SS`;
          market = "CN";
          break;
        case "0":
          internalSymbol = `${code}.SZ`;
          market = "CN";
          break;
        case "116":
          internalSymbol = `${code.replace(/^0+/, "")}.HK`;
          market = "HK";
          break;
        default:
          internalSymbol = code;
          market = "US";
      }

      return [{ symbol: internalSymbol, name: item.Name, market }];
    });
  } catch {
    return [];
  }
}
