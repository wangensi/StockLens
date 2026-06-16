"use client";

import { memo } from "react";
import type { StockQuote, Market } from "@/types/stock";
import {
  formatPrice,
  formatChange,
  formatChangePercent,
  formatVolume,
  getChangeColor,
  getChangeBg,
} from "@/lib/utils";
import { MiniChart } from "./MiniChart";
import { TrendingUp, TrendingDown, X, Bell, BellRing } from "lucide-react";

interface StockCardProps {
  quote: StockQuote;
  hasAlert?: boolean;
  alertTriggered?: boolean;
  onRemove?: (symbol: string) => void;
  onSetAlert?: (symbol: string) => void;
  compact?: boolean;
}

export const StockCard = memo(function StockCard({
  quote,
  hasAlert = false,
  alertTriggered = false,
  onRemove,
  onSetAlert,
  compact = false,
}: StockCardProps) {
  const isUp = quote.change >= 0;
  const changeColor = getChangeColor(quote.change);
  const changeBg = getChangeBg(quote.change);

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
        "relative rounded-xl border p-4 transition-all duration-300 group",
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

      {/* Remove and Alert buttons */}
      <div className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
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
            className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700"
            aria-label={`Remove ${quote.name}`}
          >
            <X className="w-3.5 h-3.5 text-gray-400" />
          </button>
        )}
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-sm truncate">{quote.name}</h3>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 flex-shrink-0">
              {getMarketLabel(quote.market)}
            </span>
            {hasAlert && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 flex-shrink-0">
                已设报警
              </span>
            )}
          </div>
          <p className="text-[10px] text-gray-400 mt-0.5">{quote.symbol}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <div className={cn("text-lg font-bold tabular-nums leading-tight", changeColor)}>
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
            <span className={cn("text-xs font-semibold tabular-nums", changeColor)}>
              ({formatChangePercent(quote.changePercent)})
            </span>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="mb-3">
        <MiniChart
          data={quote.sparkline}
          width={compact ? 200 : 260}
          height={48}
          className="w-full"
          showAlertMarker={alertTriggered}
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
