// Registry of admin-editable text content shown across the client app.
// Each field is stored as a key in the generic `platformSettings` key/value
// table (reusing the existing /api/settings + /api/admin/settings endpoints),
// so adding a new field here is all that's needed to make it editable from
// Admin > Contenu — no backend changes required.
//
// `key` is the settings key used everywhere (client pages read it with a
// fallback to `defaultValue`, matching the text that used to be hardcoded).

export interface ContentField {
  key: string;
  label: string;
  defaultValue: string;
  multiline?: boolean;
}

export interface ContentGroup {
  id: string;
  title: string;
  fields: ContentField[];
}

export const CONTENT_GROUPS: ContentGroup[] = [
  {
    id: "home",
    title: "Accueil — Popup d’annonce",
    fields: [
      { key: "content_home_popupTitle", label: "Titre de l'annonce", defaultValue: "Axiom Group" },
      { key: "content_home_popupLine1", label: "Introduction", defaultValue: "Bienvenue sur la plateforme.", multiline: true },
      { key: "content_home_popupLine2", label: "Information sur les dépôts", defaultValue: "Dépôts en USDT crypto uniquement. Utilisez le réseau indiqué sur la page de dépôt.", multiline: true },
      { key: "content_home_popupLine3", label: "Minimum de dépôt", defaultValue: "Dépôt minimum : {{minDeposit}} USDT.", multiline: true },
      { key: "content_home_popupLine4", label: "Informations sur les retraits", defaultValue: "Retrait minimum : {{minWithdrawal}} USDT. Frais de {{withdrawalFees}} %; retraits uniquement en USDT BEP20.", multiline: true },
      { key: "content_home_popupLine5", label: "Horaires", defaultValue: "Les retraits sont disponibles de {{withdrawalStartHour}}h à {{withdrawalEndHour}}h.", multiline: true },
      { key: "content_home_popupLine6", label: "Gains des produits", defaultValue: "Pour les nouveaux achats, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h à compter de l’achat. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.", multiline: true },
      { key: "content_home_popupLine7", label: "Parrainage", defaultValue: "Invitez vos amis et gagnez des commissions de parrainage.", multiline: true },
      { key: "content_home_popupLine8", label: "Règles de la plateforme", defaultValue: "Consultez les règles de la plateforme avant toute opération.", multiline: true },
      { key: "content_home_activityLabel", label: "Libellé activité récente", defaultValue: "Votre activité récente" },
      { key: "content_home_balanceLabel", label: "Libellé solde", defaultValue: "Solde du compte" },
      { key: "content_home_earningsLabel", label: "Libellé revenus", defaultValue: "Total des revenus" },
      { key: "content_home_experienceTitle", label: "Titre expérience", defaultValue: "Expérience" },
      { key: "content_home_sustainabilityTitle", label: "Titre durabilité", defaultValue: "Durabilité" },
      { key: "content_home_specialProductsTitle", label: "Titre produits vedettes", defaultValue: "Produits vedettes" },
      { key: "content_home_viewAllLabel", label: "Libellé voir tout", defaultValue: "Voir tout" },
      { key: "content_home_noProductsLabel", label: "Message sans produit", defaultValue: "Aucun produit vedette disponible" },
      { key: "content_home_partnersTitle", label: "Titre partenaires", defaultValue: "Nos partenaires" },
    ],
  },
  {
    id: "rules",
    title: "平台规则弹窗",
    fields: [
      { key: "content_rules_title", label: "弹窗标题", defaultValue: "平台规则" },
      { key: "content_rules_section1Title", label: "第1部分标题", defaultValue: "1. 充值" },
      { key: "content_rules_section1Body", label: "Contenu de la partie 1", defaultValue: "- Minimum : {{minDeposit}} USDT\n- Dépôts crypto uniquement, sur le réseau pris en charge affiché à l’écran\n- Le dépôt est crédité après confirmation du paiement", multiline: true },
      { key: "content_rules_section2Title", label: "Titre de la partie 2", defaultValue: "2. Retraits" },
      { key: "content_rules_section2Body", label: "Contenu de la partie 2", defaultValue: "- Minimum : {{minWithdrawal}} USDT\n- Frais de retrait : {{withdrawalFees}} % retenus sur le montant demandé\n- Retraits disponibles uniquement sur une adresse USDT BEP20\n- Horaires : {{withdrawalStartHour}}:00 - {{withdrawalEndHour}}:00\n- Maximum {{maxWithdrawalsPerDay}} retrait(s) par jour\n- Un produit actif et un portefeuille enregistré sont requis", multiline: true },
      { key: "content_rules_section3Title", label: "Titre de la partie 3", defaultValue: "3. Produits de la plateforme" },
      { key: "content_rules_section3Body", label: "Contenu de la partie 3", defaultValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Les gains des nouveaux achats sont collectables sur la page Revenus après chaque période complète de 24 h\n- Les montants non collectés s'accumulent; les achats antérieurs gardent leurs conditions", multiline: true },
      { key: "content_rules_section4Title", label: "Titre de la partie 4", defaultValue: "4. Parrainage" },
      { key: "content_rules_section4Body", label: "Contenu de la partie 4", defaultValue: "- Les taux de tous les niveaux de parrainage sont affichés ci-dessous et suivent les paramètres de la plateforme.\n- Les commissions sont créditées selon les conditions du programme\n- Toute tentative de manipulation peut entraîner la suspension du compte", multiline: true },
      { key: "content_rules_section5Title", label: "Titre de la partie 5", defaultValue: "5. Sécurité" },
      { key: "content_rules_section5Body", label: "Contenu de la partie 5", defaultValue: "Protégez votre compte et ne partagez jamais vos identifiants ou codes de validation.", multiline: true },
    ],
  },
  {
    id: "team",
    title: "团队 / 推荐",
    fields: [
      { key: "content_team_headerTitle", label: "Titre de la page", defaultValue: "Mon équipe" },
      { key: "content_team_myTeamButton", label: "Bouton membres", defaultValue: "Membres >" },
      { key: "content_team_taskCenterButton", label: "Bouton centre des tâches", defaultValue: "Centre des tâches >" },
      { key: "content_team_inviteTitle", label: "Titre invitation", defaultValue: "Inviter des amis" },
      { key: "content_team_progressTitle", label: "Titre progression", defaultValue: "Ma progression" },
      { key: "content_team_howItWorksTitle", label: "Titre fonctionnement", defaultValue: "Comment ça marche" },
      { key: "content_team_tip", label: "Conseil de bas de page", defaultValue: "Les quatre niveaux de votre équipe déterminent les commissions prévues par le programme de parrainage.", multiline: true },
    ],
  },
  {
    id: "tasks",
    title: "任务中心（/tasks）",
    fields: [
      { key: "content_tasks_headerTitle", label: "标题", defaultValue: "推荐计划" },
      { key: "content_tasks_headerSubtitle", label: "副标题", defaultValue: "邀请好友并获得奖励" },
      { key: "content_tasks_tiersTitle", label: "推荐等级标题", defaultValue: "推荐等级" },
      { key: "content_tasks_claimAllButton", label: "全部领取按钮", defaultValue: "全部领取" },
    ],
  },
  {
    id: "salarybonus",
    title: "Salaire de chef (page /salary-bonus)",
    fields: [
      { key: "content_salarybonus_headerTitle", label: "Titre de la page", defaultValue: "Salaire de chef" },
    ],
  },
  {
    id: "giftcode",
    title: "Code Bonus",
    fields: [
      { key: "content_giftcode_headerTitle", label: "Titre de la page", defaultValue: "Code Bonus" },
      { key: "content_giftcode_infoLine1", label: "Texte d'information 1", defaultValue: "Entrez votre code bonus pour recevoir votre récompense instantanément", multiline: true },
      { key: "content_giftcode_infoLine2", label: "Texte d'information 2", defaultValue: "Les codes sont publiés sur le canal officiel de la plateforme.", multiline: true },
      { key: "content_giftcode_howToTitle", label: "Titre « Comment obtenir des codes ? »", defaultValue: "Comment obtenir des codes ?", multiline: true },
      { key: "content_giftcode_step1", label: "Étape 1", defaultValue: "Rejoignez notre canal Telegram officiel", multiline: true },
      { key: "content_giftcode_step2", label: "Étape 2", defaultValue: "Suivez les annonces publiées sur le canal officiel.", multiline: true },
      { key: "content_giftcode_step3", label: "Étape 3", defaultValue: "Copiez le code et collez-le ici avant expiration", multiline: true },
    ],
  },
  {
    id: "orders",
    title: "Mes commandes",
    fields: [
      { key: "content_orders_headerTitle", label: "Titre de la page", defaultValue: "Mes commandes" },
      { key: "content_orders_infoLine1", label: "Texte d'information 1", defaultValue: "Pour les nouveaux achats, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.", multiline: true },
      { key: "content_orders_infoLine2", label: "Texte d'information 2", defaultValue: "Vous pouvez acheter plusieurs machines pour augmenter vos revenus.", multiline: true },
    ],
  },
  {
    id: "products",
    title: "Nos Produits",
    fields: [
      { key: "content_products_headerTitle", label: "Titre de la page", defaultValue: "Nos Produits" },
    ],
  },
  {
    id: "deposit",
    title: "Page Dépôt / Recharge",
    fields: [
      { key: "content_deposit_infoText", label: "Texte d'information principal", defaultValue: "Les dépôts sont acceptés en USDT, sur le réseau affiché pendant leur création. Le crédit intervient après confirmation du paiement.", multiline: true },
      { key: "content_deposit_warning1", label: "Avertissement 1 (coordonnées de paiement)", defaultValue: "Avant de payer, vérifiez le montant, le pays, l’opérateur et les coordonnées affichés. Pour USDT, utilisez uniquement le réseau BEP20.", multiline: true },
      { key: "content_deposit_warning2", label: "Avertissement 2 (problèmes de dépôt)", defaultValue: "Ne payez qu’avec les coordonnées affichées pour votre dépôt. Si le crédit est retardé, signalez l’opération depuis cette page ou contactez le support.", multiline: true },
      { key: "content_deposit_instruction1", label: "Instruction 1", defaultValue: "1. Le minimum de dépôt affiché sur cette page est actualisé depuis les paramètres de la plateforme.", multiline: true },
      { key: "content_deposit_instruction2", label: "Instruction 2", defaultValue: "2. Suivez les consignes affichées pour le dépôt crypto USDT. Le solde est crédité après confirmation du paiement.", multiline: true },
    ],
  },
  {
    id: "withdrawal",
    title: "Page Retrait",
    fields: [
      { key: "content_withdrawal_ctaButton", label: "Texte du bouton de retrait", defaultValue: "Retirez votre argent maintenant" },
      { key: "content_withdrawal_instructionsTitle", label: "Titre section instructions", defaultValue: "Instructions de retrait" },
      { key: "content_withdrawal_instruction1", label: "Instruction 1", defaultValue: "1. Le montant minimum de retrait est défini dans les paramètres de la plateforme.", multiline: true },
      { key: "content_withdrawal_instruction2", label: "Instruction 2", defaultValue: "2. La limite quotidienne est de {{maxWithdrawalsPerDay}} retrait(s), selon les paramètres actuels.", multiline: true },
      { key: "content_withdrawal_instruction3", label: "Instruction 3", defaultValue: "3. Des frais de {{withdrawalFees}} % sont retenus sur le montant demandé avant l'envoi du retrait.", multiline: true },
      { key: "content_withdrawal_instruction4", label: "Instruction 4", defaultValue: "4. Les retraits sont disponibles de {{withdrawalStartHour}}:00 à {{withdrawalEndHour}}:00. Le délai de traitement dépend de la vérification de la demande.", multiline: true },
      { key: "content_withdrawal_instruction5", label: "Instruction 5", defaultValue: "5. Sélectionnez une adresse USDT BEP20 valide et vérifiez-la avant de confirmer.", multiline: true },
      { key: "content_withdrawal_instruction6", label: "Instruction 6", defaultValue: "6. Consultez les conditions de retrait affichées par la plateforme avant votre demande.", multiline: true },
      { key: "content_withdrawal_warningNoHours", label: "Avertissement hors horaires", defaultValue: "⏰ Retraits fermés actuellement. Réessayez pendant les horaires indiqués.", multiline: true },
      { key: "content_withdrawal_warningNoProduct", label: "Avertissement sans produit actif", defaultValue: "⚠️ Vous devez avoir un produit actif pour effectuer un retrait.", multiline: true },
    ],
  },
  {
    id: "service",
    title: "Page Service client",
    fields: [
      { key: "content_service_pageTitle", label: "Titre de la page", defaultValue: "Service client" },
      { key: "content_service_withdrawalHoursText", label: "Texte horaires de retrait", defaultValue: "Heures de retrait : 09:00 - 17:00." },
      { key: "content_service_supportHoursLabel", label: "Libellé horaires service client", defaultValue: "Horaires du service client :" },
    ],
  },
  {
    id: "rulespage",
    title: "Page Règles de la plateforme",
    fields: [
      { key: "content_rulespage_pageTitle", label: "Titre de la page", defaultValue: "Règles de la plateforme" },
      { key: "content_rulespage_s1Title", label: "Titre section 1", defaultValue: "1. Investissement" },
      { key: "content_rulespage_s1b1", label: "Section 1 — Règle 1", defaultValue: "Chaque utilisateur peut posséder plusieurs produits d'investissement simultanément.", multiline: true },
      { key: "content_rulespage_s1b2", label: "Section 1 — Règle 2", defaultValue: "Pour tout nouvel achat, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h à compter de l’achat. Les montants non collectés s’accumulent. Les achats antérieurs conservent leur calendrier de gains.", multiline: true },
      { key: "content_rulespage_s1b3", label: "Section 1 — Règle 3", defaultValue: "La durée et les revenus sont ceux indiqués sur la fiche de chaque produit.", multiline: true },
      { key: "content_rulespage_productsTitle", label: "FAQ — titre des produits", defaultValue: "Produits" },
      { key: "content_rulespage_productsQuestion", label: "FAQ — Question sur les produits", defaultValue: "Comment choisir et acheter un produit ?" },
      { key: "content_rulespage_productsAnswer", label: "FAQ — Réponse sur les produits", defaultValue: "Tous les produits sont regroupés dans une seule liste. Consultez le prix, la durée et les gains indiqués sur chaque fiche avant de confirmer votre achat.", multiline: true },
      { key: "content_rulespage_earningsQuestion", label: "FAQ — Crédit des gains", defaultValue: "Quand les gains des produits sont-ils crédités ?" },
      { key: "content_rulespage_earningsAnswer", label: "FAQ — Explication du crédit des gains", defaultValue: "Pour tout nouvel achat, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h à compter de l’achat. Les montants non collectés s’accumulent. Les achats antérieurs conservent leur calendrier de gains.", multiline: true },
      { key: "content_rulespage_balancesQuestion", label: "FAQ — Soldes de dépôt et de gains", defaultValue: "Comment les soldes sont-ils utilisés ?" },
      { key: "content_rulespage_balancesAnswer", label: "FAQ — Explication des soldes", defaultValue: "Les achats utilisent d’abord le solde de dépôt, puis le solde des gains si nécessaire. Les retraits sont effectués depuis le solde des gains.", multiline: true },
      { key: "content_rulespage_s2Title", label: "Titre section 2", defaultValue: "2. Dépôts et Retraits" },
      { key: "content_rulespage_depositQuestion", label: "FAQ — Dépôts", defaultValue: "Comment déposer des USDT ?" },
      { key: "content_rulespage_depositAnswer", label: "FAQ — Explication des dépôts", defaultValue: "Effectuez votre dépôt en USDT en utilisant exactement le réseau indiqué sur la page de dépôt pour l’adresse ou le QR code sélectionné. N’envoyez pas un autre actif ou depuis un réseau différent.", multiline: true },
      { key: "content_rulespage_withdrawalQuestion", label: "FAQ — Retraits", defaultValue: "Quelles sont les conditions de retrait ?" },
      { key: "content_rulespage_withdrawalAnswer", label: "FAQ — Explication des retraits", defaultValue: "Les retraits sont effectués en USDT BEP20 depuis le solde des gains. Les montants minimum, frais, horaires et limites par jour affichés ci-dessous suivent les réglages actuels.", multiline: true },
      { key: "content_rulespage_s3Title", label: "Titre section 3", defaultValue: "3. Système de Parrainage" },
      { key: "content_rulespage_referralQuestion", label: "FAQ — Parrainage", defaultValue: "Comment sont calculées les commissions de parrainage ?" },
      { key: "content_rulespage_referralAnswer", label: "FAQ — Explication des commissions", defaultValue: "Les taux ci-dessous s’appliquent uniquement aux deux premiers niveaux de parrainage et aux achats payants admissibles de vos filleuls. Consultez les conditions du programme; toute fraude ou création de comptes multiples peut entraîner une suspension.", multiline: true },
      { key: "content_rulespage_s3b4", label: "Section 3 — Règle anti-fraude", defaultValue: "Les activités frauduleuses ou la création de comptes multiples pour manipuler le système entraîneront la suspension du compte.", multiline: true },
      { key: "content_rulespage_s5Title", label: "Titre section 4", defaultValue: "4. Sécurité" },
      { key: "content_rulespage_s5b1", label: "Section 4 — Règle 1", defaultValue: "Vous êtes responsable de la sécurité de votre mot de passe.", multiline: true },
      { key: "content_rulespage_s5b2", label: "Section 4 — Règle 2", defaultValue: "Ne partagez jamais vos identifiants de connexion avec des tiers.", multiline: true },
      { key: "content_rulespage_s5b3", label: "Section 4 — Règle 3", defaultValue: "Le service client officiel ne vous demandera jamais votre mot de passe.", multiline: true },
    ],
  },
];

export const ALL_CONTENT_FIELDS: ContentField[] = CONTENT_GROUPS.flatMap(g => g.fields);
