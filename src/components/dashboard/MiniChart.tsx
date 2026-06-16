"use client";

import { useMemo } from "react";
import { getChangeColor } from "@/lib/utils";

interface MiniChartProps {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
  showAlertMarker?: boolean;
}

export function MiniChart({
  data,
  width = 120,
  height = 40,
  className = "",
  showAlertMarker = false,
}: MiniChartProps) {
  const path = useMemo(() => {
    if (data.length < 2) return "";

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;

    const points = data.map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${x},${y}`;
    });

    // Build smooth path using catmull-rom style interpolation
    let path = `M ${points[0]}`;
    for (let i = 1; i < points.length; i++) {
      path += ` L ${points[i]}`;
    }

    // Area fill path
    const lastPoint = points[points.length - 1];
    const fillPath = `${path} L ${lastPoint.split(",")[0]},${height} L ${points[0].split(",")[0]},${height} Z`;

    return { line: path, fill: fillPath, lastY: parseFloat(lastPoint.split(",")[1]) };
  }, [data, width, height]);

  if (!path || data.length < 2) {
    return <div style={{ width, height }} className={className} />;
  }

  const isUp = data.length >= 2 && data[data.length - 1] >= data[0];
  const colorClass = getChangeColor(isUp ? 1 : -1);
  const color = isUp ? "currentColor" : "currentColor";

  return (
    <div className={cn("relative", className)} style={{ width, height }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={cn("overflow-visible", colorClass)}
      >
        <defs>
          <linearGradient id={`grad-${data[0]}-${data.length}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.25" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path
          d={path.fill}
          fill={`url(#grad-${data[0]}-${data.length})`}
        />
        <path
          d={path.line}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Current price dot */}
        <circle
          cx={width - 0.5}
          cy={path.lastY}
          r="2.5"
          fill="currentColor"
        />
        {/* Alert marker */}
        {showAlertMarker && (
          <g transform={`translate(${width - 10}, ${Math.max(path.lastY - 8, 6)})`}>
            <circle r="5" fill="#ef4444" stroke="white" strokeWidth="1.5" />
            <text
              x="0"
              y="1.5"
              textAnchor="middle"
              fontSize="6"
              fontWeight="bold"
              fill="white"
            >
              !
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export default MiniChart;
