import { priorities, type Planning } from "@/lib/planning";

export function PlanFields({ initial, project = false }: { initial?: Planning; project?: boolean }) {
  return (
    <details className="ids-plan-fields" open={initial ? true : undefined}>
      <summary>Options de planification</summary>
      <div className="team-form-row">
        <label className="team-field">Priorité<select name="priority" defaultValue={initial?.priority ?? "normal"}>
          {Object.entries(priorities).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="team-field">Début prévu<input name="startsOn" type="date" defaultValue={initial?.starts_on ?? ""} /></label>
      </div>
      <label className="team-field">{project ? "Jalons" : "Étapes"} <textarea name="steps" rows={3} maxLength={1932}
        placeholder="Une ligne par étape" defaultValue={initial?.steps?.join("\n") ?? ""} /></label>
    </details>
  );
}
export function PlanDetails({ item, project = false }: { item: Planning; project?: boolean }) {
  return (
    <>
      {(item.priority && item.priority !== "normal" || item.starts_on) && <div className="team-task-meta">
        {item.priority && item.priority !== "normal" && <span className="ids-priority" data-level={item.priority}>{priorities[item.priority]}</span>}
        {item.starts_on && <time dateTime={item.starts_on}>Début · {new Intl.DateTimeFormat("fr-TN", {
          dateStyle: "medium", timeZone: "UTC",
        }).format(new Date(item.starts_on))}</time>}
      </div>}
      {!!item.steps?.length && <details className="ids-plan-details"><summary>{project ? "Jalons" : "Étapes"} · {item.steps.length}</summary>
        <ol>{item.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      </details>}
    </>
  );
}
