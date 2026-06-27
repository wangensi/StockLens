"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { fetchMinuteData, fetch5DayData, fetchDailyKData } from "@/lib/api/chart";
import type { MinuteBar, KLineBar as ChartKLineBar } from "@/lib/api/chart";
import { formatPrice, getChangeColor } from "@/lib/utils";
import type { Market } from "@/types/stock";

// ---- Types ----------------------------------------------------------

type ChartTab = "minute" | "5day" | "daily";

interface TimeSeriesChartProps {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  prevClose: number;
  market: Market;
}

// ---- Constants -------------------------------------------------------

const PAD = { top: 4, right: 56, bottom: 4, left: 4 };
const CHART_COLORS = {
  up: "#ef4444",
  down: "#10b981",
  upBg: "rgba(239,68,68,0.12)",
  downBg: "rgba(16,185,129,0.12)",
  avgLine: "#f59e0b",
  prevClose: "#9ca3af",
  gridLine: "rgba(128,128,128,0.08)",
  ok: "#9ca3af",
};

// ---- Helper: number formatting --------------------------------------

function fmtPct(v: number): string {
  return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function fmtVol(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(1)}浜縛;
  if (n >= 1e4) return `${(n / 1e4).toFixed(0)}涓嘸;
  return String(Math.round(n));
}

// ---- Sub-components --------------------------------------------------

/** Volume bars drawn at the bottom of the chart */
function VolumeBars({
  volumes,
  maxVol,
  chartX,
  chartY,
  chartW,
  volH,
  barColors,
}: {
  volumes: number[];
  maxVol: number;
  chartX: number;
  chartY: number;
  chartW: number;
  volH: number;
  barColors: string[];
}) {
  if (volumes.length < 2) return null;
  const gap = chartW / (volumes.length - 1) || 1;
  const barW = Math.max(0.6, gap * 0.6);

  return (
    <g>
      {volumes.map((vol, i) => {
        if (vol <= 0) return null;
        const h = (vol / maxVol) * volH;
        const x = chartX + i * gap - barW / 2;
        const y = chartY + 1 - h;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={barW}
            height={Math.max(0.5, h)}
            fill={barColors[i] ?? CHART_COLORS.ok}
            opacity={0.55}
            rx={0.3}
          />
        );
      })}
    </g>
  );
}

/** Grid lines */
function GridLines({ x, y, w, h, count }: { x: number; y: number; w: number; h: number; count: number }) {
  const lines = [];
  for (let i = 0; i <= count; i++) {
    const ly = y + (h / count) * i;
    lines.push(
      <line key={i} x1={x} y1={ly} x2={x + w} y2={ly} stroke={CHART_COLORS.gridLine} strokeWidth={0.5} />,
    );
  }
  return <g>{lines}</g>;
}

// ---- Main Component --------------------------------------------------

export function TimeSeriesChart({
  symbol, name, price, change, changePercent, prevClose, market,
}: TimeSeriesChartProps) {
  const [tab, setTab] = useState<ChartTab>("minute");

  // Data states
  const [minuteData, setMinuteData] = useState<MinuteBar[] | null>(null);
  const [minutePrevClose, setMinutePrevClose] = useState(prevClose);
  const [day5Data, setDay5Data] = useState<ChartKLineBar[] | null>(null);
  const [dailyKData, setDailyKData] = useState<ChartKLineBar[] | null>(null);
  const [loading, setLoading] = useState(false);

  // Container size
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 400, h: 200 });

// ---- Zoom/Pan state for daily K-line chart ---------------------------
const [zoom, setZoom] = useState(1)
const [panX, setPanX] = useState(0)
const [isDragging, setIsDragging] = useState(false)
const [dragStartX, setDragStartX] = useState(0)
const [dragStartPanX, setDragStartPanX] = useState(0)
  // Track previous symbol to know when data needs refetch
const handleWheel = useCallback((e: React.WheelEvent) => {
  if (tab !== "daily") return;
  e.preventDefault();
  const delta = e.deltaY > 0 ? -0.1 : 0.1;
  setZoom(prev => Math.max(0.5, Math.min(5, prev + delta)));
}, [tab]);
const handleMouseDown = useCallback((e: React.MouseEvent) => {
  if (tab !== "daily") return;
  e.preventDefault();
  setIsDragging(true);
  setDragStartX(e.clientX);
  setDragStartPanX(panX);
}, [tab, panX]);
const handleMouseMove = useCallback((e: React.MouseEvent) => {
  if (!isDragging || tab !== "daily") return;
  e.preventDefault();
  const dx = e.clientX - dragStartX;
  setPanX(dragStartPanX + dx);
}, [isDragging, tab, dragStartX, dragStartPanX]);
const handleMouseUp = useCallback(() => {
  setIsDragging(false);
}, []);
  const symbolRef = useRef(symbol);
  useEffect(() => {
    if (symbolRef.current !== symbol) {
      // Symbol changed 鈥?reset all data
      symbolRef.current = symbol;
      setMinuteData(null);
      setDay5Data(null);
      setDailyKData(null);
    }
  }, [symbol]);

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      for (const e of entries) {
        const { width: w, height: h } = e.contentRect;
        if (w > 0 && h > 0) setSize({ w: Math.floor(w), h: Math.floor(h) });
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Update prevClose when prop changes
  useEffect(() => {
    if (prevClose > 0 && minuteData) {
      setMinutePrevClose(prevClose);
    }
  }, [prevClose, minuteData]);

  // Track whether initial fetch has completed for each tab
  const fetchedRef = useRef<Set<ChartTab>>(new Set());

  // ---- Data fetching ------------------------------------------------

  const fetchData = useCallback(async (t: ChartTab, forceRefresh = false) => {
    // Only fetch if never loaded, or if forced refresh
    if (!forceRefresh && fetchedRef.current.has(t)) return;

    setLoading(true);
    try {
      if (t === "minute") {
        const data = await fetchMinuteData(symbol);
        if (data) {
          setMinuteData(data.bars);
          setMinutePrevClose(data.prevClose || prevClose);
          fetchedRef.current.add("minute");
        }
      } else if (t === "5day") {
        const data = await fetch5DayData(symbol);
        if (data) {
          setDay5Data(data);
          fetchedRef.current.add("5day");
        }
      } else if (t === "daily") {
        const data = await fetchDailyKData(symbol);
        if (data) {
          setDailyKData(data);
          fetchedRef.current.add("daily");
        }
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [symbol, prevClose]);

  // Fetch on mount and tab change (initial only)
  useEffect(() => {
    fetchData(tab);
  }, [tab, fetchData]);

  // ---- Auto-refresh current tab's chart data -----------------------
  // Minute data: every 30s; 5day/daily: every 120s
  useEffect(() => {
    const interval = tab === "minute" ? 30000 : 120000;
    const id = setInterval(() => {
      fetchData(tab, true);
    }, interval);
    return () => clearInterval(id);
  }, [tab, fetchData]);

  const handleTabChange = useCallback((t: ChartTab) => {
    setTab(t);
  }, []);

  // ---- Active data --------------------------------------------------

  const active = tab === "minute" ? minuteData : tab === "5day" ? day5Data : dailyKData;
  const isLoading = loading && !active;

  // ---- Compute chart dimensions -------------------------------------

  const chartW = size.w;
  const chartH = Math.max(size.h - 26, 80); // minus tab bar height
  const volH = tab === "minute" ? Math.max(chartH * 0.18, 24) : (tab === "daily" ? Math.max(chartH * 0.15, 20) : 0);

  const mainH = tab === "5day" ? chartH : chartH - volH;
  // 5-day chart needs extra bottom padding for date labels (otherwise clipped outside viewBox)
  const padBottom = tab === "5day" ? 20 : PAD.bottom;
const cx = PAD.left + (tab === "daily" ? panX : 0)
  const cy = PAD.top;
const cw = (chartW - PAD.left - PAD.right) / Math.max(1, zoom)
  const ch = mainH - PAD.top - padBottom;

  // ---- Empty / Loading state ----------------------------------------

  if (isLoading) {
    return (
      <div ref={containerRef} className="w-full h-full flex items-center justify-center bg-white dark:bg-gray-900 rounded-lg">
        <div className="flex flex-col items-center gap-2">
          <div className="w-5 h-5 border-2 border-gray-300 border-t-primary rounded-full animate-spin" />
          <span className="text-xs text-gray-400">
            {tab === "minute" ? "鍔犺浇鍒嗘椂鏁版嵁鈥? : tab === "5day" ? "鍔犺浇5鏃ユ暟鎹€? : "鍔犺浇鏃鏁版嵁鈥?}
          </span>
        </div>
      </div>
    );
  }

  if (!active || (tab === "minute" && (!active || active.length < 2))) {
    // Determine the reason for no minute data
    let emptyMsg = "鏆傛棤鏁版嵁";
    if (tab === "minute") {
      if (market === "US") {
        emptyMsg = "缇庤偂鏈紑鐩?路 鍖椾含鏃堕棿 21:30 寮€甯?;
      } else if (market === "HK") {
        emptyMsg = "娓偂宸叉敹鐩?路 09:30-16:00";
      } else {
        emptyMsg = "鏆傛棤鍒嗘椂鏁版嵁";
      }
    } else if (tab === "5day") {
      emptyMsg = "鏆傛棤浜旀棩鏁版嵁";
    } else if (tab === "daily") {
      emptyMsg = "鏆傛棤鏃鏁版嵁";
    }

    return (
      <div ref={containerRef} className="w-full h-full flex flex-col bg-white dark:bg-gray-900 rounded-lg">
        <ChartTabBar tab={tab} onTabChange={handleTabChange} />
        <div className="flex-1 flex flex-col items-center justify-center gap-1">
          <span className="text-xs text-gray-400">{emptyMsg}</span>
          {tab === "daily" && (
            <span className="text-[10px] text-gray-300 dark:text-gray-600">鍒囨崲鑷?浜旀棩"鏌ョ湅杩戞湡璧板娍</span>
          )}
        </div>
      </div>
    );
  }

  // The chart is rendered dynamically based on tab
  return (
    <div ref={containerRef} className="w-full h-full flex flex-col bg-white dark:bg-gray-900 rounded-lg overflow-hidden" onMouseMove={handleMouseMove} onMouseUp={() => setIsDragging(false)} onMouseLeave={() => setIsDragging(false)}>
      <svg
        width={chartW}
        height={tab === "5day" ? chartH : chartH}
        viewBox={`0 0 ${chartW} ${chartH}`
        className="flex-1"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
      >
        {tab === "minute" && active && (
          <MinuteChart
            bars={active as MinuteBar[]}
            prevClose={minutePrevClose}
            lastPrice={price}
            lastChange={change}
            cx={cx} cy={cy} cw={cw} ch={ch}
            volY={mainH} volH={volH}
            w={chartW}
          />
        )}
        {tab === "5day" && active && (
          <LineChart5Day
            bars={active as ChartKLineBar[]}
            prevClose={prevClose}
            cx={cx} cy={cy} cw={cw} ch={ch}
            w={chartW}
          />
        )}
        {tab === "daily" && active && (
          <DailyKChart
            bars={active as ChartKLineBar[]}
            cx={cx} cy={cy} cw={cw} ch={ch}
            volY={mainH} volH={volH}
            w={chartW}
          />
        )}
      </svg>

      {/* Tab bar */}
      <ChartTabBar tab={tab} onTabChange={handleTabChange} />
    </div>
  );
}

// ---- Tab Bar ---------------------------------------------------------

function ChartTabBar({ tab, onTabChange }: { tab: ChartTab; onTabChange: (t: ChartTab) => void }) {
  const tabs: { key: ChartTab; label: string }[] = [
    { key: "minute", label: "鍒嗘椂" },
    { key: "5day", label: "浜旀棩" },
    { key: "daily", label: "鏃" },
  ];

  return (
    <div className="flex items-center border-t border-gray-100 dark:border-gray-800 h-[26px] flex-shrink-0">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onTabChange(t.key)}
          className={`flex-1 text-[11px] font-medium py-1 transition-colors ${
            tab === t.key
              ? "text-primary border-t-2 border-primary -mt-px bg-primary/5"
              : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ---- 鍒嗘椂鍥?----------------------------------------------------------

function MinuteChart({
  bars, prevClose, lastPrice, lastChange,
  cx, cy, cw, ch, volY, volH, w,
}: {
  bars: MinuteBar[];
  prevClose: number;
  lastPrice: number;
  lastChange: number;
  cx: number; cy: number; cw: number; ch: number;
  volY: number; volH: number; w: number;
}) {
  const isUp = lastChange >= 0;
  const lineColor = isUp ? CHART_COLORS.up : CHART_COLORS.down;
  const areaTop = isUp ? CHART_COLORS.up : CHART_COLORS.down;
  const areaBot = isUp ? "rgba(239,68,68,0.01)" : "rgba(16,185,129,0.01)";

  // Price Y-scale: 4% range around prevClose
  const pcRange = prevClose * 0.04;
  const yMin = prevClose - pcRange;
  const yMax = prevClose + pcRange;

  const scaleY = (v: number) => cy + ch - ((v - yMin) / (yMax - yMin)) * ch;
  const scaleX = (i: number) => cx + (i / (bars.length - 1)) * cw;

  // Build line paths
  const pricePath = bars.map((b, i) => `${i === 0 ? "M" : "L"} ${scaleX(i).toFixed(1)} ${scaleY(b.price).toFixed(1)}`).join(" ");
  const avgPath = bars.map((b, i) => `${i === 0 ? "M" : "L"} ${scaleX(i).toFixed(1)} ${scaleY(b.avgPrice).toFixed(1)}`).join(" ");
  const areaD = `${pricePath} L ${scaleX(bars.length - 1).toFixed(1)} ${cy + ch} L ${cx} ${cy + ch} Z`;

  // PrevClose line Y
  const pcY = scaleY(prevClose);

  // Time axis labels
  const timeLabels = [
    { t: "09:30", i: 0 },
    { t: "10:30", i: findClosestIndex(bars, 1030) },
    { t: "11:30/13:00", i: findClosestIndex(bars, 1130) },
    { t: "14:00", i: findClosestIndex(bars, 1400) },
    { t: "15:00", i: bars.length - 1 },
  ].filter((l) => l.i >= 0 && l.i < bars.length);

  // Price scale labels (5 levels), positioned using same scaleY as the line
  // Previous bug: labels used linear frac (0鈫?) which doesn't match scaleY's 卤4% range
  const pctLabels = [];
  for (let i = 0; i <= 4; i++) {
    const pct = -2 + i; // -2%, -1%, 0%, +1%, +2%
    const priceVal = prevClose * (1 + pct / 100);
    pctLabels.push({ y: scaleY(priceVal), price: priceVal, pct });
  }

  // Volume data
  const volumes = bars.map((b, i) => {
    // per-minute volume (approximate from cumulative)
    if (i === 0) return b.volume;
    return Math.max(0, b.volume - bars[i - 1].volume);
  });
  const maxVol = Math.max(...volumes, 1);
  const volColors = bars.map((b, i) => {
    if (i === 0) return CHART_COLORS.ok;
    return b.price >= bars[i - 1].price ? CHART_COLORS.up : CHART_COLORS.down;
  });

  // Current price indicator on right axis
  const lastY = scaleY(lastPrice);

  return (
    <>
      {/* Grid lines */}
      <GridLines x={cx} y={cy} w={cw} h={ch} count={4} />

      {/* PrevClose center dashed line */}
      <line
        x1={cx} y1={pcY} x2={cx + cw} y2={pcY}
        stroke={CHART_COLORS.prevClose}
        strokeWidth={0.8}
        strokeDasharray="4,3"
        opacity={0.5}
      />

      {/* Price area gradient */}
      <defs>
        <linearGradient id="minute-area-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={areaTop} stopOpacity={0.22} />
          <stop offset="100%" stopColor={areaBot} stopOpacity={0.02} />
        </linearGradient>
      </defs>

      {/* Area fill */}
      <path d={areaD} fill="url(#minute-area-grad)" />

      {/* Price line */}
      <path d={pricePath} fill="none" stroke={lineColor} strokeWidth={1.2} strokeLinejoin="round" strokeLinecap="round" />

      {/* Average price line (yellow dashed) */}
      <path d={avgPath} fill="none" stroke={CHART_COLORS.avgLine} strokeWidth={0.8} strokeDasharray="5,3" opacity={0.7} />

      {/* Right axis labels */}
      {pctLabels.map((l, i) => (
        <g key={i}>
          <text
            x={cx + cw + 2}
            y={l.y + 4}
            textAnchor="start"
            fill={i === 2 ? CHART_COLORS.prevClose : "#9ca3af"}
            fontSize={9}
            fontFamily="system-ui, monospace"
          >
            {l.price.toFixed(2)}
          </text>
          <text
            x={w - 2}
            y={l.y + 4}
            textAnchor="end"
            fill={l.pct === 0 ? CHART_COLORS.prevClose : l.pct > 0 ? CHART_COLORS.up : CHART_COLORS.down}
            fontSize={9}
            fontFamily="system-ui, monospace"
          >
            {fmtPct(l.pct)}
          </text>
        </g>
      ))}

      {/* Current price tag on the far right, positioned at last price Y */}
      <rect
        x={cx + cw - 52}
        y={lastY - 9}
        width={50}
        height={18}
        rx={3}
        fill={lineColor}
        opacity={0.9}
      />
      <text
        x={cx + cw - 2}
        y={lastY + 4}
        textAnchor="end"
        fill="#fff"
        fontSize={10}
        fontFamily="system-ui, monospace"
        fontWeight={600}
      >
        {lastPrice.toFixed(2)}
      </text>

      {/* Time axis */}
      <line x1={cx} y1={cy + ch} x2={cx + cw} y2={cy + ch} stroke={CHART_COLORS.ok} strokeWidth={0.5} opacity={0.6} />
      {timeLabels.map((l, i) => (
        <g key={i}>
          <line x1={scaleX(l.i)} y1={cy + ch} x2={scaleX(l.i)} y2={cy + ch + 3} stroke={CHART_COLORS.ok} strokeWidth={0.5} opacity={0.4} />
          <text
            x={scaleX(l.i)}
            y={cy + ch + 12}
            textAnchor={i === 0 ? "start" : i === timeLabels.length - 1 ? "end" : "middle"}
            fill={CHART_COLORS.ok}
            fontSize={8}
            fontFamily="system-ui"
          >
            {l.t}
          </text>
        </g>
      ))}

      {/* Volume bars */}
      {volH > 10 && (
        <>
          <line x1={cx} y1={volY} x2={cx + cw} y2={volY} stroke={CHART_COLORS.gridLine} strokeWidth={0.5} />
          <VolumeBars
            volumes={volumes}
            maxVol={maxVol}
            chartX={cx}
            chartY={volY + volH - 1}
            chartW={cw}
            volH={volH - 2}
            barColors={volColors}
          />
        </>
      )}
    </>
  );
}

// ---- 5鏃ユ姌绾垮浘 -------------------------------------------------------

function LineChart5Day({
  bars, prevClose, cx, cy, cw, ch, w,
}: {
  bars: ChartKLineBar[];
  prevClose: number;
  cx: number; cy: number; cw: number; ch: number; w: number;
}) {
  if (bars.length < 2) return null;

  const closes = bars.map((b) => b.close);
  const allValues = [...closes, prevClose];
  const yMin = Math.min(...allValues) * 0.98;
  const yMax = Math.max(...allValues) * 1.02;
  const range = yMax - yMin || 1;

  const scaleY = (v: number) => cy + ch - ((v - yMin) / range) * ch;
  const scaleX = (i: number) => cx + (i / (bars.length - 1)) * cw;

  const isUp = closes[closes.length - 1] >= closes[0];
  const lineColor = isUp ? CHART_COLORS.up : CHART_COLORS.down;

  // Build path
  const pathD = bars.map((b, i) => `${i === 0 ? "M" : "L"} ${scaleX(i).toFixed(1)} ${scaleY(b.close).toFixed(1)}`).join(" ");

  // Percentage labels (3 levels)
  const pctLabels = [];
  for (let i = 0; i <= 2; i++) {
    const priceVal = yMin + (range / 2) * i;
    const pct = ((priceVal - prevClose) / prevClose) * 100;
    pctLabels.push({ y: scaleY(priceVal), price: priceVal, pct });
  }

  // Date axis 鈥?store index directly to avoid indexOf reference mismatch
  const dateLabels: { idx: number; label: string }[] = (() => {
    const raw: { idx: number; label: string }[] = [];
    if (bars.length > 0) {
      raw.push({ idx: 0, label: bars[0].date.slice(5) });
      const mid = Math.floor((bars.length - 1) / 2);
      if (mid > 0 && mid < bars.length - 1) {
        raw.push({ idx: mid, label: bars[mid].date.slice(5) });
      }
      const last = bars.length - 1;
      if (last > 0) {
        raw.push({ idx: last, label: bars[last].date.slice(5) });
      }
    }
    // Deduplicate by label (filter returns new array 鈥?assign!)
    const seen = new Set<string>();
    return raw.filter((l) => {
      if (seen.has(l.label)) return false;
      seen.add(l.label);
      return true;
    });
  })();

  return (
    <>
      <GridLines x={cx} y={cy} w={cw} h={ch} count={2} />

      {/* PrevClose line */}
      {(() => {
        const pcY = scaleY(prevClose);
        if (pcY >= cy && pcY <= cy + ch) {
          return (
            <line
              x1={cx} y1={pcY} x2={cx + cw} y2={pcY}
              stroke={CHART_COLORS.prevClose}
              strokeWidth={0.8}
              strokeDasharray="4,3"
              opacity={0.5}
            />
          );
        }
        return null;
      })()}

      {/* Line */}
      <path d={pathD} fill="none" stroke={lineColor} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />

      {/* Dots at data points (only draw ~5 evenly spaced to avoid clutter) */}
      {bars.length > 0 && (() => {
        const step = Math.max(1, Math.floor(bars.length / 4));
        const dots: number[] = [];
        for (let i = 0; i < bars.length; i += step) dots.push(i);
        if (!dots.includes(bars.length - 1)) dots.push(bars.length - 1);
        return dots.map((i) => (
          <circle key={i} cx={scaleX(i)} cy={scaleY(bars[i].close)} r={2.5} fill={lineColor} />
        ));
      })()}

      {/* Right labels */}
      {pctLabels.map((l, i) => (
        <g key={i}>
          <text x={cx + cw + 2} y={l.y + 4} textAnchor="start" fill="#9ca3af" fontSize={9} fontFamily="system-ui, monospace">
            {l.price.toFixed(2)}
          </text>
          <text
            x={w - 2}
            y={l.y + 4}
            textAnchor="end"
            fill={l.pct === 0 ? CHART_COLORS.prevClose : l.pct > 0 ? CHART_COLORS.up : CHART_COLORS.down}
            fontSize={9}
            fontFamily="system-ui, monospace"
          >
            {fmtPct(l.pct)}
          </text>
        </g>
      ))}

      {/* Date axis 鈥?uses direct idx from dateLabels */}
      {dateLabels.map((l) => (
        <text
          key={l.idx}
          x={scaleX(l.idx)}
          y={cy + ch + 12}
          textAnchor="middle"
          fill={CHART_COLORS.ok}
          fontSize={8}
          fontFamily="system-ui"
        >
          {l.label}
        </text>
      ))}
    </>
  );
}

// ---- 鏃 铚＄儧鍥?-----------------------------------------------------

function DailyKChart({
  bars, cx, cy, cw, ch, volY, volH, w,
}: {
  bars: ChartKLineBar[];
  cx: number; cy: number; cw: number; ch: number;
  volY: number; volH: number; w: number;
}) {
  if (bars.length < 2) return null;

  // Determine visible bars (last ~45 for clarity)
  const visible = bars.slice(Math.max(0, bars.length - 60));

  const allHigh = Math.max(...visible.map((b) => b.high));
  const allLow = Math.min(...visible.map((b) => b.low));
  const yRange = allHigh - allLow || 1;
  const yPad = yRange * 0.06;
  const yMin = allLow - yPad;
  const yMax = allHigh + yPad;
  const scaleY = (v: number) => cy + ch - ((v - yMin) / (yMax - yMin)) * ch;

  // Candlestick geometry
  const barCount = visible.length;
  const gap = cw / (barCount + 0.5);
  const candleW = Math.max(1, gap * 0.65);
  const stepX = cw / (barCount);

  // Volume
  const volumes = visible.map((b) => b.volume);
  const maxVol = Math.max(...volumes, 1);
  const volColors = visible.map((b) => (b.close >= b.open ? CHART_COLORS.up : CHART_COLORS.down));
  const volStepX = cw / (volumes.length);
  const volGap = volStepX * 0.65;

  // Date labels (show every ~10th)
  const dateLabels: { idx: number; label: string }[] = [];
  const step = Math.ceil(visible.length / 5);
  for (let i = 0; i < visible.length; i += step) {
    dateLabels.push({ idx: i, label: visible[i].date.slice(5) });
  }
  // Always show last
  const lastIdx = visible.length - 1;
  if (!dateLabels.find((l) => l.idx === lastIdx)) {
    dateLabels.push({ idx: lastIdx, label: visible[lastIdx].date.slice(5) });
  }

  // Price scale (5 levels)
  const priceLabels = [];
  for (let i = 0; i <= 4; i++) {
    const v = yMin + (yRange * 1.12 / 4) * i;
    priceLabels.push({ y: scaleY(Math.min(v, yMax)), price: v });
  }

  return (
    <>
      <GridLines x={cx} y={cy} w={cw} h={ch} count={4} />

      {/* Candlesticks */}
      {visible.map((b, i) => {
        const x = cx + i * stepX + stepX / 2;
        const isUp = b.close >= b.open;
        const color = isUp ? CHART_COLORS.up : CHART_COLORS.down;
        const bodyTop = scaleY(isUp ? b.close : b.open);
        const bodyBot = scaleY(isUp ? b.open : b.close);
        const bodyH = Math.max(0.5, bodyBot - bodyTop);
        const wickHigh = scaleY(b.high);
        const wickLow = scaleY(b.low);

        return (
          <g key={i}>
            {/* Upper wick */}
            <line x1={x} y1={wickHigh} x2={x} y2={bodyTop} stroke={color} strokeWidth={1} />
            {/* Lower wick */}
            <line x1={x} y1={bodyBot} x2={x} y2={wickLow} stroke={color} strokeWidth={1} />
            {/* Body */}
            <rect
              x={x - candleW / 2}
              y={bodyTop}
              width={candleW}
              height={bodyH}
              fill={isUp ? color : "transparent"}
              stroke={color}
              strokeWidth={0.8}
              rx={0.5}
            />
          </g>
        );
      })}

      {/* Price labels */}
      {priceLabels.map((l, i) => (
        <text
          key={i}
          x={cx + cw + 2}
          y={l.y + 4}
          textAnchor="start"
          fill="#9ca3af"
          fontSize={9}
          fontFamily="system-ui, monospace"
        >
          {l.price.toFixed(2)}
        </text>
      ))}

      {/* Date labels */}
      {dateLabels.map((l, i) => (
        <text
          key={i}
          x={cx + l.idx * stepX + stepX / 2}
          y={cy + ch + 12}
          textAnchor="middle"
          fill={CHART_COLORS.ok}
          fontSize={8}
          fontFamily="system-ui"
        >
          {l.label}
        </text>
      ))}

      {/* Volume bars */}
      {volH > 8 && (
        <>
          <line x1={cx} y1={volY} x2={cx + cw} y2={volY} stroke={CHART_COLORS.gridLine} strokeWidth={0.5} />
          {volumes.map((vol, i) => {
            const h = (vol / maxVol) * (volH - 2);
            const x = cx + i * volStepX + (volStepX - volGap) / 2;
            const y = volY + volH - 1 - h;
            return (
              <rect
                key={i}
                x={x}
                y={y}
                width={volGap}
                height={Math.max(0.5, h)}
                fill={volColors[i]}
                opacity={0.45}
                rx={0.3}
              />
            );
          })}
        </>
      )}
    </>
  );
}

// ---- Utils -----------------------------------------------------------

function findClosestIndex(bars: MinuteBar[], targetTime: number): number {
  let closest = 0;
  let minDiff = Infinity;
  for (let i = 0; i < bars.length; i++) {
    const t = parseInt(bars[i].time, 10);
    const diff = Math.abs(t - targetTime);
    if (diff < minDiff) {
      minDiff = diff;
      closest = i;
    }
  }
  return closest;
}

