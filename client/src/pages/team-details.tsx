import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ChevronLeft } from "lucide-react";
import { useI18n, type Lang } from "@/lib/i18n";
import { FloatingSupport } from "@/components/floating-support";
import "./team.css";

interface TeamMember {
  id: number;
  fullName: string;
  phone: string;
  referralCode: string;
  country: string;
  createdAt: string;
  totalInvested: number;
  bonusFromMember: number;
  hasDeposited: boolean;
}

interface TeamDetails {
  level1: TeamMember[];
  level2: TeamMember[];
  level3: TeamMember[];
  level4: TeamMember[];
  totalLevel1Invested: number;
  totalLevel2Invested: number;
  totalLevel3Invested: number;
  totalLevel4Invested: number;
}

const COPY: Record<Lang, {
  title: string;
  back: string;
  noData: string;
  level: string;
  registered: string;
  commissionReceived: string;
  total: string;
  today: string;
  date: string;
  code: string;
  totalDeposited: string;
  commission: string;
  loading: string;
}> = {
  fr: {
    title: "Détails de l'équipe",
    back: "Retour à l'équipe",
    noData: "Pas de données",
    level: "NIVEAU",
    registered: "Nb. de filleuls",
    commissionReceived: "Commission reçue",
    total: "Total",
    today: "Aujourd'hui",
    date: "Date",
    code: "Code",
    totalDeposited: "Total rechargé",
    commission: "Commission",
    loading: "Chargement des détails",
  },
  en: {
    title: "Team details",
    back: "Back to team",
    noData: "No data",
    level: "LEVEL",
    registered: "Referrals",
    commissionReceived: "Commission received",
    total: "Total",
    today: "Today",
    date: "Date",
    code: "Code",
    totalDeposited: "Total deposited",
    commission: "Commission",
    loading: "Loading team details",
  },
  ar: {
    title: "تفاصيل الفريق",
    back: "العودة إلى الفريق",
    noData: "لا توجد بيانات",
    level: "المستوى",
    registered: "الإحالات",
    commissionReceived: "العمولة المستلمة",
    total: "الإجمالي",
    today: "اليوم",
    date: "التاريخ",
    code: "الرمز",
    totalDeposited: "إجمالي الإيداع",
    commission: "العمولة",
    loading: "جارٍ تحميل تفاصيل الفريق",
  },
  zh: {
    title: "团队详情",
    back: "返回团队",
    noData: "暂无数据",
    level: "级别",
    registered: "推荐人数",
    commissionReceived: "已收佣金",
    total: "总计",
    today: "今天",
    date: "日期",
    code: "代码",
    totalDeposited: "充值总额",
    commission: "佣金",
    loading: "正在加载团队详情",
  },
};

