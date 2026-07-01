import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createEquipment,
  deleteEquipment,
  getEquipments,
  updateEquipment,
} from "@/lib/equipments";
import EquipmentForm from "@/components/forms/EquipmentForm";
import ConfirmModal from "@/components/shared/ConfirmModal";
import EmptyState from "@/components/shared/EmptyState";
import PageHeaderCard from "@/components/layout/PageHeaderCard";
import ModalCard from "@/components/shared/ModalCard";
import SearchInput from "@/components/shared/SearchInput";
import { Button } from "@/components/ui/button";
import { socket } from "@/lib/socket";
import {
  Package,
  Pencil,
  Plus,
  Trash2,
  Wrench,
} from "lucide-react";

type Equipment = {
  id: string;
  name: string;
};

export default function Equipments() {
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [equipmentToDelete, setEquipmentToDelete] = useState<Equipment | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async () => {
    const data = await getEquipments();
    setEquipments(data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const queueRefresh = () => {
      void load();
    };

    socket.on("equipment-created", queueRefresh);
    socket.on("equipment-updated", queueRefresh);
    socket.on("equipment-deleted", queueRefresh);

    return () => {
      socket.off("equipment-created", queueRefresh);
      socket.off("equipment-updated", queueRefresh);
      socket.off("equipment-deleted", queueRefresh);
    };
  }, [load]);

  const openCreateModal = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEditModal = (equipment: Equipment) => {
    setEditing(equipment);
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
  };

  const askDelete = (equipment: Equipment) => {
    setEquipmentToDelete(equipment);
    setDeleteError("");
    setConfirmOpen(true);
  };

  const closeDeleteModal = () => {
    setConfirmOpen(false);
    setEquipmentToDelete(null);
    setDeleteError("");
    setIsDeleting(false);
  };

  useEffect(() => {
    if (!statusMessage) {
      return;
    }

    const timer = window.setTimeout(() => {
      setStatusMessage("");
    }, 3000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [statusMessage]);

  const handleSubmit = async (name: string) => {
    if (editing) {
      await updateEquipment(editing.id, name);
      setStatusMessage("Equipment updated successfully");
    } else {
      await createEquipment(name);
      setStatusMessage("Equipment created successfully");
    }

    setEditing(null);
    setOpen(false);
    await load();
  };

  const confirmDelete = async () => {
    if (!equipmentToDelete) return;

    setDeleteError("");
    setIsDeleting(true);

    try {
      await deleteEquipment(equipmentToDelete.id);
      setStatusMessage("Equipment deleted successfully");
      await load();
      closeDeleteModal();
    } catch (err: unknown) {
      let msg = "Cannot delete equipment linked to rooms";

      if (typeof err === "object" && err !== null) {
        const e = err as {
          response?: { errors?: { message?: string }[] };
          message?: string;
        };

        msg = e?.response?.errors?.[0]?.message || e?.message || msg;
      }

      setDeleteError(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredEquipments = useMemo(() => {
    const search = query.trim().toLowerCase();
    return equipments
      .filter((equipment) => equipment.name.toLowerCase().includes(search))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [equipments, query]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-white to-slate-100 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100">
      <div className="mx-auto w-full max-w-6xl px-3 py-8 sm:px-4 lg:px-6">
        <PageHeaderCard
          icon={Wrench}
          eyebrow="Equipment Catalog"
          title="Equipments"
          action={
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Search equipment..."
                className="w-full sm:max-w-md"
              />

              <Button
                type="button"
                onClick={openCreateModal}
                className="h-11 rounded-full bg-emerald-950 px-5 text-white hover:bg-emerald-900 dark:bg-emerald-900 dark:text-white dark:hover:bg-emerald-800"
              >
                <Plus className="size-4" />
                Add Equipment
              </Button>
            </div>
          }
        />

        {open && (
          <ModalCard open={open} onClose={closeModal} maxWidth="max-w-lg">
            <div className="mb-5 border-b border-slate-200 pb-4 dark:border-slate-700">
              <h2 className="text-xl font-semibold">
                {editing ? "Edit Equipment" : "Add Equipment"}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {editing
                  ? "Update this equipment name across your catalog."
                  : "Add a new equipment type to assign in rooms."}
              </p>
            </div>

            <EquipmentForm
              initialName={editing?.name}
              submitLabel={editing ? "Update Equipment" : "Add Equipment"}
              onSubmit={handleSubmit}
              onCancel={closeModal}
            />
          </ModalCard>
        )}

        <ConfirmModal
          open={confirmOpen}
          onClose={closeDeleteModal}
          onConfirm={confirmDelete}
          title="Delete equipment?"
          description={
            equipmentToDelete
              ? `This will remove "${equipmentToDelete.name}" from your equipment list.`
              : "This action cannot be undone."
          }
          confirmLabel="Delete"
          loadingLabel="Deleting..."
          isLoading={isDeleting}
          error={deleteError || null}
        />

        {statusMessage && (
          <div className="mt-8 rounded-none border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
            {statusMessage}
          </div>
        )}

        <section className="mt-8">
          {filteredEquipments.length === 0 ? (
            <EmptyState
              icon={Package}
              title={query ? "No matching equipments" : "No equipments yet"}
              description={
                query
                  ? "Try another keyword or clear your search."
                  : "Start by adding your first equipment item."
              }
              action={
                <Button
                  type="button"
                  onClick={openCreateModal}
                  className="h-10 rounded-full bg-slate-900 px-5 text-white hover:bg-slate-800 dark:bg-sky-400 dark:text-slate-900 dark:hover:bg-sky-300"
                >
                  <Plus className="size-4" />
                  Add Equipment
                </Button>
              }
              className="mt-8 bg-white/80 dark:bg-slate-900/60"
            />
          ) : (
            <div className="mt-8 overflow-hidden rounded-none border border-slate-200 bg-white/85 shadow-sm dark:border-slate-700 dark:bg-slate-900/65">
              <div className="border-b border-slate-200 px-5 py-3 text-sm font-medium text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Equipment list
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-700">
                {filteredEquipments.map((equipment, index) => (
                  <div
                    key={equipment.id}
                    className="flex flex-col gap-4 px-5 py-4 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-none bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <Wrench className="size-5" />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">
                            {equipment.name}
                          </h2>
                          <span className="rounded-none border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                            #{index + 1}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Used across room setups and scheduling workflows.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(equipment)}
                        className="rounded-full"
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => askDelete(equipment)}
                        className="rounded-full border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/30"
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
