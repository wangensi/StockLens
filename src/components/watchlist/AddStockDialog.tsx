"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import type { StockInfo } from "@/types/stock";
import { STOCK_PRESETS, getMarketLabel } from "@/types/stock";
import { searchStocks } from "@/lib/api/yahoo";
import { Input } from "@/components/ui";
import { Search, X, Plus, Loader2 } from "lucide-react";

interface AddStockDialogProps {
  open: boolean;
  onClose: () => void;
  onAdd: (stock: StockInfo) => void;
  existingSymbols: Set<string>;
}

export function AddStockDialog({
  open,
  onClose,
  onAdd,
  existingSymbols,
}: AddStockDialogProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StockInfo[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedMarket, setSelectedMarket] = useState<string>("all");
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on open
  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  // Search
  useEffect(() => {
    if (!query.trim()) {
      // Show presets filtered by market
      const filtered = STOCK_PRESETS.filter(
        (s) =>
          selectedMarket === "all" || s.market === selectedMarket
      );
      setResults(filtered);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await searchStocks(query);
        setResults(data);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, selectedMarket]);

  const handleAdd = useCallback(
    (stock: StockInfo) => {
      onAdd(stock);
      setQuery("");
    },
    [onAdd]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="relative w-full max-w-md mx-4 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-lg font-semibold">添加自选股票</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索股票代码或名称..."
              className="pl-9 pr-8"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5 text-gray-400" />
              </button>
            )}
          </div>

          {/* Market filter */}
          <div className="flex gap-1.5 mt-3">
            {[
              { value: "all", label: "全部" },
              { value: "CN", label: "A股" },
              { value: "HK", label: "港股" },
              { value: "US", label: "美股" },
            ].map((m) => (
              <button
                key={m.value}
                onClick={() => setSelectedMarket(m.value)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                  selectedMarket === m.value
                    ? "bg-primary text-primary-foreground"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto border-t border-gray-100 dark:border-gray-800">
          {searching ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400">
              {query ? "未找到匹配的股票" : "暂无推荐股票"}
            </div>
          ) : (
            <div className="py-1">
              {results.map((stock) => {
                const added = existingSymbols.has(stock.symbol);
                return (
                  <div
                    key={stock.symbol}
                    className="flex items-center gap-3 px-5 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate">
                          {stock.name}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500">
                          {getMarketLabel(stock.market)}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {stock.symbol}
                      </p>
                    </div>
                    <button
                      onClick={() => !added && handleAdd(stock)}
                      disabled={added}
                      className={cn(
                        "flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                        added
                          ? "bg-gray-100 dark:bg-gray-800 text-gray-400 cursor-not-allowed"
                          : "bg-primary/10 text-primary hover:bg-primary/20"
                      )}
                    >
                      {added ? (
                        "已添加"
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          添加
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default AddStockDialog;
