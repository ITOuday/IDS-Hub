/* ============================================================
   IDS Hub — Données des employés et contenus d'onboarding
   ------------------------------------------------------------
   Un seul parcours d'onboarding réutilisable, avec un contenu
   personnalisé pour chaque employé selon son rôle.
   ============================================================ */

const EMPLOYEES = [
  {
    id: "ali",
    name: "Ali",
    role: "Direction générale",
    color: "#0E2A47",
    mission:
      "Vous suivez l'ensemble des activités d'IDS : les projets en cours, les équipes, les priorités et les résultats.",
    daily: [
      "Suivre l'avancement des projets et des activités de l'entreprise",
      "Repérer les priorités et les points qui méritent votre attention",
      "Avoir une vision claire de l'activité de chaque équipe",
      "Prendre des décisions avec une information à jour",
    ],
    benefits: [
      {
        title: "Une vue d'ensemble",
        text: "Votre tableau de bord rassemble l'essentiel : tâches en cours, messages récents et documents partagés, sans avoir à tout demander.",
      },
      {
        title: "Rester informé sans réunion",
        text: "Les messages de l'équipe vous tiennent au courant de l'avancement, des demandes et des points d'attention, au fil de la journée.",
      },
      {
        title: "Retrouver l'essentiel en un clic",
        text: "Les documents partagés sont centralisés : devis, rapports, dossiers importants sont accessibles immédiatement.",
      },
    ],
    contribution:
      "Votre vision d'ensemble donne le cap à toute l'entreprise. Quand vous voyez loin et clair, chaque équipe avance sereinement dans la même direction.",
    day: [
      { moment: "Le matin", text: "Un coup d'œil au tableau de bord pour voir où en est l'entreprise." },
      { moment: "En journée", text: "Vous consultez les messages et les documents partagés par les équipes." },
      { moment: "L'après-midi", text: "Vous repérez les priorités et les points qui méritent votre attention." },
      { moment: "En fin de journée", text: "Vous avez une image claire de la journée écoulée et de ce qui se prépare." },
    ],
    firstSteps: [
      "Consulter votre tableau de bord",
      "Parcourir les messages récents de l'équipe",
      "Retrouver un document important dans Documents",
    ],
  },
  {
    id: "rabeb",
    name: "Rabeb",
    role: "Coordination administrative & opérationnelle",
    color: "#0F766E",
    mission:
      "Vous coordonnez les activités administratives et opérationnelles, les questions financières, l'organisation interne et le suivi des équipes.",
    daily: [
      "Coordonner les activités administratives et opérationnelles",
      "Suivre les questions financières et l'organisation interne",
      "Suivre l'avancement des équipes au quotidien",
      "Fluidifier la communication entre les différents services",
    ],
    benefits: [
      {
        title: "Suivre sans relancer",
        text: "Vos tâches partagées montrent où en est chaque dossier : plus besoin de courir après les informations.",
      },
      {
        title: "Coordonner en temps réel",
        text: "Les messages permettent d'échanger avec chaque équipe instantanément, sans e-mails qui se perdent.",
      },
      {
        title: "Centraliser les dossiers",
        text: "Les documents administratifs et financiers sont rangés au même endroit, pour vous et pour tous.",
      },
    ],
    contribution:
      "Vous êtes le point de liaison qui fait tourner l'organisation. Votre coordination donne à chacun les moyens d'avancer sans friction.",
    day: [
      { moment: "Le matin", text: "Vous faites le point sur les tâches et les dossiers en cours." },
      { moment: "En journée", text: "Vous coordonnez avec les équipes grâce aux messages." },
      { moment: "L'après-midi", text: "Vous centralisez et organisez les documents partagés." },
      { moment: "En fin de journée", text: "Tout est suivi, rien n'est oublié, chaque dossier a son état." },
    ],
    firstSteps: [
      "Créer vos premières tâches de coordination",
      "Envoyer un message à l'équipe pour faire le point",
      "Ranger un document dans Documents",
    ],
  },
  {
    id: "eya",
    name: "Eya",
    role: "Coordination commerciale & logistique",
    color: "#B45309",
    mission:
      "Vous coordonnez les activités commerciales, les relations clients, les livraisons et le travail quotidien des équipes commerciale et logistique.",
    daily: [
      "Coordonner les activités commerciales au quotidien",
      "Suivre les relations et les demandes des clients",
      "Organiser et suivre les livraisons",
      "Accompagner le travail des équipes commerciale et logistique",
    ],
    benefits: [
      {
        title: "Synchroniser les deux équipes",
        text: "Commercial et logistique partagent les mêmes tâches et messages : tout le monde sait où en est chaque demande.",
      },
      {
        title: "Suivre les livraisons en un coup d'œil",
        text: "Vos tâches montrent ce qui est en attente, en cours ou terminé, sans avoir à appeler tout le monde.",
      },
      {
        title: "Retrouver les dossiers clients",
        text: "Devis, commandes et demandes sont centralisés dans Documents, prêts à être partagés.",
      },
    ],
    contribution:
      "Vous reliez le client à l'entreprise. Votre coordination transforme une simple demande en livraison réussie, et un client satisfait.",
    day: [
      { moment: "Le matin", text: "Vous vérifiez les demandes clients et les livraisons du jour." },
      { moment: "En journée", text: "Vous synchronisez les équipes commerciale et logistique via les messages." },
      { moment: "L'après-midi", text: "Vous suivez l'avancement des dossiers clients dans vos tâches." },
      { moment: "En fin de journée", text: "Chaque demande a un suivi clair, chaque livraison est tracée." },
    ],
    firstSteps: [
      "Consulter vos tâches du jour",
      "Partager un point d'avancement avec l'équipe",
      "Retrouver un dossier client dans Documents",
    ],
  },
  {
    id: "chahrazed",
    name: "Chahrazed",
    role: "Finance & comptabilité",
    color: "#6D28D9",
    mission:
      "Vous gérez les activités financières et comptables : opérations bancaires, déclarations CNSS, dépenses et reporting financier.",
    daily: [
      "Gérer les activités financières et comptables",
      "Suivre les opérations bancaires",
      "Gérer les déclarations CNSS et les échéances",
      "Suivre les dépenses et préparer les reporting financiers",
    ],
    benefits: [
      {
        title: "Des pièces toujours à portée de main",
        text: "Vos documents financiers sont centralisés dans Documents : pièces, reporting et dossiers sont rangés et retrouvables en un clic.",
      },
      {
        title: "Ne plus manquer une échéance",
        text: "Vos tâches vous rappellent les déclarations et les dates importantes, pour travailler sereinement.",
      },
      {
        title: "Échanger sans paperasse",
        text: "Les messages permettent de demander une pièce ou de confirmer un point avec les équipes, sans e-mails éparpillés.",
      },
    ],
    contribution:
      "Votre rigueur donne à IDS des fondations solides. Des finances claires et bien tenues, c'est la confiance pour toute l'entreprise.",
    day: [
      { moment: "Le matin", text: "Vous consultez vos tâches et les échéances du jour." },
      { moment: "En journée", text: "Vous centralisez les pièces dans Documents au fur et à mesure." },
      { moment: "L'après-midi", text: "Vous préparez vos reporting à partir d'informations bien organisées." },
      { moment: "En fin de journée", text: "Vos dossiers sont à jour et retrouvables en un clic." },
    ],
    firstSteps: [
      "Créer une tâche pour votre prochaine échéance",
      "Ranger un document financier dans Documents",
      "Envoyer un message si vous avez besoin d'une pièce",
    ],
  },
  {
    id: "emna",
    name: "Emna",
    role: "Administration, facturation & procédures",
    color: "#BE185D",
    mission:
      "Vous gérez les documents administratifs, la facturation, les paiements fournisseurs, le transport, la douane et les procédures administratives.",
    daily: [
      "Gérer les documents administratifs",
      "Préparer les factures et suivre les paiements fournisseurs",
      "Gérer le transport et les dossiers de douane",
      "Suivre les procédures administratives en cours",
    ],
    benefits: [
      {
        title: "Chaque dossier a son état",
        text: "Vos tâches montrent ce qui est en cours, en attente ou terminé : factures, paiements et procédures sont suivis au même endroit.",
      },
      {
        title: "Des documents centralisés",
        text: "Factures, dossiers administratifs et pièces de transport sont rangés dans Documents, accessibles à tout moment.",
      },
      {
        title: "Demander et confirmer simplement",
        text: "Les messages permettent de demander une pièce ou de confirmer une procédure sans multiplier les e-mails.",
      },
    ],
    contribution:
      "Vous débloquez tout ce qui peut bloquer les autres. Votre organisation fait gagner du temps à toute l'entreprise, chaque jour.",
    day: [
      { moment: "Le matin", text: "Vous ouvrez votre liste de dossiers et de procédures à traiter." },
      { moment: "En journée", text: "Vous mettez à jour les documents au fur et à mesure de l'avancement." },
      { moment: "L'après-midi", text: "Vous suivez les paiements fournisseurs et les dossiers en cours." },
      { moment: "En fin de journée", text: "Chaque dossier est classé, à jour et facile à retrouver." },
    ],
    firstSteps: [
      "Créer vos premières tâches de suivi",
      "Ranger une facture ou un document dans Documents",
      "Envoyer un message pour confirmer une procédure",
    ],
  },
  {
    id: "nour",
    name: "Nour",
    role: "Commercial — devis, commandes & demandes clients",
    color: "#0369A1",
    mission:
      "Vous gérez les quotations, les commandes, les demandes clients et la coordination commerciale au quotidien.",
    daily: [
      "Préparer les devis et les quotations",
      "Suivre les commandes des clients",
      "Traiter les demandes et les questions des clients",
      "Coordonner les échanges commerciaux avec les équipes",
    ],
    benefits: [
      {
        title: "Ne perdre aucune demande",
        text: "Vos tâches suivent chaque devis et chaque commande : vous savez toujours ce qui attend une réponse.",
      },
      {
        title: "Retrouver vos devis en un clic",
        text: "Les devis et les demandes sont centralisés dans Documents, prêts à être consultés ou partagés.",
      },
      {
        title: "Coordonner sans attendre",
        text: "Les messages permettent d'échanger avec les équipes immédiatement, pour avancer sur un dossier client.",
      },
    ],
    contribution:
      "Vous êtes la première réponse du client. Votre réactivité et votre organisation font la différence dès le premier contact.",
    day: [
      { moment: "Le matin", text: "Vous consultez les demandes clients en attente." },
      { moment: "En journée", text: "Vous préparez et suivez vos devis dans vos tâches." },
      { moment: "L'après-midi", text: "Vous coordonnez les commandes avec les équipes via les messages." },
      { moment: "En fin de journée", text: "Chaque demande client a reçu une réponse claire." },
    ],
    firstSteps: [
      "Créer une tâche pour chaque demande en attente",
      "Retrouver un devis dans Documents",
      "Envoyer un message à l'équipe pour coordonner une commande",
    ],
  },
  {
    id: "ahmed",
    name: "Ahmed",
    role: "Commercial terrain — prospection & suivi client",
    color: "#15803D",
    mission:
      "Vous développez les ventes : prospection, visites clients, devis, suivi des clients et encaissement des paiements.",
    daily: [
      "Prospecter et développer le portefeuille clients",
      "Effectuer les visites clients sur le terrain",
      "Préparer les devis et assurer le suivi des demandes",
      "Assurer le suivi client et l'encaissement des paiements",
    ],
    benefits: [
      {
        title: "Ne rien oublier entre deux visites",
        text: "Vos tâches vous rappellent vos visites, vos devis à envoyer et vos paiements à suivre, où que vous soyez.",
      },
      {
        title: "Partager vos retours terrain",
        text: "Un message suffit pour partager une information importante avec l'équipe, dès votre retour de visite.",
      },
      {
        title: "Vos devis toujours à portée de main",
        text: "Les devis et les suivis clients sont centralisés dans Documents, prêts à être consultés avant une visite.",
      },
    ],
    contribution:
      "Vous êtes les yeux et la voix d'IDS chez le client. Chaque visite réussie et chaque paiement encaissé ouvre une porte pour toute l'entreprise.",
    day: [
      { moment: "Le matin", text: "Vous préparez vos visites et vos dossiers du jour." },
      { moment: "Sur le terrain", text: "Vous partagez vos retours importants avec l'équipe via les messages." },
      { moment: "L'après-midi", text: "Vous mettez à jour vos devis et vos suivis clients." },
      { moment: "En fin de journée", text: "Vos tâches sont à jour, vos dossiers sont prêts pour demain." },
    ],
    firstSteps: [
      "Créer vos tâches de visites et de suivis",
      "Consulter vos devis dans Documents avant une visite",
      "Partager un retour terrain avec l'équipe",
    ],
  },
  {
    id: "khaled",
    name: "Khaled",
    role: "Commercial terrain — prospection & suivi client",
    color: "#A16207",
    mission:
      "Vous développez les ventes : prospection, visites clients, devis, suivi des clients et encaissement des paiements.",
    daily: [
      "Prospecter et développer le portefeuille clients",
      "Effectuer les visites clients sur le terrain",
      "Préparer les devis et assurer le suivi des demandes",
      "Assurer le suivi client et l'encaissement des paiements",
    ],
    benefits: [
      {
        title: "Un suivi clair entre chaque visite",
        text: "Vos tâches gardent en mémoire vos visites à faire, vos devis à envoyer et vos paiements à relancer.",
      },
      {
        title: "Faire remonter vos retours terrain",
        text: "Les messages vous permettent de partager une information client avec l'équipe dès qu'elle compte.",
      },
      {
        title: "Des devis prêts avant chaque visite",
        text: "Vos devis et suivis sont centralisés dans Documents, consultables en un clic avant de partir.",
      },
    ],
    contribution:
      "Vous êtes le premier visage d'IDS chez le client. Votre énergie et votre suivi transforment chaque contact en opportunité pour l'entreprise.",
    day: [
      { moment: "Le matin", text: "Vous consultez vos visites et vos priorités du jour." },
      { moment: "Sur le terrain", text: "Vous notez et partagez vos retours avec l'équipe via les messages." },
      { moment: "L'après-midi", text: "Vous mettez à jour vos devis et vos suivis dans vos tâches." },
      { moment: "En fin de journée", text: "Tout est suivi : visites faites, devis envoyés, paiements relancés." },
    ],
    firstSteps: [
      "Créer vos tâches de visites et de suivis",
      "Consulter vos devis dans Documents avant une visite",
      "Partager un retour terrain avec l'équipe",
    ],
  },
  {
    id: "youssef",
    name: "Youssef",
    role: "Logistique, transport & import/export",
    color: "#0F766E",
    mission:
      "Vous gérez la logistique : livraisons, véhicules, opérations d'import/export et demandes opérationnelles.",
    daily: [
      "Organiser et suivre les livraisons",
      "Gérer les véhicules et leurs affectations",
      "Suivre les opérations d'import et d'export",
      "Traiter les demandes opérationnelles des équipes",
    ],
    benefits: [
      {
        title: "Toutes les livraisons sous les yeux",
        text: "Vos tâches montrent les livraisons et les demandes en cours, pour organiser vos journées sans rien oublier.",
      },
      {
        title: "Coordonner avec les équipes",
        text: "Les messages permettent de prévenir, de confirmer et de demander en temps réel, sans multiplier les appels.",
      },
      {
        title: "Des dossiers d'expédition rangés",
        text: "Les documents d'expédition et de transport sont centralisés dans Documents, prêts à être retrouvés.",
      },
    ],
    contribution:
      "Vous êtes le lien entre l'entreprise et le terrain. Sans votre organisation, rien ne bouge ; avec elle, tout arrive à temps.",
    day: [
      { moment: "Le matin", text: "Vous consultez les livraisons et les demandes du jour." },
      { moment: "En journée", text: "Vous coordonnez avec les équipes via les messages." },
      { moment: "L'après-midi", text: "Vous mettez à jour l'avancement des opérations en cours." },
      { moment: "En fin de journée", text: "Chaque opération a un suivi clair, chaque livraison est tracée." },
    ],
    firstSteps: [
      "Créer vos tâches de livraisons du jour",
      "Envoyer un message pour confirmer une opération",
      "Retrouver un dossier d'expédition dans Documents",
    ],
  },
  {
    id: "ahmed-saidi",
    name: "Ahmed Saidi",
    role: "Technique — projets, fabrication & support",
    color: "#7C2D12",
    mission:
      "Vous gérez les projets techniques : visites clients, devis techniques, fabrication, assemblage et support technique.",
    daily: [
      "Suivre les projets techniques en cours",
      "Effectuer les visites clients techniques",
      "Préparer les devis pour les projets techniques",
      "Suivre la fabrication et l'assemblage, et assurer le support technique",
    ],
    benefits: [
      {
        title: "Suivre chaque étape d'un projet",
        text: "Vos tâches découpent le travail en étapes claires : fabrication, assemblage, support — tout est visible.",
      },
      {
        title: "Des documents techniques centralisés",
        text: "Plans, devis techniques et dossiers de projet sont rangés dans Documents, accessibles à tout moment.",
      },
      {
        title: "Coordonner avec les équipes",
        text: "Les messages permettent de partager une avancée ou de demander une information technique sans attendre.",
      },
    ],
    contribution:
      "Votre expertise donne vie aux projets d'IDS. C'est votre savoir-faire qui transforme une idée en réalisation concrète et fiable.",
    day: [
      { moment: "Le matin", text: "Vous consultez vos projets et vos tâches techniques en cours." },
      { moment: "En journée", text: "Vous partagez vos avancées avec l'équipe via les messages." },
      { moment: "L'après-midi", text: "Vous mettez à jour les documents techniques des projets." },
      { moment: "En fin de journée", text: "Chaque projet avance avec un suivi clair et à jour." },
    ],
    firstSteps: [
      "Créer vos tâches pour chaque projet en cours",
      "Ranger un document technique dans Documents",
      "Partager une avancée avec l'équipe",
    ],
  },
  {
    id: "ouday",
    name: "Ouday",
    role: "IT, digitalisation & marketing digital",
    color: "#1D4ED8",
    mission:
      "Vous gérez l'informatique et la digitalisation : sites web, applications internes, automatisation, projets digitaux et coordination marketing.",
    daily: [
      "Gérer l'informatique et les systèmes de l'entreprise",
      "Accompagner la digitalisation des processus",
      "Développer et suivre les sites web et les applications internes",
      "Automatiser les tâches répétitives et suivre les projets digitaux",
    ],
    benefits: [
      {
        title: "Suivre vos projets digitaux",
        text: "Vos tâches gardent une vue claire sur les sites, les applications et les automatisations en cours.",
      },
      {
        title: "Centraliser la documentation",
        text: "Les documents techniques et les guides sont rangés dans Documents, pour vous et pour toute l'équipe.",
      },
      {
        title: "Coordonner avec les équipes",
        text: "Les messages permettent de recueillir les besoins, de partager les avancées et de coordonner le marketing.",
      },
    ],
    contribution:
      "Vous construisez les outils qui simplifient le travail de tous. IDS Hub lui-même est né de votre vision : le digital au service des équipes.",
    day: [
      { moment: "Le matin", text: "Vous consultez vos projets digitaux et vos tâches en cours." },
      { moment: "En journée", text: "Vous coordonnez avec les équipes et recueillez leurs besoins via les messages." },
      { moment: "L'après-midi", text: "Vous mettez à jour la documentation des outils et des projets." },
      { moment: "En fin de journée", text: "Vos projets avancent, tout est tracé et partagé." },
    ],
    firstSteps: [
      "Créer vos tâches pour vos projets digitaux en cours",
      "Ranger un document technique dans Documents",
      "Partager une avancée ou un besoin avec l'équipe",
    ],
  },
  {
    id: "walid",
    name: "Walid",
    role: "Marketing, communication & réseaux sociaux",
    color: "#C026D3",
    mission:
      "Vous gérez le marketing et la communication : création de contenu, événements, emailing, packaging et réseaux sociaux.",
    daily: [
      "Créer du contenu et gérer la communication",
      "Organiser les événements et les campagnes",
      "Gérer l'emailing et le suivi des actions",
      "Suivre le packaging et animer les réseaux sociaux",
    ],
    benefits: [
      {
        title: "Suivre vos campagnes et événements",
        text: "Vos tâches gardent une vue claire sur les actions en cours : contenus à publier, événements à préparer, campagnes à lancer.",
      },
      {
        title: "Centraliser vos contenus",
        text: "Visuels, textes et documents de campagne sont rangés dans Documents, prêts à être partagés ou réutilisés.",
      },
      {
        title: "Coordonner avec les équipes",
        text: "Les messages permettent de valider, de partager et de synchroniser vos actions avec le reste de l'entreprise.",
      },
    ],
    contribution:
      "Vous donnez à IDS sa voix. Votre créativité fait connaître l'entreprise, attire les clients et renforce son image.",
    day: [
      { moment: "Le matin", text: "Vous consultez vos campagnes et vos tâches en cours." },
      { moment: "En journée", text: "Vous partagez vos contenus et vos avancées avec l'équipe." },
      { moment: "L'après-midi", text: "Vous organisez vos documents et vos visuels dans Documents." },
      { moment: "En fin de journée", text: "Vos actions sont suivies et prêtes à être diffusées." },
    ],
    firstSteps: [
      "Créer vos tâches pour vos campagnes en cours",
      "Ranger un contenu ou un visuel dans Documents",
      "Partager une publication ou une idée avec l'équipe",
    ],
  },
];

/* Messages de démonstration partagés par toute l'équipe */
const SEED_MESSAGES = [
  {
    authorId: "ouday",
    text: "Bienvenue à toutes et à tous dans IDS Hub ! Cet espace est le nôtre : tâches, messages et documents sont réunis ici pour travailler ensemble plus simplement.",
    time: "Aujourd'hui, 08:30",
  },
  {
    authorId: "rabeb",
    text: "Pensez à mettre à jour vos tâches en fin de journée : cela aide toute l'équipe à suivre l'avancement sans avoir à demander.",
    time: "Aujourd'hui, 09:15",
  },
  {
    authorId: "emna",
    text: "Un document utile à partager ? Déposez-le dans Documents, il sera visible par tout le monde et facile à retrouver.",
    time: "Aujourd'hui, 10:00",
  },
];

/* Documents de démonstration partagés par toute l'équipe */
const SEED_DOCUMENTS = [
  { name: "Guide de démarrage IDS Hub", category: "Général" },
  { name: "Annuaire de l'équipe", category: "Général" },
  { name: "Modèle de devis", category: "Commercial" },
  { name: "Check-list livraison", category: "Logistique" },
];
