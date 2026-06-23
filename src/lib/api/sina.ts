/**
 * 新浪财经 API — A股/港股实时行情
 *
 * 接口: https://hq.sinajs.cn/list=sh600519,sz000858,hk00700
 * 响应: var hq_str_sh600519="贵州茅台,1689.00,...";
 *
 * 注意：
 * - 浏览器 JS 无法设置 Referer 头（安全策略），所以不尝试设置
 * - 直接 fetch，如果 CORS 被拒绝则抛异常，由上层降级到腾讯
 *
 * 字段顺序(个股，逗号分隔):
 *  [0]名称 [1]今开 [2]昨收 [3]现价 [4]最高 [5]最低
 *  [6]买一 [7]卖一 [8]成交量(手) [9]成交额
 */

import type { StockQuote, IndexQuote, Market } from "@/types/stock";
import { apiFetchText } from "./fetcher";

const SINA_URL = "https://hq.sinajs.cn/list=";

// ---- Symbol 转换 ---------------------------------------------------

function toSinaCode(symbol: string): string {
  if (symbol.endsWith(".SS")) return `sh${symbol.replace(".SS", "")}`;
  if (symbol.endsWith(".SZ")) return `sz${symbol.replace(".SZ", "")}`;
  if (symbol.endsWith(".HK")) {
    return `hk${symbol.replace(".HK", "").padStart(5, "0")}`;
  }
  return "";
}

const INDEX_SINA_MAP: Record<string, string> = {
  "000001.SS": "s_sh000001",
  "399001.SZ": "s_sz399001",
  "399006.SZ": "s_sz399006",
};

// ---- 解析 ----------------------------------------------------------

function parseStockLine(
  text: string,
  sinaCode: string,
  internalSymbol: string,
): StockQuote | null {
  const prefix = `hq_str_${sinaCode}="`;
  const start = text.indexOf(prefix);
  if (start === -1) return null;

  const contentStart = start + prefix.length;
  const contentEnd = text.indexOf('"', contentStart);
  if (contentEnd === -1) return null;

  const fields = text.slice(contentStart, contentEnd).split(",");
  if (fields.length < 6) return null;

  const name = fields[0];
  const open = parseFloat(fields[1]) || 0;
  const prevClose = parseFloat(fields[2]) || 0;
  const price = parseFloat(fields[3]) || 0;
  const high = parseFloat(fields[4]) || 0;
  const low = parseFloat(fields[5]) || 0;
  const volume = parseFloat(fields[8] ?? "0") || 0;

  if (price <= 0 || !name) return null;

  const change = parseFloat((price - prevClose).toFixed(4));
  const changePercent = prevClose > 0
    ? parseFloat(((price - prevClose) / prevClose * 100).toFixed(2))
    : 0;

  const market: Market = internalSymbol.endsWith(".HK") ? "HK" : "CN";

  return {
    symbol: internalSymbol,
    name,
    market,
    price,
    change,
    changePercent,
    high,
    low,
    open,
    prevClose,
    volume,
    timestamp: Date.now() / 1000,
    sparkline: [],
  };
}

function parseIndexLine(
  text: string,
  sinaCode: string,
  idx: IndexQuote,
): IndexQuote | null {
  // 指数格式: hq_str_s_sh000001="上证指数,3400.00,...";
  const prefix = `hq_str_${sinaCode}="`;
  const start = text.indexOf(prefix);
  if (start === -1) return null;

  const contentStart = start + prefix.length;
  const contentEnd = text.indexOf('"', contentStart);
  if (contentEnd === -1) return null;

  const fields = text.slice(contentStart, contentEnd).split(",");
  // 指数简略格式: [0]名称 [1]现价 [2]涨跌额 [3]涨跌幅% [4]成交量 [5]成交额
  if (fields.length < 4) return null;

  const price = parseFloat(fields[1]) || 0;
  if (price <= 0) return null;

  const change = parseFloat(fields[2]) || 0;
  const changePercent = parseFloat(fields[3]) || 0;

  return {
    ...idx,
    price,
    change: parseFloat(change.toFixed(4)),
    changePercent: parseFloat(changePercent.toFixed(2)),
  };
}

// ---- 公共 API -------------------------------------------------------

const BATCH_SIZE = 30;

export async function getSinaQuotes(
  symbols: string[],
): Promise<Map<string, StockQuote>> {
  const results = new Map<string, StockQuote>();
  if (symbols.length === 0) return results;

  const eligible = symbols
    .map((s) => ({ original: s, sina: toSinaCode(s) }))
    .filter((e) => e.sina !== "");

  if (eligible.length === 0) return results;

  for (let i = 0; i < eligible.length; i += BATCH_SIZE) {
    const chunk = eligible.slice(i, i + BATCH_SIZE);
    const list = chunk.map((c) => c.sina).join(",");
    const url = `${SINA_URL}${list}`;

    try {
      // 新浪直接 fetch，不添加任何自定义头
      const text = await apiFetchText(url, {}, 8000, 1);
      if (!text || text.length < 10) continue;

      for (const { original, sina } of chunk) {
        const quote = parseStockLine(text, sina, original);
        if (quote) results.set(original, quote);
      }
    } catch (err) {
      console.warn("[Sina] batch fetch error:", (err as Error).message);
    }
  }

  return results;
}

export async function getSinaIndices(
  indices: IndexQuote[],
): Promise<IndexQuote[]> {
  const updated = [...indices];

  const eligible: Array<{ sina: string; idx: number }> = [];
  for (let i = 0; i < updated.length; i++) {
    const sina = INDEX_SINA_MAP[updated[i].symbol];
    if (sina) eligible.push({ sina, idx: i });
  }

  if (eligible.length === 0) return updated;

  const list = eligible.map((e) => e.sina).join(",");
  const url = `${SINA_URL}${list}`;

  try {
    const text = await apiFetchText(url, {}, 8000, 1);
    if (!text) return updated;

    for (const { sina, idx } of eligible) {
      const parsed = parseIndexLine(text, sina, updated[idx]);
      if (parsed) updated[idx] = parsed;
    }
  } catch (err) {
    console.warn("[Sina] indices error:", (err as Error).message);
  }

  return updated;
}
