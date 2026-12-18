import type { FormEvent } from "react";
import { workspaceCategories } from "@/lib/workspaces";

export function QuickSalesLog({ busy, submit, cancel }: {
  busy: boolean; submit: (values: object) => void; cancel: () => void;
}) {
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const category = String(fields.get("category"));
    const customer = String(fields.get("customer")).trim();
    if (!customer) return;
    const label = workspaceCategories.sales.find(([key]) => key === category)?.[1];
    if (!label) return;
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute:"2-digit", hourCycle:"h23",
    }).formatToParts(new Date());
    const get = (type: string) => date.find((part) => part.type === type)?.value;
    submit({ title: (label + " · " + customer).slice(0,120), kind:"activity", category, logged:true,
      details: fields.get("details"), dueOn:null, eventDay: get("year")+"-"+get("month")+"-"+get("day"),
      eventTime: get("hour")+":"+get("minute") });
  }
  return <form className="team-task-form direction-entry" onSubmit={save}>
    <fieldset disabled={busy}><legend>Consigner une activité</legend>
      <div className="team-form-row">
        <label className="team-field">Activité<select name="category" defaultValue="visits">
          {workspaceCategories.sales.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label className="team-field">Client ou contact<input name="customer" required maxLength={95} autoComplete="organization" /></label>
      </div>
      <label className="team-field">Note (facultative)<textarea name="details" rows={2} maxLength={3000} /></label>
      <div className="direction-actions">
        <button className="sign-in-button" type="submit">{busy ? "Enregistrement…" : "Consigner maintenant"}</button>
        <button className="text-button" type="button" onClick={cancel}>Annuler</button>
      </div>
    </fieldset>
  </form>;
}
