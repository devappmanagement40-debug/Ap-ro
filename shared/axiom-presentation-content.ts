import { z } from "zod";

export const AXIOM_PRESENTATION_LANGUAGES = ["fr", "en", "ar", "zh"] as const;
export type AxiomPresentationLanguage = (typeof AXIOM_PRESENTATION_LANGUAGES)[number];

export const AXIOM_PRESENTATION_ACCENTS = ["cyan", "lime", "blue"] as const;
export type AxiomPresentationAccent = (typeof AXIOM_PRESENTATION_ACCENTS)[number];

export type AxiomPresentationBlock =
  | { id: string; type: "lead" | "paragraph"; text: string }
  | { id: string; type: "heading"; title: string; accent: AxiomPresentationAccent }
  | { id: string; type: "benefit"; title: string; text: string; accent: AxiomPresentationAccent }
  | { id: string; type: "image"; url: string; caption: string }
  | { id: string; type: "divider" };

export interface AxiomPresentationLanguageContent {
  pageTitle: string;
  blocks: AxiomPresentationBlock[];
}

export type AxiomPresentationContent = Record<
  AxiomPresentationLanguage,
  AxiomPresentationLanguageContent
>;

const presentationId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
const presentationText = z.string().max(6000);
const imageUrl = z.string().regex(/^\/uploads\/image-[a-f0-9]{40}\.(?:jpg|png|webp|gif)$/i);
const accent = z.enum(AXIOM_PRESENTATION_ACCENTS);

const presentationBlockSchema = z.discriminatedUnion("type", [
  z.object({ id: presentationId, type: z.literal("lead"), text: presentationText }).strict(),
  z.object({ id: presentationId, type: z.literal("paragraph"), text: presentationText }).strict(),
  z.object({ id: presentationId, type: z.literal("heading"), title: z.string().max(180), accent }).strict(),
  z.object({
    id: presentationId,
    type: z.literal("benefit"),
    title: z.string().max(180),
    text: presentationText,
    accent,
  }).strict(),
  z.object({
    id: presentationId,
    type: z.literal("image"),
    url: imageUrl.or(z.literal("")),
    caption: z.string().max(300),
  }).strict(),
  z.object({ id: presentationId, type: z.literal("divider") }).strict(),
]);

const languageContentSchema = z.object({
  pageTitle: z.string().trim().min(1).max(120),
  blocks: z.array(presentationBlockSchema).max(80),
}).strict().superRefine((value, context) => {
  const ids = new Set<string>();
  let imageCount = 0;
  value.blocks.forEach((block, index) => {
    if (ids.has(block.id)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Les identifiants de blocs doivent être uniques.",
        path: ["blocks", index, "id"],
      });
    }
    ids.add(block.id);
    if (block.type === "image") imageCount += 1;
  });
  if (imageCount > 20) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "La galerie peut contenir au maximum 20 images.",
      path: ["blocks"],
    });
  }
});

export const axiomPresentationContentSchema = z.object({
  fr: languageContentSchema,
  en: languageContentSchema,
  ar: languageContentSchema,
  zh: languageContentSchema,
}).strict();

export const AXIOM_PRESENTATION: Record<AxiomPresentationLanguage, {
  cardTitle: string;
  pageTitle: string;
  excerpt: string;
  paragraphs: string[];
  openLabel: string;
  backLabel: string;
}> = {
  fr: {
    cardTitle: "Profil de l’entreprise",
    pageTitle: "Profil de l’entreprise",
    excerpt: "Axiom Group réunit les informations et les fonctionnalités de sa plateforme dans un espace simple à parcourir.",
    paragraphs: [
      "Bienvenue sur la plateforme Axiom Group. Cette page présente les informations générales et les fonctionnalités accessibles depuis votre espace.",
      "Parcourez les différentes rubriques pour découvrir les services disponibles et retrouver les informations utiles.",
      "Chaque section vous guide vers les détails liés à ses fonctionnalités. Vous pouvez revenir à l’accueil à tout moment pour poursuivre votre navigation.",
    ],
    openLabel: "Lire la présentation",
    backLabel: "Retour",
  },
  en: {
    cardTitle: "Company profile",
    pageTitle: "Company profile",
    excerpt: "Axiom Group brings the platform’s information and features together in one easy-to-browse space.",
    paragraphs: [
      "Welcome to the Axiom Group platform. This page introduces the general information and features available in your account.",
      "Browse the different sections to discover available services and find useful information.",
      "Each section guides you to details about its features. You can return home at any time to continue browsing.",
    ],
    openLabel: "Read the presentation",
    backLabel: "Back",
  },
  ar: {
    cardTitle: "نبذة عن الشركة",
    pageTitle: "نبذة عن الشركة",
    excerpt: "تجمع أكسيوم جروب معلومات المنصة وميزاتها في مساحة واحدة سهلة التصفح.",
    paragraphs: [
      "مرحبًا بك في منصة أكسيوم جروب. تعرض هذه الصفحة معلومات عامة وميزات متاحة في حسابك.",
      "تصفّح الأقسام المختلفة لاكتشاف الخدمات المتاحة والعثور على المعلومات المفيدة.",
      "يرشدك كل قسم إلى التفاصيل المرتبطة بميزاته. يمكنك العودة إلى الصفحة الرئيسية في أي وقت لمتابعة التصفح.",
    ],
    openLabel: "اقرأ العرض",
    backLabel: "رجوع",
  },
  zh: {
    cardTitle: "企业介绍",
    pageTitle: "企业介绍",
    excerpt: "Axiom Group 将平台信息和功能集中在一个便于浏览的空间中。",
    paragraphs: [
      "欢迎使用 Axiom Group 平台。本页面介绍您账户中可查看的信息和功能。",
      "浏览不同栏目，了解可用服务并查找所需信息。",
      "每个栏目都会提供相应功能的详细信息。您可以随时返回首页继续浏览。",
    ],
    openLabel: "阅读介绍",
    backLabel: "返回",
  },
};

function defaultBlocks(language: AxiomPresentationLanguage): AxiomPresentationBlock[] {
  const paragraphs = AXIOM_PRESENTATION[language].paragraphs;
  return [
    { id: `intro-${language}`, type: "lead", text: paragraphs[0] },
    { id: `body-${language}-1`, type: "paragraph", text: paragraphs[1] },
    { id: `body-${language}-2`, type: "paragraph", text: paragraphs[2] },
  ];
}

export const DEFAULT_AXIOM_PRESENTATION_CONTENT: AxiomPresentationContent = {
  fr: { pageTitle: AXIOM_PRESENTATION.fr.pageTitle, blocks: defaultBlocks("fr") },
  en: { pageTitle: AXIOM_PRESENTATION.en.pageTitle, blocks: defaultBlocks("en") },
  ar: { pageTitle: AXIOM_PRESENTATION.ar.pageTitle, blocks: defaultBlocks("ar") },
  zh: { pageTitle: AXIOM_PRESENTATION.zh.pageTitle, blocks: defaultBlocks("zh") },
};

export function parseAxiomPresentationContent(value: unknown): AxiomPresentationContent {
  let candidate = value;
  if (typeof candidate === "string") {
    try {
      candidate = JSON.parse(candidate);
    } catch {
      return DEFAULT_AXIOM_PRESENTATION_CONTENT;
    }
  }
  const parsed = axiomPresentationContentSchema.safeParse(candidate);
  return parsed.success ? parsed.data : DEFAULT_AXIOM_PRESENTATION_CONTENT;
}
