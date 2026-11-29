import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { ENGLISH_TRANSLATIONS } from "./i18n-en.generated";
import { ARABIC_TRANSLATIONS, CHINESE_TRANSLATIONS } from "./i18n-generated-locales";

export type Lang = "fr" | "en" | "ar" | "zh";

export function localeForLang(lang: Lang): string {
  return lang === "fr" ? "fr-FR" : lang === "ar" ? "ar" : lang === "zh" ? "zh-CN" : "en-US";
}

export const LANGUAGES: { code: Lang; label: string; shortLabel: string; nativeName: string; flag: string }[] = [
  { code: "fr", label: "French", shortLabel: "FR", nativeName: "Français", flag: "🇫🇷" },
  { code: "en", label: "English", shortLabel: "EN", nativeName: "English", flag: "🇬🇧" },
  { code: "ar", label: "Arabic", shortLabel: "ع", nativeName: "العربية", flag: "🇸🇦" },
  { code: "zh", label: "Chinese", shortLabel: "中", nativeName: "中文", flag: "🇨🇳" },
];

export type Translations = {
  yourNumber: string;
  yourPassword: string;
  rememberMe: string;
  loginBtn: string;
  loginLoading: string;
  noAccount: string;
  createAccount: string;
  registerBtn: string;
  registerLoading: string;
  repeatPassword: string;
  referralCode: string;
  terms: string;
  errInvalidPhone: string;
  errInvalidEmail: string;
  errFullNameRequired: string;
  errPasswordRequired: string;
  errMinPassword: string;
  errConfirmPassword: string;
  errPasswordMismatch: string;
  errTransactionPasswordRequired: string;
  errInvitationCodeRequired: string;
  errTelegramRequired: string;
  errTelegramFormat: string;
  errTermsRequired: string;
  errLoginFailed: string;
  errRegisterFailed: string;
  successRegister: string;
  welcomeMsg: string;
  languageLabel: string;
  selectCountry: string;
  authPhoneLabel: string;
  authEmailLabel: string;
  authFullNameLabel: string;
  authPasswordLabel: string;
  authPinLabel: string;
  withdrawalPinIncorrect: string;
  withdrawalPinResetTitle: string;
  withdrawalPinResetDescription: string;
  withdrawalPinResetAccountPassword: string;
  withdrawalPinResetNew: string;
  withdrawalPinResetConfirm: string;
  withdrawalPinResetButton: string;
  withdrawalPinResetSuccess: string;
  changeWithdrawalPin: string;
  changeWithdrawalPinDescription: string;
  currentWithdrawalPin: string;
  newWithdrawalPin: string;
  confirmWithdrawalPin: string;
  withdrawalPinChangeSuccess: string;
  withdrawalPinUnchanged: string;
  withdrawalPinChangeRequiresReset: string;
  withdrawalPinResetOpenWithdrawal: string;
  authCaptchaLabel: string;
  authCaptchaRequired: string;
  authNoAccountPrompt: string;
  authHasAccountPrompt: string;
  authHome: string;
  authRememberMe: string;
  phonePlaceholder: string;
  passwordPlaceholder: string;
  confirmPasswordPlaceholder: string;
  transactionPasswordPlaceholder: string;
  invitationCodePlaceholder: string;
  telegramPlaceholder: string;
  rememberPassword: string;
  loginImmediately: string;
  registerNow: string;
  noAccountRegister: string;
  alreadyHaveAccountLogin: string;
  home: string;
  products: string;
  earnings: string;
  team: string;
  me: string;
  deposit: string;
  withdraw: string;
  customerService: string;
  shareInformation: string;
  informationCenter: string;
  previous: string;
  next: string;
  retry: string;
  notification: string;
  loading: string;
  noProducts: string;
  price: string;
  dailyRevenue: string;
  totalRevenue: string;
  duration: string;
  period: string;
  buy: string;
  purchased: string;
  purchaseSuccess: string;
  purchaseSuccessDescription: string;
  errorOccurred: string;
  accountBalance: string;
  revenue: string;
  adminPanel: string;
  adminAccessCode: string;
  adminPinHint: string;
  pinPlaceholder: string;
  confirm: string;
  cancel: string;
  history: string;
  security: string;
  redeem: string;
  about: string;
  wallet: string;
  commonFunctions: string;
  logout: string;
  // account suspended
  accountSuspended: string;
  accountSuspendedDesc: string;
  // change password page/modal
  back: string;
  changePassword: string;
  oldPassword: string;
  newPassword: string;
  confirmNewPassword: string;
  saving: string;
  processing: string;
  requiredFields: string;
  fillAllFields: string;
  passwordTooShort: string;
  minSixCharsRequired: string;
  passwordSuccess: string;
  passwordSuccessDesc: string;
  currentPasswordPlaceholder: string;
  newPasswordPlaceholder: string;
  confirmNewPasswordPlaceholder: string;
  // history / empty states
  noWithdrawals: string;
  noTransactions: string;
  withdrawalHistory: string;
  // status labels
  statusApproved: string;
  statusPending: string;
  statusRejected: string;
  // withdrawal page
  invalidAmount: string;
  minAmountPrefix: string;
  addressRequired: string;
  selectUsdtWallet: string;
  // wallet form
  walletHolderName: string;
  walletHolderNamePlaceholder: string;
  walletAddressInvalid: string;
  walletHolderRequired: string;
  // deposit orders
  noDeposits: string;
  depositOrders: string;
  depositHistory: string;
  depositLabel: string;
  // members page
  membersTitle: string;
  membersLevel: string;
  membersTotalMembers: string;
  membersBonusReceived: string;
  membersNoneAtLevel: string;
  membersInviteFriends: string;
  membersBonus: string;
  // salary-bonus / task center page
  salaryPageTitle: string;
  salaryRewardsLoadError: string;
  salaryRewardsUnconfiguredTitle: string;
  salaryRewardsUnconfiguredDescription: string;
  salaryRewardLabel: string;
  salaryRequiredInvestment: string;
  salaryTotalInvestment: string;
  salaryLevelsDefinition: string;
  salaryIncomplete: string;
  salaryActiveMembers: string;
  salaryActiveMemberDef: string;
  salaryUnlocked: string;
  salaryClaimed: string;
  salaryInactive: string;
  salaryMissing: string;
  salaryTotalRewards: string;
  salaryTotalPeople: string;
  salaryInviteDesc: string;
  salaryCurrent: string;
  salaryTarget: string;
  salaryProgress: string;
  salaryClaim: string;
  salaryInProgress: string;
  salaryClaimedToast: string;
  salaryClaimedDesc: string;
  // tasks page toasts
  tasksRewardClaimed: string;
  tasksRewardClaimedDesc: string;
  tasksTierFallback: string;
  taskPageTitle: string;
  taskRewardTitle: string;
  taskRewardNote: string;
  taskValidInvitation: string;
  taskRewardLabel: string;
  taskReceived: string;
  // my-products page
  myProductsTitle: string;
  myProductsDevice: string;
  myProductsEarnings: string;
  myProductsSettledEvery24h: string;
  myProductsNone: string;
  myProductsNoneDesc: string;
  myProductsDailyRevenue: string;
  myProductsEarned: string;
  myProductsDuration: string;
  myProductsDays: string;
  myProductsProgress: string;
  myProductsRevenueReceived: string;
  myProductsPending: string;
  myProductsCollect: string;
  myProductsNextCollection: string;
  // rewards / gains page
  rewardsTitle: string;
  rewardsSubtitle: string;
  rewardsTaskList: string;
  rewardsRewardLabel: string;
  rewardsClaimed: string;
  rewardsClaim: string;
  rewardsReceived: string;
  rewardsSuccessTitle: string;
  rewardsSuccessDesc: string;
  // account balance labels
  accountBalanceLabel: string;
  revenueLabel: string;
  // deposit page
  depositAmount: string;
  depositMinimum: string;
  depositSelectNetwork: string;
  depositRechargeNow: string;
  depositNetworkTip: string;
  depositAddressTitle: string;
  depositExactAmount: string;
  depositGenerating: string;
  depositCopied: string;
  depositCopy: string;
  depositDone: string;
  depositDoneDesc: string;
  depositSecurity: string;
  depositSec1: string;
  depositSec3: string;
  depositCopiedToast: string;
  depositCopiedDesc: string;
  depositCopyFail: string;
  depositCopyFailDesc: string;
  depositCreateFail: string;
  depositModify: string;
  depositDefaultHelp: string;
  // home popup buttons
  popupOk: string;
  popupJoinGroup: string;
  // team page
  teamTitle: string;
  teamInviteSection: string;
  teamInviteCode: string;
  teamInviteLink: string;
  teamCopy: string;
  teamCodeCopied: string;
  teamLinkCopied: string;
  teamDepositsLabel: string;
  teamWithdrawalsLabel: string;
  teamLevel1: string;
  teamLevel2: string;
  teamLevel3: string;
  teamRechargeAmount: string;
  teamTotalCount: string;
  teamCommissionRate: string;
  teamViewAll: string;
  // tasks page
  taskTierBronze: string;
  taskTierSilver: string;
  taskTierGold: string;
  taskTierPlatinum: string;
  taskTierDiamond: string;
  taskTierElite: string;
  taskEarned: string;
  taskCompleted: string;
  taskClaimable: string;
  taskInviteDesc: string;
  taskDone: string;
  taskClaim: string;
  taskWaiting: string;
  taskNone: string;
  // orders page
  ordersOngoing: string;
  ordersCompleted: string;
  ordersNone: string;
  ordersStatusActive: string;
  ordersStatusDone: string;
  ordersDailyLbl: string;
  ordersCycleLbl: string;
  ordersDaysLbl: string;
  ordersRemainingLbl: string;
  ordersTotalEarnedLbl: string;
  ordersDateLbl: string;
  ordersExpirationLbl: string;
  // invest page
  investConfirmDesc: string;
  investCycleDays: string;
  investInsufficient: string;
  investOnePerDay: string;
  // withdraw modal
  withdrawTitle: string;
  withdrawMinFee: string;
  withdrawNotAvailable: string;
  withdrawNeedDeposit: string;
  withdrawNeedProduct: string;
  withdrawNeedWallet: string;
  withdrawBlocked: string;
  withdrawMustInvite: string;
  withdrawAdminDisabled: string;
  withdrawWalletLabel: string;
  withdrawAvailableBalance: string;
  withdrawAmountLabel: string;
  withdrawMinPlaceholder: string;
  withdrawAmountRow: string;
  withdrawNetAmount: string;
  withdrawSubmitBtn: string;
  withdrawSuccess: string;
  withdrawSuccessDesc: string;
  // wallet modal
  walletTitle: string;
  walletDefault: string;
  walletNone: string;
  walletNameLabel: string;
  walletAddressLabel: string;
  walletNamePlaceholder: string;
  walletOnlyMethod: string;
  walletAddBtn: string;
  walletAdded: string;
  walletDeleted: string;
  walletDefaultUpdated: string;
  walletAddLabel: string;
  // service page
  serviceCustomerServiceFallback: string;
  serviceCustomerService2Fallback: string;
  serviceOfficialChannelFallback: string;
  serviceDiscussionGroupFallback: string;
  // deposit modal
  depositPaymentInfo: string;
  depositSubmitted: string;
  depositSubmittedDesc: string;
  depositCustomAmountPlaceholder: string;
  depositContinueBtn: string;
  depositChannelLabel: string;
  depositSelectChannel: string;
  depositAccountNameLabel: string;
  depositAccountNumberLabel: string;
  depositAccountNumberPlaceholder: string;
  depositPaymentMethodLabel: string;
  depositSelectOption: string;
  depositSubmitPayment: string;
  depositAmountLbl: string;
  depositMinDesc: string;
  // transaction history modal
  transactionHistoryTitle: string;
  transactionNetAmountLabel: string;
  // service modal
  serviceTitle: string;
  serviceOnlineConsult: string;
  serviceHoursLabel: string;
  serviceOnlineNow: string;
  serviceOfflineNow: string;
  serviceAnnouncements: string;
  serviceCommunity: string;
  // home
  // deposit-callback page
  depositSuccessTitle: string;
  depositSuccessDesc: string;
  depositRefLabel: string;
  depositViewHistory: string;
  depositGoHome: string;
  depositFailTitle: string;
  depositFailDesc: string;
  depositRetry: string;
  depositPendingTitle: string;
  depositPendingDesc: string;
  depositContactSupport: string;
  depositVerifyingTitle: string;
  depositVerifyingDesc: string;
  // withdrawal page
  withdrawalEarningsBalance: string;
  withdrawalAddressLabel: string;
  withdrawalSelectBep20: string;
  withdrawalAddWallet: string;
  withdrawalAmountPlaceholder: string;
  withdrawalNetAmountLabel: string;
  withdrawalMinimumNote: string;
  withdrawalSubmitting: string;
  // account
  pinMinLength: string;
  // about modal
  aboutTitle: string;
  aboutDesc1: string;
  aboutDesc2: string;
  aboutSpecialties: string;
  aboutSpec1: string;
  aboutSpec2: string;
  aboutSpec3: string;
  aboutSpec4: string;
  aboutVersion: string;
  // products
  productNeedMore: string;
  // task center
  taskCenterTitle: string;
  // news
  articleNotFound: string;
  // history page
  historyTitle: string;
  historyTabDeposit: string;
  historyTabWithdrawal: string;
  withdrawalLabel: string;
  statusProcessing: string;
  status2FA: string;
  statusFailed: string;
  levelLabel: string;
  registeredOn: string;
  amountLabel: string;
  methodLabel: string;
  // banker page
  bankerTitle: string;
  bankerPendingDepositsLabel: string;
  bankerPendingWithdrawalsLabel: string;
  bankerDepositApproved: string;
  bankerDepositRejected: string;
  bankerWithdrawalApproved: string;
  bankerWithdrawalRejectedRefunded: string;
  bankerAll: string;
  bankerDepositsTab: string;
  bankerWithdrawalsTab: string;
  bankerHistoryTab: string;
  bankerNoHistory: string;
  depositProcessed: string;
  withdrawalProcessed: string;
  comingSoon: string;
  withdrawalCreated: string;
  withdrawalSubmitted: string;
  withdrawalCreatedDesc: string;
  withdrawalSubmittedDesc: string;
  searchPlaceholder: string;
  // wallet page extras
  walletAddCard: string;
  walletAddMethod: string;
  walletWithdrawalMethod: string;
  teamMembersLabel: string;
  statusLabel: string;
  dateLabel: string;
  notFoundTitle: string;
  notFoundDesc: string;
  searchCountryPlaceholder: string;
  incorrectPin: string;
  // team-details page
  teamHistoryTitle: string;
  teamMemberAccount: string;
  teamMemberDate: string;
  // gift-code page
  giftCodeLabel: string;
  giftCodeInputPlaceholder: string;
  giftCodeReceiveBtn: string;
  // admin tab labels
  adminTabDashboard: string;
  adminTabDeposits: string;
  adminTabWithdrawals: string;
  adminTabUsers: string;
  adminTabProducts: string;
  adminTabNumbers: string;
  adminTabCountries: string;
  adminTabGiftCodes: string;
  adminTabSettings: string;
  adminTabTasks: string;
  adminTabContent: string;
  // ─── Team / Admin extended ─────────────────────────────────────────────────
  teamRegisteredOn: string;
  teamActiveProduct: string;
  teamDeposited: string;
  teamTotalInvested: string;
  teamPurchasedProducts: string;
  teamActiveStatus: string;
  teamEndedStatus: string;
  teamNoProductPurchased: string;
  teamLevel: string;
  teamMember: string;
  teamTotalTeamInvested: string;
  teamLevelShort: string;
  teamNoLevel1: string;
  teamNoLevel2: string;
  teamNoLevel3: string;
  teamNoLevel4: string;
  teamUserNotFound: string;
  teamTeamOf: string;
  adminCancel: string;
  adminSave: string;
  adminCreate: string;
  adminConfirmDelete: string;
  adminSearchByPhoneOrName: string;
  adminSearchDeposit: string;
  adminChannelName: string;
  adminRedirectUrl: string;
  adminApiPayment: string;
  adminNoChannel: string;
  adminEditChannel: string;
  adminNewChannel: string;
  adminAutoMode: string;
  adminManualMode: string;
  adminManualModeActivated: string;
  adminAutoModeActivated: string;
  adminManualModeLabel: string;
  adminAutoModeLabel: string;
  adminManualModeDesc: string;
  adminAutoModeDesc: string;
  adminNoWithdrawals: string;
  adminManualPayment: string;
  adminUserActive: string;
  adminUserDeposited: string;
  adminUserTeamTitle: string;
  adminUserRegisteredOn: string;
  adminUserNotProvided: string;
  adminUserTransactionPwd: string;
  adminUserInvitedBy: string;
  adminUserReferralCode: string;
  adminEditBalance: string;
  adminNewBalance: string;
  adminEditEarnings: string;
  adminNewEarnings: string;
  adminResetPasswordLabel: string;
  adminNewPassword: string;
  adminAssignProduct: string;
  adminChooseProduct: string;
  adminUserProductsLabel: string;
  adminNoProduct: string;
  adminPinCode: string;
  adminTaskName: string;
  adminTaskNamePlaceholder: string;
  adminTaskDescriptionLabel: string;
  adminTaskDescriptionPlaceholder: string;
  adminTaskRequiredInvites: string;
  adminTaskReward: string;
  adminTaskSortOrder: string;
  adminTaskNew: string;
  adminTaskEdit: string;
  adminTaskActive: string;
  adminTaskInactive: string;
  adminTaskCreated: string;
  adminTaskUpdated: string;
  adminTaskDeleted: string;
  adminTaskDeleteWarning: string;
  adminTaskDelete: string;
  adminNoTasks: string;
  adminTaskCenterTitle: string;
  adminTaskCenterDesc: string;
  // Admin: channel toasts
  adminChannelCreated: string;
  adminChannelUpdated: string;
  adminChannelDeleted: string;
  // Admin: countries
  adminCountriesTitle: string;
  adminAddCountry: string;
  adminEditCountry: string;
  adminDeleteCountryTitle: string;
  adminCountryIrreversible: string;
  adminCountryActiveLabel: string;
  adminCountryCodeLabel: string;
  adminCountryCurrencyLabel: string;
  adminCountryNameLabel: string;
  adminCountryPhoneLabel: string;
  adminCountryOperatorsLabel: string;
  adminCountryOperatorsHint: string;
  adminCountryPhoneDisplay: string;
  adminCountryUpdated: string;
  adminCountryAdded: string;
  adminCountryDeleted: string;
  adminNoCountries: string;
  // Admin: content editor
  adminContentDesc: string;
  adminContentSaved: string;
  adminContentSave: string;
  // Admin: withdrawals extra
  adminWithdrawalAutoBtn: string;
  adminWithdrawalManualBtn: string;
  adminWithdrawalSearchPlaceholder: string;
  adminWithdrawal2FA: string;
  adminWithdrawal2FALabel: string;
  adminWithdrawal2FAFailed: string;
  adminWithdrawal2FAValidated: string;
  adminWithdrawal2FAProcessing: string;
  adminWithdrawalPayoutId: string;
  adminWithdrawalNowPaymentsId: string;
  adminWithdrawalNowPaymentsValidated: string;
  adminWithdrawalNowPaymentsValidatedDesc: string;
  adminWithdrawalNowPaymentsFailed: string;
  adminWithdrawalServerError: string;
  adminWithdrawalAt: string;
  // Admin: settings
  adminSettingsSaved: string;
  adminSettingsGoOnline: string;
  adminSettingsGoOffline: string;
  adminSettingsMaintenanceMode: string;
  adminSettingsMaintenanceActive: string;
  adminSettingsRunning: string;
  // Admin action labels used in deposits/withdrawals/banker panels
  approve: string;
  reject: string;
  rejectAndBan: string;
  amount: string;
  operator: string;
  payerNumber: string;
  date: string;
  recipientNumber: string;
  reference: string;
  paymentMessageReceived: string;
  screenshot: string;
  grossAmount: string;
  netAmount: string;
  fees: string;
  method: string;
  bep20Address: string;
  dateTime: string;
  enter2FACode: string;
  promoter: string;
  channel: string;
  beneficiary: string;
  country: string;
};

