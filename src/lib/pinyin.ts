/**
 * Pinyin initials and common search terms for preset stocks.
 * Maps stock symbol → array of searchable terms (pinyin, abbreviations, aliases).
 */
export const STOCK_SEARCH_TERMS: Record<string, string[]> = {
  // A-shares
  "600519.SS": ["GZMT", "MT", "maotai", "guizhoumaotai", "茅台", "600519"],
  "000858.SZ": ["WLY", "wuliangye", "五粮液", "000858"],
  "601318.SS": ["ZGPA", "PA", "pingan", "zhongguopingan", "中国平安", "601318", "平安"],
  "600036.SS": ["ZSYH", "ZH", "zhaoshangyinhang", "招商银行", "600036", "招行"],
  "000333.SZ": ["MDJT", "MD", "meide", "美的", "000333", "美的集团"],
  "002415.SZ": ["HKWS", "HK", "haikangweishi", "海康威视", "002415", "海康"],
  "600276.SS": ["HRYY", "HR", "hengrulyiyao", "恒瑞医药", "600276", "恒瑞"],
  "601012.SS": ["LJLN", "LJ", "longjilvneng", "隆基绿能", "601012", "隆基"],
  "002594.SZ": ["BYD", "biyadi", "比亚迪", "002594"],
  "300750.SZ": ["NDSD", "ND", "ningdeshidai", "宁德时代", "300750", "宁德"],
  // HK stocks
  "0700.HK": ["TXKG", "TX", "tengxun", "腾讯", "0700", "700", "腾讯控股"],
  "9988.HK": ["ALBB", "ALI", "alibaba", "阿里巴巴", "9988", "BABA", "阿里"],
  "2318.HK": ["ZGPA", "PA", "pingan", "中国平安", "2318", "平安"],
  "0941.HK": ["ZGYD", "YD", "zhongguoyidong", "中国移动", "0941", "941", "移动"],
  "3690.HK": ["MT", "meituan", "美团", "3690"],
  "9618.HK": ["JD", "jingdong", "京东", "9618"],
  "1810.HK": ["XMJT", "XM", "xiaomi", "小米", "1810", "小米集团"],
  "2269.HK": ["YMSW", "YM", "yaomingshengwu", "药明生物", "2269", "药明"],
  "1024.HK": ["KS", "kuaishou", "快手", "1024"],
  "2015.HK": ["LXQC", "LX", "lixiang", "理想", "2015", "理想汽车", "LI"],
  // US stocks
  AAPL: ["PG", "apple", "苹果", "AAPL"],
  TSLA: ["TSL", "tesla", "特斯拉", "TSLA"],
  NVDA: ["YWD", "nvidia", "yingweida", "英伟达", "NVDA"],
  MSFT: ["WR", "microsoft", "weiruan", "微软", "MSFT"],
  GOOGL: ["GG", "google", "guge", "谷歌", "GOOGL", "GOOG"],
  AMZN: ["YMX", "amazon", "yamaxun", "亚马逊", "AMZN"],
  META: ["META", "facebook", "脸书", "META", "FB"],
  NFLX: ["NF", "netflix", "naifei", "奈飞", "NFLX"],
  BABA: ["ALBB", "ALI", "alibaba", "阿里巴巴", "BABA", "阿里"],
  AMD: ["AMD", "chaowei", "超威", "AMD"],
};

/**
 * Search preset stocks by query matching name, symbol, or search terms.
 */
export function searchPresets(
  query: string,
  presets: Array<{ symbol: string; name: string; market: "CN" | "HK" | "US" }>
): Array<{ symbol: string; name: string; market: "CN" | "HK" | "US" }> {
  const q = query.toLowerCase().trim();
  if (!q) return presets;

  return presets.filter((stock) => {
    // Match by name (Chinese or English)
    if (stock.name.toLowerCase().includes(q)) return true;

    // Match by symbol
    if (stock.symbol.toLowerCase().includes(q)) return true;

    // Match by bare code (e.g., "600519" matches "600519.SS")
    const bareSymbol = stock.symbol.replace(/\.(SS|SZ|HK)$/, "");
    if (bareSymbol === q || bareSymbol.startsWith(q)) return true;

    // HK code without leading zeros (e.g., "700" matches "0700.HK")
    if (stock.market === "HK") {
      const noLeadingZero = bareSymbol.replace(/^0+/, "");
      if (noLeadingZero === q || noLeadingZero.startsWith(q)) return true;
    }

    // Match by search terms (pinyin, aliases)
    const terms = STOCK_SEARCH_TERMS[stock.symbol];
    if (terms) {
      if (terms.some((t) => t.toLowerCase().includes(q))) return true;
    }

    return false;
  });
}
