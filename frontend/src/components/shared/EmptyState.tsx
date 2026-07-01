import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-none border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400 ${className}`}
    >
      <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-none bg-slate-100 dark:bg-slate-800">
        <Icon className="size-6 text-slate-500 dark:text-slate-300" />
      </div>
      <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-50">
        {title}
      </h2>
      <p className="mt-2">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
