import { useState } from "react";

import { Button } from "@/components/ui/button";
import ModalCard from "./ModalCard";

type ConfirmModalProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  loadingLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  error?: string | null;
};

export default function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Delete",
  loadingLabel,
  cancelLabel = "Cancel",
  isLoading = false,
  error = null,
}: ConfirmModalProps) {
  const [internalLoading, setInternalLoading] = useState(false);
  const busy = isLoading || internalLoading;

  const handleConfirm = async () => {
    try {
      setInternalLoading(true);
      await onConfirm();
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <ModalCard open={open} onClose={onClose} maxWidth="max-w-md">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>

      {error ? (
        <div className="mt-4 rounded-none border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          {error}
        </div>
      ) : null}

      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          onClick={handleConfirm}
          disabled={busy}
          className="bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:text-white dark:hover:bg-red-500"
        >
          {busy ? loadingLabel ?? `${confirmLabel}ing...` : confirmLabel}
        </Button>
      </div>
    </ModalCard>
  );
}
