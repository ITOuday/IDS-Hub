/* ============================================================
   IDS Hub — Application
   ------------------------------------------------------------
   - Écran de connexion : choix du profil employé
   - Onboarding : un seul parcours réutilisable (6 étapes),
     avec un contenu personnalisé pour chaque employé
   - Espace de travail : tableau de bord, tâches, messages,
     documents, annuaire, profil
   Les données sont conservées localement (localStorage).
   ============================================================ */

"use strict";

/* ---------- Icônes (SVG, trait fin) ---------- */
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8.5 12.3 2.6 2.6 4.6-5.2"/>',
  message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  sparkles: '<path d="M12 3l1.9 5.8 5.8 1.2-5.8 1.9L12 17.7l-1.9-5.8L4.3 10l5.8-1.2L12 3z"/><path d="M19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9L19 15z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  chevR: '<path d="m9 18 6-6-6-6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  replay: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
};

function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ---------- Stockage local ---------- */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem("idshub." + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem("idshub." + key, JSON.stringify(value));
  },
  clearAll() {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("idshub."))
      .forEach((k) => localStorage.removeItem(k));
  },
};

/* ---------- État ---------- */
const state = {
  userId: store.get("currentUser", null),
  view: "dashboard",
  onboardingStep: 0,
  onboardingChecks: new Set(),
};

function currentUser() {
  return EMPLOYEES.find((e) => e.id === state.userId) || null;
}

