import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, LogOut, UserPlus } from "lucide-react";
import { IdsLogo } from "@/components/ids-logo";
import { journeys, type EmployeeSession } from "@/lib/journeys";

export class AccessRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function accessRequest<T>(action: string, body?: object): Promise<T> {
  const response = await fetch("/api/ids-access/" + action, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new AccessRequestError(response.status, data?.message ?? "Le service de connexion est momentanément indisponible.");
  }
  return data as T;
}

export function accessError(error: unknown) {
  return error instanceof AccessRequestError ? error.message : "Une erreur est survenue. Réessayez.";
}

type Props = {
  account: EmployeeSession;
  onUpdate: (account: EmployeeSession) => void;
  onLeave: (message?: string) => void;
};

export function EmployeeAccess({ account, onUpdate, onLeave }: Props) {
  const [step, setStep] = useState(0);
  const [replay, setReplay] = useState(false);
  const [adminForm, setAdminForm] = useState(false);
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
      description: "Une tâche correspond à un travail à faire. Une activité correspond à un travail réalisé, par exemple un appel, une visite ou une livraison. Au fil des prochaines étapes, ces informations serviront à suivre vos échéances et à préparer vos rapports.",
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
        <section className="access-card" aria-labelledby="space-title">
          <span className="eyebrow"><span /> {journey.label}</span>
          <h1 id="space-title">Bonjour, {account.name}</h1>
          <p>{account.email}</p>
          <div className="access-actions">
            <button className="text-button" type="button" onClick={() => { setReplay(true); setStep(0); }}>
              Revoir le guide
            </button>
            {account.isAdmin && <button className="sign-in-button" type="button" aria-expanded={adminForm}
              aria-controls="employee-form" onClick={() => setAdminForm(!adminForm)}>
              {adminForm ? "Fermer le formulaire" : "Créer un compte salarié"} <UserPlus size={18} />
            </button>}
          </div>
          {error && <p className="form-notice" role="alert">{error}</p>}
          {account.isAdmin && adminForm && <EmployeeForm onExpired={onLeave} />}
        </section>
      )}
    </main>
  );
}

function EmployeeForm({ onExpired }: { onExpired: (message?: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");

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
        <label>Message de bienvenue (facultatif)<textarea name="welcomeNote" rows={3} maxLength={350} /></label>
        <button className="sign-in-button" type="submit">{busy ? "Création en cours…" : "Créer le compte"} <ArrowRight size={18} /></button>
      </fieldset>
      {error && <p className="form-notice" role="alert">{error}</p>}
      {created && <p className="access-success" role="status">Compte créé pour {created}. Transmettez les identifiants à cette personne en privé.</p>}
    </form>
  );
}
