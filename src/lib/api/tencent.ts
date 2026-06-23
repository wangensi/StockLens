/**
 * 腾讯财经 (Tencent Finance / gtimg) API
 *
 * ✅ CORS 完全支持 — qt.gtimg.cn 允许跨域
 * ✅ 支持 A股 / 港股 / 美股 / CN+HK+US 指数
 * ✅ 国内访问极快（走代理更快）
 *
 * 接口: GET https://qt.gtimg.cn/q=sh600519,hk00700,usAAPL
 * 响应: v_sh600519="1~贵州茅台~600519~1689.00~..."
 *
 * 字段（~分隔，从0开始）:
 *   [0]类型  [1]名称  [2]代码  [3]现价  [4]昨收  [5]今开
 *   [6]成交量(手)  [31]涨跌额  [32]涨跌幅%  [33]最高  [34]最低
 *
 * 指数代码规则:
 *   CN: sh000001(上证) sz399001(深成) sz399006(创业板)
 *   HK: hkHSI(恒生)
 *   US: usINX(标普500) usIXIC(纳斯达克)
 *
 * 美股代码规则: us + TICKER（如 usAAPL、usTSLA、usNVDA）
 */

import type { StockQuote, IndexQuote, Market } from "@/types/stock";
import { apiFetchText } from "./fetcher";

const TENCENT_URL = "https://qt.gtimg.cn/q=";

// ---- Symbol 转换 ---------------------------------------------------

export function toTencentCode(symbol: string): string {
  // A股
  if (symbol.endsWith(".SS")) return `sh${symbol.slice(0, -3)}`;
  if (symbol.endsWith(".SZ")) return `sz${symbol.slice(0, -3)}`;
  // 港股：补足5位
  if (symbol.endsWith(".HK")) {
    const code = symbol.slice(0, -3).replace(/^0+/, "");
    return `hk${code.padStart(5, "0")}`;
  }
  // 美股：纯字母 → us前缀
  // 去掉可能带的市场后缀
  const bare = symbol.replace(/\.(US|NASDAQ|NYSE|OQ|N|A)$/i, "");
  return `us${bare}`;
}

// 指数特殊代码映射
const INDEX_TC_MAP: Record<string, string> = {
  "000001.SS": "sh000001",   // 上证指数
  "399001.SZ": "sz399001",   // 深证成指
  "399006.SZ": "sz399006",   // 创业板指
  "^HSI":      "hkHSI",      // 恒生指数
  "^GSPC":     "usINX",      // 标普500
  "^IXIC":     "usIXIC",     // 纳斯达克
  "^DJI":      "usDJI",      // 道琼斯
};

// 反向映射：腾讯代码 → 标准symbol
const TC_REVERSE: Record<string, string> = {};
for (const [sym, tc] of Object.entries(INDEX_TC_MAP)) {
  TC_REVERSE[tc] = sym;
}

// ---- 解析 ----------------------------------------------------------

function parseLine(
  raw: string,
  originalSymbol: string,
): {
  price: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  change: number;
  changePercent: number;
  name: string;
  time: string;       // field [30] "2026-06-22 16:00:01"
} | null {
  // raw: v_sh600519="1~贵州茅台~600519~1689.00~1700.00~...";
  const eqIdx = raw.indexOf('="');
  if (eqIdx === -1) return null;

  const endIdx = raw.lastIndexOf('";');
  if (endIdx === -1 || endIdx <= eqIdx) return null;

  const fields = raw.slice(eqIdx + 2, endIdx).split("~");
  if (fields.length < 35) return null;

  const name = fields[1]?.trim() ?? "";
  const price = parseFloat(fields[3]) || 0;
  if (price <= 0) return null;

  const prevClose = parseFloat(fields[4]) || 0;
  const open = parseFloat(fields[5]) || price;
  const volume = parseFloat(fields[6]) || 0;
  // 涨跌额和涨跌幅
  let change = parseFloat(fields[31]) || 0;
  let changePercent = parseFloat(fields[32]) || 0;

  // 如果字段31/32解析失败或为0，尝试从价格计算
  if (change === 0 && prevClose > 0 && price !== prevClose) {
    change = parseFloat((price - prevClose).toFixed(4));
  }
  if (changePercent === 0 && prevClose > 0 && change !== 0) {
    changePercent = parseFloat((change / prevClose * 100).toFixed(2));
  }

  const high = parseFloat(fields[33]) || price;
  const low = parseFloat(fields[34]) || price;
  const time = fields[30]?.trim() ?? "";

  return {
    name,
    price,
    prevClose,
    open,
    high,
    low,
    volume,
    change,
    changePercent,
    time,
  };
}

