import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Loader2, RefreshCw } from "lucide-react";
import { useLocation } from "wouter";
import { useI18n, type Lang } from "@/lib/i18n";
import { isUsdtRecord } from "@/lib/usdt-records";
import "./financial-history.css";
import "./gift-code.css";

interface Withdrawal {
  id: number;
  amount: string;
  amountUsdt?: string | null;
  currency?: string | null;
  createdAt: string;
}

const COPY: Record<Lang, {
  back: string;
  empty: string;
  loadError: string;
  retry: string;
  withdrawal: string;
}> = {
  fr: {
    back: "Retour",
    empty: "Pas de données",
    loadError: "Impossible de charger l’historique des retraits.",
    retry: "Réessayer",
    withdrawal: "Retrait",
  },
  en: {
    back: "Back",
    empty: "No data",
    loadError: "Withdrawal history could not be loaded.",
    retry: "Retry",
    withdrawal: "Withdrawal",
  },
  ar: {
    back: "رجوع",
    empty: "لا توجد بيانات",
    loadError: "تعذر تحميل سجل السحوبات.",
    retry: "إعادة المحاولة",
    withdrawal: "سحب",
  },
  zh: {
    back: "返回",
    empty: "暂无数据",
    loadError: "无法加载提现记录。",
    retry: "重试",
    withdrawal: "提现",
  },
};

function formatRecordDate(value: string, lang: Lang) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const locale = lang === "en" ? "en-US" : lang === "ar" ? "ar" : lang === "zh" ? "zh-CN" : "fr-FR";
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function formatRecordAmount(withdrawal: Withdrawal, lang: Lang) {
  const amount = Math.abs(Number(withdrawal.amountUsdt ?? withdrawal.amount));
  const locale = lang === "en" ? "en-US" : lang === "ar" ? "ar" : lang === "zh" ? "zh-CN" : "fr-FR";
  const formatted = (Number.isFinite(amount) ? amount : 0).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  });
  return `-${formatted} USDT`;
}

export default function WithdrawalHistoryPage() {
  const { t, lang } = useI18n();
  const [, navigate] = useLocation();
  const copy = COPY[lang];
  const {
    data: withdrawals = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<Withdrawal[]>({
    queryKey: ["/api/withdrawals/history"],
  });
  const visibleWithdrawals = withdrawals.filter(isUsdtRecord);

  return (
    <main className="coupon-page withdrawal-history-page" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="coupon-shell">
        <header className="coupon-header">
          <button
            type="button"
            className="coupon-header__back"
            onClick={() => navigate("/withdrawal")}
            aria-label={copy.back}
            data-testid="button-back"
          >
            <ChevronLeft size={25} strokeWidth={2} aria-hidden="true" />
          </button>
          <h1>{t.withdrawalHistory}</h1>
          <span className="coupon-header__spacer" aria-hidden="true" />
        </header>

        <section className="coupon-history" aria-label={t.withdrawalHistory}>
          {isLoading ? (
            <div className="coupon-history__loading" role="status">
              <Loader2 size={30} className="animate-spin" aria-hidden="true" />
            </div>
          ) : isError ? (
            <div className="coupon-history__error" role="alert">
              <p>{copy.loadError}</p>
              <button type="button" onClick={() => void refetch()}>
                <RefreshCw size={16} aria-hidden="true" />
                {copy.retry}
              </button>
            </div>
          ) : visibleWithdrawals.length > 0 ? (
            <div className="financial-history-list" aria-live="polite">
              {visibleWithdrawals.map((withdrawal) => (
                <article
                  className="financial-history-record financial-history-record--withdrawal"
                  key={withdrawal.id}
                  data-testid={`withdrawal-history-record-${withdrawal.id}`}
                >
                  <div className="financial-history-record__text">
                    <p>{copy.withdrawal}</p>
                    <time dateTime={withdrawal.createdAt}>{formatRecordDate(withdrawal.createdAt, lang)}</time>
                  </div>
                  <p className="financial-history-record__amount">{formatRecordAmount(withdrawal, lang)}</p>
                </article>
              ))}
            </div>
          ) : (
            <div className="coupon-empty-state" data-testid="withdrawal-history-empty">
              <svg
                className="coupon-empty-state__illustration"
                viewBox="0 0 200 156"
                role="img"
                aria-label={copy.empty}
              >
                <defs>
                  <linearGradient id="withdrawal-empty-building" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#d7d9df" />
                    <stop offset="1" stopColor="#666b78" />
                  </linearGradient>
                  <linearGradient id="withdrawal-empty-paper" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffffff" />
                    <stop offset="1" stopColor="#c9ccd4" />
                  </linearGradient>
                </defs>
                <path d="M31 61h39v77H31z" fill="url(#withdrawal-empty-building)" />
                <path d="M147 20h34v104h-34z" fill="url(#withdrawal-empty-building)" />
                <path d="M45 53c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16H49c-2 0-3-1-4-4Z" fill="#9da1ab" />
                <path d="M118 13c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16h-26c-2 0-3-1-4-4Z" fill="#9da1ab" transform="translate(-9 20)" />
                <path d="M71 57h70v82H71z" fill="#151928" />
                <path d="M79 50h68v78H79z" fill="url(#withdrawal-empty-paper)" />
                <path d="M91 65h43v6H91zm0 15h43v6H91zm0 15h43v6H91z" fill="#d8dae0" />
                <path d="M64 126h97v22H64z" fill="url(#withdrawal-empty-paper)" />
                <path d="M91 134h42v6H91z" fill="#e8e9ed" />
              </svg>
              <p>{copy.empty}</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}