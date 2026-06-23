/**
 * 统一股票数据 API — 多源智能降级
 *
 * 数据源优先级:
 *   A股/港股/指数: 腾讯财经(首选) → 新浪财经(备选) → 东方财富(备选)
 *   美股:         东方财富(首选) → Yahoo(需代理)
 *
 * 设计原则:
 *   - 腾讯/新浪 API 支持 CORS，直接 fetch
 *   - 探测结果缓存 5 分钟，避免重复探测
 *   - 数据失败时静默降级，不中断整体流程
 */

import { getTencentQuotes, getTencentIndices } from "./tencent";
import { getSinaQuotes, getSinaIndices } from "./sina";
import { getEMQuotes, getEMIndices, searchEMStocks } from "./eastmoney";
import { getMultipleQuotes as getYahooQuotes, searchStocks as yahooSearch } from "./yahoo";
import { getSparklines } from "./sparkline";
import { searchPresets } from "../pinyin";
import type { StockQuote, IndexQuote, Market, StockInfo } from "@/types/stock";
import { STOCK_PRESETS } from "@/types/stock";

// ---- 类型 ----------------------------------------------------------

export type DataSource = "tencent" | "sina" | "eastmoney" | "yahoo" | "none";

export interface SourceStatus {
  available: boolean;
  latency?: number;
  error?: string;
  lastCheck: number;
}

// ---- 源状态缓存 (内存) ---------------------------------------------

const sourceStatusCache = new Map<DataSource, SourceStatus>();
const STATUS_TTL = 5 * 60 * 1000;

function isAvailable(source: DataSource): boolean {
  const s = sourceStatusCache.get(source);
  if (!s) return true; // 未检测过 → 默认可用
  if (Date.now() - s.lastCheck > STATUS_TTL) return true; // 超时 → 重试
  return s.available;
}

function markSuccess(source: DataSource, latency?: number): void {
  sourceStatusCache.set(source, {
    available: true,
    latency,
    lastCheck: Date.now(),
  });
}

function markFail(source: DataSource, error: string): void {
  sourceStatusCache.set(source, {
    available: false,
    error,
    lastCheck: Date.now(),
  });
}

export function getActiveSources(): DataSource[] {
  return (["tencent", "sina", "eastmoney", "yahoo"] as DataSource[]).filter(
    (s) => isAvailable(s),
  );
}

export function getSourceErrors(): Map<DataSource, string> {
  const errors = new Map<DataSource, string>();
  for (const [src, status] of sourceStatusCache) {
    if (!status.available && status.error) {
      errors.set(src, status.error);
    }
  }
  return errors;
}

// ---- 探测单个数据源 ------------------------------------------------

async function probeSource(source: DataSource): Promise<boolean> {
  const t0 = performance.now();

  try {
    switch (source) {
      case "tencent": {
        const res = await fetch(
          "https://qt.gtimg.cn/q=sh000001",
          { cache: "no-cache" },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!text.includes("上证") && !text.includes('="')) {
          throw new Error("unexpected response content");
        }
        break;
      }
      case "sina": {
        const res = await fetch(
          "https://hq.sinajs.cn/list=s_sh000001",
          { cache: "no-cache" },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!text.includes('hq_str_')) {
          throw new Error("unexpected response content");
        }
        break;
      }
      case "eastmoney": {
        const res = await fetch(
          "https://push2.eastmoney.com/api/qt/ulist.np/get?secids=1.000001&fields=f43&fltt=2&invt=2&ut=b2884a393a59ad64002292a3e90d46a5&np=1",
          { cache: "no-cache" },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data?.data?.diff) throw new Error("missing diff");
        break;
      }
      case "yahoo": {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const res = await fetch(
            "https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?range=1d&interval=1d",
            { cache: "no-cache", signal: controller.signal },
          );
          clearTimeout(timer);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (!data?.chart?.result) throw new Error("missing chart result");
        } finally {
          clearTimeout(timer);
        }
        break;
      }
      default:
        return false;
    }

    const latency = Math.round(performance.now() - t0);
    markSuccess(source, latency);
    console.log(`[API] ✅ ${source} 可用 (${latency}ms)`);
    return true;
  } catch (err) {
    const msg = (err as Error)?.message ?? String(err);
    markFail(source, msg);
    console.warn(`[API] ❌ ${source} 不可用:`, msg);
    return false;
  }
}

