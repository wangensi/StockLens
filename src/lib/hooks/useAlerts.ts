"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { AlertRule, AlertType, StockQuote } from "@/types/stock";
import { generateId, getStorageItem, setStorageItem } from "@/lib/utils";
import { playAlertSound } from "@/lib/sound";

const ALERTS_KEY = "stock-monitor-alerts";
const TRIGGERED_KEY = "stock-monitor-triggered";

export function useAlerts(quotes: StockQuote[]) {
  const [rules, setRules] = useState<AlertRule[]>(() =>
    getStorageItem<AlertRule[]>(ALERTS_KEY, [])
  );
  const [triggeredIds, setTriggeredIds] = useState<Set<string>>(
    () => new Set(getStorageItem<string[]>(TRIGGERED_KEY, []))
  );
  const [activeAlert, setActiveAlert] = useState<AlertRule | null>(null);
  const alertTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist rules
  useEffect(() => {
    setStorageItem(ALERTS_KEY, rules);
  }, [rules]);

  // Persist triggered set
  useEffect(() => {
    setStorageItem(TRIGGERED_KEY, Array.from(triggeredIds));
  }, [triggeredIds]);

  // Check rules against current quotes
  useEffect(() => {
    const quoteMap = new Map(quotes.map((q) => [q.symbol, q]));

    for (const rule of rules) {
      if (!rule.enabled || rule.triggered) continue;

      const quote = quoteMap.get(rule.symbol);
      if (!quote) continue;

      let shouldTrigger = false;

      switch (rule.type) {
        case "price_above":
          shouldTrigger = quote.price >= rule.threshold;
          break;
        case "price_below":
          shouldTrigger = quote.price <= rule.threshold;
          break;
        case "change_up":
          shouldTrigger = quote.changePercent >= rule.threshold;
          break;
        case "change_down":
          shouldTrigger = quote.changePercent <= -rule.threshold;
          break;
      }

      if (shouldTrigger) {
        // Mark as triggered
        setRules((prev) =>
          prev.map((r) =>
            r.id === rule.id
              ? { ...r, triggered: true, triggeredAt: Date.now() }
              : r
          )
        );

        // Show alert
        setActiveAlert(rule);
        playAlertSound();

        // Auto-dismiss after 8 seconds
        if (alertTimeoutRef.current) clearTimeout(alertTimeoutRef.current);
        alertTimeoutRef.current = setTimeout(() => {
          setActiveAlert(null);
        }, 8000);
      }
    }
  }, [quotes, rules]);

  const addRule = useCallback(
    (rule: Omit<AlertRule, "id" | "triggered">) => {
      const newRule: AlertRule = {
        ...rule,
        id: generateId(),
        triggered: false,
      };
      setRules((prev) => [...prev, newRule]);
    },
    []
  );

  const removeRule = useCallback((id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
    setTriggeredIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const toggleRule = useCallback((id: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  }, []);

  const resetRule = useCallback((id: string) => {
    setRules((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, triggered: false, triggeredAt: undefined } : r
      )
    );
    setTriggeredIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const dismissAlert = useCallback(() => {
    setActiveAlert(null);
    if (alertTimeoutRef.current) {
      clearTimeout(alertTimeoutRef.current);
    }
  }, []);

  const getAlertLabel = (type: AlertType, threshold: number): string => {
    switch (type) {
      case "price_above":
        return `价格 > ${threshold}`;
      case "price_below":
        return `价格 < ${threshold}`;
      case "change_up":
        return `涨幅 > ${threshold}%`;
      case "change_down":
        return `跌幅 > ${threshold}%`;
    }
  };

  return {
    rules,
    activeAlert,
    addRule,
    removeRule,
    toggleRule,
    resetRule,
    dismissAlert,
    getAlertLabel,
  };
}
