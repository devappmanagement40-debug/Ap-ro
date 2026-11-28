import type { Lang } from "@/lib/i18n";

export type ProductCardCopy = {
  grade: string;
  daily: string;
  term: string;
  days: string;
  total: string;
  priceLabel: string;
};

export const PRODUCT_CARD_COPY: Record<Lang, ProductCardCopy> = {
  fr: {
    grade: "Grade",
    daily: "Bénéfice quotidien",
    term: "Durée",
    days: "jours",
    total: "Revenu total",
    priceLabel: "Prix",
  },
  en: {
    grade: "Grade",
    daily: "Daily benefit",
    term: "Duration",
    days: "days",
    total: "Total revenue",
    priceLabel: "Price",
  },
  ar: {
    grade: "المستوى",
    daily: "العائد اليومي",
    term: "المدة",
    days: "أيام",
    total: "إجمالي العائد",
    priceLabel: "السعر",
  },
  zh: {
    grade: "等级",
    daily: "每日收益",
    term: "周期",
    days: "天",
    total: "总收益",
    priceLabel: "价格",
  },
};
