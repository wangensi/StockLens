import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number, market: string): string {
  if (market === "HK") return price.toFixed(3);
  if (market === "US") return price.toFixed(2);
  return price.toFixed(2);
}

export function formatChange(change: number, market: string): string {
  const sign = change >= 0 ? "+" : "";
  if (market === "HK") return `${sign}${change.toFixed(3)}`;
  if (market === "US") return `${sign}${change.toFixed(2)}`;
  return `${sign}${change.toFixed(2)}`;
}

export function formatChangePercent(pct: number): string {
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

export function formatVolume(vol: number): string {
  if (vol >= 1e8) return `${(vol / 1e8).toFixed(2)}亿`;
  if (vol >= 1e4) return `${(vol / 1e4).toFixed(2)}万`;
  return vol.toString();
}

export function formatLargeNumber(n: number): string {
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)}万亿`;
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}亿`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(2)}万`;
  return n.toLocaleString();
}

export function getChangeColor(change: number): string {
  if (change > 0) return "text-red-500 dark:text-red-400";
  if (change < 0) return "text-green-500 dark:text-green-400";
  return "text-gray-500 dark:text-gray-400";
}

export function getChangeBg(change: number): string {
  if (change > 0) return "bg-red-50 dark:bg-red-950/40";
  if (change < 0) return "bg-green-50 dark:bg-green-950/40";
  return "bg-gray-50 dark:bg-gray-950/40";
}

export function getChangeBorder(change: number): string {
  if (change > 0) return "border-red-500/60";
  if (change < 0) return "border-green-500/60";
  return "border-gray-300/60";
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  ms: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function getStorageItem<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const item = window.localStorage.getItem(key);
    return item ? (JSON.parse(item) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function setStorageItem<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable
  }
}