// ---- 自动探测最佳数据源 --------------------------------------------

let detectPromise: Promise<DataSource> | null = null;

export async function detectBestSource(): Promise<DataSource> {
  // 防止并发重复探测
  if (detectPromise) return detectPromise;

  detectPromise = (async () => {
    console.log("[API] 开始探测数据源...");

    // 并行探测腾讯和新浪（最常用的CN源）
    const [tc, sina] = await Promise.all([
      probeSource("tencent"),
      probeSource("sina"),
    ]);

    if (tc) return "tencent";
    if (sina) return "sina";

    // 腾讯/新浪都不行，试东方财富
    const em = await probeSource("eastmoney");
    if (em) return "eastmoney";

    // 最后试 Yahoo（需要代理）
    const yahoo = await probeSource("yahoo");
    if (yahoo) return "yahoo";

    console.error("[API] 所有数据源不可用");
    return "none" as DataSource;
  })();

  // 探测完成后清除锁
  detectPromise.finally(() => {
    detectPromise = null;
  });

  return detectPromise;
}

// 暴露给 UI 的诊断函数
export async function getDiagnostic(): Promise<Record<DataSource, string>> {
  const result: Record<string, string> = {};
  for (const src of ["tencent", "sina", "eastmoney", "yahoo"] as DataSource[]) {
    const s = sourceStatusCache.get(src);
    result[src] = s
      ? s.available
        ? `正常 (${s.latency ?? "?"}ms)`
        : `失败: ${s.error ?? "未知错误"}`
      : "未检测";
  }
  return result as Record<DataSource, string>;
}

// ---- 获取个股行情 --------------------------------------------------

export async function getQuotes(
  symbols: string[],
): Promise<Map<string, StockQuote>> {
  if (symbols.length === 0) return new Map();

  const merged = new Map<string, StockQuote>();

  // ---- 腾讯：A股 + 港股 + 美股（全市场覆盖）-----------------------
  if (isAvailable("tencent") && symbols.length > 0) {
    try {
      const t0 = performance.now();
      const res = await getTencentQuotes(symbols);
      const latency = Math.round(performance.now() - t0);
      if (res.size > 0) {
        for (const [k, v] of res) merged.set(k, v);
        markSuccess("tencent", latency);
        console.log(`[API] 腾讯行情 OK (${latency}ms), ${res.size}/${symbols.length} 只`);
      } else {
        console.warn("[API] 腾讯行情返回 0 条");
        markFail("tencent", "返回空数据");
      }
    } catch (err) {
      markFail("tencent", (err as Error).message);
      console.warn("[API] 腾讯行情失败:", (err as Error).message);
    }
  }

  // ---- 新浪：补充腾讯未返回的 CN/HK 股票 -------------------------
  const sinaMissing = symbols.filter(
    (s) => !merged.has(s) && (s.endsWith(".SS") || s.endsWith(".SZ") || s.endsWith(".HK")),
  );
  if (sinaMissing.length > 0 && isAvailable("sina")) {
    try {
      const t0 = performance.now();
      const res = await getSinaQuotes(sinaMissing);
      const latency = Math.round(performance.now() - t0);
      if (res.size > 0) {
        for (const [k, v] of res) if (!merged.has(k)) merged.set(k, v);
        markSuccess("sina", latency);
        console.log(`[API] 新浪 fallback: +${res.size} 只 (${latency}ms)`);
      }
    } catch (err) {
      markFail("sina", (err as Error).message);
    }
  }

  // ---- 东方财富：补充仍未拿到数据的 CN/HK 股票 -------------------
  const emMissing = symbols.filter(
    (s) => !merged.has(s) && (s.endsWith(".SS") || s.endsWith(".SZ") || s.endsWith(".HK")),
  );
  if (emMissing.length > 0 && isAvailable("eastmoney")) {
    try {
      const t0 = performance.now();
      const res = await getEMQuotes(emMissing);
      const latency = Math.round(performance.now() - t0);
      if (res.size > 0) {
        for (const [k, v] of res) if (!merged.has(k)) merged.set(k, v);
        markSuccess("eastmoney", latency);
        console.log(`[API] 东方财富 fallback: +${res.size} 只 (${latency}ms)`);
      }
    } catch (err) {
      markFail("eastmoney", (err as Error).message);
    }
  }

  // ---- Yahoo：美股最终备选（需代理） ------------------------------
  const yahooMissing = symbols.filter((s) => !merged.has(s) && !s.endsWith(".SS") && !s.endsWith(".SZ") && !s.endsWith(".HK"));
  if (yahooMissing.length > 0 && isAvailable("yahoo")) {
    try {
      const res = await getYahooQuotes(yahooMissing);
      for (const [k, v] of res) if (!merged.has(k)) merged.set(k, v);
      if (res.size > 0) {
        markSuccess("yahoo");
        console.log(`[API] Yahoo fallback: +${res.size} 只`);
      }
    } catch (err) {
      markFail("yahoo", (err as Error).message);
    }
  }

  // Sparkline enrichment is now handled in useWatchlist
  // (to properly trigger React re-renders after async fetch)
  return merged;
}

