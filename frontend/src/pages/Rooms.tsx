import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createRoom,
  deleteRoom,
  getFreeRooms,
  getRooms,
  updateRoom,
} from "@/lib/rooms";
import { getEquipments } from "@/lib/equipments";
import { socket } from "@/lib/socket";
import ConfirmModal from "@/components/shared/ConfirmModal";
import EmptyState from "@/components/shared/EmptyState";
import PageHeaderCard from "@/components/layout/PageHeaderCard";
import ModalCard from "@/components/shared/ModalCard";
import RoomForm, { type RoomFormValues } from "@/components/forms/RoomForm";
import SearchInput from "@/components/shared/SearchInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowUpDown,
  ArrowRight,
  Building2,
  Clock3,
  Grid2X2,
  List,
  MapPin,
  Package,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";

type Equipment = {
  id: string;
  name: string;
};

type Room = {
  id: string;
  name: string;
  capacity: number;
  location: string;
  status: string;
  equipments: Equipment[];
};

const FILTER_OPTIONS = ["all", "available", "occupied"] as const;
type RoomFilter = (typeof FILTER_OPTIONS)[number];
const SORT_OPTIONS = ["name", "capacity", "status"] as const;
type RoomSort = (typeof SORT_OPTIONS)[number];
type RoomViewMode = "grid" | "list";
type AvailabilityMode = "time-slot" | "date-range";

const combineDateAndTime = (date: string, time: string) =>
  new Date(`${date}T${time}:00`);

const combineDateAtStartOfDay = (date: string) => new Date(`${date}T00:00:00`);

const combineDateAtEndOfDay = (date: string) =>
  new Date(`${date}T23:59:59.999`);

const FILTER_LABELS: Record<RoomFilter, string> = {
  all: "All",
  available: "Available",
  occupied: "Occupied",
};

const SORT_LABELS: Record<RoomSort, string> = {
  name: "Name",
  capacity: "Capacity",
  status: "Status",
};

const formatStatusLabel = (status: string) =>
  status === "AVAILABLE"
    ? "Available"
    : status === "OCCUPIED"
      ? "Occupied"
      : status;

const getStatusBadgeTone = (status: string) => {
  if (status === "AVAILABLE") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200";
  }
  if (status === "OCCUPIED") {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200";
  }
  return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
};

const getStatusAccentTone = (status: string) => {
  if (status === "AVAILABLE") {
    return "bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.35)]";
  }
  if (status === "OCCUPIED") {
    return "bg-rose-400 shadow-[0_0_18px_rgba(251,113,133,0.35)]";
  }
  return "bg-slate-400";
};

