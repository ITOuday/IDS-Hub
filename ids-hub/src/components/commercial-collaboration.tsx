import { useState,type FormEvent } from "react";
import { Bell, Download, FileText, MessageSquare } from "lucide-react";
import { accessError,accessRequest,AccessRequestError } from "@/lib/access-client";
import { commercialKinds,type CommercialRequest } from "@/lib/commercial";
import { priorities } from "@/lib/planning";
import type { CollaborationScope,CommercialCollaboration,CommercialNotice } from "@/lib/commercial-collaboration";

export function CommercialNotices({notices,open,mark}:{
 notices:CommercialNotice[];open:(id:string)=>void;mark:()=>Promise<void>;
}){
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const labels:Record<string,string>={new:"Nouvelle demande",done:"Demande traitée",status:"Suivi mis à jour",
   question:"Informations demandées",answer:"Informations reçues",comment:"Nouveau commentaire",attachment:"Nouveau document",assigned:"Livraison affectée",partial:"Livraison partielle",issue:"Problème de livraison",en_route:"Livraison en route"};
 return <section className="ids-dashboard-panel ids-calendar-agenda">
  <div className="direction-section-header"><h3><Bell size={16}/> Notifications</h3>
   {notices.some(n=>!n.read_at)&&<button type="button" className="text-button" disabled={busy} onClick={()=>{
    setBusy(true);setError("");void mark().catch(e=>setError(accessError(e))).finally(()=>setBusy(false));
   }}>Tout marquer comme lu</button>}
  </div>
  {error&&<p className="form-notice" role="alert">{error}</p>}
  {!notices.length&&<p>Aucune notification commerciale.</p>}
  <ul className="ids-dashboard-dates">{notices.map(n=><li key={n.id}>
   <button type="button" onClick={()=>open(n.request_id)}>
    <span><strong>{!n.read_at&&"• "}{labels[n.event]??"Demande mise à jour"}</strong>
     <small>{commercialKinds[n.kind]} · {n.customer}</small></span>
   </button>
  </li>)}</ul>
 </section>;
}
export function CommercialConversation({data,subjectId,scope,request,canPlan,canReturn,comments=true,reload,onExpired}:{
 data:CommercialCollaboration|null; subjectId:string; scope:CollaborationScope;
 request?:Pick<CommercialRequest,"priority"|"due_on">;canPlan?:boolean;canReturn?:boolean;comments?:boolean;
 reload:()=>Promise<void>;onExpired:(message?:string)=>void;
}){
 const [open,setOpen]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [pending,setPending]=useState("");
 const notes=(data?.notes??[]).filter(n=>n.scope===scope&&n.subject_id===subjectId);
 const files=(data?.files??[]).filter(f=>f.scope===scope&&f.subject_id===subjectId);
 function failure(err:unknown){
  if(err instanceof AccessRequestError&&err.status===401)onExpired(err.message);
  else setError(accessError(err));
 }
 async function save(event:FormEvent<HTMLFormElement>,action:string){
  event.preventDefault();
  const form=event.currentTarget,fields=new FormData(form);
  setBusy(true);setError("");
  try {
    await accessRequest(action,{scope,subjectId,...Object.fromEntries(fields)});
    if(action==="commercial-comment")form.reset();
    await reload();
  } catch(e){failure(e);}
  finally{setBusy(false);}
 }
 async function upload(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=event.currentTarget,fields=new FormData(form),f=fields.get("file");
  setBusy(true);setError("");
  try{
   let fileId=pending;
   if(!fileId){
    if(!(f instanceof File)||!["application/pdf","image/jpeg","image/png","image/webp"].includes(f.type)||f.size<1||f.size>6291456){
     setError("Choisissez un PDF ou une image de 6 Mio maximum.");return;
    }
    const signed=await accessRequest<{id:string;url:string}>("commercial-file-prepare",{scope,subjectId,fileName:f.name,mime:f.type,bytes:f.size,returned:fields.get("returned")==="on"});
    const transferred=await fetch(signed.url,{method:"PUT",headers:{"Content-Type":f.type},body:f});
    if(!transferred.ok)throw new AccessRequestError(400,"Le fichier n’a pas pu être transféré.");
    fileId=signed.id;setPending(fileId);
   }
   await accessRequest("commercial-file-finish",{scope,subjectId,fileId});
   setPending("");form.reset();await reload();
  }catch(e){failure(e);}finally{setBusy(false);}
 }
 async function download(fileId:string){
  setBusy(true);setError("");
  try{
   const {url}=await accessRequest<{url:string}>("commercial-file-download",{scope,subjectId,fileId});
   const link=document.createElement("a");link.href=url;link.rel="noreferrer";link.click();
  }catch(e){failure(e);}finally{setBusy(false);}
 }
 return <section className="ids-quote-thread">
  <button type="button" className="text-button access-signout" aria-expanded={open} onClick={()=>setOpen(!open)}>
   <MessageSquare size={15}/>{comments?"Échanges et documents":"Pièces jointes"}{files.length>0&&" · "+files.length}
  </button>
  {open&&<>
   {error&&<p className="form-notice" role="alert">{error}</p>}
   {!data&&<p role="status">Chargement des échanges…</p>}
   {comments&&<>
    {notes.map(note=><div className="ids-quote-note" key={note.id}><strong>{note.author_name}</strong><p>{note.body}</p></div>)}
    <form className="team-task-form" onSubmit={e=>void save(e,"commercial-comment")}>
     <fieldset disabled={busy}><label className="team-field">Commentaire<textarea name="text" rows={2} required maxLength={2000}/></label>
      <button type="submit" className="text-button">Envoyer le commentaire</button>
     </fieldset>
    </form>
   </>}
   {canPlan&&request&&<form className="team-task-form" key={request.priority+request.due_on} onSubmit={e=>void save(e,"commercial-priority")}>
    <fieldset disabled={busy}><legend>Priorité et échéance</legend><div className="team-form-row">
     <label className="team-field">Priorité<select name="priority" defaultValue={request.priority}>
      {Object.entries(priorities).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
     <label className="team-field">Échéance<input type="date" name="dueOn" defaultValue={request.due_on??""}/></label>
    </div><button className="text-button" type="submit">Enregistrer la planification</button></fieldset>
   </form>}
   <div className="ids-content-files">
    <ul>{files.map(f=><li className="ids-file-line" key={f.id}><FileText size={15}/><span>{f.file_name}{f.returned&&" · Final"}</span>
     <button type="button" className="text-button" aria-label={"Télécharger "+f.file_name} disabled={busy} onClick={()=>void download(f.id)}><Download size={16}/></button>
    </li>)}</ul>
    <form className="ids-file-add" onSubmit={upload}>
     <label>Joindre un PDF ou une image<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" disabled={busy||!!pending} required={!pending}/></label>
     <button type="submit" className="text-button" disabled={busy}>{pending?"Finaliser":"Joindre"}</button>
     {canReturn&&<label><span><input type="checkbox" name="returned" disabled={busy||!!pending}/> Document final</span></label>}
     <small>6 Mio maximum par fichier</small>
    </form>
   </div>
  </>}
 </section>;
}
