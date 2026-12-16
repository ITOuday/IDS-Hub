import { useState } from "react";
import type { PersonalEntry } from "@/lib/workspaces";
const format = new Intl.DateTimeFormat("fr-TN", { dateStyle: "medium", timeZone: "UTC" });
function today() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone:"Africa/Tunis", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts();
  const get = (key: string) => parts.find((part) => part.type === key)?.value;
  return get("year") + "-" + get("month") + "-" + get("day");
}
function shift(day: string, amount: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0,10);
}
export function PersonalPlanning({ entries, report }: { entries: PersonalEntry[]; report: boolean }) {
  const [start,setStart] = useState(() => report ? shift(today(),-29) : today());
  const [end,setEnd] = useState(() => report ? today() : shift(today(),6));
  const periodEntries = entries.filter((entry) => {
    const day = entry.created_at.slice(0,10);
    return day >= start && day <= end;
  });
  const dates = entries.flatMap((entry) => [
    ...(entry.starts_on ? [{ date: entry.starts_on, label: "Début", entry }] : []),
    ...(entry.due_on ? [{ date: entry.due_on, label: "Échéance", entry }] : []),
    ...(entry.kind === "activity" ? [{ date: entry.created_at.slice(0,10), label: "Activité", entry }] : []),
  ]).filter((event) => event.date >= start && event.date <= end).sort((a,b) => a.date.localeCompare(b.date));
  const metrics = [
    ["Tâches créées",periodEntries.filter((entry) => entry.kind === "task").length],
    ["Projets créés",periodEntries.filter((entry) => entry.kind === "project").length],
    ["Activités consignées",periodEntries.filter((entry) => entry.kind === "activity").length],
  ] as const;
  return <section className="ids-dashboard-panel ids-calendar-agenda">
    <h3>{report ? "Rapport personnel" : "Calendrier personnel"}</h3>
    <div className="team-form-row">
      <label className="team-field">Du<input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label className="team-field">Au<input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
    </div>
    {!start || !end || end < start ? <p>Choisissez une période valide.</p> : report ? <>
      <div className="ids-dashboard-metrics">{metrics.map(([label,count]) => <div className="ids-metric" key={label}>
        <strong>{count}</strong><span>{label}</span>
      </div>)}</div>
      <ul className="ids-dashboard-dates">{periodEntries.map((entry) => <li key={entry.id}>
        <time dateTime={entry.created_at}>{format.format(new Date(entry.created_at))}</time>
        <span><strong>{entry.title}</strong><small>{entry.kind === "activity" ? "Activité" : entry.status === "done" ? "Terminé" : "En cours"}</small></span>
      </li>)}</ul>
    </> : <ul className="ids-dashboard-dates">
      {!dates.length && <li>Aucune date de travail sur cette période.</li>}
      {dates.map(({entry,date,label}) => <li key={entry.id + label}>
        <time dateTime={date}>{format.format(new Date(date))}</time><span><strong>{entry.title}</strong><small>{label}</small></span>
      </li>)}
    </ul>}
  </section>;
}
