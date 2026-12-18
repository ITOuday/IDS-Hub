export const journeys = {
  management: {
    label: "Direction générale",
    title: "Avoir une vue d’ensemble",
    description: "Votre espace vous aide à repérer les priorités, les dossiers qui avancent et les décisions attendues à l’échelle d’IDS.",
  },
  operations: {
    label: "Supervision administrative et opérationnelle",
    title: "Coordonner les opérations",
    description: "Suivez vos validations, le recouvrement et les dossiers opérationnels. Repérez les sujets qui demandent l’intervention de votre équipe.",
  },
  finance: {
    label: "Finance et comptabilité",
    title: "Suivre les échéances financières",
    description: "Organisez vos échéances comptables, vos suivis de caisse et vos travaux de reporting dans votre espace de travail.",
  },
  administration: {
    label: "Administration",
    title: "Suivre les dossiers administratifs",
    description: "Gardez le fil des documents clients, de la facturation et des démarches fournisseurs, de transport ou de douane.",
  },
  sales_coordination: {
    label: "Coordination commerciale",
    title: "Donner le rythme à l’équipe commerciale",
    description: "Organisez votre suivi clients, vos projets et vos activités dans Mon espace. Attribuez des tâches depuis Équipe commerciale et traitez les demandes de bons de livraison, de factures et de livraisons dans l’espace dédié.",
  },
  front_office: {
    label: "Front Office",
    title: "Gardez le fil des demandes clients",
    description: "Dans Devis, recevez les demandes commerciales, demandez les informations manquantes et transmettez les documents. Suivez les relances et commandes dans le même dossier. Vos tâches, projets et activités restent dans Mon espace."
  },
  sales: {
    label: "Commercial",
    title: "Préparer vos prochaines actions clients",
    description: "Planifiez vos visites, vos relances et vos objectifs dans Mon espace. Consignez rapidement vos activités après un rendez-vous. Envoyez vos demandes de devis à Nour et vos demandes de bons de livraison, de factures ou de livraisons à Eya.",
  },
  logistics: {
    label: "Logistique",
    title: "Vos livraisons à portée de main",
    description: "Ouvrez Livraisons pour retrouver vos arrêts, appeler un contact et signaler l’avancement. Gardez vos tâches de véhicules, d’import/export et d’achats dans Mon espace, et indiquez vos créneaux dans Calendrier."
  },
  technical: {
    label: "Projets techniques",
    title: "Faire avancer les projets techniques",
    description: "Suivez vos visites, les préparations et chiffrages, puis les étapes de fabrication, de montage et de livraison.",
  },
  digital: {
    label: "IT, Digitalisation & Communication",
    title: "Connectez les idées aux solutions.",
    description: "Centralisez vos projets digitaux, vos interventions informatiques et vos initiatives marketing. Dans l’espace partagé, préparez les campagnes, suivez les projets communs et validez les contenus proposés par votre équipe.",
  },
  marketing: {
    label: "Marketing & Communication",
    title: "Donnez vie aux idées.",
    description: "Organisez vos créations, vos campagnes et vos activités de communication. Dans l’espace partagé, consultez les briefs, proposez vos idées, soumettez vos contenus et retrouvez les retours de votre équipe.",
  },
} as const;

export type Journey = keyof typeof journeys;

export function isJourney(value: unknown): value is Journey {
  return typeof value === "string" && Object.hasOwn(journeys, value);
}

export type EmployeeSession = {
  name: string;
  email: string;
  journey: Journey;
  welcomeNote: string;
  onboardingComplete: boolean;
  isAdmin: boolean;
};
