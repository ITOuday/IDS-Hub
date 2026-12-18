export const priorities = { low: "Basse", normal: "Normale", high: "Haute", urgent: "Urgente" } as const;
export type Priority = keyof typeof priorities;
export type Planning = { priority?: Priority; starts_on?: string | null; steps?: string[] };
export const availabilityLabels = { available: "Disponible", busy: "Occupé", away: "Absent" } as const;
export type AvailabilityStatus = keyof typeof availabilityLabels;
export type Availability = {
  id: string; team_id: string; member_id: string; day: string;
  starts_min: number; ends_min: number; availability: AvailabilityStatus;
};
export function planningInput(form: FormData) {
  return {
    priority: form.get("priority") || "normal",
    startsOn: form.get("startsOn") || null,
    steps: String(form.get("steps") ?? "").split("\n").map((step) => step.trim()).filter(Boolean),
  };
}
