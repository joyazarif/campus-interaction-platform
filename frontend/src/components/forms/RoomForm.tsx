import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormField from "./FormField";

export type RoomFormValues = {
  name: string;
  capacity: number;
  location: string;
  status: "AVAILABLE" | "OCCUPIED";
  equipmentIds: string[];
};

type EquipmentOption = {
  id: string;
  name: string;
};

type RoomFormProps = {
  equipments: EquipmentOption[];
  initialValues?: Partial<RoomFormValues> & { capacity?: number };
  submitLabel: string;
  onSubmit: (values: RoomFormValues) => Promise<void> | void;
  onCancel: () => void;
};

const DIGITS_ONLY_PATTERN = /^\d+$/;

export default function RoomForm({
  equipments,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: RoomFormProps) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [capacity, setCapacity] = useState(
    initialValues?.capacity ? String(initialValues.capacity) : ""
  );
  const [location, setLocation] = useState(initialValues?.location ?? "");
  const [selectedEquipments, setSelectedEquipments] = useState<string[]>(
    initialValues?.equipmentIds ?? []
  );
  const [errors, setErrors] = useState<{
    name?: string;
    capacity?: string;
    location?: string;
    general?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const status = initialValues?.status ?? "AVAILABLE";

  const areAllEquipmentsSelected = useMemo(
    () =>
      equipments.length > 0 &&
      selectedEquipments.length === equipments.length &&
      equipments.every((equipment) => selectedEquipments.includes(equipment.id)),
    [equipments, selectedEquipments]
  );

  const toggleEquipment = (id: string) => {
    setSelectedEquipments((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );

    if (errors.general) {
      setErrors((prev) => ({ ...prev, general: undefined }));
    }
  };

  const handleSelectAllEquipments = () => {
    setSelectedEquipments(
      areAllEquipmentsSelected ? [] : equipments.map((equipment) => equipment.id)
    );
  };

  const mapServerErrorToField = (message: string) => {
    const lower = message.toLowerCase();

    if (lower.includes("name")) {
      return { name: message };
    }
    if (lower.includes("capacity")) {
      return { capacity: message };
    }
    if (lower.includes("location")) {
      return { location: message };
    }

    return { general: message };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedName = name.trim();
    const normalizedLocation = location.trim();
    const parsedCapacity = Number(capacity);
    const nextErrors: typeof errors = {};

    if (!normalizedName) {
      nextErrors.name = "Room name is required";
    } else if (normalizedName.length < 2 || normalizedName.length > 120) {
      nextErrors.name = "Room name must be between 2 and 120 characters";
    } else if (DIGITS_ONLY_PATTERN.test(normalizedName)) {
      nextErrors.name = "Room name cannot contain only numbers";
    }

    if (!normalizedLocation) {
      nextErrors.location = "Room location is required";
    } else if (normalizedLocation.length < 2 || normalizedLocation.length > 160) {
      nextErrors.location = "Room location must be between 2 and 160 characters";
    }

    if (
      !Number.isInteger(parsedCapacity) ||
      parsedCapacity < 1 ||
      parsedCapacity > 5000
    ) {
      nextErrors.capacity = "Room capacity must be an integer between 1 and 5000";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      await onSubmit({
        name: normalizedName,
        capacity: parsedCapacity,
        location: normalizedLocation,
        status,
        equipmentIds: Array.from(new Set(selectedEquipments)),
      });
    } catch (err: unknown) {
      let message = "Failed to save room";

      if (err instanceof Error && err.message) {
        message = err.message;
      }

      setErrors(mapServerErrorToField(message));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField label="Room Name" error={errors.name}>
        <Input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (errors.name || errors.general) {
              setErrors((prev) => ({
                ...prev,
                name: undefined,
                general: undefined,
              }));
            }
          }}
          className={`h-10 rounded-xl ${errors.name ? "border-red-500" : ""}`}
          placeholder="e.g. Engineering Lab 2"
          disabled={isSubmitting}
        />
      </FormField>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Capacity" error={errors.capacity}>
          <Input
            type="number"
            min={1}
            max={5000}
            value={capacity}
            onChange={(event) => {
              setCapacity(event.target.value);
              if (errors.capacity || errors.general) {
                setErrors((prev) => ({
                  ...prev,
                  capacity: undefined,
                  general: undefined,
                }));
              }
            }}
            className={`h-10 rounded-xl ${errors.capacity ? "border-red-500" : ""}`}
            placeholder="e.g. 60"
            disabled={isSubmitting}
          />
        </FormField>

        <FormField label="Location" error={errors.location}>
          <Input
            value={location}
            onChange={(event) => {
              setLocation(event.target.value);
              if (errors.location || errors.general) {
                setErrors((prev) => ({
                  ...prev,
                  location: undefined,
                  general: undefined,
                }));
              }
            }}
            className={`h-10 rounded-xl ${errors.location ? "border-red-500" : ""}`}
            placeholder="e.g. Block C, Floor 1"
            disabled={isSubmitting}
          />
        </FormField>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Equipments
          </label>
          <Button
            type="button"
            variant="outline"
            onClick={handleSelectAllEquipments}
            className="h-8 rounded-full px-3 text-xs"
            disabled={isSubmitting || equipments.length === 0}
          >
            {areAllEquipmentsSelected ? "Clear all" : "Select all"}
          </Button>
        </div>
        <div className="max-h-36 overflow-y-auto rounded-none border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex flex-wrap gap-2">
            {equipments.map((equipment) => {
              const selected = selectedEquipments.includes(equipment.id);
              return (
                <button
                  key={equipment.id}
                  type="button"
                  onClick={() => toggleEquipment(equipment.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    selected
                      ? "border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-900"
                      : "border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {equipment.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {errors.general ? <p className="text-sm text-red-500">{errors.general}</p> : null}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="h-10 rounded-xl"
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" className="h-10 rounded-xl" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
