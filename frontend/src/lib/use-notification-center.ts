import { useContext } from "react";
import { NotificationCenterContext } from "@/lib/notification-center-context";

export function useNotificationCenter() {
  const context = useContext(NotificationCenterContext);
  if (!context) {
    throw new Error(
      "useNotificationCenter must be used within NotificationCenterProvider"
    );
  }

  return context;
}
