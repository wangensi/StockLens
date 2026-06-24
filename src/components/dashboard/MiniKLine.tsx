"use client";

import { useMemo } from "react";
import type { KLineBar } from "@/types/stock";
import { getChangeColor } from "@/lib/utils";

interface MiniKLineProps {
  /** Real OHLC data (preferred) */
  bars?: KLineBar[];
  /** Fallback: close prices used to generate pseudo K-lines */
  data?: number[];
  width?: number;
  height?: number;
  className?: string;
  /** Rendering mode: "auto"=bars→candles,data→line; "line"=always line+area; "candle"=always candles */
  mode?: "auto" | "line" | "candle";
}

/** Generate pseudo K-line bars from close price series */
function toPseudoBars(prices: number[], barCount: number): KLineBar[] {
  if (prices.length < 2) return [];
  const total = prices.length;
  const perBar = Math.max(2, Math.floor(total / barCount));
  const bars: KLineBar[] = [];
  for (let i = 0; i < total; i += perBar) {
    const slice = prices.slice(i, i + perBar);
    if (slice.length < 2) break;
    bars.push({
      open: slice[0],
      high: Math.max(...slice),
      low: Math.min(...slice),
      close: slice[slice.length - 1],
    });
  }
  if (bars.length === 0 && prices.length >= 2) {
    bars.push({
      open: prices[0],
      high: Math.max(...prices),
      low: Math.min(...prices),
      close: prices[prices.length - 1],
    });
  }
  return bars;
}

