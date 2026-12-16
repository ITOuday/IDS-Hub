import { parsePlanning } from "./planning.server";
import { sharedKinds, workspaceCategories } from "./workspaces";
import type { SharedEntry } from "./workspaces";

type Rest = (path: string, init?: RequestInit) => Promise<Response>;
type Context = { userId: string; rest: Rest; privilegedRest: Rest };

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

const categories = new Set<string>(Object.values(workspaceCategories).flatMap((group) => group.map(([key]) => key)));
const transitions = ["submit", "request_changes", "approve", "publish", "complete", "reopen"];

export class WorkspaceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function validId(value: unknown): value is string {
  return typeof value === "string" && uuid.test(value);
}

function fields(input: Record<string, unknown>) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const details = typeof input.details === "string" ? input.details.trim() : "";
  const date = input.dueOn;
  if (!title || title.length > 120 || details.length > 3000
    || (date !== null && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)
      || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date))) {
    throw new WorkspaceError(400, "Vérifiez le titre, la description et l’échéance.");
  }
  return { title, details, due_on: date };
}

async function result<T>(response: Response): Promise<T> {
  if (response.status === 401 || response.status === 403) {
    throw new WorkspaceError(403, "Cette action n’est pas disponible pour votre compte ou à cette étape.");
  }
  if (response.status === 409) throw new WorkspaceError(400, "Vérifiez le projet associé.");
  if (!response.ok) throw new WorkspaceError(503, "L’action n’a pas pu être enregistrée. Réessayez.");
  return response.json() as Promise<T>;
}

async function teamContext({ rest, userId }: Context, scope: unknown) {
  const workSlug = scope === "commercial" ? "commercial-coordination" : "digital-communication";
  const [team] = await result<Array<{ id: string }>>(await rest("ids_teams?select=id&slug=eq." + workSlug));
  if (!team) return { teamId: null, lead: false };
  const [membership] = await result<Array<{ membership_role: string }>>(await rest(
    "ids_team_memberships?select=membership_role&team_id=eq." + team.id + "&user_id=eq." + userId + "&is_active=eq.true",
  ));
  return { teamId: membership ? team.id : null, lead: membership?.membership_role === "lead" };
}

