import { orderStates, quoteStates, type QuoteDocument } from "./quotes";
import { WorkspaceError } from "./workspaces.server";
import { signedUrl } from "./workspace-extras.server";

type Rest = (path:string,init?:RequestInit)=>Promise<Response>;
type Context = { userId:string; journey:string; origin:string; rest:Rest; privileged:Rest; storage:Rest };
const fields="id,requester_id,requester_name,customer,details,order_reference,due_on,priority,status,odoo_reference,reply,quote_waiting,quote_follow_up_on,quote_order_ref,quote_order_state,quote_document_link";
const bucket="ids-content-private";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
function id(value:unknown) {
  if(typeof value!=="string" || !uuid.test(value)) throw new WorkspaceError(400,"Sélectionnez un devis valide.");
  return value;
}
function clean(value:unknown,max:number,required=false) {
  const text=typeof value==="string" ? value.trim() : "";
  if(text.length>max || (required&&!text)) throw new WorkspaceError(400,"Vérifiez les informations du devis.");
  return text;
}
function date(value:unknown) {
  if(value==null || value==="") return null;
  if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")
    || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value) {
    throw new WorkspaceError(400,"Vérifiez la date de relance.");
  }
  return value;
}
function documentLink(raw:unknown) {
  const text=clean(raw,1000);
  if(!text)return "";
  try {
    const url=new URL(text);
    if(url.protocol==="https:" && !url.username && !url.password)return text;
  } catch { /* a valid HTTPS URL is required */ }
  throw new WorkspaceError(400,"Utilisez un lien HTTPS valide vers le document.");
}
async function read<T>(response:Response):Promise<T> {
  if(response.status===403 || response.status===401)throw new WorkspaceError(403,"Cette action n’est pas autorisée pour votre compte.");
  if(response.status===400)throw new WorkspaceError(400,"Vérifiez les champs, la référence Odoo et le document joint.");
  if(!response.ok)throw new WorkspaceError(503,"Le suivi des devis est momentanément indisponible.");
  return response.json() as Promise<T>;
}
export async function quoteRequest(action:string,input:Record<string,unknown>,context:Context) {
  const {userId,journey,origin,rest,privileged,storage}=context;
  const [team]=await read<Array<{id:string}>>(await rest("ids_teams?select=id&slug=eq.commercial-coordination"));
  if(!team) {
    if(action==="quote-desk")return {userId,teamId:null,canProcess:false,quotes:[],messages:[],files:[]};
    throw new WorkspaceError(403,"Votre compte n’a pas accès aux devis.");
  }
  const filter="&team_id=eq."+team.id;
  const bundle=(only?:string)=>privileged("rpc/ids_quote_bundle",{
    method:"POST",body:JSON.stringify({target_team:team.id,actor:userId,target_quote:only??null}),
  }).then((result)=>read<{messages:unknown[];files:QuoteDocument[]}>(result));
  if(action==="quote-desk") {
    const [quotes,extras]=await Promise.all([
      rest("ids_commercial_requests?select="+fields+filter+"&kind=eq.quote&order=created_at.desc").then((r)=>read(r)),
      bundle(),
    ]);
    return {userId,teamId:team.id,canProcess:journey==="front_office",quotes,...extras};
  }
  const quoteId=id(input.quoteId);
  const [quote]=await read<Array<{id:string; status:string}>>(await rest("ids_commercial_requests?select=id,status"+filter+"&kind=eq.quote&id=eq."+quoteId));
  if(!quote)throw new WorkspaceError(404,"Ce devis n’est pas disponible.");
  const command=(operation:string,payload:object)=>privileged("rpc/ids_quote_command",{
    method:"POST",body:JSON.stringify({quote_id:quoteId,actor:userId,action:operation,payload}),
  });
  if(action==="quote-note") {
    if(input.kind!=="question" && input.kind!=="answer" && input.kind!=="comment")throw new WorkspaceError(400,"Choisissez un type de message.");
    return read(await command(input.kind,{body:clean(input.body,2000,true)}));
  }
  if(action==="quote-save") {
    const status=input.status, state=input.orderState||null;
    if(typeof status!=="string" || !Object.hasOwn(quoteStates,status)
      || (state!==null && (typeof state!=="string" || !Object.hasOwn(orderStates,state)))) {
      throw new WorkspaceError(400,"Vérifiez le statut du devis ou de la commande.");
    }
    return read(await command("save",{
      status,reference:clean(input.reference,120,status==="done"),reply:clean(input.reply,1500),
      followUp:date(input.followUp),orderRef:clean(input.orderRef,120,state!==null),orderState:state,
      documentLink:status==="done" ? documentLink(input.documentLink) : "",
    }));
  }
  if(action==="quote-file-prepare") {
    const name=clean(input.fileName,160,true),bytes=input.bytes;
    if(!/\.pdf$/i.test(name) || /[\/\\\x00-\x1f\x7f]/.test(name) || input.mime!=="application/pdf"
      || typeof bytes!=="number" || !Number.isInteger(bytes) || bytes<1 || bytes>6291456) {
      throw new WorkspaceError(400,"Choisissez un PDF de 6 Mio maximum.");
    }
    const file=await read<QuoteDocument>(await command("reserve",{filename:name,bytes}));
    const signed=await read<{url?:string}>(await storage("object/upload/sign/"+bucket+"/quotes/"+quoteId+"/"+file.id,{method:"POST"}));
    const url=signedUrl(signed.url,origin,"/storage/v1/object/upload/sign/"+bucket+"/quotes/");
    return {id:file.id,url:url.toString()};
  }
  const fileId=id(input.documentId);
  if(action==="quote-file-finish")return read(await command("finish",{documentId:fileId}));
  const file=(await bundle(quoteId)).files.find((document)=>document.id===fileId);
  if(!file)throw new WorkspaceError(404,"Ce document n’est pas disponible.");
  const signed=await read<{signedURL?:string}>(await storage("object/sign/"+bucket+"/quotes/"+quoteId+"/"+file.id,{
    method:"POST",body:JSON.stringify({expiresIn:60}),
  }));
  const url=signedUrl(signed.signedURL,origin,"/storage/v1/object/sign/"+bucket+"/quotes/");
  url.searchParams.set("download",file.file_name);
  return {url:url.toString()};
}
