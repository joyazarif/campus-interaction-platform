import { createContext } from "react";

export type NotificationCenterContextValue = {
  unreadCount: number;
  bellSignal: number;
  refreshUnreadCount: () => Promise<void>;
  adjustUnreadCount: (delta: number) => void;
  setUnreadCount: (value: number) => void;
};

export const NotificationCenterContext =
  createContext<NotificationCenterContextValue | null>(null);