export default function Rooms() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RoomFilter>("all");
  const [sortBy, setSortBy] = useState<RoomSort>("name");
  const [viewMode, setViewMode] = useState<RoomViewMode>("grid");
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [availabilityMode, setAvailabilityMode] =
    useState<AvailabilityMode>("time-slot");
  const [availabilityStartDate, setAvailabilityStartDate] = useState("");
  const [availabilityEndDate, setAvailabilityEndDate] = useState("");
  const [availabilityDate, setAvailabilityDate] = useState("");
  const [availabilityStartTime, setAvailabilityStartTime] = useState("");
  const [availabilityEndTime, setAvailabilityEndTime] = useState("");
  const [availabilityError, setAvailabilityError] = useState("");
  const [availableRoomIds, setAvailableRoomIds] = useState<Set<string> | null>(
    null
  );
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const buildAvailabilityWindow = () => {
    if (availabilityMode === "time-slot") {
      if (!availabilityDate || !availabilityStartTime || !availabilityEndTime) {
        return null;
      }

      const startTime = combineDateAndTime(availabilityDate, availabilityStartTime);
      const endTime = combineDateAndTime(availabilityDate, availabilityEndTime);

      if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
        return null;
      }

      return {
        startTime,
        endTime,
        label: `${availabilityDate} between ${availabilityStartTime} and ${availabilityEndTime}`,
      };
    }

    if (!availabilityStartDate || !availabilityEndDate) {
      return null;
    }

    const startTime = combineDateAtStartOfDay(availabilityStartDate);
    const endTime = combineDateAtEndOfDay(availabilityEndDate);

    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
      return null;
    }

    return {
      startTime,
      endTime,
      label: `${availabilityStartDate} and ${availabilityEndDate}`,
    };
  };

  const availabilityWindow = buildAvailabilityWindow();

  const load = async (options?: { syncAvailability?: boolean }) => {
    const data = await getRooms();
    setRooms(data);

    if (options?.syncAvailability && availableRoomIds !== null) {
      try {
        if (!availabilityWindow) {
          return;
        }

        const freeRooms = await getFreeRooms({
          startTime: availabilityWindow.startTime.toISOString(),
          endTime: availabilityWindow.endTime.toISOString(),
        });

        setAvailableRoomIds(new Set(freeRooms.map((room) => room.id)));
      } catch {
        setAvailabilityError("Failed to refresh room availability for that search.");
      }
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      const roomsData = await getRooms();
      const equipmentsData = await getEquipments();
      setRooms(roomsData);
      setEquipments(equipmentsData);
    };

    void fetchData();
  }, []);

  useEffect(() => {
    const queueRefresh = () => {
      void load({ syncAvailability: true });
    };

    socket.on("room-created", queueRefresh);
    socket.on("room-updated", queueRefresh);
    socket.on("room-deleted", queueRefresh);
    socket.on("room-status-changed", queueRefresh);
    socket.on("appointment-created", queueRefresh);
    socket.on("appointment-updated", queueRefresh);
    socket.on("appointment-deleted", queueRefresh);

    return () => {
      socket.off("room-created", queueRefresh);
      socket.off("room-updated", queueRefresh);
      socket.off("room-deleted", queueRefresh);
      socket.off("room-status-changed", queueRefresh);
      socket.off("appointment-created", queueRefresh);
      socket.off("appointment-updated", queueRefresh);
      socket.off("appointment-deleted", queueRefresh);
    };
  }, [
    availabilityDate,
    availabilityEndDate,
    availabilityEndTime,
    availabilityMode,
    availabilityStartDate,
    availabilityStartTime,
    availableRoomIds,
  ]);

  const resetForm = () => {
    setEditingRoom(null);
  };

  const openCreateModal = () => {
    resetForm();
    setOpen(true);
  };

  const closeFormModal = () => {
    setOpen(false);
    resetForm();
  };

  const handleEdit = (room: Room) => {
    setEditingRoom(room);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    setRoomToDelete(id);
    setDeleteError(null);
    setConfirmOpen(true);
  };

  const closeDeleteModal = () => {
    setConfirmOpen(false);
    setRoomToDelete(null);
    setDeleteError(null);
    setIsDeleting(false);
  };

  const confirmDelete = async () => {
    if (!roomToDelete) return;

    setDeleteError(null);
    setIsDeleting(true);

    try {
      await deleteRoom(roomToDelete);
      await load();
      closeDeleteModal();
    } catch (err: unknown) {
      let message = "Cannot delete room with appointments";

      if (typeof err === "object" && err !== null) {
        const e = err as {
          response?: { errors?: { message?: string }[] };
          message?: string;
        };
        message = e?.response?.errors?.[0]?.message || e?.message || message;
      }

      setDeleteError(message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRoomSubmit = async (values: RoomFormValues) => {
    const payload = {
      name: values.name,
      capacity: values.capacity,
      location: values.location,
      status: values.status,
      equipmentIds: values.equipmentIds,
    };

    if (editingRoom) {
      await updateRoom(editingRoom.id, payload);
    } else {
      await createRoom(payload);
    }

    resetForm();
    setOpen(false);
    await load();
  };

  const handleCheckAvailability = async () => {
    const window = buildAvailabilityWindow();

    if (!window) {
      setAvailabilityError(
        availabilityMode === "time-slot"
          ? "Select a date, start time, and end time."
          : "Select both a start date and an end date."
      );
      return;
    }

    if (window.endTime <= window.startTime) {
      setAvailabilityError(
        availabilityMode === "time-slot"
          ? "End time must be after start time."
          : "End date must be after or equal to start date."
      );
      return;
    }

    setAvailabilityError("");
    setIsCheckingAvailability(true);

    try {
      const freeRooms = await getFreeRooms({
        startTime: window.startTime.toISOString(),
        endTime: window.endTime.toISOString(),
      });

      setAvailableRoomIds(new Set(freeRooms.map((room) => room.id)));
    } catch {
      setAvailabilityError("Failed to check room availability for that search.");
    } finally {
      setIsCheckingAvailability(false);
    }
  };

  const clearAvailabilityCheck = () => {
    setAvailabilityMode("time-slot");
    setAvailabilityStartDate("");
    setAvailabilityEndDate("");
    setAvailabilityDate("");
    setAvailabilityStartTime("");
    setAvailabilityEndTime("");
    setAvailabilityError("");
    setAvailableRoomIds(null);
  };

  const filteredRooms = useMemo(() => {
    const search = query.trim().toLowerCase();

    const next = rooms.filter((room) => {
      const matchesQuery =
        search.length === 0 ||
        room.name.toLowerCase().includes(search) ||
        room.location.toLowerCase().includes(search) ||
        room.equipments.some((equipment) =>
          equipment.name.toLowerCase().includes(search)
        );

      const matchesFilter =
        filter === "all" ? true : room.status === filter.toUpperCase();
      const matchesAvailability =
        availableRoomIds === null ? true : availableRoomIds.has(room.id);

      return matchesQuery && matchesFilter && matchesAvailability;
    });

    return next.sort((a, b) => {
      if (sortBy === "capacity") {
        if (b.capacity !== a.capacity) {
          return b.capacity - a.capacity;
        }

        return a.name.localeCompare(b.name);
      }

      if (sortBy === "status") {
        const statusRank = (status: string) =>
          status === "AVAILABLE" ? 0 : status === "OCCUPIED" ? 1 : 2;

        const statusDiff = statusRank(a.status) - statusRank(b.status);
        if (statusDiff !== 0) {
          return statusDiff;
        }

        return a.name.localeCompare(b.name);
      }

      return a.name.localeCompare(b.name);
    });
  }, [availableRoomIds, filter, query, rooms, sortBy]);

  const metrics = useMemo(() => {
    const available = rooms.filter((room) => room.status === "AVAILABLE").length;
    const occupied = rooms.filter((room) => room.status === "OCCUPIED").length;
    const totalCapacity = rooms.reduce((sum, room) => sum + room.capacity, 0);

    return {
      total: rooms.length,
      available,
      occupied,
      avgCapacity: rooms.length ? Math.round(totalCapacity / rooms.length) : 0,
    };
  }, [rooms]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-white to-slate-100 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100">
      <div className="mx-auto w-full max-w-6xl px-3 py-8 sm:px-4 lg:px-6">
        <PageHeaderCard
          icon={Building2}
          eyebrow="Room Management"
          title="Rooms"
          action={
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-11 rounded-[22px] bg-emerald-950 px-5 text-white hover:bg-emerald-900 dark:bg-emerald-900 dark:text-white dark:hover:bg-emerald-800"
            >
              <Plus className="size-4" />
              Add Room
            </Button>
          }
          metrics={[
            { label: "Total", value: metrics.total },
            { label: "Available", value: metrics.available, tone: "emerald" },
            { label: "Occupied", value: metrics.occupied, tone: "sky" },
            { label: "Avg. capacity", value: metrics.avgCapacity, tone: "amber" },
          ]}
        />

        <section className="mt-8 rounded-none border border-slate-200 bg-white/80 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search by room, location, or equipment..."
              className="min-w-[220px] flex-[1_1_260px]"
            />

            <>
              <div className="inline-flex rounded-none border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => {
                      setAvailabilityMode("time-slot");
                      setAvailableRoomIds(null);
                      setAvailabilityError("");
                    }}
                    className={`rounded-full px-3 py-2 text-sm font-medium transition ${
                      availabilityMode === "time-slot"
                        ? "bg-slate-900 text-white dark:bg-sky-400 dark:text-slate-900"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    Time slot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAvailabilityMode("date-range");
                      setAvailableRoomIds(null);
                      setAvailabilityError("");
                    }}
                    className={`rounded-full px-3 py-2 text-sm font-medium transition ${
                      availabilityMode === "date-range"
                        ? "bg-slate-900 text-white dark:bg-sky-400 dark:text-slate-900"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    Date range
                  </button>
                </div>

                {availabilityMode === "time-slot" ? (
                  <>
                    <Input
                      type="date"
                      value={availabilityDate}
                      onChange={(event) => {
                        setAvailabilityDate(event.target.value);
                        if (availabilityError) {
                          setAvailabilityError("");
                        }
                      }}
                      className="h-10 w-[150px] rounded-full border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-800"
                      aria-label="Availability date"
                    />

                    <Input
                      type="time"
                      value={availabilityStartTime}
                      onChange={(event) => {
                        setAvailabilityStartTime(event.target.value);
                        if (availabilityError) {
                          setAvailabilityError("");
                        }
                      }}
                      className="h-10 w-[120px] rounded-full border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-800"
                      aria-label="Availability start time"
                    />

                    <Input
                      type="time"
                      value={availabilityEndTime}
                      onChange={(event) => {
                        setAvailabilityEndTime(event.target.value);
                        if (availabilityError) {
                          setAvailabilityError("");
                        }
                      }}
                      className="h-10 w-[120px] rounded-full border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-800"
                      aria-label="Availability end time"
                    />
                  </>
                ) : (
                  <>
                    <Input
                      type="date"
                      value={availabilityStartDate}
                      onChange={(event) => {
                        setAvailabilityStartDate(event.target.value);
                        if (availabilityError) {
                          setAvailabilityError("");
                        }
                      }}
                      className="h-10 w-[150px] rounded-full border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-800"
                      aria-label="Availability start date"
                    />

                    <Input
                      type="date"
                      value={availabilityEndDate}
                      onChange={(event) => {
                        setAvailabilityEndDate(event.target.value);
                        if (availabilityError) {
                          setAvailabilityError("");
                        }
                      }}
                      className="h-10 w-[150px] rounded-full border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-800"
                      aria-label="Availability end date"
                    />
                  </>
                )}

              <Button
                type="button"
                onClick={() => void handleCheckAvailability()}
                className="h-10 rounded-full bg-slate-900 px-4 text-white hover:bg-slate-800 dark:bg-sky-400 dark:text-slate-900 dark:hover:bg-sky-300"
                disabled={isCheckingAvailability}
              >
                {isCheckingAvailability ? "Checking..." : "Check"}
              </Button>

              {availableRoomIds !== null && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearAvailabilityCheck}
                  className="h-10 rounded-full"
                >
                  Clear
                </Button>
              )}
            </>

            <div className="flex flex-wrap items-center gap-2">
              {FILTER_OPTIONS.map((option) => {
                const isActive = option === filter;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setFilter(option)}
                    className={`rounded-full border px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? "border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-900"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    }`}
                  >
                    {FILTER_LABELS[option]}
                  </button>
                );
              })}
            </div>

            <div className="ml-auto flex items-center gap-3">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowSortMenu((current) => !current)}
                  className="inline-flex h-12 items-center gap-3 rounded-none border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <ArrowUpDown className="size-4" />
                  Sort
                </button>

                {showSortMenu && (
                  <div className="absolute right-0 top-[calc(100%+0.5rem)] z-20 min-w-44 rounded-none border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    {SORT_OPTIONS.map((option) => {
                      const isActive = option === sortBy;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            setSortBy(option);
                            setShowSortMenu(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                            isActive
                              ? "bg-slate-900 text-white dark:bg-sky-400 dark:text-slate-950"
                              : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          }`}
                        >
                          <span>By {SORT_LABELS[option]}</span>
                          {isActive && <span className="text-xs">Active</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="inline-flex h-12 items-center gap-1 rounded-none border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`flex size-10 items-center justify-center rounded-2xl transition ${
                    viewMode === "grid"
                      ? "bg-emerald-50 text-slate-950 dark:bg-emerald-500/20 dark:text-white"
                      : "text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                  aria-label="Grid view"
                  title="Grid view"
                >
                  <Grid2X2 className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`flex size-10 items-center justify-center rounded-2xl transition ${
                    viewMode === "list"
                      ? "bg-emerald-50 text-slate-950 dark:bg-emerald-500/20 dark:text-white"
                      : "text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                  aria-label="List view"
                  title="List view"
                >
                  <List className="size-4" />
                </button>
              </div>
            </div>
          </div>

          {(availabilityError || availableRoomIds !== null) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {availabilityError ? (
                <div className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  {availabilityError}
                </div>
              ) : null}

              {availableRoomIds !== null && !availabilityError ? (
                <div className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                  Showing {filteredRooms.length} room
                  {filteredRooms.length === 1 ? "" : "s"} free for{" "}
                  {availabilityWindow?.label ?? "the selected window"}
                </div>
              ) : null}
            </div>
          )}
        </section>

        {open && (
          <ModalCard open={open} onClose={closeFormModal} maxWidth="max-w-xl">
            <div className="mb-5 border-b border-slate-200 pb-4 dark:border-slate-700">
              <h2 className="text-xl font-semibold">
                {editingRoom ? "Edit Room" : "Create Room"}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {editingRoom
                  ? "Update room details and equipment setup."
                  : "Add a new campus room with its key details."}
              </p>
            </div>

            <RoomForm
              equipments={equipments}
              initialValues={
                editingRoom
                  ? {
                      name: editingRoom.name,
                      capacity: editingRoom.capacity,
                      location: editingRoom.location,
                      status: editingRoom.status as "AVAILABLE" | "OCCUPIED",
                      equipmentIds: editingRoom.equipments.map(
                        (equipment) => equipment.id
                      ),
                    }
                  : { status: "AVAILABLE" }
              }
              submitLabel={editingRoom ? "Update Room" : "Create Room"}
              onSubmit={handleRoomSubmit}
              onCancel={closeFormModal}
            />
          </ModalCard>
        )}

        <ConfirmModal
          open={confirmOpen}
          onClose={closeDeleteModal}
          onConfirm={confirmDelete}
          title="Delete room?"
          description="This room will be removed permanently."
          confirmLabel="Delete"
          loadingLabel="Deleting..."
          isLoading={isDeleting}
          error={deleteError}
        />

        <section className="mt-8">
          {filteredRooms.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No rooms found"
              description={
                "Try adjusting your search/filter, or create a new room."
              }
              action={
                <Button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 h-10 rounded-full bg-slate-900 px-5 text-white hover:bg-slate-800 dark:bg-sky-400 dark:text-slate-900 dark:hover:bg-sky-300"
                >
                  <Plus className="size-4" />
                  Create Room
                </Button>
              }
            />
          ) : (
            <div
              className={`grid grid-cols-1 gap-4 sm:gap-5 ${
                viewMode === "grid" ? "lg:grid-cols-2 xl:grid-cols-3" : ""
              }`}
            >
              {filteredRooms.map((room) => {
                const equipmentCount = room.equipments.length;
                const visibleEquipments = room.equipments.slice(0, 3);
                const hiddenEquipmentCount = Math.max(
                  equipmentCount - visibleEquipments.length,
                  0
                );

                return (
                  <article
                    key={room.id}
                    className="group relative overflow-hidden rounded-none border border-slate-200 bg-white/85 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-900/65"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/rooms/${room.id}`)}
                      className="w-full p-5 text-left sm:p-6"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] ${getStatusBadgeTone(
                              room.status
                            )}`}
                          >
                            <span
                              className={`size-2 rounded-none ${getStatusAccentTone(
                                room.status
                              )}`}
                            />
                            {formatStatusLabel(room.status)}
                          </span>

                          <h2 className="mt-4 min-w-0 text-xl leading-tight font-semibold break-words text-slate-950 dark:text-slate-50">
                            {room.name}
                          </h2>

                          <p className="mt-2 inline-flex max-w-full items-start gap-1.5 text-sm text-slate-600 dark:text-slate-300">
                            <MapPin className="mt-0.5 size-4 shrink-0" />
                            <span className="break-words">{room.location}</span>
                          </p>

                          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1.5">
                              <Users className="size-4" />
                              <span className="font-medium text-slate-900 dark:text-slate-100">
                                {room.capacity}
                              </span>
                              seats
                            </span>

                            <span className="inline-flex items-center gap-1.5">
                              <Package className="size-4" />
                              <span className="font-medium text-slate-900 dark:text-slate-100">
                                {equipmentCount}
                              </span>
                              items
                            </span>

                            <span
                              className={`inline-flex items-center gap-1.5 ${
                                room.status === "OCCUPIED"
                                  ? "text-amber-600 dark:text-amber-300"
                                  : "text-emerald-600 dark:text-emerald-300"
                              }`}
                            >
                              <Clock3 className="size-4" />
                            </span>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            {visibleEquipments.length > 0 ? (
                              <>
                                {visibleEquipments.map((equipment) => (
                                  <span
                                    key={equipment.id}
                                    className="rounded-none bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 dark:bg-slate-800/90 dark:text-slate-200"
                                  >
                                    {equipment.name}
                                  </span>
                                ))}
                                {hiddenEquipmentCount > 0 && (
                                  <span className="rounded-none bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500 dark:bg-slate-800/90 dark:text-slate-300">
                                    +{hiddenEquipmentCount}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="rounded-none bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500 dark:bg-slate-800/90 dark:text-slate-300">
                                No equipment listed
                              </span>
                            )}
                          </div>
                        </div>

                      </div>
                    </button>

                    <div
                      className={`grid gap-2 border-t border-slate-200 bg-white/70 px-5 py-4 dark:border-slate-700 dark:bg-slate-900/70 sm:gap-3 sm:px-6 ${
                        "grid-cols-3"
                      }`}
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/rooms/${room.id}`)}
                        className="group relative h-10 w-full justify-center rounded-full px-0 text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                        aria-label="View room details"
                        title="See room details"
                      >
                        <ArrowRight className="size-4" />
                        <span className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 opacity-0 shadow-lg transition group-hover:opacity-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          See room details
                        </span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(room.id)}
                        className="h-10 w-full justify-center border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/30"
                        aria-label="Delete room"
                        title="Delete room"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleEdit(room)}
                        className="h-10 w-full justify-center rounded-full bg-sky-600 px-0 text-white hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                        aria-label="Edit room"
                        title="Edit room"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
