export type Hours = { opens: string; closes: string; days: number[] };

// Matches the database check: the day and the time, both in India.
export function openNow({ opens, closes, days }: Hours, at = new Date()) {
  const zone = "Asia/Kolkata";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(at.toLocaleDateString("en-US", { weekday: "short", timeZone: zone }));
  const time = at.toLocaleTimeString("en-GB", { hourCycle: "h23", timeZone: zone });
  return days.includes(day) && time >= opens && time <= closes;
}
