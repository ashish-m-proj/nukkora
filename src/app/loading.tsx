export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-4 motion-reduce:animate-none">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-56 rounded-lg bg-brand/10" />
      <div className="h-40 rounded-xl bg-brand/10" />
      <div className="grid gap-4 sm:grid-cols-3">{[1, 2, 3].map((n) => <div key={n} className="h-28 rounded-xl bg-brand/10" />)}</div>
    </div>
  );
}
