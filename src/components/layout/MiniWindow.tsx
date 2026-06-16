"use client";

import { useEffect, useRef, useState, memo } from "react";
import type { StockQuote } from "@/types/stock";
import { formatPrice, formatChangePercent, getChangeColor, cn } from "@/lib/utils";
import { X, Minimize2, Pin, PinOff } from "lucide-react";

interface MiniWindowProps {
  active: boolean;
  quotes: StockQuote[];
  onClose: () => void;
}

export const MiniWindow = memo(function MiniWindow({
  active,
  quotes,
  onClose,
}: MiniWindowProps) {
  const [position, setPosition] = useState({ x: -1, y: -1 });
  const [pinned, setPinned] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, offsetX: 0, offsetY: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize position
  useEffect(() => {
    if (active && position.x === -1) {
      setPosition({
        x: typeof window !== "undefined" ? window.innerWidth - 320 : 100,
        y: 60,
      });
    }
  }, [active, position.x]);

  // Drag handling
  useEffect(() => {
    if (!dragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      setPosition({
        x: e.clientX - dragRef.current.offsetX,
        y: e.clientY - dragRef.current.offsetY,
      });
    };

    const handleMouseUp = () => setDragging(false);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragging]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - position.x,
      offsetY: e.clientY - position.y,
    };
  };

  if (!active || quotes.length === 0) return null;

  // Show top 5 by abs change%
  const top = [...quotes]
    .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
    .slice(0, 6);

  return (
    <div
      ref={containerRef}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
      className={cn(
        "fixed z-50 w-[280px] bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden transition-shadow",
        pinned ? "shadow-blue-500/20" : ""
      )}
    >
      {/* Drag handle / header */}
      <div
        onMouseDown={handleMouseDown}
        className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800 cursor-move select-none"
      >
        <span className="text-[11px] font-semibold text-gray-500">行情速览</span>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setPinned(!pinned)}
            className={cn(
              "p-1 rounded transition-colors",
              pinned ? "text-blue-500" : "text-gray-400 hover:text-gray-600"
            )}
          >
            {pinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Stock list */}
      <div className="max-h-[300px] overflow-y-auto">
        {top.map((quote) => {
          const color = getChangeColor(quote.changePercent);
          return (
            <div
              key={quote.symbol}
              className="flex items-center gap-2 px-3 py-2 border-b border-gray-50 dark:border-gray-800/50 text-sm"
            >
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-medium truncate">{quote.name}</div>
                <div className="text-[9px] text-gray-400">{quote.symbol}</div>
              </div>
              <div className={cn("text-xs font-semibold tabular-nums", color)}>
                {formatPrice(quote.price, quote.market)}
              </div>
              <div
                className={cn(
                  "text-[10px] font-medium tabular-nums min-w-[50px] text-right px-1.5 py-0.5 rounded",
                  quote.changePercent > 0
                    ? "bg-red-50 dark:bg-red-950/30 text-red-500"
                    : quote.changePercent < 0
                    ? "bg-green-50 dark:bg-green-950/30 text-green-500"
                    : "bg-gray-50 dark:bg-gray-800 text-gray-400"
                )}
              >
                {formatChangePercent(quote.changePercent)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default MiniWindow;
