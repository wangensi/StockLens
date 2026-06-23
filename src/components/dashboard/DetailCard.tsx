"use client";

import { memo, useState, useCallback } from "react";
import type { StockQuote } from "@/types/stock";
import {
  formatPrice,
  formatChange,
  formatChangePercent,
  formatVolume,
  getChangeColor,
} from "@/lib/utils";
import { TimeSeriesChart } from "@/components/charts/TimeSeriesChart";
import { TrendingUp, TrendingDown, X, Bell, BellRing, Pencil, Check } from "lucide-react";

// ---- DetailCard Component -----------------------------------------------

interface DetailCardProps {
  quote: StockQuote;
  hasAlert?: boolean;
  alertTriggered?: boolean;
  onRemove?: (symbol: string) => void;
  onSetAlert?: (symbol: string) => void;
  onRename?: (symbol: string, newName: string) => void;
}

export const DetailCard = memo(function DetailCard({
  quote,
  hasAlert = false,
  alertTriggered = false,
  onRemove,
  onSetAlert,
  onRename,
}: DetailCardProps) {
  const isUp = quote.change >= 0;
  const changeColor = getChangeColor(quote.change);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(quote.name);

  const handleSaveName = useCallback(() => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== quote.name && onRename) {
      onRename(quote.symbol, trimmed);
    }
    setEditing(false);
  }, [editName, quote.name, quote.symbol, onRename]);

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

  return (
    <div
      className={cn2(
        "relative rounded-xl border flex flex-col h-full transition-all duration-300 overflow-hidden",
        alertTriggered
          ? "border-red-500/70 bg-red-50/50 dark:bg-red-950/20 shadow-lg shadow-red-500/10"
          : "border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-gray-300 dark:hover:border-gray-700",
      )}
    >
      {/* Alert indicator */}
      {alertTriggered && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping absolute" />
          <div className="w-2.5 h-2.5 rounded-full bg-red-500 relative" />
        </div>
      )}

      {/* --- Header Row --- */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {editing ? (
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={handleSaveName}
              className="text-sm font-bold bg-transparent border-b border-primary outline-none w-24 sm:w-32 px-0.5"
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <h3
              className="font-bold text-sm truncate cursor-pointer hover:text-primary/80"
              onClick={() => { setEditName(quote.name); setEditing(true); }}
              title="点击编辑名称"
            >
              {quote.name}
            </h3>
          )}
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500 flex-shrink-0">
            {quote.symbol}
          </span>
          {hasAlert && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 flex-shrink-0">
              已设报警
            </span>
          )}
        </div>

        {/* Price + actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="text-right">
            <div className={cn2("text-base font-bold tabular-nums leading-tight", changeColor)}>
              {formatPrice(quote.price, quote.market)}
            </div>
            <div className={cn2("text-xs font-semibold tabular-nums flex items-center justify-end gap-1", changeColor)}>
              {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {formatChange(quote.change, quote.market)}
              <span className="hidden sm:inline">{formatChangePercent(quote.changePercent)}</span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            {onRename && (
              <button
                onClick={(e) => { e.stopPropagation(); editing ? handleSaveName() : (setEditName(quote.name), setEditing(true)); }}
                className={cn2("p-1 rounded", editing ? "text-primary bg-primary/10" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700")}
                title="编辑名称"
              >
                {editing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              </button>
            )}
            {onSetAlert && (
              <button
                onClick={(e) => { e.stopPropagation(); onSetAlert(quote.symbol); }}
                className={cn2("p-1 rounded", hasAlert ? "text-amber-500 bg-amber-50 dark:bg-amber-900/30" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700")}
                title={hasAlert ? "编辑报警" : "设置报警"}
              >
                {hasAlert ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
              </button>
            )}
            {onRemove && (
              <button
                onClick={(e) => { e.stopPropagation(); onRemove(quote.symbol); }}
                className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30"
                title="移除"
              >
                <X className="w-3.5 h-3.5 text-gray-400 hover:text-red-500" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* --- Chart Area (flex-1 to fill) --- */}
      <div className="flex-1 min-h-0">
        <TimeSeriesChart
          symbol={quote.symbol}
          name={quote.name}
          price={quote.price}
          change={quote.change}
          changePercent={quote.changePercent}
          prevClose={quote.prevClose}
          market={quote.market}
        />
      </div>

      {/* --- Bottom Stats --- */}
      <div className="grid grid-cols-5 gap-1 px-3 py-2 border-t border-gray-100 dark:border-gray-800 flex-shrink-0">
        <Stat label="开盘" value={formatPrice(quote.open, quote.market)} />
        <Stat label="最高" value={formatPrice(quote.high, quote.market)} highlight="up" />
        <Stat label="最低" value={formatPrice(quote.low, quote.market)} highlight="down" />
        <Stat label="昨收" value={formatPrice(quote.prevClose, quote.market)} />
        <Stat label="成交量" value={formatVolume(quote.volume)} />
      </div>
    </div>
  );
});

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: "up" | "down" }) {
  return (
    <div className="text-center">
      <div className="text-[9px] text-gray-400 leading-tight">{label}</div>
      <div
        className={cn2(
          "text-[10px] font-semibold tabular-nums leading-tight",
          highlight === "up" && "text-red-500/80",
          highlight === "down" && "text-green-500/80",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function cn2(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default DetailCard;
