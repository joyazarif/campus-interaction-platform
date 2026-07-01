import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock3,
  MapPin,
  Package,
  Users,
} from "lucide-react";

import PageHeaderCard from "@/components/layout/PageHeaderCard";
import { Button } from "@/components/ui/button";
import { socket } from "@/lib/socket";
import {
  getRooms,
  type Room,
} from "@/lib/rooms";
import {
  getAppointments,
  type Appointment,
} from "@/lib/appointments";

const parseDate = (value: string) => {
  const direct = new Date(value);

  if (!Number.isNaN(direct.getTime())) {
    return direct;
  }

  const numeric = new Date(Number(value));
  return numeric;
};

const formatDate = (value: string) =>
  parseDate(value).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const formatTime = (value: string) =>
  parseDate(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const formatDateTimeRange = (start: string, end: string) =>
  `${formatDate(start)} • ${formatTime(start)} - ${formatTime(end)}`;

const getAppointmentState = (appointment: Appointment) => {
  const now = Date.now();
  const start = parseDate(appointment.start).getTime();
  const end = parseDate(appointment.end).getTime();

  if (now >= start && now < end) {
    return "current";
  }

  if (start > now) {
    return "upcoming";
  }

  return "past";
};

const getStatusLabel = (status: string) =>
  status === "AVAILABLE"
    ? "Available"
    : status === "OCCUPIED"
      ? "Occupied"
      : status;

const getRoomTone = (status: string) => {
  if (status === "AVAILABLE") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200";
  }

  if (status === "OCCUPIED") {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200";
  }

  return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
};

const getAppointmentTone = (state: "current" | "upcoming" | "past") => {
  if (state === "current") {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200";
  }

  if (state === "upcoming") {
    return "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200";
  }

  return "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
};

