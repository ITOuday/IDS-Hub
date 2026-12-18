import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, MapPin, Phone, Plus, Truck } from "lucide-react";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import type { CommercialRequest } from "@/lib/commercial";
import { deliveryStatuses, tunisDay, type DeliveryData, type DeliveryRun, type DeliveryStatus, type DeliveryUpdate } from "@/lib/deliveries";

type Props = {
  data: DeliveryData; request: CommercialRequest | null;
  reload: () => Promise<void>; onExpired: (message?: string) => void; availability: () => void;
};
const statusActions = [
  ["en_route","En route"], ["delivered","Livrée"], ["partial","Livraison partielle"], ["issue","Signaler un problème"],
] as const;
function shifted(day:string,delta:number) {
  const date=new Date(day);
  date.setUTCDate(date.getUTCDate()+delta);
  return date.toISOString().slice(0,10);
}
export function DeliveryDesk({data,request,reload,onExpired,availability}:Props) {
  const [planRequest,setPlanRequest]=useState(request);
  const linked = request ? data.runs.find((run)=>run.request_id===request.id) : undefined;
  const [day,setDay]=useState(linked?.scheduled_on ?? request?.scheduled_on ?? request?.due_on ?? tunisDay);
  const [planner,setPlanner]=useState<DeliveryRun | "new" | null>(request ? linked?.status==="delivered" ? null : linked ?? "new" : null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [saved,setSaved]=useState("");
  const runs=data.runs.filter((run)=>run.scheduled_on===day);
  const planned=planner && planner !== "new" ? planner : undefined;

  async function save(action:string,payload:object) {
    setBusy(true);setError("");setSaved("");
    try {
      const updated=await accessRequest<DeliveryRun>(action,payload);
      if(action==="delivery-plan"){setPlanner(null);setPlanRequest(null);setDay(updated.scheduled_on);}
      setSaved(action==="delivery-plan" ? "Livraison planifiée." : "Statut enregistré.");
      try { await reload(); }
      catch { setError("Modification enregistrée. Actualisez pour afficher les dernières données."); }
      return true;
    } catch(failure) {
      if(failure instanceof AccessRequestError && failure.status===401) onExpired(failure.message);
      else setError(accessError(failure));
      return false;
    } finally { setBusy(false); }
  }
  function plan(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    void save("delivery-plan",{...fields,id:planned?.id ?? null,requestId:planned?.request_id ?? planRequest?.id ?? null});
  }

  return <section className="ids-dashboard ids-delivery-desk" aria-labelledby="delivery-desk-title">
    <header className="ids-dashboard-banner">
      <div><h2 id="delivery-desk-title">{data.lead ? "Planning des livraisons" : "Mes livraisons"}</h2>
        <p>{data.lead ? "Affectez les livraisons et suivez les retours du terrain." : "Retrouvez vos arrêts et indiquez leur avancement."}</p></div>
      <Truck size={26} aria-hidden="true" />
    </header>
    <div className="direction-section-header">
      <div className="direction-actions ids-delivery-dates">
        <button type="button" className="text-button" aria-label="Jour précédent" onClick={()=>setDay(shifted(day,-1))}><ArrowLeft size={17}/></button>
        <input aria-label="Jour de livraison" type="date" value={day} onChange={(e)=>{if(e.target.value) setDay(e.target.value);}} />
        <button type="button" className="text-button" aria-label="Jour suivant" onClick={()=>setDay(shifted(day,1))}><ArrowRight size={17}/></button>
        <button type="button" className="text-button" onClick={()=>setDay(tunisDay())}>Aujourd’hui</button>
      </div>
      <div className="direction-actions">
        <button type="button" className="text-button" onClick={availability}>{data.lead ? "Disponibilités de l’équipe" : "Mes disponibilités"}</button>
        {data.lead && <button className="sign-in-button" type="button" disabled={busy}
          onClick={()=>{setPlanRequest(null);setPlanner(planner ? null : "new");}}><Plus size={16}/>{planner ? "Fermer" : "Planifier une livraison"}</button>}
      </div>
    </div>
    {error && <p className="form-notice" role="alert">{error}{" "}
      <button className="text-button" type="button" onClick={()=>void reload().then(()=>setError("")).catch((failure)=>setError(accessError(failure)))}>Actualiser</button>
    </p>}
    {saved && <p className="access-success" role="status"><Check size={15}/> {saved}</p>}
    {data.lead && planner && <form className="team-task-form" key={planned?.id ?? "new"} onSubmit={plan}>
      <fieldset disabled={busy}><legend>{planned ? "Modifier la livraison" : "Planifier une livraison"}</legend>
        {data.drivers.length===0 && <p role="status">Aucun livreur actif. Ajoutez le profil Logistique à l’équipe Coordination commerciale.</p>}
        <div className="team-form-row">
          <label className="team-field">Client<input name="customer" maxLength={160} required defaultValue={planned?.customer ?? planRequest?.customer ?? ""}/></label>
          <label className="team-field">Livreur<select name="assigneeId" required defaultValue={planned?.assignee_id ?? (data.drivers.length===1 ? data.drivers[0].user_id : "")}>
            <option value="">Choisir un livreur</option>{data.drivers.map((driver)=><option value={driver.user_id} key={driver.user_id}>{driver.display_name}</option>)}
          </select></label>
          <label className="team-field">Date<input type="date" name="scheduledOn" required defaultValue={planned?.scheduled_on ?? day}/></label>
          <label className="team-field">Heure (Tunis)<input type="time" name="scheduledTime" defaultValue={planned?.scheduled_time?.slice(0,5) ?? ""}/></label>
        </div>
        <label className="team-field">Adresse<textarea name="address" required maxLength={400} rows={2} defaultValue={planned?.address ?? ""}/></label>
        <div className="team-form-row">
          <label className="team-field">Contact<input name="contactName" maxLength={120} defaultValue={planned?.contact_name ?? ""}/></label>
          <label className="team-field">Téléphone<input type="tel" name="phone" maxLength={35} defaultValue={planned?.phone ?? ""}/></label>
          <label className="team-field">Référence BL<input name="blReference" maxLength={120} defaultValue={planned?.bl_reference ?? ""}/></label>
          <label className="team-field">Véhicule<input name="vehicle" maxLength={120} defaultValue={planned?.vehicle ?? ""}/></label>
        </div>
        <label className="team-field">Instructions<textarea name="instructions" maxLength={2500} rows={3} defaultValue={planned?.instructions ?? planRequest?.details ?? ""}/></label>
        <button type="submit" className="sign-in-button" disabled={!data.drivers.length || busy}>{busy ? "Enregistrement…" : "Enregistrer la livraison"}</button>
      </fieldset>
    </form>}
    <div className="direction-shared-list ids-delivery-list">
      {!runs.length && <p>Aucune livraison pour cette date.</p>}
      {runs.map((run)=><DeliveryCard key={run.id+run.status} run={run} canEdit={data.lead && run.status!=="delivered"} driver={data.drivers.find((d)=>d.user_id===run.assignee_id)?.display_name}
        canUpdate={run.assignee_id===data.userId && run.status!=="delivered"} updates={data.updates.filter((update)=>update.run_id===run.id)}
        edit={()=>setPlanner(run)} busy={busy} save={save}/>)}
    </div>
  </section>;
}
type Save = (action:string,payload:object)=>Promise<boolean>;
function DeliveryCard({run,canEdit,canUpdate,driver,updates,edit,busy,save}:{
  run:DeliveryRun; canEdit:boolean; canUpdate:boolean; driver?:string; updates:DeliveryUpdate[]; edit:()=>void; busy:boolean; save:Save;
}) {
  const [action,setAction]=useState<DeliveryStatus|null>(null);
  const phone=run.phone.replace(/[^+0-9]/g,"");
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!action)return;
    const values=Object.fromEntries(new FormData(event.currentTarget));
    void save("delivery-update",{id:run.id,status:action,...values}).then((ok)=>{if(ok)setAction(null);});
  }
  return <article className="team-task direction-shared-card ids-delivery-card">
    <div className="direction-section-header"><h4>{run.customer}</h4>
      <span className="it-status" data-state={run.status==="delivered" ? "resolved" : run.status==="issue" || run.status==="partial" ? "in_progress" : run.status}>{deliveryStatuses[run.status]}</span>
    </div>
    <div className="team-task-meta">
      {run.scheduled_time && <strong>{run.scheduled_time.slice(0,5)}</strong>}{driver && <span>{driver}</span>}
      {run.bl_reference && <span>BL · {run.bl_reference}</span>}{run.vehicle && <span>{run.vehicle}</span>}
    </div>
    <p className="team-task-description">{run.address}</p>
    {(run.contact_name || run.phone) && <p className="team-task-description">{run.contact_name}{run.contact_name && run.phone ? " · " : ""}{run.phone}</p>}
    {run.instructions && <p className="team-task-description">{run.instructions}</p>}
    <div className="direction-actions ids-delivery-links">
      {phone && <a href={"tel:"+phone} className="text-button access-signout"><Phone size={16}/> Appeler</a>}
      <a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(run.address)} target="_blank" rel="noreferrer"
        className="text-button access-signout"><MapPin size={16}/> Itinéraire</a>
      {canEdit && <button type="button" className="text-button" onClick={edit}>Modifier le planning</button>}
    </div>
    {updates.length>0 && <details className="direction-history" open={run.status==="partial" || run.status==="issue" ? true : undefined}>
      <summary>Historique de livraison</summary><ul>{updates.map((update)=><li key={update.id}>
        <strong>{deliveryStatuses[update.status]}</strong>{" · "}<time dateTime={update.created_at}>{new Intl.DateTimeFormat("fr-TN", {
          dateStyle:"short",timeStyle:"short",timeZone:"Africa/Tunis",
        }).format(new Date(update.created_at))}</time>
        {update.note && <div>{update.note}</div>}
        {update.delivered_items && <div>Remis · {update.delivered_items}</div>}
        {update.remaining_items && <div>Restant · {update.remaining_items}</div>}
      </li>)}</ul>
    </details>}
    {canUpdate && <>
      <div className="direction-actions ids-delivery-actions">
        {statusActions.filter(([key])=>key!=="en_route" || run.status!=="en_route").map(([key,label])=>
          <button key={key} className={key==="delivered" ? "sign-in-button" : "text-button"} type="button" disabled={busy}
            aria-pressed={action===key} onClick={()=>setAction(action===key ? null : key)}>{label}</button>)}
      </div>
      {action && <form className="team-task-form" onSubmit={submit} key={action}>
        <fieldset disabled={busy}><legend>{deliveryStatuses[action]}</legend>
          {action==="partial" && <>
            <label className="team-field">Articles et quantités remis<textarea name="deliveredItems" rows={2} required maxLength={1500}/></label>
            <label className="team-field">Articles et quantités restants<textarea name="remainingItems" rows={2} required maxLength={1500}/></label>
          </>}
          <label className="team-field">{action==="issue" ? "Problème rencontré" : "Note (facultative)"}
            <textarea name="note" rows={2} required={action==="issue"} maxLength={1500}/></label>
          <button type="submit" className="sign-in-button">{busy ? "Enregistrement…" : "Confirmer"} <ArrowRight size={16}/></button>
        </fieldset>
      </form>}
    </>}
  </article>;
}
