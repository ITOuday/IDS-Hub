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
    description: "Suivez les priorités commerciales, les demandes clients et la coordination des livraisons avec votre équipe.",
  },
  front_office: {
    label: "Front Office",
    title: "Suivre les demandes clients",
    description: "Gardez une vue sur les relances de devis, les suites à donner aux commandes et les informations à transmettre à l’équipe.",
  },
  sales: {
    label: "Commercial",
    title: "Préparer vos prochaines actions clients",
    description: "Organisez vos visites, vos relances de devis et vos actions de prospection. Une visite réalisée pourra être consignée comme activité.",
  },
  logistics: {
    label: "Logistique",
    title: "Coordonner les livraisons",
    description: "Gardez une vue sur les livraisons, le parc automobile et les demandes opérationnelles liées aux mouvements et aux achats.",
  },
  technical: {
    label: "Projets techniques",
    title: "Faire avancer les projets techniques",
    description: "Suivez vos visites, les préparations et chiffrages, puis les étapes de fabrication, de montage et de livraison.",
  },
  digital: {
    label: "IT, digitalisation et communication",
    title: "Prioriser les projets numériques",
    description: "Suivez vos demandes de support, projets web et automatisations. Retrouvez aussi les priorités de communication suivies avec votre équipe.",
  },
  marketing: {
    label: "Marketing et communication",
    title: "Organiser les actions de communication",
    description: "Regroupez vos priorités de contenu, d’emailing et d’événements pour suivre les supports à préparer et les échéances.",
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
