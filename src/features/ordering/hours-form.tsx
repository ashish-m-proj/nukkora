import { saveHours } from "@/features/ordering/extra-actions";

const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
type Hours = { opens: string; closes: string; days: number[] } | null;

export function HoursForm({ shop, hours }: { shop: string; hours: Hours }) {
  return (
    <form action={saveHours} className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">Opening hours</h2>
      <p>{hours ? "Orders are accepted only during these hours." : "Not set yet, so orders are accepted at any time."}</p>
      <input type="hidden" name="shop" value={shop} />
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Opens<input className="field" type="time" name="opens" defaultValue={hours?.opens.slice(0, 5) ?? "09:00"} required /></label>
        <label className="label">Closes<input className="field" type="time" name="closes" defaultValue={hours?.closes.slice(0, 5) ?? "21:00"} required /></label>
      </div>
      <fieldset className="flex flex-wrap gap-3"><legend className="font-semibold">Open on</legend>
        {names.map((n, i) => <label key={n} className="flex gap-1"><input type="checkbox" name="days" value={i} defaultChecked={hours ? hours.days.includes(i) : true} />{n}</label>)}
      </fieldset>
      <button className="button">Save hours</button>
    </form>
  );
}
