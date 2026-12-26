import Link from "next/link";

export const active = ["pending", "accepted", "preparing", "ready_for_pickup", "out_for_delivery", "delivered"];
const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export function lastWeek() {
  const days = Array.from({ length: 7 }, (_, i) => day(new Date(Date.now() - (6 - i) * 864e5)));
  return { days, since: `${days[0]}T00:00:00+05:30`, today: days[6] };
}

export function byDay(days: string[], orders: { created_at: string; total: number; status: string }[]) {
  return days.map((d) => ({ d, value: orders.filter((o) => o.status === "completed" && day(new Date(o.created_at)) === d)
    .reduce((sum, o) => sum + Number(o.total), 0) }));
}

export function Kpis({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([k, v], i) => (
        <div key={k} className="card relative overflow-hidden p-4 before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-leaf">
          <svg viewBox="0 0 24 24" className={`mb-3 h-10 w-10 rounded-xl p-2 ${["bg-green-100 text-green-800", "bg-amber-100 text-amber-800", "bg-orange-100 text-orange-800", "bg-sky-100 text-sky-800"][i % 4]}`} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={["M4 10v10h16V10M3 10l2-6h14l2 6z", "M7 4h10v17H7zM10 9h4M10 14h4", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 3", "M4 20V10M10 20V4M16 20v-7M22 20H2"][i % 4]} /></svg>
          <dt className="text-xs text-ink/70">{k}</dt><dd className="text-2xl font-extrabold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Line({ data }: { data: { d: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((x) => x.value));
  const points = data.map((x, i) => `${10 + i * 50},${110 - (x.value / max) * 100}`).join(" ");
  return (
    <figure>
      <svg viewBox="0 0 320 120" className="w-full text-brand" role="img" aria-label={data.map((x) => `${x.d}: ₹${x.value}`).join(", ")}>
        {[10, 60, 110].map((y) => <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="currentColor" opacity=".12" />)}
        <polygon points={`10,110 ${points} 310,110`} fill="currentColor" opacity=".1" />
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
        {points.split(" ").map((p) => <circle key={p} cx={p.split(",")[0]} cy={p.split(",")[1]} r="3" fill="white" stroke="currentColor" />)}
      </svg>
      <figcaption className="flex justify-between text-[10px] text-ink/60">{data.map((x) => <span key={x.d}>{new Date(x.d).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}</span>)}</figcaption>
    </figure>
  );
}

export function Actions({ items }: { items: [string, string, string][] }) {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-3 gap-3 text-center text-sm font-semibold">
      {items.map(([href, label, path]) => (
        <Link key={label} href={href} className="card flex flex-col items-center gap-2 p-4 hover:bg-cream">
          <svg viewBox="0 0 24 24" className="h-11 w-11 rounded-full bg-brand p-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function Panel({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="card min-w-0 p-4">
      <div className="mb-3 flex justify-between gap-2"><h2 className="font-sans font-bold">{title}</h2>{href && <Link className="text-sm text-leaf underline" href={href}>See all</Link>}</div>
      {children}
    </section>
  );
}

const tones: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900", preparing: "bg-orange-100 text-orange-900", "ready for pickup": "bg-green-100 text-green-900",
  completed: "bg-green-100 text-green-900", "out of stock": "bg-red-50 text-danger",
};

export function Rows({ rows, empty }: { rows: [string, string, string, string?][]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-ink/70">{empty}</p>;
  return (
    <ul className="divide-y divide-brand/10 text-sm">
      {rows.map(([key, main, side, href]) => {
        const row = <><span className="min-w-0 truncate">{main}</span><span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold capitalize ${tones[side] ?? "bg-cream"}`}>{side}</span></>;
        return <li key={key}>{href ? <Link href={href} className="flex justify-between gap-3 py-2">{row}</Link> : <div className="flex justify-between gap-3 py-2">{row}</div>}</li>;
      })}
    </ul>
  );
}

export function Bars({ data }: { data: { d: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((x) => x.value));
  return (
    <div className="flex h-44 items-end gap-2">
      {data.map((x) => (
        <div key={x.d} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-[10px]">
          <span>{x.value ? `₹${Math.round(x.value).toLocaleString("en-IN")}` : ""}</span>
          <div className={`w-full max-w-8 rounded-t ${x.value === max ? "bg-brand" : "bg-leaf/60"}`} style={{ height: `${(x.value / max) * 75}%`, minHeight: 2 }} />
          <span className="text-ink/60">{x.d.slice(8)}</span>
        </div>
      ))}
    </div>
  );
}
