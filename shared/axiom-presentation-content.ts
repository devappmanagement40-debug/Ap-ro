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
    excerpt: "Découvrez les offres, les collectes toutes les 24 heures, le parrainage à deux niveaux et les outils de votre compte Axiom.",
    paragraphs: [
      "Axiom Group réunit dans une même plateforme l’accès aux offres, le suivi des produits et les outils de votre compte.",
      "Consultez les conditions de chaque offre avant l’achat et retrouvez les informations utiles dans les rubriques de votre espace.",
      "Les règles de collecte et de parrainage sont présentées ci-dessous; les modalités affichées sur la plateforme s’appliquent à chaque opération.",
    ],
    openLabel: "Lire la présentation",
    backLabel: "Retour",
  },
  en: {
    cardTitle: "Company profile",
    pageTitle: "Company profile",
    excerpt: "Learn about available offers, 24-hour collections, the two-level referral program, and Axiom account tools.",
    paragraphs: [
      "Axiom Group brings access to available offers, product tracking, and account tools together in one platform.",
      "Review each offer’s terms before purchasing and find useful information in the sections of your account.",
      "Collection and referral rules are explained below; the terms shown on the platform apply to each transaction.",
    ],
    openLabel: "Read the presentation",
    backLabel: "Back",
  },
  ar: {
    cardTitle: "نبذة عن الشركة",
    pageTitle: "نبذة عن الشركة",
    excerpt: "تعرّف على العروض والتحصيل كل 24 ساعة وبرنامج الإحالة بمستويين وأدوات حساب أكسيوم.",
    paragraphs: [
      "تجمع أكسيوم جروب في منصة واحدة الوصول إلى العروض المتاحة ومتابعة المنتجات وأدوات الحساب.",
      "راجع شروط كل عرض قبل الشراء، واعثر على المعلومات المفيدة ضمن أقسام حسابك.",
      "نشرح أدناه قواعد التحصيل والإحالة؛ وتُطبّق الشروط المعروضة على المنصة على كل عملية.",
    ],
    openLabel: "اقرأ العرض",
    backLabel: "رجوع",
  },
  zh: {
    cardTitle: "企业介绍",
    pageTitle: "企业介绍",
    excerpt: "了解可用产品、每 24 小时领取规则、两级推荐计划和 Axiom 账户功能。",
    paragraphs: [
      "Axiom Group 将可用产品、产品跟踪和账户工具集中在一个平台中。",
      "购买前请查看每项产品的条件，并在账户各栏目中查找所需信息。",
      "下文说明领取和推荐规则；每笔操作均以平台显示的条件为准。",
    ],
    openLabel: "阅读介绍",
    backLabel: "返回",
  },
};

const PROFILE_IMAGES = {
  platform: "/uploads/image-cc11034f28307a9704c6e8600ee03029db50c60c.jpg",
  products: "/uploads/image-4a3e4826ff61477ad2c0459fd7b5a686feff54f8.jpg",
  community: "/uploads/image-1be44395e65627c0276c98bfa0399f45f6220759.jpg",
} as const;

