import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, RotateCcw, ShieldCheck, X } from "lucide-react";
import { IdsLogo } from "@/components/ids-logo";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "IDS Workspace | Industrial Development Solutions" },
    { name: "description", content: "Your people, projects, and possibilities. Welcome to the Industrial Development Solutions internal workspace." },
    { property: "og:title", content: "IDS Workspace" },
    { property: "og:description", content: "The internal workspace for Industrial Development Solutions." },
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

  return (
    <main className="workspace">
      <header className="site-header">
        <a href="/" className="header-brand" aria-label="IDS Workspace home"><IdsLogo /><span className="brand-divider" /><span className="brand-name">Industrial Development<br />Solutions</span></a>
        <span className="workspace-label"><span className="status-dot" /> INTERNAL WORKSPACE</span>
      </header>

      <div className="login-layout">
        <section className="brand-panel" aria-label="Industrial Development Solutions">
          <div className="panel-grid" />
          <div className="brand-content">
            <div className="eyebrow"><span /> ENGINEERING WHAT'S NEXT</div>
            <h1>Built for progress.<br /><span>Connected by<br className="desktop-break" /> purpose.</span></h1>
            <p>One workspace. Shared ambition.<br />Everything you need to move us forward.</p>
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
          <span className="panel-caption">PRECISION IN EVERY CONNECTION.</span>
        </section>

        <section className="login-panel" aria-label="Sign in to your workspace">
          <div className="login-content">
            <div className="login-emblem"><LockKeyhole size={19} strokeWidth={1.6} /></div>
            <div className="eyebrow login-eyebrow">YOUR IDS WORKSPACE</div>
            <h2>Welcome back.</h2>
            <p className="login-description">Sign in to where great work comes together.</p>
            <form onSubmit={(event) => { event.preventDefault(); setNotice("This is a preview of your login screen. Company account sign-in is not connected yet."); }}>
              <label htmlFor="email">Work email</label>
              <input id="email" name="email" type="email" autoComplete="username" placeholder="you@company.com" required />
              <div className="password-label"><label htmlFor="password">Password</label><button type="button" className="text-button" onClick={() => { setHelp(true); setNotice(""); }}>Forgot password?</button></div>
              <div className="password-field"><input id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" required /><button type="button" className="eye-button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              <label className="remember-label"><input type="checkbox" /> <span>Keep me signed in</span></label>
              <button type="submit" className="sign-in-button">Sign in to workspace <ArrowRight size={18} /></button>
              {notice && <p className="form-notice" role="status">{notice}</p>}
            </form>
            <div className="access-note"><ShieldCheck size={16} /><span>For authorized IDS team members only.</span></div>
            <div className="help-note">Need access? <button className="text-button" type="button" onClick={() => setHelp(true)}>Contact your administrator <ArrowRight size={13} /></button></div>
          </div>
        </section>
      </div>

      <footer className="site-footer"><span>© {new Date().getFullYear()} Industrial Development Solutions</span><div><span className="footer-security"><ShieldCheck size={13} /> Company workspace</span>{ready && <button type="button" className="replay-button" onClick={() => setIntro(true)}><RotateCcw size={13} /> Replay intro</button>}</div></footer>

      {intro && <div className="intro-screen" data-testid="logo-intro">
        <div className="intro-topline"><span>INDUSTRIAL DEVELOPMENT SOLUTIONS</span><span>EST. IN AMBITION</span></div>
        <div className="intro-center"><IdsLogo animated /><div className="intro-company">INDUSTRIAL DEVELOPMENT<br />SOLUTIONS</div><div className="intro-rule" /><p>Progress starts here.</p></div>
        <div className="intro-bottom"><span>YOUR WORKSPACE, REIMAGINED.</span>{ready && <button type="button" onClick={() => setIntro(false)}>Skip intro <ArrowRight size={15} /></button>}</div>
      </div>}

      {help && <div className="modal-backdrop" onClick={() => setHelp(false)}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(event) => event.stopPropagation()}><button autoFocus type="button" className="close-button" aria-label="Close help" onClick={() => setHelp(false)}><X size={20} /></button><div className="login-emblem"><ShieldCheck size={20} /></div><h2 id="help-title">Your workspace access</h2><p>Contact your company's IT administrator for an account or password assistance. Account sign-in and password recovery are not connected in this preview.</p><button type="button" className="sign-in-button" onClick={() => setHelp(false)}>Back to sign in <ArrowRight size={17} /></button></section></div>}
    </main>
  );
}