function inferMarket(symbol: string): Market {
  if (symbol.endsWith(".SS") || symbol.endsWith(".SZ")) return "CN";
  if (symbol.endsWith(".HK")) return "HK";
  // 指数特判
  if (symbol === "^HSI") return "HK";
  if (symbol.startsWith("^")) return "US";
  return "US";
}

// ---- 批量 fetch -----------------------------------------------------

const BATCH_SIZE = 40;

async function fetchRaw(codes: string[]): Promise<string> {
  const url = `${TENCENT_URL}${codes.join(",")}`;
  return apiFetchText(url, {}, 8000, 1);
}

function parseRawText(
  text: string,
  mapping: Array<{ tc: string; original: string }>,
): Map<string, ReturnType<typeof parseLine>> {
  const result = new Map<string, ReturnType<typeof parseLine>>();
  if (!text || text.length < 20) return result;

  // 腾讯返回格式: var v_sh600519="..."; (有时有 var 前缀，有时没有)
  const lines = text.split("\n").filter((l) => l.includes('="') && l.includes("~"));

  for (const { tc, original } of mapping) {
    const varName = `v_${tc}`;
    // 查找包含此变量名的行（考虑 "var v_..." 和直接 "v_..." 两种格式）
    const line = lines.find((l) => {
      const idx = l.indexOf(varName);
      if (idx === -1) return false;
      // 确保是变量名边界（前一个字符是空格或行首或等号）
      const before = l[idx - 1];
      return before === undefined || before === " " || before === "\t" || before === ";";
    });

    if (!line) {
      console.debug(`[Tencent] no data for ${varName} (${original})`);
      continue;
    }

    const parsed = parseLine(line, original);
    if (parsed) {
      result.set(original, parsed);
    }
  }

  return result;
}

// ---- 公共 API -------------------------------------------------------

export async function getTencentQuotes(
  symbols: string[],
): Promise<Map<string, StockQuote>> {
  const results = new Map<string, StockQuote>();
  if (symbols.length === 0) return results;

  const mapping = symbols.map((s) => ({ original: s, tc: toTencentCode(s) }));

  for (let i = 0; i < mapping.length; i += BATCH_SIZE) {
    const chunk = mapping.slice(i, i + BATCH_SIZE);
    try {
      const text = await fetchRaw(chunk.map((c) => c.tc));
      const parsed = parseRawText(text, chunk);

      for (const [sym, p] of parsed) {
        if (!p) continue;
        results.set(sym, {
          symbol: sym,
          name: p.name,
          market: inferMarket(sym),
          price: p.price,
          change: p.change,
          changePercent: p.changePercent,
          high: p.high,
          low: p.low,
          open: p.open,
          prevClose: p.prevClose,
          volume: p.volume,
          timestamp: Date.now() / 1000,
          time: p.time,
          sparkline: [],
        });
      }
    } catch (err) {
      console.warn("[Tencent] batch quotes error:", (err as Error).message);
    }
  }

  return results;
}

export async function getTencentIndices(
  indices: IndexQuote[],
): Promise<IndexQuote[]> {
  const updated = [...indices];
  if (indices.length === 0) return updated;

  // 构建映射：优先用 INDEX_TC_MAP，否则 toTencentCode
  const mapping: Array<{ tc: string; idx: number; original: string }> = [];
  for (let i = 0; i < updated.length; i++) {
    const sym = updated[i].symbol;
    const tc = INDEX_TC_MAP[sym] ?? toTencentCode(sym);
    mapping.push({ tc, idx: i, original: sym });
  }

  try {
    const text = await fetchRaw(mapping.map((m) => m.tc));
    const parsedMap = parseRawText(text, mapping.map((m) => ({ tc: m.tc, original: m.original })));

    for (const { original, idx } of mapping) {
      const p = parsedMap.get(original);
      if (!p) continue;

      updated[idx] = {
        ...updated[idx],
        price: p.price,
        change: p.change,
        changePercent: p.changePercent,
      };
    }
  } catch (err) {
    console.warn("[Tencent] indices error:", (err as Error).message);
  }

  return updated;
}
