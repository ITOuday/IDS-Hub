import type { CommercialRequest } from "./commercial";

export type CollaborationScope="request"|"project";
export type CommercialNote={id:string;subject_id:string;scope:CollaborationScope;author_name:string;body:string;created_at:string};
export type CommercialFile={id:string;subject_id:string;scope:CollaborationScope;file_name:string;mime_type:string;returned:boolean};
export type CommercialNotice={id:string;request_id:string;event:string;created_at:string;read_at:string|null;customer:string;kind:CommercialRequest["kind"]};
export type CommercialCollaboration={notes:CommercialNote[];files:CommercialFile[];notices:CommercialNotice[]};
export type CommercialCalendarEntry={id:string;title:string;day:string;at_time:string|null;label:string;member:string};
