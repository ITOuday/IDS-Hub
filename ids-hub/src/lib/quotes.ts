import type { Priority } from "./planning";
export const quoteStates = {open:"À préparer",in_progress:"En cours",done:"Devis transmis"} as const;
export const orderStates = {confirmed:"Confirmée",preparing:"En préparation",shipped:"Expédiée",delivered:"Livrée"} as const;

export type Quote = {
  id: string; requester_id: string; requester_name: string; customer: string; details: string; order_reference: string;
  due_on: string | null; priority: Priority; status: keyof typeof quoteStates; odoo_reference: string; reply: string; quote_waiting: boolean;
  quote_follow_up_on: string | null; quote_order_ref: string; quote_order_state: keyof typeof orderStates | null; quote_document_link: string;
};
export type QuoteMessage = {
  id: string; request_id: string; actor_name: string; kind:"question"|"answer"|"comment"; body:string; created_at:string;
};
export type QuoteDocument = {id:string; request_id:string; file_name:string; byte_size:number;};
export type QuoteData = {
  userId:string; teamId:string|null; canProcess:boolean; quotes:Quote[]; messages:QuoteMessage[]; files:QuoteDocument[];
};
