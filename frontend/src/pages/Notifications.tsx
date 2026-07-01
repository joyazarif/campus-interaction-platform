import { useEffect, useMemo, useState } from "react";
import PageHeaderCard from "@/components/layout/PageHeaderCard";
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from "@/lib/notifications";
import { useNotificationCenter } from "@/lib/use-notification-center";
import { socket } from "@/lib/socket";
import EmptyState from "@/components/shared/EmptyState";
import FilterTabs from "@/components/shared/FilterTabs";
import { Bell } from "lucide-react";

type NotificationFilter = "all" | "unread" | "created" | "updated" | "deleted";

type IncomingNotification = Omit<NotificationItem, "eventKind"> & {
  eventKind?: NotificationItem["eventKind"];
};

const inferEventKind = (
  message: string
): NotificationItem["eventKind"] => {
  const lower = message.toLowerCase();
  if (lower.includes(" was created")) return "CREATED";
  if (lower.includes(" was updated")) return "UPDATED";
  if (lower.includes(" was deleted")) return "DELETED";
  return "INFO";
};

const normalizeNotification = (item: IncomingNotification): NotificationItem => ({
  ...item,
  eventKind: item.eventKind ?? inferEventKind(item.message),
});

const FILTERS: { id: NotificationFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "created", label: "Created" },
  { id: "updated", label: "Updated" },
  { id: "deleted", label: "Deleted" },
];

const formatTimestamp = (isoDate: string) => {
  const directDate = new Date(isoDate);

  if (!Number.isNaN(directDate.getTime())) {
    return directDate.toLocaleString();
  }

  const numericDate = new Date(Number(isoDate));
  if (!Number.isNaN(numericDate.getTime())) {
    return numericDate.toLocaleString();
  }

  return isoDate;
};

