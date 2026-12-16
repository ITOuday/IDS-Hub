import { collaborate } from "./commercial-collaboration.server";
import { quoteRequest } from "./quotes.server";
import { deliveryRequest } from "./deliveries.server";
import { commercialRequest } from "./commercial.server";
import { calendarRequest, parsePlanning, PlanningError } from "./planning.server";
import { runExtras } from "./workspace-extras.server";
import { runWorkspace, WorkspaceError } from "./workspaces.server";
import { isJourney, type EmployeeSession } from "./journeys";
import { isTaskStatus, type TeamMembership, type TeamTask } from "./team-work";

const cookieName = "__Host-ids_session";
const basePath = "/api/ids-access";
const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const tokenPattern = /^[\w.-]{1,3500}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SupabaseUser = {
  id: string;
  email?: string;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
};

class AccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function respond(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return Response.json(data, { status, headers });
}

function sessionCookie(token: string, age: number) {
  return cookieName + "=" + token + "; Path=/; Max-Age=" + age + "; Secure; HttpOnly; SameSite=Strict";
}

function setting(env: unknown, key: string) {
  const bindings = env as Record<string, unknown> | null | undefined;
  const binding = bindings?.[key];
  return typeof binding === "string" ? binding : typeof process !== "undefined" ? process.env[key] : undefined;
}

function config(env: unknown) {
  const url = setting(env, "IDS_SUPABASE_URL");
  const publishableKey = setting(env, "IDS_SUPABASE_PUBLISHABLE_KEY");
  const secretKey = setting(env, "IDS_SUPABASE_SECRET_KEY");
  const adminId = setting(env, "IDS_ADMIN_USER_ID");
  if (!url || !publishableKey || !secretKey || !adminId || !uuidPattern.test(adminId)) {
    throw new AccessError(503, "L’accès à IDS Hub est en cours de configuration.");
  }
  const endpoint = new URL(url);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
    throw new AccessError(503, "La configuration d’IDS Hub est indisponible.");
  }
  return { origin: endpoint.origin, publishableKey, secretKey, adminId };
}

