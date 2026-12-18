import { useEffect, useState, type FormEvent } from "react";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import { journeys, type Journey } from "@/lib/journeys";

type Employee = {
  id: string;
  name: string;
  email: string;
  journey: Journey;
  welcomeNote: string;
  teamIds: string[];
};

type Directory = {
  employees: Employee[];
  teams: Array<{ id: string; name: string }>;
};

export function EmployeeDirectory({ onExpired, onUpdate }: {
  onExpired: (message?: string) => void;
  onUpdate: () => void;
}) {
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState("");
  const employee = directory?.employees.find((item) => item.id === selectedId);

  useEffect(() => {
    let active = true;
    accessRequest<Directory>("employee-directory").then((data) => {
      if (active) setDirectory(data);
    }).catch((failure: unknown) => {
      if (!active) return;
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setLoadError(accessError(failure));
    });
    return () => { active = false; };
  }, [attempt, onExpired]);

  return (
    <section className="access-admin-form" id="employee-directory" aria-labelledby="employee-directory-title">
      <h2 id="employee-directory-title">Salariés</h2>
      {loadError && <p role="alert" className="form-notice">{loadError}{" "}
        <button className="text-button" type="button" onClick={() => {
          setLoadError("");
          setAttempt((value) => value + 1);
        }}>Réessayer</button>
      </p>}
      {!directory && !loadError && <p role="status">Chargement des salariés…</p>}
      {directory && directory.employees.length === 0 && <p>Aucun compte salarié à modifier.</p>}
      {directory && directory.employees.length > 0 && <label className="team-field">
        Salarié
        <select value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setSaved(""); }}>
          <option value="">Sélectionner un salarié</option>
          {directory.employees.map((item) => <option value={item.id} key={item.id}>
            {item.name} · {item.email}
          </option>)}
        </select>
      </label>}
      {directory && employee && <EditEmployeeForm key={employee.id} employee={employee} teams={directory.teams}
        onExpired={onExpired} onSave={(updated) => {
          setDirectory((current) => current && {
            ...current, employees: current.employees.map((item) => item.id === updated.id ? updated : item),
          });
          setSaved("Fiche de " + updated.name + " enregistrée.");
          onUpdate();
        }} />}
      {saved && <p className="access-success" role="status">{saved}</p>}
    </section>
  );
}

function EditEmployeeForm({ employee, teams, onExpired, onSave }: {
  employee: Employee;
  teams: Directory["teams"];
  onExpired: (message?: string) => void;
  onSave: (updated: Employee) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const { employee: updated } = await accessRequest<{ employee: Employee }>("employee-update", {
        employeeId: employee.id, name: data.get("name"), journey: data.get("journey"),
        welcomeNote: data.get("welcomeNote"), teamIds: data.getAll("teamId"),
      });
      onSave(updated);
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setError(accessError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="team-task-form employee-edit-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>Modifier la fiche salarié</legend>
        <label className="team-field">Nom affiché
          <input name="name" defaultValue={employee.name} maxLength={100} required />
        </label>
        <label className="team-field">E-mail de connexion
          <input value={employee.email} readOnly />
        </label>
        <label className="team-field">Parcours d’accueil
          <select name="journey" defaultValue={employee.journey} required>
            {Object.entries(journeys).map(([key, journey]) => <option key={key} value={key}>{journey.label}</option>)}
          </select>
        </label>
        <fieldset className="employee-team-options">
          <legend>Équipes</legend>
          {teams.map((team) => <label key={team.id}>
            <input type="checkbox" name="teamId" value={team.id} defaultChecked={employee.teamIds.includes(team.id)} /> {team.name}
          </label>)}
          {teams.length === 0 && <p>Aucune équipe n’a été créée.</p>}
          {teams.length > 0 && <p>Retirer une équipe coupe son accès aux tâches de cette équipe.</p>}
        </fieldset>
        <label className="team-field">Message de bienvenue
          <textarea name="welcomeNote" defaultValue={employee.welcomeNote} maxLength={350} rows={3} />
        </label>
        <button className="sign-in-button" type="submit" disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer les modifications"}
        </button>
      </fieldset>
      {error && <p className="form-notice" role="alert">{error}</p>}
    </form>
  );
}
