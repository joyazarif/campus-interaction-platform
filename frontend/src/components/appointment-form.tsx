import * as React from "react";
import type { CampusUser } from "@/lib/users";
import { getFreeRooms, getRooms, type Room } from "@/lib/rooms";
import { getUsers } from "@/lib/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Ban, CheckCircle2, Loader2, MapPin, Users } from "lucide-react";

export type AppointmentFormValues = {
  title: string;
  description: string;
  roomId: string;
  date: string;
  start: string;
  end: string;
  participantIds: string[];
};

type AppointmentFormInitialValues = Partial<AppointmentFormValues>;
type AppointmentFormErrors = Partial<Record<keyof AppointmentFormValues, string>> & {
  general?: string;
};

type Props = {
  initialValues?: AppointmentFormInitialValues;
  onSubmit?: (values: AppointmentFormValues) => void | Promise<void>;
  onCancel?: () => void;
};

const DIGITS_ONLY_PATTERN = /^\d+$/;

const buildAppointmentDate = (date: string, time: string) => {
  const parsed = new Date(date);
  const [hour, minute] = time.split(":");

  parsed.setHours(Number(hour), Number(minute), 0, 0);

  return parsed;
};

const toLocalDateInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export function AppointmentForm({ initialValues, onSubmit, onCancel }: Props) {
  const [title, setTitle] = React.useState<string>(initialValues?.title ?? "");
  const [description, setDescription] = React.useState<string>(
    initialValues?.description ?? ""
  );
  const [date, setDate] = React.useState<string>(
    initialValues?.date ?? new Date().toISOString().split("T")[0]
  );
  const [roomId, setRoomId] = React.useState<string>(initialValues?.roomId ?? "");
  const [start, setStart] = React.useState<string>(initialValues?.start ?? "");
  const [end, setEnd] = React.useState<string>(initialValues?.end ?? "");
  const [participantIds, setParticipantIds] = React.useState<string[]>(
    initialValues?.participantIds ?? []
  );
  const [errors, setErrors] = React.useState<AppointmentFormErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [rooms, setRooms] = React.useState<Room[]>([]);
  const [availableRoomIds, setAvailableRoomIds] = React.useState<Set<string> | null>(
    null
  );
  const [isCheckingRooms, setIsCheckingRooms] = React.useState(false);
  const [availabilityError, setAvailabilityError] = React.useState("");
  const [users, setUsers] = React.useState<CampusUser[]>([]);
  const isEditing = Boolean(initialValues);

  React.useEffect(() => {
    getRooms().then(setRooms);
    getUsers().then(setUsers);
  }, []);

  const hasValidTimeWindow = React.useMemo(() => {
    if (!date || !start || !end || start >= end) {
      return false;
    }

    const startTime = buildAppointmentDate(date, start);
    const endTime = buildAppointmentDate(date, end);

    return (
      !Number.isNaN(startTime.getTime()) &&
      !Number.isNaN(endTime.getTime()) &&
      endTime > startTime
    );
  }, [date, end, start]);

  React.useEffect(() => {
    if (!hasValidTimeWindow) {
      setAvailableRoomIds(null);
      setAvailabilityError("");
      setIsCheckingRooms(false);
      return;
    }

    let cancelled = false;
    const startTime = buildAppointmentDate(date, start);
    const endTime = buildAppointmentDate(date, end);

    setIsCheckingRooms(true);
    setAvailabilityError("");

    getFreeRooms({
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
    })
      .then((freeRooms) => {
        if (cancelled) {
          return;
        }

        const nextAvailableRoomIds = new Set(freeRooms.map((room) => room.id));
        setAvailableRoomIds(nextAvailableRoomIds);

        if (
          roomId &&
          !nextAvailableRoomIds.has(roomId) &&
          roomId !== initialValues?.roomId
        ) {
          setRoomId("");
          setErrors((prev) => ({
            ...prev,
            roomId: "Selected room is unavailable for this time window.",
          }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAvailableRoomIds(null);
          setAvailabilityError("Could not check room availability.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingRooms(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [date, end, hasValidTimeWindow, initialValues?.roomId, roomId, start]);

  const selectedRoom = React.useMemo(
    () => rooms.find((room) => room.id === roomId),
    [roomId, rooms]
  );

  const availabilitySummary = React.useMemo(() => {
    if (!hasValidTimeWindow || availableRoomIds === null) {
      return null;
    }

    const availableCount = rooms.filter((room) => availableRoomIds.has(room.id)).length;

    return {
      availableCount,
      unavailableCount: Math.max(rooms.length - availableCount, 0),
    };
  }, [availableRoomIds, hasValidTimeWindow, rooms]);

  const toggleParticipant = (userId: string) => {
    setParticipantIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );

    if (errors.general) {
      setErrors((prev) => ({ ...prev, general: undefined }));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: AppointmentFormErrors = {};
    const normalizedTitle = title.trim();
    const normalizedDescription = description.trim();

    if (!normalizedTitle) {
      nextErrors.title = "Title is required.";
    } else if (normalizedTitle.length < 3 || normalizedTitle.length > 140) {
      nextErrors.title = "Title must be between 3 and 140 characters.";
    } else if (DIGITS_ONLY_PATTERN.test(normalizedTitle)) {
      nextErrors.title = "Title cannot contain only numbers.";
    }

    if (normalizedDescription.length > 1200) {
      nextErrors.description = "Description must be at most 1200 characters.";
    }

    if (!date) {
      nextErrors.date = "Date is required.";
    }

    if (!start) {
      nextErrors.start = "Start time is required.";
    }

    if (!end) {
      nextErrors.end = "End time is required.";
    }

    if (start && end && start >= end) {
      nextErrors.end = "End time must be after start time.";
    }

    if (!roomId) {
      nextErrors.roomId = "Room is required.";
    }

    if (!isEditing) {
      const now = new Date();
      const startTime = buildAppointmentDate(date, start);

      if (!Number.isNaN(startTime.getTime()) && startTime < now) {
        nextErrors.start = "Start time cannot be in the past.";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const values: AppointmentFormValues = {
      title: normalizedTitle,
      description: normalizedDescription,
      roomId,
      date,
      start,
      end,
      participantIds,
    };

    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit?.(values);
    } catch (error: unknown) {
      let message = "Failed to save appointment.";
      if (error instanceof Error && error.message) {
        message = error.message;
      }

      const lower = message.toLowerCase();
      if (lower.includes("title")) {
        setErrors({ title: message });
      } else if (lower.includes("description")) {
        setErrors({ description: message });
      } else if (lower.includes("room")) {
        setErrors({ roomId: message });
      } else if (lower.includes("time") || lower.includes("date")) {
        setErrors({ end: message });
      } else {
        setErrors({ general: message });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="space-y-2">
        <label htmlFor="title" className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Title
        </label>
        <Input
          id="title"
          name="title"
          required
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (errors.title || errors.general) {
              setErrors((prev) => ({ ...prev, title: undefined, general: undefined }));
            }
          }}
          className={`h-10 rounded-xl ${errors.title ? "border-red-500" : ""}`}
          disabled={isSubmitting}
        />
        {errors.title && <p className="text-sm text-red-500">{errors.title}</p>}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="description"
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Description
        </label>
        <textarea
          id="description"
          name="description"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            if (errors.description || errors.general) {
              setErrors((prev) => ({
                ...prev,
                description: undefined,
                general: undefined,
              }));
            }
          }}
          className={`min-h-[96px] w-full rounded-xl border bg-transparent px-3 py-2 text-sm shadow-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:focus:border-slate-500 dark:focus:ring-slate-700 ${
            errors.description ? "border-red-500" : "border-input"
          }`}
          disabled={isSubmitting}
        />
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>{errors.description ?? ""}</span>
          <span>{description.trim().length}/1200</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Date
          </label>
          <Input
          type="date"
          value={date}
          min={isEditing ? undefined : toLocalDateInput(new Date())}
          onChange={(event) => {
            setDate(event.target.value);
            setAvailableRoomIds(null);
              if (errors.date || errors.general) {
                setErrors((prev) => ({ ...prev, date: undefined, general: undefined }));
              }
            }}
            required
            className={`h-10 rounded-xl ${errors.date ? "border-red-500" : ""}`}
            disabled={isSubmitting}
          />
          {errors.date && <p className="text-xs text-red-500">{errors.date}</p>}
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Start
          </label>
          <Input
            name="start"
            type="time"
            required
            value={start}
            onChange={(event) => {
              setStart(event.target.value);
              setAvailableRoomIds(null);
              if (errors.start || errors.end || errors.general) {
                setErrors((prev) => ({
                  ...prev,
                  start: undefined,
                  end: undefined,
                  general: undefined,
                }));
              }
            }}
            className={`h-10 rounded-xl ${errors.start ? "border-red-500" : ""}`}
            disabled={isSubmitting}
          />
          {errors.start && <p className="text-xs text-red-500">{errors.start}</p>}
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            End
          </label>
          <Input
            name="end"
            type="time"
            required
            value={end}
            onChange={(event) => {
              setEnd(event.target.value);
              setAvailableRoomIds(null);
              if (errors.end || errors.general) {
                setErrors((prev) => ({ ...prev, end: undefined, general: undefined }));
              }
            }}
            className={`h-10 rounded-xl ${errors.end ? "border-red-500" : ""}`}
            disabled={isSubmitting}
          />
          {errors.end && <p className="text-xs text-red-500">{errors.end}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Room
        </label>
        <Select
          value={roomId}
          onValueChange={(value) => {
            setRoomId(value);
            if (errors.roomId || errors.general) {
              setErrors((prev) => ({ ...prev, roomId: undefined, general: undefined }));
            }
          }}
        >
          <SelectTrigger
            className={`h-12 w-full rounded-xl px-3 ${
              errors.roomId ? "border-red-500" : ""
            }`}
            disabled={isSubmitting}
          >
            <SelectValue placeholder="Select room">
              {selectedRoom ? (
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-medium">{selectedRoom.name}</span>
                  {hasValidTimeWindow && availableRoomIds?.has(selectedRoom.id) && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200">
                      Available
                    </span>
                  )}
                </span>
              ) : undefined}
            </SelectValue>
          </SelectTrigger>
          <SelectContent
            position="popper"
            className="w-[var(--radix-select-trigger-width)] min-w-[22rem] p-2"
          >
            {hasValidTimeWindow && availabilitySummary && (
              <div className="mb-2 grid grid-cols-2 gap-2 px-1">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                  {availabilitySummary.availableCount} available
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                  {availabilitySummary.unavailableCount} unavailable
                </div>
              </div>
            )}
            {rooms.map((room) => {
              const isUnavailable =
                availableRoomIds !== null &&
                !availableRoomIds.has(room.id) &&
                room.id !== initialValues?.roomId;
              const isAvailable = availableRoomIds !== null && !isUnavailable;

              return (
                <SelectItem
                  key={room.id}
                  value={room.id}
                  disabled={isUnavailable}
                  textValue={room.name}
                  className={`my-1 rounded-xl border px-3 py-3 pr-10 ${
                    isUnavailable
                      ? "border-rose-200 bg-rose-50/70 text-slate-400 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-slate-500"
                      : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex w-full items-start gap-3">
                    <span
                      className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
                        isUnavailable
                          ? "bg-rose-100 text-rose-500 dark:bg-rose-500/15 dark:text-rose-200"
                          : "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-200"
                      }`}
                    >
                      {isUnavailable ? (
                        <Ban className="size-4" />
                      ) : (
                        <CheckCircle2 className="size-4" />
                      )}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span
                          className={`truncate font-medium ${
                            isUnavailable ? "line-through" : ""
                          }`}
                        >
                          {room.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isUnavailable
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200"
                              : isAvailable
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {isUnavailable
                            ? "Unavailable"
                            : isAvailable
                              ? "Available"
                              : "Check time"}
                        </span>
                      </span>

                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" />
                          {room.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3.5" />
                          {room.capacity} seats
                        </span>
                      </span>
                    </span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        {errors.roomId && <p className="text-sm text-red-500">{errors.roomId}</p>}
        {hasValidTimeWindow && !errors.roomId && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {isCheckingRooms && <Loader2 className="size-3.5 animate-spin" />}
            <span>
              {isCheckingRooms
                ? "Checking room availability..."
                : availabilityError ||
                  "Unavailable rooms are crossed out and cannot be selected."}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Participants
          </label>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {participantIds.length} selected
          </span>
        </div>

        {users.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No users available for invitation.
          </div>
        ) : (
          <div className="max-h-48 overflow-y-auto rounded-2xl border border-slate-200 p-2 dark:border-slate-700">
            <div className="flex flex-wrap gap-2">
              {users.map((user) => {
                const selected = participantIds.includes(user.id);

                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => toggleParticipant(user.id)}
                    className={`rounded-full border px-3 py-2 text-left text-xs transition ${
                      selected
                        ? "border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-900"
                        : "border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    <span className="block font-medium">{user.name}</span>
                    <span className="block opacity-75">{user.email}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {errors.general && <p className="text-sm text-red-500">{errors.general}</p>}
      </div>

      <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          className="h-10 rounded-xl"
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" className="h-10 rounded-xl px-4" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : initialValues
              ? "Update Appointment"
              : "Create Appointment"}
        </Button>
      </div>
    </form>
  );
}
