"use client";

import { useState, useCallback, useMemo, useEffect, Suspense } from "react";
import { Header } from "@/components/layout/Header";
import { IndexBar } from "@/components/dashboard/IndexBar";
import { SnapLayout } from "@/components/dashboard/SnapLayout";
import { WatchlistPanel as WatchlistSidebar } from "@/components/dashboard/WatchlistPanel";
import { DetailArea } from "@/components/dashboard/DetailArea";
import { AddStockDialog } from "@/components/watchlist/AddStockDialog";
import { WatchlistPanel } from "@/components/watchlist/WatchlistPanel";
import { AlertRuleDialog } from "@/components/alerts/AlertRuleDialog";
import { AlertList } from "@/components/alerts/AlertList";
import { MiniWindow } from "@/components/layout/MiniWindow";
import { useWatchlist } from "@/lib/hooks/useWatchlist";
import { useAlerts, type OnAlertTriggered } from "@/lib/hooks/useAlerts";
import type { StockInfo } from "@/types/stock";
import { getSourceErrors } from "@/lib/api";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { useBrowserNotifications } from "@/lib/hooks/useBrowserNotifications";

const SOURCE_LABELS: Record<string, string> = {
  tencent: "\u817e\u8baf",
  sina: "\u65b0\u6d6a",
  eastmoney: "\u4e1c\u65b9\u8d22\u5bcc",
  yahoo: "Yahoo",
};

