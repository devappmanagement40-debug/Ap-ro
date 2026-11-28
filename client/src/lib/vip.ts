export const VIP_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export interface VipLevelConfig {
  level: number;
  label: string;
  description: string;
  advantages: string;
  minInvestment: number | null;
}

/** Historical display labels; rank progression has been retired. */
export const DEFAULT_VIP_CONFIGS: VipLevelConfig[] = [
  {
    level: 0, label: "VIP 0",
    description: "Aucun rang VIP n’est attribué.",
    advantages: "Les produits sont regroupés dans une liste unique.",
    minInvestment: null,
  },
  {
    level: 1, label: "VIP 1",
    description: "Niveau historique réinitialisé.",
    advantages: "Aucun avantage lié à ce niveau.",
    minInvestment: null,
  },
  {
    level: 2, label: "VIP 2",
    description: "Niveau historique réinitialisé.",
    advantages: "Aucun avantage lié à ce niveau.",
    minInvestment: null,
  },
  {
    level: 3, label: "VIP 3",
    description: "Niveau historique réinitialisé.",
    advantages: "Aucun avantage lié à ce niveau.",
    minInvestment: null,
  },
  {
    level: 4, label: "VIP 4",
    description: "Niveau historique réinitialisé.",
    advantages: "Aucun avantage lié à ce niveau.",
    minInvestment: null,
  },
  {
    level: 5, label: "VIP 5",
    description: "Niveau historique réinitialisé.",
    advantages: "Aucun avantage lié à ce niveau.",
    minInvestment: null,
  },
  {
    level: 6, label: "VIP 6",
    description: "Niveau historique réinitialisé.",
    advantages: "Aucun avantage lié à ce niveau.",
    minInvestment: null,
  },
  {
    level: 7, label: "VIP 7",
    description: "Niveau historique réinitialisé.",
    advantages: "Aucun avantage lié à ce niveau.",
    minInvestment: null,
  },
];

/** Couleur / style du badge selon le niveau */
export const VIP_BADGE_STYLE: Record<number, { bg: string; text: string; border: string }> = {
  0: { bg: "rgba(255,255,255,0.15)", text: "#ffffff", border: "rgba(255,255,255,0.3)" },
  1: { bg: "linear-gradient(90deg,#333333,#000000)",  text: "#fff", border: "transparent" },
  2: { bg: "linear-gradient(90deg,#b8860b,#8b6508)",  text: "#fff", border: "transparent" },
  3: { bg: "linear-gradient(90deg,#cd7f32,#a0522d)",  text: "#fff", border: "transparent" },
  4: { bg: "linear-gradient(90deg,#c0c0c0,#808080)",  text: "#fff", border: "transparent" },
  5: { bg: "linear-gradient(90deg,#ffd700,#ffa500)",  text: "#fff", border: "transparent" },
  6: { bg: "linear-gradient(90deg,#00bcd4,#0097a7)",  text: "#fff", border: "transparent" },
  7: { bg: "linear-gradient(90deg,#e91e63,#9c27b0)",  text: "#fff", border: "transparent" },
};
