"use client";

import { useState, useMemo } from "react";
import type { StockQuote } from "@/types/stock";
import { StockCard } from "./StockCard";
import { ArrowUpDown, ArrowUp, ArrowDown, GripVertical } from "lucide-react";

interface StockGridProps {
  quotes: StockQuote[];
  loading: boolean;
  error: string | null;
  alertTriggeredSymbols: Set<string>;
  alertEnabledSymbols: Set<string>;
  onRemove: (symbol: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onSetAlert: (symbol: string) => void;
}

type SortField = "name" | "price" | "changePercent";
type SortDir = "asc" | "desc";

export function StockGrid({
  quotes,
  loading,
  error,
  alertTriggeredSymbols,
  alertEnabledSymbols,
  onRemove,
  onReorder,
  onSetAlert,
}: StockGridProps) {
  const [sortField, setSortField] = useState<SortField>("changePercent");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [dragIndex, setDragIndex] = useState<number | null>(null);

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

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    const fromIdx = quotes.findIndex(
      (q) => q.symbol === sorted[dragIndex].symbol
    );
    const toIdx = quotes.findIndex((q) => q.symbol === sorted[index].symbol);
    onReorder(fromIdx, toIdx);
    setDragIndex(index);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
  };

  // Loading state
  if (loading && quotes.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 animate-pulse"
          >
            <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded mb-3" />
            <div className="h-8 w-20 bg-gray-200 dark:bg-gray-700 rounded mb-4" />
            <div className="h-12 w-full bg-gray-100 dark:bg-gray-800 rounded mb-3" />
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 4 }).map((_, j) => (
                <div key={j} className="h-8 bg-gray-100 dark:bg-gray-800 rounded" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Error state
  if (error && quotes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
          <span className="text-2xl">!</span>
        </div>
        <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">
          数据加载失败
        </h3>
        <p className="text-sm text-gray-500 mb-4">{error}</p>
      </div>
    );
  }

  // Empty state
  if (quotes.length === 0) {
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
      <div className="flex items-center gap-1 mb-3 px-1">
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
                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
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
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
        {sorted.map((quote, index) => (
          <div
            key={quote.symbol}
            draggable
            onDragStart={() => handleDragStart(index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            className="relative group/row"
          >
            <div className="absolute left-0 top-1/2 -translate-y-1/2 -ml-5 opacity-0 group-hover/row:opacity-100 transition-opacity cursor-grab hidden sm:block">
              <GripVertical className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600" />
            </div>
            <StockCard
              quote={quote}
              hasAlert={alertEnabledSymbols.has(quote.symbol)}
              alertTriggered={alertTriggeredSymbols.has(quote.symbol)}
              onRemove={onRemove}
              onSetAlert={onSetAlert}
            />
          </div>
        ))}
      </div>

      {/* Error toast for subsequent errors */}
      {error && quotes.length > 0 && (
        <div className="fixed bottom-4 right-4 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-2 rounded-lg text-sm shadow-lg animate-in slide-in-from-bottom">
          {error}
        </div>
      )}
    </div>
  );
}

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default StockGrid;