function initials(name) {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function avatar(user, sizeClass = "avatar-md") {
  return `<span class="avatar ${sizeClass}" style="background:${user.color}" aria-hidden="true">${initials(user.name)}</span>`;
}

function esc(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function nowLabel() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `Aujourd'hui, ${hh}:${mm}`;
}

/* ---------- Données de l'espace de travail ---------- */
function getTasks(userId) {
  let tasks = store.get("tasks." + userId, null);
  if (tasks === null) {
    const user = EMPLOYEES.find((e) => e.id === userId);
    tasks = user.daily.slice(0, 3).map((text, i) => ({ id: "t" + i, text, done: false }));
    store.set("tasks." + userId, tasks);
  }
  return tasks;
}

function getMessages() {
  let msgs = store.get("messages", null);
  if (msgs === null) {
    msgs = SEED_MESSAGES.slice();
    store.set("messages", msgs);
  }
  return msgs;
}

function getDocuments() {
  let docs = store.get("documents", null);
  if (docs === null) {
    docs = SEED_DOCUMENTS.slice();
    store.set("documents", docs);
  }
  return docs;
}

function onboardingState(userId) {
  return store.get("onboarding." + userId, { done: false, step: 0 });
}

/* ============================================================
   ONBOARDING — parcours unique, contenu personnalisé
   ============================================================ */
function buildOnboardingSteps(user) {
  const features = [
    { icon: "grid", title: "Tableau de bord", text: "Votre espace personnel : l'essentiel de votre journée en un coup d'œil." },
    { icon: "tasks", title: "Mes tâches", text: "Vos tâches et dossiers suivis au même endroit, sans rien oublier." },
    { icon: "message", title: "Messages", text: "Échangez avec toute l'équipe, simplement et sans e-mails perdus." },
    { icon: "file", title: "Documents", text: "Les documents partagés, centralisés et retrouvables en un clic." },
  ];

  return [
    {
      icon: "sparkles",
      kicker: "Bienvenue",
      title: `Bienvenue dans IDS Hub, ${user.name}.`,
      body: `
        <p class="ob-text"><strong>IDS Hub est l'espace de travail partagé de toute l'équipe IDS.</strong> Il réunit vos tâches, vos messages et vos documents au même endroit, pour travailler ensemble plus simplement — sans e-mails perdus ni informations dispersées.</p>
        <p class="ob-text">Chacun y retrouve son espace personnel, et tout le monde y avance dans la même direction. Voici ce que vous y trouverez :</p>
        <div class="ob-features">
          ${features.map((f) => `
            <div class="ob-feature">
              <span class="f-ico">${icon(f.icon, 17)}</span>
              <div><h4>${f.title}</h4><p>${f.text}</p></div>
            </div>`).join("")}
        </div>`,
    },
    {
      icon: "briefcase",
      kicker: "Votre rôle",
      title: "Votre place dans l'équipe",
      body: `
        <p class="ob-text">${user.mission}</p>
        <p class="ob-text">Au quotidien, cela se traduit par :</p>
        <ul class="ob-list">
          ${user.daily.map((d) => `<li><span class="li-ico">${icon("check", 14)}</span><span>${d}</span></li>`).join("")}
        </ul>`,
    },
    {
      icon: "zap",
      kicker: "Au quotidien",
      title: "Ce que IDS Hub change pour vous",
      body: `
        <p class="ob-text">IDS Hub est là pour vous simplifier la vie, pas pour vous surveiller. Concrètement, pour votre travail :</p>
        <div class="ob-benefits">
          ${user.benefits.map((b) => `
            <div class="ob-benefit">
              <span class="b-ico">${icon("zap", 17)}</span>
              <div><h4>${b.title}</h4><p>${b.text}</p></div>
            </div>`).join("")}
        </div>`,
    },
    {
      icon: "heart",
      kicker: "Ensemble",
      title: "Votre contribution à IDS",
      body: `
        <p class="ob-text">${user.contribution}</p>
        <p class="ob-text">Ici, votre travail est <strong>valorisé, pas évalué</strong>. IDS Hub sert à mieux communiquer, à travailler en équipe et à alléger le travail administratif inutile — pour que chacun puisse se concentrer sur ce qui compte vraiment.</p>`,
    },
    {
      icon: "sun",
      kicker: "Votre journée",
      title: "Une journée type avec IDS Hub",
      body: `
        <p class="ob-text">Voici comment IDS Hub s'intègre naturellement dans votre journée :</p>
        <div class="ob-timeline">
          ${user.day.map((d) => `
            <div class="ob-tl-item">
              <span class="ob-tl-dot"></span>
              <div><h4>${d.moment}</h4><p>${d.text}</p></div>
            </div>`).join("")}
        </div>`,
    },
    {
      icon: "flag",
      kicker: "Premiers pas",
      title: "Votre espace personnel vous attend",
      body: `
        <p class="ob-text">Tout est prêt. Pour bien démarrer, voici trois premiers pas simples :</p>
        <div class="ob-checklist">
          ${user.firstSteps.map((s, i) => `
            <div class="ob-check ${state.onboardingChecks.has(i) ? "done" : ""}" data-action="ob-check" data-index="${i}" role="checkbox" aria-checked="${state.onboardingChecks.has(i)}" tabindex="0">
              <span class="box">${state.onboardingChecks.has(i) ? icon("check", 14) : ""}</span>
              <span class="txt">${s}</span>
            </div>`).join("")}
        </div>
        <p class="ob-text">Ouvrez votre espace de travail et commencez votre journée avec IDS Hub. Toute l'équipe est déjà là.</p>`,
    },
  ];
}

function renderOnboarding() {
  const user = currentUser();
  const steps = buildOnboardingSteps(user);
  const step = steps[state.onboardingStep];
  const total = steps.length;
  const isLast = state.onboardingStep === total - 1;

  document.getElementById("app").innerHTML = `
    <div class="onboarding-wrap">
      <div class="onboarding-card">
        <div class="ob-top">
          <div class="ob-progress"><div class="ob-progress-fill" style="width:${((state.onboardingStep + 1) / total) * 100}%"></div></div>
          <span class="ob-step-label">Étape ${state.onboardingStep + 1} sur ${total}</span>
          <button class="ob-skip" data-action="ob-skip">Passer la visite</button>
        </div>

        <div class="ob-body">
          <div class="ob-icon">${icon(step.icon, 28)}</div>
          <div class="ob-kicker">${step.kicker}</div>
          <h2 class="ob-title">${step.title}</h2>
          ${step.body}
        </div>

        <div class="ob-footer">
          <div class="ob-dots">
            ${steps.map((_, i) => `<button class="ob-dot ${i === state.onboardingStep ? "active" : i < state.onboardingStep ? "done" : ""}" data-action="ob-dot" data-step="${i}" aria-label="Étape ${i + 1}"></button>`).join("")}
          </div>
          <div class="ob-actions">
            ${state.onboardingStep > 0 ? `<button class="btn btn-ghost" data-action="ob-back">${icon("chevL", 16)} Retour</button>` : ""}
            ${isLast
              ? `<button class="btn btn-primary" data-action="ob-finish">${icon("home", 16)} Ouvrir mon espace de travail</button>`
              : `<button class="btn btn-primary" data-action="ob-next">Continuer ${icon("chevR", 16)}</button>`}
          </div>
        </div>
      </div>
    </div>`;
}

function finishOnboarding() {
  store.set("onboarding." + state.userId, { done: true, step: 0 });
  state.onboardingChecks.clear();
  state.view = "dashboard";
  renderApp();
}

/* ============================================================
   ÉCRAN DE CONNEXION
   ============================================================ */
function renderLogin() {
  document.getElementById("app").innerHTML = `
    <div class="login-wrap">
      <div class="login-card">
        <div class="brand">
          <span class="brand-mark">IDS</span>
          <div>
            <div class="brand-name">IDS Hub</div>
            <div class="brand-sub">Espace de travail collaboratif</div>
          </div>
        </div>
        <h1 class="login-title">Bonjour, bienvenue chez IDS</h1>
        <p class="login-text">IDS Hub réunit toute l'équipe au même endroit : tâches, messages et documents partagés. Pour commencer, choisissez votre profil — votre espace personnel vous attend.</p>
        <div class="profile-grid">
          ${EMPLOYEES.map((u) => `
            <button class="profile-card" data-action="select-user" data-id="${u.id}">
              ${avatar(u, "avatar-sm")}
              <span>
                <span class="p-name">${u.name}</span>
                <span class="p-role">${u.role}</span>
              </span>
            </button>`).join("")}
        </div>
        <div class="login-foot">
          <span class="hint">Première connexion ? Une courte visite guidée vous sera proposée.</span>
          <button class="link-btn" data-action="reset-demo">Réinitialiser la démo</button>
        </div>
      </div>
    </div>`;
}

/* ============================================================
   ESPACE DE TRAVAIL
   ============================================================ */
const NAV = [
  { id: "dashboard", label: "Tableau de bord", icon: "grid" },
  { id: "tasks", label: "Mes tâches", icon: "tasks" },
  { id: "messages", label: "Messages", icon: "message" },
  { id: "documents", label: "Documents", icon: "file" },
  { id: "directory", label: "Annuaire", icon: "users" },
  { id: "profile", label: "Mon profil", icon: "user" },
];

function renderApp() {
  const user = currentUser();
  if (!user) return renderLogin();
  const tasks = getTasks(user.id);
  const openCount = tasks.filter((t) => !t.done).length;

  const views = {
    dashboard: viewDashboard,
    tasks: viewTasks,
    messages: viewMessages,
    documents: viewDocuments,
    directory: viewDirectory,
    profile: viewProfile,
  };

  document.getElementById("app").innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand">
          <span class="brand-mark">IDS</span>
          <div>
            <div class="brand-name">IDS Hub</div>
            <div class="brand-sub">Espace de travail</div>
          </div>
        </div>
        <nav class="nav">
          ${NAV.map((n) => `
            <button class="nav-item ${state.view === n.id ? "active" : ""}" data-action="nav" data-view="${n.id}">
              ${icon(n.icon, 18)} ${n.label}
              ${n.id === "tasks" && openCount > 0 ? `<span class="count">${openCount}</span>` : ""}
            </button>`).join("")}
        </nav>
        <div class="sidebar-user">
          ${avatar(user, "avatar-sm")}
          <div>
            <div class="u-name">${user.name}</div>
            <div class="u-role">${user.role}</div>
          </div>
        </div>
      </aside>
      <main class="main">${views[state.view](user)}</main>
    </div>`;
}

/* ---------- Vues ---------- */
function viewDashboard(user) {
  const tasks = getTasks(user.id);
  const open = tasks.filter((t) => !t.done);
  const messages = getMessages();
  const docs = getDocuments();
  const recentMsgs = messages.slice(-2).reverse();

  return `
    <div class="page-head">
      <h1 class="page-title">Bonjour, ${user.name}</h1>
      <p class="page-sub">Voici votre espace personnel IDS Hub. Tout ce qu'il vous faut pour votre journée, au même endroit.</p>
    </div>

    <div class="grid-3" style="margin-bottom:16px">
      <div class="card stat-card">
        <span class="s-ico">${icon("tasks", 19)}</span>
        <span class="s-num">${open.length}</span>
        <span class="s-label">tâche${open.length > 1 ? "s" : ""} en cours</span>
        <button class="s-link" data-action="nav" data-view="tasks">Voir mes tâches</button>
      </div>
      <div class="card stat-card">
        <span class="s-ico">${icon("message", 19)}</span>
        <span class="s-num">${messages.length}</span>
        <span class="s-label">message${messages.length > 1 ? "s" : ""} de l'équipe</span>
        <button class="s-link" data-action="nav" data-view="messages">Voir les messages</button>
      </div>
      <div class="card stat-card">
        <span class="s-ico">${icon("file", 19)}</span>
        <span class="s-num">${docs.length}</span>
        <span class="s-label">document${docs.length > 1 ? "s" : ""} partagé${docs.length > 1 ? "s" : ""}</span>
        <button class="s-link" data-action="nav" data-view="documents">Voir les documents</button>
      </div>
    </div>

    <div class="grid-2">
      <div class="card card-pad">
        <h3 style="margin-bottom:12px">Mes tâches du jour</h3>
        ${open.length === 0
          ? `<div class="empty"><span class="e-ico">${icon("check", 30)}</span>Toutes vos tâches sont terminées. Belle journée !</div>`
          : `<div class="task-list">${open.slice(0, 3).map((t) => `
              <div class="task-item">
                <button class="task-check" data-action="task-toggle" data-id="${t.id}" aria-label="Marquer comme terminée">${icon("check", 14)}</button>
                <span class="t-text">${esc(t.text)}</span>
              </div>`).join("")}</div>
             <button class="btn btn-ghost btn-sm" style="margin-top:12px" data-action="nav" data-view="tasks">Toutes mes tâches</button>`}
      </div>

      <div class="card card-pad">
        <h3 style="margin-bottom:12px">Messages récents</h3>
        <div class="msg-list">
          ${recentMsgs.map((m) => {
            const a = EMPLOYEES.find((e) => e.id === m.authorId);
            return `
              <div style="display:flex;gap:11px">
                ${avatar(a, "avatar-sm")}
                <div>
                  <div class="m-head"><span class="m-name">${a.name}</span><span class="m-time">${m.time}</span></div>
                  <p class="m-text">${esc(m.text)}</p>
                </div>
              </div>`;
          }).join("")}
        </div>
        <button class="btn btn-ghost btn-sm" style="margin-top:12px" data-action="nav" data-view="messages">Tous les messages</button>
      </div>
    </div>

    <div class="card card-pad" style="margin-top:16px">
      <h3 style="margin-bottom:6px">Votre rôle chez IDS</h3>
      <p style="color:var(--muted);font-size:14px">${user.mission}</p>
      <button class="btn btn-ghost btn-sm" style="margin-top:12px" data-action="nav" data-view="directory">Voir toute l'équipe</button>
    </div>`;
}

function viewTasks(user) {
  const tasks = getTasks(user.id);
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);

  const item = (t) => `
    <div class="task-item ${t.done ? "done" : ""}">
      <button class="task-check" data-action="task-toggle" data-id="${t.id}" aria-label="Basculer l'état">${icon("check", 14)}</button>
      <span class="t-text">${esc(t.text)}</span>
      <button class="icon-btn danger" data-action="task-delete" data-id="${t.id}" aria-label="Supprimer">${icon("trash", 16)}</button>
    </div>`;

  return `
    <div class="page-head">
      <h1 class="page-title">Mes tâches</h1>
      <p class="page-sub">Vos tâches personnelles, suivies au même endroit. Cochez-les au fur et à mesure de votre journée.</p>
    </div>
    <div class="card card-pad">
      <form class="task-form" data-form="task-add">
        <input type="text" name="text" placeholder="Nouvelle tâche…" maxlength="200" autocomplete="off" required />
        <button class="btn btn-primary" type="submit">${icon("plus", 16)} Ajouter</button>
      </form>
      ${tasks.length === 0
        ? `<div class="empty"><span class="e-ico">${icon("tasks", 30)}</span>Aucune tâche pour le moment. Ajoutez votre première tâche ci-dessus.</div>`
        : `<div class="task-list">
            ${open.map(item).join("")}
            ${done.length ? `<p style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;margin-top:8px">Terminées</p>${done.map(item).join("")}` : ""}
          </div>`}
    </div>`;
}

function viewMessages(user) {
  const messages = getMessages().slice().reverse();
  return `
    <div class="page-head">
      <h1 class="page-title">Messages</h1>
      <p class="page-sub">L'espace d'échange de toute l'équipe IDS : partagez une information, une avancée ou une demande, simplement.</p>
    </div>
    <div class="stack">
      <div class="card card-pad">
        <form class="msg-form" data-form="msg-send">
          <textarea name="text" placeholder="Écrivez un message pour l'équipe…" maxlength="1000" required></textarea>
          <div class="row"><button class="btn btn-primary" type="submit">${icon("send", 15)} Envoyer</button></div>
        </form>
      </div>
      <div class="msg-list">
        ${messages.map((m) => {
          const a = EMPLOYEES.find((e) => e.id === m.authorId);
          return `
            <div class="card msg-item">
              ${avatar(a, "avatar-sm")}
              <div>
                <div class="m-head"><span class="m-name">${a.name}</span><span class="m-time">${m.time}</span></div>
                <p class="m-text">${esc(m.text)}</p>
              </div>
            </div>`;
        }).join("")}
      </div>
    </div>`;
}

function viewDocuments(user) {
  const docs = getDocuments();
  const categories = ["Général", "Commercial", "Logistique", "Finance", "Technique", "Marketing"];
  return `
    <div class="page-head">
      <h1 class="page-title">Documents</h1>
      <p class="page-sub">Les documents partagés de toute l'équipe, centralisés et retrouvables en un clic.</p>
    </div>
    <div class="stack">
      <div class="card card-pad">
        <form class="doc-form" data-form="doc-add">
          <input type="text" name="name" placeholder="Nom du document…" maxlength="120" required />
          <select name="category">
            ${categories.map((c) => `<option value="${c}">${c}</option>`).join("")}
          </select>
          <button class="btn btn-primary" type="submit">${icon("plus", 16)} Ajouter</button>
        </form>
      </div>
      <div class="card">
        ${docs.length === 0
          ? `<div class="empty"><span class="e-ico">${icon("folder", 30)}</span>Aucun document pour le moment.</div>`
          : docs.map((d) => `
            <div class="doc-item">
              <span class="doc-ico">${icon("file", 18)}</span>
              <div style="flex:1">
                <div class="d-name">${esc(d.name)}</div>
                <div class="d-cat">${esc(d.category)}</div>
              </div>
            </div>`).join("")}
      </div>
    </div>`;
}

function viewDirectory(user) {
  return `
    <div class="page-head">
      <h1 class="page-title">Annuaire de l'équipe</h1>
      <p class="page-sub">Les 12 personnes qui font IDS, chacune avec son rôle et sa contribution. Ensemble, nous faisons avancer l'entreprise.</p>
    </div>
    <div class="dir-grid">
      ${EMPLOYEES.map((e) => `
        <div class="card dir-card ${e.id === user.id ? "me" : ""}">
          <div class="d-top">
            ${avatar(e, "avatar-md")}
            <div>
              <div class="d-name">${e.name} ${e.id === user.id ? '<span class="badge-me">Vous</span>' : ""}</div>
              <div class="d-role">${e.role}</div>
            </div>
          </div>
          <p class="d-mission">${e.mission}</p>
        </div>`).join("")}
    </div>`;
}

function viewProfile(user) {
  return `
    <div class="page-head">
      <h1 class="page-title">Mon profil</h1>
      <p class="page-sub">Votre espace personnel et vos préférences.</p>
    </div>
    <div class="card card-pad">
      <div class="profile-hero">
        ${avatar(user, "avatar-lg")}
        <div>
          <div class="p-name">${user.name}</div>
          <div class="p-role">${user.role}</div>
        </div>
      </div>
      <p style="margin-top:16px;color:var(--ink)">${user.mission}</p>
      <div class="profile-actions">
        <button class="btn btn-primary" data-action="replay-onboarding">${icon("replay", 16)} Revoir la visite guidée</button>
        <button class="btn btn-ghost" data-action="switch-user">${icon("users", 16)} Changer d'utilisateur</button>
        <button class="btn btn-danger-ghost" data-action="reset-demo">${icon("trash", 16)} Réinitialiser la démo</button>
      </div>
    </div>`;
}

/* ============================================================
   Navigation / événements
   ============================================================ */
function enterWorkspace() {
  const ob = onboardingState(state.userId);
  if (!ob.done) {
    state.onboardingStep = ob.step || 0;
    renderOnboarding();
  } else {
    state.view = "dashboard";
    renderApp();
  }
}

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  switch (action) {
    case "select-user":
      state.userId = el.dataset.id;
      store.set("currentUser", state.userId);
      state.onboardingChecks.clear();
      enterWorkspace();
      break;

    case "ob-next":
      state.onboardingStep = Math.min(state.onboardingStep + 1, 5);
      store.set("onboarding." + state.userId, { done: false, step: state.onboardingStep });
      renderOnboarding();
      break;

    case "ob-back":
      state.onboardingStep = Math.max(state.onboardingStep - 1, 0);
      store.set("onboarding." + state.userId, { done: false, step: state.onboardingStep });
      renderOnboarding();
      break;

    case "ob-dot":
      state.onboardingStep = Number(el.dataset.step);
      store.set("onboarding." + state.userId, { done: false, step: state.onboardingStep });
      renderOnboarding();
      break;

    case "ob-check": {
      const i = Number(el.dataset.index);
      if (state.onboardingChecks.has(i)) state.onboardingChecks.delete(i);
      else state.onboardingChecks.add(i);
      renderOnboarding();
      break;
    }

    case "ob-skip":
    case "ob-finish":
      finishOnboarding();
      break;

    case "nav":
      state.view = el.dataset.view;
      renderApp();
      break;

    case "task-toggle": {
      const tasks = getTasks(state.userId);
      const t = tasks.find((x) => x.id === el.dataset.id);
      if (t) t.done = !t.done;
      store.set("tasks." + state.userId, tasks);
      renderApp();
      break;
    }

    case "task-delete": {
      const tasks = getTasks(state.userId).filter((x) => x.id !== el.dataset.id);
      store.set("tasks." + state.userId, tasks);
      renderApp();
      break;
    }

    case "replay-onboarding":
      store.set("onboarding." + state.userId, { done: false, step: 0 });
      state.onboardingStep = 0;
      state.onboardingChecks.clear();
      renderOnboarding();
      break;

    case "switch-user":
      state.userId = null;
      store.set("currentUser", null);
      renderLogin();
      break;

    case "reset-demo":
      store.clearAll();
      state.userId = null;
      state.view = "dashboard";
      state.onboardingStep = 0;
      state.onboardingChecks.clear();
      renderLogin();
      break;
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-form]");
  if (!form) return;
  event.preventDefault();
  const kind = form.dataset.form;
  const data = new FormData(form);

  if (kind === "task-add") {
    const text = String(data.get("text") || "").trim();
    if (!text) return;
    const tasks = getTasks(state.userId);
    tasks.push({ id: "t" + Date.now(), text, done: false });
    store.set("tasks." + state.userId, tasks);
    renderApp();
  }

  if (kind === "msg-send") {
    const text = String(data.get("text") || "").trim();
    if (!text) return;
    const messages = getMessages();
    messages.push({ authorId: state.userId, text, time: nowLabel() });
    store.set("messages", messages);
    renderApp();
  }

  if (kind === "doc-add") {
    const name = String(data.get("name") || "").trim();
    const category = String(data.get("category") || "Général");
    if (!name) return;
    const docs = getDocuments();
    docs.push({ name, category });
    store.set("documents", docs);
    renderApp();
  }
});

/* ---------- Démarrage ---------- */
if (state.userId && currentUser()) {
  enterWorkspace();
} else {
  renderLogin();
}