function tokenFrom(request: Request) {
  const pair = request.headers.get("cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + "="));
  const token = pair?.slice(cookieName.length + 1);
  return token && tokenPattern.test(token) ? token : "";
}

function snapshot(user: SupabaseUser, adminId: string): EmployeeSession | null {
  const data = user.app_metadata;
  const isAdmin = user.id === adminId;
  const journey = data?.ids_journey;
  if (!user.email || (!isAdmin && !isJourney(journey))) return null;
  const fallbackName = isAdmin ? user.user_metadata?.full_name : undefined;
  return {
    name: typeof data?.ids_name === "string" ? data.ids_name
      : typeof fallbackName === "string" ? fallbackName : user.email.split("@")[0],
    email: user.email,
    journey: isJourney(journey) ? journey : "digital",
    welcomeNote: typeof data?.ids_welcome_note === "string" ? data.ids_welcome_note : "",
    onboardingComplete: data?.ids_onboarding_complete === true,
    isAdmin,
  };
}

async function readBody(request: Request) {
  const raw = await request.text();
  if (raw.length > 12000) throw new AccessError(413, "Le formulaire est trop long.");
  try {
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
  } catch { /* malformed JSON */ }
  throw new AccessError(400, "Vérifiez les informations saisies.");
}

export async function handleEmployeeAccess(request: Request, env: unknown): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(basePath + "/")) return null;
  const action = url.pathname.slice(basePath.length + 1);
  const readSession = action === "session" && request.method === "GET";
  const readTeam = action === "team-work" && request.method === "GET";
  const readCalendar = action === "team-calendar" && request.method === "GET";
  const writeCalendar = ["availability-add", "availability-remove"].includes(action);
  const readDelivery = action === "delivery-desk" && request.method === "GET";
  const writeDelivery = ["delivery-plan","delivery-update"].includes(action);
  const readCollab = ["commercial-collaboration","commercial-calendar"].includes(action) && request.method === "GET";
  const writeCollab = ["commercial-comment","commercial-read-notices","commercial-file-prepare","commercial-file-finish","commercial-file-download","commercial-priority"].includes(action);
  const readQuotes = action === "quote-desk" && request.method === "GET";
  const writeQuotes = ["quote-note","quote-save","quote-file-prepare","quote-file-finish","quote-file-download"].includes(action);
  const readCommercial = action === "commercial-desk" && request.method === "GET";
  const writeCommercial = ["commercial-create", "commercial-process"].includes(action);
  const readEnrollment = action === "employee-teams" && request.method === "GET";
  const readEmployees = action === "employee-directory" && request.method === "GET";
  const readWorkspace = action === "workspaces" && request.method === "GET";
  const readExtras = action === "workspace-extras" && request.method === "GET";
  const writeExtras = ["it-request", "it-status", "file-prepare", "file-finish", "file-download"].includes(action);
  const writeWorkspace = ["personal-work", "personal-status", "personal-edit", "shared-work", "shared-edit", "shared-state"].includes(action);
  const write = request.method === "POST" && (writeWorkspace || writeExtras || writeCalendar || writeCommercial || writeDelivery || writeQuotes || writeCollab || ["sign-in", "sign-out", "complete", "employees", "tasks", "task-status", "employee-update"].includes(action));
  if (!readSession && !readTeam && !readEmployees && !readWorkspace && !readExtras && !readCalendar && !readCommercial && !readEnrollment && !readDelivery && !readQuotes && !readCollab && !write) return respond({ message: "Page introuvable." }, 404);
  if (write && (
    request.headers.get("origin") !== url.origin ||
    request.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )) return respond({ message: "Requête refusée." }, 403);

  try {
    const settings = config(env);
    const auth = (path: string, key: string, bearer: string | undefined, init?: RequestInit) =>
      fetch(settings.origin + "/auth/v1" + path, {
        ...init,
        redirect: "error",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
        },
      });
    const admin = (path: string, method: string, data: object) =>
      auth(path, settings.secretKey, undefined, { method, body: JSON.stringify(data) });
    const token = tokenFrom(request);

    if (action === "sign-in") {
      const input = await readBody(request);
      const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
      const password = typeof input.password === "string" ? input.password : "";
      if (!emailPattern.test(email) || email.length > 254 || !password || password.length > 1024) {
        throw new AccessError(400, "Vérifiez votre adresse e-mail et votre mot de passe.");
      }
      const result = await auth("/token?grant_type=password", settings.publishableKey, undefined, {
        method: "POST", body: JSON.stringify({ email, password }),
      });
      if (result.status === 429) throw new AccessError(429, "Trop de tentatives. Réessayez dans quelques minutes.");
      if (result.status >= 500) throw new AccessError(503, "La connexion est momentanément indisponible.");
      if (!result.ok) throw new AccessError(401, "Adresse e-mail ou mot de passe incorrect.");
      const data = await result.json() as { access_token: string; expires_in: number; user: SupabaseUser };
      const account = snapshot(data.user, settings.adminId);
      if (!account) throw new AccessError(403, "Ce compte n’a pas accès à IDS Hub.");
      if (typeof data.access_token !== "string" || !tokenPattern.test(data.access_token) || !Number.isInteger(data.expires_in) || data.expires_in < 1) {
        throw new AccessError(503, "La connexion est momentanément indisponible.");
      }
      return respond({ account }, 200, sessionCookie(data.access_token, Math.min(data.expires_in, 3600)));
    }

    if (action === "sign-out") {
      if (token) {
        await auth("/logout?scope=local", settings.publishableKey, token, { method: "POST" }).catch(() => undefined);
      }
      return respond({}, 200, sessionCookie("", 0));
    }

    const userResponse = token ? await auth("/user", settings.publishableKey, token) : null;
    if (userResponse && !userResponse.ok && ![401, 403].includes(userResponse.status)) {
      throw new AccessError(503, "La connexion est momentanément indisponible.");
    }
    const user = userResponse?.ok ? await userResponse.json() as SupabaseUser : null;
    const account = user && uuidPattern.test(user.id) ? snapshot(user, settings.adminId) : null;
    if (readSession) return respond({ account }, 200, token && !account ? sessionCookie("", 0) : undefined);
    if (!user || !account) throw new AccessError(401, "Votre session a expiré. Reconnectez-vous.");

    const rest = (path: string, init?: RequestInit) => fetch(settings.origin + "/rest/v1/" + path, {
      ...init,
      redirect: "error",
      headers: {
        apikey: settings.publishableKey,
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
    });
    if (readCommercial || writeCommercial) {
      return respond(await commercialRequest(action, readCommercial ? {} : await readBody(request), user.id, account.journey, rest));
    }
    if (readCalendar || writeCalendar) {
      const input = readCalendar ? Object.fromEntries(url.searchParams) : await readBody(request);
      const result = await calendarRequest(action, input, rest);
      if (result.status === 409) throw new AccessError(409, "Ce créneau existe déjà.");
      if (result.status === 403) throw new AccessError(403, "Ce calendrier n’est pas accessible.");
      if (!result.ok) throw new AccessError(503, "Le calendrier est momentanément indisponible.");
      const rows = await result.json() as unknown[];
      if (action === "availability-remove" && !rows.length) {
        throw new AccessError(404, "Ce créneau ne vous appartient pas ou a déjà été retiré.");
      }
      return respond({ entries: rows });
    }
    if (readWorkspace || writeWorkspace || readExtras || writeExtras || readDelivery || writeDelivery || readQuotes || writeQuotes || readCollab || writeCollab) {
      const privilegedRest = (path: string, init?: RequestInit) => fetch(settings.origin + "/rest/v1/" + path, {
        ...init,
        redirect: "error",
        headers: { apikey: settings.secretKey, "Content-Type": "application/json" },
      });
      if (readDelivery || writeDelivery) {
        return respond(await deliveryRequest(action, readDelivery ? {} : await readBody(request), user.id, rest, privilegedRest));
      }
      if (readExtras || writeExtras || readQuotes || writeQuotes || readCollab || writeCollab) {
        const storage = (path: string, init?: RequestInit) => fetch(settings.origin + "/storage/v1/" + path, {
          ...init,
          redirect: "error",
          headers: { apikey: settings.secretKey, "Content-Type": "application/json" },
        });
        if (readCollab || writeCollab) return respond(await collaborate(action, readCollab ? Object.fromEntries(url.searchParams) : await readBody(request),
          { userId: user.id, origin: settings.origin, rest, privileged: privilegedRest, storage }));
        if (readQuotes || writeQuotes) return respond(await quoteRequest(action, readQuotes ? {} : await readBody(request), {
          userId: user.id, journey: account.journey, origin: settings.origin, rest, privileged: privilegedRest, storage,
        }));
        return respond(await runExtras(action, readExtras ? {} : await readBody(request),
          { userId: user.id, origin: settings.origin, rest, privilegedRest, storage }));
      }
      return respond(await runWorkspace(action, readWorkspace ? Object.fromEntries(url.searchParams) : await readBody(request), { userId: user.id, rest, privilegedRest }));
    }
    if (readTeam) {
      const [teams, memberships, tasks] = await Promise.all([
        rest("ids_teams?select=id,name&order=name"),
        rest("ids_team_memberships?select=team_id,user_id,display_name,membership_role,is_active&order=display_name"),
        rest("ids_team_tasks?select=id,team_id,assignee_id,shared_with_id,title,description,due_on,status,priority,starts_on,steps&order=created_at.desc"),
      ]);
      if (!teams.ok || !memberships.ok || !tasks.ok) {
        throw new AccessError(503, "L’espace équipe est momentanément indisponible.");
      }
      return respond({
        userId: user.id,
        teams: await teams.json(),
        memberships: await memberships.json(),
        tasks: await tasks.json(),
      });
    }

    if (action === "tasks") {
      const input = await readBody(request);
      const { teamId, assigneeId, sharedWithId, dueOn } = input;
      const title = typeof input.title === "string" ? input.title.trim() : "";
      const description = typeof input.description === "string" ? input.description.trim() : "";
      if (typeof teamId !== "string" || !uuidPattern.test(teamId)
        || typeof assigneeId !== "string" || !uuidPattern.test(assigneeId)
        || (sharedWithId !== null && (typeof sharedWithId !== "string" || !uuidPattern.test(sharedWithId) || sharedWithId === assigneeId))
        || (dueOn !== null && (typeof dueOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || Number.isNaN(Date.parse(dueOn))
          || new Date(dueOn).toISOString().slice(0, 10) !== dueOn))
        || !title || title.length > 120 || description.length > 1600) {
        throw new AccessError(400, "Vérifiez le titre, le destinataire et l’échéance.");
      }
      const result = await rest("ids_team_tasks?select=id,team_id,assignee_id,shared_with_id,title,description,due_on,status,priority,starts_on,steps", {
        method: "POST",
        body: JSON.stringify({ team_id: teamId, assignee_id: assigneeId, shared_with_id: sharedWithId, title, description, due_on: dueOn, ...parsePlanning(input) }),
      });
      if (result.status === 401 || result.status === 403) {
        throw new AccessError(403, "Seul le responsable de cette équipe peut créer une tâche.");
      }
      if (result.status === 409) throw new AccessError(400, "Choisissez un membre de cette équipe.");
      if (!result.ok) throw new AccessError(503, "La tâche n’a pas pu être créée. Réessayez.");
      const [task] = await result.json() as TeamTask[];
      return respond({ task }, 201);
    }

    if (action === "task-status") {
      const input = await readBody(request);
      if (typeof input.taskId !== "string" || !uuidPattern.test(input.taskId) || !isTaskStatus(input.status)) {
        throw new AccessError(400, "Vérifiez le statut de la tâche.");
      }
      const result = await rest("ids_team_tasks?id=eq." + input.taskId + "&select=id,team_id,assignee_id,shared_with_id,title,description,due_on,status,priority,starts_on,steps", {
        method: "PATCH", body: JSON.stringify({ status: input.status }),
      });
      if (!result.ok) throw new AccessError(503, "Le statut n’a pas pu être enregistré. Réessayez.");
      const [task] = await result.json() as TeamTask[];
      if (!task) throw new AccessError(404, "Vous pouvez modifier uniquement les tâches qui vous sont attribuées.");
      return respond({ task });
    }

    if (action === "complete") {
      if (!account.onboardingComplete) {
        const result = await admin("/admin/users/" + user.id, "PUT", {
          app_metadata: { ids_onboarding_complete: true },
        });
        if (!result.ok) throw new AccessError(503, "Votre progression n’a pas pu être enregistrée. Réessayez.");
      }
      return respond({ account: { ...account, onboardingComplete: true } });
    }

    if (!account.isAdmin) throw new AccessError(403, "Seul l’administrateur peut gérer les comptes.");
    const readAdminData = (path: string) => fetch(settings.origin + "/rest/v1/" + path, {
      redirect: "error",
      headers: { apikey: settings.secretKey },
    });

    if (readEnrollment) {
      const result = await readAdminData("ids_teams?select=id,name&order=name");
      if (!result.ok) throw new AccessError(503, "La liste des équipes est indisponible.");
      return respond({ teams: await result.json() });
    }
    if (readEmployees) {
      const [teamResponse, membershipResponse] = await Promise.all([
        readAdminData("ids_teams?select=id,name&order=name"),
        readAdminData("ids_team_memberships?select=team_id,user_id&is_active=eq.true"),
      ]);
      if (!teamResponse.ok || !membershipResponse.ok) throw new AccessError(503, "La liste des salariés est indisponible.");
      const memberships = await membershipResponse.json() as Array<Pick<TeamMembership, "team_id" | "user_id">>;
      const employees = [];
      for (let page = 1; ; page += 1) {
        const response = await auth("/admin/users?per_page=100&page=" + page, settings.secretKey, undefined);
        if (!response.ok) throw new AccessError(503, "La liste des salariés est indisponible.");
        const { users } = await response.json() as { users: SupabaseUser[] };
        for (const employee of users) {
          if (employee.id === settings.adminId || !isJourney(employee.app_metadata?.ids_journey)) continue;
          const details = snapshot(employee, settings.adminId);
          if (details) employees.push({
            id: employee.id, name: details.name, email: details.email, journey: details.journey,
            welcomeNote: details.welcomeNote,
            teamIds: memberships.filter((member) => member.user_id === employee.id).map((member) => member.team_id),
          });
        }
        if (users.length < 100) break;
      }
      employees.sort((a, b) => a.name.localeCompare(b.name, "fr"));
      return respond({ employees, teams: await teamResponse.json() });
    }

    if (action === "employee-update") {
      const input = await readBody(request);
      const employeeId = input.employeeId;
      const name = typeof input.name === "string" ? input.name.trim() : "";
      const welcomeNote = typeof input.welcomeNote === "string" ? input.welcomeNote.trim() : "";
      const teamIds = input.teamIds;
      if (typeof employeeId !== "string" || !uuidPattern.test(employeeId) || employeeId === settings.adminId
        || !name || name.length > 100 || welcomeNote.length > 350 || !isJourney(input.journey)
        || !Array.isArray(teamIds) || teamIds.length > 32
        || !teamIds.every((id: unknown) => typeof id === "string" && uuidPattern.test(id))
        || new Set(teamIds).size !== teamIds.length) {
        throw new AccessError(400, "Vérifiez le nom, le parcours et les équipes.");
      }
      const response = await auth("/admin/users/" + employeeId, settings.secretKey, undefined);
      if (response.status === 404) throw new AccessError(404, "Ce compte salarié est introuvable.");
      if (!response.ok) throw new AccessError(503, "Le compte salarié est momentanément indisponible.");
      const employee = await response.json() as SupabaseUser;
      if (!isJourney(employee.app_metadata?.ids_journey)) throw new AccessError(404, "Ce compte salarié est introuvable.");
      if (teamIds.length) {
        const teams = await readAdminData("ids_teams?select=id&id=in.(" + teamIds.join(",") + ")");
        if (!teams.ok) throw new AccessError(503, "Les équipes n’ont pas pu être vérifiées.");
        if ((await teams.json() as unknown[]).length !== teamIds.length) {
          throw new AccessError(400, "Une équipe sélectionnée n’existe plus. Actualisez la liste.");
        }
      }
      const result = await admin("/admin/users/" + employeeId, "PUT", {
        app_metadata: { ids_name: name, ids_journey: input.journey, ids_welcome_note: welcomeNote, ids_team_ids: teamIds },
      });
      if (!result.ok) throw new AccessError(503, "La fiche salarié n’a pas pu être enregistrée.");
      return respond({ employee: { id: employeeId, name, email: employee.email, journey: input.journey, welcomeNote, teamIds } });
    }
    const input = await readBody(request);
    const name = typeof input.name === "string" ? input.name.trim() : "";
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";
    const welcomeNote = typeof input.welcomeNote === "string" ? input.welcomeNote.trim() : "";
    const passwordBytes = new TextEncoder().encode(password).length;
    if (!name || name.length > 100 || !emailPattern.test(email) || email.length > 254
      || password.length < 12 || passwordBytes > 72 || !isJourney(input.journey) || welcomeNote.length > 350) {
      throw new AccessError(400, "Vérifiez le nom, l’e-mail, le rôle et le mot de passe (12 caractères minimum, 72 octets maximum).");
    }
    const teamId = typeof input.teamId === "string" ? input.teamId : "";
    if (teamId) {
      if (!uuidPattern.test(teamId)) throw new AccessError(400, "Choisissez une équipe valide.");
      const response = await readAdminData("ids_teams?select=id&id=eq." + teamId);
      if (!response.ok) throw new AccessError(503, "L’équipe n’a pas pu être vérifiée.");
      if (!(await response.json() as unknown[]).length) throw new AccessError(400, "Cette équipe n’existe plus.");
    }
    const result = await admin("/admin/users", "POST", {
      email, password, email_confirm: true,
      app_metadata: {
        ids_name: name,
        ids_journey: input.journey,
        ids_welcome_note: welcomeNote,
        ...(teamId ? { ids_team_id: teamId } : {}),
      },
    });
    if (!result.ok) {
      const error = await result.json().catch(() => ({})) as { code?: string; error_code?: string };
      const code = error.code ?? error.error_code;
      if (code === "email_exists" || code === "user_already_exists") {
        throw new AccessError(409, "Un compte existe déjà pour cette adresse e-mail.");
      }
      if (code === "weak_password") throw new AccessError(400, "Choisissez un mot de passe plus robuste.");
      throw new AccessError(503, "Le compte n’a pas pu être créé. Réessayez.");
    }
    return respond({ email }, 201);
  } catch (error) {
    if (error instanceof PlanningError) return respond({ message: error.message }, 400);
    if (error instanceof AccessError || error instanceof WorkspaceError) return respond({ message: error.message }, error.status);
    return respond({ message: "Le service de connexion est momentanément indisponible." }, 503);
  }
}