export async function runWorkspace(action: string, input: Record<string, unknown>, context: Context) {
  const { rest, privilegedRest, userId } = context;

  if (action === "workspaces") {
    const [team, personal] = await Promise.all([
      teamContext(context, input.teamScope),
      input.teamScope === "commercial" ? Promise.resolve([]) : rest("ids_personal_work?select=id,kind,category,title,details,due_on,status,priority,starts_on,steps,created_at,event_on,event_time,objective_target,objective_progress,calendar_team_id&order=created_at.desc").then((r) => result<unknown[]>(r)),
    ]);
    const [shared, events] = team.teamId ? await Promise.all([
      rest("ids_collaboration_items?select=id,creator_id,kind,title,details,due_on,status,priority,starts_on,steps,project_id&team_id=eq." + team.teamId
        + "&order=created_at.desc").then((r) => result<unknown[]>(r)),
      rest("ids_collaboration_events?select=id,item_id,status,note,created_at,ids_collaboration_items!inner()&ids_collaboration_items.team_id=eq."
        + team.teamId + "&order=created_at.desc").then((r) => result<unknown[]>(r)),
    ]) : [[], []];
    return { userId, sharedTeamId: team.teamId, lead: team.lead, personal, shared, events };
  }

  if (action === "personal-work" || action === "personal-edit") {
    const { kind, category } = input;
    if ((kind !== "task" && kind !== "activity" && kind !== "project" && kind !== "objective" && kind !== "appointment") || typeof category !== "string" || !categories.has(category)) {
      throw new WorkspaceError(400, "Choisissez une rubrique et un type valides.");
    }
    const entry = fields(input);
    const eventDay = kind === "activity" || kind === "appointment" ? input.eventDay || null : null;
    const eventTime = eventDay ? input.eventTime || null : null;
    if ((kind === "appointment" && !eventDay) || (eventDay !== null && (typeof eventDay !== "string"
      || !/^\d{4}-\d{2}-\d{2}$/.test(eventDay) || eventDay.startsWith("0000") || Number.isNaN(Date.parse(eventDay))
      || new Date(eventDay).toISOString().slice(0, 10) !== eventDay))
      || (eventTime !== null && (typeof eventTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime)))) {
      throw new WorkspaceError(400, "Vérifiez la date et l’heure de l’activité ou du rendez-vous.");
    }
    const target = kind === "objective" && input.target ? Number(input.target) : null;
    const progress = target === null ? null : Number(input.progress ?? 0);
    if (target !== null && (!Number.isInteger(target) || target < 1 || target > 1000000
      || !Number.isInteger(progress) || progress! < 0 || progress! > 1000000)) {
      throw new WorkspaceError(400, "Indiquez un objectif et une progression valides.");
    }
    const calendarTeam = input.calendarTeamId || null;
    if (calendarTeam !== null && (!validId(calendarTeam) || !eventDay)) throw new WorkspaceError(400, "Planifiez une date avant de partager ce rendez-vous.");
    const values = {
      ...entry, due_on: kind === "activity" || kind === "appointment" ? null : entry.due_on,
      ...(kind === "activity" || kind === "appointment" ? {} : parsePlanning(input)),
      ...(Object.hasOwn(input,"calendarTeamId") ? {calendar_team_id: calendarTeam} : {}),
      category, event_on: eventDay, event_time: eventTime, objective_target: target, objective_progress: progress,
    };
    if (action === "personal-edit") {
      if (!validId(input.id)) throw new WorkspaceError(400, "Cet élément est indisponible.");
      const updated = await result<unknown[]>(await rest("ids_personal_work?id=eq." + input.id + "&kind=eq." + kind, {
        method: "PATCH", body: JSON.stringify(values),
      }));
      if (!updated.length) throw new WorkspaceError(404, "Cet élément est indisponible.");
      return updated;
    }
    return result(await rest("ids_personal_work", { method: "POST", body: JSON.stringify({ ...values, kind, ...(kind === "activity" && input.logged === true ? { status: "done" } : {}) }) }));
  }

  if (action === "personal-status") {
    if (!validId(input.id) || (input.status !== "open" && input.status !== "done")) {
      throw new WorkspaceError(400, "Ce statut n’est pas valide.");
    }
    const changed = await result<unknown[]>(await rest("ids_personal_work?id=eq." + input.id + "&kind=in.(task,project,activity,objective,appointment)", {
      method: "PATCH", body: JSON.stringify({ status: input.status }),
    }));
    if (!changed.length) throw new WorkspaceError(404, "Cette tâche n’est pas disponible.");
    return changed;
  }

  const team = await teamContext(context, input.teamScope);
  if (!team.teamId) throw new WorkspaceError(403, "Vous n’avez pas accès à l’espace Marketing & Digitalisation.");

  if (action === "shared-work") {
    const { kind, projectId } = input;
    if(input.teamScope==="commercial" && kind!=="project") throw new WorkspaceError(400,"Choisissez un projet d’équipe.");
    if (typeof kind !== "string" || !Object.hasOwn(sharedKinds, kind)
      || (projectId !== null && (kind !== "content" || !validId(projectId)))) {
      throw new WorkspaceError(400, "Vérifiez le type de contribution et le projet associé.");
    }
    if (projectId) {
      const [project] = await result<Array<Pick<SharedEntry, "kind">>>(await rest(
        "ids_collaboration_items?select=kind&id=eq." + projectId + "&team_id=eq." + team.teamId,
      ));
      if (!project || (project.kind !== "project" && project.kind !== "campaign")) {
        throw new WorkspaceError(400, "Choisissez un projet ou une campagne de votre équipe.");
      }
    }
    return result(await rest("ids_collaboration_items", {
      method: "POST",
      body: JSON.stringify({ ...fields(input), ...parsePlanning(input), team_id: team.teamId, kind, status: kind === "content" ? "draft" : "open", project_id: projectId }),
    }));
  }

  if (!validId(input.id)) throw new WorkspaceError(400, "Vérifiez la contribution sélectionnée.");
  const [item] = await result<Array<{ id: string }>>(await rest(
    "ids_collaboration_items?select=id&id=eq." + input.id + "&team_id=eq." + team.teamId,
  ));
  if (!item) throw new WorkspaceError(404, "Cette contribution n’est pas disponible.");

  if (action === "shared-edit") {
    const entry = fields(input);
    const plan = parsePlanning(input);
    return result(await privilegedRest("rpc/ids_edit_collaboration_plan", {
      method: "POST",
      body: JSON.stringify({ work_id: item.id, actor: userId, new_title: entry.title, new_details: entry.details, new_due: entry.due_on, new_start: plan.starts_on, new_priority: plan.priority, new_steps: plan.steps }),
    }));
  }

  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (typeof input.operation !== "string" || !transitions.includes(input.operation) || note.length > 1500
    || (input.operation === "request_changes" && !note)) {
    throw new WorkspaceError(400, "Ajoutez un retour avant de demander des modifications.");
  }
  return result(await privilegedRest("rpc/ids_advance_collaboration_item", {
    method: "POST",
    body: JSON.stringify({ work_id: item.id, actor: userId, operation: input.operation, feedback: note }),
  }));
}