export default function DashboardPage() {
  // Theme
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return true;
    const stored = localStorage.getItem("stocklens-theme");
    if (stored) return stored === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem("stocklens-theme", isDark ? "dark" : "light");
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
    detecting,
    error,
    activeSources,
    diagMessage,
    pinnedSymbols,
    addStock,
    removeStock,
    reorderStocks,
    renameStock,
    togglePin,
    reorderPinned,
    clearPins,
    refetch,
    runDiagnostic,
  } = useWatchlist();

  // Alerts
  const { rules, activeAlert, addRule, removeRule, toggleRule, resetRule, dismissAlert, getAlertLabel } =
    useAlerts(quotes);

  // Browser notifications for stock alerts
  const { isSupported: notificationsSupported, permission: notificationsPermission, requestNotificationPermission } = useBrowserNotifications();

  // Send desktop notification when alert fires (works even if tab not focused)
  useEffect(() => {
    if (!activeAlert || !notificationsSupported) return;
    
    // Build notification message from rule details  
    const stockInfo = watchlist.find((s) => s.symbol === activeAlert.symbol);
    const quote = quotes.find((q) => q.symbol === activeAlert.symbol);
    const priceStr = quote ? `${quote.price.toFixed(2)}` : "unknown";
    
    let msg = "";
    switch (activeAlert.type) {
      case "price_above":
        msg = `Current ${priceStr} > Threshold ${activeAlert.threshold}`; break;
      case "price_below":
        msg = `Current ${priceStr} < Threshold ${activeAlert.threshold}`; break;
      case "change_up":
        msg = `Gained ${activeAlert.threshold}% - Current ${priceStr}`; break;
      case "change_down":  
        msg = `Lost ${activeAlert.threshold}% - Current ${priceStr}`; break;
    }

    if (notificationsPermission === "default") {
      requestNotificationPermission().then((granted) => {
        if (granted && notificationsSupported) {
          new Notification(`${stockInfo?.name || activeAlert.name} Alert`, {
            body: msg,
            icon: "/favicon.svg",
            tag: activeAlert.id,
          });
        }
      });
    } else if (notificationsPermission === "granted") {
      new Notification(`${stockInfo?.name || activeAlert.name} Alert`, {
        body: msg,
        icon: "/favicon.svg",  
        tag: activeAlert.id,
      });
    }
  }, [activeAlert, notificationsSupported, notificationsPermission, requestNotificationPermission]);

  // UI state
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [watchlistPanelOpen, setWatchlistPanelOpen] = useState(false);
  const [alertDialogStock, setAlertDialogStock] = useState<{
    stock: StockInfo;
    price: number;
  } | null>(null);
  const [alertListOpen, setAlertListOpen] = useState(false);
  const [miniWindowActive, setMiniWindowActive] = useState(false);

  const existingSymbols = useMemo(
    () => new Set(watchlist.map((s) => s.symbol)),
    [watchlist],
  );

  const alertEnabledSymbols = useMemo(
    () => new Set(rules.filter((r) => r.enabled).map((r) => r.symbol)),
    [rules],
  );

  const alertTriggeredSymbols = useMemo(
    () => new Set(rules.filter((r) => r.triggered).map((r) => r.symbol)),
    [rules],
  );

  const hasTriggeredAlerts = rules.some((r) => r.triggered);

  // Pinned quotes for detail area
  const pinnedQuotes = useMemo(
    () => pinnedSymbols
      .map((sym) => quotes.find((q) => q.symbol === sym))
      .filter((q): q is NonNullable<typeof q> => !!q),
    [pinnedSymbols, quotes],
  );

  const openAlertDialog = useCallback(
    (symbol: string) => {
      const stock = watchlist.find((s) => s.symbol === symbol);
      const quote = quotes.find((q) => q.symbol === symbol);
      if (stock) {
        setAlertDialogStock({
          stock: { symbol: stock.symbol, name: stock.name, market: stock.market },
          price: quote?.price ?? 0,
        });
      }
    },
    [watchlist, quotes],
  );

  // ---- Data source status bar -----------------------------------------------

  const showStatusBar = detecting || !!error;

  const renderStatusBar = () => {
    if (!showStatusBar) return null;

    const sourceErrors = getSourceErrors();
    const allSources = ["tencent", "sina", "eastmoney", "yahoo"] as const;

    return (
      <div
        className={`mb-4 rounded-lg border text-sm ${
          detecting
            ? "bg-blue-50 dark:bg-blue-950/30 border-blue-200/60 dark:border-blue-800/40 text-blue-700 dark:text-blue-400"
            : "bg-amber-50 dark:bg-amber-950/30 border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-400"
        }`}
      >
        <div className="flex items-start gap-3 px-4 py-3">
          {detecting ? (
            <div className="w-4 h-4 mt-0.5 flex-shrink-0 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-4 h-4 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          )}

          <div className="flex-1 min-w-0">
            <div className="font-medium">
              {detecting ? "Detecting data sources..." : "Data source connection failed"}
            </div>

            {!detecting && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
                {allSources.map((src) => {
                  const ok = activeSources.includes(src);
                  const errMsg = sourceErrors.get(src);
                  return (
                    <div key={src} className="flex items-center gap-1.5 text-xs">
                      <span className={`w-1.5 h-1.5 rounded-full ${ok ? "bg-green-500" : "bg-red-500"}`} />
                      <span className="font-medium">{SOURCE_LABELS[src]}</span>
                      {!ok && errMsg && (
                        <span className="opacity-60 max-w-[120px] truncate" title={errMsg}>
                          {errMsg.length > 30 ? `${errMsg.slice(0, 30)}...` : errMsg}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {error && !detecting && (
              <div className="mt-1 text-xs opacity-80">{error}</div>
            )}

            {diagMessage && !detecting && (
              <div className="mt-1 text-xs opacity-60">Details: {diagMessage}</div>
            )}
          </div>

          {!detecting && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <button onClick={refetch} className="px-2.5 py-1 rounded text-xs font-medium bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">Retry</button>
              <button onClick={runDiagnostic} className="px-2.5 py-1 rounded text-xs font-medium bg-amber-500 hover:bg-amber-600 text-white transition-colors">Re-detect</button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-gray-50 dark:bg-gray-950 transition-colors">
      <Header
        onAddStock={() => setAddDialogOpen(true)}
        onToggleFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
        onToggleTheme={() => setIsDark(!isDark)}
        alertCount={rules.length}
        hasTriggeredAlerts={hasTriggeredAlerts}
        onShowAlertList={() => setAlertListOpen(true)}
        onToggleMiniWindow={() => setMiniWindowActive(!miniWindowActive)}
        miniWindowActive={miniWindowActive}
        onToggleWatchlistPanel={() => setWatchlistPanelOpen(!watchlistPanelOpen)}
        watchlistPanelOpen={watchlistPanelOpen}
        watchlistCount={watchlist.length}
      />

      <div className="border-b border-gray-200/60 dark:border-gray-800/60 bg-white/50 dark:bg-gray-950/50">
        <div className="max-w-[1920px] mx-auto px-4">
          <ErrorBoundary name="IndexBar">
            <Suspense fallback={<div className="flex gap-2 py-2">{Array.from({ length: 6 }).map((_, i) => (<div key={i} className="h-8 w-36 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />))}</div>}>
              <IndexBar />
            </Suspense>
          </ErrorBoundary>
        </div>
      </div>

      <main className="max-w-[1920px] mx-auto px-4 py-4 flex flex-col flex-1 min-h-0" style={{ height: "calc(100vh - 120px)" }}>
        {renderStatusBar()}

        {!detecting && !error && activeSources.length > 0 && (
          <div className="flex items-center justify-end gap-2 mb-3">
            <div className="flex items-center gap-1.5 text-[10px] text-gray-400 dark:text-gray-500">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              <span>Live refresh</span>
              <span className="opacity-60">.</span>
              <span>Every 3s updates</span>
              <span className="opacity-60">.</span>
              <span>Charts 30~120s</span>
              <span className="opacity-60">.</span>
              <span>{activeSources.map((s) => SOURCE_LABELS[s] ?? s).join("+")}</span>
            </div>
          </div>
        )}

        <ErrorBoundary name="MainPanel">
          <SnapLayout
            sidebar={<WatchlistSidebar watchlist={watchlist} quotes={quotes} pinnedSymbols={pinnedSymbols} onTogglePin={togglePin} onRemove={removeStock} />}
            detail={<DetailArea pinnedQuotes={pinnedQuotes} alertTriggeredSymbols={alertTriggeredSymbols} alertEnabledSymbols={alertEnabledSymbols} onRemove={removeStock} onRename={renameStock} onSetAlert={openAlertDialog} onUnpin={togglePin} />}
          />
        </ErrorBoundary>
      </main>

      {activeAlert && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-red-50 dark:bg-red-950 border-2 border-red-500 rounded-xl px-5 py-3 shadow-2xl animate-in slide-in-from-top-2 cursor-pointer" onClick={dismissAlert}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center animate-pulse"><span className="text-white text-sm font-bold">!</span></div>
            <div>
              <div className="text-sm font-bold text-red-700 dark:text-red-400">{activeAlert.name} Alert Triggered</div>
              <div className="text-xs text-red-500/80 mt-0.5">{getAlertLabel(activeAlert.type, activeAlert.threshold)}</div>
            </div>
          </div>
        </div>
      )}

      <AddStockDialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} onAdd={addStock} existingSymbols={existingSymbols} />
      <WatchlistPanel open={watchlistPanelOpen} onClose={() => setWatchlistPanelOpen(false)} watchlist={watchlist} onRemove={removeStock} onReorder={reorderStocks} />

      {alertDialogStock && (
        <AlertRuleDialog open={!!alertDialogStock} onClose={() => setAlertDialogStock(null)} stock={alertDialogStock.stock} currentPrice={alertDialogStock.price} onAdd={addRule} />
      )}

      <AlertList open={alertListOpen} onClose={() => setAlertListOpen(false)} rules={rules} onRemove={removeRule} onToggle={toggleRule} onReset={resetRule} getAlertLabel={getAlertLabel} />

      <MiniWindow active={miniWindowActive} quotes={quotes} onClose={() => setMiniWindowActive(false)} />
    </div>
  );
}