// ---- 获取大盘指数 --------------------------------------------------

export async function getIndices(
  indices: IndexQuote[],
): Promise<IndexQuote[]> {
  let updated = [...indices];

  // ① 腾讯（支持 CN + HK + US 全市场指数）
  if (isAvailable("tencent")) {
    try {
      const t0 = performance.now();
      updated = await getTencentIndices(updated);
      const latency = Math.round(performance.now() - t0);
      // 检查是否有数据更新
      const hasData = updated.some((i) => i.price > 0);
      if (hasData) {
        markSuccess("tencent", latency);
        console.log(`[API] 腾讯指数 OK (${latency}ms), 获取 ${updated.filter(i => i.price > 0).length}/${updated.length}`);
      } else {
        console.warn("[API] 腾讯指数返回全0数据");
        markFail("tencent", "返回空数据");
      }
    } catch (err) {
      console.warn("[API] 腾讯指数失败:", (err as Error).message);
      markFail("tencent", (err as Error).message);
    }
  }

  // ② 新浪（CN 指数备选）
  const needSinaCN = updated.some((i) => i.market === "CN" && i.price <= 0);
  if (needSinaCN && isAvailable("sina")) {
    try {
      updated = await getSinaIndices(updated);
      console.log("[API] 新浪指数 fallback OK");
    } catch { /* ignore */ }
  }

  // ③ 东方财富（CN 指数备选，HK/US 指数 EM 返回"-"无效，跳过）
  const needEMCN = updated.some((i) => i.market === "CN" && i.price <= 0);
  if (needEMCN && isAvailable("eastmoney")) {
    try {
      // 只传入 CN 指数
      const cnOnly = updated.filter((i) => i.market === "CN");
      const emResult = await getEMIndices(cnOnly);
      // 回填 CN 指数结果
      for (const emIdx of emResult) {
        const pos = updated.findIndex((i) => i.symbol === emIdx.symbol);
        if (pos !== -1 && emIdx.price > 0) updated[pos] = emIdx;
      }
    } catch { /* ignore */ }
  }

  return updated;
}

// ---- 代码→市场推断 ------------------------------------------------

/**
 * 根据查询字符串推断可能的股票格式
 */
