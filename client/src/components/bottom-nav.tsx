import { useLocation } from "wouter";
import {
  House,
  ShoppingBag,
  Star,
  UserRound,
  UsersRound,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { useI18n, type Lang } from "@/lib/i18n";

const MEMBER_NAV_ACTIVE = "#b7a8ff";
const INACTIVE = "rgba(243, 243, 255, .78)";
const INVEST_LABELS: Record<Lang, string> = {
  fr: "Investir",
  en: "Invest",
  ar: "استثمر",
  zh: "投资",
};

const NAV_ITEMS: {
  path: string;
  labelKey: "home" | "team" | "me";
  testId: string;
  Icon: LucideIcon;
}[] = [
  { path: "/", labelKey: "home", testId: "home", Icon: House },
  { path: "/invest", labelKey: "home", testId: "invest", Icon: WalletCards },
  { path: "/team", labelKey: "team", testId: "team", Icon: UsersRound },
  { path: "/account", labelKey: "me", testId: "me", Icon: UserRound },
];

const AXIOM_HOME_NAV_ITEMS: {
  path: string;
  activePaths: string[];
  testId: string;
  Icon: LucideIcon;
  label: Record<Lang, string>;
}[] = [
  {
    path: "/",
    activePaths: ["/"],
    testId: "home",
    Icon: House,
    label: { fr: "Maison", en: "Home", ar: "الرئيسية", zh: "首页" },
  },
  {
    path: "/orders",
    activePaths: ["/orders", "/my-products"],
    testId: "products",
    Icon: ShoppingBag,
    label: { fr: "Bien", en: "My products", ar: "منتجاتي", zh: "我的产品" },
  },
  {
    path: "/invest",
    activePaths: ["/invest"],
    testId: "vip",
    Icon: Star,
    label: { fr: "VIP", en: "VIP", ar: "VIP", zh: "VIP" },
  },
  {
    path: "/team",
      activePaths: ["/team", "/team-details", "/members"],
    testId: "team",
    Icon: UsersRound,
    label: { fr: "Équipe", en: "Team", ar: "الفريق", zh: "团队" },
  },
  {
    path: "/account",
    activePaths: [
      "/account",
      "/share-information",
      "/withdrawal-proofs",
      "/earnings",
      "/deposit",
      "/deposit-issue",
      "/withdrawal",
      "/deposit-history",
      "/deposits-history",
      "/history",
      "/withdrawal-history",
      "/deposit-orders",
      "/deposit-callback",
      "/change-password",
      "/change-withdrawal-pin",
      "/change-admin-pin",
      "/about",
      "/rules",
      "/gift-code",
      "/salary-bonus",
    ],
    testId: "me",
    Icon: UserRound,
    label: { fr: "Moi", en: "Me", ar: "حسابي", zh: "我的" },
  },
];

export default function BottomNav({
  home = false,
  homeVariant = false,
}: {
  home?: boolean;
  homeVariant?: boolean;
}) {
  const [location, navigate] = useLocation();
  const { t, lang } = useI18n();
  const items = homeVariant
    ? AXIOM_HOME_NAV_ITEMS.map((item) => ({ ...item, label: item.label[lang] }))
    : NAV_ITEMS.map((item) => ({
        ...item,
        label: item.path === "/invest" ? INVEST_LABELS[lang] : t[item.labelKey],
      }));

  return (
    <nav
      className={`bottom-nav fixed z-50 ${homeVariant ? "bottom-nav--axiom-home" : home ? "bottom-nav--ielp" : "bottom-0 left-0 right-0 bg-white"}`}
      aria-label={lang === "en" ? "Main navigation" : lang === "ar" ? "التنقل الرئيسي" : lang === "zh" ? "主导航" : "Navigation principale"}
    >
      <div className={`bottom-nav__inner mx-auto flex h-full w-full items-stretch justify-around ${home || homeVariant ? "" : "max-w-[480px]"}`}>
        {items.map(({ path, label, testId, Icon }) => {
          const activePaths = homeVariant
            ? AXIOM_HOME_NAV_ITEMS.find((item) => item.path === path)?.activePaths ?? [path]
            : [path];
          const isActive = activePaths.some((activePath) =>
            activePath === "/" ? location === "/" : location === activePath || location.startsWith(`${activePath}/`),
          );
          const color = isActive
            ? homeVariant ? "#a8cf3f" : MEMBER_NAV_ACTIVE
            : INACTIVE;

          return (
            <button
              key={path}
              onClick={() => {
                navigate(path);
                if (path === "/") window.dispatchEvent(new Event("home-tab-clicked"));
              }}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center active:scale-95 ${homeVariant ? "bottom-nav__item--axiom-home" : home ? "bottom-nav__item--ielp" : "gap-1"}`}
              style={{ color, transition: "color 140ms ease, transform 100ms ease" }}
              data-testid={`nav-${testId}`}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon
                size={25}
                strokeWidth={isActive ? 2.4 : 1.9}
                aria-hidden="true"
              />
              <span className={home || homeVariant ? "bottom-nav__label--ielp" : ""} style={{ fontSize: home || homeVariant ? 12 : 14, lineHeight: home || homeVariant ? 1.04 : 1.1, fontWeight: isActive ? 650 : 450 }}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}