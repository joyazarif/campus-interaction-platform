import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { connectSocket, disconnectSocket, socket } from "@/lib/socket";
import {
  getUnreadNotificationCount,
  markNotificationRead,
  type NotificationItem,
} from "@/lib/notifications";
import { NotificationCenterContext } from "@/lib/notification-center-context";
import { playNotificationSound } from "@/lib/notification-sound";

export function NotificationCenterProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [unreadCount, setUnreadCountState] = useState(0);
  const [bellSignal, setBellSignal] = useState(0);

  const setUnreadCount = useCallback((value: number) => {
    setUnreadCountState(Math.max(0, value));
  }, []);

  const adjustUnreadCount = useCallback((delta: number) => {
    setUnreadCountState((prev) => Math.max(0, prev + delta));
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const count = await getUnreadNotificationCount();
      setUnreadCount(count);
    } catch {
      // Keep the previous value if refresh fails.
    }
  }, [setUnreadCount]);

  useEffect(() => {
    connectSocket();

    const timer = window.setTimeout(() => {
      void refreshUnreadCount();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      disconnectSocket();
    };
  }, [refreshUnreadCount, setUnreadCount]);

  useEffect(() => {
    const handleNotificationCreated = (notification: NotificationItem) => {
      void playNotificationSound();
      setBellSignal((prev) => prev + 1);

      const onNotificationsPage = window.location.pathname === "/notifications";
      const tabVisible = document.visibilityState === "visible";

      if (onNotificationsPage && tabVisible) {
        void markNotificationRead(notification.id, true);
        return;
      }

      adjustUnreadCount(1);
    };

    socket.on("notification-created", handleNotificationCreated);

    return () => {
      socket.off("notification-created", handleNotificationCreated);
    };
  }, [adjustUnreadCount]);

  const value = useMemo(
    () => ({
      unreadCount,
      bellSignal,
      refreshUnreadCount,
      adjustUnreadCount,
      setUnreadCount,
    }),
    [adjustUnreadCount, bellSignal, refreshUnreadCount, setUnreadCount, unreadCount]
  );

  return (
    <NotificationCenterContext.Provider value={value}>
      {children}
    </NotificationCenterContext.Provider>
  );
}
