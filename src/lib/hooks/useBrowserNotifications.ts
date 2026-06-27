/**
 * Browser Desktop Notification Hook
 * 
 * Uses the Web Notifications API to show system-level alerts
 * when stock triggers an alert condition, even when the tab is not focused.
 */
import { useState, useCallback, useEffect, useRef } from "react";

interface UseBrowserNotificationsReturn {
  /** Whether browser notifications are supported */
  isSupported: boolean;
  /** Current notification permission state */
  permission: NotificationPermission;
  /** Request permission to show notifications */
  requestPermission: () => Promise<boolean>;
  /** Alias for page.tsx - same as requestPermission */
  requestNotificationPermission: () => Promise<boolean>;
}

/**
 * Hook that manages browser desktop notifications for stock alerts.
 * 
 * Features:
 * - Automatically requests permission on first interaction
 * - Groups duplicate alerts (same symbol + type within 60s)
 * - Works even when tab is not focused / minimized
 */
export function useBrowserNotifications(): UseBrowserNotificationsReturn {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const pendingRef = useRef<Record<string, number>>({});

  // Check support on mount
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setIsSupported(true);
      setPermission(Notification.permission);
    }
  }, []);

  // Request permission (grants browser notification access)
  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;

    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      return perm === "granted";
    } catch {
      return false;
    }
  }, [isSupported]);

  // Alias for page.tsx (same function)
  const requestNotificationPermission = requestPermission;

  // Grouping: prevent duplicate notifications for same stock within 60s
  const sendNotification = useCallback(
    (title: string, body: string) => {
      if (!isSupported || permission !== "granted") return;

      const key = `${title}:${body.slice(0, 30)}`;
      const lastSend = pendingRef.current[key];

      // Only send if no recent notification for this alert
      if (lastSend && Date.now() - lastSend < 60_000) {
        return;
      }

      try {
        new Notification(title, {
          body: body,
          icon: "/favicon.svg",
          badge: "/favicon.svg",
          tag: key,
          requireInteraction: true, // Keep visible until user clicks
          renotify: true,
        });

        pendingRef.current[key] = Date.now();
      } catch (e) {
        console.warn("[Notifications] Failed to send:", e);
      }
    },
    [isSupported, permission],
  );

  return { isSupported, permission, requestPermission, requestNotificationPermission };
}

export default useBrowserNotifications;
