/**
 * 网络诊断工具 — 简化版
 * 仅用于 UI 展示，不影响数据获取流程
 */

export interface DiagnosticResult {
  online: boolean;
  sources: Record<string, { ok: boolean; latency?: number; error?: string }>;
}

export async function runNetworkDiagnostic(): Promise<DiagnosticResult> {
  const result: DiagnosticResult = {
    online: navigator.onLine,
    sources: {},
  };

  const tests = [
    { name: "腾讯", url: "https://qt.gtimg.cn/q=sh000001" },
    { name: "新浪", url: "https://hq.sinajs.cn/list=s_sh000001" },
    { name: "东方财富", url: "https://push2.eastmoney.com/api/qt/ulist.np/get?secids=1.000001&fields=f43&fltt=2&invt=2&ut=b2884a393a59ad64002292a3e90d46a5&np=1" },
    { name: "Yahoo", url: "https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?range=1d&interval=1d" },
  ];

  await Promise.allSettled(
    tests.map(async ({ name, url }) => {
      const t0 = performance.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(url, { signal: controller.signal, cache: "no-cache" });
        clearTimeout(timer);
        result.sources[name] = { ok: res.ok, latency: Math.round(performance.now() - t0) };
      } catch (err) {
        clearTimeout(timer);
        result.sources[name] = {
          ok: false,
          error: (err as Error)?.name === "AbortError" ? "超时" : (err as Error)?.message,
        };
      }
    }),
  );

  return result;
}

export function getDiagnosticMessage(result: DiagnosticResult): string {
  if (!result.online) return "浏览器离线，请检查网络连接";

  const failed = Object.entries(result.sources)
    .filter(([, v]) => !v.ok)
    .map(([k]) => k);

  if (failed.length === 0) return "";
  if (failed.length === Object.keys(result.sources).length) {
    return "所有数据源均不可访问，请检查网络/代理设置";
  }
  return `${failed.join("、")} 不可访问`;
}
