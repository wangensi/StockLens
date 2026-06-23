"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import type { StockInfo, StockQuote } from "@/types/stock";
import { Responsive, WidthProvider } from "react-grid-layout/legacy";
import type { Layout, ResponsiveLayouts, ResizeHandleAxis } from "react-grid-layout/legacy";
import { StockCard } from "./StockCard";
import { ArrowUpDown, ArrowUp, ArrowDown, GripVertical, Clock } from "lucide-react";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { getStorageItem, setStorageItem } from "@/lib/utils";

const ResponsiveGridLayout = WidthProvider(Responsive);
const LAYOUT_KEY = "stock-monitor-grid-layouts";

interface StockGridProps {
  watchlist: StockInfo[];
  quotes: StockQuote[];
  loading: boolean;
  error: string | null;
  alertTriggeredSymbols: Set<string>;
  alertEnabledSymbols: Set<string>;
  onRemove: (symbol: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRename: (symbol: string, newName: string) => void;
  onSetAlert: (symbol: string) => void;
}

type SortField = "name" | "price" | "changePercent";
type SortDir = "asc" | "desc";

export function StockGrid({
  watchlist,
  quotes,
  loading,
  error,
  alertTriggeredSymbols,
  alertEnabledSymbols,
  onRemove,
  onReorder,
  onRename,
  onSetAlert,
}: StockGridProps) {
  const [sortField, setSortField] = useState<SortField>("changePercent");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const sorted = useMemo(() => {
    const arr = [...quotes];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name":
          cmp = a.name.localeCompare(b.name, "zh");
          break;
        case "price":
          cmp = a.price - b.price;
          break;
        case "changePercent":
          cmp = a.changePercent - b.changePercent;
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [quotes, sortField, sortDir]);

  const loadedSymbols = useMemo(
    () => new Set(quotes.map((q) => q.symbol)),
    [quotes],
  );

  const pendingStocks = useMemo(
    () => watchlist.filter((s) => !loadedSymbols.has(s.symbol)),
    [watchlist, loadedSymbols],
  );

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  // ---- Layout persistence -------------------------------------------
  const savedLayoutsRef = useRef<ResponsiveLayouts>(
    getStorageItem<ResponsiveLayouts>(LAYOUT_KEY, {}),
  );

  // Persist layouts after drag/resize (debounced via ref)
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistLayouts = useCallback((lts: ResponsiveLayouts) => {
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    persistTimerRef.current = setTimeout(() => {
      setStorageItem(LAYOUT_KEY, lts);
    }, 300);
  }, []);

  // Clear old entries when watchlist items are removed
  useEffect(() => {
    const activeSymbols = new Set(watchlist.map((s) => s.symbol));
    const saved = savedLayoutsRef.current;
    let changed = false;
    for (const bp of Object.keys(saved)) {
      const items = saved[bp] || [];
      const filtered = items.filter((item) => activeSymbols.has(item.i));
      if (filtered.length !== items.length) {
        saved[bp] = filtered;
        changed = true;
      }
    }
    if (changed) {
      savedLayoutsRef.current = { ...saved };
      persistLayouts(savedLayoutsRef.current);
    }
  }, [watchlist, persistLayouts]);

  // Build grid layouts — merge saved positions with defaults for new items
  const layouts = useMemo(() => {
    const defaultLayout = sorted.map((q, i) => ({
      i: q.symbol,
      x: (i * 3) % 12,
      y: Math.floor(i / 4) * 3,
      w: 3,
      h: 3,
      minW: 2,
      minH: 3,
      maxW: 6,
      maxH: 6,
    }));

    const saved = savedLayoutsRef.current;
    const result: Record<string, Layout> = {};
    const bps = ["lg", "md", "sm", "xs"];

    for (const bp of bps) {
      const savedBp = (saved[bp] || []) as Layout;
      const savedMap = new Map(savedBp.map((item) => [item.i, item]));
      result[bp] = defaultLayout.map((d) => {
        const existing = savedMap.get(d.i);
        if (existing) {
          return { ...d, x: existing.x, y: existing.y, w: existing.w, h: existing.h };
        }
        return d;
      });
    }

    return result;
  }, [sorted]);

  const handleLayoutChange = useCallback(
    (_layout: Layout, allLayouts: ResponsiveLayouts) => {
      // Persist layout changes
      savedLayoutsRef.current = allLayouts;
      persistLayouts(allLayouts);

      // Reorder watchlist based on lg layout
      const lg = allLayouts?.lg;
      if (!lg || !Array.isArray(lg) || lg.length === 0) return;
      const newOrder = (lg as Layout).map((l) => l.i);
      const quoteIndex = new Map(sorted.map((q, i) => [q.symbol, i]));
      const currentIndices = newOrder
        .map((sym) => quoteIndex.get(sym) ?? -1)
        .filter((i) => i >= 0);
      if (currentIndices.length !== sorted.length) return;

      for (let i = 0; i < currentIndices.length; i++) {
        const fromIdx = quotes.findIndex((q) => q.symbol === sorted[currentIndices[i]].symbol);
        const toIdx = quotes.findIndex((q) => q.symbol === newOrder[i]);
        if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
          onReorder(fromIdx, toIdx);
        }
      }
    },
    [quotes, sorted, onReorder, persistLayouts],
  );

  // Completely empty
  if (watchlist.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
          <span className="text-2xl">📊</span>
        </div>
        <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">
          尚未添加自选股票
        </h3>
        <p className="text-sm text-gray-500">
          点击上方「添加股票」开始监控你的自选股
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Sort controls */}
      {quotes.length > 0 && (
        <div className="flex items-center gap-1 mb-3 px-1 flex-wrap">
          <span className="text-[10px] text-gray-400 mr-1">排序:</span>
          {([
            { field: "name" as const, label: "名称" },
            { field: "price" as const, label: "价格" },
            { field: "changePercent" as const, label: "涨跌幅" },
          ]).map(({ field, label }) => (
            <button
              key={field}
              onClick={() => toggleSort(field)}
              className={cn(
                "inline-flex items-center gap-0.5 px-2 py-1 rounded text-[10px] font-medium transition-colors",
                sortField === field
                  ? "bg-primary/10 text-primary"
                  : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300",
              )}
            >
              {label}
              {sortField === field ? (
                sortDir === "asc" ? (
                  <ArrowUp className="w-3 h-3" />
                ) : (
                  <ArrowDown className="w-3 h-3" />
                )
              ) : (
                <ArrowUpDown className="w-3 h-3 opacity-40" />
              )}
            </button>
          ))}
          <span className="text-[10px] text-gray-400 ml-auto flex items-center gap-1">
            <GripVertical className="w-3 h-3" />
            拖拽排序 · 右下角调整大小
          </span>
        </div>
      )}

      {/* Drag-resize grid */}
      <ResponsiveGridLayout
        className="layout -mx-2"
        layouts={layouts}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480 }}
        cols={{ lg: 12, md: 8, sm: 6, xs: 4 }}
        rowHeight={80}
        compactType="vertical"
        preventCollision={false}
        onLayoutChange={handleLayoutChange}
        isDraggable
        isResizable
        resizeHandles={["se"] as ResizeHandleAxis[]}
        draggableHandle=".drag-handle"
        margin={[12, 12]}
        containerPadding={[12, 12]}
      >
        {/* Loaded stock cards */}
        {sorted.map((quote) => (
          <div key={quote.symbol} className="relative group/row">
            {/* Drag handle */}
            <div className="drag-handle absolute -left-1 top-1/2 -translate-y-1/2 -ml-0.5 opacity-0 group-hover/row:opacity-100 transition-opacity cursor-grab z-20 p-1">
              <GripVertical className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600" />
            </div>
            <StockCard
              quote={quote}
              hasAlert={alertEnabledSymbols.has(quote.symbol)}
              alertTriggered={alertTriggeredSymbols.has(quote.symbol)}
              onRemove={onRemove}
              onSetAlert={onSetAlert}
              onRename={onRename}
            />
          </div>
        ))}

        {/* Pending cards */}
        {pendingStocks.map((stock) => (
          <div
            key={`pending-${stock.symbol}`}
            className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-4 animate-pulse"
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="h-4 w-20 bg-gray-200 dark:bg-gray-700 rounded mb-1.5" />
                <div className="h-3 w-14 bg-gray-100 dark:bg-gray-800 rounded" />
              </div>
              <button
                onClick={() => onRemove(stock.symbol)}
                className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700"
                aria-label={`Remove ${stock.name}`}
              >
                <svg className="w-3.5 h-3.5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div className="flex items-center gap-2 mb-3">
              <div className="h-8 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-4 w-16 bg-gray-100 dark:bg-gray-800 rounded" />
            </div>
            <div className="flex items-center justify-center py-4 text-gray-400">
              <Clock className="w-4 h-4 animate-spin mr-2" />
              <span className="text-xs">加载中...</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="h-6 bg-gray-100 dark:bg-gray-800 rounded" />
              <div className="h-6 bg-gray-100 dark:bg-gray-800 rounded" />
            </div>
          </div>
        ))}
      </ResponsiveGridLayout>

      {/* Error toast */}
      {error && watchlist.length > 0 && (
        <div className="mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-sm">
          <span className="font-medium">⚠ {error}</span>
          <span className="ml-2 text-amber-500/80 text-xs">将自动重试...</span>
        </div>
      )}
    </div>
  );
}

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default StockGrid;
