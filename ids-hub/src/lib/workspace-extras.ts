export const itStatuses = {
  open: "Nouvelle",
  in_progress: "En cours",
  resolved: "Résolue",
} as const;

export type ItStatus = keyof typeof itStatuses;
export type ItRequest = {
  id: string;
  title: string;
  details: string;
  requester_name: string;
  status: ItStatus;
  reply: string;
  created_at: string;
};

export const contentFileTypes = {
  "image/jpeg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "application/pdf": "PDF",
  "video/mp4": "MP4",
} as const;
export const contentFileLimit = 6 * 1024 * 1024;
export type ContentFile = {
  id: string;
  item_id: string;
  file_name: string;
  mime_type: keyof typeof contentFileTypes;
  byte_size: number;
};

export type WorkspaceExtras = {
  files: ContentFile[];
  requests: ItRequest[];
  managesIt: boolean;
};
