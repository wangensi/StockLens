"use client";

import {
  useState,
  useCallback,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import { GripVertical } from "lucide-react";

interface SnapLayoutProps {
  /** Left sidebar content (watchlist panel) */
  sidebar: ReactNode;
  /** Right detail area content */
  detail: ReactNode;
  /** Default sidebar width fraction (0-1), default 0.25 */
  defaultFraction?: number;
  /** Min sidebar width in px */
  minSidebarPx?: number;
  /** Min detail width in px */
  minDetailPx?: number;
}

export function SnapLayout({
  sidebar,
  detail,
  defaultFraction = 0.25,
  minSidebarPx = 160,
  minDetailPx = 200,
}: SnapLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fraction, setFraction] = useState(defaultFraction);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const startFracRef = useRef(0);
  const fractionRef = useRef(fraction);
  fractionRef.current = fraction;

  // Load saved fraction from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("stock-monitor-split");
      if (saved) {
        const val = parseFloat(saved);
        if (val >= 0.08 && val <= 0.85) setFraction(val);
      }
    } catch { /* ignore */ }
  }, []);

  // Persist fraction
  const saveFraction = useCallback((frac: number) => {
    try {
      localStorage.setItem("stock-monitor-split", frac.toFixed(3));
    } catch { /* ignore */ }
  }, []);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setDragging(true);
      startXRef.current = e.clientX;
      startFracRef.current = fraction;
    },
    [fraction],
  );

  useEffect(() => {
    if (!dragging) return;

    const onMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const containerW = containerRef.current.offsetWidth;
      if (containerW <= 0) return;
      const dx = e.clientX - startXRef.current;
      const newFrac = startFracRef.current + dx / containerW;
      // Allow wide range: sidebar 8%-85% of container
      const clamped = Math.max(
        minSidebarPx / containerW,
        Math.min(1 - minDetailPx / containerW, newFrac),
      );
      setFraction(clamped);
    };

    const onMouseUp = () => {
      setDragging(false);
      // Use ref to get the latest fraction value, not stale closure
      saveFraction(fractionRef.current);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, [dragging, minSidebarPx, minDetailPx, saveFraction]);

  return (
    <div
      ref={containerRef}
      className="flex flex-1 min-h-0 overflow-hidden"
    >
      {/* Left sidebar */}
      <div
        className="flex-shrink-0 overflow-y-auto"
        style={{ width: `${fraction * 100}%` }}
      >
        {sidebar}
      </div>

      {/* Divider */}
      <div
        className={`
          flex-shrink-0 w-2 cursor-col-resize relative z-10
          flex items-center justify-center
          transition-colors duration-150
          ${dragging
            ? "bg-primary/20"
            : "hover:bg-gray-200 dark:hover:bg-gray-800 bg-gray-100 dark:bg-gray-900"
          }
        `}
        onMouseDown={onMouseDown}
      >
        <GripVertical
          className={`
            w-3 h-4 transition-opacity duration-150
            ${dragging
              ? "text-primary opacity-100"
              : "text-gray-400 dark:text-gray-600 opacity-0 group-hover:opacity-100"
            }
          `}
        />
        {dragging && (
          <div className="fixed inset-0 z-20" onMouseDown={(e) => e.preventDefault()} />
        )}
      </div>

      {/* Right detail area */}
      <div className="flex-1 min-w-0 overflow-y-auto">
        {detail}
      </div>
    </div>
  );
}

export default SnapLayout;
