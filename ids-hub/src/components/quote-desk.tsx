import { priorities } from "@/lib/planning";
import type { ReactNode } from "react";
import { useState, type FormEvent } from "react";
import { Download, ExternalLink, FileText, MessageSquare, Plus } from "lucide-react";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import { orderStates,quoteStates,type Quote,type QuoteData,type QuoteDocument } from "@/lib/quotes";

type Props = { data: QuoteData; selectedId: string | null; reload:()=>Promise<void>; onExpired:(message?:string)=>void; collaboration?:(quote:Quote)=>ReactNode };
type Filter = "active"|"waiting"|"done"|"followups"|"orders"|"all";
const dateFormat = new Intl.DateTimeFormat("fr-TN",{dateStyle:"medium",timeZone:"UTC"});
const noteLabels = { question:"Informations demandées",answer:"Informations complémentaires",comment:"Commentaire" } as const;

export function QuoteDesk({data,selectedId,reload,onExpired,collaboration}:Props) {
  const [filter,setFilter]=useState<Filter>(selectedId ? "all" : "active");
  const [form,setForm]=useState(false);
  const [query,setQuery]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [saved,setSaved]=useState("");
  const items=data.quotes.filter((quote)=>(filter==="all" ||
    (filter==="active" && quote.status!=="done") || (filter==="waiting" && quote.quote_waiting) ||
    (filter==="done" && quote.status==="done") || (filter==="followups" && !!quote.quote_follow_up_on) ||
    (filter==="orders" && !!quote.quote_order_ref)) && [quote.customer,quote.odoo_reference,quote.quote_order_ref,quote.requester_name]
      .some((value)=>value.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr"))));
  if(filter==="followups") items.sort((a,b)=>(a.quote_follow_up_on??"").localeCompare(b.quote_follow_up_on??""));

  async function run(action:string,payload:object,message:string) {
    setBusy(true);setError("");setSaved("");
    try {
      await accessRequest(action,payload);
      setSaved(message);
      try {await reload();}
      catch {setError("Modification enregistrée. Actualisez la liste pour afficher la dernière version.");}
      return true;
    } catch(failure) {
      if(failure instanceof AccessRequestError && failure.status===401) onExpired(failure.message);
      else setError(accessError(failure));
      return false;
    } finally {setBusy(false);}
  }
  function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values=Object.fromEntries(new FormData(event.currentTarget));
    void run("commercial-create",{...values,kind:"quote"},"Demande de devis enregistrée.").then((ok)=>{
      if(ok){setForm(false);setFilter("active");}
    });
  }

  return <section className="ids-dashboard ids-quote-desk" aria-labelledby="quote-desk-title">
    <header className="ids-dashboard-banner">
      <div><h2 id="quote-desk-title">{data.canProcess ? "Devis et suivi clients" : "Demandes de devis"}</h2>
        <p>Demandes, échanges, documents et commandes dans le même dossier.</p></div><FileText size={26} aria-hidden="true"/>
    </header>
    <div className="direction-section-header">
      <div className="direction-actions">
        <label className="it-filter">Vue<select value={filter} onChange={(event)=>setFilter(event.target.value as Filter)}>
          <option value="active">À traiter</option><option value="waiting">En attente d’informations</option>
          <option value="done">Transmis</option><option value="followups">Relances</option>
          <option value="orders">Commandes</option><option value="all">Tous les devis</option>
        </select></label>
        <label className="it-filter">Rechercher<input type="search" value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Client ou référence"/></label>
      </div>
      <button className="sign-in-button ids-calendar-add" type="button" disabled={busy} aria-expanded={form}
        onClick={()=>setForm(!form)}><Plus size={16}/>{form ? "Fermer" : data.canProcess ? "Nouveau devis" : "Demander un devis"}</button>
    </div>
    {error && <p className="form-notice" role="alert">{error}{" "}
      <button className="text-button" type="button" onClick={()=>void reload().then(()=>setError("")).catch((failure)=>setError(accessError(failure)))}>Actualiser</button></p>}
    {saved && <p className="access-success" role="status">{saved}</p>}
    {form && <form className="team-task-form" onSubmit={create}>
      <fieldset disabled={busy}><legend>Nouveau dossier de devis</legend>
        <div className="team-form-row">
          <label className="team-field">Client<input name="customer" required maxLength={160}/></label>
          <label className="team-field">Date souhaitée<input name="dueOn" type="date"/></label>
          <label className="team-field">Priorité<select name="priority" defaultValue="normal">{Object.entries(priorities).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        </div>
        <label className="team-field">Référence client (facultative)<input name="orderReference" maxLength={120}/></label>
        <label className="team-field">Articles, quantités et précisions<textarea name="details" rows={4} required maxLength={2000}/></label>
        <button className="sign-in-button" type="submit">{data.canProcess ? "Créer le dossier" : "Envoyer à Nour"}</button>
      </fieldset>
    </form>}
    <div className="ids-quote-list">
      {!items.length && <p>Aucun devis dans cette vue.</p>}
      {items.map((quote)=><QuoteCard key={quote.id} quote={quote} data={data} initialOpen={quote.id===selectedId}
        busy={busy} run={run} reload={reload} onExpired={onExpired} extra={collaboration?.(quote)}/>)}
    </div>
  </section>;
}

type Run = (action:string,payload:object,message:string)=>Promise<boolean>;
function QuoteCard({quote,data,busy,run,reload,onExpired,initialOpen,extra}:{
  quote:Quote;data:QuoteData;busy:boolean;run:Run;reload:()=>Promise<void>;onExpired:Props["onExpired"];initialOpen:boolean;extra?:ReactNode;
}) {
  const [open,setOpen]=useState(initialOpen);
  const [edit,setEdit]=useState(false);
  const [mode,setMode]=useState<"question"|"answer"|"comment"|null>(null);
  const [newStatus,setNewStatus]=useState(quote.status);
  const files=data.files.filter((file)=>file.request_id===quote.id);
  const owner=quote.requester_id===data.userId;
  function onSave(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    void run("quote-save",{quoteId:quote.id,...fields},"Dossier mis à jour.").then((ok)=>{if(ok)setEdit(false);});
  }
  function onNote(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!mode)return;
    const fields=new FormData(event.currentTarget);
    void run("quote-note",{quoteId:quote.id,kind:mode,body:fields.get("body")},
      mode==="question" ? "Informations demandées." : "Message ajouté au dossier.").then((ok)=>{if(ok)setMode(null);});
  }
  return <article className="team-task ids-quote-card">
    <div className="direction-section-header">
      <div><h4>{quote.customer}</h4><div className="team-task-meta">
        <span>{quote.requester_name}</span>
        {quote.priority!=="normal" && <span className="ids-priority" data-level={quote.priority}>{priorities[quote.priority]}</span>}
        {quote.odoo_reference && <span>{quote.odoo_reference}</span>}
        {quote.due_on && <time dateTime={quote.due_on}>Souhaité · {dateFormat.format(new Date(quote.due_on))}</time>}
      </div></div>
      <div className="direction-actions">
        <span className="it-status" data-state={quote.status==="done" ? "resolved" : quote.quote_waiting ? "in_progress" : quote.status}>
          {quote.quote_waiting ? "Informations attendues" : quoteStates[quote.status]}</span>
        <button className="text-button" type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?"Réduire":"Ouvrir"}</button>
      </div>
    </div>
    {open && <>
      <p className="team-task-description">{quote.details}</p>
      {quote.order_reference && <p className="team-task-description">Référence client · {quote.order_reference}</p>}
      {quote.quote_follow_up_on && <p className="team-task-description">Relance · {dateFormat.format(new Date(quote.quote_follow_up_on))}</p>}
      {quote.quote_order_ref && <p className="team-task-description">Commande · {quote.quote_order_ref}{quote.quote_order_state && " · "+orderStates[quote.quote_order_state]}</p>}
      {quote.reply && <p className="team-task-description">{quote.reply}</p>}
      {quote.status==="done" && quote.quote_document_link && <a className="text-button access-signout" href={quote.quote_document_link}
        target="_blank" rel="noreferrer"><ExternalLink size={15}/> Ouvrir le devis</a>}
      {extra}
      <QuoteFiles quote={quote} files={files} canProcess={data.canProcess} reload={reload} onExpired={onExpired}/>
      <section className="ids-quote-thread" aria-label="Échanges">
        <h5><MessageSquare size={15}/> Échanges</h5>
        {data.messages.filter((message)=>message.request_id===quote.id).map((message)=><div key={message.id} className="ids-quote-note">
          <strong>{message.actor_name} · {noteLabels[message.kind]}</strong><p>{message.body}</p>
        </div>)}
        <div className="direction-actions">
          {data.canProcess && !owner && quote.status!=="done" && <button type="button" className="text-button" disabled={busy} onClick={()=>setMode("question")}>Demander des informations</button>}
          {owner && quote.quote_waiting && <button type="button" className="sign-in-button" disabled={busy} onClick={()=>setMode("answer")}>Compléter la demande</button>}
          <button type="button" className="text-button" disabled={busy} onClick={()=>setMode("comment")}>Ajouter un commentaire</button>
          {data.canProcess && <button type="button" className="text-button" disabled={busy}
            onClick={()=>{setEdit(!edit);setNewStatus(quote.status);}}>{edit?"Fermer le traitement":"Traiter et suivre"}</button>}
        </div>
        {mode && <form className="team-task-form" onSubmit={onNote} key={mode}>
          <fieldset disabled={busy}>
            <label className="team-field">{noteLabels[mode]}<textarea name="body" rows={3} required maxLength={2000}/></label>
            <div className="direction-actions"><button className="sign-in-button" type="submit">Envoyer</button>
              <button className="text-button" type="button" onClick={()=>setMode(null)}>Annuler</button></div>
          </fieldset>
        </form>}
      </section>
      {edit && <form className="team-task-form" onSubmit={onSave}>
        <fieldset disabled={busy}><legend>Traitement et suivi du devis</legend>
          <div className="team-form-row">
            <label className="team-field">Statut<select name="status" value={newStatus} onChange={(e)=>setNewStatus(e.target.value as Quote["status"])}>
              {Object.entries(quoteStates).map(([state,label])=><option key={state} value={state}>{label}</option>)}
            </select></label>
            <label className="team-field">Référence devis Odoo<input name="reference" maxLength={120} required={newStatus==="done"} defaultValue={quote.odoo_reference}/></label>
            <label className="team-field">Relancer le<input type="date" name="followUp" defaultValue={quote.quote_follow_up_on??""}/></label>
            <label className="team-field">Référence commande<input name="orderRef" maxLength={120} defaultValue={quote.quote_order_ref}/></label>
            <label className="team-field">Suivi de commande<select name="orderState" defaultValue={quote.quote_order_state??""}>
              <option value="">Aucune commande</option>
              {Object.entries(orderStates).map(([state,label])=><option key={state} value={state}>{label}</option>)}
            </select></label>
          </div>
          {newStatus==="done" && <label className="team-field">Lien HTTPS du devis {files.length ? "(facultatif)" : "(ou joindre un PDF)"}
            <input type="url" name="documentLink" maxLength={1000} required={!files.length} defaultValue={quote.quote_document_link}/>
          </label>}
          <label className="team-field">Réponse<textarea name="reply" rows={2} maxLength={1500} defaultValue={quote.reply}/></label>
          <button className="sign-in-button" type="submit">{newStatus==="done" && quote.status!=="done" ? "Transmettre le devis" : "Enregistrer"}</button>
        </fieldset>
      </form>}
    </>}
  </article>;
}

