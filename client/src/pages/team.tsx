import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { CalendarDays, Copy, Send, UsersRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n, type Lang } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { buildInvitationUrl } from "@/lib/opaque-routes";
import { LanguagePicker } from "@/components/language-picker";
import { FloatingSupport } from "@/components/floating-support";
import axiomGroupLogo from "@assets/generated_images/axiom-group-logo-transparent.png";
import "./team.css";

interface TeamStats {
  level1Count: number;
  level2Count: number;
  level3Count: number;
  level4Count: number;
  level1ValidCount: number;
  level2ValidCount: number;
  level3ValidCount: number;
  level4ValidCount: number;
  totalCommission: number;
  level1Commission: number;
  level2Commission: number;
  level3Commission: number;
  level4Commission: number;
  teamTotalDeposits: number;
  teamTotalWithdrawals: number;
}

const COPY: Record<Lang, {
  invitationCode: string;
  sharePrompt: string;
  copy: string;
  copiedCode: string;
  copiedLink: string;
  copyFailed: string;
  share: string;
  chooseDate: string;
  clearDate: string;
  selectionPeriod: string;
  teamSize: string;
  deposits: string;
  withdrawals: string;
  newMembers: string;
  rechargedMembers: string;
  count: string;
  levelRevenue: string;
  details: string;
  referralRates: string;
  level: string;
  statsUnavailable: string;
}> = {
  fr: {
    invitationCode: "Code d'invitation :",
    sharePrompt: "Partagez votre lien et gagnez",
    copy: "Copie",
    copiedCode: "Code copié",
    copiedLink: "Lien copié",
    copyFailed: "La copie a échoué.",
    share: "Partager",
    chooseDate: "Choisissez une date",
    clearDate: "Effacer la date",
    selectionPeriod: "Période de sélection",
    teamSize: "Taille de l'équipe",
    deposits: "Recharge d'équipe",
    withdrawals: "Retraits d'équipe",
    newMembers: "Nouveaux membres",
    rechargedMembers: "Membres rechargés",
    count: "Inscrits / validés",
    levelRevenue: "Revenu total",
    details: "Détails",
    referralRates: "Pourcentage de commission",
    level: "Niveau",
    statsUnavailable: "Impossible de charger les statistiques de l'équipe.",
  },
  en: {
    invitationCode: "Invitation code:",
    sharePrompt: "Share your link and earn",
    copy: "Copy",
    copiedCode: "Code copied",
    copiedLink: "Link copied",
    copyFailed: "Copy failed.",
    share: "Share",
    chooseDate: "Choose a date",
    clearDate: "Clear date",
    selectionPeriod: "Selected period",
    teamSize: "Team size",
    deposits: "Team deposits",
    withdrawals: "Team withdrawals",
    newMembers: "New members",
    rechargedMembers: "Members who deposited",
    count: "Registered / valid",
    levelRevenue: "Total revenue",
    details: "Details",
    referralRates: "Commission percentage",
    level: "Level",
    statsUnavailable: "Could not load team statistics.",
  },
  ar: {
    invitationCode: "رمز الدعوة:",
    sharePrompt: "شارك رابطك واكسب",
    copy: "نسخ",
    copiedCode: "تم نسخ الرمز",
    copiedLink: "تم نسخ الرابط",
    copyFailed: "تعذر النسخ.",
    share: "مشاركة",
    chooseDate: "اختر تاريخًا",
    clearDate: "مسح التاريخ",
    selectionPeriod: "الفترة المحددة",
    teamSize: "حجم الفريق",
    deposits: "إيداعات الفريق",
    withdrawals: "سحوبات الفريق",
    newMembers: "أعضاء جدد",
    rechargedMembers: "الأعضاء الذين أودعوا",
    count: "مسجل / صالح",
    levelRevenue: "إجمالي الإيرادات",
    details: "التفاصيل",
    referralRates: "نسبة العمولة",
    level: "المستوى",
    statsUnavailable: "تعذر تحميل إحصاءات الفريق.",
  },
  zh: {
    invitationCode: "邀请码：",
    sharePrompt: "分享链接并赚取奖励",
    copy: "复制",
    copiedCode: "代码已复制",
    copiedLink: "链接已复制",
    copyFailed: "复制失败。",
    share: "分享",
    chooseDate: "选择日期",
    clearDate: "清除日期",
    selectionPeriod: "所选期间",
    teamSize: "团队规模",
    deposits: "团队充值",
    withdrawals: "团队提现",
    newMembers: "新成员",
    rechargedMembers: "已充值成员",
    count: "已注册 / 有效",
    levelRevenue: "总收入",
    details: "详情",
    referralRates: "佣金比例",
    level: "级别",
    statsUnavailable: "无法加载团队统计。",
  },
};

const numberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const SOCIALS = [
  { id: "x", label: "X", mark: "𝕏" },
  { id: "facebook", label: "Facebook", mark: "f" },
  { id: "telegram", label: "Telegram", mark: "" },
  { id: "linkedin", label: "LinkedIn", mark: "in" },
  { id: "whatsapp", label: "WhatsApp", mark: "☎" },
  { id: "instagram", label: "Instagram", mark: "◎" },
  { id: "tiktok", label: "TikTok", mark: "♪" },
  { id: "native", label: "Share", mark: "" },
] as const;

function formatMoney(value: unknown) {
  const amount = Number(value);
  return `USDT ${numberFormat.format(Number.isFinite(amount) ? amount : 0)}`;
}

function formatPercentage(value: unknown, lang: Lang) {
  if (value === undefined || value === null || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return `${amount.toLocaleString(lang, { maximumFractionDigits: 2 })}%`;
}

function TeamLevelBadge() {
  return (
    <svg width="27" height="27" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        d="M16 1 20.2 6l6.4-1.4.7 6.7L32 16l-4.7 4.7-.7 6.7-6.4-1.4L16 31l-4.2-5-6.4 1.4-.7-6.7L0 16l4.7-4.7.7-6.7L11.8 6 16 1Z"
        fill="#17202D"
      />
      <circle cx="16" cy="16" r="9" fill="#F7F9F4" />
      <path d="m18.2 8.8-7.1 8.6h4.5l-1.6 6.1 8.1-9.1h-4.7l.8-5.6Z" fill="#A8CF3F" />
      <path d="M8.1 25.5 6 30l6.8-1.2M23.9 25.5 26 30l-6.8-1.2" fill="#17202D" />
    </svg>
  );
}

export default function TeamPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { lang } = useI18n();
  const [, navigate] = useLocation();
  const copy = COPY[lang];
  const [selectedDate, setSelectedDate] = useState("");
  const statsUrl = selectedDate
    ? `/api/team/stats?date=${encodeURIComponent(selectedDate)}`
    : "/api/team/stats";
  const { data: stats, isError } = useQuery<TeamStats>({
    queryKey: [statsUrl],
    staleTime: 60_000,
  });
  const { data: allStats } = useQuery<TeamStats>({
    queryKey: ["/api/team/stats"],
    staleTime: 60_000,
  });
  const { data: settings } = useQuery<Record<string, string>>({
    queryKey: ["/api/settings"],
    refetchInterval: 15_000,
  });

  if (!user) return null;

  const referralCode = user.referralCode || "";
  const referralLink = buildInvitationUrl(window.location.origin, referralCode);
  const levelCounts = [
    stats?.level1Count || 0,
    stats?.level2Count || 0,
    stats?.level3Count || 0,
    stats?.level4Count || 0,
  ];
  const levelValidCounts = [
    stats?.level1ValidCount || 0,
    stats?.level2ValidCount || 0,
    stats?.level3ValidCount || 0,
    stats?.level4ValidCount || 0,
  ];
  const levelCommissions = [
    stats?.level1Commission || 0,
    stats?.level2Commission || 0,
    stats?.level3Commission || 0,
    stats?.level4Commission || 0,
  ];
  const levelCards = levelCounts.map((count, index) => ({
    level: index + 1,
    count,
    valid: levelValidCounts[index],
    bonus: levelCommissions[index],
  }));
  const referralRates = [
    { level: 1, value: settings?.level1Commission },
    { level: 2, value: settings?.level2Commission },
    { level: 3, value: settings?.level3Commission },
    { level: 4, value: settings?.level4Commission },
  ];
  const totalUsers = [
    allStats?.level1Count ?? stats?.level1Count ?? 0,
    allStats?.level2Count ?? stats?.level2Count ?? 0,
    allStats?.level3Count ?? stats?.level3Count ?? 0,
    allStats?.level4Count ?? stats?.level4Count ?? 0,
  ].reduce((total, count) => total + count, 0);
  const newMembers = levelCounts.reduce((total, count) => total + count, 0);
  const rechargedMembers = levelValidCounts.reduce((total, count) => total + count, 0);
  const displayedDate = selectedDate
    ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" })
      .format(new Date(`${selectedDate}T12:00:00`))
    : copy.selectionPeriod;

  async function copyValue(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: message });
    } catch {
      toast({ title: copy.copyFailed, variant: "destructive" });
    }
  }

  async function shareTo(target: string) {
    const encodedUrl = encodeURIComponent(referralLink);
    const encodedMessage = encodeURIComponent(copy.sharePrompt);
    const destinations: Record<string, string> = {
      x: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedMessage}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedMessage}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      whatsapp: `https://wa.me/?text=${encodedMessage}%20${encodedUrl}`,
    };
    const destination = destinations[target];
    if (destination) {
      window.open(destination, "_blank", "noopener,noreferrer");
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: "Axiom", text: copy.sharePrompt, url: referralLink });
      } catch {
        // The user can dismiss the native share sheet without an error.
      }
      return;
    }
    await copyValue(referralLink, copy.copiedLink);
  }

  return (
    <main className="ielp-home-page ielp-team-page" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="ielp-home-shell ielp-team-shell">
        <header className="ielp-home-header">
          <a
            className="ielp-home-brand ielp-team-brand"
            href="#/"
            aria-label="Axiom accueil"
            onClick={(event) => {
              event.preventDefault();
              navigate("/");
            }}
          >
            <img src={axiomGroupLogo} alt="Axiom Group" />
          </a>
          <div className="ielp-home-header__actions">
            <LanguagePicker variant="home" />
          </div>
        </header>

        <div className="ielp-team-content">
          <section className="ielp-team-invitation" aria-label={copy.invitationCode}>
            <p className="ielp-team-label">{copy.invitationCode}</p>
            <div className="ielp-team-code-row">
              <div className="ielp-team-code" data-testid="text-referral-code">{referralCode}</div>
              <button
                type="button"
                className="ielp-team-copy-button"
                onClick={() => void copyValue(referralCode, copy.copiedCode)}
                aria-label={`${copy.copy}: ${copy.invitationCode}`}
                data-testid="button-copy-code"
              >
                <Copy size={17} aria-hidden="true" />
              </button>
            </div>

            <div className="ielp-team-link-heading">
              <span>{copy.sharePrompt}</span>
            </div>
            <div className="ielp-team-link-row">
              <button
                type="button"
                className="ielp-team-link-value"
                onClick={() => void copyValue(referralLink, copy.copiedLink)}
                aria-label={`${copy.copy}: ${referralLink}`}
                data-testid="text-referral-link"
              >
                {referralLink}
              </button>
              <button
                type="button"
                className="ielp-team-copy-button"
                onClick={() => void copyValue(referralLink, copy.copiedLink)}
                aria-label={`${copy.copy}: ${copy.copiedLink}`}
                data-testid="button-copy-link"
              >
                <Copy size={17} aria-hidden="true" />
              </button>
            </div>
            <div className="ielp-home-socials ielp-team-socials" aria-label={copy.share}>
              {SOCIALS.map((social) => (
                <button
                  type="button"
                  key={social.id}
                  aria-label={social.label}
                  onClick={() => void shareTo(social.id)}
                >
                  {social.id === "telegram" ? (
                    <Send size={18} strokeWidth={2.3} aria-hidden="true" />
                  ) : social.id === "native" ? (
                    <UsersRound size={19} strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    <span className={`ielp-social-${social.id}`}>{social.mark}</span>
                  )}
                </button>
              ))}
            </div>
          </section>

          {isError && <p className="ielp-team-error" role="alert">{copy.statsUnavailable}</p>}

          <section className="ielp-team-stats-card" aria-label={copy.selectionPeriod}>
            <div className="ielp-team-period-row">
              <label className="ielp-team-date-selector">
                <CalendarDays size={20} strokeWidth={2.1} aria-hidden="true" />
                <span>
                  <strong>{copy.selectionPeriod}</strong>
                  {selectedDate && <small>{displayedDate}</small>}
                </span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(event) => setSelectedDate(event.target.value)}
                  aria-label={copy.chooseDate}
                  data-testid="input-team-date"
                />
              </label>
              {selectedDate && (
                <button
                  type="button"
                  className="ielp-team-date-clear"
                  aria-label={copy.clearDate}
                  onClick={() => setSelectedDate("")}
                >
                  ×
                </button>
              )}
            </div>

            <div className="ielp-team-metrics-grid">
              <button
                type="button"
                className="ielp-team-metric ielp-team-metric--wide"
                onClick={() => navigate("/members")}
                data-testid="button-total-users"
              >
                <strong>{totalUsers.toLocaleString(lang)}</strong>
                <span>{copy.teamSize}</span>
              </button>
              <article className="ielp-team-metric ielp-team-metric--wide">
                <strong>{formatMoney(stats?.teamTotalDeposits)}</strong>
                <span>{copy.deposits}</span>
              </article>
              <article className="ielp-team-metric">
                <strong>{newMembers.toLocaleString(lang)}</strong>
                <span>{copy.newMembers}</span>
              </article>
              <article className="ielp-team-metric">
                <strong>{rechargedMembers.toLocaleString(lang)}</strong>
                <span>{copy.rechargedMembers}</span>
              </article>
              <article className="ielp-team-metric">
                <strong>{formatMoney(stats?.teamTotalWithdrawals)}</strong>
                <span>{copy.withdrawals}</span>
              </article>
            </div>
          </section>

          <section className="ielp-team-levels" aria-label={copy.teamSize}>
            {levelCards.map(({ level, count, valid, bonus }) => {
              const rate = referralRates.find((item) => item.level === level)?.value;
              return (
                <article className="ielp-team-level-card" key={level}>
                  <header className="ielp-team-level-header">
                    <div className="ielp-team-level-heading">
                      <TeamLevelBadge />
                      <h2>{copy.level} {level}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/team-details/${level}`)}
                      data-testid={`button-team-level-${level}`}
                    >
                      {copy.details}<span aria-hidden="true">›</span>
                    </button>
                  </header>
                  <div className="ielp-team-level-body">
                    <div className="ielp-team-level-metric">
                      <strong data-testid={`text-team-level-count-${level}`}>
                        {valid.toLocaleString(lang)}/{count.toLocaleString(lang)}
                      </strong>
                      <span>{copy.count}</span>
                    </div>
                    <div className="ielp-team-level-metric ielp-team-level-metric--revenue">
                      <strong data-testid={`text-team-level-bonus-${level}`}>{formatMoney(bonus)}</strong>
                      <span>{copy.levelRevenue}</span>
                    </div>
                    <div className="ielp-team-level-rate" data-testid={`team-referral-rate-${level}`}>
                      <strong>{formatPercentage(rate, lang)}</strong>
                      <span>{copy.referralRates}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </div>

      <FloatingSupport placement="home" />
    </main>
  );
}