const fr: Translations = {
    yourNumber:         "votre numéro",
    yourPassword:       "votre mot de passe",
    rememberMe:         "se souvenir de moi",
    loginBtn:           "Se connecter",
    loginLoading:       "Connexion...",
    noAccount:          "Je n'ai pas de compte.",
    createAccount:      "Créer un compte",
    registerBtn:        "S'inscrire",
    registerLoading:    "Inscription...",
    repeatPassword:     "répéter le mot de passe",
    referralCode:       "code de parrainage",
    terms:              "En cochant cette case, vous acceptez les Conditions Générales d'Utilisation d’Axiom",
    errInvalidPhone:    "Numéro de téléphone invalide",
    errInvalidEmail:    "Saisissez une adresse e-mail valide",
    errFullNameRequired: "Saisissez votre nom complet",
    errPasswordRequired:"Le mot de passe est requis",
    errMinPassword:     "Au moins 8 caractères",
    errConfirmPassword: "Confirmez le mot de passe",
    errPasswordMismatch:"Les mots de passe ne correspondent pas",
    errTransactionPasswordRequired: "Le mot de passe de transaction est obligatoire",
    errInvitationCodeRequired: "Le code d'invitation est obligatoire",
    errTelegramRequired: "Le compte Telegram est obligatoire",
    errTelegramFormat: "Le compte Telegram doit commencer par @",
    errTermsRequired:   "Veuillez accepter les conditions d'utilisation",
    errLoginFailed:     "Vérifiez vos informations",
    errRegisterFailed:  "Une erreur est survenue",
    successRegister:    "Inscription réussie !",
    welcomeMsg:         "Bienvenue sur Axiom !",
    languageLabel:      "Langue",
    selectCountry:      "Sélectionnez un pays",
    authPhoneLabel:     "Téléphone",
    authEmailLabel:     "Adresse e-mail",
    authFullNameLabel:  "Nom complet",
    authPasswordLabel:  "Mot de passe",
    authPinLabel:       "Code PIN de sécurité",
    withdrawalPinIncorrect: "Code PIN incorrect",
    withdrawalPinResetTitle: "Réinitialiser votre code PIN de retrait",
    withdrawalPinResetDescription: "Confirmez le mot de passe de votre compte pour choisir un nouveau PIN. L’administration ne peut pas voir l’ancien.",
    withdrawalPinResetAccountPassword: "Mot de passe du compte",
    withdrawalPinResetNew: "Nouveau code PIN",
    withdrawalPinResetConfirm: "Confirmer le nouveau code PIN",
    withdrawalPinResetButton: "Enregistrer le nouveau PIN",
    withdrawalPinResetSuccess: "Code PIN mis à jour",
    changeWithdrawalPin: "Modifier le PIN de retrait",
    changeWithdrawalPinDescription: "Saisissez votre PIN actuel, puis choisissez et confirmez un nouveau PIN.",
    currentWithdrawalPin: "PIN actuel",
    newWithdrawalPin: "Nouveau PIN",
    confirmWithdrawalPin: "Confirmer le nouveau PIN",
    withdrawalPinChangeSuccess: "PIN de retrait modifié avec succès",
    withdrawalPinUnchanged: "Choisissez un nouveau PIN différent de l’ancien",
    withdrawalPinChangeRequiresReset: "Votre PIN doit être réinitialisé avant de pouvoir le modifier. Confirmez le mot de passe de votre compte sur la page de retrait.",
    withdrawalPinResetOpenWithdrawal: "Ouvrir la page de retrait",
    authCaptchaLabel:   "Code",
    authCaptchaRequired:"Saisissez le code affiché",
    authNoAccountPrompt:"Pas de compte ?",
    authHasAccountPrompt:"Vous avez un compte ?",
    authHome:           "Maison",
    authRememberMe:     "Souviens-toi de moi",
    phonePlaceholder:   "Veuillez saisir votre numéro de téléphone",
    passwordPlaceholder:"Veuillez saisir votre mot de passe",
    confirmPasswordPlaceholder: "Veuillez confirmer votre mot de passe",
    transactionPasswordPlaceholder: "Veuillez saisir votre mot de passe de transaction",
    invitationCodePlaceholder: "Veuillez saisir le code d'invitation",
    telegramPlaceholder:"Telegram",
    rememberPassword:   "Mémoriser le mot de passe",
    loginImmediately:   "Se connecter",
    registerNow:        "S'inscrire maintenant",
    noAccountRegister:  "Pas de compte ? S'inscrire",
    alreadyHaveAccountLogin: "Déjà un compte ? Se connecter",
    home:               "Accueil",
    products:           "Produits",
    earnings:           "Gains",
    team:               "Équipe",
    me:                 "Moi",
    deposit:            "Recharger",
    withdraw:           "Retirer",
    customerService:    "Service client",
    shareInformation:   "Partager les informations",
    informationCenter:  "Centre d'information",
    previous:           "Précédent",
    next:               "Suivant",
    retry:              "Réessayer",
    notification:       "Notification",
    loading:            "Chargement...",
    noProducts:         "Aucun produit disponible",
    price:              "Prix",
    dailyRevenue:       "Revenu quotidien",
    totalRevenue:       "Revenu total",
    duration:           "Durée",
    period:             "Période",
    buy:                "Acheter",
    purchased:          "Acheté",
    purchaseSuccess:    "Produit acheté !",
    purchaseSuccessDescription: "Vos gains seront disponibles à collecter sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent.",
    errorOccurred:      "Une erreur est survenue",
    accountBalance:     "Solde du compte",
    revenue:            "Revenus",
    adminPanel:         "Panel Admin",
    adminAccessCode:    "Code d'accès administrateur",
    adminPinHint:       "Entrez votre code PIN pour accéder au panel administrateur",
    pinPlaceholder:     "Code PIN",
    confirm:            "Confirmer",
    cancel:             "Annuler",
    history:            "Historique",
    security:           "Sécurité",
    redeem:             "Échanger",
    about:              "À propos",
    wallet:             "Portefeuille",
    commonFunctions:    "Fonctions communes",
    logout:             "Déconnexion",
    accountSuspended:   "Compte suspendu",
    accountSuspendedDesc: "Votre compte a été suspendu. Contactez le support.",
    back:               "Retour",
    changePassword:     "Changer le mot de passe",
    oldPassword:        "Ancien mot de passe",
    newPassword:        "Nouveau mot de passe",
    confirmNewPassword: "Re-mot de passe",
    saving:             "Enregistrement...",
    processing:         "Modification...",
    requiredFields:     "Champs requis",
    fillAllFields:      "Veuillez remplir tous les champs",
    passwordTooShort:   "Mot de passe trop court",
    minSixCharsRequired:"Minimum 8 caractères requis",
    passwordSuccess:    "Succès",
    passwordSuccessDesc:"Mot de passe modifié avec succès",
    currentPasswordPlaceholder: "Mot de passe actuel",
    newPasswordPlaceholder:     "Nouveau mot de passe",
    confirmNewPasswordPlaceholder: "Confirmer le nouveau mot de passe",
    noWithdrawals:      "Aucun retrait pour le moment",
    noTransactions:     "Aucune transaction pour le moment",
    withdrawalHistory:  "Historique des retraits",
    statusApproved:     "SUCCÈS",
    statusPending:      "EN ATTENTE",
    statusRejected:     "REFUSÉ",
    invalidAmount:      "Montant invalide",
    minAmountPrefix:    "Le montant minimum est de",
    addressRequired:    "Adresse requise",
    selectUsdtWallet:   "Veuillez sélectionner une adresse USDT BEP20",
    walletHolderName:   "Nom du titulaire",
    walletHolderNamePlaceholder: "Entrez le nom du titulaire",
    walletAddressInvalid: "Adresse BEP20 invalide (format 0x + 40 caractères)",
    walletHolderRequired: "Nom du titulaire requis",
    noDeposits:         "Aucun dépôt pour le moment",
    depositOrders:      "Ordre du dépôt",
    depositHistory:     "Historique des dépôts",
    depositLabel:       "DÉPÔT",
    depositAmount:      "Montant de la recharge",
    depositMinimum:     "Minimum",
    depositSelectNetwork: "Sélectionnez le réseau de paiement",
    depositRechargeNow: "Rechargez maintenant",
    depositNetworkTip:  "Choisissez ensuite le réseau exact utilisé par votre portefeuille avant d'envoyer les fonds.",
    depositAddressTitle:"Adresse de dépôt",
    depositExactAmount: "Montant exact à envoyer",
    depositGenerating:  "Génération de votre adresse…",
    depositCopied:      "Copié",
    depositCopy:        "Copier",
    depositDone:        "Dépôt effectué",
    depositDoneDesc:    "Votre dépôt sera crédité après confirmation du paiement.",
    depositSecurity:    "Instructions de sécurité",
    depositSec1:        "1. Copiez l'adresse ci-dessus ou scannez le QR code.",
    depositSec3:        "3. Le solde sera crédité après la confirmation de la transaction par le réseau.",
    depositCopiedToast: "Adresse copiée",
    depositCopiedDesc:  "L'adresse de dépôt est dans votre presse-papiers.",
    depositCopyFail:    "Copie impossible",
    depositCopyFailDesc:"Maintenez l'adresse appuyée pour la copier.",
    depositCreateFail:  "Impossible de créer le dépôt",
    depositModify:      "Modifier",
    depositDefaultHelp: "Envoyez uniquement la devise et le réseau sélectionnés vers l'adresse affichée. Un mauvais réseau peut entraîner la perte des fonds.",
    popupOk:            "OK",
    popupJoinGroup:     "Rejoindre le groupe Telegram >",
    teamTitle:          "Équipe",
    teamInviteSection:  "Code et lien d'invitation",
    teamInviteCode:     "Code d'invitation :",
    teamInviteLink:     "Lien d'invitation :",
    teamCopy:           "Copier",
    teamCodeCopied:     "Code d'invitation copié !",
    teamLinkCopied:     "Lien copié !",
    teamDepositsLabel:  "Total recharges équipe",
    teamWithdrawalsLabel:"Total retraits équipe",
    teamLevel1:         "Équipe Niveau 1",
    teamLevel2:         "Équipe Niveau 2",
    teamLevel3:         "Équipe Niveau 3",
    teamRechargeAmount: "Montant rechargé",
    teamTotalCount:     "Total membres",
    teamCommissionRate: "Taux de commission",
    teamViewAll:        "Voir tous les membres",
    taskTierBronze:     "Référence Bronze",
    taskTierSilver:     "Référence Argent",
    taskTierGold:       "Référence Or",
    taskTierPlatinum:   "Référence Platine",
    taskTierDiamond:    "Référence Diamant",
    taskTierElite:      "Référence Élite",
    taskEarned:         "Gagné",
    taskCompleted:      "Terminé",
    taskClaimable:      "À réclamer",
    taskInviteDesc:     "Inviter {0} personnes ayant rechargé",
    taskDone:           "✓ Terminé",
    taskClaim:          "Réclamer",
    taskWaiting:        "En attente",
    taskNone:           "Aucune tâche disponible",
    ordersOngoing:      "Actifs",
    ordersCompleted:    "Terminés",
    ordersNone:         "Aucun produit dans cette catégorie",
    ordersStatusActive: "Actif",
    ordersStatusDone:   "Terminé",
    ordersDailyLbl:     "Revenus quotidiens",
    ordersCycleLbl:     "Cycle",
    ordersDaysLbl:      "jours",
    ordersRemainingLbl: "Jours restants",
    ordersTotalEarnedLbl:"Gains cumulés",
    ordersDateLbl:      "Date",
    ordersExpirationLbl: "Date d’expiration",
    investConfirmDesc:  "Après tout nouvel achat, les gains sont crédités après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions.",
    investCycleDays:    "Cycle valide",
    investInsufficient: "Solde insuffisant, il manque {0}.",
    investOnePerDay:    "Une seule commande par personne par jour.",
    withdrawTitle:      "Retrait",
    withdrawMinFee:     "Montant minimum : {0} USDT",
    withdrawNotAvailable:"Retrait temporairement indisponible",
    withdrawNeedDeposit:"Veuillez d'abord recharger",
    withdrawNeedProduct:"Veuillez d'abord acheter un produit",
    withdrawNeedWallet: "Veuillez enregistrer un portefeuille",
    withdrawBlocked:    "Votre fonction de retrait a été bloquée",
    withdrawMustInvite: "Veuillez inviter un utilisateur à investir",
    withdrawAdminDisabled:"L'administrateur a désactivé les retraits",
    withdrawWalletLabel:"Portefeuille de retrait",
    withdrawAvailableBalance:"Solde disponible",
    withdrawAmountLabel:"Montant du retrait",
    withdrawMinPlaceholder:"Minimum {0}",
    withdrawAmountRow:  "Montant",
    withdrawNetAmount:  "Montant reçu",
    withdrawSubmitBtn:  "Demander retrait",
    withdrawSuccess:    "Demande de retrait soumise !",
    withdrawSuccessDesc:"Votre retrait est en cours de traitement.",
    walletTitle:        "Gestion du portefeuille",
    walletDefault:      "Défaut",
    walletNone:         "Aucun portefeuille enregistré",
    walletNameLabel:    "Nom du compte",
    walletAddressLabel: "Adresse BEP20",
    walletNamePlaceholder:"Entrez votre nom",
    walletOnlyMethod:   "Méthode unique",
    walletAddBtn:       "Ajouter un portefeuille",
    walletAdded:        "Portefeuille ajouté !",
    walletDeleted:      "Portefeuille supprimé !",
    walletDefaultUpdated:"Portefeuille par défaut mis à jour !",
    walletAddLabel:     "Ajouter",
    serviceCustomerServiceFallback: "Service client",
    serviceCustomerService2Fallback:"Service client 2",
    serviceOfficialChannelFallback: "Chaîne officielle",
    serviceDiscussionGroupFallback: "Groupe de discussion",
    membersTitle:        "Mes Membres",
    membersLevel:        "Niveau",
    membersTotalMembers: "Total membres",
    membersBonusReceived:"Bonus reçus",
    membersNoneAtLevel:  "Aucun membre au niveau {0}",
    membersInviteFriends:"Invitez des amis pour agrandir votre équipe",
    membersBonus:        "Bonus",
    salaryPageTitle:        "Salaire de chef",
    salaryRewardsLoadError: "Impossible de charger les paliers de salaire. Vérifiez votre connexion puis réessayez.",
    salaryRewardsUnconfiguredTitle: "Paliers de salaire en cours de configuration",
    salaryRewardsUnconfiguredDescription: "Les montants des paliers de salaire apparaîtront ici après leur configuration dans le panel administrateur.",
    salaryRewardLabel:      "Gain",
    salaryRequiredInvestment: "Seuil d’investissement des niveaux 1 à 3 : {0} USDT",
    salaryTotalInvestment: "Total investi sur les niveaux 1 à 3",
    salaryLevelsDefinition: "Achats USDT payés cumulés sur les trois niveaux",
    salaryIncomplete:       "Incomplète",
    salaryActiveMembers:    "Membres actifs",
    salaryActiveMemberDef:  "Achat USDT payé par un filleul des niveaux 1 à 3",
    salaryUnlocked:         "Prête à collecter",
    salaryClaimed:          "Collectée ✓",
    salaryInactive:         "À configurer",
    salaryMissing:          "Il manque {0} USDT d’investissement",
    salaryTotalRewards: "Total des récompenses",
    salaryTotalPeople:  "Total de personnes",
    salaryInviteDesc:   "Invitez {0} investisseurs de niveau 1 pour obtenir :",
    salaryCurrent:      "Actuel",
    salaryTarget:       "Objectif",
    salaryProgress:     "Progression",
    salaryClaim:        "Collecter",
    salaryInProgress:   "En cours",
    salaryClaimedToast: "Salaire de chef collecté !",
    salaryClaimedDesc:  "Le gain a été crédité à votre solde USDT.",
    tasksRewardClaimed: "Récompense réclamée !",
    tasksRewardClaimedDesc: "Le bonus a été ajouté à votre compte.",
    tasksTierFallback:  "Palier",
     taskPageTitle:       "Tâche",
     taskRewardTitle:     "Récompense de tâche",
     taskRewardNote:      "Remarque : votre ami doit acheter au moins un vélo pour être une invitation valide.",
     taskValidInvitation: "invitation valide",
     taskRewardLabel:     "Récompense",
     taskReceived:        "Reçu",
    myProductsTitle:    "Mes Produits",
    myProductsDevice:   "Mon appareil",
    myProductsEarnings: "Mes revenus",
      myProductsSettledEvery24h: "⏱️ Les gains des nouveaux achats deviennent collectables sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.",
    myProductsNone:     "Aucun produit Axiom",
    myProductsNoneDesc: "Achetez des produits pour commencer à gagner",
    myProductsDailyRevenue: "Revenu/jour",
    myProductsEarned:   "Gagné",
    myProductsDuration: "Durée",
    myProductsDays:     "jours",
    myProductsProgress: "Progression",
    myProductsRevenueReceived: "Gains cumulés",
      myProductsPending: "Gains en attente de crédit",
     myProductsCollect: "Crédit automatique",
      myProductsNextCollection: "Prochain crédit automatique",
    rewardsTitle:       "Recevoir",
    rewardsSubtitle:    "Remplissez ces tâches pour obtenir {0} {1}",
    rewardsTaskList:    "Liste des tâches",
    rewardsRewardLabel: "Récompense",
    rewardsClaimed:     "Complet",
    rewardsClaim:       "Recevoir",
    rewardsReceived:    "Reçu",
    rewardsSuccessTitle:"Félicitations",
    rewardsSuccessDesc: "Récompense reçue avec succès !",
    accountBalanceLabel:"Solde du compte",
    revenueLabel:       "Revenus",
    depositPaymentInfo: "Informations de paiement",
    depositSubmitted:   "Recharge soumise !",
    depositSubmittedDesc: "Votre recharge est en attente de validation.",
    depositCustomAmountPlaceholder: "Montant personnalisé",
    depositContinueBtn: "Continuer",
    depositChannelLabel: "Canal de recharge",
    depositSelectChannel: "Choisir un canal",
    depositAccountNameLabel: "Nom du compte de paiement",
    depositAccountNumberLabel: "Numéro de paiement",
    depositAccountNumberPlaceholder: "Entrez le numéro",
    depositPaymentMethodLabel: "Mode de paiement",
    depositSelectOption: "Sélectionner",
    depositSubmitPayment: "Soumettre le paiement",
    depositAmountLbl:   "Montant",
    depositMinDesc:     "Montant minimum :",
    transactionHistoryTitle: "Historique des transactions",
    transactionNetAmountLabel: "Reçu :",
    serviceTitle:       "Service client",
    serviceOnlineConsult: "Consultation en ligne",
    serviceHoursLabel:  "Horaires du service client",
    serviceOnlineNow:   "En ligne maintenant",
    serviceOfflineNow:  "Hors ligne actuellement",
    serviceAnnouncements: "Annonces et actualités",
    serviceCommunity:   "Échanger avec les membres",
    depositSuccessTitle: "Recharge réussie !",
    depositSuccessDesc: "Votre solde a bien été crédité.",
    depositRefLabel:    "Référence :",
    depositViewHistory: "Voir l'historique des recharges",
    depositGoHome:      "Retour à l'accueil",
    depositFailTitle:   "Paiement échoué",
    depositFailDesc:    "Votre paiement n'a pas pu être traité. Aucun montant n'a été débité.",
    depositRetry:       "Réessayer",
    depositPendingTitle: "En attente de confirmation",
    depositPendingDesc: "Votre paiement est en cours de traitement. Si votre solde n'est pas crédité dans 10 minutes, contactez le support avec votre numéro de référence.",
    depositContactSupport: "Contacter le support",
    depositVerifyingTitle: "Vérification en cours…",
    depositVerifyingDesc: "Confirmation de votre paiement en cours, veuillez patienter.",
    withdrawalEarningsBalance: "Solde total (USDT)",
    withdrawalAddressLabel: "Adresse de retrait",
    withdrawalSelectBep20: "Sélectionner une adresse BEP20",
    withdrawalAddWallet: "Ajouter un portefeuille de retrait",
    withdrawalAmountPlaceholder: "Entrez le montant du retrait",
    withdrawalNetAmountLabel: "Montant reçu :",
    withdrawalMinimumNote: "(Min. {0} {1})",
    withdrawalSubmitting: "Envoi en cours...",
    pinMinLength:       "Entrez les 4 chiffres du PIN",
    aboutTitle:         "À propos d’Axiom",
    aboutDesc1:         "Aucune information de présentation n’est disponible pour le moment.",
    aboutDesc2:         "",
    aboutSpecialties:   "",
    aboutSpec1:         "",
    aboutSpec2:         "",
    aboutSpec3:         "",
    aboutSpec4:         "",
    aboutVersion:       "Version 1.0.0 - Tous droits réservés",
    productNeedMore:    "Il manque {0} pour acheter ce produit.",
    taskCenterTitle:    "Centre de tâches",
    articleNotFound:    "Article introuvable",
    historyTitle:       "Détails",
    historyTabDeposit:  "Recharger",
    historyTabWithdrawal: "Retirer",
    withdrawalLabel:    "RETRAIT",
    statusProcessing:   "En cours",
    status2FA:          "En cours de traitement",
    statusFailed:       "Échoué — remboursé",
    levelLabel:         "Niveau",
    registeredOn:       "Inscrit le",
    amountLabel:        "Montant",
    methodLabel:        "Méthode",
    bankerTitle:            "Espace Bankier",
    bankerPendingDepositsLabel: "Dépôts en attente",
    bankerPendingWithdrawalsLabel: "Retraits en attente",
    bankerDepositApproved:  "Dépôt validé !",
    bankerDepositRejected:  "Dépôt rejeté",
    bankerWithdrawalApproved: "Retrait approuvé !",
    bankerWithdrawalRejectedRefunded: "Retrait rejeté et remboursé",
    bankerAll:              "Tous",
    bankerDepositsTab:      "Dépôts",
    bankerWithdrawalsTab:   "Retraits",
    bankerHistoryTab:       "Historique",
    bankerNoHistory:        "Aucun historique trouvé",
    depositProcessed:       "Dépôt traité !",
    withdrawalProcessed:    "Retrait traité !",
    comingSoon:             "Bientôt disponible.",
    withdrawalCreated:      "Retrait créé",
    withdrawalSubmitted:    "Demande envoyée",
    withdrawalCreatedDesc:  "Votre demande de retrait a été soumise et est en cours de traitement.",
    withdrawalSubmittedDesc:"Votre demande de retrait a été envoyée.",
    searchPlaceholder:      "Rechercher nom, téléphone, référence...",
    walletAddCard:          "Ajouter une carte",
    walletAddMethod:            "Ajouter un moyen de retrait",
    walletWithdrawalMethod:     "Moyen de retrait",
    teamMembersLabel:           "Membres de l'équipe",
    statusLabel:                "État",
    dateLabel:                  "Date",
    notFoundTitle:              "404 Page introuvable",
    notFoundDesc:               "Cette page n'existe pas.",
    searchCountryPlaceholder:   "Rechercher un pays ou indicatif…",
    incorrectPin:               "Code PIN incorrect",
    teamHistoryTitle:       "Historique d'équipe",
    teamMemberAccount:      "Compte :",
    teamMemberDate:         "Date :",
    giftCodeLabel:          "Code cadeau",
    giftCodeInputPlaceholder: "Saisir le code ici",
    giftCodeReceiveBtn:     "Recevoir ma récompense",
    adminTabDashboard:      "Tableau de bord",
    adminTabDeposits:       "Dépôts",
    adminTabWithdrawals:    "Retraits",
    adminTabUsers:          "Utilisateurs",
    adminTabProducts:       "Produits",
    adminTabNumbers:        "Numéros",
    adminTabCountries:      "Pays",
    adminTabGiftCodes:      "Codes Cadeaux",
    adminTabSettings:       "Paramètres",
    adminTabTasks:          "Tâches",
    adminTabContent:        "Accueil",
    teamRegisteredOn: "Date d'inscription",
    teamActiveProduct: "Produit actif",
    teamDeposited: "Déposé",
    teamTotalInvested: "Total investi",
    teamPurchasedProducts: "Produits achetés",
    teamActiveStatus: "Actif",
    teamEndedStatus: "Terminé",
    teamNoProductPurchased: "Aucun produit",
    teamLevel: "Niveau",
    teamMember: "Membre",
    teamTotalTeamInvested: "Total investi par l'équipe",
    teamLevelShort: "Nv.",
    teamNoLevel1: "Aucun membre niveau 1",
    teamNoLevel2: "Aucun membre niveau 2",
    teamNoLevel3: "Aucun membre niveau 3",
    teamNoLevel4: "Aucun membre niveau 4",
    teamUserNotFound: "Utilisateur introuvable",
    teamTeamOf: "Équipe de",
    adminCancel: "Annuler",
    adminSave: "Enregistrer",
    adminCreate: "Créer",
    adminConfirmDelete: "Confirmer la suppression",
    adminSearchByPhoneOrName: "Rechercher par téléphone ou nom...",
    adminSearchDeposit: "Rechercher un dépôt...",
    adminChannelName: "Nom du canal",
    adminRedirectUrl: "URL de redirection",
    adminApiPayment: "Paiement API automatique",
    adminNoChannel: "Aucun canal configuré",
    adminEditChannel: "Modifier le canal",
    adminNewChannel: "Nouveau canal",
    adminAutoMode: "Mode Automatique",
    adminManualMode: "Mode Manuel",
    adminManualModeActivated: "✋ Mode Manuel activé",
    adminAutoModeActivated: "⚡ Mode Semi-automatique activé",
    adminManualModeLabel: "Mode Manuel",
    adminAutoModeLabel: "Mode Semi-automatique NOWPayments",
    adminManualModeDesc: "Vous validez chaque retrait manuellement",
    adminAutoModeDesc: "L'admin lance NOWPayments puis valide le code 2FA",
    adminNoWithdrawals: "Aucun retrait trouvé",
    adminManualPayment: "Paiement manuel",
    adminUserActive: "Actif",
    adminUserDeposited: "A déposé",
    adminUserTeamTitle: "Équipe",
    adminUserRegisteredOn: "Inscrit le",
    adminUserNotProvided: "Non renseigné",
    adminUserTransactionPwd: "Mot de passe transaction",
    adminUserInvitedBy: "Parrainé par",
    adminUserReferralCode: "Code de parrainage",
    adminEditBalance: "Modifier le solde",
    adminNewBalance: "Nouveau solde",
    adminEditEarnings: "Modifier les gains",
    adminNewEarnings: "Nouveaux gains",
    adminResetPasswordLabel: "Réinitialiser le mot de passe",
    adminNewPassword: "Nouveau mot de passe",
    adminAssignProduct: "Attribuer un produit",
    adminChooseProduct: "Choisir un produit",
    adminUserProductsLabel: "Produits de l'utilisateur",
    adminNoProduct: "Aucun produit",
    adminPinCode: "Code PIN",
    adminTaskName: "Nom de la tâche",
    adminTaskNamePlaceholder: "Entrez le nom de la tâche...",
    adminTaskDescriptionLabel: "Description",
    adminTaskDescriptionPlaceholder: "Entrez la description...",
    adminTaskRequiredInvites: "Invitations requises",
    adminTaskReward: "Récompense",
    adminTaskSortOrder: "Ordre",
    adminTaskNew: "Nouvelle tâche",
    adminTaskEdit: "Modifier la tâche",
    adminTaskActive: "Actif",
    adminTaskInactive: "Inactif",
    adminTaskCreated: "Tâche créée",
    adminTaskUpdated: "Tâche mise à jour",
    adminTaskDeleted: "Tâche supprimée",
    adminTaskDeleteWarning: "Une récompense déjà réclamée ne peut pas être supprimée. Désactivez-la pour préserver l’historique.",
    adminTaskDelete: "Supprimer",
    adminNoTasks: "Aucune tâche",
    adminTaskCenterTitle: "Centre des tâches",
    adminTaskCenterDesc: "Gérer les tâches et récompenses",
    adminChannelCreated: "Canal créé !",
    adminChannelUpdated: "Canal mis à jour !",
    adminChannelDeleted: "Canal supprimé !",
    adminCountriesTitle: "Gestion des Pays",
    adminAddCountry: "Ajouter un pays",
    adminEditCountry: "Modifier le pays",
    adminDeleteCountryTitle: "Supprimer ce pays ?",
    adminCountryIrreversible: "Cette action est irréversible.",
    adminCountryActiveLabel: "Pays actif",
    adminCountryCodeLabel: "Code pays (ex: CM)",
    adminCountryCurrencyLabel: "Devise (ex: USDT)",
    adminCountryNameLabel: "Nom du pays",
    adminCountryPhoneLabel: "Indicatif téléphonique (sans +)",
    adminCountryOperatorsLabel: "Opérateurs de retrait (séparés par virgule)",
    adminCountryOperatorsHint: "Pour les retraits Mobile Money uniquement; les canaux et numéros de dépôt se configurent séparément.",
    adminCountryPhoneDisplay: "Indicatif: +",
    adminCountryUpdated: "Pays mis à jour !",
    adminCountryAdded: "Pays ajouté !",
    adminCountryDeleted: "Pays supprimé !",
    adminNoCountries: "Aucun pays configuré",
    adminContentDesc: "Modifiez ici tous les textes, messages et pop-up de l'application. Les modifications sont appliquées après enregistrement.",
    adminContentSaved: "Textes enregistrés !",
    adminContentSave: "Enregistrer les textes",
    adminWithdrawalAutoBtn: "Semi-auto",
    adminWithdrawalManualBtn: "Manuel",
    adminWithdrawalSearchPlaceholder: "Rechercher par numéro ou nom...",
    adminWithdrawal2FA: "2FA NOWPayments",
    adminWithdrawalNowPaymentsId: "Payout NOWPayments :",
    adminWithdrawalNowPaymentsValidated: "Payout NOWPayments validé",
    adminWithdrawalNowPaymentsValidatedDesc: "Le retrait est maintenant en cours de traitement.",
    adminWithdrawalNowPaymentsFailed: "Validation NOWPayments échouée",
    adminWithdrawalServerError: "Erreur serveur",
    adminWithdrawalAt: " à ",
    adminSettingsSaved: "Paramètres enregistrés !",
    adminSettingsGoOnline: "Remettre le site en ligne",
    adminSettingsGoOffline: "Mettre le site hors service",
    adminSettingsMaintenanceMode: "Mode maintenance",
    adminSettingsMaintenanceActive: "En maintenance",
    adminSettingsRunning: "En ligne",
    approve: "Approuver",
    reject: "Rejeter",
    rejectAndBan: "Rejeter et bannir",
    amount: "Montant",
    operator: "Opérateur",
    payerNumber: "Numéro payeur",
    date: "Date",
    recipientNumber: "Numéro destinataire",
    reference: "Référence",
    paymentMessageReceived: "Message de paiement reçu",
    screenshot: "Capture d'écran",
    grossAmount: "Montant brut",
    netAmount: "Montant net",
    fees: "Frais",
    method: "Méthode",
    bep20Address: "Adresse BEP-20",
    dateTime: "Date/Heure",
    enter2FACode: "Saisir le code 2FA",
    promoter: "Promoteur",
    channel: "Canal",
    beneficiary: "Bénéficiaire",
    country: "Pays",
    adminWithdrawal2FALabel: "2FA",
    adminWithdrawal2FAFailed: "Validation NOWPayments échouée",
    adminWithdrawal2FAValidated: "Payout NOWPayments validé",
    adminWithdrawal2FAProcessing: "Le retrait est maintenant en cours de traitement.",
    adminWithdrawalPayoutId: "Payout NOWPayments :",
};

