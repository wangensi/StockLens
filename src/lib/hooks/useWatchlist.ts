"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { StockInfo, StockQuote } from "@/types/stock";
import { getMultipleQuotes } from "@/lib/api/yahoo";
import { getStorageItem, setStorageItem } from "@/lib/utils";

const WATCHLIST_KEY = "stock-monitor-watchlist";

export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<StockInfo[]>(() =>
    getStorageItem<StockInfo[]>(WATCHLIST_KEY, [])
  );
  const [quotes, setQuotes] = useState<Map<string, StockQuote>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Persist watchlist changes
  useEffect(() => {
    setStorageItem(WATCHLIST_KEY, watchlist);
  }, [watchlist]);

  // Fetch quotes
  const fetchQuotes = useCallback(async () => {
    if (watchlist.length === 0) {
      setQuotes(new Map());
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const symbols = watchlist.map((s) => s.symbol);
      const result = await getMultipleQuotes(symbols);
      setQuotes(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch stock data");
    } finally {
      setLoading(false);
    }
  }, [watchlist]);

  // Auto-refresh every 3 seconds
  useEffect(() => {
    fetchQuotes();
    intervalRef.current = setInterval(fetchQuotes, 3000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchQuotes]);

  const addStock = useCallback((stock: StockInfo) => {
    setWatchlist((prev) => {
      if (prev.some((s) => s.symbol === stock.symbol)) return prev;
      return [...prev, stock];
    });
  }, []);

  const removeStock = useCallback((symbol: string) => {
    setWatchlist((prev) => prev.filter((s) => s.symbol !== symbol));
  }, []);

  const reorderStocks = useCallback((fromIndex: number, toIndex: number) => {
    setWatchlist((prev) => {
      const next = [...prev];
      const [item] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, item);
      return next;
    });
  }, []);

  // Merge watchlist info (name, market) with quote data
  const mergedQuotes = watchlist
    .map((stock) => {
      const quote = quotes.get(stock.symbol);
      if (!quote) return null;
      return { ...quote, name: stock.name, market: stock.market };
    })
    .filter((q): q is StockQuote => q !== null);

  return {
    watchlist,
    quotes: mergedQuotes,
    loading,
    error,
    addStock,
    removeStock,
    reorderStocks,
    refetch: fetchQuotes,
  };
}
