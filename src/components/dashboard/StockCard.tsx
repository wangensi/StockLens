"use client";

import { memo, useState, useCallback, useMemo } from "react";
import type { StockQuote, Market, KLineBar } from "@/types/stock";
import {
  formatPrice,
  formatChange,
  formatChangePercent,
  formatVolume,
  getChangeColor,
  getChangeBg,
} from "@/lib/utils";
import { MiniKLine } from "./MiniKLine";
import { TrendingUp, TrendingDown, X, Bell, BellRing, Pencil, Check } from "lucide-react";

/** Generate fallback K-line from daily OHLC when sparkline is unavailable.
 *  Creates 3 pseudo-bars from [open, mid-open, close-mid, current] to show a rough intraday shape. */
function dailyToBars(quote: StockQuote): KLineBar[] {
  const o = quote.open || quote.prevClose;
  const h = quote.high || Math.max(o, quote.price);
  const l = quote.low || Math.min(o, quote.price);
  const c = quote.price;
  if (!o || !c || o <= 0) return [];
  const mid = (o + c) / 2;
  const midH = Math.max(o, mid);
  const midL = Math.min(o, mid);
  const lastH = Math.max(mid, c);
  const lastL = Math.min(mid, c);
  return [
    { open: o, high: Math.max(midH, h * 0.7 + o * 0.3), low: Math.min(midL, l * 0.7 + o * 0.3), close: mid },
    { open: mid, high: Math.max(lastH, h * 0.7 + c * 0.3), low: Math.min(lastL, l * 0.7 + c * 0.3), close: c },
  ];
}

interface StockCardProps {
  quote: StockQuote;
  hasAlert?: boolean;
  alertTriggered?: boolean;
  onRemove?: (symbol: string) => void;
  onSetAlert?: (symbol: string) => void;
  onRename?: (symbol: string, newName: string) => void;
  compact?: boolean;
}