const TRANSLATION_OVERRIDES: Record<Exclude<Lang, "fr">, Partial<Translations>> = {
  en: {
    languageLabel: "Language",
    shareInformation: "Share information",
    yourNumber: "your phone number",
    yourPassword: "your password",
    rememberMe: "remember me",
    loginBtn: "Sign in",
    loginLoading: "Signing in...",
    noAccount: "I don't have an account.",
    createAccount: "Create an account",
    registerBtn: "Sign up",
    registerLoading: "Signing up...",
    repeatPassword: "repeat password",
    referralCode: "referral code",
    selectCountry: "Select a country",
    errInvalidEmail: "Enter a valid email address",
    errFullNameRequired: "Enter your full name",
    authEmailLabel: "Email address",
    authFullNameLabel: "Full name",
    phonePlaceholder: "Enter your phone number",
    passwordPlaceholder: "Enter your password",
    confirmPasswordPlaceholder: "Confirm your password",
    invitationCodePlaceholder: "Enter your referral code",
    noAccountRegister: "No account? Sign up",
    alreadyHaveAccountLogin: "Already have an account? Sign in",
    home: "Home",
    products: "Products",
    earnings: "Earnings",
    team: "Team",
    me: "Me",
    deposit: "Recharge",
    withdraw: "Withdraw",
    customerService: "Customer service",
    informationCenter: "Information center",
    previous: "Previous",
    next: "Next",
    retry: "Retry",
    notification: "Notification",
    loading: "Loading...",
    price: "Price",
    dailyRevenue: "Daily reward",
    totalRevenue: "Total revenue",
    duration: "Duration",
    period: "Period",
    buy: "Buy",
    confirm: "Confirm",
    cancel: "Cancel",
    history: "History",
    security: "Security",
    redeem: "Redeem",
    about: "About",
    wallet: "Wallet",
    commonFunctions: "Common actions",
    logout: "Log out",
    accountBalance: "Account balance",
    revenue: "Revenue",
    changePassword: "Change password",
    withdrawalHistory: "Withdrawal history",
    statusApproved: "Approved",
    statusPending: "Pending",
    statusRejected: "Rejected",
    invalidAmount: "Invalid amount",
    minAmountPrefix: "Minimum amount:",
    depositOrders: "Deposit orders",
    depositHistory: "Deposit history",
    depositLabel: "Deposit",
    withdrawalCreated: "Withdrawal created",
    withdrawalSubmitted: "Request submitted",
    withdrawalCreatedDesc: "Your withdrawal request has been submitted and is being processed.",
    withdrawalSubmittedDesc: "Your withdrawal request has been submitted.",
    withdrawalPinIncorrect: "Incorrect security PIN",
    withdrawalPinResetTitle: "Reset your withdrawal PIN",
    withdrawalPinResetDescription: "Confirm your account password to choose a new PIN. Administrators cannot see your old PIN.",
    withdrawalPinResetAccountPassword: "Account password",
    withdrawalPinResetNew: "New security PIN",
    withdrawalPinResetConfirm: "Confirm new security PIN",
    withdrawalPinResetButton: "Save new PIN",
    withdrawalPinResetSuccess: "Security PIN updated",
    changeWithdrawalPin: "Change withdrawal PIN",
    changeWithdrawalPinDescription: "Enter your current PIN, then choose and confirm a new PIN.",
    currentWithdrawalPin: "Current PIN",
    newWithdrawalPin: "New PIN",
    confirmWithdrawalPin: "Confirm new PIN",
    withdrawalPinChangeSuccess: "Withdrawal PIN changed successfully",
    withdrawalPinUnchanged: "Choose a PIN different from your current one",
    withdrawalPinChangeRequiresReset: "Your PIN must be reset before it can be changed. Confirm your account password on the withdrawal page.",
    withdrawalPinResetOpenWithdrawal: "Open withdrawal page",
  },
  ar: {
    languageLabel: "اللغة",
    errInvalidEmail: "أدخل عنوان بريد إلكتروني صالحًا",
    errFullNameRequired: "يرجى إدخال الاسم الكامل",
    authEmailLabel: "البريد الإلكتروني",
    authFullNameLabel: "الاسم الكامل",
    yourNumber: "رقم هاتفك",
    yourPassword: "كلمة المرور",
    rememberMe: "تذكرني",
    loginBtn: "تسجيل الدخول",
    loginLoading: "جارٍ تسجيل الدخول...",
    noAccount: "ليس لدي حساب.",
    createAccount: "إنشاء حساب",
    registerBtn: "إنشاء حساب",
    registerLoading: "جارٍ إنشاء الحساب...",
    repeatPassword: "تأكيد كلمة المرور",
    referralCode: "رمز الإحالة",
    selectCountry: "اختر دولة",
    phonePlaceholder: "أدخل رقم هاتفك",
    passwordPlaceholder: "أدخل كلمة المرور",
    confirmPasswordPlaceholder: "أكّد كلمة المرور",
    invitationCodePlaceholder: "أدخل رمز الإحالة",
    noAccountRegister: "ليس لديك حساب؟ أنشئ حساباً",
    alreadyHaveAccountLogin: "لديك حساب بالفعل؟ سجّل الدخول",
    home: "الرئيسية",
    products: "المنتجات",
    earnings: "الأرباح",
    team: "الفريق",
    me: "حسابي",
    deposit: "إيداع",
    withdraw: "سحب",
    customerService: "خدمة العملاء",
    informationCenter: "مركز المعلومات",
    previous: "السابق",
    next: "التالي",
    retry: "إعادة المحاولة",
    notification: "الإشعارات",
    loading: "جارٍ التحميل...",
    price: "السعر",
    dailyRevenue: "المكافأة اليومية",
    totalRevenue: "إجمالي الأرباح",
    duration: "المدة",
    period: "الفترة",
    buy: "شراء",
    confirm: "تأكيد",
    cancel: "إلغاء",
    history: "السجل",
    security: "الأمان",
    redeem: "استبدال",
    about: "حول",
    wallet: "المحفظة",
    commonFunctions: "الإجراءات الشائعة",
    logout: "تسجيل الخروج",
    accountBalance: "رصيد الحساب",
    revenue: "الأرباح",
    changePassword: "تغيير كلمة المرور",
    withdrawalHistory: "سجل السحوبات",
    statusApproved: "تمت الموافقة",
    statusPending: "قيد الانتظار",
    statusRejected: "مرفوض",
    invalidAmount: "مبلغ غير صالح",
    minAmountPrefix: "الحد الأدنى:",
    depositOrders: "طلبات الإيداع",
    depositHistory: "سجل الإيداعات",
    depositLabel: "إيداع",
    withdrawalCreated: "تم إنشاء السحب",
    withdrawalSubmitted: "تم إرسال الطلب",
    withdrawalCreatedDesc: "تم إرسال طلب السحب الخاص بك وهو قيد المعالجة.",
    withdrawalSubmittedDesc: "تم إرسال طلب السحب الخاص بك.",
    withdrawalPinIncorrect: "رمز PIN للأمان غير صحيح",
    withdrawalPinResetTitle: "إعادة تعيين رمز PIN للسحب",
    withdrawalPinResetDescription: "أكد كلمة مرور حسابك لاختيار رمز PIN جديد. لا يمكن للإدارة رؤية الرمز القديم.",
    withdrawalPinResetAccountPassword: "كلمة مرور الحساب",
    withdrawalPinResetNew: "رمز PIN جديد",
    withdrawalPinResetConfirm: "تأكيد رمز PIN الجديد",
    withdrawalPinResetButton: "حفظ رمز PIN الجديد",
    withdrawalPinResetSuccess: "تم تحديث رمز PIN للأمان",
    changeWithdrawalPin: "تغيير رمز PIN للسحب",
    changeWithdrawalPinDescription: "أدخل رمز PIN الحالي ثم اختر وأكد رمزاً جديداً.",
    currentWithdrawalPin: "رمز PIN الحالي",
    newWithdrawalPin: "رمز PIN جديد",
    confirmWithdrawalPin: "تأكيد رمز PIN الجديد",
    withdrawalPinChangeSuccess: "تم تغيير رمز PIN للسحب بنجاح",
    withdrawalPinUnchanged: "اختر رمز PIN مختلفاً عن الرمز الحالي",
    withdrawalPinChangeRequiresReset: "يجب إعادة تعيين رمز PIN قبل تغييره. أكد كلمة مرور حسابك في صفحة السحب.",
    withdrawalPinResetOpenWithdrawal: "فتح صفحة السحب",
    serviceTitle: "خدمة العملاء",
    serviceOnlineConsult: "استشارة عبر الإنترنت",
    serviceHoursLabel: "ساعات خدمة العملاء",
    serviceOnlineNow: "متصل الآن",
    serviceOfflineNow: "غير متصل حالياً",
    serviceAnnouncements: "الإعلانات والأخبار",
    serviceCommunity: "الدردشة مع الأعضاء",
  },
  zh: {
    languageLabel: "语言",
    errInvalidEmail: "请输入有效的电子邮件地址",
    errFullNameRequired: "请输入您的姓名",
    authEmailLabel: "电子邮件地址",
    authFullNameLabel: "姓名",
    yourNumber: "您的手机号",
    yourPassword: "您的密码",
    rememberMe: "记住我",
    loginBtn: "登录",
    loginLoading: "登录中...",
    noAccount: "我没有账户。",
    createAccount: "创建账户",
    registerBtn: "注册",
    registerLoading: "注册中...",
    repeatPassword: "重复密码",
    referralCode: "推荐码",
    selectCountry: "选择国家",
    phonePlaceholder: "请输入您的手机号码",
    passwordPlaceholder: "请输入密码",
    confirmPasswordPlaceholder: "请确认密码",
    invitationCodePlaceholder: "请输入推荐码",
    noAccountRegister: "没有账户？注册",
    alreadyHaveAccountLogin: "已有账户？登录",
    home: "首页",
    products: "产品",
    earnings: "收益",
    team: "团队",
    me: "我的",
    deposit: "充值",
    withdraw: "提现",
    customerService: "客服",
    informationCenter: "信息中心",
    previous: "上一页",
    next: "下一页",
    retry: "重试",
    notification: "通知",
    loading: "加载中...",
    price: "价格",
    dailyRevenue: "每日奖励",
    totalRevenue: "总收益",
    duration: "期限",
    period: "周期",
    buy: "购买",
    confirm: "确认",
    cancel: "取消",
    history: "历史记录",
    security: "安全",
    redeem: "兑换",
    about: "关于我们",
    wallet: "钱包",
    commonFunctions: "常用功能",
    logout: "退出登录",
    accountBalance: "账户余额",
    revenue: "收益",
    changePassword: "修改密码",
    withdrawalHistory: "提现记录",
    statusApproved: "已批准",
    statusPending: "待处理",
    statusRejected: "已拒绝",
    invalidAmount: "金额无效",
    minAmountPrefix: "最低金额：",
    depositOrders: "充值订单",
    depositHistory: "充值记录",
    depositLabel: "充值",
    withdrawalCreated: "提现已创建",
    withdrawalSubmitted: "申请已提交",
    withdrawalCreatedDesc: "您的提现申请已提交，正在处理中。",
    withdrawalSubmittedDesc: "您的提现申请已提交。",
    withdrawalPinIncorrect: "安全 PIN 不正确",
    withdrawalPinResetTitle: "重置提现 PIN",
    withdrawalPinResetDescription: "请验证账户密码并设置新的 PIN。管理员无法查看旧 PIN。",
    withdrawalPinResetAccountPassword: "账户密码",
    withdrawalPinResetNew: "新安全 PIN",
    withdrawalPinResetConfirm: "确认新安全 PIN",
    withdrawalPinResetButton: "保存新 PIN",
    withdrawalPinResetSuccess: "安全 PIN 已更新",
    changeWithdrawalPin: "修改提现 PIN",
    changeWithdrawalPinDescription: "输入当前 PIN，然后设置并确认新的 PIN。",
    currentWithdrawalPin: "当前 PIN",
    newWithdrawalPin: "新 PIN",
    confirmWithdrawalPin: "确认新 PIN",
    withdrawalPinChangeSuccess: "提现 PIN 修改成功",
    withdrawalPinUnchanged: "请选择一个与当前 PIN 不同的新 PIN",
    withdrawalPinChangeRequiresReset: "请先重置 PIN，然后再进行修改。请在提现页面验证账户密码。",
    withdrawalPinResetOpenWithdrawal: "打开提现页面",
    serviceTitle: "客服",
    serviceOnlineConsult: "在线咨询",
    serviceHoursLabel: "客服服务时间",
    serviceOnlineNow: "当前在线",
    serviceOfflineNow: "当前离线",
    serviceAnnouncements: "公告和新闻",
    serviceCommunity: "与会员聊天",
  },
};