function formatDate(dateStr: string, lang: Lang): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  return new Intl.DateTimeFormat(lang, {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isToday(dateStr: string): boolean {
  const date = new Date(dateStr);
  const today = new Date();
  return date.toDateString() === today.toDateString();
}

function formatUsdt(value: number, lang: Lang): string {
  const amount = Number(value);
  return `USDT ${(Number.isFinite(amount) ? amount : 0).toLocaleString(lang, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="ielp-team-details-empty" data-testid="team-details-empty">
      <svg
        className="ielp-team-details-empty__illustration"
        viewBox="0 0 200 156"
        role="img"
        aria-label={text}
      >
        <defs>
          <linearGradient id="team-empty-building" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d7d9df" />
            <stop offset="1" stopColor="#666b78" />
          </linearGradient>
          <linearGradient id="team-empty-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#c9ccd4" />
          </linearGradient>
        </defs>
        <path d="M31 61h39v77H31z" fill="url(#team-empty-building)" />
        <path d="M147 20h34v104h-34z" fill="url(#team-empty-building)" />
        <path d="M45 53c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16H49c-2 0-3-1-4-4Z" fill="#9da1ab" />
        <path d="M118 13c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16h-26c-2 0-3-1-4-4Z" fill="#9da1ab" transform="translate(-9 20)" />
        <path d="M71 57h70v82H71z" fill="#151928" />
        <path d="M79 50h68v78H79z" fill="url(#team-empty-paper)" />
        <path d="M91 65h43v6H91zm0 15h43v6H91zm0 15h43v6H91z" fill="#d8dae0" />
        <path d="M64 126h97v22H64z" fill="url(#team-empty-paper)" />
        <path d="M91 134h42v6H91z" fill="#e8e9ed" />
      </svg>
      <p>{text}</p>
    </div>
  );
}

export default function TeamDetailsPage() {
  const [activeLevel, setActiveLevel] = useState<1 | 2 | 3 | 4>(1);
  const [location, navigate] = useLocation();
  const { lang } = useI18n();
  const copy = COPY[lang];
  const { data: team, isLoading } = useQuery<TeamDetails>({
    queryKey: ["/api/team/details"],
  });

  const routeLevel = location.match(/^\/team-details\/([1-4])$/)?.[1];
  const lockedLevel = routeLevel ? Number(routeLevel) as 1 | 2 | 3 | 4 : null;
  const selectedLevel = lockedLevel ?? activeLevel;
  const levels = [
    { num: 1 as const, label: `${copy.level} 1`, members: team?.level1 || [] },
    { num: 2 as const, label: `${copy.level} 2`, members: team?.level2 || [] },
    { num: 3 as const, label: `${copy.level} 3`, members: team?.level3 || [] },
    { num: 4 as const, label: `${copy.level} 4`, members: team?.level4 || [] },
  ];
  const members = levels.find((level) => level.num === selectedLevel)?.members || [];
  const totalCount = members.length;
  const activeCount = members.filter((member) => member.hasDeposited).length;
  const todayMembers = members.filter((member) => member.createdAt && isToday(member.createdAt));
  const todayCount = todayMembers.length;
  const todayActiveCount = todayMembers.filter((member) => member.hasDeposited).length;
  const totalCommission = members.reduce((sum, member) => sum + (member.bonusFromMember || 0), 0);
  const todayCommission = todayMembers.reduce((sum, member) => sum + (member.bonusFromMember || 0), 0);
  return (
    <main
      className="ielp-team-details-page"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <header className="ielp-team-details-header">
        <button
          type="button"
          onClick={() => navigate("/team")}
          aria-label={copy.back}
          data-testid="button-back-team"
        >
          <ChevronLeft size={24} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <h1 data-testid="text-page-title">{copy.title}</h1>
        <span aria-hidden="true" />
      </header>

      {lockedLevel === null && (
        <div className="ielp-team-details-level-tabs" role="tablist" aria-label="Niveaux de l'équipe">
          {levels.map((level) => (
            <button
              key={level.num}
              type="button"
              role="tab"
              aria-selected={selectedLevel === level.num}
              onClick={() => setActiveLevel(level.num)}
              data-testid={`tab-level-${level.num}`}
            >
              {level.label}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="ielp-team-details-loading" role="status" aria-label={copy.loading}>
          <span />
        </div>
      ) : members.length === 0 ? (
        <EmptyState text={copy.noData} />
      ) : (
        <div className="ielp-team-details-content">
          <section className="ielp-team-details-stats" aria-label="Résumé du niveau">
            <div className="ielp-team-details-stats__heading">
              <span />
              <span>{copy.registered}</span>
              <span>{copy.commissionReceived}</span>
            </div>
            <div className="ielp-team-details-stats__row">
              <span>{copy.total}</span>
              <strong data-testid="text-total-count">{`${activeCount}/${totalCount}`}</strong>
              <strong data-testid="text-total-commission">{formatUsdt(totalCommission, lang)}</strong>
            </div>
            <div className="ielp-team-details-stats__row">
              <span>{copy.today}</span>
              <strong data-testid="text-today-count">{`${todayActiveCount}/${todayCount}`}</strong>
              <strong data-testid="text-today-commission">{formatUsdt(todayCommission, lang)}</strong>
            </div>
          </section>

          <section className="ielp-team-details-list" aria-label="Membres de l'équipe">
            <div className="ielp-team-details-list__heading">
              {[copy.date, copy.code, copy.totalDeposited, copy.commission].map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
            {members.map((member) => (
              <article className="ielp-team-details-member" key={member.id} data-testid={`team-member-${member.id}`}>
                <span>{formatDate(member.createdAt, lang)}</span>
                <strong data-testid={`text-member-code-${member.id}`}>{member.referralCode || "—"}</strong>
                <span data-testid={`text-member-invested-${member.id}`}>{formatUsdt(member.totalInvested, lang)}</span>
                <strong data-testid={`text-member-bonus-${member.id}`}>{formatUsdt(member.bonusFromMember || 0, lang)}</strong>
              </article>
            ))}
          </section>
        </div>
      )}
      <FloatingSupport placement="home" />
    </main>
  );
}