function QuoteFiles({quote,files,canProcess,reload,onExpired}:{
  quote:Quote;files:QuoteDocument[];canProcess:boolean;reload:()=>Promise<void>;onExpired:Props["onExpired"];
}) {
  const [pending,setPending] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  function show(failure:unknown) {
    if(failure instanceof AccessRequestError && failure.status===401) onExpired(failure.message);
    else setError(accessError(failure));
  }
  async function upload(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    const file=new FormData(form).get("pdf");
    setBusy(true);setError("");
    try {
      let documentId=pending;
      if(!documentId) {
        if(!(file instanceof File) || file.type!=="application/pdf" || file.size<=0 || file.size>6291456) {
          setError("Choisissez un PDF de 6 Mio maximum.");return;
        }
        const signed=await accessRequest<{id:string;url:string}>("quote-file-prepare",{quoteId:quote.id,fileName:file.name,mime:file.type,bytes:file.size});
        const put=await fetch(signed.url,{method:"PUT",headers:{"Content-Type":file.type},body:file});
        if(!put.ok)throw new AccessRequestError(400,"Le fichier n’a pas pu être envoyé.");
        documentId=signed.id;setPending(documentId);
      }
      await accessRequest("quote-file-finish",{quoteId:quote.id,documentId});
      setPending("");form.reset();await reload();
    } catch(failure){show(failure);}
    finally{setBusy(false);}
  }
  async function download(documentId:string) {
    setBusy(true);setError("");
    try {
      const {url}=await accessRequest<{url:string}>("quote-file-download",{quoteId:quote.id,documentId});
      const anchor=document.createElement("a");anchor.href=url;anchor.rel="noreferrer";anchor.click();
    } catch(failure){show(failure);}
    finally{setBusy(false);}
  }
  if(!files.length && !canProcess)return null;
  return <section className="ids-content-files" aria-label="Documents de devis">
    <h5>Documents de devis</h5>
    <ul>{files.map((file)=><li className="ids-file-line" key={file.id}><FileText size={15}/><span>{file.file_name}</span>
      <button className="text-button" type="button" disabled={busy} aria-label={"Télécharger "+file.file_name} onClick={()=>void download(file.id)}><Download size={16}/></button>
    </li>)}</ul>
    {canProcess && files.length<10 && <form className="ids-file-add" onSubmit={upload}>
      <label>Joindre un PDF<input type="file" name="pdf" accept="application/pdf,.pdf" required={!pending} disabled={!!pending || busy}/></label>
      <button className="text-button" type="submit" disabled={busy}>{busy?"Envoi…":pending?"Finaliser":"Joindre"}</button>
      <small>6 Mio maximum par fichier</small>
    </form>}
    {error && <p className="form-notice" role="alert">{error}</p>}
  </section>;
}
