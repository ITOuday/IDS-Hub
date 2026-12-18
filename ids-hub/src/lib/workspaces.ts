import type { Planning } from "./planning";
export const workspaceCategories = {
  front_office: [
    ["quotations","Devis","Préparation, envoi et suivi des offres"],
    ["orders","Commandes","Confirmation, préparation et expédition"],
    ["followups","Relances","Échéances et actions de suivi"],
    ["customer_requests","Demandes clients","Informations et demandes à traiter"],
    ["coordination","Coordination commerciale","Priorités et actions en commun"],
  ],
  logistics: [
    ["deliveries", "Livraisons", "Préparation, trajets et suivi"],
    ["vehicles", "Véhicules", "Disponibilité, entretien et interventions"],
    ["import_export", "Import / Export", "Dossiers et expéditions"],
    ["purchases", "Achats de bureau", "Fournitures et suivi des achats"],
    ["operations", "Demandes opérationnelles", "Actions à traiter et points bloquants"],
  ],
  sales: [
    ["sales", "Vente", "Opportunités et actions commerciales"],
    ["prospecting", "Prospection", "Nouveaux contacts et relances"],
    ["visits", "Visites clients", "Rendez-vous et comptes rendus"],
    ["quotations", "Devis", "Préparation et suivi des offres"],
    ["clients", "Suivi clients", "Relances et prochaines actions"],
    ["collections", "Recouvrement", "Échéances et suivi des règlements"],
    ["samples", "Échantillons", "Demandes et remises de produits"],
    ["deliveries", "Livraisons urgentes", "Coordination des dépannages"],
  ],
  sales_coordination: [
    ["coordination", "Coordination commerciale", "Priorités et suivi opérationnel"],
    ["clients", "Suivi clients", "Relances, engagements et dossiers"],
    ["documents", "Documents commerciaux", "Bons de livraison et factures"],
    ["deliveries", "Livraisons", "Organisation des expéditions et livraisons"],
    ["prospecting", "Prospection", "Opportunités et prochaines actions"],
    ["import_export", "Import / Export", "Coordination des dossiers et expéditions"],
  ],
  digital: [
    ["digital", "Projets digitaux", "Sites web, applications et automatisations"],
    ["it", "Support informatique", "Interventions et suivi du support"],
    ["marketing", "Marketing & Communication", "Campagnes, contenus et stratégie"],
    ["tracking", "Suivi des projets", "Avancement, échéances et priorités"],
  ],
  marketing: [
    ["content", "Création de contenu", "Visuels, vidéos et publications"],
    ["social", "Réseaux sociaux", "LinkedIn, YouTube et publications"],
    ["events", "Événements", "Préparation et communication"],
    ["campaign", "Campagnes marketing", "Emailing, affichage et packaging"],
  ],
} as const;

export const sharedKinds = {
  project: "Projet",
  campaign: "Campagne",
  idea: "Idée",
  content: "Contenu",
} as const;

export const sharedStates = {
  open: "En cours",
  done: "Terminé",
  draft: "Brouillon",
  submitted: "À valider",
  changes_requested: "À retravailler",
  approved: "Validé",
  published: "Publié",
} as const;

export type SharedKind = keyof typeof sharedKinds;
export type SharedState = keyof typeof sharedStates;
export type PersonalEntry = Planning & {
  id: string;
  kind: "task" | "activity" | "project" | "objective" | "appointment";
  title: string;
  details: string;
  category: string;
  due_on: string | null;
  status: "open" | "done";
  created_at: string;
  calendar_team_id?: string | null;
  event_on: string | null;
  event_time: string | null;
  objective_target: number | null;
  objective_progress: number | null;
};
export type SharedEntry = Planning & {
  id: string;
  creator_id: string;
  kind: SharedKind;
  status: SharedState;
  title: string;
  details: string;
  due_on: string | null;
  project_id: string | null;
};
export type SharedEvent = {
  id: string;
  item_id: string;
  status: SharedState;
  note: string;
  created_at: string;
};
export type WorkspaceData = {
  userId: string;
  sharedTeamId: string | null;
  lead: boolean;
  personal: PersonalEntry[];
  shared: SharedEntry[];
  events: SharedEvent[];
};
