"use client";

import { useState, useEffect, memo, useRef } from "react";
import type { IndexQuote } from "@/types/stock";
import { DEFAULT_INDICES } from "@/types/stock";
import { getIndices } from "@/lib/api";
import {
  formatPrice,
  formatChangePercent,
  getChangeColor,
} from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

const INDEX_REFRESH_MS = 8000; // 8s for indices (less critical than stock quotes)

export const IndexBar = memo(function IndexBar() {
  const [indices, setIndices] = useState<IndexQuote[]>(DEFAULT_INDICES);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    async function fetchIndices() {
      try {
        const data = await getIndices(DEFAULT_INDICES);
        if (mountedRef.current) {
          setIndices(data);
          setLoading(false);
        }
      } catch {
        if (mountedRef.current) setLoading(false);
      }
    }

    fetchIndices();
    const interval = setInterval(fetchIndices, INDEX_REFRESH_MS);

    return () => {
      mountedRef.current = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="w-full overflow-x-auto scrollbar-thin">
      <div className="flex gap-2 min-w-max px-1 py-1">
        {indices.map((idx) => (
          <IndexItem key={idx.symbol} index={idx} loading={loading} />
        ))}
      </div>
    </div>
  );
});

function IndexItem({
  index,
  loading,
}: {
  index: IndexQuote;
  loading: boolean;
}) {
  const changeColor = getChangeColor(index.change);
  const isUp = index.change > 0;
  const isDown = index.change < 0;

  if (loading) {
    return (
      <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-900/50 animate-pulse">
        <div className="h-3 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
        <div className="h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded" />
      </div>
    );
  }

  const hasData = index.price > 0;

  return (
    <div className="flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/50">
      <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
        {index.name}
      </span>
      {hasData ? (
        <>
          <span className={cn("text-xs font-bold tabular-nums", changeColor)}>
            {formatPrice(index.price, index.market)}
          </span>
          <span
            className={cn(
              "text-[10px] font-medium tabular-nums flex items-center gap-0.5",
              changeColor,
            )}
          >
            {isUp ? (
              <TrendingUp className="w-3 h-3" />
            ) : isDown ? (
              <TrendingDown className="w-3 h-3" />
            ) : (
              <Minus className="w-3 h-3" />
            )}
            {formatChangePercent(index.changePercent)}
          </span>
        </>
      ) : (
        <span className="text-[10px] text-gray-400 dark:text-gray-500">
          获取中...
        </span>
      )}
    </div>
  );
}

export default IndexBar;
