type StatPillTone = "default" | "sky" | "emerald" | "amber";

type StatPillProps = {
  label: string;
  value: string | number;
  tone?: StatPillTone;
};

const toneClasses: Record<StatPillTone, string> = {
  default:
    "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
  sky: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200",
  emerald:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  amber:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
};

export default function StatPill({ label, value, tone = "default" }: StatPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm ${toneClasses[tone]}`}
    >
      <span>{label}:</span>
      <span className="font-semibold">{value}</span>
    </span>
  );
}
