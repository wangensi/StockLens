"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import type { StockInfo } from "@/types/stock";
import { STOCK_PRESETS, getMarketLabel } from "@/types/stock";
import { searchStocks as searchUnified } from "@/lib/api";
import { Button, Input } from "@/components/ui";
import { Search, X, Plus, Loader2, Globe, Keyboard } from "lucide-react";

interface AddStockDialogProps {
  open: boolean;
  onClose: () => void;
  onAdd: (stock: StockInfo) => void;
  existingSymbols: Set<string>;
}

type SearchTab = "preset" | "manual";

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
  const [tab, setTab] = useState<SearchTab>("preset");
  const inputRef = useRef<HTMLInputElement>(null);

  // Manual input fields
  const [manualSymbol, setManualSymbol] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualMarket, setManualMarket] = useState<"CN" | "HK" | "US">("CN");

  // Reset on open
  useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
      setTab("preset");
      setManualSymbol("");
      setManualName("");
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  // Filtered presets for the market filter
  const filteredPresets = useMemo(() => {
    return STOCK_PRESETS.filter(
      (s) => selectedMarket === "all" || s.market === selectedMarket
    );
  }, [selectedMarket]);

  // Search (local + online, with debounce)
  useEffect(() => {
    if (tab !== "preset") return;

    if (!query.trim()) {
      setResults(filteredPresets);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const unifiedResults = await searchUnified(query, filteredPresets);
        setResults(unifiedResults);
      } catch {
        // Fall back to filtered presets on error
        setResults(filteredPresets);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, selectedMarket, filteredPresets, tab]);

  const handleAdd = useCallback(
    (stock: StockInfo) => {
      onAdd(stock);
      setQuery("");
    },
    [onAdd]
  );

  const handleManualAdd = useCallback(() => {
    const raw = manualSymbol.trim().toUpperCase();
    if (!raw) return;

    let market: "CN" | "HK" | "US" = manualMarket;
    let symbol = raw;

    // 带交易所后缀 → 直接使用
    if (raw.endsWith(".SS") || raw.endsWith(".SZ")) {
      market = "CN";
    } else if (raw.endsWith(".HK")) {
      market = "HK";
    } else if (!raw.includes(".")) {
      // 不带后缀 → 智能推断格式（与 inferCode 逻辑一致）
      if (/^\d{6}$/.test(raw)) {
        // 6 位数字 → A股，自动补后缀（60/68 开头=上交所 .SS，其他=深交所 .SZ）
        const suffix = /^6[08]/.test(raw) ? ".SS" : ".SZ";
        symbol = `${raw}${suffix}`;
        market = "CN";
      } else if (/^\d{4,5}$/.test(raw)) {
        // 4-5 位数字 → 港股，补齐 4 位加 .HK 后缀
        symbol = `${raw.padStart(4, "0")}.HK`;
        market = "HK";
      } else if (/^[A-Z]{1,5}$/.test(raw)) {
        // 纯字母 → 美股
        market = "US";
      }
      // 其他格式保持原样（让数据源自己决定是否能识别）
    }

    onAdd({
      symbol,
      name: manualName.trim() || symbol,
      market,
    });

    setManualSymbol("");
    setManualName("");
  }, [manualSymbol, manualName, manualMarket, onAdd]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]">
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

        {/* Tabs */}
        <div className="flex border-b border-gray-100 dark:border-gray-800">
          <button
            onClick={() => setTab("preset")}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px",
              tab === "preset"
                ? "border-primary text-primary"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            )}
          >
            <Search className="w-3.5 h-3.5" />
            搜索股票
          </button>
          <button
            onClick={() => setTab("manual")}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px",
              tab === "manual"
                ? "border-primary text-primary"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            )}
          >
            <Keyboard className="w-3.5 h-3.5" />
            手动输入
          </button>
        </div>

        {/* Tab: Search */}
        {tab === "preset" && (
          <>
            {/* Search bar */}
            <div className="p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索名称、代码或拼音首字母..."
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

              {/* Search hint */}
              {!query && (
                <p className="text-[11px] text-gray-400 mt-2">
                  支持股票名称、代码、拼音首字母搜索（如"茅台"、"600519"、"GZMT"）
                </p>
              )}
            </div>

            {/* Results */}
            <div className="max-h-72 overflow-y-auto border-t border-gray-100 dark:border-gray-800">
              {searching ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                  <span className="ml-2 text-sm text-gray-400">在线搜索中...</span>
                </div>
              ) : results.length === 0 ? (
                <div className="py-12 text-center text-sm text-gray-400">
                  {query ? (
                    <div>
                      <p>未找到匹配的股票</p>
                      <p className="text-xs mt-1 text-gray-300 dark:text-gray-600">
                        试试切换到「手动输入」直接输入代码
                      </p>
                    </div>
                  ) : (
                    "该市场暂无推荐股票"
                  )}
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
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500 shrink-0">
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
                            "flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0",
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
          </>
        )}

        {/* Tab: Manual input */}
        {tab === "manual" && (
          <div className="p-4 space-y-4">
            <p className="text-xs text-gray-400">
              直接输入股票代码添加，适用于预设列表中没有的股票
            </p>

            {/* Symbol */}
            <div>
              <label className="block text-sm font-medium mb-1.5">
                股票代码 <span className="text-red-400">*</span>
              </label>
              <Input
                value={manualSymbol}
                onChange={(e) => setManualSymbol(e.target.value)}
                placeholder="如 600519.SS / 0700.HK / AAPL"
              />
              <p className="text-[10px] text-gray-400 mt-1">
                A股加后缀 .SS(沪) .SZ(深) | 港股加 .HK | 美股直接写代码
              </p>
            </div>

            {/* Name */}
            <div>
              <label className="block text-sm font-medium mb-1.5">
                显示名称 <span className="text-gray-400">(可选)</span>
              </label>
              <Input
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="如 贵州茅台"
              />
            </div>

            {/* Market selector */}
            <div>
              <label className="block text-sm font-medium mb-1.5">市场</label>
              <div className="flex gap-2">
                {[
                  { value: "CN" as const, label: "A股" },
                  { value: "HK" as const, label: "港股" },
                  { value: "US" as const, label: "美股" },
                ].map((m) => (
                  <button
                    key={m.value}
                    onClick={() => setManualMarket(m.value)}
                    className={cn(
                      "flex-1 py-2 rounded-lg text-sm font-medium transition-colors border",
                      manualMarket === m.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleManualAdd}
              disabled={!manualSymbol.trim()}
              className="w-full"
            >
              <Plus className="w-4 h-4" />
              添加自选
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default AddStockDialog;
