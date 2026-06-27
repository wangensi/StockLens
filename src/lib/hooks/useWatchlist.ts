"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { StockInfo, StockQuote } from "@/types/stock";
import {
  getQuotes,
  getSparklines,
  detectBestSource,
  getActiveSources,
  getDiagnostic,
  type DataSource,
} from "@/lib/api";
import { getStorageItem, setStorageItem } from "@/lib/utils";
import { initDailyHistory, updateDailyHistory } from "@/lib/api/dailyHistory";

const WATCHLIST_KEY = "stock-monitor-watchlist";
const PINNED_KEY = "stock-monitor-pinned";
const REFRESH_INTERVAL_MS = 3000;
const MAX_PINNED = 4;

export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<StockInfo[]>(() =>
    getStorageItem<StockInfo[]>(WATCHLIST_KEY, []),
  );
  const [pinnedSymbols, setPinnedSymbols] = useState<string[]>(() =>
    getStorageItem<string[]>(PINNED_KEY, []),
  );
  const [quotesMap, setQuotesMap] = useState<Map<string, StockQuote>>(new Map());
  const [loading, setLoading] = useState(false);
  const [detecting, setDetecting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSources, setActiveSources] = useState<DataSource[]>([]);
  const [diagMessage, setDiagMessage] = useState<string | null>(null);

  // Track whether detection is done
  const [detectDone, setDetectDone] = useState(false);

  // Debounce ref for watchlist changes to avoid rapid API calls
  const fetchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const watchlistRef = useRef(watchlist);
  watchlistRef.current = watchlist;

  // ---- Persist watchlist -------------------------------------------

  useEffect(() => {
    setStorageItem(WATCHLIST_KEY, watchlist);
  }, [watchlist]);

  useEffect(() => {
    setStorageItem(PINNED_KEY, pinnedSymbols);
  }, [pinnedSymbols]);

  // ---- 鏁版嵁婧愭帰娴?--------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function doDetect() {
      setDetecting(true);
      console.log("[Monitor] 寮€濮嬫帰娴嬫暟鎹簮...");

      try {
        const best = await detectBestSource();
        if (cancelled) return;

        const sources = getActiveSources();
        setActiveSources(sources);

        if (best === "none" as DataSource) {
          // 鎵€鏈夋簮澶辫触 鈥?鑾峰彇璇婃柇
          try {
            const diag = await getDiagnostic();
            if (!cancelled && diag) {
              const msg = Object.entries(diag)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" | ");
              setDiagMessage(msg);
              setError("鎵€鏈夋暟鎹簮杩炴帴澶辫触锛岃妫€鏌ョ綉缁滄垨浠ｇ悊璁剧疆");
            }
          } catch { /* ignore */ }
        } else {
          setError(null);
          setDiagMessage(null);
          console.log("[Monitor] 鏈€浣虫暟鎹簮:", best, "鍙敤:", sources);
        }
      } catch (err) {
        if (!cancelled) {
          setError(`鎺㈡祴寮傚父: ${(err as Error)?.message ?? "鏈煡"}`);
        }
      } finally {
        if (!cancelled) {
          setDetecting(false);
          setDetectDone(true);
        }
      }
    }

    doDetect();
    return () => { cancelled = true; };
  }, []);

  // ---- 鎷夊彇琛屾儏 ----------------------------------------------------

  const fetchQuotes = useCallback(async () => {
    const wl = watchlistRef.current;
    if (wl.length === 0) {
      setQuotesMap(new Map());
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      const symbols = wl.map((s) => s.symbol);
      const result = await getQuotes(symbols);

      // ---- Daily history accumulation (all markets) -------------------
      // Record every quote's OHLC into localStorage so history builds over time.
      // Critical for US stocks where no free API provides full daily K-line.
      for (const [sym, q] of result) {
        // Extract trading date from the quote's time string
        // Tencent format: "2026-06-22 16:00:01" 鈫?"2026-06-22"
        const dateMatch = q.time?.match(/^(\d{4}-\d{2}-\d{2})/);
        const date = dateMatch ? dateMatch[1] : "";
        if (date && q.price > 0) {
          updateDailyHistory(
            sym,
            q.price,
            q.open || q.price,
            q.high || q.price,
            q.low || q.price,
            q.volume || 0,
            date,
          );
        }
      }

      // Inline sparkline fill 鈥?ensure every quote has at least minimal data
      // so MiniKLine always has something to render even when API fails
      for (const [sym, q] of result) {
        if ((q.sparkline?.length ?? 0) < 2 && q.open > 0 && q.price > 0) {
          const o = q.open;
          const c = q.price;
          const diff = Math.abs(c - o);
          if (diff > 0) {
            // One intermediate step for shape: open 鈫?mid 鈫?close
            q.sparkline = [o, (o + c) / 2, c];
          } else {
            q.sparkline = [o, c];
          }
        }
      }
      setQuotesMap(result);

      // Fetch sparklines async 鈥?create new Map to trigger React re-render
      const needSpark = symbols.filter(
        (s) => (result.get(s)?.sparkline?.length ?? 0) < 5,
      );
      if (needSpark.length > 0) {
        getSparklines(needSpark)
          .then((sparkData) => {
            if (sparkData.size === 0) return;
            setQuotesMap((prev) => {
              const next = new Map(prev);
              for (const [sym, data] of sparkData) {
                const quote = next.get(sym);
                if (quote && data.length >= 5) {
                  next.set(sym, { ...quote, sparkline: data });
                }
              }
              return next;
            });
          })
          .catch(() => { /* best-effort */ });
      }

      const sources = getActiveSources();
      setActiveSources(sources);

      if (result.size === 0 && wl.length > 0) {
        setError("鑾峰彇鏁版嵁澶辫触 鈥?璇锋鏌?F12 鎺у埗鍙版棩蹇楋紝纭鏁版嵁婧愭槸鍚︽甯?);
      } else {
        setError(null);
      }
    } catch (err) {
      const msg = (err as Error)?.message ?? "鑾峰彇琛屾儏澶辫触";
      setError(msg);
      console.error("[Monitor] 鑾峰彇琛屾儏澶辫触:", err);
    } finally {
      setLoading(false);
    }
  }, []); // 涓嶄緷璧?watchlist锛岄€氳繃 ref 璁块棶

  // ---- 鑷姩鍒锋柊锛堟帰娴嬪畬鎴愬悗鍚姩锛?---------------------------------

  useEffect(() => {
    if (!detectDone) return;

    // 绔嬪嵆鎷変竴娆?
    fetchQuotes();

    // 杞
    const id = setInterval(fetchQuotes, REFRESH_INTERVAL_MS);
    intervalRef.current = id;

    return () => clearInterval(id);
  }, [detectDone, fetchQuotes]);

  // 鑷€夎偂鍙樺寲鏃剁珛鍗虫媺鍙?+ 鍒濆鍖栧巻鍙?
  useEffect(() => {
    if (!detectDone) return;

    // Debounce to prevent rapid API calls when user quickly adds/removes stocks
    if (fetchDebounceRef.current) {
      clearTimeout(fetchDebounceRef.current);
    }

    fetchDebounceRef.current = setTimeout(() => {
      fetchQuotes();
      for (const s of watchlistRef.current) {
        initDailyHistory(s.symbol).catch(() => {});
      }
    }, 500);

    return () => {
      if (fetchDebounceRef.current) {
        clearTimeout(fetchDebounceRef.current);
      }
    };
  }, [watchlist, detectDone]);

  // ---- 鎵嬪姩閲嶈瘯 ----------------------------------------------------

  const refetch = useCallback(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  const runDiagnostic = useCallback(async () => {
    setDetecting(true);
    setError(null);

    try {
      const best = await detectBestSource();
      const sources = getActiveSources();
      setActiveSources(sources);

      if (best === "none" as DataSource) {
        const diag = await getDiagnostic();
        const entries = Object.entries(diag);
        const failed = entries.filter(([, v]) => v.startsWith("澶辫触")).map(([k]) => k);
        setError(
          failed.length === entries.length
            ? "鎵€鏈夋暟鎹簮鍧囦笉鍙闂紝璇锋鏌ョ綉缁?浠ｇ悊璁剧疆"
            : `浠ヤ笅鏁版嵁婧愪笉鍙敤: ${failed.join("銆?)}`,
        );
      } else {
        setError(null);
        setDiagMessage(null);
        fetchQuotes();
      }
    } catch (err) {
      setError(`璇婃柇澶辫触: ${(err as Error)?.message}`);
    } finally {
      setDetecting(false);
    }
  }, [fetchQuotes]);

  // ---- 鑷€夎偂鎿嶄綔 --------------------------------------------------

  const addStock = useCallback((stock: StockInfo) => {
    setWatchlist((prev) => {
      if (prev.some((s) => s.symbol === stock.symbol)) return prev;
      return [...prev, stock];
    });
    setError(null);
  }, []);

  const removeStock = useCallback((symbol: string) => {
    setWatchlist((prev) => prev.filter((s) => s.symbol !== symbol));
    setQuotesMap((prev) => {
      const next = new Map(prev);
      next.delete(symbol);
      return next;
    });
    setPinnedSymbols((prev) => prev.filter((s) => s !== symbol));
  }, []);

  const reorderStocks = useCallback((from: number, to: number) => {
    setWatchlist((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }, []);

  const renameStock = useCallback((symbol: string, newName: string) => {
    setWatchlist((prev) =>
      prev.map((s) =>
        s.symbol === symbol ? { ...s, name: newName } : s
      )
    );
  }, []);

  // ---- Pinned symbols (detail area) ---------------------------------

  const togglePin = useCallback((symbol: string) => {
    setPinnedSymbols((prev) => {
      if (prev.includes(symbol)) {
        return prev.filter((s) => s !== symbol);
      }
      if (prev.length >= MAX_PINNED) return prev;
      return [...prev, symbol];
    });
  }, []);

  const reorderPinned = useCallback((fromIdx: number, toIdx: number) => {
    setPinnedSymbols((prev) => {
      const next = [...prev];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      return next;
    });
  }, []);

  const clearPins = useCallback(() => {
    setPinnedSymbols([]);
  }, []);

  // ---- 鍚堝苟鍏冩暟鎹紙鍚嶇О/甯傚満锛? 琛屾儏鏁版嵁 --------------------------

  const quotes: StockQuote[] = watchlist
    .map((stock) => {
      const q = quotesMap.get(stock.symbol);
      if (!q) return null;
      return {
        ...q,
        name: stock.name || q.name,
        market: stock.market || q.market,
      };
    })
    .filter((q): q is StockQuote => q !== null);

  return {
    watchlist,
    quotes,
    loading,
    detecting,
    error,
    activeSources,
    diagMessage,
    pinnedSymbols,
    addStock,
    removeStock,
    reorderStocks,
    renameStock,
    togglePin,
    reorderPinned,
    clearPins,
    refetch,
    runDiagnostic,
  };
}


