export interface KLineBar {
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface StockQuote {
  symbol: string;
  name: string;
  market: Market;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  open: number;
  prevClose: number;
  volume: number;
  timestamp: number;
  /** Trading date/time string from data source (e.g. "2026-06-22 16:00:01") */
  time?: string;
  // Sparkline data points
  sparkline: number[];
  // KLine bars — computed from sparkline on display
  kline?: KLineBar[];
}

export type Market = "CN" | "HK" | "US";

export interface StockInfo {
  symbol: string;
  name: string;
  market: Market;
}

export interface IndexQuote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  market: Market;
}

export interface AlertRule {
  id: string;
  symbol: string;
  name: string;
  type: AlertType;
  threshold: number;
  enabled: boolean;
  triggered: boolean;
  triggeredAt?: number;
}

export type AlertType = "price_above" | "price_below" | "change_up" | "change_down";

export interface HistoricalPoint {
  time: number;
  price: number;
}

export const DEFAULT_INDICES: IndexQuote[] = [
  { symbol: "000001.SS", name: "上证指数", price: 0, change: 0, changePercent: 0, market: "CN" },
  { symbol: "399001.SZ", name: "深证成指", price: 0, change: 0, changePercent: 0, market: "CN" },
  { symbol: "399006.SZ", name: "创业板指", price: 0, change: 0, changePercent: 0, market: "CN" },
  { symbol: "^HSI", name: "恒生指数", price: 0, change: 0, changePercent: 0, market: "HK" },
  { symbol: "^GSPC", name: "标普500", price: 0, change: 0, changePercent: 0, market: "US" },
  { symbol: "^IXIC", name: "纳斯达克", price: 0, change: 0, changePercent: 0, market: "US" },
];

export const STOCK_PRESETS: StockInfo[] = [
  // A-shares
  { symbol: "600519.SS", name: "贵州茅台", market: "CN" },
  { symbol: "000858.SZ", name: "五粮液", market: "CN" },
  { symbol: "601318.SS", name: "中国平安", market: "CN" },
  { symbol: "600036.SS", name: "招商银行", market: "CN" },
  { symbol: "000333.SZ", name: "美的集团", market: "CN" },
  { symbol: "002415.SZ", name: "海康威视", market: "CN" },
  { symbol: "600276.SS", name: "恒瑞医药", market: "CN" },
  { symbol: "601012.SS", name: "隆基绿能", market: "CN" },
  { symbol: "002594.SZ", name: "比亚迪", market: "CN" },
  { symbol: "300750.SZ", name: "宁德时代", market: "CN" },
  // HK stocks
  { symbol: "0700.HK", name: "腾讯控股", market: "HK" },
  { symbol: "9988.HK", name: "阿里巴巴", market: "HK" },
  { symbol: "2318.HK", name: "中国平安", market: "HK" },
  { symbol: "0941.HK", name: "中国移动", market: "HK" },
  { symbol: "3690.HK", name: "美团", market: "HK" },
  { symbol: "9618.HK", name: "京东", market: "HK" },
  { symbol: "1810.HK", name: "小米集团", market: "HK" },
  { symbol: "2269.HK", name: "药明生物", market: "HK" },
  { symbol: "1024.HK", name: "快手", market: "HK" },
  { symbol: "2015.HK", name: "理想汽车", market: "HK" },
  // US stocks
  { symbol: "AAPL", name: "苹果", market: "US" },
  { symbol: "TSLA", name: "特斯拉", market: "US" },
  { symbol: "NVDA", name: "英伟达", market: "US" },
  { symbol: "MSFT", name: "微软", market: "US" },
  { symbol: "GOOGL", name: "谷歌", market: "US" },
  { symbol: "AMZN", name: "亚马逊", market: "US" },
  { symbol: "META", name: "Meta", market: "US" },
  { symbol: "NFLX", name: "奈飞", market: "US" },
  { symbol: "BABA", name: "阿里巴巴", market: "US" },
  { symbol: "AMD", name: "AMD", market: "US" },
];

export function getMarketLabel(market: Market): string {
  switch (market) {
    case "CN": return "A股";
    case "HK": return "港股";
    case "US": return "美股";
  }
}

export function getMarketColor(market: Market): string {
  switch (market) {
    case "CN": return "text-red-500";
    case "HK": return "text-orange-500";
    case "US": return "text-blue-500";
  }
}
