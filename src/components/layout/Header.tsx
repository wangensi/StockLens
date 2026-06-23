"use client";

import { Button } from "@/components/ui";
import {
  Plus,
  Maximize,
  Minimize,
  Sun,
  Moon,
  Bell,
  BellOff,
  Monitor,
  List,
} from "lucide-react";

interface HeaderProps {
  onAddStock: () => void;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
  onToggleTheme: () => void;
  isDark: boolean;
  alertCount: number;
  hasTriggeredAlerts: boolean;
  onShowAlertList: () => void;
  onToggleMiniWindow: () => void;
  miniWindowActive: boolean;
  onToggleWatchlistPanel: () => void;
  watchlistPanelOpen: boolean;
  watchlistCount: number;
}

export function Header({
  onAddStock,
  onToggleFullscreen,
  isFullscreen,
  onToggleTheme,
  isDark,
  alertCount,
  hasTriggeredAlerts,
  onShowAlertList,
  onToggleMiniWindow,
  miniWindowActive,
  onToggleWatchlistPanel,
  watchlistPanelOpen,
  watchlistCount,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl border-b border-gray-200/60 dark:border-gray-800/60">
      <div className="max-w-[1920px] mx-auto px-4 h-14 flex items-center justify-between gap-4">
        {/* Left */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <span className="text-white text-xs font-bold">S</span>
            </div>
            <h1 className="text-base font-bold hidden sm:block">
              行情监控
            </h1>
          </div>
          <Button size="sm" onClick={onAddStock} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">添加股票</span>
          </Button>
        </div>

        {/* Right */}
        <div className="flex items-center gap-1">
          {/* Watchlist panel toggle */}
          <button
            onClick={onToggleWatchlistPanel}
            className={cn(
              "relative p-2 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-800",
              watchlistPanelOpen && "text-primary bg-primary/10"
            )}
            title={`自选股列表 (${watchlistCount})`}
          >
            <List className="w-4 h-4" />
            {watchlistCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-blue-500 text-white text-[9px] font-bold px-1">
                {watchlistCount}
              </span>
            )}
          </button>

          {/* Alert button */}
          <button
            onClick={onShowAlertList}
            className={cn(
              "relative p-2 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-800",
              hasTriggeredAlerts && "text-red-500"
            )}
            title={`报警规则 (${alertCount})`}
          >
            {hasTriggeredAlerts ? (
              <BellOff className="w-4 h-4 animate-pulse" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
            {alertCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-red-500 text-white text-[9px] font-bold px-1">
                {alertCount}
              </span>
            )}
          </button>

          {/* Mini window */}
          <button
            onClick={onToggleMiniWindow}
            className={cn(
              "p-2 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-800",
              miniWindowActive && "text-primary bg-primary/10"
            )}
            title="浮动迷你窗口"
          >
            <Monitor className="w-4 h-4" />
          </button>

          {/* Theme */}
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
            title={isDark ? "切换到亮色模式" : "切换到暗色模式"}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Fullscreen */}
          <button
            onClick={onToggleFullscreen}
            className="p-2 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
            title={isFullscreen ? "退出全屏" : "全屏显示"}
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4" />
            ) : (
              <Maximize className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default Header;
