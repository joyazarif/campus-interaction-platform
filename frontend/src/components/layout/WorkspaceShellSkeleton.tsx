const skeletonBlockClassName =
  "overflow-hidden rounded-none bg-slate-200/80 dark:bg-slate-800/80";

const shimmerClassName =
  "relative before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.5s_infinite] before:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.45),transparent)] dark:before:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.1),transparent)]";

const SkeletonBlock = ({
  className,
}: {
  className: string;
}) => <div className={`${skeletonBlockClassName} ${shimmerClassName} ${className}`} />;

export default function WorkspaceShellSkeleton() {
  return (
    <div className="relative flex min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(16,59,59,0.08),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(11,126,194,0.08),transparent_30%),linear-gradient(180deg,#f8fafc_0%,#eef2f7_100%)] text-slate-900 dark:bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.08),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.08),transparent_26%),linear-gradient(180deg,#0f172a_0%,#111827_100%)] dark:text-white">
      <div className="hidden border-r border-slate-200/80 bg-white/70 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/70 md:flex md:w-64 md:flex-col">
        <div className="px-5 pb-5 pt-6">
          <SkeletonBlock className="h-10 w-36 rounded-none" />
        </div>
        <div className="space-y-3 px-4">
          <SkeletonBlock className="h-12 w-full rounded-none" />
          <SkeletonBlock className="h-12 w-[88%] rounded-none" />
          <SkeletonBlock className="h-12 w-full rounded-none" />
          <SkeletonBlock className="h-12 w-[82%] rounded-none" />
          <SkeletonBlock className="mt-8 h-24 w-full rounded-none" />
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 h-16 border-b border-slate-200/80 bg-white/78 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/78 sm:px-6">
          <div className="flex h-full items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <SkeletonBlock className="h-10 w-10 rounded-xl md:hidden" />
              <SkeletonBlock className="h-7 w-32 rounded-xl" />
            </div>

            <div className="flex items-center gap-2">
              <SkeletonBlock className="hidden h-10 w-32 rounded-xl sm:block" />
              <SkeletonBlock className="h-10 w-10 rounded-xl" />
              <SkeletonBlock className="h-10 w-10 rounded-xl" />
              <SkeletonBlock className="h-10 w-24 rounded-xl" />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
            <section className="grid gap-4 lg:grid-cols-[1.5fr_0.9fr]">
              <SkeletonBlock className="h-44 w-full rounded-none" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <SkeletonBlock className="h-20 w-full rounded-none" />
                <SkeletonBlock className="h-20 w-full rounded-none" />
              </div>
            </section>

            <section className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
              <SkeletonBlock className="h-80 w-full rounded-none" />
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <SkeletonBlock className="h-36 w-full rounded-none" />
                <SkeletonBlock className="h-36 w-full rounded-none" />
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-3">
              <SkeletonBlock className="h-28 w-full rounded-none" />
              <SkeletonBlock className="h-28 w-full rounded-none" />
              <SkeletonBlock className="h-28 w-full rounded-none" />
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
