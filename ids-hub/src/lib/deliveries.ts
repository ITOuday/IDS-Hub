export const deliveryStatuses = {
  planned: "Planifiée", en_route: "En route", delivered: "Livrée", partial: "Partielle", issue: "Problème signalé",
} as const;
export type DeliveryStatus = keyof typeof deliveryStatuses;
export type DeliveryRun = {
  id: string; assignee_id: string; request_id: string | null; customer: string; address: string;
  contact_name: string; phone: string; bl_reference: string; instructions: string; vehicle: string;
  scheduled_on: string; scheduled_time: string | null; status: DeliveryStatus;
};
export type DeliveryUpdate = {
  id: string; run_id: string; status: DeliveryStatus; note: string; delivered_items: string; remaining_items: string; created_at: string;
};
export type DeliveryData = {
  teamId: string | null; userId: string; lead: boolean; runs: DeliveryRun[]; updates: DeliveryUpdate[];
  drivers: Array<{user_id: string; display_name: string}>;
};
export function tunisDay() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts();
  const part = (key: string) => parts.find((entry) => entry.type === key)?.value;
  return part("year") + "-" + part("month") + "-" + part("day");
}
