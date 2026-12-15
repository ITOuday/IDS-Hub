import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, RotateCcw, ShieldCheck, X } from "lucide-react";
import { IdsLogo } from "@/components/ids-logo";
import { accessError, accessRequest, EmployeeAccess } from "@/components/employee-access";
import type { EmployeeSession } from "@/lib/journeys";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "IDS Hub | Industrial Development Solutions" },
    { name: "description", content: "L’espace de travail interne d’Industrial Development Solutions." },
    { property: "og:title", content: "IDS Hub" },
    { property: "og:description", content: "L’espace de travail interne d’Industrial Development Solutions." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

function Index() {
  const [intro, setIntro] = useState(true);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [notice, setNotice] = useState("");
  const [help, setHelp] = useState(false);
  const [account, setAccount] = useState<EmployeeSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let active = true;
    accessRequest<{ account: EmployeeSession | null }>("session").then(({ account }) => {
      if (active && account) {
        setAccount(account);
        setIntro(false);
      }
    }).catch((error: unknown) => {
      if (active) setNotice(accessError(error));
    }).finally(() => {
      if (active) setChecking(false);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    setReady(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIntro(false);
      return;
    }
    if (!intro) return;
    const timer = window.setTimeout(() => setIntro(false), 3600);
    return () => window.clearTimeout(timer);
  }, [intro]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setSigningIn(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await accessRequest<{ account: EmployeeSession }>("sign-in", {
        email: form.get("email"),
        password: form.get("password"),
      });
      setAccount(result.account);
      setIntro(false);
    } catch (error) {
      setNotice(accessError(error));
    } finally {
      setSigningIn(false);
    }
  }

  if (account) {
    return <EmployeeAccess account={account} onUpdate={setAccount} onLeave={(message) => {
      setAccount(null);
      setVisible(false);
      setNotice(message ?? "");
    }} />;
  }

  return (
    <main className="workspace">
      <header className="site-header">
        <a href="/" className="header-brand" aria-label="Accueil IDS Hub"><IdsLogo /><span className="brand-divider" /><span className="brand-name">Industrial Development<br />Solutions</span></a>
        <span className="workspace-label"><span className="status-dot" /> ESPACE INTERNE</span>
      </header>

      <div className="login-layout">
        <section className="brand-panel" aria-label="Industrial Development Solutions">
          <div className="panel-grid" />
          <div className="brand-content">
            <div className="eyebrow"><span /> INDUSTRIAL DEVELOPMENT SOLUTIONS</div>
            <h1>Avançons.<br /><span>Ensemble.</span></h1>
            <p>Un espace de travail commun à toute l’équipe.</p>
            <div className="brand-signature"><span className="signature-line" /> INDUSTRIAL DEVELOPMENT SOLUTIONS</div>
          </div>
          <svg className="ribbon-art" viewBox="0 0 700 570" fill="none" aria-hidden="true">
            <path className="ribbon-shadow" d="M-80 570 305 205 408 272 703-15" />
            <path d="M-80 520 305 155 408 222 703-65" />
            <path d="M-80 558 305 193 408 260 703-27" />
            <path d="M-80 482 305 117 408 184 703-103" />
            <path d="M-80 444 305 79 408 146 703-141" />
            <path d="M-80 406 305 41 408 108 703-179" />
            <path d="M305 41V205M408 108V272" />
          </svg>
          <span className="panel-caption">VOTRE ESPACE DE TRAVAIL</span>
        </section>

        <section className="login-panel" aria-label="Connexion à votre espace">
          <div className="login-content">
            <div className="login-emblem"><LockKeyhole size={19} strokeWidth={1.6} /></div>
            <div className="eyebrow login-eyebrow">VOTRE ESPACE IDS</div>
            <h2>Bienvenue.</h2>
            <p className="login-description">Connectez-vous avec les identifiants remis par votre administrateur.</p>
            <form onSubmit={signIn}>
              <label htmlFor="email">E-mail professionnel</label>
              <input id="email" name="email" type="email" autoComplete="username" placeholder="vous@entreprise.tn" required />
              <div className="password-label"><label htmlFor="password">Mot de passe</label><button type="button" className="text-button" onClick={() => { setHelp(true); setNotice(""); }}>Mot de passe oublié ?</button></div>
              <div className="password-field"><input id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" placeholder="Votre mot de passe" required /><button type="button" className="eye-button" aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              <button type="submit" className="sign-in-button login-submit" disabled={checking || signingIn}>{signingIn ? "Connexion en cours…" : "Se connecter"} <ArrowRight size={18} /></button>
              {notice && <p className="form-notice" role="status">{notice}</p>}
            </form>
            <div className="access-note"><ShieldCheck size={16} /><span>Accès réservé à l’équipe IDS.</span></div>
            <div className="help-note">Besoin d’un accès ? <button className="text-button" type="button" onClick={() => setHelp(true)}>Contactez votre administrateur <ArrowRight size={13} /></button></div>
          </div>
        </section>
      </div>

      <footer className="site-footer"><span>© {new Date().getFullYear()} Industrial Development Solutions</span><div><span className="footer-security"><ShieldCheck size={13} /> Espace de travail IDS</span>{ready && <button type="button" className="replay-button" onClick={() => setIntro(true)}><RotateCcw size={13} /> Revoir l’introduction</button>}</div></footer>

      {intro && <div className="intro-screen" data-testid="logo-intro">
        <div className="intro-topline"><span>INDUSTRIAL DEVELOPMENT SOLUTIONS</span><span>IDS HUB</span></div>
        <div className="intro-center"><IdsLogo animated /><div className="intro-company">INDUSTRIAL DEVELOPMENT<br />SOLUTIONS</div><div className="intro-rule" /><p>Le travail d’équipe commence ici.</p></div>
        <div className="intro-bottom"><span>VOTRE ESPACE DE TRAVAIL</span>{ready && <button type="button" onClick={() => setIntro(false)}>Passer l’introduction <ArrowRight size={15} /></button>}</div>
      </div>}

      {help && <div className="modal-backdrop" onClick={() => setHelp(false)}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(event) => event.stopPropagation()}><button autoFocus type="button" className="close-button" aria-label="Fermer l’aide" onClick={() => setHelp(false)}><X size={20} /></button><div className="login-emblem"><ShieldCheck size={20} /></div><h2 id="help-title">Votre accès à IDS Hub</h2><p>Contactez votre administrateur IDS pour obtenir un compte ou de l’aide avec votre mot de passe.</p><button type="button" className="sign-in-button" onClick={() => setHelp(false)}>Retour à la connexion <ArrowRight size={17} /></button></section></div>}
    </main>
  );
}