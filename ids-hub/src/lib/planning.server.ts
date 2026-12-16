import { availabilityLabels, priorities } from "./planning";

export class PlanningError extends Error {}

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
function id(value: unknown): value is string {
  return typeof value === "string" && uuid.test(value);
}
function date(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !value.startsWith("0000") && !Number.isNaN(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}
export function parsePlanning(input: Record<string, unknown>) {
  const priority = input.priority ?? "normal";
  const startsOn = input.startsOn ?? null;
  const steps = input.steps ?? [];
  if (typeof priority !== "string" || !Object.hasOwn(priorities, priority)
    || (startsOn !== null && (!date(startsOn) || (date(input.dueOn) && startsOn > input.dueOn)))
    || !Array.isArray(steps) || steps.length > 12
    || !steps.every((step: unknown) => typeof step === "string" && step.trim().length > 0 && step.length <= 160)) {
    throw new PlanningError("Vérifiez la priorité, les dates et les étapes (12 lignes de 160 caractères maximum).");
  }
  return { priority, starts_on: startsOn, steps: steps.map((step: string) => step.trim()) };
}

type Rest = (path: string, init?: RequestInit) => Promise<Response>;

export async function calendarRequest(action: string, input: Record<string, unknown>, rest: Rest) {
  const columns = "id,team_id,member_id,day,starts_min,ends_min,availability";
  if (action === "team-calendar") {
    if (!id(input.teamId) || !date(input.start)) throw new PlanningError("Choisissez une équipe et une semaine.");
    const last = new Date(input.start);
    last.setUTCDate(last.getUTCDate() + 6);
    const filter = "&team_id=eq." + input.teamId + "&day=gte." + input.start + "&day=lte." + last.toISOString().slice(0, 10);
    return rest("ids_team_availability?select=" + columns + filter + "&order=day,starts_min");
  }
  if (action === "availability-remove") {
    if (!id(input.id)) throw new PlanningError("Ce créneau n’est pas valide.");
    return rest("ids_team_availability?id=eq." + input.id + "&select=id", { method: "DELETE" });
  }
  const { teamId, day, startsMin, endsMin, availability } = input;
  if (!id(teamId) || !date(day) || typeof startsMin !== "number" || typeof endsMin !== "number"
    || !Number.isInteger(startsMin) || !Number.isInteger(endsMin) || startsMin < 0 || endsMin > 1440
    || startsMin >= endsMin || typeof availability !== "string" || !Object.hasOwn(availabilityLabels, availability)) {
    throw new PlanningError("Vérifiez la date, les horaires et le type de disponibilité.");
  }
  return rest("ids_team_availability?select=" + columns, {
    method: "POST",
    body: JSON.stringify({ team_id: teamId, day, starts_min: startsMin, ends_min: endsMin, availability }),
  });
}
