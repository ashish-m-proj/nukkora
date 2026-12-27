export const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
export const monthsBack = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - (n - 1 - i)); return d.toISOString().slice(0, 7); });

export function Stats({ items }: { items: [string, string | number, string?][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:flex">
      {items.map(([label, value, note]) => (
        <div key={label} className="rounded-xl border border-brand/15 bg-paper p-4 xl:flex-1">
          <dt className="text-xs font-semibold text-ink/60">{label}</dt>
          <dd className="mt-1 text-2xl font-extrabold tabular-nums text-ink">{value}</dd>
          {note && <dd className="text-xs text-leaf">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-xl border border-brand/15 bg-paper p-4 ${className}`}><h2 className="mb-3 font-sans text-sm font-extrabold">{title}</h2>{children}</section>;
}

export function Bars({ data, format = String }: { data: [string, number][]; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map(([, v]) => v));
  return (
    <ol className="flex h-52 items-end gap-3 border-b border-brand/15">
      {data.map(([label, v]) => (
        <li key={label} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs">
          <span className="tabular-nums">{format(v)}</span>
          <span className="w-full max-w-14 rounded-t bg-leaf/70" style={{ height: `${(v / max) * 75}%`, minHeight: 2 }} />
          <span className="text-ink/60">{new Date(`${label}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</span>
        </li>
      ))}
    </ol>
  );
}