function inferCode(query: string): { symbol: string; market: Market } | null {
  const q = query.trim().toUpperCase();

  // 带后缀的完整代码
  if (q.includes(".SS") || q.includes(".SZ")) {
    const m = q.match(/^(\d{6})\.S[ZS]$/);
    return m ? { symbol: q, market: "CN" } : null;
  }
  if (q.endsWith(".HK")) {
    const m = q.match(/^(\d{1,5})\.HK$/);
    return m ? { symbol: q, market: "HK" } : null;
  }

  // 纯数字：可能是 A 股或港股代码
  if (/^\d{6}$/.test(q)) {
    // 6 位数字 → A 股。60/68 开头 = 上交所(.SS)，00/30 开头 = 深交所(.SZ)
    const suffix = /^6[08]/.test(q) ? ".SS" : ".SZ";
    return { symbol: `${q}${suffix}`, market: "CN" };
  }
  if (/^\d{4,5}$/.test(q)) {
    // 4-5 位 → 港股
    return { symbol: `${q.padStart(4, "0")}.HK`, market: "HK" };
  }

  // 纯字母 1-5 位 → 美股
  if (/^[A-Z]{1,5}$/.test(q)) {
    return { symbol: q, market: "US" };
  }

  return null;
}

// ---- 搜索 ----------------------------------------------------------

export async function searchStocks(
  query: string,
  presets: StockInfo[] = STOCK_PRESETS,
): Promise<Array<{ symbol: string; name: string; market: Market; source: "local" | "online" }>> {
  const q = query.trim();
  if (!q) {
    return presets.map((p) => ({ ...p, source: "local" as const }));
  }

  const local = searchPresets(q, presets).map((p) => ({
    ...p,
    source: "local" as const,
  }));

  const seen = new Set(local.map((r) => r.symbol));
  const online: Array<{ symbol: string; name: string; market: Market; source: "online" }> = [];

  // EM 搜索（始终尝试，搜索端点与数据端点不同）
  try {
    const emResults = await searchEMStocks(q);
    for (const r of emResults) {
      if (!seen.has(r.symbol)) {
        online.push({ ...r, source: "online" });
        seen.add(r.symbol);
      }
    }
  } catch { /* ignore */ }

  // Yahoo 搜索（补充）
  if (online.length < 3) {
    try {
      const yahooResults = await yahooSearch(q);
      for (const r of yahooResults) {
        if (!seen.has(r.symbol)) {
          online.push({ ...r, source: "online" });
          seen.add(r.symbol);
        }
      }
    } catch { /* ignore */ }
  }

  // 如果本地和在线都没结果，尝试推断代码格式 → 允许直接添加
  if (local.length === 0 && online.length === 0) {
    const inferred = inferCode(q);
    if (inferred) {
      return [{
        symbol: inferred.symbol,
        name: `手动添加: ${inferred.symbol}`,
        market: inferred.market,
        source: "online",
      }];
    }
  }

  return [...local, ...online];
}

// Re-export sparkline fetch for useWatchlist
export { getSparklines } from "./sparkline";

// ---- 交易时间判断 --------------------------------------------------

export function isMarketOpen(market: Market): boolean {
  const now = new Date();
  const utcHour = now.getUTCHours();
  const utcMin = now.getUTCMinutes();
  const utcDay = now.getUTCDay();

  if (utcDay === 0 || utcDay === 6) return false;

  switch (market) {
    case "CN":
      // A股: 9:30-11:30, 13:00-15:00 (UTC+8 → UTC: 1:30-3:30, 5:00-7:00)
      return (
        (utcHour === 1 && utcMin >= 30) ||
        (utcHour === 2) ||
        (utcHour === 3 && utcMin < 30) ||
        (utcHour >= 5 && utcHour < 7)
      );
    case "HK":
      // 港股: 9:30-16:00 (UTC+8 → UTC: 1:30-8:00)
      return (utcHour === 1 && utcMin >= 30) || (utcHour >= 2 && utcHour < 8);
    case "US":
      // 美股: 9:30-16:00 ET (正常时间 UTC 14:30-21:00)
      return (
        (utcHour === 14 && utcMin >= 30) ||
        (utcHour >= 15 && utcHour < 21)
      );
  }
}
