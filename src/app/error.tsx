"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global Error:", error);
  }, [error]);

  return (
    <html>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-gray-950 text-white">
          <div className="text-center px-4">
            <h1 className="text-2xl font-bold mb-4">页面出现错误</h1>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              {error.message || "发生未知错误，请刷新页面重试"}
            </p>
            <button
              onClick={() => reset()}
              className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-lg font-medium transition-colors"
            >
              刷新页面
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