/**
 * English used to inherit the whole French catalog and override only a handful
 * of keys. That made the selected English interface silently fall back to
 * French throughout the app. Keep the explicit reviewed translations above,
 * then translate the legacy French catalog before it is ever exposed as EN.
 */
const ENGLISH_PHRASES: Record<string, string> = {
  "Veuillez sélectionner votre carte bancaire": "Please select your bank card",
  "Entrez le montant du retrait": "Enter the withdrawal amount",
  "Veuillez saisir le montant du retrait": "Please enter the withdrawal amount",
  "Montant reçu": "Amount received",
  "Taux de frais": "Fee rate",
  "Les retraits sont actuellement désactivés.": "Withdrawals are currently disabled.",
  "Sélectionnez un compte": "Select an account",
  "Veuillez lier un compte de retrait.": "Please link a withdrawal account.",
  "Le montant maximum est": "The maximum amount is",
  "Les deux derniers chiffres du montant doivent être 00": "The last two digits of the amount must be 00",
  "Vous devez posséder un produit actif pour effectuer un retrait.": "You must have an active product to make a withdrawal.",
  "Vous pouvez effectuer des retraits à tout moment.": "You can make withdrawals at any time.",
  "Les retraits sont disponibles sous 4 à 24 heures.": "Withdrawals are available within 4 to 24 hours.",
  "Aucune opération pour le moment": "No transactions yet",
  "Vos dépôts USDT apparaîtront ici.": "Your USDT deposits will appear here.",
  "Vos retraits USDT BEP20 apparaîtront ici.": "Your USDT BEP20 withdrawals will appear here.",
  "Vos gains, commissions et bonus apparaîtront ici.": "Your earnings, commissions and bonuses will appear here.",
  "Invitez vos amis à participer et gagnez une commission de 39 %": "Invite your friends to participate and earn a 39% commission",
  "Taux de rendement quotidien": "Daily return rate",
  "Explore : les gains sont crédités après chaque période complète de 24 h; Parcours et Offres : les gains sont crédités à la fin du cycle.": "Explore earnings are credited after each full 24-hour period; Parcours and Offres earnings are credited at the end of the cycle.",
  "Achetez plusieurs appareils pour multiplier vos gains": "Buy multiple devices to increase your earnings",
  "Invitez vos amis à s'inscrire grâce à votre lien.": "Invite your friends to sign up using your link.",
  "Lorsqu'ils achètent un produit, vous obtenez des tours gratuits.": "When they buy a product, you get free spins.",
  "Vous pouvez aussi jouer vous-même pour gagner des tours.": "You can also play yourself to earn spins.",
  "Félicitations !": "Congratulations!",
  "Vous avez gagné": "You won",
  "crédité directement sur votre solde.": "credited directly to your balance.",
  "Réessayez lors de votre prochain tour.": "Try again on your next spin.",
  "À propos": "About",
  "Aucune commande": "No orders",
  "Aucune tâche disponible": "No tasks available",
  "Aucun produit": "No product",
  "Aucun produit disponible": "No products available",
  "Aucun retrait trouvé": "No withdrawals found",
  "Aucun retrait pour le moment": "No withdrawals yet",
  "Aucun dépôt pour le moment": "No deposits yet",
  "Aucune transaction pour le moment": "No transactions yet",
  "Aucun historique trouvé": "No history found",
  "Aucun pays trouvé": "No country found",
  "Aucun membre niveau 1": "No level 1 members",
  "Aucun membre niveau 2": "No level 2 members",
  "Aucun membre niveau 3": "No level 3 members",
  "Ajouter un portefeuille": "Add wallet",
  "Ajouter un moyen de retrait": "Add withdrawal method",
  "Adresse de retrait": "Withdrawal address",
  "Adresse de dépôt": "Deposit address",
  "Adresse copiée": "Address copied",
  "Adresse requise": "Address required",
  "Annuler": "Cancel",
  "Approuver": "Approve",
  "Approuvé": "Approved",
  "Bientôt disponible.": "Coming soon.",
  "Chargement...": "Loading...",
  "Choisir un canal": "Choose a channel",
  "Choisir un produit": "Choose a product",
  "Code cadeau": "Gift code",
  "Code PIN incorrect": "Incorrect PIN",
  "Confirmer": "Confirm",
  "Date": "Date",
  "Dépôt": "Deposit",
  "Dépôts": "Deposits",
  "Dépôt traité !": "Deposit processed!",
  "Dépôt validé !": "Deposit approved!",
  "Détails": "Details",
  "Échec": "Failed",
  "En attente": "Pending",
  "En cours": "Processing",
  "Enregistrer": "Save",
  "Erreur": "Error",
  "Erreur serveur": "Server error",
  "Frais": "Fees",
  "Historique": "History",
  "Historique des dépôts": "Deposit history",
  "Historique des retraits": "Withdrawal history",
  "Informations de paiement": "Payment information",
  "Méthode": "Method",
  "Montant": "Amount",
  "Montant net": "Net amount",
  "Mot de passe": "Password",
  "Niveau": "Level",
  "Non renseigné": "Not provided",
  "Paiement manuel": "Manual payment",
  "Paramètres": "Settings",
  "Pays": "Countries",
  "Portefeuille": "Wallet",
  "Référence": "Reference",
  "Rejeter": "Reject",
  "Rejeté": "Rejected",
  "Retrait": "Withdrawal",
  "Retraits": "Withdrawals",
  "Retrait traité !": "Withdrawal processed!",
  "Sélectionner": "Select",
  "Sélectionnez un pays": "Select a country",
  "Service client": "Customer service",
  "Solde du compte": "Account balance",
  "Soumettre": "Submit",
  "Succès": "Success",
  "Tableau de bord": "Dashboard",
  "Tâches": "Tasks",
  "Utilisateur introuvable": "User not found",
  "Utilisateurs": "Users",
  "Vérification en cours…": "Verification in progress…",
};

