import { CommercialConversation,CommercialNotices } from "./commercial-collaboration";
import type { CommercialCollaboration } from "@/lib/commercial-collaboration";
import { QuoteDesk } from "./quote-desk";
import type { QuoteData } from "@/lib/quotes";
import { DeliveryDesk } from "./delivery-desk";
import { QuickLogisticsLog } from "./quick-logistics-log";
import type { DeliveryData } from "@/lib/deliveries";
import type { CommercialRequest } from "@/lib/commercial";
import { QuickSalesLog } from "./quick-sales-log";
import { CommercialDesk } from "./commercial-desk";
import { PersonalPlanning } from "./personal-planning";
import type { CommercialDeskData } from "@/lib/commercial";
import { planningInput } from "@/lib/planning";
import { PlanDetails, PlanFields } from "./planning-fields";
import { TeamCalendar } from "./team-calendar";
import type { TeamWorkspaceData } from "@/lib/team-work";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, ChevronRight, FolderKanban, Headphones, LayoutDashboard, Lightbulb, ListChecks, Megaphone, Monitor, Plus, Video } from "lucide-react";
import { DashboardOverview } from "./dashboard-overview";
import { ContentFiles, ItDesk } from "./workspace-extras";
import type { TeamTask } from "@/lib/team-work";
import type { ContentFile, WorkspaceExtras } from "@/lib/workspace-extras";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import {
  sharedKinds, sharedStates, workspaceCategories,
  type PersonalEntry, type SharedEntry, type SharedKind, type WorkspaceData,
} from "@/lib/workspaces";

type Region = "overview" | "personal" | "shared" | "support" | "calendar" | "team" | "commercial" | "personal-calendar" | "report" | "deliveries" | "quotes";
type SharedView = "projects" | "planning" | "ideas" | "review";
type FormMode = "task" | "activity" | "personal-project" | "objective" | "appointment" | SharedKind;

const sharedViews = [
  { id: "projects", title: "Projets & campagnes", icon: FolderKanban },
  { id: "planning", title: "Calendrier éditorial", icon: CalendarDays },
  { id: "ideas", title: "Boîte à idées", icon: Lightbulb },
  { id: "review", title: "Validations", icon: ListChecks },
] as const;
const categoryIcons = { digital: Monitor, it: Headphones, marketing: Megaphone, tracking: ListChecks, content: Video, social: Megaphone, events: CalendarDays, campaign: FolderKanban };
const fallbackCategories = [["tracking", "Mon travail", "Tâches et activités"]] as const;

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-TN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));
}

