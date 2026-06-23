"use client";

import type { StockQuote } from "@/types/stock";
import { DetailCard } from "./DetailCard";
import { Pin, ArrowRight } from "lucide-react";

interface DetailAreaProps {
  pinnedQuotes: StockQuote[];
  alertTriggeredSymbols: Set<string>;
  alertEnabledSymbols: Set<string>;
  onRemove: (symbol: string) => void;
  onRename: (symbol: string, newName: string) => void;
  onSetAlert: (symbol: string) => void;
  onUnpin: (symbol: string) => void;
}

/**
 * CSS Grid layout that auto-adapts based on pinned count:
 *   1 → full card
 *   2 → 1 row × 2 cols  (50% each)
 *   3 → 2 rows: [a b] / [c ..]  (c spans 2 cols)
 *   4 → 2×2 grid
 *
 * Each card fills 100% width and height of its cell.
 * No react-grid-layout — pure CSS, responsive, always fills container.
 */
export function DetailArea({
  pinnedQuotes,
  alertTriggeredSymbols,
  alertEnabledSymbols,
  onRemove,
  onRename,
  onSetAlert,
  onUnpin,
}: DetailAreaProps) {
  // Empty state
  if (pinnedQuotes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
          <Pin className="w-8 h-8 text-gray-300 dark:text-gray-600" />
        </div>
        <h3 className="text-base font-semibold text-gray-500 dark:text-gray-400 mb-2">
          尚未固定股票
        </h3>
        <p className="text-sm text-gray-400 dark:text-gray-500 max-w-md">
          点击左侧股票列表中的
          <Pin className="w-3.5 h-3.5 inline mx-1 text-primary" />
          图标，将需要查看 K 线的股票固定到此区域
        </p>
        <div className="flex items-center gap-1 mt-3 text-xs text-gray-400">
          <ArrowRight className="w-3 h-3" />
          最多可固定 4 支股票
        </div>
      </div>
    );
  }

  // Build grid class based on count
  const gridClass = getGridClass(pinnedQuotes.length);

  return (
    <div className="h-full overflow-hidden p-1.5">
      <div className="flex items-center gap-1 mb-1.5 px-1">
        <span className="text-[10px] text-gray-400">
          {pinnedQuotes.length}/4 支 · 自适应填满
        </span>
      </div>

      <div className={gridClass}>
        {pinnedQuotes.map((quote, idx) => (
          <div
            key={quote.symbol}
            className={getSpanClass(pinnedQuotes.length, idx)}
          >
            <DetailCard
              quote={quote}
              hasAlert={alertEnabledSymbols.has(quote.symbol)}
              alertTriggered={alertTriggeredSymbols.has(quote.symbol)}
              onRemove={onRemove}
              onSetAlert={onSetAlert}
              onRename={onRename}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function getGridClass(count: number): string {
  // Always 2 cols, auto rows, gap 2, fill height
  // For count=1, 1 col
  switch (count) {
    case 1:
      return "grid grid-cols-1 gap-2 h-[calc(100%-24px)]";
    case 2:
      return "grid grid-cols-2 gap-2 h-[calc(100%-24px)]";
    case 3:
      return "grid grid-cols-2 auto-rows-fr gap-2 h-[calc(100%-24px)]";
    case 4:
      return "grid grid-cols-2 grid-rows-2 gap-2 h-[calc(100%-24px)]";
    default:
      return "grid grid-cols-2 auto-rows-fr gap-2 h-[calc(100%-24px)]";
  }
}

function getSpanClass(count: number, idx: number): string {
  // 3 items: last item spans full width
  if (count === 3 && idx === 2) {
    return "col-span-2 min-h-0";
  }
  return "min-h-0";
}

export default DetailArea;
