type MetricCardProps = {
  label: string;
  value: string | number;
  tone?: "slate" | "sky" | "emerald" | "amber";
};

const toneClasses: Record<NonNullable<MetricCardProps["tone"]>, string> = {
  slate: "border-slate-200/90 bg-slate-50/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200",
  sky: "border-sky-200/90 bg-sky-50/80 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200",
  emerald: "border-emerald-200/90 bg-emerald-50/80 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  amber: "border-amber-200/90 bg-amber-50/80 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
};

export default function MetricCard({ label, value, tone = "slate" }: MetricCardProps) {
  return (
    <div className={`rounded-none border p-4 ${toneClasses[tone]}`}>
      <p className="text-sm font-medium opacity-80">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-slate-50">
        {value}
      </p>
    </div>
  );
}
