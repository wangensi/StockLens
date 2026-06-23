/**
 * API 请求核心工具 — 超时 + 重试 + 并发去重
 *
 * 重要: 浏览器 JS 无法设置 Referer 头（被浏览器安全策略阻止）
 * 所以我们使用最简单的 fetch，依赖第三方 API 的 CORS 配置
 */

// ---- 并发去重 -------------------------------------------------------

const pendingRequests = new Map<string, Promise<unknown>>();

/**
 * 对同一 URL 的并发重复请求只发一次网络请求
 */
export function deduplicatedFetch<T>(
  key: string,
  fn: () => Promise<T>,
): Promise<T> {
  const existing = pendingRequests.get(key);
  if (existing) return existing as Promise<T>;

  const promise = fn().finally(() => {
    pendingRequests.delete(key);
  });
  pendingRequests.set(key, promise);
  return promise;
}

// ---- 超时 fetch ----------------------------------------------------

/**
 * fetch with AbortController timeout (兼容所有浏览器)
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // 只保留 CORS 安全的选项，移除浏览器禁止设置的头
    const safeOptions: RequestInit = {
      ...options,
      signal: controller.signal,
      // 不设置 mode，让浏览器自动处理（某些 API 需要 no-cors 但那样拿不到数据）
      cache: "no-cache",
    };

    // 移除浏览器禁止设置的请求头
    if (safeOptions.headers) {
      const headers = new Headers(safeOptions.headers as HeadersInit);
      // 这些头浏览器会自动设置/忽略，我们不传
      headers.delete("Referer");
      headers.delete("Origin");
      headers.delete("Host");
      safeOptions.headers = headers;
    }

    const res = await fetch(url, safeOptions);
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

// ---- 带重试的 JSON fetch -------------------------------------------

export async function apiFetchJSON<T>(
  url: string,
  options?: RequestInit,
  timeoutMs = 8000,
  maxRetry = 1,
): Promise<T> {
  return deduplicatedFetch(url, async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= maxRetry; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, attempt * 800));
      }
      try {
        const res = await fetchWithTimeout(url, options ?? {}, timeoutMs);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as T;
      } catch (err) {
        lastErr = err;
        const name = (err as Error)?.name;
        if (name === "AbortError") break; // 超时不重试
      }
    }
    throw lastErr;
  });
}

export async function apiFetchText(
  url: string,
  options?: RequestInit,
  timeoutMs = 8000,
  maxRetry = 1,
): Promise<string> {
  return deduplicatedFetch(`text:${url}`, async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= maxRetry; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, attempt * 800));
      }
      try {
        const res = await fetchWithTimeout(url, options ?? {}, timeoutMs);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
      } catch (err) {
        lastErr = err;
        const name = (err as Error)?.name;
        if (name === "AbortError") break;
      }
    }
    throw lastErr;
  });
}
