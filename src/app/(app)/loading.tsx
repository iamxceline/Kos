/** Shown for a moment while someone's personal content is fetched. */
export default function Loading() {
  return (
    <div className="px-5 pt-8" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="animate-pulse">
        <div className="h-3 w-28 rounded-full bg-linen" />
        <div className="mt-4 h-8 w-3/4 rounded-full bg-linen" />
        <div className="mt-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-linen" />
          <div className="h-3 w-40 rounded-full bg-linen" />
        </div>
        <div className="mt-5 aspect-[4/5] w-full rounded-soft bg-linen" />
      </div>
    </div>
  );
}
