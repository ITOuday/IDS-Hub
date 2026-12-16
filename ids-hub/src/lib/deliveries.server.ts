import type { DeliveryRun } from "./deliveries";
import { WorkspaceError } from "./workspaces.server";
type Rest = (path: string, init?: RequestInit) => Promise<Response>;
const fields = "id,assignee_id,request_id,customer,address,contact_name,phone,bl_reference,instructions,vehicle,scheduled_on,scheduled_time,status";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
function id(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !uuid.test(value)) throw new WorkspaceError(400,"Vérifiez la livraison ou le destinataire.");
  return value;
}
function text(value: unknown,max: number,required = false) {
  const valueText = typeof value === "string" ? value.trim() : "";
  if (valueText.length>max || (required && !valueText)) throw new WorkspaceError(400,"Vérifiez les champs de la livraison.");
  return valueText;
}
async function read<T>(response: Response): Promise<T> {
  if (response.status===401 || response.status===403) throw new WorkspaceError(403,"Cette livraison n’est pas disponible pour votre compte.");
  if (response.status===409) throw new WorkspaceError(409,"Une livraison est déjà planifiée pour cette demande.");
  if (response.status===400) throw new WorkspaceError(400,"Vérifiez les informations de la livraison.");
  if (!response.ok) throw new WorkspaceError(503,"Le suivi des livraisons est momentanément indisponible.");
  return response.json() as Promise<T>;
}
async function singleDelivery(response: Response) {
  const data = await read<DeliveryRun | DeliveryRun[]>(response);
  const run = Array.isArray(data) ? data[0] : data;
  if (!run?.id || !run.scheduled_on) throw new WorkspaceError(503,"La livraison enregistrée n’a pas pu être relue.");
  return run;
}
export async function deliveryRequest(action: string, input: Record<string,unknown>, userId: string, rest: Rest, privileged: Rest) {
  const [team] = await read<Array<{id:string}>>(await rest("ids_teams?select=id&slug=eq.commercial-coordination"));
  if (!team) {
    if (action === "delivery-desk") return { teamId:null,userId,lead:false,runs:[],updates:[],drivers:[] };
    throw new WorkspaceError(403,"Votre compte n’a pas accès aux livraisons.");
  }
  const [membership] = await read<Array<{membership_role:string}>>(await rest(
    "ids_team_memberships?select=membership_role&team_id=eq."+team.id+"&user_id=eq."+userId+"&is_active=eq.true"));
  const lead = membership?.membership_role==="lead";
  const rpc = (name:string,body:object) => privileged("rpc/"+name,{method:"POST",body:JSON.stringify(body)});
  if (action === "delivery-desk") {
    const [runs,updates,drivers] = await Promise.all([
      rest("ids_delivery_runs?select="+fields+"&team_id=eq."+team.id+"&order=scheduled_on.desc,scheduled_time").then((r)=>read(r)),
      rest("ids_delivery_updates?select=id,run_id,status,note,delivered_items,remaining_items,created_at,ids_delivery_runs!inner()&ids_delivery_runs.team_id=eq."
        +team.id+"&order=created_at.desc").then((r)=>read(r)),
      lead ? rpc("ids_delivery_driver_list",{target_team:team.id,actor:userId}).then((r)=>read(r)) : [],
    ]);
    return {teamId:team.id,userId,lead,runs,updates,drivers};
  }
  if (action === "delivery-plan") {
    if (!lead) throw new WorkspaceError(403,"Seule la coordination commerciale peut planifier une livraison.");
    const assignee = id(input.assigneeId);
    const day = input.scheduledOn;
    const clock = input.scheduledTime || null;
    if (!assignee || typeof day!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000")
      || Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day
      || (clock!==null && (typeof clock!=="string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)))) {
      throw new WorkspaceError(400,"Choisissez un livreur, une date et une heure valides.");
    }
    return singleDelivery(await rpc("ids_plan_delivery",{target_team:team.id,actor:userId,delivery_id:id(input.id),linked_request:id(input.requestId),
      payload:{assignee_id:assignee,scheduled_on:day,scheduled_time:clock,customer:text(input.customer,160,true),
        address:text(input.address,400,true),contact_name:text(input.contactName,120),phone:text(input.phone,35),
        bl_reference:text(input.blReference,120),instructions:text(input.instructions,2500),vehicle:text(input.vehicle,120)}}));
  }
  const delivery = id(input.id);
  const status = input.status;
  if (!delivery || (status!=="en_route" && status!=="delivered" && status!=="partial" && status!=="issue")) {
    throw new WorkspaceError(400,"Sélectionnez un statut de livraison.");
  }
  const note = text(input.note,1500);
  const given = status==="partial" ? text(input.deliveredItems,1500) : "";
  const remaining = status==="partial" ? text(input.remainingItems,1500) : "";
  if (status==="issue" && !note) throw new WorkspaceError(400,"Décrivez le problème rencontré.");
  if (status==="partial" && (!given || !remaining)) throw new WorkspaceError(400,"Indiquez les articles et quantités remis et ceux qui restent à livrer.");
  return singleDelivery(await rpc("ids_log_delivery_update",{delivery_id:delivery,actor:userId,new_status:status,
    note_text:note,given_items:given,outstanding_items:remaining}));
}
