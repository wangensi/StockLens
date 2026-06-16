"use client";

import type { AlertRule, AlertType } from "@/types/stock";
import { Switch } from "@/components/ui";
import { X, Bell, BellOff, RotateCcw, Trash2 } from "lucide-react";

interface AlertListProps {
  open: boolean;
  onClose: () => void;
  rules: AlertRule[];
  onRemove: (id: string) => void;
  onToggle: (id: string) => void;
  onReset: (id: string) => void;
  getAlertLabel: (type: AlertType, threshold: number) => string;
}

export function AlertList({
  open,
  onClose,
  rules,
  onRemove,
  onToggle,
  onReset,
  getAlertLabel,
}: AlertListProps) {
  if (!open) return null;

  const activeRules = rules.filter((r) => !r.triggered);
  const triggeredRules = rules.filter((r) => r.triggered);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-full max-w-sm bg-white dark:bg-gray-900 shadow-2xl h-full overflow-y-auto animate-in slide-in-from-right">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900 z-10">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-semibold">报警管理</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4">
          {/* Triggered alerts */}
          {triggeredRules.length > 0 && (
            <div className="mb-5">
              <h3 className="text-sm font-semibold text-red-500 mb-2 flex items-center gap-1.5">
                <BellOff className="w-3.5 h-3.5" />
                已触发报警
              </h3>
              <div className="space-y-2">
                {triggeredRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-red-700 dark:text-red-400">
                          {rule.name}
                        </div>
                        <div className="text-xs text-red-500/70 mt-0.5">
                          {rule.symbol}
                        </div>
                        <div className="text-xs text-red-500 mt-1">
                          {getAlertLabel(rule.type, rule.threshold)}
                        </div>
                        {rule.triggeredAt && (
                          <div className="text-[10px] text-red-400/60 mt-0.5">
                            {new Date(rule.triggeredAt).toLocaleTimeString("zh-CN")}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => onReset(rule.id)}
                          className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 text-red-500"
                          title="重置报警"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onRemove(rule.id)}
                          className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 text-red-500"
                          title="删除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active rules */}
          <h3 className="text-sm font-semibold text-gray-500 mb-2 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            活跃规则 ({activeRules.length})
          </h3>

          {rules.length === 0 ? (
            <div className="py-12 text-center">
              <Bell className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400">暂无报警规则</p>
              <p className="text-xs text-gray-400 mt-1">
                在股票卡片上点击铃铛图标添加报警
              </p>
            </div>
          ) : activeRules.length === 0 && triggeredRules.length > 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-gray-400">所有报警已触发</p>
              <p className="text-xs text-gray-400 mt-1">点击重置可重新启用报警</p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeRules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">{rule.name}</div>
                    <div className="text-[11px] text-gray-400 mt-0.5">
                      {rule.symbol}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {getAlertLabel(rule.type, rule.threshold)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={() => onToggle(rule.id)}
                    />
                    <button
                      onClick={() => onRemove(rule.id)}
                      className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AlertList;
