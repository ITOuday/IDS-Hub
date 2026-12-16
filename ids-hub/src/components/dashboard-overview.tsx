import type { CommercialDeskData } from "@/lib/commercial";
import { ArrowUpRight, CalendarDays, CheckCircle2, Headphones, LayoutGrid, ListChecks } from "lucide-react";
import { sharedStates, type WorkspaceData } from "@/lib/workspaces";
import type { TeamTask } from "@/lib/team-work";
import type { WorkspaceExtras } from "@/lib/workspace-extras";

type Destination = "personal" | "shared" | "support" | "commercial";
const dayLabel = new Intl.DateTimeFormat("fr-TN", { day: "numeric", month: "short", timeZone: "UTC" });

export function DashboardOverview({ data, extras, assignedTasks, commercial, navigate }: {
  data: WorkspaceData;
  extras: WorkspaceExtras | null;
  assignedTasks: TeamTask[];
  commercial?: CommercialDeskData | null;
  navigate: (destination: Destination, section?: "planning" | "review") => void;
}) {
  const tasks = data.personal.filter((entry) => entry.kind === "task");
  const taskCount = tasks.length + assignedTasks.length;
  const complete = tasks.filter((task) => task.status === "done").length + assignedTasks.filter((task) => task.status === "done").length;
  const open = taskCount - complete;
  const inReview = data.shared.filter((item) => item.kind === "content" && item.status === "submitted");
  const awaiting = data.lead ? inReview.length : inReview.filter((item) => item.creator_id === data.userId).length;
  const supportOpen = extras?.requests.filter((request) => request.status !== "resolved").length ?? null;
  const upcoming = [
    ...tasks.filter((entry) => entry.status !== "done" && entry.due_on)
      .map((entry) => ({ id: entry.id, title: entry.title, date: entry.due_on!, label: "Personnel", region: "personal" as const })),
    ...assignedTasks.filter((entry) => entry.status !== "done" && entry.due_on)
      .map((entry) => ({ id: entry.id, title: entry.title, date: entry.due_on!, label: "Équipe", region: "personal" as const })),
    ...data.shared.filter((entry) => entry.due_on && entry.status !== "published" && entry.status !== "done")
      .map((entry) => ({ id: entry.id, title: entry.title, date: entry.due_on!, label: "Marketing", region: "shared" as const })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const ratio = taskCount ? Math.round(100 * complete / taskCount) : 0;
  const sharedDrafts = data.shared.filter((item) => item.kind === "content" && ["draft", "changes_requested"].includes(item.status)).length;
  const approved = data.shared.filter((item) => item.kind === "content" && ["approved", "published"].includes(item.status)).length;
  const reviewTotal = sharedDrafts + inReview.length + approved;
  const lanes = [
    { label: "En préparation", count: sharedDrafts, state: "draft" },
    { label: sharedStates.submitted, count: inReview.length, state: "submitted" },
    { label: "Validés ou publiés", count: approved, state: "approved" },
  ];

  return (
    <section className="ids-dashboard" aria-labelledby="ids-dashboard-title">
      <header className="ids-dashboard-banner">
        <div>
          <h2 id="ids-dashboard-title">Vue d’ensemble</h2>
          <p>Vos priorités, les prochaines échéances et les actions à suivre.</p>
        </div>
        <LayoutGrid size={26} aria-hidden="true" />
      </header>
      <div className="ids-dashboard-metrics">
        <button type="button" className="ids-metric" onClick={() => navigate("personal")}>
          <span className="ids-metric-icon"><ListChecks size={17} /></span><ArrowUpRight size={15} aria-hidden="true" />
          <strong>{open}</strong><span>Mes tâches à traiter</span>
        </button>
        {data.sharedTeamId && <button type="button" className="ids-metric ids-metric-review" onClick={() => navigate("shared", "review")}>
          <span className="ids-metric-icon"><CheckCircle2 size={17} /></span><ArrowUpRight size={15} aria-hidden="true" />
          <strong>{awaiting}</strong><span>{data.lead ? "Contenus à valider" : "Mes contenus en validation"}</span>
        </button>}
        {commercial?.teamId && <button type="button" className="ids-metric ids-metric-review" onClick={() => navigate("commercial")}>
          <span className="ids-metric-icon"><ListChecks size={17} /></span><ArrowUpRight size={15} aria-hidden="true" />
          <strong>{commercial.requests.filter((request) => request.status !== "done").length}</strong>
          <span>{commercial.lead ? "Demandes commerciales à traiter" : "Mes demandes commerciales en cours"}</span>
        </button>}
        <button type="button" className="ids-metric ids-metric-support" onClick={() => navigate("support")}>
          <span className="ids-metric-icon"><Headphones size={17} /></span><ArrowUpRight size={15} aria-hidden="true" />
          <strong>{supportOpen ?? "—"}</strong><span>{extras?.managesIt ? "Demandes IT ouvertes" : "Mes demandes IT ouvertes"}</span>
        </button>
      </div>
      <div className="ids-dashboard-layout">
        <section className="ids-dashboard-panel">
          <h3><CalendarDays size={17} /> Échéances</h3>
          {upcoming.length === 0 ? <p className="ids-dashboard-empty">Aucune échéance à afficher.</p> : <ul className="ids-dashboard-dates">
            {upcoming.map((entry) => <li key={entry.region + entry.id}>
              <button type="button" onClick={() => navigate(entry.region, "planning")}>
                <time dateTime={entry.date}>{dayLabel.format(new Date(entry.date))}</time>
                <span><strong>{entry.title}</strong><small>{entry.label}</small></span>
              </button>
            </li>)}
          </ul>}
        </section>
        <div className="ids-dashboard-stack">
          <section className="ids-dashboard-panel">
            <h3>Avancement personnel</h3>
            {taskCount ? <>
              <div className="ids-progress" role="progressbar" aria-label="Mes tâches terminées"
                aria-valuenow={ratio} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: ratio + "%" }} />
              </div>
              <p className="ids-dashboard-caption">{complete} sur {taskCount} tâches terminées</p>
            </> : <p className="ids-dashboard-empty">Aucune tâche personnelle ou attribuée pour le moment.</p>}
          </section>
          {data.sharedTeamId && <section className="ids-dashboard-panel">
            <h3>Suivi des contenus</h3>
            {reviewTotal ? <ul className="ids-dashboard-lanes">
              {lanes.map((lane) => <li key={lane.state}>
                <span>{lane.label}</span><strong>{lane.count}</strong>
                <div className="ids-progress" aria-hidden="true" data-stage={lane.state}><span style={{ width: 100 * lane.count / reviewTotal + "%" }} /></div>
              </li>)}
            </ul> : <p className="ids-dashboard-empty">Aucun contenu partagé pour le moment.</p>}
          </section>}
        </div>
      </div>
    </section>
  );
}
