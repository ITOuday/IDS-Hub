import type { Priority } from "./planning";
export const commercialKinds = { quote: "Devis", delivery_note: "Bon de livraison", invoice: "Facture", delivery: "Livraison" } as const;
export const commercialStatuses = { open: "Nouvelle", in_progress: "En cours", done: "Traitée" } as const;
export type CommercialRequest = {
  id: string; kind: keyof typeof commercialKinds; status: keyof typeof commercialStatuses; priority: Priority;
  customer: string; details: string; order_reference: string; due_on: string | null;
  requester_name: string; odoo_reference: string; scheduled_on: string | null; reply: string;
};
export type CommercialDeskData = { teamId: string | null; lead: boolean; quotes: boolean; requests: CommercialRequest[] };
