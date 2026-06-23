"use client";

import { useState, useCallback } from "react";
import type { StockInfo, AlertType } from "@/types/stock";
import { Button, Select } from "@/components/ui";
import { X, Bell, Plus, Trash2 } from "lucide-react";

const ALERT_TYPES: { value: AlertType; label: string; unit: string; placeholder: string }[] = [
  { value: "price_above", label: "价格向上突破", unit: "元", placeholder: "触发价格" },
  { value: "price_below", label: "价格向下跌破", unit: "元", placeholder: "触发价格" },
  { value: "change_up", label: "涨幅超过", unit: "%", placeholder: "例如 5" },
  { value: "change_down", label: "跌幅超过", unit: "%", placeholder: "例如 5" },
];

interface ConditionRow {
  id: string;
  type: AlertType;
  threshold: string;
}

interface AlertRuleDialogProps {
  open: boolean;
  onClose: () => void;
  stock: StockInfo;
  currentPrice: number;
  onAdd: (rule: {
    symbol: string;
    name: string;
    type: AlertType;
    threshold: number;
    enabled: boolean;
  }) => void;
}

let rowIdCounter = 0;
function makeRow(): ConditionRow {
  return { id: `cond-${++rowIdCounter}`, type: "price_above", threshold: "" };
}

export function AlertRuleDialog({
  open,
  onClose,
  stock,
  currentPrice,
  onAdd,
}: AlertRuleDialogProps) {
  const [rows, setRows] = useState<ConditionRow[]>([makeRow()]);

  const updateRow = useCallback(
    (id: string, field: "type" | "threshold", value: string) => {
      setRows((prev) =>
        prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
      );
    },
    [],
  );

  const addRow = useCallback(() => {
    setRows((prev) => [...prev, makeRow()]);
  }, []);

  const removeRow = useCallback((id: string) => {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== id);
    });
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let added = 0;
    for (const row of rows) {
      const value = parseFloat(row.threshold);
      if (isNaN(value) || value <= 0) continue;

      onAdd({
        symbol: stock.symbol,
        name: stock.name,
        type: row.type,
        threshold: value,
        enabled: true,
      });
      added++;
    }

    if (added > 0) {
      // Reset and close
      setRows([makeRow()]);
      onClose();
    }
  };

  // Reset state when opening
  if (open && rows.length === 0) {
    setRows([makeRow()]);
  }

  if (!open) return null;

  const typeInfo = (t: AlertType) =>
    ALERT_TYPES.find((at) => at.value === t) ?? ALERT_TYPES[0];

  const hasValidRow = rows.some((r) => {
    const v = parseFloat(r.threshold);
    return !isNaN(v) && v > 0;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md mx-4 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-semibold">设置报警规则</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stock info */}
        <div className="mb-4 p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">{stock.name}</div>
              <div className="text-xs text-gray-400 mt-0.5">{stock.symbol}</div>
            </div>
            <div className="text-lg font-bold tabular-nums">
              {currentPrice > 0 ? currentPrice.toFixed(2) : "--"}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {rows.map((row, index) => {
            const info = typeInfo(row.type);
            return (
              <div
                key={row.id}
                className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-medium text-gray-400 w-5">
                    #{index + 1}
                  </span>
                  <Select
                    value={row.type}
                    onValueChange={(v) => updateRow(row.id, "type", v)}
                    options={ALERT_TYPES.map((at) => ({
                      value: at.value,
                      label: at.label,
                    }))}
                  />
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 flex-shrink-0 transition-colors"
                      title="删除此条件"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={row.threshold}
                    onChange={(e) =>
                      updateRow(row.id, "threshold", e.target.value)
                    }
                    placeholder={
                      info.value.startsWith("price")
                        ? `例如 ${currentPrice > 0 ? currentPrice.toFixed(2) : "100"}`
                        : info.placeholder
                    }
                    className="w-full h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 pr-10 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                    {info.unit}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Add row button */}
          <button
            type="button"
            onClick={addRow}
            className="w-full py-2 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 text-gray-400 hover:text-primary hover:border-primary/50 text-sm flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            添加更多条件
          </button>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onClose}
            >
              取消
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={!hasValidRow}
            >
              <Bell className="w-4 h-4" />
              启用 {rows.filter((r) => { const v = parseFloat(r.threshold); return !isNaN(v) && v > 0; }).length} 条报警
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AlertRuleDialog;
