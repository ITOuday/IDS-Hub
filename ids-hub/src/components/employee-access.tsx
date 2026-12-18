import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, LogOut, UserPlus } from "lucide-react";
import { IdsLogo } from "@/components/ids-logo";
import { journeys, type EmployeeSession } from "@/lib/journeys";
import { accessError, accessRequest, AccessRequestError } from "@/lib/access-client";
import type { TeamWorkspaceData } from "@/lib/team-work";
import { TeamWorkspace } from "./team-workspace";
import { Workspaces } from "./workspaces";
import { EmployeeDirectory } from "./employee-directory";

export { accessError, accessRequest } from "@/lib/access-client";


type Props = {
  account: EmployeeSession;
  onUpdate: (account: EmployeeSession) => void;
  onLeave: (message?: string) => void;
};

export function EmployeeAccess({ account, onUpdate, onLeave }: Props) {
  const [step, setStep] = useState(0);
  const [replay, setReplay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const journey = journeys[account.journey];
  const isGuide = replay || !account.onboardingComplete;
  const steps = [
    {
      title: "On avance ensemble",
      description: "IDS Hub réunit le travail de l’équipe au même endroit. Chacun pourra voir ses priorités, savoir ce qui est attendu et partager l’avancement de son travail.",
    },
    {
      title: journey.title,
      description: journey.description,
    },
    {
      title: "Votre travail au quotidien",
      description: "Retrouvez vos tâches et activités dans Mon espace. Si vous faites partie de l’équipe Marketing & Digitalisation, l’espace partagé rassemble vos projets, le calendrier, les idées et les contenus à valider.",
    },
  ];

  async function run(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onLeave(failure.message);
      else setError(accessError(failure));
    } finally {
      setBusy(false);
    }
  }

  function finish() {
    void run(async () => {
      if (!account.onboardingComplete) {
        const result = await accessRequest<{ account: EmployeeSession }>("complete", {});
        onUpdate(result.account);
      }
      setReplay(false);
      setStep(0);
    });
  }

  return (
    <main className="workspace">
      <header className="site-header">
        <div className="header-brand"><IdsLogo /><span className="brand-divider" /><span className="brand-name">Industrial Development<br />Solutions</span></div>
        <button className="text-button access-signout" type="button" disabled={busy}
          onClick={() => void run(async () => { await accessRequest("sign-out", {}); onLeave(); })}>
          <LogOut size={15} /> Se déconnecter
        </button>
      </header>
      {isGuide ? (
        <section className="access-card" aria-labelledby="guide-title">
          <span className="eyebrow"><span /> BIENVENUE, {account.name}</span>
          <p className="access-progress">Étape {step + 1} sur {steps.length}</p>
          <div key={step} className="access-guide-step">
            <h1 id="guide-title">{steps[step].title}</h1>
            <p>{steps[step].description}</p>
            {step === 1 && account.welcomeNote && <p className="access-welcome-note">{account.welcomeNote}</p>}
          </div>
          {error && <p className="form-notice" role="alert">{error}</p>}
          <div className="access-actions">
            <button className="text-button access-signout" type="button" disabled={step === 0 || busy}
              onClick={() => { setError(""); setStep(step - 1); }}><ArrowLeft size={16} /> Précédent</button>
            <button className="sign-in-button" type="button" disabled={busy} onClick={() => {
              if (step === steps.length - 1) finish();
              else setStep(step + 1);
            }}>{step === steps.length - 1 ? "Accéder à mon espace" : "Continuer"} <ArrowRight size={18} /></button>
          </div>
        </section>
      ) : (
        <EmployeeHome account={account} error={error} onExpired={onLeave}
          onReplay={() => { setError(""); setReplay(true); setStep(0); }} />
      )}
    </main>
  );
}