export function Workspaces({ journey, onExpired, teamTasks, assignedTasks, teamData }: {
  journey: string;
  onExpired: (message?: string) => void;
  teamTasks: ReactNode;
  assignedTasks: TeamTask[];
  teamData: TeamWorkspaceData | null;
}) {
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [region, setRegion] = useState<Region>(journey === "logistics" ? "deliveries" : journey === "front_office" ? "quotes" : "overview");
  const [commercial, setCommercial] = useState<CommercialDeskData | null>(null);
  const [commercialError, setCommercialError] = useState("");
  const [commercialWork,setCommercialWork] = useState<WorkspaceData | null>(null);
  const [collaboration,setCollaboration] = useState<CommercialCollaboration | null>(null);
  const [hubView,setHubView] = useState<"requests"|"projects"|"notices">("requests");
  const [requestFocus,setRequestFocus] = useState<string | null>(null);
  const [hubError,setHubError] = useState("");
  const [editing, setEditing] = useState<PersonalEntry | null>(null);
  const commercialRole = journey === "sales_coordination";
  const salesRole = journey === "sales";
  const logisticsRole = journey === "logistics";
  const quickRole = salesRole || logisticsRole;
  const deliveryRole = commercialRole || logisticsRole;
  const frontOfficeRole = journey === "front_office";
  const quoteRole = frontOfficeRole || commercialRole || salesRole || logisticsRole || journey === "operations";
  const personalTools = commercialRole || quickRole || frontOfficeRole;
  const [quoteData,setQuoteData] = useState<QuoteData | null>(null);
  const [quoteError,setQuoteError] = useState("");
  const [quoteFocus,setQuoteFocus] = useState<string | null>(null);
  const [deliveryData,setDeliveryData] = useState<DeliveryData | null>(null);
  const [deliveryError,setDeliveryError] = useState("");
  const [deliveryRequest,setDeliveryRequest] = useState<CommercialRequest | null>(null);
  const [quick, setQuick] = useState(false);
  const [logged, setLogged] = useState(false);
  const [extras, setExtras] = useState<WorkspaceExtras | null>(null);
  const [extrasError, setExtrasError] = useState("");
  const [view, setView] = useState<SharedView>("projects");
  const [category, setCategory] = useState("");
  const [mode, setMode] = useState<FormMode | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const groups = journey === "digital" || journey === "marketing" || journey === "sales_coordination" || journey === "sales" || journey === "logistics" || journey === "front_office" ? workspaceCategories[journey] : fallbackCategories;

  useEffect(() => {
    let active = true;
    accessRequest<WorkspaceData>("workspaces").then((data) => { if (active) setWorkspace(data); })
      .catch((failure: unknown) => {
        if (!active) return;
        if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
        else setError(accessError(failure));
      });
    accessRequest<WorkspaceExtras>("workspace-extras").then((data) => {
      if (active) { setExtras(data); setExtrasError(""); }
    }).catch((failure: unknown) => {
      if (active) setExtrasError(accessError(failure));
    });
    accessRequest<CommercialDeskData>("commercial-desk").then((data) => {
      if (active) { setCommercial(data); setCommercialError(""); }
    }).catch((failure: unknown) => { if (active) setCommercialError(accessError(failure)); });
    if (deliveryRole) accessRequest<DeliveryData>("delivery-desk").then((data) => {
      if (active) {setDeliveryData(data);setDeliveryError("");}
    }).catch((failure: unknown) => { if (active) setDeliveryError(accessError(failure)); });
    if (quoteRole) accessRequest<QuoteData>("quote-desk").then((data) => {
      if (active) {setQuoteData(data);setQuoteError("");}
    }).catch((failure: unknown) => { if (active) setQuoteError(accessError(failure)); });
    return () => { active = false; };
  }, [onExpired, retry, deliveryRole, quoteRole]);

  async function reloadQuotes() {
    setQuoteData(await accessRequest<QuoteData>("quote-desk"));
    setQuoteError("");
    void reloadCommercial().catch(()=>{});
  }

  async function reloadDeliveries() {
    const [data,requests] = await Promise.all([
      accessRequest<DeliveryData>("delivery-desk"), accessRequest<CommercialDeskData>("commercial-desk"),
    ]);
    setDeliveryData(data);
    setCommercial(requests);
  }

  const commercialTeam = commercial?.teamId;
  useEffect(() => {
    if (!commercialTeam) return;
    let active = true;
    async function refresh() {
      if (document.visibilityState === "hidden") return;
      try {
        const [work,collab,requests,quotes]=await Promise.all([
          accessRequest<WorkspaceData>("workspaces?teamScope=commercial"),
          accessRequest<CommercialCollaboration>("commercial-collaboration"),
          accessRequest<CommercialDeskData>("commercial-desk"),
          region==="quotes" ? accessRequest<QuoteData>("quote-desk") : Promise.resolve(null),
        ]);
        if(active){
          setCommercialWork(work);setCollaboration(collab);setCommercial(requests);setHubError("");
          if(quotes)setQuoteData(quotes);
        }
      } catch(failure) {
        if(active) setHubError(accessError(failure));
      }
    }
    void refresh();
    const timer=window.setInterval(()=>void refresh(),30000);
    window.addEventListener("focus",refresh);
    return ()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[commercialTeam,region,retry]);

  async function reloadCollaboration() {
    const [data,requests]=await Promise.all([
      accessRequest<CommercialCollaboration>("commercial-collaboration"),
      accessRequest<CommercialDeskData>("commercial-desk"),
    ]);
    setCollaboration(data);setCommercial(requests);setHubError("");
  }

  async function runCommercialProject(action:string,data:object) {
    setBusy(true);setHubError("");
    try {
      await accessRequest(action,{...data,teamScope:"commercial"});
      try { setCommercialWork(await accessRequest<WorkspaceData>("workspaces?teamScope=commercial")); }
      catch {setHubError("Modification enregistrée. Actualisez pour voir le dernier état.");}
      return true;
    } catch(failure) {
      if(failure instanceof AccessRequestError && failure.status===401) onExpired(failure.message);
      else setHubError(accessError(failure));
      return false;
    } finally {setBusy(false);}
  }
  function createCommercialProject(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f=new FormData(event.currentTarget);
    void runCommercialProject("shared-work",{title:f.get("title"),details:f.get("details"),
      dueOn:f.get("dueOn")||null,kind:"project",projectId:null,...planningInput(f)}).then((ok)=>{if(ok)setMode(null);});
  }

  async function reloadCommercial() {
    setCommercial(await accessRequest<CommercialDeskData>("commercial-desk"));
  }

  async function reloadExtras() {
    setExtras(await accessRequest<WorkspaceExtras>("workspace-extras"));
    setExtrasError("");
  }

  function navigate(destination: Region, section?: SharedView) {
    setRegion(destination);
    setQuoteFocus(null);
    setRequestFocus(null);
    setDeliveryRequest(null);
    setQuick(false);
    setLogged(false);
    if (section && destination === "shared") setView(section);
    setMode(null);
    setEditing(null);
    setError("");
  }

  async function run(action: string, data: object): Promise<boolean> {
    setError("");
    setBusy(true);
    try {
      await accessRequest(action, data);
      try {
        setWorkspace(await accessRequest<WorkspaceData>("workspaces"));
      } catch {
        setError("Modification enregistrée. Actualisez l’espace pour voir le dernier état.");
      }
      return true;
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setError(accessError(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode) return;
    const fields = new FormData(event.currentTarget);
    const base = { title: fields.get("title"), details: fields.get("details"), dueOn: fields.get("dueOn") || null, ...planningInput(fields) };
    const personal = mode === "task" || mode === "activity" || mode === "personal-project" || mode === "objective" || mode === "appointment";
    void run(personal ? (editing ? "personal-edit" : "personal-work") : "shared-work", personal
      ? { ...base, id: editing?.id, kind: mode === "personal-project" ? "project" : mode, category: fields.get("category"),
        eventDay: fields.get("eventDay"), eventTime: fields.get("eventTime"),
        calendarTeamId: commercialTeam && fields.get("shareCalendar")==="on" ? commercialTeam : null, target: fields.get("target"), progress: fields.get("progress") }
      : { ...base, kind: mode, projectId: fields.get("projectId") || null },
    ).then((success) => { if (success) { setMode(null); setEditing(null); } });
  }

  if (!workspace) return <div className="direction-workspace">
    {error ? <p className="form-notice" role="alert">{error}{" "}
      <button type="button" className="text-button" onClick={() => { setError(""); setRetry(retry + 1); }}>Réessayer</button>
    </p> : <p role="status">Chargement de votre espace de travail…</p>}
    {teamTasks}
  </div>;

  const visiblePersonal = workspace.personal.filter((entry) => !category || entry.category === category);
  const sharedProjects = workspace.shared.filter((item) => item.kind === "project" || item.kind === "campaign");
  const timeline = workspace.shared.filter((item) => item.due_on).sort((a, b) => (a.due_on ?? "").localeCompare(b.due_on ?? ""));
  const shown = view === "ideas" ? workspace.shared.filter((item) => item.kind === "idea")
    : view === "review" ? workspace.shared.filter((item) => item.kind === "content") : sharedProjects;

  return (
    <div className="direction-workspace">
      <nav className="direction-nav" aria-label="Espaces de travail">
        <button type="button" aria-pressed={region === "overview"} disabled={busy} onClick={() => navigate("overview")}>
          <LayoutDashboard size={16} aria-hidden="true" /> Vue d’ensemble
        </button>
        {quoteRole && (quoteData?.teamId || frontOfficeRole) && <button type="button" aria-pressed={region === "quotes"} disabled={busy}
          onClick={() => navigate("quotes")}>Devis</button>}
        {deliveryRole && <button type="button" aria-pressed={region === "deliveries"} disabled={busy}
          onClick={() => navigate("deliveries")}>{commercialRole ? "Planning livraisons" : "Livraisons"}</button>}
        <button type="button" aria-pressed={region === "personal"} disabled={busy} onClick={() => navigate("personal")}>
          <ListChecks size={16} aria-hidden="true" /> Mon espace
        </button>
        {workspace.sharedTeamId && <button type="button" aria-pressed={region === "shared"} disabled={busy} onClick={() => navigate("shared")}>
          <FolderKanban size={16} aria-hidden="true" /> Marketing & Digitalisation
        </button>}
        {commercialRole && <button type="button" aria-pressed={region === "team"} disabled={busy} onClick={() => navigate("team")}>Équipe commerciale</button>}
        {(commercial?.teamId || commercialRole) && <button type="button" aria-pressed={region === "commercial"} disabled={busy}
          onClick={() => navigate("commercial")}>Commercial & Logistique{collaboration?.notices.some((notice)=>!notice.read_at) && " · "+collaboration.notices.filter((notice)=>!notice.read_at).length}</button>}
        <button type="button" aria-pressed={region === "calendar"} disabled={busy} onClick={() => navigate("calendar")}>
          <CalendarDays size={16} aria-hidden="true" /> Calendrier
        </button>
        <button type="button" aria-pressed={region === "support"} disabled={busy} onClick={() => navigate("support")}>
          <Headphones size={16} aria-hidden="true" /> Support IT
        </button>
      </nav>
      {error && <p className="form-notice" role="alert">{error}{" "}
        <button className="text-button" type="button" disabled={busy}
          onClick={() => { setError(""); setRetry((value) => value + 1); }}>Actualiser</button>
      </p>}
      {region === "overview" ? <>
        {salesRole && <div className="direction-actions ids-calendar-agenda">
          <button type="button" className="sign-in-button" onClick={() => { navigate("personal"); setQuick(true); }}>
            <Plus size={16} /> Consigner une activité
          </button>
        </div>}
        <DashboardOverview data={workspace} extras={extras} assignedTasks={assignedTasks} commercial={commercial} navigate={navigate} />
        </>
        : region === "quotes" ? (quoteData?.teamId
          ? <QuoteDesk key={quoteFocus ?? "quotes"} data={quoteData} selectedId={quoteFocus} reload={reloadQuotes} onExpired={onExpired}
            collaboration={(quote)=><CommercialConversation data={collaboration} subjectId={quote.id} scope="request"
              request={quote} canPlan={quoteData.canProcess} comments={false} reload={async()=>{await Promise.all([reloadCollaboration(),reloadQuotes()]);}}
              onExpired={onExpired}/>} />
          : quoteError ? <p className="form-notice" role="alert">{quoteError}{" "}
            <button type="button" className="text-button" onClick={()=>setRetry((value)=>value+1)}>Réessayer</button></p>
          : <p>{quoteData ? "L’équipe Coordination commerciale doit être attribuée à votre compte." : "Chargement des devis…"}</p>)
        : region === "deliveries" ? (deliveryData?.teamId
          ? <DeliveryDesk key={deliveryRequest?.id ?? "delivery-desk"} data={deliveryData} request={deliveryRequest}
            reload={reloadDeliveries} onExpired={onExpired} availability={()=>navigate("calendar")} />
          : deliveryError ? <p className="form-notice" role="alert">{deliveryError}{" "}
            <button className="text-button" type="button" onClick={()=>setRetry((value)=>value+1)}>Réessayer</button>
            </p> : <p>{deliveryData ? "L’équipe Coordination commerciale doit être attribuée à votre compte." : "Chargement des livraisons…"}</p>)
        : region === "team" ? <>{teamTasks ?? <p>Aucune équipe ne vous est attribuée.</p>}</>
        : region === "commercial" ? (
          commercialTeam && commercial ? <section className="ids-dashboard" aria-labelledby="commercial-hub-title">
            <header className="ids-dashboard-banner"><div><h2 id="commercial-hub-title">Commercial & Logistique</h2>
              <p>Projets, demandes, documents et opérations de l’équipe.</p></div><FolderKanban size={26} aria-hidden="true"/></header>
            <nav className="direction-nav direction-subnav" aria-label="Espace commercial partagé">
              <button type="button" aria-pressed={hubView==="requests"} onClick={()=>{setHubView("requests");setMode(null);}}>Demandes</button>
              <button type="button" aria-pressed={hubView==="projects"} onClick={()=>{setHubView("projects");setMode(null);}}>Projets partagés</button>
              <button type="button" aria-pressed={hubView==="notices"} onClick={()=>{setHubView("notices");setMode(null);}}>Notifications</button>
              {deliveryRole && <button type="button" onClick={()=>navigate("deliveries")}>Livraisons</button>}
              <button type="button" onClick={()=>navigate("calendar")}>Calendrier</button>
            </nav>
            {hubError && <p className="form-notice" role="alert">{hubError}{" "}
              <button className="text-button" type="button" onClick={()=>setRetry((n)=>n+1)}>Actualiser</button></p>}
            {hubView==="requests" && <CommercialDesk key={requestFocus??"commercial-desk"} data={commercial} initialId={requestFocus}
              reload={reloadCollaboration} onExpired={onExpired}
              openQuote={quoteRole ? (request)=>{navigate("quotes");setQuoteFocus(request.id);} : undefined}
              dispatched={new Set((deliveryData?.runs??[]).map(run=>run.request_id).filter((id):id is string=>!!id))}
              planDelivery={commercial.lead ? (request)=>{navigate("deliveries");setDeliveryRequest(request);} : undefined}
              collaboration={(request)=><CommercialConversation data={collaboration} subjectId={request.id} scope="request"
                canPlan={request.kind==="quote"?commercial.quotes:commercial.lead} canReturn={commercial.lead&&request.kind!=="quote"}
                request={request} comments={request.kind!=="quote"} reload={reloadCollaboration} onExpired={onExpired}/>}/>}
            {hubView==="projects" && <section aria-label="Projets partagés">
              <div className="direction-section-header"><h3>Projets partagés</h3><button type="button" className="sign-in-button ids-calendar-add"
                disabled={busy} onClick={()=>setMode(mode==="project"?null:"project")}>Créer un projet</button></div>
              {mode==="project"&& <EntryForm mode="project" busy={busy} onSubmit={createCommercialProject} onCancel={()=>setMode(null)}/>}
              {!commercialWork && <p role="status">Chargement des projets…</p>}
              {commercialWork && !commercialWork.shared.length && <p>Aucun projet partagé pour le moment.</p>}
              {commercialWork && commercialWork.shared.filter((item)=>item.kind==="project").map((item)=><div key={item.id} className="ids-commercial-project">
                <SharedCard item={item} workspace={commercialWork} busy={busy} run={runCommercialProject}
                  files={[]} allowFiles={false} reloadFiles={reloadCollaboration} onExpired={onExpired}/>
                <CommercialConversation data={collaboration} scope="project" subjectId={item.id} reload={reloadCollaboration} onExpired={onExpired}/>
              </div>)}
            </section>}
            {hubView==="notices" && <CommercialNotices notices={collaboration?.notices??[]} open={(id)=>{
              const request=commercial.requests.find((row)=>row.id===id);
              if(request?.kind==="quote"&&quoteRole){navigate("quotes");setQuoteFocus(id);}
              else {setHubView("requests");setRequestFocus(id);}
            }} mark={async()=>{await accessRequest("commercial-read-notices",{});await reloadCollaboration();}}/>}
          </section>
          : commercialError ? <p className="form-notice" role="alert">{commercialError}{" "}
            <button className="text-button" type="button" onClick={()=>setRetry((n)=>n+1)}>Réessayer</button></p>
          : <p>{commercial ? "L’équipe Coordination commerciale doit être attribuée à votre compte." : "Chargement des demandes…"}</p>)
        : region === "personal-calendar" || region === "report" ? <>
          <div className="direction-actions ids-calendar-agenda"><button className="text-button" type="button" onClick={() => navigate("personal")}>Retour à Mon espace</button></div>
          <PersonalPlanning key={region} entries={workspace.personal} report={region === "report"} />
        </>
        : region === "calendar" ? <TeamCalendar data={teamData} workspace={workspace} commercialWork={commercialWork} commercial={commercial} deliveryData={deliveryData} onExpired={onExpired} />
        : region === "support" ? (
          extras ? <ItDesk data={extras} onChange={reloadExtras} onExpired={onExpired} />
            : <p role="status">{extrasError || "Chargement du support informatique…"}{" "}
              {extrasError && <button type="button" className="text-button" onClick={() => {
                setExtrasError(""); setRetry((value) => value + 1);
              }}>Réessayer</button>}
            </p>
        ) : region === "personal" ? (
        <>
          {personalTools && <div className="direction-actions ids-calendar-agenda">
            <button type="button" className="text-button" onClick={() => navigate("personal-calendar")}>Calendrier personnel</button>
            <button type="button" className="text-button" onClick={() => navigate("report")}>Rapports personnels</button>
          </div>}
          {quickRole && <section className="ids-sales-quick">
            <div className="direction-actions">
              <button type="button" className="sign-in-button" disabled={busy} aria-expanded={quick}
                onClick={() => { setQuick(!quick); setMode(null); setEditing(null); setLogged(false); }}>
                <Plus size={16} /> Consigner une activité
              </button>
              <button type="button" className="text-button" disabled={busy}
                onClick={() => { setQuick(false); setLogged(false); setEditing(null); setMode(mode === "activity" ? null : "activity"); }}>
                Planifier une activité
              </button>
            </div>
            {quick && (() => {
              const QuickLog = logisticsRole ? QuickLogisticsLog : QuickSalesLog;
              return <QuickLog busy={busy} cancel={() => setQuick(false)} submit={(values) => {
                void run("personal-work", values).then((success) => {
                  if (success) { setQuick(false); setLogged(true); setCategory(""); }
                });
              }} />;
            })()}
            {logged && <p className="access-success" role="status">Activité consignée.</p>}
          </section>}
          <div className="direction-areas" aria-label="Rubriques de votre espace">
            {groups.map(([key, title, description]) => {
              const Icon = categoryIcons[key as keyof typeof categoryIcons] ?? ListChecks;
              return <button type="button" key={key} disabled={busy} aria-pressed={category === key}
                onClick={() => { setCategory(category === key ? "" : key); setMode(null); setEditing(null); }}>
                <span className="ids-area-icon"><Icon size={17} aria-hidden="true" /></span>
                <strong>{title}</strong><span>{description}</span><ChevronRight className="ids-area-chevron" size={15} aria-hidden="true" />
              </button>;
            })}
          </div>
          <div className="direction-section-header">
            <h2>{groups.find(([key]) => key === category)?.[1] ?? "Mon travail"}</h2>
            <div className="direction-actions">
              {category && <button className="text-button" type="button" onClick={() => { setCategory(""); setMode(null); setEditing(null); }}>Toutes les rubriques</button>}
              {(salesRole || commercialTeam) && <button type="button" className="text-button" disabled={busy} onClick={() => {
                setQuick(false); setEditing(null); setMode(mode === "appointment" ? null : "appointment");
              }}>Rendez-vous</button>}
              {salesRole && <button type="button" className="text-button" disabled={busy} onClick={() => {
                setQuick(false); setEditing(null); setMode(mode === "objective" ? null : "objective");
              }}>Objectif</button>}
              {personalTools && <button type="button" className="text-button" disabled={busy}
                onClick={() => { setQuick(false); setEditing(null); setMode(mode === "personal-project" ? null : "personal-project"); }}>Projet personnel</button>}
              {!quickRole && <button className="text-button" type="button" disabled={busy} onClick={() => { setEditing(null); setMode(mode === "activity" ? null : "activity"); }}>Consigner une activité</button>}
              <button className="sign-in-button" type="button" disabled={busy} onClick={() => { setQuick(false); setEditing(null); setMode(mode === "task" ? null : "task"); }}><Plus size={16} /> Tâche personnelle</button>
            </div>
          </div>
          {mode && <EntryForm key={mode + (editing?.id ?? "")} mode={mode} busy={busy} onSubmit={create} options={groups}
            selectedCategory={editing?.category || category || groups[0][0]} initial={editing ?? undefined} salesRole={quickRole} calendarTeam={commercialTeam}
            onCancel={() => { setMode(null); setEditing(null); }} />}
          <div className="team-task-columns">
            <PersonalList title="Tâches personnelles" items={visiblePersonal.filter((entry) => entry.kind === "task")}
              busy={busy} onEdit={personalTools ? (entry) => { setEditing(entry); setMode("task"); } : undefined}
              onStatus={(entry) => void run("personal-status", { id: entry.id, status: entry.status === "open" ? "done" : "open" })} />
            <PersonalList title="Activités" items={visiblePersonal.filter((entry) => entry.kind === "activity")} busy={busy}
              onEdit={personalTools ? (entry) => { setQuick(false); setEditing(entry); setMode("activity"); } : undefined}
              onStatus={quickRole ? (entry) => void run("personal-status", { id: entry.id, status: entry.status === "open" ? "done" : "open" }) : undefined} />
            {personalTools && <PersonalList title="Projets personnels" items={visiblePersonal.filter((entry) => entry.kind === "project")}
              busy={busy} onEdit={(entry) => { setEditing(entry); setMode("personal-project"); }}
              onStatus={(entry) => void run("personal-status", { id: entry.id, status: entry.status === "open" ? "done" : "open" })} />}
          </div>
          {salesRole && <div className="team-task-columns">
            <PersonalList title="Objectifs" items={visiblePersonal.filter((entry) => entry.kind === "objective")} busy={busy}
              onEdit={(entry) => { setQuick(false); setEditing(entry); setMode("objective"); }}
              onStatus={(entry) => void run("personal-status", { id: entry.id, status: entry.status === "open" ? "done" : "open" })} />
            <PersonalList title="Rendez-vous" items={visiblePersonal.filter((entry) => entry.kind === "appointment")} busy={busy}
              onEdit={(entry) => { setQuick(false); setEditing(entry); setMode("appointment"); }}
              onStatus={(entry) => void run("personal-status", { id: entry.id, status: entry.status === "open" ? "done" : "open" })} />
          </div>}
          {!commercialRole && teamTasks}
        </>
      ) : (
        <>
          <div className="direction-section-header"><div><h2>Espace Marketing & Digitalisation</h2><p>Un espace commun, deux perspectives.</p></div></div>
          <nav className="direction-nav direction-subnav" aria-label="Rubriques marketing">
            {sharedViews.map(({ id, title, icon: Icon }) => <button type="button" key={id} aria-pressed={view === id}
              disabled={busy} onClick={() => { setView(id); setMode(null); }}><Icon size={15} aria-hidden="true" />{title}</button>)}
          </nav>
          <div className="direction-section-header">
            <h3>{sharedViews.find((item) => item.id === view)?.title}</h3>
            {view !== "planning" && <div className="direction-actions">
              {view === "projects" && workspace.lead && <button className="text-button" type="button" disabled={busy}
                onClick={() => setMode(mode === "campaign" ? null : "campaign")}>Créer une campagne</button>}
              <button className="sign-in-button" type="button" disabled={busy}
                onClick={() => { const next = view === "ideas" ? "idea" : view === "review" ? "content" : "project"; setMode(mode === next ? null : next); }}>
                <Plus size={16} />{view === "ideas" ? "Proposer une idée" : view === "review" ? "Préparer un contenu" : "Créer un projet"}
              </button>
            </div>}
          </div>
          {mode && <EntryForm key={mode} mode={mode} busy={busy} onSubmit={create} projects={sharedProjects} onCancel={() => setMode(null)} />}
          {view === "planning" ? (
            <div className="direction-timeline">
              {timeline.length === 0 && <p>Aucune échéance partagée.</p>}
              {timeline.map((item) => <article key={item.id} className="team-task">
                <time dateTime={item.due_on ?? undefined}>{formatDate(item.due_on ?? "")}</time>
                <div><h4>{item.title}</h4><p>{sharedKinds[item.kind]} · {sharedStates[item.status]}</p></div>
              </article>)}
            </div>
          ) : (
            <div className="direction-shared-list">
              {shown.length === 0 && <p>{view === "review" ? "Aucun contenu préparé." : view === "ideas" ? "Aucune idée proposée." : "Aucun projet ni campagne."}</p>}
              {view === "review" && extrasError && <p className="form-notice" role="alert">{extrasError}{" "}
                <button type="button" className="text-button" onClick={() => setRetry((value) => value + 1)}>Réessayer</button>
              </p>}
              {shown.map((item) => <SharedCard key={item.id} item={item} workspace={workspace} busy={busy} run={run}
                files={extras?.files.filter((file) => file.item_id === item.id) ?? []}
                allowFiles={!!extras} reloadFiles={reloadExtras} onExpired={onExpired} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function EntryForm({ mode, busy, onSubmit, onCancel, options, projects, selectedCategory, initial, salesRole = false, calendarTeam }: {
  mode: FormMode; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void;
  options?: readonly (readonly [string, string, string])[]; projects?: SharedEntry[];
  selectedCategory?: string; initial?: SharedEntry | PersonalEntry; salesRole?: boolean; calendarTeam?: string | null;
}) {
  const personal = initial && "event_on" in initial ? initial : undefined;
  return (
    <form className="team-task-form direction-entry" onSubmit={onSubmit}>
      <fieldset disabled={busy}>
        <legend>{initial ? "Modifier " + initial.title : mode === "personal-project" ? "Nouveau projet personnel" : mode === "task" ? "Nouvelle tâche personnelle"
          : mode === "activity" ? (salesRole ? "Planifier une activité" : "Nouvelle activité")
          : mode === "objective" ? "Nouvel objectif" : mode === "appointment" ? "Nouveau rendez-vous" : sharedKinds[mode]}</legend>
        <label className="team-field">Titre<input name="title" required maxLength={120} defaultValue={initial?.title} /></label>
        {options && <label className="team-field">Rubrique<select name="category" defaultValue={selectedCategory}>
          {options.map(([key, title]) => <option value={key} key={key}>{title}</option>)}
        </select></label>}
        <label className="team-field">{mode === "content" ? "Brouillon ou lien" : mode === "campaign" ? "Brief, objectifs et produits" : "Description"}
          <textarea name="details" rows={3} maxLength={3000} defaultValue={initial?.details} />
        </label>
        {mode !== "activity" && mode !== "appointment" && mode !== "idea" && <label className="team-field">Échéance
          <input name="dueOn" type="date" defaultValue={initial?.due_on ?? ""} />
        </label>}
        {(mode === "appointment" || (mode === "activity" && salesRole)) && <div className="team-form-row">
          <label className="team-field">Date<input type="date" name="eventDay" required={!initial || mode === "appointment"} defaultValue={personal?.event_on ?? ""} /></label>
          <label className="team-field">Heure (Tunis)<input type="time" name="eventTime" defaultValue={personal?.event_time?.slice(0,5) ?? ""} /></label>
        </div>}
        {calendarTeam && (mode==="appointment" || (mode==="activity" && salesRole)) &&
          <label className="ids-calendar-all-day"><input type="checkbox" name="shareCalendar" defaultChecked={personal?.calendar_team_id===calendarTeam}/>
            Afficher le titre et l’horaire dans le calendrier d’équipe</label>}
        {mode === "objective" && <div className="team-form-row">
          <label className="team-field">Cible chiffrée (facultative)<input type="number" name="target" min={1} max={1000000} defaultValue={personal?.objective_target ?? ""} /></label>
          <label className="team-field">Réalisé<input type="number" name="progress" min={0} max={1000000} defaultValue={personal?.objective_progress ?? 0} /></label>
        </div>}
        {["task", "project", "campaign", "personal-project", "objective"].includes(mode) && <PlanFields initial={initial} project={mode === "project" || mode === "campaign" || mode === "personal-project"} />}
        {mode === "content" && projects && <label className="team-field">Projet ou campagne
          <select name="projectId" defaultValue=""><option value="">Aucun</option>
            {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>}
        <div className="direction-actions"><button className="sign-in-button" type="submit">{busy ? "Enregistrement…" : "Enregistrer"}</button>
          <button className="text-button" type="button" onClick={onCancel}>Annuler</button></div>
      </fieldset>
    </form>
  );
}

function PersonalList({ title, items, busy, onStatus, onEdit }: {
  title: string; items: PersonalEntry[]; busy: boolean; onStatus?: (entry: PersonalEntry) => void; onEdit?: (entry: PersonalEntry) => void;
}) {
  return <section className="team-task-list">
    <h3>{title}</h3>
    {items.length === 0 && <p className="team-empty">Aucun élément dans cette rubrique.</p>}
    {items.map((entry) => <article key={entry.id} className="team-task">
      <h4>{entry.title}</h4>
      <PlanDetails item={entry} project={entry.kind === "project"} />
      {entry.details && <p className="team-task-description">{entry.details}</p>}
      <div className="team-task-meta">
        {entry.due_on && <time dateTime={entry.due_on}>Échéance · {formatDate(entry.due_on)}</time>}
        {entry.event_on && <time dateTime={entry.event_on}>{formatDate(entry.event_on)}{entry.event_time && " · " + entry.event_time.slice(0,5)}</time>}
        {entry.kind === "activity" && !entry.event_on && <time dateTime={entry.created_at}>{formatDate(entry.created_at)}</time>}
        {entry.kind === "activity" && entry.event_on && <span>{entry.status === "done" ? "Consignée" : "Planifiée"}</span>}
        {entry.objective_target && <span>{entry.objective_progress ?? 0} / {entry.objective_target}</span>}
        {onEdit && <button className="text-button" type="button" disabled={busy} onClick={() => onEdit(entry)}>Modifier</button>}
        {onStatus && <button className="text-button" type="button" disabled={busy} onClick={() => onStatus(entry)}>
          {entry.kind === "activity" && entry.status === "open" ? "Consigner comme réalisée" : entry.status === "open" ? "Marquer comme terminé" : "Rouvrir"}
        </button>}
      </div>
    </article>)}
  </section>;
}

function SharedCard({ item, workspace, busy, run, files, allowFiles, reloadFiles, onExpired }: {
  item: SharedEntry; workspace: WorkspaceData; busy: boolean; run: (action: string, data: object) => Promise<boolean>;
  files: ContentFile[]; allowFiles: boolean; reloadFiles: () => Promise<void>; onExpired: (message?: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const creator = item.creator_id === workspace.userId;
  const draft = item.status === "draft" || item.status === "changes_requested";
  const content = item.kind === "content";
  const editable = content ? creator && draft : creator || workspace.lead;
  const reviewing = content && workspace.lead && !creator && item.status === "submitted";
  const project = workspace.shared.find((candidate) => candidate.id === item.project_id);
  const history = workspace.events.filter((event) => event.item_id === item.id);
  const linkedContent = content ? [] : workspace.shared.filter((candidate) => candidate.project_id === item.id);
  const link = content && /^https?:\/\/[^\s]+$/i.test(item.details) ? item.details : null;

  function change(operation: string, note = "") {
    void run("shared-state", { id: item.id, operation, note }).then((success) => { if (success) setFeedback(""); });
  }

  return (
    <article className="team-task direction-shared-card">
      <div className="direction-section-header"><h4>{item.title}</h4><span className="team-status">{sharedStates[item.status]}</span></div>
      <div className="team-task-meta">
        <span>{sharedKinds[item.kind]}</span>
        {item.due_on && <time dateTime={item.due_on}>Échéance · {formatDate(item.due_on)}</time>}
        {project && <span>{project.title}</span>}
      </div>
      <PlanDetails item={item} project={item.kind === "project" || item.kind === "campaign"} />
      {link ? <p><a className="text-button" href={link} target="_blank" rel="noreferrer">Ouvrir le brouillon</a></p>
        : item.details && <p className="team-task-description">{item.details}</p>}
      {linkedContent.length > 0 && <ul className="direction-history" aria-label="Contenus liés">
        {linkedContent.map((entry) => <li key={entry.id}>{entry.title} · {sharedStates[entry.status]}</li>)}
      </ul>}
      {history.length > 0 && <details className="direction-history"><summary>Historique de validation</summary>
        <ul>{history.map((event) => <li key={event.id}>
          <time dateTime={event.created_at}>{formatDate(event.created_at)}</time>{" · "}{sharedStates[event.status]}{event.note && " — " + event.note}
        </li>)}</ul>
      </details>}
      {editable && <button className="text-button" type="button" disabled={busy} onClick={() => setEditing(!editing)}>{editing ? "Fermer" : "Modifier"}</button>}
      {editing && editable && <EntryForm mode={item.kind} initial={item} busy={busy} onCancel={() => setEditing(false)}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run("shared-edit", { id: item.id, title: fields.get("title"), details: fields.get("details"),
            dueOn: fields.get("dueOn") || null, ...planningInput(fields) }).then((success) => { if (success) setEditing(false); });
        }} />}
      {!content && editable && <button type="button" className="text-button direction-inline-action" disabled={busy}
        onClick={() => change(item.status === "open" ? "complete" : "reopen")}>
        {item.status === "open" ? "Marquer comme terminé" : "Rouvrir"}
      </button>}
      {content && allowFiles && <ContentFiles itemId={item.id} files={files} canUpload={draft && (creator || workspace.lead)}
        onChange={reloadFiles} onExpired={onExpired} />}
      {content && !workspace.lead && creator && draft && <div className="direction-actions">
        <button type="button" className="sign-in-button" disabled={busy || (!item.details.trim() && files.length === 0)} onClick={() => change("submit")}>
          Soumettre pour validation
        </button>
        {!item.details.trim() && files.length === 0 && <span className="text-muted-foreground">Ajoutez un brouillon, un lien ou un fichier.</span>}
      </div>}
      {reviewing && <div className="direction-review">
        <label className="team-field">Retour sur le contenu<textarea rows={2} maxLength={1500} value={feedback}
          onChange={(event) => setFeedback(event.target.value)} /></label>
        <div className="direction-actions">
          <button type="button" className="text-button" disabled={busy || !feedback.trim()} onClick={() => change("request_changes", feedback)}>Demander des modifications</button>
          <button type="button" className="sign-in-button" disabled={busy} onClick={() => change("approve", feedback)}>Valider le contenu</button>
        </div>
      </div>}
      {content && !workspace.lead && creator && item.status === "approved" && <button type="button" className="text-button direction-inline-action"
        disabled={busy} onClick={() => change("publish")}>Marquer comme publié</button>}
    </article>
  );
}
