import { priorities } from "./planning";
import { WorkspaceError } from "./workspaces.server";
import { signedUrl } from "./workspace-extras.server";

type Rest=(path:string,init?:RequestInit)=>Promise<Response>;
type Context={userId:string;origin:string;rest:Rest;privileged:Rest;storage:Rest};
const bucket="ids-content-private";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
function id(value:unknown){
 if(typeof value!=="string"||!uuid.test(value))throw new WorkspaceError(400,"Sélectionnez un dossier valide.");
 return value;
}
async function read<T>(response:Response):Promise<T>{
 if(response.status===401||response.status===403)throw new WorkspaceError(403,"Ce dossier est réservé aux personnes autorisées.");
 if(response.status===400)throw new WorkspaceError(400,"Vérifiez les informations ou le fichier.");
 if(!response.ok)throw new WorkspaceError(503,"La collaboration est momentanément indisponible.");
 return response.json() as Promise<T>;
}
export async function collaborate(action:string,input:Record<string,unknown>,ctx:Context){
 const {userId,origin,rest,privileged,storage}=ctx;
 const [team]=await read<Array<{id:string}>>(await rest("ids_teams?select=id&slug=eq.commercial-coordination"));
 if(!team){
   if(action==="commercial-collaboration")return {notes:[],files:[],notices:[]};
   if(action==="commercial-calendar")return [];
   throw new WorkspaceError(403,"Vous n’appartenez pas à l’équipe commerciale.");
 }
 if(action==="commercial-calendar"){
   const start=input.start;
   if(typeof start!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(start)||start.startsWith("0000")||
     Number.isNaN(Date.parse(start))||new Date(start).toISOString().slice(0,10)!==start)throw new WorkspaceError(400,"Sélectionnez une semaine valide.");
   return read(await privileged("rpc/ids_commercial_calendar",{method:"POST",body:JSON.stringify({target_team:team.id,actor:userId,week_start:start})}));
 }
 const call=(op:string,subject:string|null,body:object={})=>privileged("rpc/ids_commercial_collaboration",{
   method:"POST",body:JSON.stringify({target_team:team.id,actor:userId,action:op,subject,body}),
 });
 if(action==="commercial-collaboration")return read(await call("bundle",null));
 if(action==="commercial-read-notices")return read(await call("read_notices",null));
 const subject=id(input.subjectId),scope=input.scope;
 if(scope!=="request"&&scope!=="project")throw new WorkspaceError(400,"Sélectionnez un dossier.");
 if(action==="commercial-priority"){
   const priority=input.priority,date=input.dueOn||null;
   if(typeof priority!=="string"||!Object.hasOwn(priorities,priority)
    || (date!==null&&(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith("0000")
     ||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)))
     throw new WorkspaceError(400,"Vérifiez la priorité et l’échéance.");
   return read(await call("planning",subject,{scope,priority,dueOn:date}));
 }
 if(action==="commercial-comment"){
   const message=typeof input.text==="string"?input.text.trim():"";
   if(!message||message.length>2000)throw new WorkspaceError(400,"Ajoutez un commentaire de 2 000 caractères maximum.");
   return read(await call("comment",subject,{scope,text:message}));
 }
 const path="commercial/"+scope+"/"+subject+"/";
 if(action==="commercial-file-prepare"){
   const name=typeof input.fileName==="string"?input.fileName.trim():"",mime=input.mime,bytes=input.bytes;
   if(!name||name.length>160||/[\/\\\x00-\x1f\x7f]/.test(name)||typeof mime!=="string"||
     !["application/pdf","image/jpeg","image/png","image/webp"].includes(mime)
     ||typeof bytes!=="number"||!Number.isInteger(bytes)||bytes<1||bytes>6291456)
     throw new WorkspaceError(400,"Choisissez un PDF ou une image de 6 Mio maximum.");
   const f=await read<{id:string}>(await call("reserve",subject,{scope,fileName:name,mime,bytes,returned:input.returned===true}));
   const upload=await read<{url?:string}>(await storage("object/upload/sign/"+bucket+"/"+path+f.id,{method:"POST"}));
   return {id:f.id,url:signedUrl(upload.url,origin,"/storage/v1/object/upload/sign/"+bucket+"/"+path).toString()};
 }
 const file=id(input.fileId);
 if(action==="commercial-file-finish")return read(await call("finish",subject,{scope,fileId:file}));
 const f=await read<{id:string;file_name:string}>(await call("file",subject,{scope,fileId:file}));
 const download=await read<{signedURL?:string}>(await storage("object/sign/"+bucket+"/"+path+f.id,{
   method:"POST",body:JSON.stringify({expiresIn:60}),
 }));
 const url=signedUrl(download.signedURL,origin,"/storage/v1/object/sign/"+bucket+"/"+path);
 url.searchParams.set("download",f.file_name);
 return {url:url.toString()};
}