export function MiniKLine({
  bars,
  data,
  width = 260,
  height = 56,
  className = "",
  mode = "auto",
}: MiniKLineProps) {
  const klines = useMemo(() => {
    if (bars && bars.length > 0) return bars;
    if (data && data.length >= 2) return toPseudoBars(data, Math.floor(width / 8));
    return [];
  }, [bars, data, width]);

  const isEmpty = klines.length === 0;
  // Show line+area only when explicitly requested, or in auto mode when no original bars
  const useLineMode = mode === "line" || (mode === "auto" && !bars);

  if (isEmpty) {
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{ width, height }}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="overflow-visible"
        >
          <rect x="0" y="0" width={width} height={height} rx="4" fill="currentColor" className="text-gray-100 dark:text-gray-800/50" />
          <text
            x={width / 2}
            y={height / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-gray-300 dark:fill-gray-600 text-[10px]"
          >
            K线加载中...
          </text>
        </svg>
      </div>
    );
  }

  const isUp = useMemo(() => {
    if (klines.length === 0) return false;
    const last = klines[klines.length - 1];
    return last.close >= last.open;
  }, [klines]);

  if (klines.length === 0) {
    return <div style={{ width, height }} className={className} />;
  }

  // Compute price range
  let min = Infinity;
  let max = -Infinity;
  for (const k of klines) {
    if (k.high > max) max = k.high;
    if (k.low < min) min = k.low;
  }
  const range = max - min || 1;
  const padding = 2;

  // Layout params
  const chartW = width - 2;
  const chartH = height - padding * 2;
  const barGap = 1;
  const barWidth = Math.max(2, (chartW / klines.length) - barGap);
  const totalWidth = klines.length * (barWidth + barGap);
  const startX = (width - totalWidth) / 2;

  const scaleY = (val: number) =>
    padding + chartH - ((val - min) / range) * chartH;

  // Up color (red in CN convention) and down color (green)
  const upColor = "var(--k-up, #ef4444)";
  const downColor = "var(--k-down, #22c55e)";

  return (
    <div className={className} style={{ width, height }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
      >
        {!useLineMode ? (
          /* ── Candlestick mode (original OHLC bars) ── */
          <>
            {/* Subtle close-line + area for quick trend reading behind bars */}
            <defs>
              <linearGradient
                id={`kline-grad-${klines[0].open}`}
                x1="0" y1="0" x2="0" y2="1"
              >
                <stop offset="0%" stopColor={isUp ? upColor : downColor} stopOpacity={0.08} />
                <stop offset="100%" stopColor={isUp ? upColor : downColor} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <path
              d={(() => {
                let d = "";
                for (let i = 0; i < klines.length; i++) {
                  const cx = startX + i * (barWidth + barGap) + barWidth / 2;
                  const cy = scaleY(klines[i].close);
                  d += i === 0 ? `M ${cx} ${cy}` : ` L ${cx} ${cy}`;
                }
                const lastX = startX + (klines.length - 1) * (barWidth + barGap) + barWidth / 2;
                const firstX = startX + barWidth / 2;
                d += ` L ${lastX} ${chartH + padding} L ${firstX} ${chartH + padding} Z`;
                return d;
              })()}
              fill={`url(#kline-grad-${klines[0].open})`}
            />
            {/* Candlestick bars */}
            {klines.map((k, i) => {
              const cx = startX + i * (barWidth + barGap) + barWidth / 2;
              const yOpen = scaleY(k.open);
              const yClose = scaleY(k.close);
              const yHigh = scaleY(k.high);
              const yLow = scaleY(k.low);
              const bullish = k.close >= k.open;
              const color = bullish ? upColor : downColor;
              const bodyTop = Math.min(yOpen, yClose);
              const bodyH = Math.max(Math.abs(yClose - yOpen), 1);

              return (
                <g key={i}>
                  <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth={0.8} strokeOpacity={0.6} />
                  <rect
                    x={cx - barWidth / 2}
                    y={bodyTop}
                    width={barWidth}
                    height={bodyH}
                    fill={bullish ? color : "none"}
                    stroke={color}
                    strokeWidth={0.8}
                    rx={0.3}
                  />
                </g>
              );
            })}
          </>
        ) : (
          /* ── Line + area mode (sparkline / pseudo-bars) ── */
          <>
            <defs>
              <linearGradient
                id={`kline-grad-${klines[0].open}`}
                x1="0" y1="0" x2="0" y2="1"
              >
                <stop offset="0%" stopColor={isUp ? upColor : downColor} stopOpacity={0.18} />
                <stop offset="100%" stopColor={isUp ? upColor : downColor} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <path
              d={(() => {
                let d = "";
                for (let i = 0; i < klines.length; i++) {
                  const cx = startX + i * (barWidth + barGap) + barWidth / 2;
                  const cy = scaleY(klines[i].close);
                  d += i === 0 ? `M ${cx} ${cy}` : ` L ${cx} ${cy}`;
                }
                const lastX = startX + (klines.length - 1) * (barWidth + barGap) + barWidth / 2;
                const firstX = startX + barWidth / 2;
                d += ` L ${lastX} ${chartH + padding} L ${firstX} ${chartH + padding} Z`;
                return d;
              })()}
              fill={`url(#kline-grad-${klines[0].open})`}
            />
            <path
              d={(() => {
                let d = "";
                for (let i = 0; i < klines.length; i++) {
                  const cx = startX + i * (barWidth + barGap) + barWidth / 2;
                  const cy = scaleY(klines[i].close);
                  d += i === 0 ? `M ${cx} ${cy}` : ` L ${cx} ${cy}`;
                }
                return d;
              })()}
              fill="none"
              stroke={isUp ? upColor : downColor}
              strokeWidth={1.2}
              strokeOpacity={0.7}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Last price dot (always show) */}
        {klines.length > 0 && (() => {
          const last = klines[klines.length - 1];
          const cx = startX + (klines.length - 1) * (barWidth + barGap) + barWidth / 2;
          const cy = scaleY(last.close);
          return (
            <circle
              cx={cx}
              cy={cy}
              r={2.5}
              fill={last.close >= last.open ? upColor : downColor}
              stroke="white"
              strokeWidth={1}
            />
          );
        })()}
      </svg>
    </div>
  );
}

export default MiniKLine;