const ENGLISH_WORDS: Record<string, string> = {
  "acceptez": "agree", "accueil": "home", "achat": "purchase", "Achetez": "Buy",
  "achetez": "buy", "acheté": "purchased", "achetés": "purchased", "agrandir": "grow",
  "ajoutez": "add", "amis": "friends", "annonces": "announcements", "appareil": "device",
  "aperçu": "preview", "Appuyez": "Tap", "appuyez": "tap", "attente": "pending",
  "au": "to", "aux": "to", "bien": "successfully", "bientôt": "soon", "bloc": "block",
  "bénéficiaire": "beneficiary", "caractères": "characters", "ces": "these", "champs": "fields",
  "choisissez": "choose", "choses": "things", "ci-dessus": "above", "cochant": "checking",
  "coller": "paste", "comme": "as", "commencerez": "will start", "commencer": "start",
  "commençant": "starting", "commencez": "start", "compagnie": "company", "confirmez": "confirm",
  "confirmation": "confirmation", "conditions": "terms", "connecter": "connect",
  "consommé": "used", "contactez": "contact", "continuer": "continue", "copiage": "copying",
  "copiez": "copy", "cours": "progress", "création": "creation", "crédit": "credit",
  "crédités": "credited", "créditée": "credited", "créditer": "credit", "demain": "tomorrow",
  "demander": "request", "détails": "details", "diamant": "diamond", "doit": "must",
  "donc": "therefore", "droits": "rights", "durée": "duration", "effectuer": "make",
  "engagée": "committed", "enregistrement": "saving", "enregistrés": "saved",
  "enregistré": "saved", "enregistrée": "saved", "ensuite": "then", "entreprise": "company",
  "entrez": "enter", "faites": "make", "félicitations": "congratulations", "filleul": "referral",
  "fonds": "funds", "gagner": "earn", "gagnants": "winners", "génération": "generation",
  "gérer": "manage", "gestion": "management", "grands": "grand", "gratuits": "free",
  "ici": "here", "il": "it", "impératif": "mandatory", "inaccessible": "unavailable",
  "inclus": "included", "indisponible": "unavailable", "inférieur": "lower",
  "informations": "information", "inscrit": "registered", "inviter": "invite", "invitez": "invite",
  "investissement": "investment", "investir": "invest", "irréversible": "irreversible",
  "jamais": "never", "jouer": "play", "lancer": "launch", "leur": "their", "ligne": "online",
  "ma": "my", "maintenant": "now", "maintenez": "hold", "mais": "but", "manque": "missing",
  "masqué": "hidden", "mémoriser": "remember", "mes": "my", "mise": "update",
  "modification": "change", "modifications": "changes", "mots": "words", "moyen": "method",
  "ne": "not", "net": "net", "niveau": "level", "nom": "name", "notre": "our",
  "nouveaux": "new", "numéros": "numbers", "obligatoire": "required", "offrir": "offer",
  "on": "on", "opérateurs": "operators", "optionnelle": "optional", "ou": "or",
  "page": "page", "palier": "tier", "parrainé": "referred", "passe": "password",
  "patienter": "wait", "personnalisé": "custom", "personne": "person", "plateforme": "platform",
  "platine": "platinum", "presse-papiers": "clipboard", "progression": "progress",
  "pu": "could", "quand": "when", "quotidiens": "daily", "rechargez": "recharge",
  "rechargé": "recharged", "recharges": "recharges", "réalisée": "completed",
  "récompenses": "rewards", "réclamée": "claimed", "réclamer": "claim", "réglés": "settled",
  "remboursé": "refunded", "remplissez": "complete", "rendu": "made", "requis": "required",
  "respectez": "follow", "reste": "remaining", "restants": "remaining", "retour": "back",
  "réussie": "successful", "réseau": "network", "sans": "without", "sauf": "except",
  "scannez": "scan", "se": "", "sera": "will be", "seront": "will be", "ses": "their",
  "si": "if", "soumise": "submitted", "soumettre": "submit", "support": "support",
  "suspendu": "suspended", "taux": "rate", "technologique": "technology", "tel": "such",
  "telle": "such", "terminal": "terminal", "terminé": "completed", "tes": "your",
   "texte": "text", "textes": "texts", "titre": "title", "titulaire": "holder",
  "toujours": "always", "toutes": "all", "tours": "spins", "traduire": "translate",
  "transparentes": "transparent", "trois": "three", "trop": "too", "uniquement": "only",
  "validez": "validate", "verifiez": "check", "version": "version", "veuillez": "please",
  "via": "via", "virgule": "comma", "voir": "view", "vous": "you", "y": "there",
  "Bénin": "Benin", "Côte": "Coast", "demandé": "requested", "intégralement": "in full",
  "L'adresse": "The address", "l'adresse": "the address", "L'administrateur": "The administrator",
  "l'administrateur": "the administrator", "L'application": "The app", "l'application": "the app",
  "L'appareil": "The device", "l'appareil": "the device", "L'accueil": "Home",
  "l'accueil": "home", "L'équipe": "The team", "l'équipe": "the team",
  "L'historique": "The history", "l'historique": "the history", "L'image": "The image",
  "l'image": "the image", "d'accès": "access", "d'ajouter": "to add",
  "d'amis": "of friends", "d'argent": "of money", "d'envoyer": "to send",
  "d'inscription": "registration", "d'invitation": "invitation", "d'utilisation": "use",
  "À": "To", "à": "to", "Accueil": "Home", "Achat": "Purchase", "Acheter": "Buy",
  "Actif": "Active", "Actuelle": "Current", "Actuel": "Current", "administrateur": "administrator",
  "administration": "administration", "Ajouter": "Add", "ajouter": "add", "Ancien": "Old",
  "Ancienne": "Old", "annulée": "cancelled", "annulé": "cancelled", "après": "after",
  "aucun": "no", "Aucun": "No", "aucune": "no", "Aucune": "No",
  "automatique": "automatic", "Automatique": "Automatic", "avec": "with", "avant": "before",
  "banque": "bank", "bonus": "bonus", "canal": "channel", "Canal": "Channel",
  "carte": "card", "ce": "this", "Ce": "This", "cette": "this", "Cette": "This",
  "chaîne": "channel", "choisir": "choose", "Choisir": "Choose", "code": "code",
  "Code": "Code", "commande": "order", "Commandes": "Orders", "compte": "account",
  "Compte": "Account", "confirmer": "confirm", "Confirmer": "Confirm", "contenu": "content",
  "Contenu": "Content", "copié": "copied", "Copier": "Copy", "créer": "create",
  "Créer": "Create", "créée": "created", "Créée": "Created", "créé": "created",
  "Créé": "Created", "crédité": "credited", "cumulé": "cumulative", "d'": "of ",
  "dans": "in", "de": "of", "Défaut": "Default", "demande": "request", "Demande": "Request",
  "depuis": "since", "dernière": "last", "des": "of the", "Désactivé": "Disabled",
  "désactivé": "disabled", "dépôt": "deposit", "Dépôt": "Deposit", "dépôts": "deposits",
  "Dépôts": "Deposits", "devise": "currency", "Devise": "Currency", "disponible": "available",
  "Disponible": "Available", "données": "data", "du": "of the", "échec": "failure",
  "Échec": "Failure", "équipe": "team", "Équipe": "Team", "en": "in", "En": "In",
  "enregistrer": "save", "Enregistrer": "Save", "envoyé": "sent", "Envoyer": "Send",
  "erreur": "error", "Erreur": "Error", "est": "is", "et": "and", "Étape": "Step",
  "exemple": "example", "Exemple": "Example", "facultatif": "optional", "Frais": "Fees",
  "frais": "fees", "gagné": "earned", "Gagné": "Earned", "gains": "earnings",
  "Gains": "Earnings", "groupe": "group", "Groupe": "Group", "historique": "history",
  "Historique": "History", "image": "image", "Image": "Image", "inscription": "registration",
  "invitation": "invitation", "Invitations": "Invitations", "jour": "day", "jours": "days",
  "le": "the", "Le": "The", "les": "the", "Les": "The", "lien": "link", "Lien": "Link",
  "liste": "list", "Liste": "List", "manuellement": "manually", "manuel": "manual",
  "Manuel": "Manual", "membre": "member", "Membre": "Member", "membres": "members",
  "Membres": "Members", "message": "message", "Message": "Message", "méthode": "method",
  "Méthode": "Method", "mettre": "put", "minimum": "minimum", "Minimum": "Minimum",
  "mis": "updated", "Mode": "Mode", "mode": "mode", "modifié": "updated", "Modifier": "Edit",
  "mon": "my", "Mon": "My", "montant": "amount", "Montant": "Amount", "mot": "word",
  "Mot": "Word", "nouveau": "new", "Nouveau": "New", "nouvelle": "new", "Nouvelle": "New",
  "numéro": "number", "Numéro": "Number", "obtenir": "get", "officiel": "official",
  "paiement": "payment", "Paiement": "Payment", "pays": "country", "Pays": "Country",
  "par": "by", "Par": "By", "parrainage": "referral", "pas": "not", "personnes": "people",
  "place": "place", "plus": "more", "pour": "for", "Portefeuille": "Wallet",
  "premier": "first", "prix": "price", "produit": "product", "Produit": "Product",
  "produits": "products", "Produits": "Products", "profil": "profile", "quantité": "quantity",
  "recharge": "recharge", "Recharge": "Recharge", "rechercher": "search", "Rechercher": "Search",
  "récompense": "reward", "Récompense": "Reward", "reçu": "received", "Reçu": "Received",
  "référence": "reference", "Référence": "Reference", "refusé": "rejected", "Refusé": "Rejected",
  "réinitialiser": "reset", "Rejoindre": "Join", "rejeté": "rejected", "Rejeté": "Rejected",
  "retrait": "withdrawal", "Retrait": "Withdrawal", "retraits": "withdrawals", "Retraits": "Withdrawals",
  "revenu": "revenue", "Revenu": "Revenue", "revenus": "earnings", "Revenus": "Earnings",
   "saisir": "enter", "Saisir": "Enter", "semaine": "week",
  "sélectionner": "select", "Sélectionner": "Select", "solde": "balance", "Solde": "Balance",
  "sont": "are", "statut": "status", "Statut": "Status", "supprimer": "delete", "Supprimer": "Delete",
  "sur": "on", "tâche": "task", "Tâche": "Task", "tâches": "tasks", "Tâches": "Tasks",
  "téléphone": "phone", "Téléphone": "Phone", "tous": "all", "Tous": "All", "total": "total",
  "Total": "Total", "transaction": "transaction", "traitement": "processing", "Traitement": "Processing",
  "un": "a", "Un": "A", "une": "a", "Une": "A", "utilisateur": "user", "Utilisateur": "User",
  "valider": "validate", "Validé": "Approved", "validation": "validation", "valide": "valid",
  "valeur": "value", "vérification": "verification", "votre": "your", "Votre": "Your",
  "vos": "your", "Vos": "Your", "vue": "view",
  "Acheté": "Purchased", "Aperçu": "Preview", "Approuvé": "Approved", "Approuvés": "Approved",
  "Après": "After", "Bannière": "Banner", "Bannières": "Banners", "Bientôt": "Coming soon",
  "Bénéficiaire": "Beneficiary", "Chaîne": "Channel", "Clé": "Key", "Clés": "Keys",
  "Copié": "Copied", "Crédite": "Credits", "Créez": "Create", "Dernières": "Latest",
  "Durabilité": "Sustainability", "Durée": "Duration", "DÉPÔT": "DEPOSIT",
  "Déblocage": "Unlocking", "Débloquée": "Unlocked", "Déconnexion": "Log out",
  "Découvrez": "Discover", "Défaite": "Loss", "Déjà": "Already", "Déposé": "Deposited",
  "Désélectionnez": "Deselect", "Détails": "Details", "Effectué": "Completed",
  "Expérience": "Experience", "Français": "French", "Félicitations": "Congratulations",
  "Générales": "General", "Génération": "Generation", "Gérer": "Manage", "Gérez": "Manage",
  "Icône": "Icon", "Invité": "Invited", "Libéré": "Released", "Masqué": "Hidden",
  "Mémoriser": "Remember", "Numéros": "Numbers", "Opérateur": "Operator",
  "Opérateurs": "Operators", "Paramètres": "Settings", "Parrainé": "Referred",
  "Planifié": "Scheduled", "Probabilité": "Probability", "Probabilités": "Probabilities",
  "Problème": "Issue", "Précédent": "Previous", "Préparation": "Preparing",
  "Présentez": "Present", "Période": "Period", "Qualité": "Quality", "REFUSÉ": "REJECTED",
  "Rejetés": "Rejected", "Règlement": "Rules", "Règles": "Rules", "Réclamer": "Claim",
  "Réclamée": "Claimed", "Récompenses": "Rewards", "Réessayer": "Try again",
  "Réessayez": "Try again", "Réinitialiser": "Reset", "Réseau": "Network",
  "SUCCÈS": "SUCCESS", "Succès": "Success", "Supprimé": "Deleted", "Sécurité": "Security",
  "Sélectionnez": "Select", "Séparateur": "Separator", "Terminé": "Completed",
  "Trophée": "Trophy", "Télécharger": "Download", "Utilisé": "Used",
  "Vélo": "Bike", "Vérification": "Verification", "Vérifiez": "Check",
  "accéder": "access", "achète": "buys", "achètent": "buy", "activité": "activity",
  "activé": "enabled", "actualités": "news", "adaptés": "suitable", "affiché": "displayed",
  "affichée": "displayed", "affichées": "displayed", "affichés": "displayed",
  "ajouté": "added", "ajoutés": "added", "aléatoire": "random", "aléatoirement": "randomly",
  "améliore": "improves", "août": "August", "apparaît": "appears", "apparaîtront": "will appear",
  "appliquées": "applied", "approuvé": "approved", "appuyée": "pressed", "associées": "associated",
  "autorisés": "authorized", "avancés": "advanced", "bannière": "banner", "bloqué": "blocked",
  "bloquée": "blocked", "calculés": "calculated", "centrée": "centered", "clarté": "clarity",
  "cochée": "checked", "codées": "coded", "collectés": "collected", "complète": "complete",
  "configuré": "configured", "configurés": "configured", "confirmés": "confirmed",
  "conçus": "designed", "copiée": "copied", "cumulés": "accumulated", "d'entrée": "input",
  "d'écran": "screen", "d'écraser": "overwrite", "d'énergie": "energy", "d'équipe": "team",
  "d'équipements": "equipment", "deuxième": "second", "dès": "from", "débité": "debited",
  "début": "start", "déclenche": "triggers", "déduits": "deducted", "défaut": "default",
  "défilantes": "scrolling", "défilement": "scrolling", "définies": "defined",
  "définitivement": "permanently", "délai": "delay", "délais": "delays", "dépasse": "exceeds",
  "dépasser": "exceed", "dépendances": "dependencies", "déposer": "deposit", "déposé": "deposited",
  "désactiver": "disable", "désactivée": "disabled", "désactivées": "disabled",
  "désactivés": "disabled", "développe": "develops", "effectué": "completed",
  "entraîner": "lead to", "envoyée": "sent", "estimé": "estimated", "expirées": "expired",
  "fenêtre": "window", "fiabilité": "reliability", "fidèle": "loyal", "financières": "financial",
  "grâce": "thanks to", "génère": "generates", "généreux": "generous", "généré": "generated",
  "générées": "generated", "hexadécimaux": "hexadecimal", "illimité": "unlimited",
  "immédiatement": "immediately", "indiqué": "indicated", "inférieurs": "lower",
  "installée": "installed", "instantanément": "instantly", "intermédiaires": "intermediate",
  "intérêts": "interests", "jusqu'à": "until", "l'expérience": "the experience",
  "l'identité": "the identity", "l'opérateur": "the operator", "l'écran": "the screen",
  "libéré": "released", "liés": "related", "masqués": "hidden", "mobilité": "mobility",
  "même": "same", "opportunités": "opportunities", "opérateur": "operator",
  "opération": "transaction", "paramètre": "setting", "paramètres": "settings",
  "partagés": "shared", "pensées": "thoughts", "pièces": "coins", "planifié": "scheduled",
  "pointés": "checked in", "possède": "has", "posséder": "have", "pressé": "pressed",
  "privilégions": "prioritize", "probabilités": "probabilities", "propriétaire": "owner",
  "protéger": "protect", "protégées": "protected", "présentés": "presented",
  "prétendant": "claiming", "qu'à": "than", "qualité": "quality", "remplacée": "replaced",
  "renseigné": "provided", "représenter": "represent", "retiré": "withdrawn",
  "retirée": "withdrawn", "retirés": "withdrawn", "reversé": "refunded", "reçoit": "receives",
  "reçue": "received", "reçus": "received", "règles": "rules", "récent": "recent",
  "réinitialisations": "resets", "rémunérateur": "rewarding", "répond": "answers",
  "répondre": "answer", "réservés": "reserved", "résultat": "result", "résultats": "results",
  "réutilisable": "reusable", "s'élèvent": "amount to", "sauvegardée": "saved",
  "sauvegardées": "saved", "sauvegardés": "saved", "spécial": "special", "spéciaux": "special",
  "succès": "success", "supprimé": "deleted", "supprimée": "deleted", "systèmes": "systems",
  "sécurisé": "secure", "sécurité": "security", "sélection": "selection",
  "sélectionné": "selected", "sélectionnés": "selected", "séparément": "separately",
  "séparés": "separate", "séries": "series", "tirée": "drawn", "traité": "processed",
  "troisième": "third", "trouvé": "found", "télécharger": "download",
  "téléphonique": "phone", "téléverser": "upload", "tête": "header", "unifié": "unified",
  "utilisé": "used", "validé": "approved", "versés": "credited", "vélos": "bikes",
  "zÀ": "to", "Échanger": "Redeem", "Échoué": "Failed", "Élite": "Elite", "Épuisé": "Exhausted",
  "État": "Status", "échoué": "failed", "échouée": "failed", "écrasées": "overwritten",
  "électrique": "electric", "électriques": "electric", "élevé": "high", "élevés": "high",
  "énergétiques": "energy", "épuisé": "exhausted", "été": "been", "évite": "avoids",
  "éviter": "avoid", "être": "be",
  "Mobilité": "Mobility", "Méfiez": "Beware", "Mémo": "Note", "Réseaux": "Networks",
  "TÊTES": "HEADS", "bannières": "banners", "clé": "key", "déconnecter": "log out",
  "découvrir": "discover", "expérience": "experience", "répéter": "repeat", "vélo": "bike",
};

