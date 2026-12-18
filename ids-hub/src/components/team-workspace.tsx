import { planningInput } from "@/lib/planning";
import { PlanDetails, PlanFields } from "./planning-fields";
import { useState, type FormEvent } from "react";
import { ArrowRight, Plus, RefreshCw } from "lucide-react";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import { taskStatusLabels, type TaskStatus, type TeamTask, type TeamWorkspaceData } from "@/lib/team-work";

type Props = {
  data: TeamWorkspaceData;
  onChange: (data: TeamWorkspaceData) => void;
  onRefresh: () => void;
  onExpired: (message?: string) => void;
};

export function TeamWorkspace({ data, onChange, onExpired, onRefresh }: Props) {
  const [teamId, setTeamId] = useState(data.teams[0]?.id ?? "");
  const [showForm, setShowForm] = useState(false);
  const [assignee, setAssignee] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const team = data.teams.find((item) => item.id === teamId);
  if (!team) return null;

  const teammates = data.memberships.filter((member) => member.team_id === teamId);
  const activeMembers = teammates.filter((member) => member.is_active);
  const isLead = activeMembers.some((member) => member.user_id === data.userId && member.membership_role === "lead");
  const tasks = data.tasks.filter((task) => task.team_id === teamId);
  const mine = tasks.filter((task) => task.assignee_id === data.userId);
  const others = tasks.filter((task) => task.assignee_id !== data.userId);
  const nameFor = (id: string) => teammates.find((member) => member.user_id === id)?.display_name;

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setError(accessError(failure));
    } finally {
      setPending(false);
    }
  }

  function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    void run(async () => {
      const { task } = await accessRequest<{ task: TeamTask }>("tasks", {
        teamId, assigneeId: fields.get("assignee"), sharedWithId: fields.get("shareWith") || null,
        title: fields.get("title"), description: fields.get("description"), dueOn: fields.get("dueOn") || null, ...planningInput(fields),
      });
      onChange({ ...data, tasks: [task, ...data.tasks] });
      form.reset();
      setAssignee("");
      setShowForm(false);
    });
  }

  function updateStatus(taskId: string, status: TaskStatus) {
    void run(async () => {
      const { task } = await accessRequest<{ task: TeamTask }>("task-status", { taskId, status });
      onChange({ ...data, tasks: data.tasks.map((item) => item.id === task.id ? task : item) });
    });
  }

  return (
    <section className="team-workspace" aria-labelledby="team-heading">
      {data.teams.length > 1 && <label className="team-field">
        Équipe
        <select value={teamId} disabled={pending} onChange={(event) => {
          setTeamId(event.target.value);
          setError("");
          setShowForm(false);
          setAssignee("");
        }}>
          {data.teams.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </label>}
      <div className="team-toolbar">
        <h2 id="team-heading">{team.name}</h2>
        <div className="team-toolbar">
        <button type="button" className="text-button access-signout" disabled={pending}
          onClick={onRefresh}><RefreshCw size={14} /> Actualiser</button>
        {isLead && <button type="button" className="sign-in-button" disabled={pending}
          aria-expanded={showForm} onClick={() => { setShowForm(!showForm); setError(""); }}>
          {showForm ? "Fermer" : "Nouvelle tâche"} <Plus size={16} />
        </button>}
        </div>
      </div>
      {error && <p className="form-notice" role="alert">{error}</p>}
      {isLead && showForm && <form className="team-task-form" onSubmit={createTask}>
        <fieldset disabled={pending}>
          <legend>Nouvelle tâche</legend>
          <label className="team-field">Titre<input name="title" required maxLength={120} /></label>
          <label className="team-field">Description<textarea name="description" rows={3} maxLength={1600} /></label>
          <div className="team-form-row">
            <label className="team-field">Attribuer à
              <select name="assignee" value={assignee} required onChange={(event) => setAssignee(event.target.value)}>
                <option value="" disabled>Choisir un membre</option>
                {activeMembers.map((member) => <option key={member.user_id} value={member.user_id}>
                  {member.user_id === data.userId ? "Moi" : member.display_name}
                </option>)}
              </select>
            </label>
            <label className="team-field">Échéance<input name="dueOn" type="date" /></label>
          </div>
          {activeMembers.some((member) => member.user_id !== data.userId && member.user_id !== assignee) &&
            <label className="team-field">Partager en lecture (facultatif)
              <select key={assignee} name="shareWith" defaultValue="">
                <option value="">Personne</option>
                {activeMembers.filter((member) => member.user_id !== data.userId && member.user_id !== assignee)
                  .map((member) => <option value={member.user_id} key={member.user_id}>{member.display_name}</option>)}
              </select>
            </label>}
          <PlanFields />
          <button type="submit" className="sign-in-button" disabled={pending}>
            {pending ? "Enregistrement…" : "Créer la tâche"} <ArrowRight size={16} />
          </button>
        </fieldset>
      </form>}
      <div className="team-task-columns">
        <TaskList title="Mes tâches" tasks={mine} empty="Aucune tâche ne vous est attribuée."
          pending={pending} onStatusChange={updateStatus} />
        <TaskList title={isLead ? "Suivi de l’équipe" : "Partagées avec moi"} tasks={others}
          empty={isLead ? "Aucune tâche attribuée à un autre membre." : "Aucune tâche partagée avec vous."}
          pending={pending} nameFor={isLead ? nameFor : undefined} />
      </div>
    </section>
  );
}

type TaskListProps = {
  title: string;
  tasks: TeamTask[];
  empty: string;
  pending: boolean;
  onStatusChange?: (taskId: string, status: TaskStatus) => void;
  nameFor?: (id: string) => string | undefined;
};

function TaskList({ title, tasks, empty, pending, onStatusChange, nameFor }: TaskListProps) {
  return (
    <section className="team-task-list">
      <h3>{title}</h3>
      {tasks.length === 0 && <p className="team-empty">{empty}</p>}
      {tasks.map((task) => (
        <article className="team-task" key={task.id}>
          <h4>{task.title}</h4>
          <PlanDetails item={task} />
          {task.description && <p className="team-task-description">{task.description}</p>}
          <div className="team-task-meta">
            {nameFor?.(task.assignee_id) && <span>{nameFor(task.assignee_id)}</span>}
            {task.due_on && <time dateTime={task.due_on}>Échéance · {new Intl.DateTimeFormat("fr-TN", {
              day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
            }).format(new Date(task.due_on))}</time>}
            {onStatusChange ? <select aria-label={"Statut de " + task.title} value={task.status} disabled={pending}
              onChange={(event) => onStatusChange(task.id, event.target.value as TaskStatus)}>
              {Object.entries(taskStatusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select> : <span className="team-status">{taskStatusLabels[task.status]}</span>}
          </div>
        </article>
      ))}
    </section>
  );
}