export default function Notifications() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [visibleCount, setVisibleCount] = useState(30);
  const [actionBusyById, setActionBusyById] = useState<Record<string, boolean>>(
    {}
  );
  const [markAllBusy, setMarkAllBusy] = useState(false);
  const { unreadCount, adjustUnreadCount, setUnreadCount } =
    useNotificationCenter();

  const setBusy = (id: string, busy: boolean) => {
    setActionBusyById((prev) => ({ ...prev, [id]: busy }));
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const data = await getNotifications();
        setItems(data.map(normalizeNotification));
        setUnreadCount(data.filter((item) => !item.isRead).length);
        setError(null);
      } catch {
        setError("Failed to load notifications");
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [setUnreadCount]);

  useEffect(() => {
    const handleNotificationCreated = (incoming: IncomingNotification) => {
      const tabVisible = document.visibilityState === "visible";
      const notification = normalizeNotification({
        ...incoming,
        isRead: tabVisible ? true : incoming.isRead,
      });

      setItems((prev) => {
        if (prev.some((item) => item.id === notification.id)) {
          return prev;
        }

        return [notification, ...prev];
      });
    };

    socket.on("notification-created", handleNotificationCreated);

    return () => {
      socket.off("notification-created", handleNotificationCreated);
    };
  }, []);

  const unreadItems = useMemo(
    () => items.filter((item) => !item.isRead),
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filter === "unread") {
      return unreadItems;
    }
    if (filter === "created") {
      return items.filter((item) => item.eventKind === "CREATED");
    }
    if (filter === "updated") {
      return items.filter((item) => item.eventKind === "UPDATED");
    }
    if (filter === "deleted") {
      return items.filter((item) => item.eventKind === "DELETED");
    }

    return items;
  }, [filter, items, unreadItems]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const hasMore = filteredItems.length > visibleCount;

  const getKindStyles = (eventKind: NotificationItem["eventKind"]) => {
    if (eventKind === "CREATED") {
      return {
        card: "border-green-200 dark:border-green-700 bg-green-50/40 dark:bg-green-900/10",
        badge: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
      };
    }
    if (eventKind === "UPDATED") {
      return {
        card: "border-blue-200 dark:border-blue-700 bg-blue-50/40 dark:bg-blue-900/10",
        badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
      };
    }
    if (eventKind === "DELETED") {
      return {
        card: "border-red-200 dark:border-red-700 bg-red-50/40 dark:bg-red-900/10",
        badge: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
      };
    }
    return {
      card: "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800",
      badge: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
    };
  };

  const toggleReadState = async (item: NotificationItem) => {
    const nextReadState = !item.isRead;
    setBusy(item.id, true);

    setItems((prev) =>
      prev.map((entry) =>
        entry.id === item.id ? { ...entry, isRead: nextReadState } : entry
      )
    );
    adjustUnreadCount(nextReadState ? -1 : 1);

    try {
      const updated = await markNotificationRead(item.id, nextReadState);
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? normalizeNotification(updated) : entry
        )
      );
    } catch {
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, isRead: item.isRead } : entry
        )
      );
      adjustUnreadCount(nextReadState ? 1 : -1);
    } finally {
      setBusy(item.id, false);
    }
  };

  const handleDelete = async (item: NotificationItem) => {
    setBusy(item.id, true);
    setItems((prev) => prev.filter((entry) => entry.id !== item.id));
    if (!item.isRead) {
      adjustUnreadCount(-1);
    }

    try {
      await deleteNotification(item.id);
    } catch {
      setItems((prev) => [item, ...prev]);
      if (!item.isRead) {
        adjustUnreadCount(1);
      }
    } finally {
      setBusy(item.id, false);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadItems.length === 0) {
      return;
    }

    setMarkAllBusy(true);
    const previous = items;

    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);

    try {
      await markAllNotificationsRead();
    } catch {
      setItems(previous);
      setUnreadCount(previous.filter((item) => !item.isRead).length);
    } finally {
      setMarkAllBusy(false);
    }
  };

  return (
    <div className="w-full px-3 py-6 space-y-6 bg-white text-black dark:bg-gray-900 dark:text-white min-h-screen sm:px-4 lg:px-6">
      <PageHeaderCard
        icon={Bell}
        eyebrow="Activity Feed"
        title="Notifications"
        action={
          <button
            onClick={handleMarkAllRead}
            disabled={markAllBusy || unreadCount === 0}
            className="rounded-none border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {markAllBusy ? "Marking..." : "Mark all as read"}
          </button>
        }
        metrics={[
          { label: "Unread", value: unreadCount, tone: unreadCount > 0 ? "sky" : "default" },
          { label: "Total", value: items.length },
          { label: "Showing", value: filteredItems.length, tone: "blue" },
        ]}
      />

      <FilterTabs
        options={FILTERS}
        value={filter}
        onChange={(value) => {
          setFilter(value);
          setVisibleCount(30);
        }}
      />

      {loading && <p className="text-sm text-gray-500">Loading notifications...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && !error && filteredItems.length === 0 && (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="New activity will appear here."
          className="bg-white dark:bg-slate-900/70"
        />
      )}

      <div className="space-y-3">
        {visibleItems.map((item) => {
          const kindStyles = getKindStyles(item.eventKind);
          const busy = Boolean(actionBusyById[item.id]);

          return (
            <div
              key={item.id}
              className={`rounded-none border p-4 shadow-sm ${kindStyles.card} ${
                item.isRead ? "opacity-80" : "ring-1 ring-blue-300/40"
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-medium uppercase tracking-wide px-2 py-1 rounded-none ${kindStyles.badge}`}
                  >
                    {item.eventKind}
                  </span>
                  {!item.isRead && (
                    <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-300">
                      NEW
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {formatTimestamp(item.createdAt)}
                </span>
              </div>
              <p className="mt-2 text-sm">{item.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => toggleReadState(item)}
                  disabled={busy}
                  className="px-3 py-1.5 text-xs rounded-none border disabled:opacity-50"
                >
                  {item.isRead ? "Mark unread" : "Mark read"}
                </button>
                <button
                  onClick={() => handleDelete(item)}
                  disabled={busy}
                  className="px-3 py-1.5 text-xs rounded-none border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:hover:bg-red-900/30 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <button
          onClick={() => setVisibleCount((prev) => prev + 20)}
          className="px-4 py-2 rounded-none border text-sm"
        >
          Load more
        </button>
      )}
    </div>
  );
}
