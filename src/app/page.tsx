"use client";

import { useState, useCallback, useMemo, useEffect, Suspense } from "react";
import { Header } from "@/components/layout/Header";
import { IndexBar } from "@/components/dashboard/IndexBar";
import { StockGrid } from "@/components/dashboard/StockGrid";
import { AddStockDialog } from "@/components/watchlist/AddStockDialog";
import { AlertRuleDialog } from "@/components/alerts/AlertRuleDialog";
import { AlertList } from "@/components/alerts/AlertList";
import { MiniWindow } from "@/components/layout/MiniWindow";
import { useWatchlist } from "@/lib/hooks/useWatchlist";
import { useAlerts } from "@/lib/hooks/useAlerts";
import type { StockInfo } from "@/types/stock";

export default function DashboardPage() {
  // Theme
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return true;
    const stored = localStorage.getItem("stock-monitor-theme");
    if (stored) return stored === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("stock-monitor-theme", isDark ? "dark" : "light");
  }, [isDark]);

  // Fullscreen
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Watchlist
  const {
    watchlist,
    quotes,
    loading,
    error,
    addStock,
    removeStock,
    reorderStocks,
  } = useWatchlist();

  // Alerts
  const { rules, activeAlert, addRule, removeRule, toggleRule, resetRule, dismissAlert, getAlertLabel } =
    useAlerts(quotes);

  // UI state
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [alertDialogStock, setAlertDialogStock] = useState<{
    stock: StockInfo;
    price: number;
  } | null>(null);
  const [alertListOpen, setAlertListOpen] = useState(false);
  const [miniWindowActive, setMiniWindowActive] = useState(false);

  const existingSymbols = useMemo(
    () => new Set(watchlist.map((s) => s.symbol)),
    [watchlist]
  );

  const alertEnabledSymbols = useMemo(
    () => new Set(rules.filter((r) => r.enabled).map((r) => r.symbol)),
    [rules]
  );

  const alertTriggeredSymbols = useMemo(
    () => new Set(rules.filter((r) => r.triggered).map((r) => r.symbol)),
    [rules]
  );

  const hasTriggeredAlerts = rules.some((r) => r.triggered);

  const openAlertDialog = useCallback((symbol: string) => {
    const stock = watchlist.find((s) => s.symbol === symbol);
    const quote = quotes.find((q) => q.symbol === symbol);
    if (stock) {
      setAlertDialogStock({
        stock: { symbol: stock.symbol, name: stock.name, market: stock.market },
        price: quote?.price ?? 0,
      });
    }
  }, [watchlist, quotes]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 transition-colors">
      <Header
        onAddStock={() => setAddDialogOpen(true)}
        onToggleFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
        onToggleTheme={() => setIsDark(!isDark)}
        isDark={isDark}
        alertCount={rules.length}
        hasTriggeredAlerts={hasTriggeredAlerts}
        onShowAlertList={() => setAlertListOpen(true)}
        onToggleMiniWindow={() => setMiniWindowActive(!miniWindowActive)}
        miniWindowActive={miniWindowActive}
      />

      {/* Index bar */}
      <div className="border-b border-gray-200/60 dark:border-gray-800/60 bg-white/50 dark:bg-gray-950/50">
        <div className="max-w-[1920px] mx-auto px-4">
          <Suspense
            fallback={
              <div className="flex gap-2 py-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-8 w-36 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse"
                  />
                ))}
              </div>
            }
          >
            <IndexBar />
          </Suspense>
        </div>
      </div>

      {/* Main content */}
      <main className="max-w-[1920px] mx-auto px-4 py-6">
        <StockGrid
          quotes={quotes}
          loading={loading}
          error={error}
          alertTriggeredSymbols={alertTriggeredSymbols}
          alertEnabledSymbols={alertEnabledSymbols}
          onRemove={removeStock}
          onReorder={reorderStocks}
          onSetAlert={openAlertDialog}
        />
      </main>

      {/* Alert notification toast */}
      {activeAlert && (
        <div
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-red-50 dark:bg-red-950 border-2 border-red-500 rounded-xl px-5 py-3 shadow-2xl animate-in slide-in-from-top-2 cursor-pointer"
          onClick={dismissAlert}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center animate-pulse">
              <span className="text-white text-sm font-bold">!</span>
            </div>
            <div>
              <div className="text-sm font-bold text-red-700 dark:text-red-400">
                {activeAlert.name} 触发报警
              </div>
              <div className="text-xs text-red-500/80 mt-0.5">
                {getAlertLabel(activeAlert.type, activeAlert.threshold)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <AddStockDialog
        open={addDialogOpen}
        onClose={() => setAddDialogOpen(false)}
        onAdd={addStock}
        existingSymbols={existingSymbols}
      />

      {alertDialogStock && (
        <AlertRuleDialog
          open={!!alertDialogStock}
          onClose={() => setAlertDialogStock(null)}
          stock={alertDialogStock.stock}
          currentPrice={alertDialogStock.price}
          onAdd={addRule}
        />
      )}

      <AlertList
        open={alertListOpen}
        onClose={() => setAlertListOpen(false)}
        rules={rules}
        onRemove={removeRule}
        onToggle={toggleRule}
        onReset={resetRule}
        getAlertLabel={getAlertLabel}
      />

      {/* Mini window */}
      <MiniWindow
        active={miniWindowActive}
        quotes={quotes}
        onClose={() => setMiniWindowActive(false)}
      />
    </div>
  );
}
