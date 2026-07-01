import type { ReactNode } from "react";

type ModalCardProps = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
  className?: string;
  align?: "center" | "start";
};

export default function ModalCard({
  open,
  onClose,
  children,
  maxWidth = "max-w-lg",
  className = "",
  align = "center",
}: ModalCardProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 z-50 flex justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm ${
        align === "start" ? "items-start" : "items-center"
      }`}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`w-full ${maxWidth} rounded-none border border-slate-200 bg-white p-6 shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200 dark:border-slate-700 dark:bg-slate-900 ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
