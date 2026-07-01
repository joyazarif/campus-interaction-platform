import type { ReactNode } from "react";

type FormFieldProps = {
  label: ReactNode;
  children: ReactNode;
  error?: string;
  helperText?: string;
  className?: string;
};

export default function FormField({
  label,
  children,
  error,
  helperText,
  className = "",
}: FormFieldProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      {children}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      {helperText ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
      ) : null}
    </div>
  );
}
