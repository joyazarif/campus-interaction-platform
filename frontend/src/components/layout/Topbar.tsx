import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Moon, SunMedium } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toggleTheme } from "@/lib/theme";
import { useNotificationCenter } from "@/lib/use-notification-center";
import { getNotifications, type NotificationItem } from "@/lib/notifications";
import { Button } from "@/components/ui/button";

const parseDate = (value: string) => {
  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) {
    return direct;
  }

  return new Date(Number(value));
};

export default function Topbar({ onToggle }: { onToggle: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { unreadCount, bellSignal } = useNotificationCenter();
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const [isBellAnimating, setIsBellAnimating] = useState(false);
  const [isBellMenuOpen, setIsBellMenuOpen] = useState(false);
  const [recentNotifications, setRecentNotifications] = useState<NotificationItem[]>(
    []
  );
  const bellMenuRef = useRef<HTMLDivElement | null>(null);

  const loadRecentNotifications = useCallback(async () => {
    try {
      const items = await getNotifications();
      const sorted = [...items].sort(
        (a, b) => parseDate(b.createdAt).getTime() - parseDate(a.createdAt).getTime()
      );
      setRecentNotifications(sorted.slice(0, 3));
    } catch {
      setRecentNotifications([]);
    }
  }, []);

  useEffect(() => {
    if (bellSignal === 0) {
      return;
    }

    setIsBellAnimating(true);

    const timer = window.setTimeout(() => {
      setIsBellAnimating(false);
    }, 900);

    return () => {
      window.clearTimeout(timer);
    };
  }, [bellSignal]);

  useEffect(() => {
    void loadRecentNotifications();
  }, [bellSignal, loadRecentNotifications]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!bellMenuRef.current?.contains(event.target as Node)) {
        setIsBellMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, []);

  const titles: Record<string, string> = {
    "/": "Dashboard",
    "/rooms": "Rooms",
    "/appointments": "Appointments",
    "/equipments": "Equipments",
    "/notifications": "Notifications",
  };

  const title = titles[location.pathname] ?? "Campus";

  useEffect(() => {
    document.title = `${title} | Campus Weave`;
  }, [title]);

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/82 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/78 sm:px-6">
      <div className="flex h-full items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onToggle}
            className="rounded-none border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
          >
            ☰
          </button>

          <h2 className="font-heading truncate text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <div
            ref={bellMenuRef}
            className="relative"
            onMouseEnter={() => setIsBellMenuOpen(true)}
            onMouseLeave={() => setIsBellMenuOpen(false)}
          >
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => navigate("/notifications")}
              className={`relative rounded-full border-slate-200 bg-white/90 text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-900 ${
                isBellAnimating
                  ? "border-amber-300 bg-amber-50 text-amber-700 shadow-[0_0_0_4px_rgba(251,191,36,0.14)] dark:border-amber-400/60 dark:bg-amber-500/10 dark:text-amber-200"
                  : ""
              }`}
              aria-label="Open notifications"
              title="Notifications"
              aria-expanded={isBellMenuOpen}
            >
              <Bell
                size={16}
                className={isBellAnimating ? "origin-top animate-[bell-ring_0.9s_ease]" : ""}
              />
              {unreadCount > 0 && (
                <span
                  className={`absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-red-500 px-1 text-center text-[10px] leading-4 text-white ${
                    isBellAnimating ? "animate-[notification-badge-pop_0.9s_ease]" : ""
                  }`}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Button>

            <div
              className={`absolute right-0 top-[calc(100%+0.5rem)] z-40 w-80 rounded-2xl border border-slate-200 bg-white shadow-[0_20px_40px_-26px_rgba(15,23,42,0.32)] transition-all dark:border-slate-800 dark:bg-slate-950 ${
                isBellMenuOpen
                  ? "pointer-events-auto translate-y-0 opacity-100"
                  : "pointer-events-none -translate-y-1 opacity-0"
              }`}
            >
              <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                  Recent Notifications
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Latest 3 updates
                </p>
              </div>

              <div className="space-y-2 p-3">
                {recentNotifications.length === 0 ? (
                  <div className="rounded-none border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                    No recent notifications.
                  </div>
                ) : (
                  recentNotifications.map((notification) => (
                    <div
                      key={notification.id}
                      className="rounded-none border border-slate-200 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/80"
                    >
                      <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                        {notification.message}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate("/notifications")}
                className="flex w-full items-center justify-center border-t border-slate-200 px-4 py-3 text-sm font-medium text-emerald-700 transition hover:bg-slate-50 dark:border-slate-800 dark:text-emerald-300 dark:hover:bg-slate-900"
              >
                View all notifications
              </button>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              toggleTheme();
              setIsDark(document.documentElement.classList.contains("dark"));
            }}
            className="rounded-full border-slate-200 bg-white/90 px-3.5 text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-900"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <SunMedium className="size-4" /> : <Moon className="size-4" />}
            <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
          </Button>

        </div>
      </div>
    </header>
  );
}
