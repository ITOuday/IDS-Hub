import { priorities } from "./planning";
import { commercialKinds, commercialStatuses } from "./commercial";
import { WorkspaceError } from "./workspaces.server";

type Rest = (path: string, init?: RequestInit) => Promise<Response>;
const fields = "id,kind,status,customer,details,order_reference,due_on,requester_name,odoo_reference,scheduled_on,reply";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function date(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")
    || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new WorkspaceError(400, "Vérifiez la date.");
  }
  return value;
}
function clean(value: unknown, max: number, required = false) {
  const text = typeof value === "string" ? value.trim() : "";
  if ((required && !text) || text.length > max) throw new WorkspaceError(400, "Vérifiez les informations de la demande.");
  return text;
}
async function json<T>(result: Response): Promise<T> {
  if (result.status === 401 || result.status === 403) throw new WorkspaceError(403, "Cette action est réservée à l’équipe autorisée.");
  if (result.status === 400) throw new WorkspaceError(400, "Vérifiez les informations et joignez le document final ou renseignez sa référence Odoo.");
  if (!result.ok) throw new WorkspaceError(503, "Les demandes commerciales sont momentanément indisponibles.");
  return result.json() as Promise<T>;
}

export async function commercialRequest(action: string, input: Record<string, unknown>, userId: string, journey: string, rest: Rest) {
  const [team] = await json<Array<{ id: string }>>(await rest("ids_teams?select=id&slug=eq.commercial-coordination"));
  if (!team) {
    if (action === "commercial-desk") return { teamId: null, lead: false, quotes: false, requests: [] };
    throw new WorkspaceError(403, "Vous n’avez pas accès à cet espace.");
  }
  const [membership] = await json<Array<{ membership_role: string }>>(await rest("ids_team_memberships?select=membership_role&team_id=eq."
    + team.id + "&user_id=eq." + userId + "&is_active=eq.true"));
  const lead = membership?.membership_role === "lead";
  const quotes = !!membership && journey === "front_office";
  const filter = "&team_id=eq." + team.id;
  if (action === "commercial-desk") return { teamId: team.id, lead, quotes,
    requests: await json(await rest("ids_commercial_requests?select=" + fields + filter + "&order=created_at.desc")) };
  if (action === "commercial-create") {
    if (typeof input.kind !== "string" || !Object.hasOwn(commercialKinds, input.kind)) throw new WorkspaceError(400, "Choisissez un type de demande.");
    const priority = input.priority ?? "normal";
    if(typeof priority!=="string" || !Object.hasOwn(priorities,priority)) throw new WorkspaceError(400,"Sélectionnez une priorité valide.");
    return json(await rest("ids_commercial_requests?select=" + fields, {
      method: "POST",
      body: JSON.stringify({ team_id: team.id, kind: input.kind, customer: clean(input.customer,160,true),
        details: clean(input.details,2000,true),priority, order_reference: clean(input.orderReference,120), due_on: date(input.dueOn) }),
    }));
  }
  if (typeof input.id !== "string" || !uuid.test(input.id) || typeof input.status !== "string"
    || !Object.hasOwn(commercialStatuses,input.status)) throw new WorkspaceError(400, "Vérifiez le statut.");
  const resource = "ids_commercial_requests?id=eq." + input.id + filter;
  const [request] = await json<Array<{ kind: string }>>(await rest(resource + "&select=kind"));
  if (!request) throw new WorkspaceError(404, "Cette demande n’est pas disponible.");
  if (request.kind === "quote") throw new WorkspaceError(403, "Traitez les demandes de devis depuis l’espace Devis.");
  if (!lead) throw new WorkspaceError(403, "Cette demande est réservée à son responsable.");
  const ref = request.kind === "delivery" ? "" : clean(input.odooReference,120);
  const scheduled = request.kind === "delivery" ? date(input.scheduledOn) : null;
  if (request.kind === "delivery" && input.status === "done" && !scheduled) {
    throw new WorkspaceError(400, "Indiquez la date de livraison avant de clôturer la demande.");
  }
  const rows = await json<unknown[]>(await rest(resource + "&select=" + fields, {
    method: "PATCH", body: JSON.stringify({ status: input.status, odoo_reference: ref, scheduled_on: scheduled, reply: clean(input.reply,1500) }),
  }));
  if (!rows.length) throw new WorkspaceError(404, "Cette demande n’est plus disponible.");
  return rows;
}