export const StockCard = memo(function StockCard({
  quote,
  hasAlert = false,
  alertTriggered = false,
  onRemove,
  onSetAlert,
  onRename,
  compact = false,
}: StockCardProps) {
  const isUp = quote.change >= 0;
  const changeColor = getChangeColor(quote.change);
  const changeBg = getChangeBg(quote.change);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(quote.name);

  const handleSaveName = useCallback(() => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== quote.name && onRename) {
      onRename(quote.symbol, trimmed);
    }
    setEditing(false);
  }, [editName, quote.name, quote.symbol, onRename]);

  // Fallback K-line bars from daily OHLC when sparkline is empty
  const fallbackBars = useMemo(() => {
    if (quote.kline && quote.kline.length > 0) return undefined;
    if (quote.sparkline && quote.sparkline.length >= 5) return undefined;
    const bars = dailyToBars(quote);
    return bars.length > 0 ? bars : undefined;
  }, [quote]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") handleSaveName();
      if (e.key === "Escape") {
        setEditName(quote.name);
        setEditing(false);
      }
    },
    [handleSaveName, quote.name],
  );

  if (compact) {
    return (
      <div
        className={cn(
          "relative flex items-center gap-3 rounded-lg border px-3 py-2 transition-all duration-300",
          alertTriggered
            ? "border-red-500/70 bg-red-50/50 dark:bg-red-950/20 animate-pulse"
            : `border-gray-200 dark:border-gray-800 ${changeBg}`
        )}
      >
        {alertTriggered && (
          <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold truncate">{quote.name}</span>
            <span className="text-[10px] text-gray-400">{quote.symbol.split(".")[0]}</span>
          </div>
        </div>
        <div className={cn("text-xs font-semibold tabular-nums", changeColor)}>
          {formatPrice(quote.price, quote.market)}
        </div>
        <div className={cn("text-[10px] font-medium tabular-nums", changeColor)}>
          {formatChangePercent(quote.changePercent)}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative rounded-xl border p-3 sm:p-4 transition-all duration-300 group h-full",
        alertTriggered
          ? "border-red-500/70 bg-red-50/50 dark:bg-red-950/20 shadow-lg shadow-red-500/10 animate-card-pulse"
          : `border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 ${changeBg}`
      )}
    >
      {/* Alert indicator */}
      {alertTriggered && (
        <div className="absolute -top-1.5 -right-1.5 flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-ping absolute" />
          <div className="w-3 h-3 rounded-full bg-red-500 relative z-10" />
        </div>
      )}

      {/* Action buttons */}
      <div className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
        {onRename && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (editing) {
                handleSaveName();
              } else {
                setEditName(quote.name);
                setEditing(true);
              }
            }}
            className={cn(
              "p-1 rounded transition-colors",
              editing
                ? "text-primary bg-primary/10 hover:bg-primary/20"
                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700",
            )}
            aria-label="编辑显示名称"
            title="编辑显示名称"
          >
            {editing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
          </button>
        )}
        {onSetAlert && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSetAlert(quote.symbol);
            }}
            className={cn(
              "p-1 rounded transition-colors",
              hasAlert
                ? "text-amber-500 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
            )}
            aria-label={`${hasAlert ? "编辑报警" : "设置报警"} ${quote.name}`}
            title={hasAlert ? "编辑报警规则" : "设置报警规则"}
          >
            {hasAlert ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
          </button>
        )}
        {onRemove && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove(quote.symbol);
            }}
            className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            aria-label={`Remove ${quote.name}`}
          >
            <X className="w-3.5 h-3.5 text-gray-400" />
          </button>
        )}
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-2 sm:mb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {editing ? (
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={handleSaveName}
                className="text-sm font-semibold bg-transparent border-b border-primary outline-none w-28 sm:w-32 px-0.5 py-0"
                autoFocus
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <h3 className="font-semibold text-sm truncate cursor-pointer hover:text-primary/80 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditName(quote.name);
                  setEditing(true);
                }}
                title="点击编辑名称"
              >
                {quote.name}
              </h3>
            )}
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 flex-shrink-0">
              {getMarketLabel(quote.market)}
            </span>
            {hasAlert && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 flex-shrink-0 hidden sm:inline">
                已设报警
              </span>
            )}
          </div>
          <p className="text-[10px] text-gray-400 mt-0.5">{quote.symbol}</p>
        </div>
        <div className="text-right flex-shrink-0 ml-2">
          <div className={cn("text-base sm:text-lg font-bold tabular-nums leading-tight", changeColor)}>
            {formatPrice(quote.price, quote.market)}
          </div>
          <div className="flex items-center gap-1 justify-end mt-0.5">
            {isUp ? (
              <TrendingUp className="w-3 h-3 text-red-500" />
            ) : (
              <TrendingDown className="w-3 h-3 text-green-500" />
            )}
            <span className={cn("text-xs font-semibold tabular-nums", changeColor)}>
              {formatChange(quote.change, quote.market)}
            </span>
            <span className={cn("text-xs font-semibold tabular-nums hidden sm:inline", changeColor)}>
              ({formatChangePercent(quote.changePercent)})
            </span>
          </div>
        </div>
      </div>

      {/* K-line Chart */}
      <div className="mb-2 sm:mb-3">
        <MiniKLine
          data={quote.sparkline}
          bars={quote.kline ?? fallbackBars}
          width={260}
          height={56}
          mode="line"
          className="w-full"
        />
      </div>

      {/* Details */}
      <div className="grid grid-cols-4 gap-1 text-center">
        <div>
          <div className="text-[9px] text-gray-400">开盘</div>
          <div className="text-[10px] font-medium tabular-nums">
            {formatPrice(quote.open, quote.market)}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-gray-400">最高</div>
          <div className="text-[10px] font-medium tabular-nums text-red-500/80">
            {formatPrice(quote.high, quote.market)}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-gray-400">最低</div>
          <div className="text-[10px] font-medium tabular-nums text-green-500/80">
            {formatPrice(quote.low, quote.market)}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-gray-400">成交量</div>
          <div className="text-[10px] font-medium tabular-nums">
            {formatVolume(quote.volume)}
          </div>
        </div>
      </div>
    </div>
  );
});

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

function getMarketLabel(market: Market): string {
  switch (market) {
    case "CN": return "A股";
    case "HK": return "港股";
    case "US": return "美股";
  }
}

export default StockCard;