export default function RoomDetails() {
  const { roomId = "" } = useParams();
  const [room, setRoom] = useState<Room | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!roomId) {
        setError("Room not found.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const [roomsResponse, appointmentsResponse] = await Promise.all([
          getRooms(),
          getAppointments(roomId),
        ]);
        const data = roomsResponse.find((item) => item.id === roomId) ?? null;

        if (!cancelled) {
          if (!data) {
            setRoom(null);
            setAppointments([]);
            setError("Room not found.");
          } else {
            setRoom(data);
            setAppointments(appointmentsResponse.appointments);
          }
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load room details.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  useEffect(() => {
    if (!roomId) {
      return;
    }

    const refresh = () => {
      void Promise.all([getRooms(), getAppointments(roomId)])
        .then(([roomsResponse, appointmentsResponse]) => {
          const data = roomsResponse.find((item) => item.id === roomId) ?? null;
          setRoom(data);
          setAppointments(appointmentsResponse.appointments);
          setError(data ? "" : "Room not found.");
        })
        .catch(() => {
          setError("Failed to load room details.");
        });
    };

    socket.on("room-updated", refresh);
    socket.on("room-deleted", refresh);
    socket.on("room-status-changed", refresh);
    socket.on("appointment-created", refresh);
    socket.on("appointment-updated", refresh);
    socket.on("appointment-deleted", refresh);

    return () => {
      socket.off("room-updated", refresh);
      socket.off("room-deleted", refresh);
      socket.off("room-status-changed", refresh);
      socket.off("appointment-created", refresh);
      socket.off("appointment-updated", refresh);
      socket.off("appointment-deleted", refresh);
    };
  }, [roomId]);

  const appointmentGroups = useMemo(() => {
    const sortedAppointments = [...appointments].sort(
      (a, b) => parseDate(a.start).getTime() - parseDate(b.start).getTime()
    );

    return {
      current: sortedAppointments.filter(
        (appointment) => getAppointmentState(appointment) === "current"
      ),
      upcoming: sortedAppointments.filter(
        (appointment) => getAppointmentState(appointment) === "upcoming"
      ),
      past: sortedAppointments.filter(
        (appointment) => getAppointmentState(appointment) === "past"
      ),
    };
  }, [appointments]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-white to-slate-100 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100">
      <div className="mx-auto w-full max-w-6xl px-3 py-8 sm:px-4 lg:px-6">
        <div className="mb-6">
          <Button asChild type="button" variant="outline" className="rounded-full">
            <Link to="/rooms">
              <ArrowLeft className="size-4" />
              Back to rooms
            </Link>
          </Button>
        </div>

        {loading ? (
          <div className="grid min-h-[50vh] place-items-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading room details...
            </p>
          </div>
        ) : error || !room ? (
          <div className="rounded-none border border-dashed border-slate-300 bg-white/80 px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900/60">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-none bg-slate-100 dark:bg-slate-800">
              <Building2 className="size-6 text-slate-500 dark:text-slate-300" />
            </div>
            <h1 className="text-2xl font-semibold">Room not available</h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {error || "We couldn't find that room."}
            </p>
          </div>
        ) : (
          <>
            <PageHeaderCard
              icon={Building2}
              eyebrow="Room Details"
              title={room.name}
              variant="management"
              metrics={[
                { label: "capacity", value: room.capacity },
                { label: "equipment", value: room.equipments.length, tone: "sky" },
                { label: "all bookings", value: appointments.length },
                {
                  label: "current",
                  value: appointmentGroups.current.length,
                  tone: "amber",
                },
                {
                  label: "upcoming",
                  value: appointmentGroups.upcoming.length,
                  tone: "emerald",
                },
              ]}
            />

            <section className="mt-8 space-y-6">
              <div className="rounded-none border border-slate-200 bg-white/85 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/65">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] ${getRoomTone(
                      room.status
                    )}`}
                  >
                    {getStatusLabel(room.status)}
                  </span>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-none border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                    <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                      <MapPin className="size-4" />
                      <span className="text-sm font-medium">Location</span>
                    </div>
                    <p className="mt-2 text-base font-semibold text-slate-950 dark:text-slate-50">
                      {room.location}
                    </p>
                  </div>

                  <div className="rounded-none border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                    <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                      <Users className="size-4" />
                      <span className="text-sm font-medium">Capacity</span>
                    </div>
                    <p className="mt-2 text-base font-semibold text-slate-950 dark:text-slate-50">
                      {room.capacity} seats
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                    <Package className="size-4" />
                    <span className="text-sm font-medium">Equipment</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {room.equipments.length > 0 ? (
                      room.equipments.map((equipment) => (
                        <span
                          key={equipment.id}
                          className="rounded-none border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          {equipment.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-slate-500 dark:text-slate-400">
                        No equipment listed for this room.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-8 grid gap-6 lg:grid-cols-2">
              {(
                [
              {
                key: "current",
                title: "Current appointments",
                items: appointmentGroups.current,
              },
              {
                key: "upcoming",
                title: "Upcoming appointments",
                items: appointmentGroups.upcoming,
              },
              {
                key: "past",
                title: "Past appointments",
                items: appointmentGroups.past,
              },
            ] as const
              ).map((group) => (
                <div
                  key={group.key}
                  className="rounded-none border border-slate-200 bg-white/85 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/65"
                >
                  <h2 className="text-xl font-semibold">{group.title}</h2>

                  <div className="mt-5 space-y-4">
                    {group.items.length === 0 ? (
                      <div className="rounded-none border border-dashed border-slate-300 bg-slate-50/80 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
                        No {group.key} appointments for this room.
                      </div>
                    ) : (
                      group.items.map((appointment) => {
                        const state = getAppointmentState(appointment);
                        const participantCount = appointment.participants.length;

                        return (
                          <article
                            key={appointment.id}
                          className="rounded-none border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/60"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="text-base font-semibold text-slate-950 dark:text-slate-50">
                                  {appointment.title}
                                </h3>
                                <p className="mt-2 flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                                  <CalendarDays className="mt-0.5 size-4 shrink-0" />
                                  <span>{formatDateTimeRange(appointment.start, appointment.end)}</span>
                                </p>
                              </div>
                              <span
                                className={`inline-flex shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${getAppointmentTone(
                                  state
                                )}`}
                              >
                                {state}
                              </span>
                            </div>

                            {appointment.description ? (
                              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                                {appointment.description}
                              </p>
                            ) : null}

                            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                              <span className="inline-flex items-center gap-1.5">
                                <Clock3 className="size-4" />
                                {formatTime(appointment.start)} - {formatTime(appointment.end)}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <Users className="size-4" />
                                {participantCount} participant
                                {participantCount === 1 ? "" : "s"}
                              </span>
                            </div>

                            {participantCount > 0 ? (
                              <div className="mt-4 flex flex-wrap gap-2">
                                {appointment.participants.map((participant) => (
                                  <span
                                    key={participant.userId}
                                    className="rounded-none bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                  >
                                    {participant.user.name}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </article>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
