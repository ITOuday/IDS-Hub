import { priorities } from "@/lib/planning";
import type { ReactNode } from "react";
import { useState, type FormEvent } from "react";
import { CalendarDays, FileText, Plus, Truck } from "lucide-react";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import { commercialKinds, commercialStatuses, type CommercialDeskData, type CommercialRequest } from "@/lib/commercial";

type Actions = { reload: () => Promise<void>; onExpired: (message?: string) => void };
const dateLabel = new Intl.DateTimeFormat("fr-TN", { dateStyle: "medium", timeZone: "UTC" });

export function CommercialDesk({ data, reload, onExpired, planDelivery, dispatched, openQuote, collaboration, initialId }: Actions & {
  data: CommercialDeskData; planDelivery?: (request: CommercialRequest) => void; dispatched?: ReadonlySet<string>; openQuote?: (request: CommercialRequest) => void;
  collaboration?: (request: CommercialRequest) => ReactNode; initialId?:string | null;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState(initialId ? "all" : "active");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await accessRequest("commercial-create", {
        kind: values.get("kind"), customer: values.get("customer"), orderReference: values.get("orderReference"),
        dueOn: values.get("dueOn"), priority:values.get("priority"), details: values.get("details"),
      });
      setOpen(false);
      await reload();
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setError(accessError(failure));
    } finally { setBusy(false); }
  }

  const priorityRank = {urgent:0,high:1,normal:2,low:3};
  const requests = data.requests.filter((request) =>
    filter === "all" || (filter === "active" ? request.status !== "done" : request.kind === filter))
    .sort((a,b) => Number(b.id===initialId)-Number(a.id===initialId) || priorityRank[a.priority]-priorityRank[b.priority]
      || (a.due_on??"9999-12-31").localeCompare(b.due_on??"9999-12-31"));
  return <section className="ids-dashboard" aria-labelledby="commercial-title">
    <header className="ids-dashboard-banner">
      <div><h2 id="commercial-title">Demandes commerciales</h2>
        <p>{data.lead || data.quotes ? "Traitez les demandes qui vous sont adressées et renseignez les références Odoo." : "Demandez un devis, un bon de livraison, une facture ou une livraison."}</p>
      </div><FileText size={26} aria-hidden="true" />
    </header>
    <div className="direction-section-header">
      <h3>{data.lead ? "Demandes de l’équipe" : data.quotes ? "Devis et mes demandes" : "Mes demandes"}</h3>
      <div className="direction-actions">
        <label className="it-filter">Afficher <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="active">En attente</option><option value="all">Toutes</option>
          {Object.entries(commercialKinds).map(([kind,label]) => <option key={kind} value={kind}>{label}</option>)}
        </select></label>
        <button className="sign-in-button" type="button" disabled={busy} aria-expanded={open}
          onClick={() => setOpen(!open)}><Plus size={16} />{open ? "Fermer" : "Nouvelle demande"}</button>
      </div>
    </div>
    {error && <p className="form-notice" role="alert">{error}</p>}
    {open && <form className="team-task-form" onSubmit={submit}>
      <fieldset disabled={busy}><legend>Nouvelle demande</legend>
        <div className="team-form-row">
          <label className="team-field">Type<select name="kind">
            {Object.entries(commercialKinds).map(([kind,label]) => <option key={kind} value={kind}>{label} · {kind === "quote" ? "Nour" : "Eya"}</option>)}
          </select></label>
          <label className="team-field">Client<input name="customer" maxLength={160} required /></label>
          <label className="team-field">Référence de commande (facultative)<input name="orderReference" maxLength={120} /></label>
          <label className="team-field">Date souhaitée<input name="dueOn" type="date" /></label>
          <label className="team-field">Priorité<select name="priority" defaultValue="normal">{Object.entries(priorities).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        </div>
        <label className="team-field">Informations à transmettre<textarea name="details" rows={4} maxLength={2000} required /></label>
        <button className="sign-in-button" type="submit">{busy ? "Envoi…" : "Envoyer la demande"}</button>
      </fieldset>
    </form>}
    <div className="direction-shared-list">{requests.map((request) =>
      <RequestCard key={request.id + request.status + request.odoo_reference + request.scheduled_on + request.reply}
        request={request} lead={request.kind !== "quote" && data.lead} showRequester={data.lead || data.quotes} planDelivery={planDelivery} openQuote={openQuote} dispatched={dispatched?.has(request.id)} panel={collaboration?.(request)} highlighted={request.id===initialId} reload={reload} onExpired={onExpired} />)}
      {!requests.length && <p>Aucune demande à afficher.</p>}
    </div>
  </section>;
}

