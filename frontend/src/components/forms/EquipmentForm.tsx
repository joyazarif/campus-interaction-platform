import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormField from "./FormField";

type EquipmentFormProps = {
  initialName?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void> | void;
  onCancel: () => void;
};

const DIGITS_ONLY_PATTERN = /^\d+$/;

export default function EquipmentForm({
  initialName = "",
  submitLabel,
  onSubmit,
  onCancel,
}: EquipmentFormProps) {
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedName = name.trim();
    setNameError("");
    setFormError("");

    if (normalizedName.length < 2) {
      setNameError("Equipment name must be at least 2 characters");
      return;
    }

    if (normalizedName.length > 80) {
      setNameError("Equipment name must be at most 80 characters");
      return;
    }

    if (DIGITS_ONLY_PATTERN.test(normalizedName)) {
      setNameError("Equipment name cannot contain only numbers");
      return;
    }

    setIsSubmitting(true);

    try {
      await onSubmit(normalizedName);
    } catch (err: unknown) {
      let msg = "Failed to save equipment";

      if (err instanceof Error && err.message) {
        msg = err.message;
      }

      if (msg.toLowerCase().includes("name")) {
        setNameError(msg);
      } else {
        setFormError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField label="Equipment Name" error={nameError || formError}>
        <Input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (nameError || formError) {
              setNameError("");
              setFormError("");
            }
          }}
          placeholder="e.g. Projector"
          className={`h-10 rounded-xl ${nameError ? "border-red-500" : ""}`}
          disabled={isSubmitting}
        />
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {name.trim().length}/80
        </div>
      </FormField>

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