export const DEFAULT_AXIOM_PRESENTATION_CONTENT: AxiomPresentationContent = {
  fr: {
    pageTitle: AXIOM_PRESENTATION.fr.pageTitle,
    blocks: [
      { id: "intro-fr", type: "lead", text: "Axiom Group réunit dans une même plateforme l’accès aux offres, le suivi des produits et les outils de votre compte." },
      { id: "discover-fr", type: "heading", title: "Découvrir la plateforme", accent: "cyan" },
      { id: "discover-copy-fr", type: "paragraph", text: "Depuis votre espace, consultez les offres disponibles, les informations de votre compte et l’activité de votre équipe. Chaque rubrique regroupe les éléments utiles au suivi de vos démarches." },
      { id: "platform-image-fr", type: "image", url: PROFILE_IMAGES.platform, caption: "Illustration de l’accès à la plateforme Axiom — visuel conceptuel, pas une photo d’équipe." },
      { id: "offers-fr", type: "heading", title: "Offres et conditions", accent: "blue" },
      { id: "offers-copy-fr", type: "paragraph", text: "Chaque fiche présente le prix, la durée et les conditions affichées avant l’achat. Vérifiez-les avant de confirmer; les conditions enregistrées au moment de l’achat restent associées à cette acquisition." },
      { id: "collection-fr", type: "benefit", title: "Collecte disponible toutes les 24 heures", text: "Pour les nouveaux achats éligibles au système de collecte, le bouton devient disponible après une période complète de 24 heures. Après une collecte, un nouveau délai de 24 heures commence. Les achats plus anciens conservent leurs modalités d’origine.", accent: "lime" },
      { id: "products-image-fr", type: "image", url: PROFILE_IMAGES.products, caption: "Illustration du suivi d’un produit et du cycle de collecte." },
      { id: "referral-fr", type: "heading", title: "Parrainage à deux niveaux", accent: "cyan" },
      { id: "referral-copy-fr", type: "paragraph", text: "Le programme distingue les niveaux 1 et 2 pour les commissions futures. Les taux et les critères applicables sont ceux configurés sur la plateforme; consultez la rubrique Équipe pour suivre votre réseau." },
      { id: "community-image-fr", type: "image", url: PROFILE_IMAGES.community, caption: "Illustration d’un réseau de parrainage à deux niveaux." },
      { id: "account-fr", type: "heading", title: "Compte, dépôts et retraits", accent: "blue" },
      { id: "account-copy-fr", type: "paragraph", text: "Votre espace rassemble les informations du compte, les soldes et l’historique des opérations. Les options de dépôt et de retrait dépendent des méthodes disponibles. Avant de confirmer un transfert, vérifiez le réseau, l’adresse et les frais affichés." },
      { id: "safety-fr", type: "heading", title: "Sécurité et assistance", accent: "lime" },
      { id: "safety-copy-fr", type: "paragraph", text: "Ne communiquez jamais votre mot de passe ni votre code PIN. Pour toute question, utilisez le lien d’assistance présent dans l’application et vérifiez les consignes avant chaque opération." },
    ],
  },
  en: {
    pageTitle: AXIOM_PRESENTATION.en.pageTitle,
    blocks: [
      { id: "intro-en", type: "lead", text: "Axiom Group brings access to available offers, product tracking, and account tools together in one platform." },
      { id: "discover-en", type: "heading", title: "Explore the platform", accent: "cyan" },
      { id: "discover-copy-en", type: "paragraph", text: "From your account, review available offers, account information, and team activity. Each section brings together the details that help you follow your activity." },
      { id: "platform-image-en", type: "image", url: PROFILE_IMAGES.platform, caption: "Illustration of access to the Axiom platform — conceptual artwork, not a team photograph." },
      { id: "offers-en", type: "heading", title: "Offers and terms", accent: "blue" },
      { id: "offers-copy-en", type: "paragraph", text: "Each product page shows its price, duration, and terms before purchase. Review them before confirming; the terms recorded at purchase remain attached to that purchase." },
      { id: "collection-en", type: "benefit", title: "Collection available every 24 hours", text: "For new purchases eligible for collection, the button becomes available after one complete 24-hour period. A new 24-hour wait begins after each collection. Older purchases keep their original terms.", accent: "lime" },
      { id: "products-image-en", type: "image", url: PROFILE_IMAGES.products, caption: "Illustration of product tracking and the collection cycle." },
      { id: "referral-en", type: "heading", title: "Two-level referrals", accent: "cyan" },
      { id: "referral-copy-en", type: "paragraph", text: "The referral program recognizes levels 1 and 2 for future commissions. Applicable rates and criteria are those configured on the platform; use the Team section to follow your network." },
      { id: "community-image-en", type: "image", url: PROFILE_IMAGES.community, caption: "Illustration of a two-level referral network." },
      { id: "account-en", type: "heading", title: "Account, deposits, and withdrawals", accent: "blue" },
      { id: "account-copy-en", type: "paragraph", text: "Your account brings together profile information, balances, and transaction history. Deposit and withdrawal options depend on the methods available. Before confirming a transfer, check the network, address, and displayed fees." },
      { id: "safety-en", type: "heading", title: "Security and support", accent: "lime" },
      { id: "safety-copy-en", type: "paragraph", text: "Never share your password or PIN. If you need help, use the support link in the app and review the instructions before each transaction." },
    ],
  },
  ar: {
    pageTitle: AXIOM_PRESENTATION.ar.pageTitle,
    blocks: [
      { id: "intro-ar", type: "lead", text: "تجمع أكسيوم جروب في منصة واحدة الوصول إلى العروض المتاحة ومتابعة المنتجات وأدوات الحساب." },
      { id: "discover-ar", type: "heading", title: "اكتشف المنصة", accent: "cyan" },
      { id: "discover-copy-ar", type: "paragraph", text: "من حسابك، يمكنك الاطلاع على العروض المتاحة ومعلومات الحساب ونشاط الفريق. يجمع كل قسم التفاصيل التي تساعدك على متابعة نشاطك." },
      { id: "platform-image-ar", type: "image", url: PROFILE_IMAGES.platform, caption: "رسم توضيحي للوصول إلى منصة أكسيوم — صورة مفاهيمية وليست صورة لفريق العمل." },
      { id: "offers-ar", type: "heading", title: "العروض والشروط", accent: "blue" },
      { id: "offers-copy-ar", type: "paragraph", text: "تعرض صفحة كل منتج السعر والمدة والشروط قبل الشراء. راجعها قبل التأكيد؛ وتبقى الشروط المسجلة وقت الشراء مرتبطة بذلك الشراء." },
      { id: "collection-ar", type: "benefit", title: "التحصيل متاح كل 24 ساعة", text: "بالنسبة إلى المشتريات الجديدة المؤهلة للتحصيل، يصبح الزر متاحًا بعد اكتمال فترة قدرها 24 ساعة. وتبدأ فترة انتظار جديدة مدتها 24 ساعة بعد كل عملية تحصيل. تحتفظ المشتريات الأقدم بشروطها الأصلية.", accent: "lime" },
      { id: "products-image-ar", type: "image", url: PROFILE_IMAGES.products, caption: "رسم توضيحي لمتابعة المنتج ودورة التحصيل." },
      { id: "referral-ar", type: "heading", title: "الإحالة بمستويين", accent: "cyan" },
      { id: "referral-copy-ar", type: "paragraph", text: "يعتمد برنامج الإحالة المستويين الأول والثاني للعمولات المستقبلية. وتُطبق النسب والمعايير المهيأة على المنصة؛ استخدم قسم الفريق لمتابعة شبكتك." },
      { id: "community-image-ar", type: "image", url: PROFILE_IMAGES.community, caption: "رسم توضيحي لشبكة إحالة من مستويين." },
      { id: "account-ar", type: "heading", title: "الحساب والإيداع والسحب", accent: "blue" },
      { id: "account-copy-ar", type: "paragraph", text: "يجمع حسابك معلومات الملف الشخصي والأرصدة وسجل العمليات. وتعتمد خيارات الإيداع والسحب على الطرق المتاحة. قبل تأكيد التحويل، تحقق من الشبكة والعنوان والرسوم المعروضة." },
      { id: "safety-ar", type: "heading", title: "الأمان والدعم", accent: "lime" },
      { id: "safety-copy-ar", type: "paragraph", text: "لا تشارك كلمة المرور أو رمز PIN مطلقًا. إذا احتجت إلى المساعدة، استخدم رابط الدعم في التطبيق وراجع التعليمات قبل كل عملية." },
    ],
  },
  zh: {
    pageTitle: AXIOM_PRESENTATION.zh.pageTitle,
    blocks: [
      { id: "intro-zh", type: "lead", text: "Axiom Group 将可用产品、产品跟踪和账户工具集中在一个平台中。" },
      { id: "discover-zh", type: "heading", title: "了解平台", accent: "cyan" },
      { id: "discover-copy-zh", type: "paragraph", text: "您可以在账户中查看可用产品、账户信息和团队动态。各栏目集中展示有助于跟进账户活动的信息。" },
      { id: "platform-image-zh", type: "image", url: PROFILE_IMAGES.platform, caption: "Axiom 平台使用场景插画——概念作品，并非真实团队照片。" },
      { id: "offers-zh", type: "heading", title: "产品与条件", accent: "blue" },
      { id: "offers-copy-zh", type: "paragraph", text: "每个产品页面都会显示价格、期限和购买前的条件。请在确认前仔细查看；购买时记录的条件将继续适用于该笔购买。" },
      { id: "collection-zh", type: "benefit", title: "每 24 小时可领取一次", text: "对于符合领取条件的新购买，完整经过 24 小时后，领取按钮才会开放。每次领取后都会重新开始 24 小时等待。较早的购买仍沿用其原有条件。", accent: "lime" },
      { id: "products-image-zh", type: "image", url: PROFILE_IMAGES.products, caption: "产品跟踪和领取周期示意图。" },
      { id: "referral-zh", type: "heading", title: "两级推荐", accent: "cyan" },
      { id: "referral-copy-zh", type: "paragraph", text: "推荐计划仅将第 1 级和第 2 级纳入后续佣金计算。适用比例和条件以平台配置为准；可在“团队”栏目中查看您的网络。" },
      { id: "community-image-zh", type: "image", url: PROFILE_IMAGES.community, caption: "两级推荐网络示意图。" },
      { id: "account-zh", type: "heading", title: "账户、存款与提现", accent: "blue" },
      { id: "account-copy-zh", type: "paragraph", text: "账户中汇总了个人资料、余额和交易记录。可用的存款与提现方式取决于当前选项。确认转账前，请核对网络、地址和页面显示的费用。" },
      { id: "safety-zh", type: "heading", title: "安全与支持", accent: "lime" },
      { id: "safety-copy-zh", type: "paragraph", text: "请勿向任何人透露密码或 PIN。如需帮助，请使用应用中的支持链接，并在每次操作前查看相关说明。" },
    ],
  },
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
