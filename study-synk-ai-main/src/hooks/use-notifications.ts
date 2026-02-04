import { useState, useEffect, useCallback } from "react";

export function useNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>("default");

  useEffect(() => {
    if ("Notification" in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (!("Notification" in window)) {
      console.log("This browser does not support notifications");
      return false;
    }

    const result = await Notification.requestPermission();
    setPermission(result);
    return result === "granted";
  }, []);

  const sendNotification = useCallback(
    (title: string, options?: NotificationOptions) => {
      if (permission !== "granted") {
        console.log("Notification permission not granted");
        return null;
      }

      return new Notification(title, {
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        ...options,
      });
    },
    [permission]
  );

  const scheduleNotification = useCallback(
    (title: string, body: string, scheduledTime: Date) => {
      const now = new Date();
      const delay = scheduledTime.getTime() - now.getTime();

      if (delay <= 0) {
        return null;
      }

      const timeoutId = setTimeout(() => {
        sendNotification(title, { body });
      }, delay);

      return timeoutId;
    },
    [sendNotification]
  );

  return {
    permission,
    isSupported: "Notification" in window,
    requestPermission,
    sendNotification,
    scheduleNotification,
  };
}
