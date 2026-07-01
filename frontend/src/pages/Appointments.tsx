import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  createAppointment,
  updateAppointment,
  getAppointments,
  deleteAppointment,
  type Appointment,
} from "@/lib/appointments";
import {
  AppointmentForm,
  type AppointmentFormValues,
} from "@/components/appointment-form";
import FilterTabs from "@/components/shared/FilterTabs";
import PageHeaderCard from "@/components/layout/PageHeaderCard";
import ModalCard from "@/components/shared/ModalCard";
import ConfirmModal from "@/components/shared/ConfirmModal";
import { Button } from "@/components/ui/button";
import { socket } from "@/lib/socket";
import {
  CalendarDays,
  Clock3,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const parseDate = (value: string) => {
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  return new Date(Number(value));
};

const formatTime = (value: string) =>
  parseDate(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const formatRange = (start: string, end: string) =>
  `${formatTime(start)} - ${formatTime(end)}`;

const toInputDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const toInputTime = (date: Date) =>
  `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes()
  ).padStart(2, "0")}`;

const formatDayHeading = (dayKey: string) =>
  new Date(`${dayKey}T00:00:00`).toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

const getDayBadge = (dayKey: string) => {
  const day = new Date(`${dayKey}T00:00:00`);
  day.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diff = Math.round((day.getTime() - today.getTime()) / DAY_MS);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return day.toLocaleDateString([], { weekday: "short" });
};

const getAppointmentStatus = (appointment: Appointment) => {
  const now = Date.now();
  const start = parseDate(appointment.start).getTime();
  const end = parseDate(appointment.end).getTime();

  if (now > end) return "Completed";
  if (now >= start) return "In Progress";
  return "Upcoming";
};

const isPastAppointment = (appointment: Appointment) =>
  parseDate(appointment.end).getTime() < Date.now();

const getStatusClasses = (status: string) => {
  if (status === "In Progress") {
    return "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200";
  }
  if (status === "Completed") {
    return "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200";
  }
  return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200";
};

const calendarAccents = [
  {
    border: "#1a73e8",
    background: "rgba(26, 115, 232, 0.10)",
    dot: "#1a73e8",
  },
  {
    border: "#34a853",
    background: "rgba(52, 168, 83, 0.10)",
    dot: "#34a853",
  },
  {
    border: "#fbbc04",
    background: "rgba(251, 188, 4, 0.14)",
    dot: "#fbbc04",
  },
  {
    border: "#ea4335",
    background: "rgba(234, 67, 53, 0.10)",
    dot: "#ea4335",
  },
  {
    border: "#a142f4",
    background: "rgba(161, 66, 244, 0.10)",
    dot: "#a142f4",
  },
  {
    border: "#00acc1",
    background: "rgba(0, 172, 193, 0.10)",
    dot: "#00acc1",
  },
] as const;

const getCalendarAccent = (value: string) => {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return calendarAccents[hash % calendarAccents.length];
};

type AppointmentFilter = "today" | "upcoming" | "past";
type AppointmentViewMode = "list" | "calendar";
type CalendarPopoverState = {
  appointment: Appointment;
  left: number;
  top: number;
};

export default function Appointments() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [activeFilter, setActiveFilter] = useState<AppointmentFilter>("today");
  const [viewMode, setViewMode] = useState<AppointmentViewMode>("list");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [calendarPopover, setCalendarPopover] =
    useState<CalendarPopoverState | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [appointmentToDelete, setAppointmentToDelete] = useState<string | null>(
    null
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadAppointments = useCallback(async () => {
    const data = await getAppointments();
    setAppointments(data.appointments);
  }, []);

  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    const queueRefresh = () => {
      void loadAppointments();
    };

    socket.on("appointment-created", queueRefresh);
    socket.on("appointment-updated", queueRefresh);
    socket.on("appointment-deleted", queueRefresh);
    socket.on("room-updated", queueRefresh);
    socket.on("room-status-changed", queueRefresh);

    return () => {
      socket.off("appointment-created", queueRefresh);
      socket.off("appointment-updated", queueRefresh);
      socket.off("appointment-deleted", queueRefresh);
      socket.off("room-updated", queueRefresh);
      socket.off("room-status-changed", queueRefresh);
    };
  }, [loadAppointments]);

  const closeFormModal = () => {
    setOpen(false);
    setEditing(null);
  };

  const openCreateModal = () => {
    setEditing(null);
    setOpen(true);
  };

  const closeDeleteModal = () => {
    setConfirmOpen(false);
    setAppointmentToDelete(null);
    setDeleteError(null);
  };

  const handleCreate = async (values: AppointmentFormValues) => {
    const { date, start, end, title, description, roomId, participantIds } = values;

    const startDate = new Date(date);
    const [startHour, startMinute] = start.split(":");
    startDate.setHours(Number(startHour), Number(startMinute));

    const endDate = new Date(date);
    const [endHour, endMinute] = end.split(":");
    endDate.setHours(Number(endHour), Number(endMinute));

    const payload = {
      title,
      description,
      roomId,
      start: startDate.getTime().toString(),
      end: endDate.getTime().toString(),
      participantIds,
    };

    if (editing) {
      await updateAppointment(editing.id, payload);
      setEditing(null);
    } else {
      await createAppointment(payload);
    }

    await loadAppointments();
    setOpen(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAppointment(id);
      await loadAppointments();
      return true;
    } catch (err: unknown) {
      let message = "Failed to delete appointment";
      if (typeof err === "object" && err !== null) {
        const e = err as {
          response?: { errors?: { message?: string }[] };
          message?: string;
        };
        message = e?.response?.errors?.[0]?.message || e?.message || message;
      }
      setDeleteError(message);
      return false;
    }
  };

  const confirmDelete = async () => {
    if (!appointmentToDelete) return;

    setDeleteError(null);
    const deleted = await handleDelete(appointmentToDelete);
    if (deleted) {
      closeDeleteModal();
    }
  };

  const editingInitialValues = editing
    ? {
        title: editing.title,
        description: editing.description ?? "",
        roomId: editing.room.id,
        date: toInputDate(parseDate(editing.start)),
        start: toInputTime(parseDate(editing.start)),
        end: toInputTime(parseDate(editing.end)),
        participantIds: editing.participants.map((participant) => participant.userId),
      }
    : undefined;

  const sortedAppointments = useMemo(
    () =>
      [...appointments].sort(
        (a, b) => parseDate(a.start).getTime() - parseDate(b.start).getTime()
      ),
    [appointments]
  );

  const filterCounts = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = todayStart.getTime() + DAY_MS;

    const today = appointments.filter((appointment) => {
      const start = parseDate(appointment.start).getTime();
      return start >= todayStart.getTime() && start < tomorrowStart;
    }).length;

    const upcoming = appointments.filter(
      (appointment) => parseDate(appointment.start).getTime() >= tomorrowStart
    ).length;

    const past = appointments.filter(
      (appointment) => parseDate(appointment.end).getTime() < todayStart.getTime()
    ).length;

    return { today, upcoming, past };
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = todayStart.getTime() + DAY_MS;

    if (activeFilter === "today") {
      return sortedAppointments.filter((appointment) => {
        const start = parseDate(appointment.start).getTime();
        return start >= todayStart.getTime() && start < tomorrowStart;
      });
    }

    if (activeFilter === "upcoming") {
      return sortedAppointments.filter(
        (appointment) => parseDate(appointment.start).getTime() >= tomorrowStart
      );
    }

    return [...sortedAppointments]
      .filter((appointment) => parseDate(appointment.end).getTime() < todayStart.getTime())
      .sort((a, b) => parseDate(b.start).getTime() - parseDate(a.start).getTime());
  }, [activeFilter, sortedAppointments]);

  const calendarMonthLabel = useMemo(
    () =>
      calendarMonth.toLocaleDateString([], {
        month: "long",
        year: "numeric",
      }),
    [calendarMonth]
  );

  const calendarGrid = useMemo(() => {
    const monthStart = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth(),
      1
    );
    const monthEnd = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth() + 1,
      0
    );
    const startOffset = monthStart.getDay();
    const daysInMonth = monthEnd.getDate();
    const cells: Array<Date | null> = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
    }

    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    return cells;
  }, [calendarMonth]);

  const calendarAppointments = useMemo(() => {
    return appointments
      .filter((appointment) => {
        const start = parseDate(appointment.start);
        return (
          start.getFullYear() === calendarMonth.getFullYear() &&
          start.getMonth() === calendarMonth.getMonth()
        );
      })
      .sort((a, b) => parseDate(a.start).getTime() - parseDate(b.start).getTime());
  }, [appointments, calendarMonth]);

  const appointmentsByCalendarDay = useMemo(() => {
    return calendarAppointments.reduce((acc, appointment) => {
      const dayKey = toInputDate(parseDate(appointment.start));
      (acc[dayKey] ??= []).push(appointment);
      return acc;
    }, {} as Record<string, Appointment[]>);
  }, [calendarAppointments]);

  const goToPreviousMonth = () => {
    setCalendarMonth(
      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
    );
  };

  const goToNextMonth = () => {
    setCalendarMonth(
      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
    );
  };

  const hideCalendarPopover = (appointmentId?: string) => {
    setCalendarPopover((current) => {
      if (!current) return null;
      if (appointmentId && current.appointment.id !== appointmentId) {
        return current;
      }
      return null;
    });
  };

  const showCalendarPopover = (
    appointment: Appointment,
    target: HTMLElement
  ) => {
    const rect = target.getBoundingClientRect();
    const popoverWidth = 320;
    const popoverHeight = 280;
    const padding = 12;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const placement: "top" | "bottom" =
      spaceBelow < popoverHeight && spaceAbove > spaceBelow ? "top" : "bottom";
    const left = Math.min(
      Math.max(rect.left + rect.width / 2 - popoverWidth / 2, padding),
      window.innerWidth - popoverWidth - padding
    );
    const top =
      placement === "bottom"
        ? rect.bottom + 10
        : Math.max(rect.top - popoverHeight - 10, padding);

    setCalendarPopover({
      appointment,
      left,
      top,
    });
  };

  const groupedByDay = useMemo(
    () =>
      filteredAppointments.reduce((acc, appointment) => {
        const dayKey = toInputDate(parseDate(appointment.start));
        (acc[dayKey] ??= []).push(appointment);
        return acc;
      }, {} as Record<string, Appointment[]>),
    [filteredAppointments]
  );

  const dayEntries = useMemo(
    () => {
      const entries = Object.entries(groupedByDay);

      if (activeFilter === "past") {
        return entries.sort(
          (a, b) =>
            new Date(`${b[0]}T00:00:00`).getTime() -
            new Date(`${a[0]}T00:00:00`).getTime()
        );
      }

      return entries.sort(
        (a, b) =>
          new Date(`${a[0]}T00:00:00`).getTime() -
          new Date(`${b[0]}T00:00:00`).getTime()
      );
    },
    [activeFilter, groupedByDay]
  );

  const metrics = useMemo(() => {
    const now = Date.now();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weekEnd = today.getTime() + 7 * DAY_MS;
    const upcoming = appointments.filter(
      (appointment) => parseDate(appointment.end).getTime() >= now
    );
    const thisWeek = appointments.filter((appointment) => {
      const start = parseDate(appointment.start).getTime();
      return start >= today.getTime() && start < weekEnd;
    });
    const next = [...upcoming].sort(
      (a, b) => parseDate(a.start).getTime() - parseDate(b.start).getTime()
    )[0];

    return {
      total: appointments.length,
      upcoming: upcoming.length,
      thisWeek: thisWeek.length,
      rooms: new Set(appointments.map((appointment) => appointment.room.id)).size,
      next,
    };
  }, [appointments]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-white to-slate-100 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100">
      <div className="mx-auto w-full max-w-6xl px-3 py-8 sm:px-4 lg:px-6">
        <PageHeaderCard
          icon={CalendarDays}
          eyebrow="Campus Schedule"
          title="Appointments"
          action={
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-11 rounded-[22px] bg-slate-900 px-5 text-white hover:bg-slate-800 dark:bg-sky-400 dark:text-slate-900 dark:hover:bg-sky-300"
            >
              <Plus className="size-4" />
              New Appointment
            </Button>
          }
          metrics={[
            { label: "Total", value: metrics.total },
            { label: "Upcoming", value: metrics.upcoming, tone: "emerald" },
            { label: "Next 7 Days", value: metrics.thisWeek, tone: "sky" },
            { label: "Rooms", value: metrics.rooms, tone: "amber" },
            {
              label: "Next",
              value: metrics.next
                ? `${formatTime(metrics.next.start)} · ${metrics.next.room.name}`
                : "No upcoming",
              tone: "sky",
            },
          ]}
        />

        <section className="mt-8 rounded-none border border-slate-200 bg-white/80 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900/60">

          {open && (
            <ModalCard
              open={open}
              onClose={closeFormModal}
              maxWidth="max-w-2xl"
              className="max-h-[calc(100vh-2rem)] overflow-hidden"
              align="start"
            >
              <div className="flex max-h-[calc(100vh-2rem)] flex-col">
                <div className="shrink-0 border-b border-slate-200 px-6 py-5 dark:border-slate-700">
                  <h2 className="text-xl font-semibold">
                    {editing ? "Edit Appointment" : "Create Appointment"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {editing
                      ? "Update details and save the changes."
                      : "Add a new event with room and timing details."}
                  </p>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-5">
                  <AppointmentForm
                    initialValues={editingInitialValues}
                    onSubmit={handleCreate}
                    onCancel={closeFormModal}
                  />
                </div>
              </div>
            </ModalCard>
          )}

          <ConfirmModal
            open={confirmOpen}
            onClose={closeDeleteModal}
            onConfirm={confirmDelete}
            title="Delete appointment?"
            description="This action cannot be undone."
            confirmLabel="Delete"
            loadingLabel="Deleting..."
            error={deleteError}
          />

          <div className="mb-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setViewMode((current) => (current === "list" ? "calendar" : "list"))
              }
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
                viewMode === "calendar"
                  ? "border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-900"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              <CalendarDays className="size-4" />
              {viewMode === "calendar" ? "List View" : "Month Calendar"}
            </button>

            {viewMode === "list" && (
              <FilterTabs
                options={[
                  { id: "today", label: "Today" },
                  { id: "upcoming", label: "Upcoming" },
                  { id: "past", label: "Past" },
                ]}
                value={activeFilter}
                onChange={setActiveFilter}
                badgeById={filterCounts}
              />
            )}
          </div>

          {viewMode === "calendar" ? (
            <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white px-4 py-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">
                    Month Calendar
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
                    {calendarMonthLabel}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={goToPreviousMonth}
                    className="h-9 rounded-full border-slate-300 bg-white px-3 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-slate-800"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const now = new Date();
                      setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    }}
                    className="h-9 rounded-full border-slate-300 bg-white px-3 text-sm shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-slate-800"
                  >
                    Today
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={goToNextMonth}
                    className="h-9 rounded-full border-slate-300 bg-white px-3 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-slate-800"
                    aria-label="Next month"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-7 border-t border-l border-slate-200 dark:border-slate-700">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div
                    key={day}
                    className="border-r border-b border-slate-200 bg-slate-50 px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-400"
                  >
                    {day}
                  </div>
                ))}

                {calendarGrid.map((date, index) => {
                  if (!date) {
                    return (
                      <div
                        key={`empty-${index}`}
                        className="min-h-[150px] border-r border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                      />
                    );
                  }

                  const dayKey = toInputDate(date);
                  const items = appointmentsByCalendarDay[dayKey] ?? [];
                  const isToday = toInputDate(date) === toInputDate(new Date());

                  return (
                    <div
                      key={dayKey}
                      className={`min-h-[150px] border-r border-b border-slate-200 bg-white p-2.5 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-900/80 ${
                        isToday ? "bg-sky-50/70 dark:bg-sky-500/10" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold ${
                            isToday
                              ? "bg-sky-500 text-white shadow-sm"
                              : "text-slate-950 dark:text-slate-100"
                          }`}
                        >
                          {date.getDate()}
                        </span>
                        {items.length > 0 && (
                          <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                            {items.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 space-y-1.5">
                        {items.slice(0, 4).map((appointment) => {
                          const status = getAppointmentStatus(appointment);
                          const accent = getCalendarAccent(appointment.room.id);
                          const past = isPastAppointment(appointment);

                          return (
                            <button
                              key={appointment.id}
                              type="button"
                              onMouseEnter={(event) =>
                                showCalendarPopover(appointment, event.currentTarget)
                              }
                              onMouseLeave={() =>
                                hideCalendarPopover(appointment.id)
                              }
                              onFocus={(event) =>
                                showCalendarPopover(appointment, event.currentTarget)
                              }
                              onBlur={() => hideCalendarPopover(appointment.id)}
                              className={`group relative w-full rounded-xl border px-2.5 py-2 text-left text-xs shadow-sm transition hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-sky-400 dark:border-slate-700 ${
                                past
                                  ? "border-slate-300 bg-slate-100/90 opacity-80 dark:border-slate-600 dark:bg-slate-800/80"
                                  : "border-slate-200"
                              }`}
                              style={{
                                backgroundColor: past
                                  ? undefined
                                  : accent.background,
                                borderLeftWidth: "4px",
                                borderLeftColor: past ? "#94a3b8" : accent.border,
                              }}
                            >
                              <div className="flex items-start gap-2">
                                <span
                                  className="mt-1 size-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: past ? "#94a3b8" : accent.dot }}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <p
                                      className={`truncate font-medium ${
                                        past
                                          ? "text-slate-500 line-through decoration-2 decoration-slate-400 dark:text-slate-300 dark:decoration-slate-500"
                                          : "text-slate-950 dark:text-slate-50"
                                      }`}
                                    >
                                      {appointment.title}
                                    </p>
                                    <span
                                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] ${
                                        past
                                          ? "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                                          : "bg-white/80 text-slate-500 dark:bg-slate-950/80 dark:text-slate-300"
                                      }`}
                                    >
                                      {status}
                                    </span>
                                  </div>
                                  <p
                                    className={`mt-0.5 text-[11px] ${
                                      past
                                        ? "text-slate-500 line-through decoration-slate-400 dark:text-slate-300 dark:decoration-slate-500"
                                        : "text-slate-600 dark:text-slate-300"
                                    }`}
                                  >
                                    {formatRange(appointment.start, appointment.end)}
                                  </p>
                                  <p
                                    className={`truncate text-[11px] ${
                                      past
                                        ? "text-slate-500 dark:text-slate-400"
                                        : "text-slate-500 dark:text-slate-400"
                                    }`}
                                  >
                                    {appointment.room.name}
                                  </p>
                                </div>
                              </div>
                            </button>
                          );
                        })}

                        {items.length > 3 && (
                          <p className="px-1 text-[11px] font-medium text-sky-600 dark:text-sky-300">
                            +{items.length - 4} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : dayEntries.length === 0 ? (
            <div className="rounded-none border border-dashed border-slate-300 bg-white/80 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/60">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-none bg-slate-100 dark:bg-slate-800">
                <CalendarDays className="size-6 text-slate-500 dark:text-slate-300" />
              </div>
              <h2 className="text-xl font-semibold">
                {activeFilter === "today"
                  ? "No appointments for today"
                  : activeFilter === "upcoming"
                    ? "No upcoming appointments"
                    : "No past appointments"}
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                {activeFilter === "today"
                  ? "Create one now to get your day started."
                  : activeFilter === "upcoming"
                    ? "Future appointments will appear here."
                    : "Completed appointment history will appear here."}
              </p>
              <Button
                type="button"
                onClick={openCreateModal}
                className="mt-5 h-10 rounded-full bg-slate-900 px-5 text-white hover:bg-slate-800 dark:bg-sky-400 dark:text-slate-900 dark:hover:bg-sky-300"
              >
                <Plus className="size-4" />
                Create Appointment
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {dayEntries.map(([dayKey, items]) => (
                <article
                  key={dayKey}
                  className="overflow-hidden rounded-none border border-slate-200 bg-white/85 shadow-sm dark:border-slate-700 dark:bg-slate-900/65"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5 dark:border-slate-700">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {getDayBadge(dayKey)}
                      </p>
                      <h2 className="text-lg font-semibold">
                        {formatDayHeading(dayKey)}
                      </h2>
                    </div>
                    <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">
                      {items.length} {items.length === 1 ? "event" : "events"}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-700">
                    {items.map((appointment) => {
                      const status = getAppointmentStatus(appointment);
                      const past = isPastAppointment(appointment);

                      return (
                        <div
                          key={appointment.id}
                          className="grid gap-4 p-4 sm:grid-cols-[170px_1fr_auto] sm:items-center sm:p-5"
                        >
                          <div
                            className={`rounded-none px-3 py-2 ${
                              past
                                ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
                                : "bg-slate-100 dark:bg-slate-800"
                            }`}
                          >
                            <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              <Clock3 className="size-3.5" />
                              Time
                            </p>
                            <p
                              className={`mt-1 text-sm font-semibold ${
                                past
                                  ? "line-through decoration-2 decoration-slate-400 dark:decoration-slate-500"
                                  : ""
                              }`}
                            >
                              {formatRange(appointment.start, appointment.end)}
                            </p>
                          </div>

                          <div>
                            <h3
                              className={`text-base font-semibold leading-tight sm:text-lg ${
                                past
                                  ? "text-slate-500 line-through decoration-2 decoration-slate-400 dark:text-slate-300 dark:decoration-slate-500"
                                  : ""
                              }`}
                            >
                              {appointment.title}
                            </h3>
                            {appointment.description ? (
                              <p
                                className={`mt-1 text-sm ${
                                  past
                                    ? "text-slate-500 dark:text-slate-400"
                                    : "text-slate-600 dark:text-slate-300"
                                }`}
                              >
                                {appointment.description}
                              </p>
                            ) : (
                              <p
                                className={`mt-1 text-sm ${
                                  past
                                    ? "text-slate-500 dark:text-slate-400"
                                    : "text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                No description provided.
                              </p>
                            )}
                            <p
                              className={`mt-2 inline-flex items-center gap-1.5 text-sm ${
                                past
                                  ? "text-slate-500 dark:text-slate-400"
                                  : "text-slate-600 dark:text-slate-300"
                              }`}
                            >
                              <MapPin className="size-4" />
                              {appointment.room.name}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {appointment.participants.length > 0 ? (
                                appointment.participants.map((participant) => (
                                  <span
                                    key={participant.userId}
                                    className={`rounded-full px-2.5 py-1 text-xs ${
                                      past
                                        ? "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                    }`}
                                  >
                                    {participant.user.name}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  No participants yet
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusClasses(
                                status
                              )}`}
                            >
                              {status}
                            </span>
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditing(appointment);
                                  setOpen(true);
                                }}
                              >
                                <Pencil className="size-3.5" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setAppointmentToDelete(appointment.id);
                                  setConfirmOpen(true);
                                }}
                                className="border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/30"
                              >
                                <Trash2 className="size-3.5" />
                                Delete
                              </Button>
                            </>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
          {calendarPopover &&
            typeof document !== "undefined" &&
            createPortal(
              (() => {
                const past = isPastAppointment(calendarPopover.appointment);

                return (
              <div
                className="pointer-events-none fixed z-50 w-[320px]"
                style={{
                  left: `${calendarPopover.left}px`,
                  top: `${calendarPopover.top}px`,
                }}
              >
                <div
                  className={`rounded-2xl border p-4 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.5)] dark:border-slate-700 dark:bg-slate-900 ${
                    past
                      ? "border-slate-300 bg-slate-100/95 dark:border-slate-600 dark:bg-slate-800/95"
                      : "border-slate-200 bg-white"
                  }`}
                  style={{
                    borderLeftWidth: "5px",
                    borderLeftColor: past
                      ? "#94a3b8"
                      : getCalendarAccent(calendarPopover.appointment.room.id).border,
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                        Appointment
                      </p>
                      <h4
                        className={`mt-1 truncate text-base font-semibold ${
                          past
                            ? "text-slate-500 line-through decoration-2 decoration-slate-400 dark:text-slate-300 dark:decoration-slate-500"
                            : "text-slate-950 dark:text-slate-50"
                        }`}
                      >
                        {calendarPopover.appointment.title}
                      </h4>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                        past
                          ? "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                          : getStatusClasses(
                              getAppointmentStatus(calendarPopover.appointment)
                            )
                      }`}
                    >
                      {past
                        ? "Completed"
                        : getAppointmentStatus(calendarPopover.appointment)}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <Clock3 className="size-4 text-slate-400" />
                      <span
                        className={
                          past
                            ? "line-through decoration-slate-400 dark:decoration-slate-500"
                            : ""
                        }
                      >
                        {formatRange(
                          calendarPopover.appointment.start,
                          calendarPopover.appointment.end
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="size-4 text-slate-400" />
                      <span>{calendarPopover.appointment.room.name}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300">
                      {calendarPopover.appointment.description
                        ? calendarPopover.appointment.description
                        : "No description provided."}
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                      Participants
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {calendarPopover.appointment.participants.length > 0 ? (
                        calendarPopover.appointment.participants
                          .slice(0, 4)
                          .map((participant) => (
                            <span
                              key={participant.userId}
                              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              {participant.user.name}
                            </span>
                          ))
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          No participants yet
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
                );
              })(),
              document.body
            )}
        </section>
      </div>
    </div>
  );
}
