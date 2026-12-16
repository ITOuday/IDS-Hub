import type { FormEvent } from "react";
import { workspaceCategories } from "@/lib/workspaces";
import { tunisDay } from "@/lib/deliveries";

export function QuickLogisticsLog({ busy, submit, cancel }: {
  busy: boolean; submit: (values: object) => void; cancel: () => void;
}) {
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get("title")).trim();
    if (!title) return;
    submit({ kind:"activity",title,category:fields.get("category"),details:fields.get("details"),
      eventDay:tunisDay(),dueOn:null,logged:true });
  }
  return <form className="team-task-form direction-entry" onSubmit={save}>
    <fieldset disabled={busy}><legend>Consigner une activité logistique</legend>
      <label className="team-field">Rubrique<select name="category" defaultValue="deliveries">
        {workspaceCategories.logistics.map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="team-field">Action réalisée<input name="title" maxLength={120} required /></label>
      <label className="team-field">Note (facultative)<textarea name="details" rows={2} maxLength={1500}/></label>
      <div className="direction-actions">
        <button className="sign-in-button" type="submit">{busy ? "Enregistrement…" : "Consigner maintenant"}</button>
        <button className="text-button" type="button" onClick={cancel}>Annuler</button>
      </div>
    </fieldset>
  </form>;
}
