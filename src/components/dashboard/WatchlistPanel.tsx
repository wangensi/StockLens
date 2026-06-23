"use client";

import { memo, useMemo } from "react";
import type { StockInfo, StockQuote } from "@/types/stock";
import {
  formatPrice,
  formatChangePercent,
  getChangeColor,
  getChangeBg,
} from "@/lib/utils";
import { MiniChart } from "./MiniChart";
import { Pin, PinOff, X, TrendingUp, TrendingDown, Clock } from "lucide-react";

interface WatchlistPanelProps {
  watchlist: StockInfo[];
  quotes: StockQuote[];
  pinnedSymbols: string[];
  onTogglePin: (symbol: string) => void;
  onRemove: (symbol: string) => void;
}

export const WatchlistPanel = memo(function WatchlistPanel({
  watchlist,
  quotes,
  pinnedSymbols,
  onTogglePin,
  onRemove,
}: WatchlistPanelProps) {
  const quotesMap = useMemo(
    () => new Map(quotes.map((q) => [q.symbol, q])),
    [quotes],
  );

  if (watchlist.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4 text-center">
        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-2">
          <span className="text-lg">📊</span>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          点击「添加股票」开始
        </p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-1.5 space-y-1">
      {watchlist.map((stock) => {
        const quote = quotesMap.get(stock.symbol);
        const isPinned = pinnedSymbols.includes(stock.symbol);
        const hasData = !!quote;
        const isUp = quote ? quote.change >= 0 : false;
        const changeColor = quote ? getChangeColor(quote.change) : "";

        return (
          <div
            key={stock.symbol}
            className={`
              relative rounded-lg border p-2 group transition-all duration-200
              cursor-pointer
              ${isPinned
                ? "border-primary/40 bg-primary/5 dark:bg-primary/10"
                : `border-transparent hover:border-gray-200 dark:hover:border-gray-700 ${quote ? getChangeBg(quote.change) : ""}`
              }
            `}
            onClick={() => onTogglePin(stock.symbol)}
            title={isPinned ? "点击取消固定" : "点击固定到详情区"}
          >
            {/* Top row: name + actions */}
            <div className="flex items-center justify-between mb-0.5">
              <div className="flex items-center gap-1 min-w-0">
                {isPinned && (
                  <Pin className="w-3 h-3 text-primary flex-shrink-0" />
                )}
                <span className="text-xs font-semibold truncate">
                  {stock.name}
                </span>
                <span className="text-[10px] text-gray-400 flex-shrink-0">
                  {stock.symbol.split(".")[0]}
                </span>
              </div>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin(stock.symbol);
                  }}
                  className="p-0.5 rounded hover:bg-gray-200 dark:hover:bg-gray-700"
                  title={isPinned ? "取消固定" : "固定"}
                >
                  {isPinned ? (
                    <PinOff className="w-3 h-3 text-primary" />
                  ) : (
                    <Pin className="w-3 h-3 text-gray-400" />
                  )}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(stock.symbol);
                  }}
                  className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900/30"
                  title="移除"
                >
                  <X className="w-3 h-3 text-gray-400 hover:text-red-500" />
                </button>
              </div>
            </div>

            {/* Price row */}
            {hasData ? (
              <div className="flex items-center gap-2">
                <span className={`text-sm font-bold tabular-nums ${changeColor}`}>
                  {formatPrice(quote.price, quote.market)}
                </span>
                <span className={`text-[10px] font-medium tabular-nums flex items-center gap-0.5 ${changeColor}`}>
                  {isUp ? (
                    <TrendingUp className="w-2.5 h-2.5" />
                  ) : (
                    <TrendingDown className="w-2.5 h-2.5" />
                  )}
                  {formatChangePercent(quote.changePercent)}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-gray-400">
                <Clock className="w-3 h-3 animate-spin" />
                <span className="text-[10px]">加载中...</span>
              </div>
            )}

            {/* Mini sparkline */}
            {hasData && quote.sparkline.length > 2 && (
              <div className="mt-1">
                <MiniChart
                  data={quote.sparkline}
                  width={120}
                  height={22}
                  className="w-full"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});

export default WatchlistPanel;