function RequestCard({ request, lead, showRequester, reload, onExpired, planDelivery, dispatched, openQuote, panel, highlighted }: Actions & {
  request: CommercialRequest; lead: boolean; showRequester: boolean; planDelivery?: (request: CommercialRequest) => void; dispatched?: boolean; openQuote?: (request: CommercialRequest) => void; panel?:ReactNode; highlighted?:boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const delivery = request.kind === "delivery";
  const Icon = delivery ? Truck : FileText;
  async function process(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await accessRequest("commercial-process", {
        id: request.id, status: values.get("status"), odooReference: values.get("odooReference"),
        scheduledOn: values.get("scheduledOn"), reply: values.get("reply"),
      });
      setEditing(false);
      await reload();
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setError(accessError(failure));
    } finally { setBusy(false); }
  }
  return <article className={"team-task direction-shared-card"+(highlighted?" ids-hub-highlight":"")}>
    <div className="direction-section-header"><h4><Icon size={15} aria-hidden="true" /> {request.customer}</h4>
      <span className="it-status" data-state={request.status === "done" ? "resolved" : request.status}>{commercialStatuses[request.status]}</span>
    </div>
    <div className="team-task-meta"><span>{commercialKinds[request.kind]}</span>
      {request.priority!=="normal" && <span className="ids-priority" data-level={request.priority}>{priorities[request.priority]}</span>}
      <span>{request.kind === "quote" ? "Nour" : "Eya"}</span>
      {showRequester && <span>{request.requester_name}</span>}
      {request.due_on && <time dateTime={request.due_on}>Souhaitée · {dateLabel.format(new Date(request.due_on))}</time>}
    </div>
    <p className="team-task-description">{request.details}</p>
    {request.order_reference && <p className="team-task-description">Commande · {request.order_reference}</p>}
    {request.odoo_reference && <p className="team-task-description">Référence Odoo · {request.odoo_reference}</p>}
    {request.scheduled_on && <div className="team-task-meta"><CalendarDays size={15} />
      <time dateTime={request.scheduled_on}>Livraison prévue · {dateLabel.format(new Date(request.scheduled_on))}</time>
    </div>}
    {request.reply && <p className="team-task-description">{request.reply}</p>}
    {request.kind === "quote" && openQuote && <button className="text-button direction-inline-action" type="button"
      onClick={()=>openQuote(request)}>Ouvrir le dossier de devis</button>}
    {lead && delivery && planDelivery && (request.status !== "done" || dispatched) && <button className="text-button direction-inline-action" type="button" onClick={()=>planDelivery(request)}>
      {dispatched ? "Voir le planning" : "Affecter la livraison"}
    </button>}
    {lead && !dispatched && <button className="text-button direction-inline-action" type="button" onClick={() => setEditing(!editing)}>
      {editing ? "Fermer" : "Traiter la demande"}
    </button>}
    {lead && !dispatched && editing && <form className="team-task-form" onSubmit={process}>
      <fieldset disabled={busy}>
        <label className="team-field">Statut<select name="status" defaultValue={request.status}>
          {Object.entries(commercialStatuses).map(([state,label]) => <option key={state} value={state}>{label}</option>)}
        </select></label>
        {delivery ? <label className="team-field">Date de livraison<input name="scheduledOn" type="date" defaultValue={request.scheduled_on ?? ""} /></label>
          : <label className="team-field">Référence Odoo<input name="odooReference" maxLength={120} defaultValue={request.odoo_reference} /></label>}
        <label className="team-field">Réponse<textarea name="reply" maxLength={1500} rows={3} defaultValue={request.reply} /></label>
        <button className="sign-in-button" type="submit">{busy ? "Enregistrement…" : "Enregistrer"}</button>
      </fieldset>
    </form>}
    {panel}
    {error && <p className="form-notice" role="alert">{error}</p>}
  </article>;
}
