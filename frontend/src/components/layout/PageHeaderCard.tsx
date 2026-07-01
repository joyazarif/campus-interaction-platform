import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type HeaderMetricTone = "default" | "sky" | "blue" | "emerald" | "amber";
type HeaderVariant = "default" | "management";

type HeaderMetric = {
  label: string;
  value: ReactNode;
  tone?: HeaderMetricTone;
};

const metricToneClasses: Record<HeaderMetricTone, string> = {
  default:
    "border-slate-200/80 bg-white/90 text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200",
  sky: "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200",
  emerald:
    "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200",
  amber:
    "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200",
  blue:
    "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200",
};

const managementMetricToneClasses: Record<HeaderMetricTone, string> = {
  default: "text-slate-600 dark:text-slate-300",
  sky: "text-sky-700 dark:text-sky-300",
  emerald: "text-emerald-700 dark:text-emerald-300",
  amber: "text-amber-700 dark:text-amber-300",
  blue: "text-sky-700 dark:text-sky-300",
};

const managementMetricDotClasses: Record<HeaderMetricTone, string> = {
  default: "bg-slate-400/60 dark:bg-slate-500",
  sky: "bg-sky-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  blue: "bg-sky-500",
};

export default function PageHeaderCard({
  icon: Icon,
  eyebrow,
  title,
  action,
  metrics = [],
  variant = "default",
}: {
  icon: LucideIcon;
  eyebrow?: string;
  title: string;
  action?: ReactNode;
  metrics?: HeaderMetric[];
  variant?: HeaderVariant;
}) {
  if (variant === "management") {
    return (
      <section className="rounded-none border border-slate-200/80 bg-white/90 px-5 py-5 shadow-sm sm:px-7 sm:py-6 dark:border-slate-700/80 dark:bg-slate-900/80">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-none border border-slate-200 bg-slate-50 text-emerald-950 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300">
                <Icon className="size-8" />
              </div>

              <div className="min-w-0 pt-1">
                {eyebrow ? (
                  <p className="text-sm font-semibold uppercase tracking-[0.28em] text-slate-500 dark:text-slate-400">
                    {eyebrow}
                  </p>
                ) : null}
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-50 sm:text-[2.15rem]">
                  {title}
                </h1>

                {metrics.length > 0 ? (
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                    {metrics.map((metric) => {
                      const tone = metric.tone ?? "default";
                      return (
                        <div
                          key={metric.label}
                          className={`inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/75 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900/70 ${managementMetricToneClasses[tone]}`}
                        >
                          {tone !== "default" ? (
                            <span
                              className={`size-2.5 rounded-full ${managementMetricDotClasses[tone]}`}
                            />
                          ) : null}
                          <span className="font-semibold text-slate-950 dark:text-slate-50">
                            {metric.value}
                          </span>
                          <span className="font-medium">{metric.label}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {action ? <div className="shrink-0 lg:self-start">{action}</div> : null}
        </div>
      </section>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-none border border-slate-200/80 bg-white/90 p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900/80">
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
            <Icon className="size-5" />
          </div>
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                {eyebrow}
              </p>
            ) : null}
            <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
              {title}
            </h1>
          </div>
        </div>

        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      {metrics.length > 0 ? (
        <div className="relative mt-4 flex flex-wrap gap-2">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${metricToneClasses[metric.tone ?? "default"]}`}
            >
              <span className="text-xs font-medium uppercase tracking-wide opacity-75">
                {metric.label}
              </span>
              <span className="font-semibold">{metric.value}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
