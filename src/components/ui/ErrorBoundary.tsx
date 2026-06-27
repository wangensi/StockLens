"use client";

import type { Component, ElementType, ReactNode } from "react";
import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ((error: Error) => ReactNode) | ReactNode;
  name?: string;
  onReset?: () => void;
}

/**
 * 通用错误边界组件 - 捕获子组件树中的渲染错误
 * 防止单个模块崩溃导致整个应用白屏
 */
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const name = this.props.name || "Unknown Component";
    console.error(`[ErrorBoundary] ${name} 发生错误：`, error);
    console.error("[ErrorBoundary] 组件堆栈信息：", info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      const name = this.props.name || "模块";
      const fallback = this.props.fallback;

      if (typeof fallback === "function") {
        return fallback(this.state.error!);
      }

      if (React.isValidElement(fallback)) {
        return fallback;
      }

      // 默认 fallback UI
      return (
        <div className="flex items-center justify-center min-h-[200px] rounded-xl border border-gray-800 bg-gray-950/50">
          <div className="text-center px-4 py-6">
            <div className="text-red-500 mb-2">
              <svg className="w-8 h-8 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-sm font-medium text-gray-300 mb-2">{name} 加载失败</h3>
            <p className="text-xs text-gray-500 mb-3 max-w-xs mx-auto">
              {this.state.error?.message || "未知错误"}
            </p>
            <button
              onClick={this.handleReset}
              className="px-3 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
            >
              重新加载
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * 简化版 ErrorBoundary - 支持函数式组件包裹
 */
function createErrorBoundWrapper(
  Component: ElementType,
  name?: string
) {
  return function ErrorBoundComponent({ children, ...props }: any) {
    return (
      <ErrorBoundary name={name}>
        <Component {...props}>
          {children || <div />}
        </Component>
      </ErrorBoundary>
    );
  };
}

export { ErrorBoundary };
export default ErrorBoundary;
