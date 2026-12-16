import { contentFileLimit, contentFileTypes, itStatuses, type ContentFile } from "./workspace-extras";
import { WorkspaceError } from "./workspaces.server";

type Requester = (path: string, init?: RequestInit) => Promise<Response>;
type Context = { userId: string; origin: string; rest: Requester; privilegedRest: Requester; storage: Requester };

const bucket = "ids-content-private";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const fileFields = "id,item_id,file_name,mime_type,byte_size";
const requestFields = "id,title,details,requester_name,status,reply,created_at";

async function checked<T>(response: Response): Promise<T> {
  if (response.status === 401 || response.status === 403) {
    throw new WorkspaceError(403, "Cette action n’est pas disponible pour votre compte ou à cette étape.");
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { code?: string };
    if (error.code === "22023") throw new WorkspaceError(400, "Le fichier est indisponible ou la limite de 10 fichiers est atteinte.");
    throw new WorkspaceError(503, "L’action n’a pas pu aboutir. Réessayez.");
  }
  return response.json() as Promise<T>;
}

function fileId(value: unknown): value is string {
  return typeof value === "string" && uuid.test(value);
}

export function signedUrl(value: string | undefined, origin: string, prefix: string) {
  if (!value) throw new WorkspaceError(503, "Le lien de fichier est indisponible.");
  const path = value.startsWith("/object/") ? "/storage/v1" + value : value;
  const url = new URL(path, origin);
  if (url.origin !== origin || !url.pathname.startsWith(prefix) || !url.searchParams.has("token")) {
    throw new WorkspaceError(503, "Le lien de fichier est indisponible.");
  }
  return url;
}

export async function runExtras(action: string, input: Record<string, unknown>, context: Context) {
  const { userId, origin, rest, privilegedRest, storage } = context;
  if (action === "workspace-extras") {
    const [operators, requests, files] = await Promise.all([
      rest("ids_it_operators?select=user_id&user_id=eq." + userId).then((res) => checked<unknown[]>(res)),
      rest("ids_it_requests?select=" + requestFields + "&order=created_at.desc").then((res) => checked(res)),
      rest("ids_content_files?select=" + fileFields + "&is_ready=eq.true&order=created_at").then((res) => checked(res)),
    ]);
    return { managesIt: operators.length > 0, requests, files };
  }

  if (action === "it-request") {
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const details = typeof input.details === "string" ? input.details.trim() : "";
    if (!title || title.length > 120 || !details || details.length > 3000) {
      throw new WorkspaceError(400, "Indiquez un titre et décrivez votre demande.");
    }
    return checked(await rest("ids_it_requests?select=" + requestFields, {
      method: "POST", body: JSON.stringify({ title, details }),
    }));
  }

  if (action === "it-status") {
    const reply = typeof input.reply === "string" ? input.reply.trim() : "";
    if (!fileId(input.id) || typeof input.status !== "string" || !Object.hasOwn(itStatuses, input.status) || reply.length > 1500) {
      throw new WorkspaceError(400, "Vérifiez le statut et la réponse.");
    }
    const rows = await checked<unknown[]>(await rest("ids_it_requests?id=eq." + input.id + "&select=" + requestFields, {
      method: "PATCH", body: JSON.stringify({ status: input.status, reply }),
    }));
    if (!rows.length) throw new WorkspaceError(403, "Seul le support informatique peut mettre à jour cette demande.");
    return rows;
  }

  if (action === "file-prepare") {
    const name = typeof input.fileName === "string" ? input.fileName.trim() : "";
    if (!fileId(input.itemId) || !name || name.length > 160 || /[\/\\\x00-\x1f\x7f]/.test(name)
      || typeof input.mime !== "string" || !Object.hasOwn(contentFileTypes, input.mime)
      || typeof input.bytes !== "number" || !Number.isInteger(input.bytes) || input.bytes < 1 || input.bytes > contentFileLimit) {
      throw new WorkspaceError(400, "Choisissez un fichier JPEG, PNG, WebP, PDF ou MP4 de 6 Mio maximum.");
    }
    const row = await checked<ContentFile>(await privilegedRest("rpc/ids_prepare_content_file", {
      method: "POST", body: JSON.stringify({ work_id: input.itemId, actor: userId, filename: name, mime: input.mime, bytes: input.bytes }),
    }));
    const signed = await checked<{ url?: string }>(await storage("object/upload/sign/" + bucket + "/" + row.item_id + "/" + row.id, { method: "POST" }));
    const url = signedUrl(signed.url, origin, "/storage/v1/object/upload/sign/" + bucket + "/");
    return { id: row.id, url: url.toString() };
  }

  if (!fileId(input.id)) throw new WorkspaceError(400, "Sélectionnez un fichier valide.");
  if (action === "file-finish") {
    return checked(await privilegedRest("rpc/ids_finish_content_file", {
      method: "POST", body: JSON.stringify({ attachment_id: input.id, actor: userId }),
    }));
  }

  const [attachment] = await checked<ContentFile[]>(await rest("ids_content_files?select=" + fileFields + "&is_ready=eq.true&id=eq." + input.id));
  if (!attachment) throw new WorkspaceError(404, "Ce fichier n’est pas disponible.");
  const preview = input.preview === true && attachment.mime_type.startsWith("image/");
  const signed = await checked<{ signedURL?: string }>(await storage("object/sign/" + bucket + "/" + attachment.item_id + "/" + attachment.id, {
    method: "POST", body: JSON.stringify({ expiresIn: preview ? 180 : 60 }),
  }));
  const url = signedUrl(signed.signedURL, origin, "/storage/v1/object/sign/" + bucket + "/");
  if (!preview) url.searchParams.set("download", attachment.file_name);
  return { url: url.toString() };
}