function EmployeeHome({ account, error, onReplay, onExpired }: {
  account: EmployeeSession;
  error: string;
  onReplay: () => void;
  onExpired: (message?: string) => void;
}) {
  const [adminPanel, setAdminPanel] = useState<"create" | "directory" | null>(null);
  const [data, setData] = useState<TeamWorkspaceData | null>(null);
  const [teamError, setTeamError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    accessRequest<TeamWorkspaceData>("team-work").then((response) => {
      if (active) setData(response);
    }).catch((failure: unknown) => {
      if (!active) return;
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setTeamError(accessError(failure));
    });
    return () => { active = false; };
  }, [reload, onExpired]);

  const displayName = data?.memberships.find((member) => member.user_id === data.userId)?.display_name ?? account.name;
  return (
    <section className="access-card team-home" aria-labelledby="space-title">
      <span className="eyebrow"><span /> {journeys[account.journey].label}</span>
      <h1 id="space-title">Bonjour, {displayName}</h1>
      <div className="access-actions">
        <button className="text-button" type="button" onClick={onReplay}>Revoir le guide</button>
        {account.isAdmin && <div className="team-toolbar">
          <button className="text-button" type="button" aria-expanded={adminPanel === "directory"}
            aria-controls="employee-directory" onClick={() => setAdminPanel(adminPanel === "directory" ? null : "directory")}>
            Gérer les salariés
          </button>
          <button className="sign-in-button" type="button" aria-expanded={adminPanel === "create"}
            aria-controls="employee-form" onClick={() => setAdminPanel(adminPanel === "create" ? null : "create")}>
            Créer un compte salarié <UserPlus size={18} />
          </button>
        </div>}
      </div>
      {error && <p className="form-notice" role="alert">{error}</p>}
      {teamError && <p className="form-notice" role="alert">{teamError}{" "}
        <button className="text-button" onClick={() => { setTeamError(""); setReload(reload + 1); }}>Réessayer</button>
      </p>}
      {account.isAdmin && adminPanel === "directory" && <EmployeeDirectory onExpired={onExpired}
        onUpdate={() => { setTeamError(""); setReload((value) => value + 1); }} />}
      {account.isAdmin && adminPanel === "create" && <EmployeeForm onExpired={onExpired}
        onCreated={() => { setTeamError(""); setReload((value) => value + 1); }} />}
      <Workspaces journey={account.journey} onExpired={onExpired} teamData={data}
        assignedTasks={data ? data.tasks.filter((task) => task.assignee_id === data.userId) : []} teamTasks={
        data ? <TeamWorkspace data={data} onChange={setData} onExpired={onExpired}
          onRefresh={() => { setTeamError(""); setReload((value) => value + 1); }} /> : null
      } />
    </section>
  );
}

function EmployeeForm({ onExpired, onCreated }: {
  onExpired: (message?: string) => void;
  onCreated: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const [teams, setTeams] = useState<TeamWorkspaceData["teams"]>([]);
  const [teamLoadError, setTeamLoadError] = useState(false);
  const [teamRetry, setTeamRetry] = useState(0);
  useEffect(() => {
    let active = true;
    accessRequest<{ teams: TeamWorkspaceData["teams"] }>("employee-teams").then((result) => {
      if (active) { setTeams(result.teams); setTeamLoadError(false); }
    }).catch((failure: unknown) => {
      if (!active) return;
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setTeamLoadError(true);
    });
    return () => { active = false; };
  }, [teamRetry, onExpired]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setCreated("");
    try {
      const result = await accessRequest<{ email: string }>("employees", data);
      form.reset();
      setCreated(result.email);
      onCreated();
    } catch (failure) {
      if (failure instanceof AccessRequestError && failure.status === 401) onExpired(failure.message);
      else setError(accessError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="access-admin-form" id="employee-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>Nouveau compte salarié</legend>
        <label>Nom affiché<input name="name" autoComplete="off" maxLength={100} required /></label>
        <label>E-mail professionnel<input name="email" type="email" autoComplete="off" maxLength={254} required /></label>
        <label>Mot de passe<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
        <label>Parcours d’accueil
          <select name="journey" defaultValue="" required>
            <option value="" disabled>Choisir un parcours</option>
            {Object.entries(journeys).map(([key, journey]) => <option value={key} key={key}>{journey.label}</option>)}
          </select>
        </label>
        {teamLoadError && <p role="alert">Équipes indisponibles. <button type="button" className="text-button" onClick={() => setTeamRetry((n) => n + 1)}>Réessayer</button></p>}
        {teams.length > 0 && <label>Équipe (facultatif)
          <select name="teamId" defaultValue="">
            <option value="">Aucune équipe</option>
            {teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
          </select>
        </label>}
        <label>Message de bienvenue (facultatif)<textarea name="welcomeNote" rows={3} maxLength={350} /></label>
        <button className="sign-in-button" type="submit">{busy ? "Création en cours…" : "Créer le compte"} <ArrowRight size={18} /></button>
      </fieldset>
      {error && <p className="form-notice" role="alert">{error}</p>}
      {created && <p className="access-success" role="status">Compte créé pour {created}. Transmettez les identifiants à cette personne en privé.</p>}
    </form>
  );
}
