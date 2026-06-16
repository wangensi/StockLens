"use client";

import { useState, useEffect, memo } from "react";
import type { IndexQuote } from "@/types/stock";
import { DEFAULT_INDICES } from "@/types/stock";
import { getIndexQuotes } from "@/lib/api/yahoo";
import {
  formatPrice,
  formatChange,
  formatChangePercent,
  getChangeColor,
} from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export const IndexBar = memo(function IndexBar() {
  const [indices, setIndices] = useState<IndexQuote[]>(DEFAULT_INDICES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function fetchIndices() {
      try {
        const data = await getIndexQuotes(DEFAULT_INDICES);
        if (mounted) {
          setIndices(data);
          setLoading(false);
        }
      } catch {
        if (mounted) setLoading(false);
      }
    }

    fetchIndices();
    const interval = setInterval(fetchIndices, 10000); // Indices every 10s

    return () => {
      mounted = false;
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

  if (loading) {
    return (
      <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-900/50 animate-pulse">
        <div className="h-3 w-16 bg-gray-200 dark:bg-gray-700 rounded" />
        <div className="h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded" />
      </div>
    );
  }

  return (
    <div className="flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800/50">
      <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
        {index.name}
      </span>
      <span className={cn("text-xs font-bold tabular-nums", changeColor)}>
        {formatPrice(index.price, index.market)}
      </span>
      <span className={cn("text-[10px] font-medium tabular-nums flex items-center gap-0.5", changeColor)}>
        {isUp ? (
          <TrendingUp className="w-3 h-3" />
        ) : index.change < 0 ? (
          <TrendingDown className="w-3 h-3" />
        ) : (
          <Minus className="w-3 h-3" />
        )}
        {formatChangePercent(index.changePercent)}
      </span>
    </div>
  );
}

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default IndexBar;
