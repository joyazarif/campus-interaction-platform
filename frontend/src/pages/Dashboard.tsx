import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  ChevronDown,
  Clock3,
  DoorOpen,
  Sparkles,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import EmptyState from "@/components/shared/EmptyState";
import MetricCard from "@/components/shared/MetricCard";
import {
  getRooms,
  getRoomsWithUpcomingAppointments,
  type Room,
  type RoomWithAppointments,
} from "@/lib/rooms";
import { getNotifications, type NotificationItem } from "@/lib/notifications";
import { socket } from "@/lib/socket";

const parseDate = (value: string) => {
  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) {
    return direct;
  }

  return new Date(Number(value));
};

const formatTimestamp = (value: string) => {
  const date = parseDate(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString([], {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatShortTime = (value: string) =>
  parseDate(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const getNotificationTone = (eventKind: NotificationItem["eventKind"]) => {
  if (eventKind === "CREATED") {
    return "text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30";
  }

  if (eventKind === "UPDATED") {
    return "text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-200 dark:bg-sky-500/10 dark:border-sky-500/30";
  }

  if (eventKind === "DELETED") {
    return "text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-200 dark:bg-rose-500/10 dark:border-rose-500/30";
  }

  return "text-slate-700 bg-slate-100 border-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:border-slate-700";
};

type SummaryCard = {
  label: string;
  value: string | number;
  tone: "slate" | "sky" | "emerald" | "amber";
};

export default function Dashboard() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsWithUpcomingAppointments, setRoomsWithUpcomingAppointments] =
    useState<RoomWithAppointments[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [roomCollapseState, setRoomCollapseState] = useState<
    Record<string, boolean>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      setError(null);

      const [
        roomsData,
        roomsWithUpcomingAppointmentsData,
        notificationsData,
      ] = await Promise.all([
        getRooms(),
        getRoomsWithUpcomingAppointments(),
        getNotifications(),
      ]);

      setRooms(roomsData);
      setRoomsWithUpcomingAppointments(roomsWithUpcomingAppointmentsData);
      setNotifications(notificationsData);
    } catch {
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboardData();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [loadDashboardData]);

  useEffect(() => {
    let refreshTimer: number | null = null;

    const queueRefresh = () => {
      if (refreshTimer) {
        window.clearTimeout(refreshTimer);
      }

      refreshTimer = window.setTimeout(() => {
        void loadDashboardData();
      }, 180);
    };

    socket.on("room-created", queueRefresh);
    socket.on("room-updated", queueRefresh);
    socket.on("room-deleted", queueRefresh);
    socket.on("appointment-created", queueRefresh);
    socket.on("appointment-updated", queueRefresh);
    socket.on("appointment-deleted", queueRefresh);
    socket.on("notification-created", queueRefresh);

    return () => {
      if (refreshTimer) {
        window.clearTimeout(refreshTimer);
      }

      socket.off("room-created", queueRefresh);
      socket.off("room-updated", queueRefresh);
      socket.off("room-deleted", queueRefresh);
      socket.off("appointment-created", queueRefresh);
      socket.off("appointment-updated", queueRefresh);
      socket.off("appointment-deleted", queueRefresh);
      socket.off("notification-created", queueRefresh);
    };
  }, [loadDashboardData]);

  const roomsWithSchedules = useMemo(
    () =>
      rooms
        .map((room) => {
          const appointments =
            roomsWithUpcomingAppointments.find((item) => item.id === room.id)
              ?.appointments ?? [];

          return {
            ...room,
            appointments: [...appointments].sort(
              (a, b) =>
                parseDate(a.startTime).getTime() - parseDate(b.startTime).getTime()
            ),
          };
        })
        .sort((a, b) => {
          const aRank = a.appointments.length > 0 ? 0 : 1;
          const bRank = b.appointments.length > 0 ? 0 : 1;

          if (aRank !== bRank) {
            return aRank - bRank;
          }

          if (a.appointments.length !== b.appointments.length) {
            return b.appointments.length - a.appointments.length;
          }

          return a.name.localeCompare(b.name);
        }),
    [rooms, roomsWithUpcomingAppointments]
  );

  const roomsWithAppointmentsCount = useMemo(
    () =>
      roomsWithUpcomingAppointments.filter((room) => room.appointments.length > 0)
        .length,
    [roomsWithUpcomingAppointments]
  );

  const totalUpcomingAppointments = useMemo(
    () =>
      roomsWithUpcomingAppointments.reduce(
        (sum, room) => sum + room.appointments.length,
        0
      ),
    [roomsWithUpcomingAppointments]
  );

  const availableRoomsCount = useMemo(
    () =>
      rooms.filter((room) => room.status.toUpperCase() === "AVAILABLE").length,
    [rooms]
  );

  const nextUpcomingAppointment = useMemo(() => {
    const now = Date.now();
    const allAppointments = roomsWithUpcomingAppointments.flatMap((room) =>
      room.appointments.map((appointment) => ({
        ...appointment,
        roomName: room.name,
      }))
    );

    return [...allAppointments]
      .filter((appointment) => parseDate(appointment.startTime).getTime() >= now)
      .sort(
        (a, b) =>
          parseDate(a.startTime).getTime() - parseDate(b.startTime).getTime()
      )[0];
  }, [roomsWithUpcomingAppointments]);

  const recentNotifications = useMemo(
    () => notifications.slice(0, 3),
    [notifications]
  );

  const roomLoadChart = useMemo(() => {
    const rows = roomsWithSchedules
      .map((room) => ({
        id: room.id,
        name: room.name,
        appointmentsCount: room.appointments.length,
        status: room.status,
        appointments: room.appointments,
      }))
      .filter((room) => room.appointmentsCount > 0)
      .sort((a, b) => {
        if (b.appointmentsCount !== a.appointmentsCount) {
          return b.appointmentsCount - a.appointmentsCount;
        }

        return a.name.localeCompare(b.name);
      });

    const maxAppointments = Math.max(
      ...rows.map((room) => room.appointmentsCount),
      1
    );

    return rows.map((room) => ({
      ...room,
      barWidth: `${Math.max((room.appointmentsCount / maxAppointments) * 100, 12)}%`,
    }));
  }, [roomsWithSchedules]);

  const roomNameById = useMemo(
    () => new Map(rooms.map((room) => [room.id, room.name])),
    [rooms]
  );

  const formatDashboardNotificationMessage = useCallback(
    (message: string) => {
      let formatted = message;

      roomNameById.forEach((roomName, roomId) => {
        formatted = formatted.replaceAll(roomId, roomName);
      });

      return formatted;
    },
    [roomNameById]
  );

  const toggleRoomCollapse = useCallback(
    (roomId: string, defaultExpanded: boolean) => {
      setRoomCollapseState((current) => ({
        ...current,
        [roomId]: !(current[roomId] ?? defaultExpanded),
      }));
    },
    []
  );

  const summaryCards: SummaryCard[] = [
    {
      label: "Rooms with Bookings",
      value: roomsWithAppointmentsCount,
      tone: "emerald",
    },
    {
      label: "Total Events",
      value: totalUpcomingAppointments,
      tone: "slate",
    },
    {
      label: "Next Event",
      value: nextUpcomingAppointment
        ? formatShortTime(nextUpcomingAppointment.startTime)
        : "None",
      tone: "amber",
    },
    {
      label: "Available Now",
      value: availableRoomsCount,
      tone: "sky",
    },
  ];

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-white to-slate-100 px-3 py-6 text-slate-900 sm:px-4 lg:px-6 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100">
      <div className="mx-auto w-full max-w-none space-y-6 2xl:max-w-[1720px]">
        {error && (
          <div className="rounded-none border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
          <Card className="h-fit self-start overflow-hidden rounded-none border border-slate-200/80 bg-white/90 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
            <CardContent className="p-0">
              <div className="border-b border-slate-200/80 bg-slate-50/90 px-6 py-5 sm:px-7 dark:border-slate-700 dark:bg-slate-950/35">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
                      Upcoming Events by Room
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Expand a room to reveal its upcoming events
                    </p>
                  </div>

                  <span className="inline-flex shrink-0 items-center rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
                    {totalUpcomingAppointments} upcoming events
                  </span>
                </div>
              </div>

              <div className="p-4 sm:p-6">
                {loading && rooms.length === 0 ? (
                  <EmptyState
                    icon={CalendarClock}
                    title="Loading rooms"
                    description="Building the room cards and upcoming event lists."
                    className="rounded-[28px] border-slate-200 bg-slate-50/90 py-16 shadow-sm dark:border-slate-700 dark:bg-slate-900/80"
                  />
                ) : roomsWithSchedules.length === 0 ? (
                  <EmptyState
                    icon={Sparkles}
                    title="No rooms yet"
                    description="Add rooms first, then their upcoming appointments will appear under each room."
                    className="rounded-[28px] border-slate-200 bg-slate-50/90 py-16 shadow-sm dark:border-slate-700 dark:bg-slate-900/80"
                  />
                ) : (
                  <div className="space-y-4">
                    {roomLoadChart.length === 0 ? (
                      <EmptyState
                        icon={Sparkles}
                        title="No upcoming appointments to chart yet"
                        description="Upcoming appointments will appear here once rooms are booked."
                        className="bg-slate-50/80 py-6 dark:bg-slate-800/55"
                      />
                    ) : (
                      <div className="max-h-[46rem] space-y-3 overflow-y-auto pr-1 overscroll-contain">
                        {roomLoadChart.map((room, index) => {
                          const toneClass =
                            index % 3 === 0
                              ? "from-sky-500 to-cyan-400"
                              : index % 3 === 1
                                ? "from-emerald-500 to-teal-400"
                                : "from-amber-500 to-orange-400";
                          const isExpanded =
                            roomCollapseState[room.id] ?? index === 0;

                          return (
                            <div
                              key={room.id}
                              className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 shadow-sm dark:border-slate-700 dark:bg-slate-900/85"
                            >
                              <button
                                type="button"
                                onClick={() => toggleRoomCollapse(room.id, index === 0)}
                                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6"
                                aria-expanded={isExpanded}
                              >
                                <div className="min-w-0 flex-1 space-y-2">
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">
                                        {room.name}
                                      </p>
                                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                        {room.status} room
                                      </p>
                                    </div>

                                    <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                                      {room.appointmentsCount} appointment
                                      {room.appointmentsCount === 1 ? "" : "s"}
                                    </span>
                                  </div>

                                  <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                    <div
                                      className={`h-full rounded-full bg-gradient-to-r ${toneClass} transition-all duration-500`}
                                      style={{ width: room.barWidth }}
                                    />
                                  </div>
                                </div>

                                <ChevronDown
                                  className={`size-5 shrink-0 text-slate-400 transition-transform duration-200 dark:text-slate-500 ${
                                    isExpanded ? "rotate-180" : ""
                                  }`}
                                />
                              </button>

                              {isExpanded && (
                                <div className="border-t border-slate-200/80 bg-slate-50/80 px-5 py-4 sm:px-6 dark:border-slate-700 dark:bg-slate-950/35">
                                  {room.appointments.length > 0 ? (
                                    <div className="relative pl-6">
                                      <span className="pointer-events-none absolute left-2 top-0 bottom-0 w-px bg-gradient-to-b from-sky-200/80 via-slate-200 to-emerald-200/80 dark:from-sky-500/30 dark:via-slate-700 dark:to-emerald-500/30" />
                                      {room.appointments.map((appointment, apptIndex) => (
                                        <div
                                          key={appointment.id}
                                          className="relative pb-4 last:pb-0"
                                        >
                                          <span
                                            className={`pointer-events-none absolute left-2 top-6 h-px w-4 -translate-y-1/2 ${
                                              apptIndex % 2 === 0
                                                ? "bg-sky-300/80 dark:bg-sky-400/40"
                                                : "bg-emerald-300/80 dark:bg-emerald-400/40"
                                            }`}
                                          />
                                          <span
                                            className={`pointer-events-none absolute left-2 top-6 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-slate-50 dark:ring-slate-950 ${
                                              apptIndex % 2 === 0
                                                ? "bg-sky-500 dark:bg-sky-400"
                                                : "bg-emerald-500 dark:bg-emerald-400"
                                            }`}
                                          />

                                            <div
                                              className={`rounded-2xl border border-white/50 bg-white/35 px-4 py-3 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.4)] backdrop-blur-md dark:border-white/10 dark:bg-slate-950/35 dark:shadow-[0_10px_30px_-20px_rgba(0,0,0,0.6)] ${
                                                apptIndex % 2 === 0
                                                  ? "border-sky-200 dark:border-sky-500/30"
                                                  : "border-emerald-200 dark:border-emerald-500/30"
                                              }`}
                                            >
                                              <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                                    Event {apptIndex + 1}
                                                  </p>
                                                  <h4 className="mt-1 truncate text-sm font-semibold text-slate-950 dark:text-slate-50">
                                                    {appointment.title}
                                                  </h4>
                                                </div>
                                                <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
                                                  {formatShortTime(appointment.startTime)}
                                                </span>
                                              </div>

                                              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                                <span className="inline-flex items-center gap-1.5">
                                                  <Clock3 className="size-3.5" />
                                                  {formatShortTime(appointment.startTime)} -{" "}
                                                  {formatShortTime(appointment.endTime)}
                                                </span>
                                                <span className="inline-flex items-center gap-1.5">
                                                  <DoorOpen className="size-3.5" />
                                                  {room.name}
                                                </span>
                                              </div>

                                              {appointment.description?.trim() && (
                                                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                                                  {appointment.description}
                                                </p>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                  ) : (
                                    <div className="relative pl-6">
                                      <span className="pointer-events-none absolute left-2 top-0 bottom-0 w-px bg-gradient-to-b from-sky-200/80 via-slate-200 to-emerald-200/80 dark:from-sky-500/30 dark:via-slate-700 dark:to-emerald-500/30" />
                                      <div className="relative rounded-2xl border border-white/40 bg-white/25 px-4 py-4 text-sm text-slate-500 shadow-[0_10px_30px_-22px_rgba(15,23,42,0.35)] backdrop-blur-md dark:border-white/10 dark:bg-slate-950/30 dark:text-slate-400">
                                        No upcoming appointments
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="overflow-hidden rounded-none border border-slate-200 bg-white/90 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
              <CardContent className="p-0">
                <div className="border-b border-slate-200/80 px-6 py-5 dark:border-slate-700 sm:px-7">
                  <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">
                    Bookings and Rooms
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3 p-4 sm:p-5">
                  {summaryCards.map((item) => (
                    <MetricCard key={item.label} label={item.label} value={item.value} tone={item.tone} />
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="overflow-hidden rounded-none border border-slate-200 bg-white/90 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
              <CardContent className="p-0">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-6 py-5 dark:border-slate-700 sm:px-7">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">
                      Recent Notifications
                    </h2>
                  </div>
                  <Bell className="size-5 text-slate-400 dark:text-slate-500" />
                </div>

                <div className="p-4 sm:p-5">
                  {loading && notifications.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Loading recent notifications...
                    </p>
                  ) : recentNotifications.length === 0 ? (
                    <EmptyState
                      icon={Bell}
                      title="No recent notifications yet"
                      description="Recent room and appointment activity will show up here."
                      className="bg-slate-50/80 py-6 dark:bg-slate-800/55"
                    />
                  ) : (
                    <div className="space-y-3">
                      {recentNotifications.map((notification) => (
                        <div
                          key={notification.id}
                          className="flex gap-3 rounded-none border border-slate-200/90 bg-slate-50/80 px-4 py-4 dark:border-slate-700 dark:bg-slate-800/60"
                        >
                          <div
                            className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-none border text-[10px] font-semibold uppercase tracking-[0.18em] ${getNotificationTone(
                              notification.eventKind
                            )}`}
                          >
                            {notification.eventKind.slice(0, 1)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-medium text-slate-950 dark:text-slate-50">
                                {formatDashboardNotificationMessage(
                                  notification.message
                                )}
                              </p>
                              <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
                                {formatTimestamp(notification.createdAt)}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex rounded-none border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${getNotificationTone(
                                  notification.eventKind
                                )}`}
                              >
                                {notification.eventKind}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-none bg-white px-2.5 py-1 text-[10px] font-medium text-slate-500 dark:bg-slate-900 dark:text-slate-300">
                                {notification.isRead ? "Read" : "Unread"}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-end">
                    <Link
                      to="/notifications"
                      className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      View all notifications
                      <ArrowRight className="size-4" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
