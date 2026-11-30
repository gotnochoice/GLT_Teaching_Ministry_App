/** Placeholder while a dashboard page loads, so a slow connection doesn't look frozen. */
export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-56 rounded-lg bg-line" />
      <div className="h-4 w-80 max-w-full rounded bg-line" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-line/70" />)}
      </div>
      <div className="h-64 rounded-2xl bg-line/60" />
    </div>
  );
}
