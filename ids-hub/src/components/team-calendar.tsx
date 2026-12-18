import type { CommercialCalendarEntry } from "@/lib/commercial-collaboration";
import type { DeliveryData } from "@/lib/deliveries";
import type { CommercialDeskData } from "@/lib/commercial";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import { availabilityLabels, type Availability } from "@/lib/planning";
import type { TeamWorkspaceData } from "@/lib/team-work";
import type { WorkspaceData } from "@/lib/workspaces";

const zone = "Africa/Tunis";
const dateLabel = new Intl.DateTimeFormat("fr-TN", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" });
const weekLabel = new Intl.DateTimeFormat("fr-TN", { dateStyle: "medium", timeZone: "UTC" });

function shift(day: string, by: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}
function monday() {
  const fields = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date());
  const part = (key: string) => fields.find((value) => value.type === key)?.value;
  const day = part("year") + "-" + part("month") + "-" + part("day");
  return shift(day, -((new Date(day).getUTCDay() + 6) % 7));
}
function clock(value: number) {
  return String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
}
function minutes(value: FormDataEntryValue | null) {
  const [hours, mins] = String(value ?? "").split(":").map(Number);
  return hours * 60 + mins;
}

export function TeamCalendar({ data, workspace, commercialWork, commercial, deliveryData, onExpired }: {
  data: TeamWorkspaceData | null; workspace: WorkspaceData; commercialWork?:WorkspaceData | null; commercial?: CommercialDeskData | null; deliveryData?: DeliveryData | null; onExpired: (message?: string) => void;
}) {
  const [selected, setSelected] = useState("");
  const [week, setWeek] = useState(monday);
  const [commercialDates,setCommercialDates] = useState<CommercialCalendarEntry[]>([]);
  const [agendaError,setAgendaError] = useState("");
  const [entries, setEntries] = useState<Availability[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [allDay, setAllDay] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const teamId = selected || data?.teams[0]?.id || "";

  useEffect(() => {
    if (!teamId) return;
    let live = true;
    setLoading(true);
    setError("");
    accessRequest<{ entries: Availability[] }>("team-calendar?teamId=" + encodeURIComponent(teamId) + "&start=" + week)
      .then(({ entries }) => { if (live) setEntries(entries); })
      .catch((failure: unknown) => {
        if (!live) return;
        if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
        else setError(accessError(failure));
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [teamId, week, refresh, onExpired]);

  useEffect(() => {
    setCommercialDates([]);setAgendaError("");
    if(!teamId || teamId!==commercial?.teamId)return;
    let active=true;
    accessRequest<CommercialCalendarEntry[]>("commercial-calendar?start="+encodeURIComponent(week))
      .then((entries)=>{if(active)setCommercialDates(entries);})
      .catch((failure)=>{if(active)setAgendaError(accessError(failure));});
    return ()=>{active=false;};
  },[teamId,commercial?.teamId,week,refresh]);

  const roster = (data?.memberships ?? []).filter((member) => member.team_id === teamId && member.is_active);
  const days = Array.from({ length: 7 }, (_, index) => shift(week, index));
  const shared = commercialWork && teamId===commercialWork.sharedTeamId ? commercialWork.shared : teamId===workspace.sharedTeamId ? workspace.shared : [];
  const tasks = (data?.tasks ?? []).filter((task) => task.team_id === teamId);
  const runs = deliveryData?.teamId === teamId ? deliveryData.runs : [];
  const linked = new Set(runs.map((run) => run.request_id));
  const deliveries = commercial?.teamId === teamId
    ? commercial.requests.filter((row) => row.kind === "delivery" && row.scheduled_on && !linked.has(row.id)) : [];
  const dates = [...[...shared, ...tasks].flatMap((item) => [
    ...(item.starts_on ? [{ id: item.id + "-start", date: item.starts_on, title: item.title, label: "Début" }] : []),
    ...(item.due_on ? [{ id: item.id + "-due", date: item.due_on, title: item.title, label: "Échéance" }] : []),
  ]), ...deliveries.map((row) => ({ id: row.id, title: row.customer, date: row.scheduled_on!, label: "Livraison" })),
    ...runs.map((run) => ({ id: run.id, title: run.customer, date: run.scheduled_on, label: "Livraison"+(run.scheduled_time?" · "+run.scheduled_time.slice(0,5):"") })),
    ...commercialDates.filter((entry)=>!runs.some((run)=>run.id===entry.id))
      .map((entry)=>({id:entry.id+"-shared",title:entry.title,date:entry.day,label:entry.label+" · "+entry.member+(entry.at_time?" · "+entry.at_time.slice(0,5):"")}))].filter((event) => event.date >= week && event.date <= days[6]).sort((a, b) => a.date.localeCompare(b.date));

  async function save(action: string, input: object) {
    setError("");
    setBusy(true);
    try {
      const { entries: changed } = await accessRequest<{ entries: Availability[] }>(action, input);
      if (action === "availability-remove") setEntries((current) => current.filter((entry) => entry.id !== changed[0]?.id));
      else {
        const added = changed[0];
        if (added && added.day >= week && added.day <= days[6]) setEntries((current) => [...current, added]);
        setFormOpen(false);
        setAllDay(false);
      }
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setError(accessError(failure));
    } finally { setBusy(false); }
  }
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void save("availability-add", {
      teamId, day: fields.get("day"), availability: fields.get("availability"),
      startsMin: allDay ? 0 : minutes(fields.get("from")), endsMin: allDay ? 1440 : minutes(fields.get("to")),
    });
  }
  function goTo(next: string) { setWeek(next); setFormOpen(false); setAllDay(false); }

  return (
    <section className="ids-dashboard ids-calendar" aria-labelledby="ids-calendar-title">
      <header className="ids-dashboard-banner">
        <div><h2 id="ids-calendar-title">Calendrier d’équipe</h2><p>Disponibilités déclarées et dates de travail · Heure de Tunis</p></div>
        <CalendarDays size={26} aria-hidden="true" />
      </header>
      {!data ? <p role="status">Chargement des équipes…</p> : !teamId ? <p>Aucune équipe ne vous est attribuée.</p> : <>
        <div className="direction-section-header">
          <div className="direction-actions">
            {data.teams.length > 1 && <label className="team-field">Équipe<select value={teamId} disabled={busy}
              onChange={(event) => { setSelected(event.target.value); setFormOpen(false); }}>
              {data.teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
            </select></label>}
            <button type="button" className="text-button" aria-label="Semaine précédente" disabled={busy}
              onClick={() => goTo(shift(week, -7))}><ChevronLeft size={18} /></button>
            <strong>{weekLabel.format(new Date(week))} – {weekLabel.format(new Date(days[6]))}</strong>
            <button type="button" className="text-button" aria-label="Semaine suivante" disabled={busy}
              onClick={() => goTo(shift(week, 7))}><ChevronRight size={18} /></button>
            <button type="button" className="text-button" disabled={busy} onClick={() => goTo(monday())}>Cette semaine</button>
          </div>
          <button className="sign-in-button ids-calendar-add" type="button" disabled={busy || loading} aria-expanded={formOpen}
            onClick={() => setFormOpen(!formOpen)}><Plus size={16} /> Mes disponibilités</button>
        </div>
        {error && <p className="form-notice" role="alert">{error}{" "}
          <button type="button" className="text-button" onClick={() => setRefresh((value) => value + 1)}>Actualiser</button>
        </p>}
        {formOpen && <form className="team-task-form" onSubmit={add}>
          <fieldset disabled={busy}><legend>Ajouter un créneau</legend>
            <div className="team-form-row">
              <label className="team-field">Date<input type="date" name="day" defaultValue={week} required /></label>
              <label className="team-field">Disponibilité<select name="availability">
                {Object.entries(availabilityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select></label>
            </div>
            <label className="ids-calendar-all-day"><input type="checkbox" checked={allDay} onChange={(event) => setAllDay(event.target.checked)} /> Toute la journée</label>
            {!allDay && <div className="team-form-row">
              <label className="team-field">De<input type="time" name="from" defaultValue="09:00" required /></label>
              <label className="team-field">À<input type="time" name="to" defaultValue="17:00" required /></label>
            </div>}
            <button className="sign-in-button" type="submit">{busy ? "Enregistrement…" : "Enregistrer le créneau"}</button>
          </fieldset>
        </form>}
        {loading ? <p role="status">Chargement de la semaine…</p> : <div className="ids-calendar-scroll" tabIndex={0}>
          <table className="ids-calendar-grid">
            <thead><tr><th scope="col">Membre</th>{days.map((day) => <th scope="col" key={day}>{dateLabel.format(new Date(day))}</th>)}</tr></thead>
            <tbody>{roster.map((member) => <tr key={member.user_id}>
              <th scope="row">{member.display_name}{member.user_id === data.userId ? " (vous)" : ""}</th>
              {days.map((day) => {
                const slots = entries.filter((entry) => entry.team_id === teamId && entry.member_id === member.user_id && entry.day === day)
                  .sort((a, b) => a.starts_min - b.starts_min);
                return <td key={day}>{slots.length ? slots.map((entry) => <div className="ids-calendar-slot" data-state={entry.availability} key={entry.id}>
                  <strong>{availabilityLabels[entry.availability]}</strong>
                  <span>{entry.starts_min === 0 && entry.ends_min === 1440 ? "Journée" : clock(entry.starts_min) + "–" + clock(entry.ends_min)}</span>
                  {member.user_id === data.userId && <button type="button" aria-label="Retirer ce créneau" disabled={busy}
                    onClick={() => void save("availability-remove", { id: entry.id })}><X size={12} /></button>}
                </div>) : <span className="ids-calendar-empty">Non renseigné</span>}</td>;
              })}
            </tr>)}</tbody>
          </table>
        </div>}
        <section className="ids-dashboard-panel ids-calendar-agenda">
          <h3>Dates de travail cette semaine</h3>
          {agendaError&&<p className="form-notice" role="alert">{agendaError}{" "}<button type="button" className="text-button" onClick={()=>setRefresh((n)=>n+1)}>Actualiser</button></p>}
          {dates.length === 0 ? <p className="ids-dashboard-empty">Aucune date de travail à afficher.</p> :
            <ul className="ids-dashboard-dates">{dates.map((event) => <li key={event.id}>
              <time dateTime={event.date}>{dateLabel.format(new Date(event.date))}</time>
              <span><strong>{event.title}</strong><small>{event.label}</small></span>
            </li>)}</ul>}
        </section>
      </>}
    </section>
  );
}