function translateLegacyFrenchToEnglish(source: string) {
  if (!source) return source;
  const exact = ENGLISH_PHRASES[source];
  if (exact) return exact;
  return source.replace(/[A-Za-zÀ-ÿ]+(?:['’][A-Za-zÀ-ÿ]+)?/g, (word) => {
    const normalized = word.replace("’", "'");
    return ENGLISH_WORDS[normalized] ?? ENGLISH_WORDS[word] ?? word;
  });
}

const en: Translations = Object.fromEntries(
  Object.entries(fr).map(([key, value]) => [
    key,
    (ENGLISH_TRANSLATIONS as unknown as Partial<Translations>)[key as keyof Translations] ??
      TRANSLATION_OVERRIDES.en[key as keyof Translations] ??
      translateLegacyFrenchToEnglish(value),
  ]),
) as Translations;

export const I18N_CATALOG: Record<Lang, Translations> = {
  fr,
  en,
  ar: { ...ARABIC_TRANSLATIONS, ...TRANSLATION_OVERRIDES.ar } as Translations,
  zh: { ...CHINESE_TRANSLATIONS, ...TRANSLATION_OVERRIDES.zh } as Translations,
};

type StaticTranslationRow = readonly [string, string, string, string];

// Older screens still contain some static labels directly in their JSX. Keep
// these in one shared catalog so changing the app language also updates those
// labels while the screens are progressively moved to typed translation keys.
const STATIC_UI_TRANSLATIONS: StaticTranslationRow[] = [
  ["Retour", "Back", "رجوع", "返回"],
  ["Annuler", "Cancel", "إلغاء", "取消"],
  ["Confirmer", "Confirm", "تأكيد", "确认"],
  ["Traitement…", "Processing…", "جاري المعالجة…", "处理中…"],
  ["Informations du moyen de retrait", "Withdrawal method info", "معلومات وسيلة السحب", "提现方式信息"],
  ["Type", "Type", "النوع", "类型"],
  ["Réseau", "Network", "الشبكة", "网络"],
  ["Adresse du réseau", "Network address", "عنوان الشبكة", "网络地址"],
  ["Moyen de retrait ajouté avec succès", "Withdrawal method added", "تمت إضافة وسيلة السحب بنجاح", "提现方式添加成功"],
  ["Moyen de retrait", "Withdrawal method", "وسيلة السحب", "提现方式"],
  ["Confirmer après envoi", "Confirm after sending", "التأكيد بعد الإرسال", "发送后确认"],
  ["Envoyez d’abord le montant net en USDT via BEP20 à l’adresse affichée, puis confirmez le retrait.", "First send the net USDT amount over BEP20 to the displayed address, then confirm the withdrawal.", "أرسل أولاً صافي مبلغ USDT عبر BEP20 إلى العنوان الظاهر، ثم أكّد السحب.", "先通过 BEP20 将 USDT 净额发送到显示的地址，然后确认该笔提现。"],
  ["Ajouter un moyen de retrait", "Add withdrawal method", "إضافة وسيلة سحب", "添加提现方式"],
  ["Adresse USDT BEP20", "USDT BEP20 address", "عنوان USDT BEP20", "USDT BEP20地址"],
  ["Mot de passe de transaction", "Transaction password", "كلمة مرور المعاملة", "交易密码"],
  ["Saisissez votre mot de passe", "Enter password", "أدخل كلمة المرور", "输入密码"],
  ["Afficher le mot de passe", "Show password", "إظهار كلمة المرور", "显示密码"],
  ["Masquer le mot de passe", "Hide password", "إخفاء كلمة المرور", "隐藏密码"],
  ["Afficher la confirmation du mot de passe", "Show password confirmation", "إظهار تأكيد كلمة المرور", "显示确认密码"],
  ["Masquer la confirmation du mot de passe", "Hide password confirmation", "إخفاء تأكيد كلمة المرور", "隐藏确认密码"],
  ["Portefeuille par défaut", "Default wallet", "المحفظة الافتراضية", "默认钱包"],
  ["Supprimer", "Delete", "حذف", "删除"],
  ["Aucun moyen de retrait enregistré", "No withdrawal method found", "لا توجد وسيلة سحب مسجلة", "未记录提现方式"],
  ["Paiement crypto", "Crypto payment", "دفع بالعملات الرقمية", "加密货币支付"],
  ["Envoyez exactement", "Send exactly", "أرسل بالضبط", "准确发送"],
  ["Sélectionnez la devise", "Select currency", "اختر العملة", "选择货币"],
  ["Problème de rechargement", "Recharge issue", "مشكلة في إعادة الشحن", "充值问题"],
  ["Paiement Axiom", "Axiom payment", "دفع Axiom", "Axiom支付"],
  ["Partager", "Share", "مشاركة", "分享"],
  ["RECHARGEMENT", "RECHARGE", "إعادة شحن", "充值"],
  ["Montant du rechargement", "Recharge amount", "مبلغ إعادة الشحن", "充值金额"],
  ["Méthode de rechargement", "Recharge method", "طريقة إعادة الشحن", "充值方式"],
  ["Banque de dépôt", "Deposit bank", "بنك الإيداع", "存款银行"],
  ["Soumettre", "Submit", "إرسال", "提交"],
  ["Paiement indisponible", "Payment unavailable", "الدفع غير متاح", "支付不可用"],
  ["Image requise", "Image required", "الصورة مطلوبة", "需要图片"],
  ["Adresse copiée", "Address copied", "تم نسخ العنوان", "地址已复制"],
  ["Impossible de copier l’adresse", "Cannot copy address", "تعذر نسخ العنوان", "无法复制地址"],
  ["Montant minimum", "Minimum amount", "الحد الأدنى للمبلغ", "最低金额"],
  ["Votre numéro de portefeuille", "Your wallet number", "رقم محفظتك", "您的钱包号码"],
  ["Justificatif de rechargement", "Recharge proof", "إثبات إعادة الشحن", "充值凭证"],
  ["Temps", "Time", "الوقت", "时间"],
  ["Historique des dépôts", "Deposit history", "سجل الإيداعات", "存款历史"],
  ["Historique des retraits", "Withdrawal history", "سجل السحوبات", "提现历史"],
  ["Titulaire", "Account holder", "صاحب الحساب", "持有人"],
  ["Montant trop élevé", "Amount too high", "المبلغ مرتفع جداً", "金额过高"],
  ["Montant invalide", "Invalid amount", "مبلغ غير صالح", "金额无效"],
  ["Sélectionnez un compte", "Select an account", "اختر حساباً", "选择账户"],
  ["Veuillez lier un compte de retrait.", "Please link a withdrawal account.", "يرجى ربط حساب سحب.", "请绑定提现账户。"],
  ["Veuillez saisir le montant du retrait", "Please enter withdrawal amount", "يرجى إدخال مبلغ السحب", "请输入提现金额"],
  ["Voir l’historique des retraits", "View withdrawal history", "عرض سجل السحوبات", "查看提现历史"],
  ["Adresse de retrait", "Withdrawal address", "عنوان السحب", "提现地址"],
  ["Retrait", "Withdraw", "سحب", "提现"],
  ["Dépôt", "Deposit", "إيداع", "存款"],
  ["En attente", "Pending", "قيد الانتظار", "待处理"],
  ["Approuvé", "Approved", "مقبول", "已批准"],
  ["Rejeté", "Rejected", "مرفوض", "已拒绝"],
  ["Échec", "Failed", "فشل", "失败"],
  ["Frais", "Fee", "رسوم", "费用"],
  ["Montant net", "Net amount", "صافي المبلغ", "净额"],
  ["Sélectionner un pays", "Select country", "اختر دولة", "选择国家"],
  ["Rechercher un pays ou un indicatif", "Search country or code", "بحث عن دولة أو رمز", "搜索国家或代码"],
  ["Rechercher", "Search", "بحث", "搜索"],
  ["Search", "Search", "بحث", "搜索"],
  ["Aucun pays trouvé", "No country found", "لم يتم العثور على دولة", "未找到国家"],
  ["Pays sélectionné", "Selected country", "الدولة المختارة", "已选国家"],
  ["Liste des pays", "Country list", "قائمة الدول", "国家列表"],
  ["Total", "Total", "الإجمالي", "总计"],
  ["Aujourd’hui", "Today", "اليوم", "今日"],
  ["Revenus totaux", "Total earnings", "إجمالي الأرباح", "总收益"],
  ["Revenu cumulé", "Cumulative income", "الدخل التراكمي", "累计收益"],
  ["Gains reçus", "Received earnings", "الأرباح المستلمة", "已收收益"],
  ["Disponible en fin de cycle", "Available at cycle end", "متاح في نهاية الدورة", "周期结束时可用"],
  ["Mon produit", "My product", "منتجي", "我的产品"],
  ["Mes revenus", "My earnings", "أرباحي", "我的收益"],
  ["Aucun produit disponible", "No product available", "لا يوجد منتج متاح", "暂无产品"],
  ["Explore : les gains sont crédités après chaque période complète de 24 h; Parcours et Offres : les gains sont crédités à la fin du cycle.", "Explore earnings are credited after each full 24-hour period; Parcours and Offres earnings are credited at the end of the cycle.", "تُضاف أرباح Explore بعد كل فترة كاملة مدتها 24 ساعة؛ وتُضاف أرباح Parcours وOffres عند نهاية الدورة.", "Explore 收益在每个完整的 24 小时后入账；Parcours 和 Offres 收益在周期结束时入账。"],
  ["Vous pouvez acheter plusieurs appareils pour augmenter vos revenus", "Buy multiple devices to boost earnings", "يمكنك شراء عدة أجهزة لزيادة أرباحك", "购买多台设备以增加收益"],
  ["Règles Axiom", "Axiom rules", "قواعد Axiom", "Axiom规则"],
  ["Utilisation des produits Axiom", "Using Axiom products", "استخدام منتجات Axiom", "使用Axiom产品"],
  ["Rechargement & retrait", "Recharge & withdrawal", "إعادة الشحن والسحب", "充值与提现"],
  ["Programme de parrainage", "Referral program", "برنامج الإحالة", "推荐计划"],
  ["Bonus & récompenses", "Bonus & rewards", "المكافآت والجوائز", "奖金与奖励"],
  ["Sécurité & assistance", "Security & support", "الأمان والدعم", "安全与支持"],
  ["Chaque nouveau membre reçoit un bonus de", "Each new member gets a bonus of", "يحصل كل عضو جديد على مكافأة قدرها", "每位新成员获得奖金"],
  ["à l’inscription.", "upon registration.", "عند التسجيل.", "注册即可获得。"],
  ["Récompense aléatoire", "Random reward", "مكافأة عشوائية", "随机奖励"],
  ["Total gagné", "Total won", "إجمالي المكاسب", "累计奖金"],
  ["Paramètres enregistrés !", "Settings saved!", "تم حفظ الإعدادات!", "设置已保存！"],
  ["Actif", "Active", "نشط", "激活"],
  ["Inactif", "Inactive", "غير نشط", "未激活"],
  ["Nom affiché", "Display name", "اسم العرض", "显示名称"],
  ["Réseau social", "Social network", "شبكة التواصل الاجتماعي", "社交网络"],
  ["Choisir…", "Choose…", "اختر…", "请选择…"],
  ["URL du lien", "Link URL", "رابط URL", "链接URL"],
  ["Portefeuille Axiom", "Axiom wallet", "محفظة Axiom", "Axiom 钱包"],
  ["Vos dépôts USDT", "Your USDT deposits", "إيداعاتك USDT", "您的 USDT 充值"],
  ["Vos retraits USDT BEP20", "Your USDT BEP20 withdrawals", "سحوباتك USDT BEP20", "您的 USDT BEP20 提现"],
  ["Vos gains et bonus", "Your earnings and bonuses", "أرباحك ومكافآتك", "您的收益和奖金"],
  ["Dépôts USDT", "USDT deposits", "إيداعات USDT", "USDT 充值"],
  ["Retraits USDT BEP20", "USDT BEP20 withdrawals", "سحوبات USDT BEP20", "USDT BEP20 提现"],
  ["Dépôt USDT", "USDT deposit", "إيداع USDT", "USDT 充值"],
  ["Retrait USDT", "USDT withdrawal", "سحب USDT", "USDT 提现"],
  ["Montant", "Amount", "المبلغ", "金额"],
  ["Référence", "Reference", "المرجع", "参考编号"],
  ["Date", "Date", "التاريخ", "日期"],
  ["Validé", "Approved", "تمت الموافقة", "已批准"],
  ["En cours", "Processing", "قيد المعالجة", "处理中"],
  ["Vérification requise", "Verification required", "التحقق مطلوب", "需要验证"],
  ["Refusé", "Rejected", "مرفوض", "已拒绝"],
  ["Échoué", "Failed", "فشل", "失败"],
  ["Net reçu", "Net received", "الصافي المستلم", "实际到账"],
  ["Aucune opération pour le moment", "No transactions yet", "لا توجد عمليات حالياً", "暂无交易"],
  ["Vos dépôts USDT apparaîtront ici.", "Your USDT deposits will appear here.", "ستظهر إيداعاتك USDT هنا.", "您的 USDT 充值将显示在这里。"],
  ["Vos retraits USDT BEP20 apparaîtront ici.", "Your USDT BEP20 withdrawals will appear here.", "ستظهر سحوباتك USDT BEP20 هنا.", "您的 USDT BEP20 提现将显示在这里。"],
  ["Aucun gain ou bonus pour le moment", "No earnings or bonuses yet", "لا توجد أرباح أو مكافآت حالياً", "暂无收益或奖金"],
  ["Vos gains, commissions et bonus apparaîtront ici.", "Your earnings, commissions and bonuses will appear here.", "ستظهر أرباحك وعمولاتك ومكافآتك هنا.", "您的收益、佣金和奖金将显示在这里。"],
  ["Rechercher un pays ou un indicatif", "Search country or code", "ابحث عن دولة أو رمز", "搜索国家或区号"],
  ["Liste des pays", "Country list", "قائمة الدول", "国家列表"],
  ["Pays sélectionné", "Selected country", "الدولة المختارة", "已选国家"],
  ["Selected country", "Selected country", "الدولة المختارة", "已选国家"],
  ["Search", "Search", "بحث", "搜索"],
  ["Latest transactions", "Latest transactions", "أحدث المعاملات", "最近交易"],
  ["Navigation principale", "Main navigation", "التنقل الرئيسي", "主导航"],
  ["Retour", "Back", "رجوع", "返回"],
  ["Back", "Back", "رجوع", "返回"],
  ["Crypto payment", "Crypto payment", "الدفع بالعملات الرقمية", "加密货币支付"],
  ["Send exactly", "Send exactly", "أرسل المبلغ بالضبط", "准确发送"],
  ["Recharge issue", "Recharge issue", "مشكلة في الشحن", "充值问题"],
  ["Enter your wallet number", "Enter your wallet number", "أدخل رقم محفظتك", "输入您的钱包号码"],
  ["Enter the recharge amount", "Enter the recharge amount", "أدخل مبلغ الشحن", "输入充值金额"],
  ["Recharge amount", "Recharge amount", "مبلغ الشحن", "充值金额"],
  ["Recharge method", "Recharge method", "طريقة الشحن", "充值方式"],
  ["Deposit bank", "Deposit bank", "بنك الإيداع", "存款银行"],
  ["If you have a recharge order that was not received, please submit the recharge information.", "If you have a recharge order that was not received, please submit the recharge information.", "إذا كان طلب الشحن لم يصل، يرجى إرسال معلومات الشحن.", "如果充值订单未到账，请提交充值信息。"],
  ["1. Your wallet number", "1. Your wallet number", "1. رقم محفظتك", "1. 您的钱包号码"],
  ["2. Recharge proof", "2. Recharge proof", "2. إثبات الشحن", "2. 充值凭证"],
  ["3. The latest recharge order has been processing for more than 20 minutes", "3. The latest recharge order has been processing for more than 20 minutes", "3. تتم معالجة أحدث طلب شحن منذ أكثر من 20 دقيقة", "3. 最新充值订单已处理超过 20 分钟"],
  ["Axiom member", "Axiom member", "عضو Axiom", "Axiom 会员"],
  ["My account", "My account", "حسابي", "我的账户"],
  ["More", "More", "المزيد", "更多"],
  ["Commission", "Commission", "العمولة", "佣金"],
  ["Users", "Users", "المستخدمون", "用户"],
  ["Rewards", "Rewards", "المكافآت", "奖励"],
  ["Utilisateurs totaux", "Total users", "إجمالي المستخدمين", "用户总数"],
  ["Récompenses totales", "Total rewards", "إجمالي المكافآت", "奖励总额"],
  ["Once your team members invest, the commission is credited to your account immediately and can be withdrawn instantly.", "Once your team members invest, the commission is credited to your account immediately and can be withdrawn instantly.", "عند استثمار أعضاء فريقك، تُضاف العمولة إلى حسابك فوراً ويمكن سحبها مباشرة.", "团队成员投资后，佣金会立即记入您的账户并可即时提现。"],
  ["No product purchased", "No product purchased", "لم يتم شراء أي منتج", "尚未购买产品"],
  ["Active product", "Active product", "المنتج النشط", "活跃产品"],
  ["Please select an image as your share proof.", "Please select an image as your share proof.", "يرجى اختيار صورة كإثبات للمشاركة.", "请选择一张图片作为分享证明。"],
  ["Please enter your share link and upload your share proof.", "Please enter your share link and upload your share proof.", "يرجى إدخال رابط المشاركة ورفع إثبات المشاركة.", "请输入分享链接并上传分享证明。"],
  ["Please enter your share link", "Please enter your share link", "يرجى إدخال رابط المشاركة", "请输入分享链接"],
  ["Back to currency selection", "Back to currency selection", "العودة إلى اختيار العملة", "返回货币选择"],
  ["Back to deposit amount", "Back to deposit amount", "العودة إلى مبلغ الشحن", "返回充值金额"],
  ["Back to deposit", "Back to deposit", "العودة إلى الشحن", "返回充值"],
  ["Back to home", "Back to home", "العودة إلى الرئيسية", "返回首页"],
  ["Deposit history", "Deposit history", "سجل الإيداعات", "充值记录"],
  ["Withdrawal type", "Withdrawal type", "نوع السحب", "提现类型"],
  ["Close selection", "Close selection", "إغلاق الاختيار", "关闭选择"],
  ["Open account settings", "Open account settings", "فتح إعدادات الحساب", "打开账户设置"],
  ["Share information form", "Share information form", "نموذج مشاركة المعلومات", "分享信息表单"],
  ["Go to previous page", "Go to previous page", "الانتقال إلى الصفحة السابقة", "转到上一页"],
  ["Go to next page", "Go to next page", "الانتقال إلى الصفحة التالية", "转到下一页"],
  ["Previous slide", "Previous slide", "الشريحة السابقة", "上一张幻灯片"],
  ["Next slide", "Next slide", "الشريحة التالية", "下一张幻灯片"],
  ["More pages", "More pages", "المزيد من الصفحات", "更多页面"],
  ["Close", "Close", "إغلاق", "关闭"],
  ["Conducteur rechargeant une voiture électrique", "Driver charging an electric car", "سائق يشحن سيارة كهربائية", "正在为电动汽车充电的司机"],
  ["Borne de recharge électrique", "Electric charging station", "محطة شحن كهربائية", "电动汽车充电桩"],
  ["Masquer le mot de passe", "Hide password", "إخفاء كلمة المرور", "隐藏密码"],
  ["Afficher le mot de passe", "Show password", "إظهار كلمة المرور", "显示密码"],
  ["Masquer la confirmation du mot de passe", "Hide password confirmation", "إخفاء تأكيد كلمة المرور", "隐藏密码确认"],
  ["Afficher la confirmation du mot de passe", "Show password confirmation", "إظهار تأكيد كلمة المرور", "显示密码确认"],
  ["Veuillez saisir le code cadeau", "Enter the gift code", "يرجى إدخال رمز الهدية", "请输入礼品码"],
  ["Use your browser menu to install the app.", "Use your browser menu to install the app.", "استخدم قائمة المتصفح لتثبيت التطبيق。", "请使用浏览器菜单安装应用。"],
  ["App installed successfully!", "App installed successfully!", "تم تثبيت التطبيق بنجاح！", "应用已成功安装！"],
  ["View all", "View all", "عرض الكل", "查看全部"],
  ["Voir tout", "View all", "عرض الكل", "查看全部"],
  ["Our partners", "Our partners", "شركاؤنا", "我们的合作伙伴"],
  ["Nos partenaires", "Our partners", "شركاؤنا", "我们的合作伙伴"],
  ["Pour les nouveaux achats, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions.", "For new purchases, earnings are automatically credited after each full 24-hour period from purchase. Earlier purchases keep their original terms.", "تُضاف أرباح المشتريات الجديدة تلقائيًا بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء. وتحتفظ المشتريات السابقة بشروطها الأصلية.", "新购买的收益自购买起每满 24 小时自动入账。此前的购买保留原有条款。"],
  ["Pour les nouveaux achats, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.", "Earnings from new purchases become collectible on the Earnings page after each full 24-hour period. Uncollected amounts accumulate; earlier purchases keep their terms.", "تصبح أرباح المشتريات الجديدة قابلة للتحصيل من صفحة الأرباح بعد كل فترة كاملة مدتها 24 ساعة. وتتراكم المبالغ غير المحصلة؛ وتحتفظ المشتريات السابقة بشروطها.", "新购买的收益每满 24 小时后可在“收益”页面领取。未领取的金额会累积；此前的购买保留原有条款。"],
  ["Vos gains seront disponibles à collecter sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent.", "Your earnings will be available to collect on the Earnings page after each full 24-hour period. Uncollected amounts accumulate.", "ستكون أرباحك متاحة للتحصيل من صفحة الأرباح بعد كل فترة كاملة مدتها 24 ساعة. وتتراكم المبالغ غير المحصلة.", "每满 24 小时后，您可在“收益”页面领取收益。未领取的金额会累积。"],
  ["⏱️ Les gains des nouveaux achats deviennent collectables sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.", "⏱️ Earnings from new purchases become collectible on the Earnings page after each full 24-hour period. Uncollected amounts accumulate; earlier purchases keep their terms.", "⏱️ تصبح أرباح المشتريات الجديدة قابلة للتحصيل من صفحة الأرباح بعد كل فترة كاملة مدتها 24 ساعة. وتتراكم المبالغ غير المحصلة؛ وتحتفظ المشتريات السابقة بشروطها.", "⏱️ 新购买的收益每满 24 小时后可在“收益”页面领取。未领取的金额会累积；此前的购买保留原有条款。"],
  ["Pour tout nouvel achat, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions. Aucune collecte manuelle n’est nécessaire.", "For every new purchase, earnings are automatically credited after each full 24-hour period from purchase. Earlier purchases keep their original terms. No manual collection is needed.", "تُضاف أرباح كل عملية شراء جديدة تلقائيًا بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء. وتحتفظ المشتريات السابقة بشروطها الأصلية. لا حاجة إلى التحصيل اليدوي.", "每笔新购买的收益自购买起每满 24 小时自动入账。此前的购买保留原有条款。无需手动领取。"],
  ["Pour tout nouvel achat, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h à compter de l’achat. Les montants non collectés s’accumulent. Les achats antérieurs conservent leur calendrier de gains.", "For every new purchase, earnings become collectible on the Earnings page after each full 24-hour period from purchase. Uncollected amounts accumulate. Earlier purchases keep their existing payout schedule.", "لكل عملية شراء جديدة، تصبح الأرباح قابلة للتحصيل من صفحة الأرباح بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء. وتتراكم المبالغ غير المحصلة؛ وتحتفظ المشتريات السابقة بجدول الدفع الحالي.", "每笔新购买的收益自购买起每满 24 小时后可在“收益”页面领取。未领取的金额会累积；此前的购买保留原有结算周期。"],
  ["Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Pour tout nouvel achat, les gains sont crédités après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions.", "Explore is the required entry range. Each Explore product lasts 150 days. You must own at least one active Explore product before buying a Parcours or Offres product. For every new purchase, earnings are credited after each full 24-hour period from purchase. Earlier purchases keep their original terms.", "تُعد Explore الفئة الأساسية المطلوبة. تستمر كل منتجات Explore لمدة 150 يومًا. يجب امتلاك منتج Explore نشط واحد على الأقل قبل شراء Parcours أو Offres. لكل عملية شراء جديدة، تُضاف الأرباح بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء. وتحتفظ المشتريات السابقة بشروطها الأصلية.", "Explore 是必需的入门系列，每个 Explore 产品为期 150 天。购买 Parcours 或 Offres 前，必须至少拥有一个有效的 Explore 产品。每笔新购买的收益自购买起每满 24 小时入账。此前的购买保留原有条款。"],
  ["- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Pour les nouveaux achats, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l'achat\n- Les achats antérieurs gardent leurs conditions de crédit", "- Each product shows its price, duration, and earnings before purchase\n- New purchases receive earnings automatically after each full 24-hour period from purchase\n- Earlier purchases keep their original payout terms", "- يعرض كل منتج سعره ومدته وأرباحه قبل الشراء\n- تُضاف أرباح المشتريات الجديدة تلقائيًا بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء\n- تحتفظ المشتريات السابقة بشروط الدفع الأصلية", "- 每件产品在购买前都会显示价格、周期和收益\n- 新购买的收益自购买起每满 24 小时自动入账\n- 此前的购买保留原有结算条款"],
  ["- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Les gains des nouveaux achats sont collectables sur la page Revenus après chaque période complète de 24 h\n- Les montants non collectés s'accumulent; les achats antérieurs gardent leurs conditions", "- Each product shows its price, duration, and earnings before purchase\n- Earnings from new purchases can be collected on the Earnings page after each full 24-hour period\n- Uncollected amounts accumulate; earlier purchases keep their terms", "- يعرض كل منتج سعره ومدته وأرباحه قبل الشراء\n- يمكن تحصيل أرباح المشتريات الجديدة من صفحة الأرباح بعد كل فترة كاملة مدتها 24 ساعة\n- تتراكم المبالغ غير المحصلة؛ وتحتفظ المشتريات السابقة بشروطها", "- 每件产品在购买前都会显示价格、周期和收益\n- 新购买的收益每满 24 小时后可在“收益”页面领取\n- 未领取的金额会累积；此前的购买保留原有条款"],
  ["🔥 Nouvel achat : gains crédités automatiquement après chaque période complète de 24 h à compter de l’achat.", "🔥 New purchases: earnings are automatically credited after each full 24-hour period from purchase.", "🔥 المشتريات الجديدة: تُضاف الأرباح تلقائيًا بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء.", "🔥 新购买：收益自购买起每满 24 小时自动入账。"],
  ["🔥 Nouvel achat : collectez vos gains sur la page Revenus après chaque période complète de 24 h.", "🔥 New purchases: collect your earnings on the Earnings page after each full 24-hour period.", "🔥 المشتريات الجديدة: حصّل أرباحك من صفحة الأرباح بعد كل فترة كاملة مدتها 24 ساعة.", "🔥 新购买：每满 24 小时后，请在“收益”页面领取收益。"],
  ["🔥 Explore : gains après chaque période complète de 24 h; Parcours et Offres : gains en fin de cycle", "🔥 Explore: earnings after each full 24-hour period; Parcours and Offres: earnings at cycle end", "🔥 أرباح Explore بعد كل فترة كاملة مدتها 24 ساعة؛ وأرباح Parcours وOffres عند نهاية الدورة", "🔥 Explore 收益在每个完整的 24 小时后入账；Parcours 和 Offres 收益在周期结束时入账"],
  ["Explore : les gains sont crédités automatiquement après chaque période complète de 24 h. Parcours et Offres : les gains sont crédités à la fin du cycle.", "Explore earnings are automatically credited after each full 24-hour period. Parcours and Offres earnings are credited at the end of the cycle.", "تُضاف أرباح Explore تلقائيًا بعد كل فترة كاملة مدتها 24 ساعة. وتُضاف أرباح Parcours وOffres عند نهاية الدورة.", "Explore 收益在每个完整的 24 小时后自动入账；Parcours 和 Offres 收益在周期结束时入账。"],
  ["Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Pour tout nouvel achat, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h à compter de l’achat. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.", "Explore is the required entry range. Each Explore product lasts 150 days. You must own at least one active Explore product before buying a Parcours or Offres product. Earnings from each new purchase become collectible on the Earnings page after each full 24-hour period from purchase. Uncollected amounts accumulate; earlier purchases keep their terms.", "تُعد Explore الفئة الأساسية المطلوبة. تستمر كل منتجات Explore لمدة 150 يومًا. يجب امتلاك منتج Explore نشط واحد على الأقل قبل شراء Parcours أو Offres. تصبح أرباح كل عملية شراء جديدة قابلة للتحصيل من صفحة الأرباح بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء. وتتراكم المبالغ غير المحصلة؛ وتحتفظ المشتريات السابقة بشروطها.", "Explore 是必需的入门系列，每个 Explore 产品为期 150 天。购买 Parcours 或 Offres 前，必须至少拥有一个有效的 Explore 产品。每笔新购买的收益自购买起每满 24 小时后可在“收益”页面领取。未领取的金额会累积；此前的购买保留原有条款。"],
  ["🔥 Explore : gains crédités toutes les 24 h; Parcours et Offres : en fin de cycle", "🔥 Explore earnings credited every 24 hours; Parcours and Offres at cycle end", "🔥 تُضاف أرباح Explore كل 24 ساعة؛ وأرباح Parcours وOffres عند نهاية الدورة", "🔥 Explore 收益每 24 小时入账；Parcours 和 Offres 收益在周期结束时入账"],
  ["Explore : gains crédités après chaque période complète de 24 h; Parcours et Offres : gains crédités à la fin du cycle.", "Explore earnings are credited after each full 24-hour period; Parcours and Offres earnings are credited at the end of the cycle.", "تُضاف أرباح Explore بعد كل فترة كاملة مدتها 24 ساعة؛ وتُضاف أرباح Parcours وOffres عند نهاية الدورة.", "Explore 收益在每个完整的 24 小时后入账；Parcours 和 Offres 收益在周期结束时入账。"],
  ["Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Les gains Explore sont crédités sur le solde des gains après chaque période complète de 24 heures suivant l’achat, sans versement supplémentaire à la fin du cycle. Consultez chaque fiche pour connaître son prix et les revenus annoncés.", "Explore is the required entry range. Each Explore product lasts 150 days. You must own at least one active Explore product before buying a Parcours or Offres product. Explore earnings are credited to your earnings balance after each full 24-hour period from purchase, with no additional payout at the end of the cycle. Check each product card for its price and stated earnings.", "تُعد Explore الفئة الأساسية المطلوبة. تستمر كل منتجات Explore لمدة 150 يومًا. يجب أن تمتلك منتج Explore نشطًا واحدًا على الأقل قبل شراء منتج Parcours أو Offres. تُضاف أرباح Explore إلى رصيد الأرباح بعد كل فترة كاملة مدتها 24 ساعة من وقت الشراء، ولا تُدفع مرة أخرى عند نهاية الدورة. راجع بطاقة كل منتج لمعرفة السعر والأرباح المعلنة.", "Explore 是必需的入门系列。每个 Explore 产品的期限为 150 天。购买 Parcours 或 Offres 产品前，必须至少拥有一个有效的 Explore 产品。Explore 收益从购买起每满 24 小时计入收益余额，周期结束时不再额外支付。请查看各产品卡片了解价格和所列收益。"],
  ["Explore : les gains sont crédités automatiquement après chaque période complète de 24 h. Parcours et Offres : les gains sont crédités à la fin du cycle.", "Explore earnings are automatically credited after each full 24-hour period. Parcours and Offres earnings are credited at the end of the cycle.", "تُضاف أرباح Explore تلقائيًا بعد كل فترة كاملة مدتها 24 ساعة. وتُضاف أرباح Parcours وOffres عند نهاية الدورة.", "Explore 收益在每个完整的 24 小时后自动入账；Parcours 和 Offres 收益在周期结束时入账。"],
  ["- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Explore : gains après chaque période complète de 24 h; Parcours et Offres : gains à la fin du cycle\n- Consultez les conditions du produit avant de confirmer", "- Each product shows its price, duration, and earnings before purchase\n- Explore earnings are credited after each full 24-hour period; Parcours and Offres earnings are credited at cycle end\n- Review the product terms before confirming", "- يعرض كل منتج سعره ومدته وأرباحه قبل الشراء\n- تُضاف أرباح Explore بعد كل فترة كاملة مدتها 24 ساعة؛ وتُضاف أرباح Parcours وOffres عند نهاية الدورة\n- راجع شروط المنتج قبل التأكيد", "- 每件产品在购买前都会显示价格、周期和收益\n- Explore 收益在每个完整的 24 小时后入账；Parcours 和 Offres 收益在周期结束时入账\n- 确认前请查看产品条款"],
];

const STATIC_UI_LOOKUP = new Map<string, StaticTranslationRow>();
STATIC_UI_TRANSLATIONS.forEach((row) => row.forEach((value) => STATIC_UI_LOOKUP.set(value, row)));

const DEPOSIT_PAGE_STATIC_TRANSLATIONS: StaticTranslationRow[] = [
  ["Axiom · DÉPÔT", "Axiom · DEPOSIT", "Axiom · إيداع", "Axiom · 充值"],
  ["Retour à la sélection des moyens de paiement", "Back to currency selection", "العودة إلى اختيار وسيلة الدفع", "返回选择支付方式"],
  ["Retour à la saisie du montant", "Back to deposit amount", "العودة إلى إدخال مبلغ الإيداع", "返回输入充值金额"],
  ["Retour aux moyens de dépôt", "Back to deposit methods", "العودة إلى وسائل الإيداع", "返回充值方式"],
  ["Envoyer le paiement", "Send payment", "إرسال الدفعة", "发送付款"],
  ["Montant exact à envoyer", "Amount to send", "المبلغ الدقيق المراد إرساله", "需发送的准确金额"],
  ["Paiement sécurisé", "Secure payment", "دفع آمن", "安全支付"],
  ["Scannez pour payer", "Scan to pay", "امسح للدفع", "扫码支付"],
  ["Scannez ce code QR avec votre portefeuille.", "Use your wallet app to scan this QR code.", "امسح رمز QR باستخدام تطبيق محفظتك.", "使用钱包应用扫描此二维码。"],
  ["Code QR de paiement", "Payment QR code", "رمز QR للدفع", "付款二维码"],
  ["Adresse de paiement", "Payment address", "عنوان الدفع", "付款地址"],
  ["Obligatoire", "Required", "مطلوب", "必填"],
  ["Copier l’adresse", "Copy address", "نسخ العنوان", "复制地址"],
  ["Mémo / tag", "Memo / tag", "مذكرة / وسم", "备注 / 标签"],
  ["Copier le mémo ou le tag", "Copy memo or tag", "نسخ المذكرة أو الوسم", "复制备注或标签"],
  ["Mémo copié", "Memo copied", "تم نسخ المذكرة", "备注已复制"],
  ["Copier mon ID membre", "Copy my member ID", "نسخ رقم العضوية", "复制我的会员编号"],
  ["ID membre copié", "Member ID copied", "تم نسخ رقم العضوية", "会员编号已复制"],
  ["Vérifiez avant d’envoyer", "Double-check before sending", "تحقق جيدًا قبل الإرسال", "发送前请仔细核对"],
  ["N’envoyez que", "Only send", "أرسل فقط", "仅发送"],
  ["sur le réseau correspondant. Un autre réseau peut entraîner la perte définitive de vos fonds.", "through the matching network. Another network can permanently lose your funds.", "عبر الشبكة المطابقة. قد يؤدي استخدام شبكة أخرى إلى فقدان أموالك نهائيًا.", "并确保网络完全匹配。使用其他网络可能导致资金永久丢失。"],
  ["Votre dépôt sera crédité automatiquement après confirmation de la transaction par le réseau. Gardez cette page ouverte jusqu’à la fin du paiement.", "Your deposit will be credited automatically after the network confirms the transaction. Keep this page open until the payment is complete.", "سيُضاف إيداعك تلقائيًا بعد تأكيد الشبكة للمعاملة. أبقِ هذه الصفحة مفتوحة حتى اكتمال الدفع.", "网络确认交易后，您的存款将自动入账。请保持此页面打开，直到付款完成。"],
  ["Choisissez un moyen de dépôt", "Choose a deposit method", "اختر وسيلة إيداع", "选择充值方式"],
  ["Étape 2 sur 2", "Step 2 of 2", "الخطوة 2 من 2", "第 2 步，共 2 步"],
  ["Choisissez comment effectuer votre recharge", "Select how to deposit", "اختر طريقة الإيداع", "选择充值方式"],
  ["Choisissez USDT sur le réseau BEP20.", "Choose USDT on the BEP20 network.", "اختر USDT على شبكة BEP20.", "请选择 BEP20 网络上的 USDT。"],
  ["Payez avec un opérateur Mobile Money disponible dans votre pays.", "Pay using an available mobile operator in your country.", "ادفع باستخدام مشغل Mobile Money متاح في بلدك.", "使用您所在国家/地区可用的 Mobile Money 运营商付款。"],
  ["Générez une adresse de dépôt sur le réseau BEP20.", "Generate a deposit address for the BEP20 network.", "أنشئ عنوان إيداع على شبكة BEP20.", "生成 BEP20 网络的充值地址。"],
  ["Payer avec USDT BEP20", "Pay with USDT BEP20", "الدفع باستخدام USDT BEP20", "使用 USDT BEP20 付款"],
  ["Choisissez un opérateur Mobile Money", "Choose a mobile operator", "اختر مشغل Mobile Money", "选择 Mobile Money 运营商"],
  ["Les opérateurs disponibles sont configurés pour", "Available operators are configured for", "تم إعداد المشغلين المتاحين لـ", "可用运营商适用于"],
  ["le pays sélectionné", "the selected country", "البلد المحدد", "所选国家/地区"],
  ["Chargement des opérateurs…", "Loading operators…", "جارٍ تحميل المشغلين…", "正在加载运营商…"],
  ["Impossible de charger les opérateurs disponibles. Réessayez.", "Could not load the available operators. Please try again.", "تعذر تحميل المشغلين المتاحين. يرجى المحاولة مرة أخرى.", "无法加载可用运营商，请重试。"],
  ["Aucun numéro Mobile Money actif n’est configuré pour", "No active Mobile Money number is configured for", "لا يوجد رقم Mobile Money نشط مُعدّ لـ", "尚未为以下地区配置可用的 Mobile Money 号码："],
  ["ce pays", "this country", "هذا البلد", "此国家/地区"],
  ["pour le moment.", "yet.", "في الوقت الحالي.", "。"],
  ["Envoyer le paiement à", "Send payment to", "إرسال الدفعة إلى", "付款至"],
  ["Titulaire du compte :", "Account holder:", "صاحب الحساب:", "账户持有人："],
  ["Envoyez exactement", "Send exactly", "أرسل بالضبط", "请准确发送"],
  [", puis indiquez la référence de transaction ci-dessous.", ", then submit the transaction reference below.", "، ثم أدخل مرجع المعاملة أدناه.", "，然后在下方填写交易参考号。"],
  ["Nom utilisé pour le paiement", "Name used for payment", "الاسم المستخدم للدفع", "付款人姓名"],
  ["Votre numéro de téléphone de paiement", "Your payment phone number", "رقم الهاتف المستخدم للدفع", "付款电话号码"],
  ["Référence de transaction", "Transaction reference", "مرجع المعاملة", "交易参考号"],
  ["Référence indiquée sur votre reçu de paiement", "Reference from your payment receipt", "المرجع الموجود في إيصال الدفع", "付款凭证上的参考号"],
  ["Ajouter une capture du paiement (facultatif)", "Add payment screenshot (optional)", "إضافة لقطة شاشة للدفع (اختياري)", "添加付款截图（可选）"],
  ["J’ai payé — envoyer pour vérification", "I have paid — submit for review", "لقد دفعت — أرسل للمراجعة", "我已付款 — 提交审核"],
  ["Choisissez une devise et un réseau USDT.", "Choose a USDT currency and network.", "اختر عملة وشبكة USDT.", "请选择 USDT 币种和网络。"],
  ["Chargement des pays Mobile Money disponibles…", "Loading available Mobile Money countries…", "جارٍ تحميل بلدان Mobile Money المتاحة…", "正在加载可用的 Mobile Money 国家/地区…"],
  ["Impossible de charger les canaux de dépôt. Réessayez.", "Could not load deposit channels. Please try again.", "تعذر تحميل قنوات الإيداع. يرجى المحاولة مرة أخرى.", "无法加载充值渠道，请重试。"],
  ["Aucun pays Mobile Money n’est encore configuré.", "No Mobile Money country is configured yet.", "لم يتم إعداد أي بلد لخدمة Mobile Money بعد.", "尚未配置任何 Mobile Money 国家/地区。"],
  ["Paiement non reçu ? Cliquez ici", "Payment delayed? Click here", "تأخر وصول الدفعة؟ اضغط هنا", "付款延迟？点击此处"],
  ["Moyen de recharge", "Deposit method", "وسيلة الإيداع", "充值方式"],
  ["Payer", "Pay", "ادفع", "付款"],
  ["Paiement indisponible", "Payment unavailable", "الدفع غير متاح", "付款暂不可用"],
  ["Impossible de créer le paiement crypto.", "The crypto payment could not be created.", "تعذر إنشاء دفعة العملة الرقمية.", "无法创建加密货币付款。"],
  ["Retour à l’accueil", "Back to home", "العودة إلى الرئيسية", "返回首页"],
  ["Historique des dépôts", "Deposit history", "سجل الإيداعات", "充值记录"],
  ["Capture de paiement sélectionnée", "Selected payment screenshot", "لقطة الدفع المحددة", "已选付款截图"],
  ["Copier le montant à payer", "Copy payment amount", "نسخ مبلغ الدفع", "复制应付金额"],
  ["Montant copié", "Amount copied", "تم نسخ المبلغ", "金额已复制"],
];
DEPOSIT_PAGE_STATIC_TRANSLATIONS.forEach((row) => row.forEach((value) => STATIC_UI_LOOKUP.set(value, row)));

const WITHDRAWAL_PROOF_STATIC_TRANSLATIONS: StaticTranslationRow[] = [
  ["Axiom · COMMUNAUTÉ", "Axiom · COMMUNITY", "Axiom · المجتمع", "Axiom · 社区"],
  ["Preuves de retrait", "Withdrawal proofs", "إثباتات السحب", "提现证明"],
  ["Partager une preuve", "Share a proof", "شارك إثباتًا", "分享凭证"],
  ["Montrez votre retrait à la communauté", "Show your withdrawal to the community", "اعرض عملية السحب على المجتمع", "向社区展示您的提现"],
  ["VOTRE CONTRIBUTION", "YOUR CONTRIBUTION", "مساهمتك", "您的分享"],
  ["Ajouter une preuve", "Add a proof", "إضافة إثبات", "添加凭证"],
  ["Votre message", "Your message", "رسالتك", "您的留言"],
  ["Racontez brièvement votre expérience de retrait…", "Briefly describe your withdrawal experience…", "اكتب باختصار عن تجربة السحب…", "简要分享您的提现体验…"],
  ["Image prête", "Image ready", "الصورة جاهزة", "图片已就绪"],
  ["Capture 1", "Screenshot 1", "لقطة الشاشة 1", "截图 1"],
  ["Capture 2", "Screenshot 2", "لقطة الشاشة 2", "截图 2"],
  ["Aperçu de la preuve sélectionnée", "Preview of the selected proof", "معاينة الإثبات المحدد", "所选凭证预览"],
  ["Ajouter une capture", "Add a screenshot", "إضافة لقطة شاشة", "添加截图"],
  ["Ajouter une autre capture", "Add another screenshot", "إضافة لقطة شاشة أخرى", "添加另一张截图"],
  ["Supprimer cette capture", "Remove this screenshot", "إزالة لقطة الشاشة هذه", "移除此截图"],
  ["PNG, JPEG ou WebP · 5 Mo maximum", "PNG, JPEG, or WebP · 5 MB maximum", "PNG أو JPEG أو WebP · بحد أقصى 5 ميغابايت", "PNG、JPEG 或 WebP · 最大 5 MB"],
  ["Maximum 2 captures par partage.", "Maximum 2 screenshots per share.", "بحد أقصى لقطتي شاشة لكل مشاركة.", "每次分享最多 2 张截图。"],
  ["Maximum de captures atteint", "Screenshot limit reached", "تم بلوغ الحد الأقصى لقطات الشاشة", "已达到截图数量上限"],
  ["Votre preuve ne sera visible par les autres membres qu’après validation par l’administration.", "Other members will only see your proof after the administration approves it.", "لن يظهر إثباتك للأعضاء الآخرين إلا بعد موافقة الإدارة.", "管理员批准后，其他成员才能看到您的凭证。"],
  ["Envoyer pour vérification", "Submit for review", "إرسال للمراجعة", "提交审核"],
  ["Envoi en cours…", "Sending…", "جارٍ الإرسال…", "正在发送…"],
  ["RETOURS DE LA COMMUNAUTÉ", "COMMUNITY SHARES", "مشاركات المجتمع", "社区分享"],
  ["Retraits vérifiés", "Verified withdrawals", "عمليات سحب موثقة", "已核实的提现"],
  ["Chargement des preuves", "Loading proofs", "جارٍ تحميل الإثباتات", "正在加载凭证"],
  ["Le fil ne peut pas être chargé", "The feed could not be loaded", "تعذر تحميل المنشورات", "无法加载动态"],
  ["Vérifiez votre connexion puis réessayez.", "Check your connection and try again.", "تحقق من اتصالك ثم أعد المحاولة.", "请检查网络连接后重试。"],
  ["Réessayer", "Try again", "أعد المحاولة", "重试"],
  ["Les premières preuves arrivent bientôt", "The first proofs will appear soon", "ستظهر أولى الإثباتات قريبًا", "首批凭证即将发布"],
  ["Vous pouvez aider la communauté en partageant votre expérience de retrait.", "Help the community by sharing your withdrawal experience.", "يمكنك مساعدة المجتمع بمشاركة تجربة السحب الخاصة بك.", "分享您的提现体验，帮助社区成员。"],
  ["Partager la première preuve", "Share the first proof", "شارك أول إثبات", "分享第一份凭证"],
  ["Vérifié", "Verified", "تم التحقق", "已核实"],
  ["Capture de retrait partagée", "Shared withdrawal screenshot", "لقطة شاشة لعملية سحب تمت مشاركتها", "分享的提现截图"],
  ["Capture de retrait", "Withdrawal screenshot", "لقطة شاشة للسحب", "提现截图"],
  ["Agrandir", "Enlarge", "تكبير", "放大"],
  ["Appuyez sur Échap ou sur le fond sombre pour fermer.", "Press Escape or click the dark backdrop to close.", "اضغط على مفتاح Escape أو انقر على الخلفية الداكنة للإغلاق.", "按 Esc 键或点击深色背景关闭。"],
  ["Montant indicatif (non crédité)", "Indicative amount (not credited)", "مبلغ إرشادي (غير مُضاف)", "参考金额（未入账）"],
  ["Retour à l’accueil", "Back to home", "العودة إلى الرئيسية", "返回首页"],
  ["Preuve envoyée", "Proof submitted", "تم إرسال الإثبات", "凭证已提交"],
  ["Elle sera visible par les autres membres après validation par l’administration.", "Other members will see it after the administration approves it.", "سيتمكن الأعضاء الآخرون من رؤيتها بعد موافقة الإدارة.", "管理员批准后，其他成员即可查看。"],
  ["Envoi impossible", "Could not submit", "تعذر الإرسال", "提交失败"],
  ["L’envoi a échoué. Vérifiez votre connexion puis réessayez.", "Submission failed. Check your connection and try again.", "فشل الإرسال. تحقق من اتصالك ثم أعد المحاولة.", "提交失败。请检查网络连接后重试。"],
  ["Informations manquantes", "Missing information", "معلومات ناقصة", "信息不完整"],
  ["Ajoutez un message et au moins une capture de votre retrait.", "Add a message and at least one screenshot of your withdrawal.", "أضف رسالة ولقطة شاشة واحدة على الأقل لعملية السحب.", "请添加留言和至少一张提现截图。"],
  ["Format non pris en charge", "Unsupported format", "تنسيق غير مدعوم", "不支持的格式"],
  ["Choisissez une image PNG, JPEG ou WebP.", "Choose a PNG, JPEG, or WebP image.", "اختر صورة بصيغة PNG أو JPEG أو WebP.", "请选择 PNG、JPEG 或 WebP 图片。"],
  ["Image trop volumineuse", "Image is too large", "الصورة كبيرة جدًا", "图片过大"],
  ["La preuve doit faire 5 Mo ou moins.", "The proof must be 5 MB or smaller.", "يجب ألا يتجاوز حجم الإثبات 5 ميغابايت.", "凭证大小不得超过 5 MB。"],
  ["Image illisible", "Image could not be read", "تعذرت قراءة الصورة", "无法读取图片"],
  ["Impossible de lire cette image. Réessayez avec un autre fichier.", "This image could not be read. Try another file.", "تعذرت قراءة الصورة. جرّب ملفًا آخر.", "无法读取此图片。请换一个文件重试。"],
  ["Filtrer les preuves", "Filter proofs", "تصفية الإثباتات", "筛选凭证"],
  ["Actualiser la liste", "Refresh the list", "تحديث القائمة", "刷新列表"],
  ["En attente", "Pending", "قيد الانتظار", "待审核"],
  ["Approuvées", "Approved", "تمت الموافقة", "已批准"],
  ["Preuve approuvée", "Proof approved", "تمت الموافقة على الإثبات", "凭证已批准"],
  ["Prime réellement créditée :", "Actual bonus credited:", "المكافأة الفعلية المضافة:", "实际入账奖励："],
  ["Montant indicatif public :", "Public indicative amount:", "المبلغ الإرشادي العام:", "公开参考金额："],
  ["Rejetées", "Rejected", "مرفوضة", "已拒绝"],
  ["Toutes", "All", "الكل", "全部"],
  ["Vérifiez chaque capture avant publication dans le fil des membres.", "Review each screenshot before publishing it to the member feed.", "راجع كل لقطة شاشة قبل نشرها في موجز الأعضاء.", "发布到成员动态前，请先审核每张截图。"],
  ["Montants de la preuve", "Proof amounts", "مبالغ الإثبات", "凭证金额"],
  ["La prime réelle est créditée au membre. Le montant indicatif est séparé, affiché comme non crédité et ne modifie pas son solde.", "The actual bonus is credited to the member. The indicative amount is separate, labeled as not credited, and does not change the member’s balance.", "تُضاف المكافأة الفعلية إلى رصيد العضو. المبلغ الإرشادي منفصل وموسوم بأنه غير مُضاف ولا يغيّر الرصيد.", "实际奖励会记入成员账户。参考金额单独显示为未入账，不会改变余额。"],
  ["Aucune preuve dans cette sélection", "No proofs in this selection", "لا توجد إثباتات في هذا الاختيار", "此筛选条件下没有凭证"],
  ["Les nouvelles soumissions apparaîtront ici pour examen.", "New submissions will appear here for review.", "ستظهر الطلبات الجديدة هنا للمراجعة.", "新的提交会显示在这里供审核。"],
  ["Impossible de charger les preuves.", "Could not load the proofs.", "تعذر تحميل الإثباتات.", "无法加载凭证。"],
  ["Envoyée le", "Submitted on", "أُرسلت في", "提交于"],
  ["Capture de preuve de retrait", "Withdrawal proof screenshot", "لقطة شاشة لإثبات السحب", "提现凭证截图"],
  ["Agrandir la capture", "Enlarge screenshot", "تكبير لقطة الشاشة", "放大截图"],
  ["Télécharger la capture", "Download screenshot", "تنزيل لقطة الشاشة", "下载截图"],
  ["Supprimer la preuve de retrait ?", "Delete withdrawal proof?", "حذف إثبات السحب؟", "删除提现凭证？"],
  ["La preuve et ses captures seront supprimées définitivement. Une prime déjà créditée restera dans le solde du membre et dans son historique financier.", "The proof and its screenshots will be permanently deleted. Any bonus already credited will remain in the member’s balance and financial history.", "سيُحذف الإثبات ولقطاته نهائيًا. ستبقى أي مكافأة أُضيفت بالفعل في رصيد العضو وسجله المالي.", "凭证及其截图将被永久删除。已入账的奖励仍会保留在成员余额和财务记录中。"],
  ["Preuve supprimée", "Proof deleted", "تم حذف الإثبات", "已删除凭证"],
  ["La preuve a été retirée. Le solde et l’historique financier restent inchangés.", "The proof was removed. The balance and financial history are unchanged.", "تمت إزالة الإثبات. سيبقى الرصيد والسجل المالي دون تغيير.", "凭证已删除。余额和财务记录保持不变。"],
  ["La preuve n’a pas été supprimée. Actualisez la liste et réessayez.", "The proof was not deleted. Refresh the list and try again.", "لم يُحذف الإثبات. حدّث القائمة ثم أعد المحاولة.", "未能删除凭证。请刷新列表后重试。"],
  ["Prime réellement créditée (USDT)", "Actual bonus credited (USDT)", "المكافأة الفعلية المضافة (USDT)", "实际入账奖励 (USDT)"],
  ["Montant indicatif public (USDT)", "Public indicative amount (USDT)", "المبلغ الإرشادي العام (USDT)", "公开参考金额 (USDT)"],
  ["Saisissez un montant compris entre 0 et 100 000 USDT, avec 8 décimales maximum.", "Enter an amount from 0 to 100,000 USDT, with up to 8 decimal places.", "أدخل مبلغًا من 0 إلى 100,000 USDT وبحد أقصى 8 منازل عشرية.", "请输入 0 至 100,000 USDT，最多 8 位小数。"],
  ["Montant invalide", "Invalid amount", "مبلغ غير صالح", "金额无效"],
  ["Approuver", "Approve", "موافقة", "批准"],
  ["Rejeter", "Reject", "رفض", "拒绝"],
  ["Décision enregistrée", "Decision saved", "تم حفظ القرار", "决定已保存"],
  ["La liste des preuves a été actualisée.", "The proof list has been updated.", "تم تحديث قائمة الإثباتات.", "凭证列表已更新。"],
  ["Action impossible", "Action failed", "تعذر تنفيذ الإجراء", "操作失败"],
  ["La décision n’a pas été enregistrée. Actualisez la liste et réessayez.", "The decision was not saved. Refresh the list and try again.", "لم يتم حفظ القرار. حدّث القائمة ثم أعد المحاولة.", "未能保存决定。请刷新列表后重试。"],
  ["Preuve rejetée", "Proof rejected", "تم رفض الإثبات", "凭证已拒绝"],
  ["Traitée le", "Reviewed on", "تمت المراجعة في", "审核于"],
  ["Capture de preuve", "Proof screenshot", "لقطة شاشة للإثبات", "凭证截图"],
  ["Fermer la capture", "Close screenshot", "إغلاق لقطة الشاشة", "关闭截图"],
  ["Fermer le formulaire", "Close the form", "إغلاق النموذج", "关闭表单"],
  ["Approuvée", "Approved", "تمت الموافقة", "已批准"],
  ["Rejetée", "Rejected", "مرفوضة", "已拒绝"],
];
WITHDRAWAL_PROOF_STATIC_TRANSLATIONS.forEach((row) => row.forEach((value) => STATIC_UI_LOOKUP.set(value, row)));

// Catalog-backed labels can also be rendered directly by older JSX screens.
// Register every catalog value so changing language translates those labels
// in both directions instead of only translating the original French source.
Object.keys(fr).forEach((key) => {
  const translationKey = key as keyof Translations;
  const row: StaticTranslationRow = [
    fr[translationKey],
    en[translationKey],
    I18N_CATALOG.ar[translationKey],
    I18N_CATALOG.zh[translationKey],
  ];
  row.forEach((value) => STATIC_UI_LOOKUP.set(value, row));
});

function getStaticTranslation(source: string, lang: Lang) {
  const row = STATIC_UI_LOOKUP.get(source);
  if (!row) return lang === "en" ? translateLegacyFrenchToEnglish(source) : source;
  return row[lang === "fr" ? 0 : lang === "en" ? 1 : lang === "ar" ? 2 : 3];
}

type RenderedValue = { source: string; rendered: string };
const translatedTextNodes = new WeakMap<Text, RenderedValue>();
const translatedAttributes = new WeakMap<Element, Map<string, RenderedValue>>();
const TRANSLATABLE_ATTRIBUTES = ["aria-label", "placeholder", "title", "alt"];

function translateStaticTextNode(node: Text, lang: Lang) {
  const current = node.nodeValue || "";
  const prior = translatedTextNodes.get(node);
  const source = prior && current === prior.rendered ? prior.source : current;
  const leading = source.match(/^\s*/)?.[0] || "";
  const trailing = source.match(/\s*$/)?.[0] || "";
  const translated = `${leading}${getStaticTranslation(source.trim(), lang)}${trailing}`;
  translatedTextNodes.set(node, { source, rendered: translated });
  if (current !== translated) node.nodeValue = translated;
}

function translateStaticAttributes(element: Element, lang: Lang) {
  if (element.closest("[data-no-static-translation]")) return;
  const records = translatedAttributes.get(element) || new Map<string, RenderedValue>();
  TRANSLATABLE_ATTRIBUTES.forEach((attribute) => {
    const current = element.getAttribute(attribute);
    if (!current) return;
    const prior = records.get(attribute);
    const source = prior && current === prior.rendered ? prior.source : current;
    const translated = getStaticTranslation(source, lang);
    records.set(attribute, { source, rendered: translated });
    if (current !== translated) element.setAttribute(attribute, translated);
  });
  translatedAttributes.set(element, records);
}

function shouldSkipStaticTranslation(node: Node) {
  const parent = node.parentElement;
  return !parent ||
    ["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "OPTION", "CODE", "PRE"].includes(parent.tagName) ||
    Boolean(parent.closest("[data-no-static-translation]"));
}

function StaticTranslationLayer({ lang }: { lang: Lang }) {
  useEffect(() => {
    const root = document.body;
    if (!root) return;

    const translateSubtree = (start: Node) => {
      if (start.nodeType === Node.TEXT_NODE) {
        if (!shouldSkipStaticTranslation(start)) translateStaticTextNode(start as Text, lang);
        return;
      }
      if (start.nodeType !== Node.ELEMENT_NODE) return;
      const element = start as Element;
      if (element.closest("[data-no-static-translation]")) return;
      translateStaticAttributes(element, lang);
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let textNode: Node | null;
      while ((textNode = walker.nextNode())) {
        if (!shouldSkipStaticTranslation(textNode)) translateStaticTextNode(textNode as Text, lang);
      }
      element.querySelectorAll("*").forEach((child) => translateStaticAttributes(child, lang));
    };

    translateSubtree(root);
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "characterData") translateSubtree(mutation.target);
        if (mutation.type === "attributes") translateSubtree(mutation.target);
        mutation.addedNodes.forEach((node) => translateSubtree(node));
      });
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TRANSLATABLE_ATTRIBUTES });
    return () => observer.disconnect();
  }, [lang]);

  return null;
}

// ── Context ──────────────────────────────────────────────────────────────────

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Translations;
}

const I18nContext = createContext<I18nCtx>({
  lang: "en",
  setLang: () => {},
  t: I18N_CATALOG.en,
});

// Start every existing browser session in English after the interface cleanup.
// Users can still choose another language from the picker and that choice is
// persisted under the new key.
// Keep the stored preference key so existing users retain their language setting.
const STORAGE_KEY = "tgood_lang_v2";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
      return saved && LANGUAGES.some((language) => language.code === saved) ? saved : "en";
    } catch {
      return "en";
    }
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch {}
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t: I18N_CATALOG[lang] }}>
      <StaticTranslationLayer lang={lang} />
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
