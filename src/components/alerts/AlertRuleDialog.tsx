"use client";

import { useState } from "react";
import type { StockInfo, AlertType } from "@/types/stock";
import { Button, Input, Select } from "@/components/ui";
import { X, Bell, BellOff } from "lucide-react";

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

export function AlertRuleDialog({
  open,
  onClose,
  stock,
  currentPrice,
  onAdd,
}: AlertRuleDialogProps) {
  const [type, setType] = useState<AlertType>("price_above");
  const [threshold, setThreshold] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(threshold);
    if (isNaN(value) || value <= 0) return;

    onAdd({
      symbol: stock.symbol,
      name: stock.name,
      type,
      threshold: value,
      enabled: true,
    });

    setThreshold("");
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm mx-4 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-6">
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

        <div className="mb-4 p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
          <div className="text-sm font-semibold">{stock.name}</div>
          <div className="text-xs text-gray-400 mt-0.5">{stock.symbol}</div>
          <div className="text-lg font-bold mt-1">
            {currentPrice > 0 ? currentPrice.toFixed(2) : "--"}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">报警类型</label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as AlertType)}
              options={[
                { value: "price_above", label: "价格向上突破" },
                { value: "price_below", label: "价格向下跌破" },
                { value: "change_up", label: "涨幅超过 (%)" },
                { value: "change_down", label: "跌幅超过 (%)" },
              ]}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">
              {type.startsWith("price") ? "触发价格" : "触发百分比"}
            </label>
            <div className="relative">
              <Input
                type="number"
                step="0.01"
                min="0"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                placeholder={type.startsWith("price") ? `例如 ${currentPrice.toFixed(2)}` : "例如 5"}
                className="pr-10"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                {type.startsWith("price") ? "元" : "%"}
              </span>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" className="flex-1" disabled={!threshold}>
              <Bell className="w-4 h-4" />
              启用报警
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AlertRuleDialog;
