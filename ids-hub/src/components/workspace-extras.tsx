import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Download, FileImage, FileText, Headphones, Upload, Video } from "lucide-react";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import {
  contentFileLimit, contentFileTypes, itStatuses, type ContentFile, type ItRequest, type WorkspaceExtras,
} from "@/lib/workspace-extras";

type Props = { onChange: () => Promise<void>; onExpired: (message?: string) => void };

function handleError(failure: unknown, onExpired: Props["onExpired"], show: (message: string) => void) {
  if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
  else show(accessError(failure));
}

export function ItDesk({ data, onChange, onExpired }: Props & { data: WorkspaceExtras }) {
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"open" | "all">("open");
  const visible = data.requests.filter((request) => filter === "all" || request.status !== "resolved");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    try {
      await accessRequest("it-request", { title: fields.get("title"), details: fields.get("details") });
      setFormOpen(false);
      setFilter("open");
      await onChange();
    } catch (failure) {
      handleError(failure, onExpired, setError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ids-dashboard it-desk" aria-labelledby="ids-it-title">
      <header className="ids-dashboard-banner">
        <div><h2 id="ids-it-title">Support informatique</h2><p>{data.managesIt ? "Traitez les demandes et transmettez vos réponses." : "Envoyez une demande à l’IT et suivez sa résolution."}</p></div>
        <Headphones size={26} aria-hidden="true" />
      </header>
      <div className="direction-section-header">
        <h3>{data.managesIt ? "File d’assistance" : "Mes demandes"}</h3>
        <div className="direction-actions">
          <label className="it-filter"><span>Afficher</span><select value={filter} onChange={(event) => setFilter(event.target.value === "all" ? "all" : "open")}>
            <option value="open">Demandes ouvertes</option><option value="all">Toutes les demandes</option>
          </select></label>
          <button className="sign-in-button" type="button" disabled={busy} aria-expanded={formOpen}
            onClick={() => { setFormOpen(!formOpen); setError(""); }}>{formOpen ? "Fermer" : "Nouvelle demande"}</button>
        </div>
      </div>
      {error && <p className="form-notice" role="alert">{error}</p>}
      {formOpen && <form className="team-task-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>Nouvelle demande IT</legend>
          <label className="team-field">Sujet<input name="title" maxLength={120} required /></label>
          <label className="team-field">Description<textarea name="details" rows={4} maxLength={3000} required /></label>
          <button className="sign-in-button" type="submit">{busy ? "Envoi…" : "Envoyer la demande"}</button>
        </fieldset>
      </form>}
      <div className="direction-shared-list">
        {visible.length === 0 && <p>Aucune demande {filter === "open" ? "ouverte" : "enregistrée"}.</p>}
        {visible.map((request) => <ItTicket key={request.id + request.status + request.reply} request={request}
          manage={data.managesIt} onChange={onChange} onExpired={onExpired} />)}
      </div>
    </section>
  );
}

function ItTicket({ request, manage, onChange, onExpired }: Props & { request: ItRequest; manage: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await accessRequest("it-status", { id: request.id, status: fields.get("status"), reply: fields.get("reply") });
      await onChange();
    } catch (failure) {
      handleError(failure, onExpired, setError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="team-task it-ticket">
      <div className="direction-section-header">
        <h4>{request.title}</h4><span className="it-status" data-state={request.status}>{itStatuses[request.status]}</span>
      </div>
      <div className="team-task-meta">
        {manage && <span>{request.requester_name}</span>}
        <time dateTime={request.created_at}>{new Intl.DateTimeFormat("fr-TN", { dateStyle: "medium" }).format(new Date(request.created_at))}</time>
      </div>
      <p className="team-task-description">{request.details}</p>
      {request.reply && <div className="it-reply"><CheckCircle2 size={15} /><p>{request.reply}</p></div>}
      {manage && <details className="it-update">
        <summary>Mettre à jour</summary>
        <form onSubmit={update}>
          <fieldset disabled={busy}>
            <label className="team-field">Statut<select name="status" defaultValue={request.status}>
              {Object.entries(itStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></label>
            <label className="team-field">Réponse<textarea name="reply" defaultValue={request.reply} rows={3} maxLength={1500} /></label>
            <button className="sign-in-button" type="submit">{busy ? "Enregistrement…" : "Enregistrer"}</button>
          </fieldset>
        </form>
      </details>}
      {error && <p className="form-notice" role="alert">{error}</p>}
    </article>
  );
}

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? (bytes / (1024 * 1024)).toLocaleString("fr-TN", { maximumFractionDigits: 1 }) + " Mio"
    : Math.ceil(bytes / 1024) + " Kio";
}

export function ContentFiles({ itemId, files, canUpload, onChange, onExpired }: Props & {
  itemId: string; files: ContentFile[]; canUpload: boolean;
}) {
  const [selected, setSelected] = useState<File | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [pendingFinish, setPendingFinish] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null);
  if (!canUpload && files.length === 0) return null;

  async function upload() {
    if (!selected && !pendingFinish) return;
    setBusy(true);
    setError("");
    try {
      let id = pendingFinish;
      if (!id && selected) {
        if (!Object.hasOwn(contentFileTypes, selected.type) || selected.size > contentFileLimit || selected.size === 0) {
          setError("Choisissez un fichier JPEG, PNG, WebP, PDF ou MP4 de 6 Mio maximum.");
          return;
        }
        const signed = await accessRequest<{ id: string; url: string }>("file-prepare", {
          itemId, fileName: selected.name, mime: selected.type, bytes: selected.size,
        });
        const transferred = await fetch(signed.url, { method: "PUT", headers: { "Content-Type": selected.type }, body: selected });
        if (!transferred.ok) throw new AccessRequestError(400, "Le fichier n’a pas pu être transféré. Vérifiez son format et réessayez.");
        id = signed.id;
        setPendingFinish(id);
      }
      await accessRequest("file-finish", { id });
      setPendingFinish("");
      setSelected(null);
      if (picker.current) picker.current.value = "";
      await onChange();
    } catch (failure) {
      handleError(failure, onExpired, setError);
    } finally {
      setBusy(false);
    }
  }

  async function open(file: ContentFile, asPreview: boolean) {
    setError("");
    setBusy(true);
    try {
      const { url } = await accessRequest<{ url: string }>("file-download", { id: file.id, preview: asPreview });
      if (asPreview) setPreview({ id: file.id, url });
      else {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.rel = "noreferrer";
        anchor.click();
      }
    } catch (failure) {
      handleError(failure, onExpired, setError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ids-content-files" aria-label="Pièces jointes">
      <h5>Pièces jointes</h5>
      <ul>{files.map((file) => {
        const image = file.mime_type.startsWith("image/");
        const Icon = image ? FileImage : file.mime_type.startsWith("video/") ? Video : FileText;
        return <li key={file.id}>
          <div className="ids-file-line"><Icon size={16} aria-hidden="true" />
            <span><strong>{file.file_name}</strong><small>{contentFileTypes[file.mime_type]} · {formatSize(file.byte_size)}</small></span>
            {image && <button className="text-button" type="button" disabled={busy}
              onClick={() => { if (preview?.id === file.id) setPreview(null); else void open(file, true); }}>
              {preview?.id === file.id ? "Fermer" : "Aperçu"}
            </button>}
            <button className="text-button" type="button" aria-label={"Télécharger " + file.file_name} disabled={busy}
              onClick={() => void open(file, false)}><Download size={16} /></button>
          </div>
          {preview?.id === file.id && <img className="ids-file-preview" alt={file.file_name} src={preview.url} referrerPolicy="no-referrer" />}
        </li>;
      })}</ul>
      {canUpload && files.length < 10 && <div className="ids-file-add">
        <label>Joindre un fichier<input ref={picker} type="file" accept={Object.keys(contentFileTypes).join(",")}
          disabled={busy || !!pendingFinish} onChange={(event) => setSelected(event.target.files?.[0] ?? null)} /></label>
        <button type="button" className="text-button access-signout" disabled={busy || (!selected && !pendingFinish)}
          onClick={() => void upload()}><Upload size={14} />{busy ? "Envoi…" : pendingFinish ? "Finaliser" : "Téléverser"}</button>
        <small>{selected ? selected.name + " · " + formatSize(selected.size) : "JPEG, PNG, WebP, PDF ou MP4 · 6 Mio maximum"}</small>
      </div>}
      {error && <p className="form-notice" role="alert">{error}</p>}
    </section>
  );
}
