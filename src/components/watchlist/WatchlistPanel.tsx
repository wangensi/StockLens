"use client";

import type { StockInfo } from "@/types/stock";
import { getMarketLabel } from "@/types/stock";
import { X, Trash2, GripVertical } from "lucide-react";

interface WatchlistPanelProps {
  open: boolean;
  onClose: () => void;
  watchlist: StockInfo[];
  onRemove: (symbol: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function WatchlistPanel({
  open,
  onClose,
  watchlist,
  onRemove,
  onReorder,
}: WatchlistPanelProps) {
  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm md:hidden"
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className="fixed inset-y-0 right-0 z-50 w-80 max-w-[90vw] bg-white dark:bg-gray-900 shadow-2xl border-l border-gray-200 dark:border-gray-800 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-base font-semibold">
            自选股列表
            <span className="ml-2 text-xs text-gray-400 font-normal">
              {watchlist.length} 只
            </span>
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {watchlist.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-4">
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-3">
                <span className="text-xl">📋</span>
              </div>
              <p className="text-sm text-gray-500">自选股列表为空</p>
              <p className="text-xs text-gray-400 mt-1">
                点击顶部「添加股票」开始添加
              </p>
            </div>
          ) : (
            <div className="py-2">
              {watchlist.map((stock, index) => (
                <div
                  key={stock.symbol}
                  className="group flex items-center gap-3 px-5 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", String(index));
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromIdx = parseInt(
                      e.dataTransfer.getData("text/plain")
                    );
                    if (!isNaN(fromIdx) && fromIdx !== index) {
                      onReorder(fromIdx, index);
                    }
                  }}
                >
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity cursor-grab shrink-0">
                    <GripVertical className="w-3 h-3 text-gray-300 dark:text-gray-600" />
                  </div>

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
                    onClick={() => onRemove(stock.symbol)}
                    className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/30 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                    title="移除自选"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default WatchlistPanel;
