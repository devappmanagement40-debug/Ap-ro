import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Filter, Loader2, RefreshCw } from "lucide-react";
import { useLocation } from "wouter";
import { useI18n, type Lang } from "@/lib/i18n";
import { isUsdtRecord } from "@/lib/usdt-records";
import { FloatingSupport } from "@/components/floating-support";
import type { ReceiptKind } from "@/components/history-receipt";
import "./financial-history.css";

interface HistoryItem {
  id: string;
  category: string;
  amount: string;
  currency?: string | null;
  amountUsdt?: string | number | null;
  status: string;
  description?: string | null;
  createdAt: string;
  extra?: {
    fees?: string | null;
    netAmount?: string | null;
    paymentMethod?: string | null;
    reference?: string | null;
  };
}

const COPY: Record<Lang, {
  title: string;
  deposit: string;
  withdrawal: string;
  empty: string;
  loadError: string;
  retry: string;
  back: string;
  depositFallback: string;
  withdrawalFallback: string;
  filterLabel: string;
  startDateTime: string;
  endDateTime: string;
  applyFilter: string;
  resetFilter: string;
  rangeRequired: string;
  invalidRange: string;
}> = {
  fr: {
    title: "Dossiers financiers",
    deposit: "Compte de base",
    withdrawal: "Compte de retrait",
    empty: "Pas de données",
    loadError: "Impossible de charger les dossiers financiers.",
    retry: "Réessayer",
    back: "Retour",
    depositFallback: "Dépôt",
    withdrawalFallback: "Retrait",
    filterLabel: "Filtrer par date et heure",
    startDateTime: "Date et heure de début",
    endDateTime: "Date et heure de fin",
    applyFilter: "Appliquer",
    resetFilter: "Réinitialiser",
    rangeRequired: "Sélectionnez une date et une heure de début et de fin.",
    invalidRange: "La fin doit être après le début.",
  },
  en: {
    title: "Financial records",
    deposit: "Base account",
    withdrawal: "Withdrawal account",
    empty: "No data",
    loadError: "Financial records could not be loaded.",
    retry: "Retry",
    back: "Back",
    depositFallback: "Deposit",
    withdrawalFallback: "Withdrawal",
    filterLabel: "Filter by date and time",
    startDateTime: "Start date and time",
    endDateTime: "End date and time",
    applyFilter: "Apply",
    resetFilter: "Reset",
    rangeRequired: "Select both a start and end date and time.",
    invalidRange: "The end must be after the start.",
  },
  ar: {
    title: "السجلات المالية",
    deposit: "الحساب الأساسي",
    withdrawal: "حساب السحب",
    empty: "لا توجد بيانات",
    loadError: "تعذر تحميل السجلات المالية.",
    retry: "إعادة المحاولة",
    back: "رجوع",
    depositFallback: "إيداع",
    withdrawalFallback: "سحب",
    filterLabel: "التصفية حسب التاريخ والوقت",
    startDateTime: "تاريخ ووقت البداية",
    endDateTime: "تاريخ ووقت النهاية",
    applyFilter: "تطبيق",
    resetFilter: "إعادة تعيين",
    rangeRequired: "اختر تاريخ ووقت البداية والنهاية.",
    invalidRange: "يجب أن يكون وقت النهاية بعد وقت البداية.",
  },
  zh: {
    title: "财务记录",
    deposit: "基本账户",
    withdrawal: "提现账户",
    empty: "暂无数据",
    loadError: "无法加载财务记录。",
    retry: "重试",
    back: "返回",
    depositFallback: "存款",
    withdrawalFallback: "提现",
    filterLabel: "按日期和时间筛选",
    startDateTime: "开始日期和时间",
    endDateTime: "结束日期和时间",
    applyFilter: "应用",
    resetFilter: "重置",
    rangeRequired: "请选择开始和结束日期及时间。",
    invalidRange: "结束时间必须晚于开始时间。",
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

function formatRecordAmount(item: HistoryItem, lang: Lang) {
  const amount = Math.abs(Number(item.amountUsdt ?? item.amount));
  const locale = lang === "en" ? "en-US" : lang === "ar" ? "ar" : lang === "zh" ? "zh-CN" : "fr-FR";
  const formatted = (Number.isFinite(amount) ? amount : 0).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  });
  return `${item.category === "withdrawal" ? "-" : "+"}${formatted} USDT`;
}

function FinancialEmptyState({ text }: { text: string }) {
  return (
    <div className="financial-empty-state" data-testid="financial-history-empty">
      <svg
        className="financial-empty-state__illustration"
        viewBox="0 0 200 156"
        role="img"
        aria-label={text}
      >
        <defs>
          <linearGradient id="financial-empty-building" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d7d9df" />
            <stop offset="1" stopColor="#666b78" />
          </linearGradient>
          <linearGradient id="financial-empty-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#c9ccd4" />
          </linearGradient>
        </defs>
        <path d="M31 61h39v77H31z" fill="url(#financial-empty-building)" />
        <path d="M147 20h34v104h-34z" fill="url(#financial-empty-building)" />
        <path d="M45 53c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16H49c-2 0-3-1-4-4Z" fill="#9da1ab" />
        <path d="M118 13c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16h-26c-2 0-3-1-4-4Z" fill="#9da1ab" transform="translate(-9 20)" />
        <path d="M71 57h70v82H71z" fill="#151928" />
        <path d="M79 50h68v78H79z" fill="url(#financial-empty-paper)" />
        <path d="M91 65h43v6H91zm0 15h43v6H91zm0 15h43v6H91z" fill="#d8dae0" />
        <path d="M64 126h97v22H64z" fill="url(#financial-empty-paper)" />
        <path d="M91 134h42v6H91z" fill="#e8e9ed" />
      </svg>
      <p>{text}</p>
    </div>
  );
}

export default function HistoryPage() {
  const { lang } = useI18n();
  const [, navigate] = useLocation();
  const copy = COPY[lang];
  const [activeTab, setActiveTab] = useState<ReceiptKind>("deposit");
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterStart, setFilterStart] = useState("");
  const [filterEnd, setFilterEnd] = useState("");
  const [appliedRange, setAppliedRange] = useState<{ start: string; end: string } | null>(null);
  const [filterError, setFilterError] = useState("");
  const { data: items = [], isLoading, isError, isFetching, refetch } = useQuery<HistoryItem[]>({
    queryKey: ["/api/history/all"],
    staleTime: 0,
    refetchOnMount: true,
  });

  const visibleItems = items.filter((item) => {
    if (item.category !== activeTab || !isUsdtRecord(item)) return false;
    if (!appliedRange) return true;
    const createdAt = new Date(item.createdAt).getTime();
    const start = new Date(appliedRange.start).getTime();
    const end = new Date(appliedRange.end).getTime();
    return Number.isFinite(createdAt) && createdAt >= start && createdAt <= end;
  });

  const applyDateRange = () => {
    if (!filterStart || !filterEnd) {
      setFilterError(copy.rangeRequired);
      return;
    }
    const start = new Date(filterStart).getTime();
    const end = new Date(filterEnd).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      setFilterError(copy.invalidRange);
      return;
    }
    setAppliedRange({ start: filterStart, end: filterEnd });
    setFilterError("");
    setFilterOpen(false);
  };

  const resetDateRange = () => {
    setFilterStart("");
    setFilterEnd("");
    setAppliedRange(null);
    setFilterError("");
    setFilterOpen(false);
  };

  return (
    <main className="financial-history-page" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="financial-history-shell">
        <header className="financial-history-header">
          <button
            type="button"
            onClick={() => navigate("/account")}
            aria-label={copy.back}
            data-testid="button-back"
          >
            <ChevronLeft size={25} strokeWidth={2} aria-hidden="true" />
          </button>
          <h1>{copy.title}</h1>
          <span aria-hidden="true" />
        </header>

        <section className="financial-history-panel" aria-label={copy.title}>
          <div className="financial-history-tabs" role="group" aria-label={copy.title}>
            <button
              type="button"
              aria-pressed={activeTab === "deposit"}
              aria-label={copy.deposit}
              onClick={() => setActiveTab("deposit")}
              data-testid="history-tab-deposit"
            >
              {copy.deposit}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "withdrawal"}
              aria-label={copy.withdrawal}
              onClick={() => setActiveTab("withdrawal")}
              data-testid="history-tab-withdrawal"
            >
              {copy.withdrawal}
            </button>
          </div>
          <div className="financial-history-filter">
            <button
              type="button"
              className={`financial-history-filter__trigger${appliedRange ? " financial-history-filter__trigger--active" : ""}`}
              aria-label={copy.filterLabel}
              aria-expanded={filterOpen}
              aria-controls="financial-date-range-filter"
              onClick={() => {
                setFilterOpen((open) => !open);
                setFilterError("");
              }}
              data-testid="button-financial-history-filter"
            >
              <Filter size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          {filterOpen && (
            <div
              className="financial-date-filter"
              id="financial-date-range-filter"
              role="group"
              aria-label={copy.filterLabel}
              data-testid="financial-date-range-filter"
            >
              <label htmlFor="financial-history-start">{copy.startDateTime}</label>
              <input
                id="financial-history-start"
                type="datetime-local"
                step="60"
                value={filterStart}
                max={filterEnd || undefined}
                onChange={(event) => {
                  setFilterStart(event.target.value);
                  setFilterError("");
                }}
                data-testid="input-financial-history-start"
              />
              <label htmlFor="financial-history-end">{copy.endDateTime}</label>
              <input
                id="financial-history-end"
                type="datetime-local"
                step="60"
                value={filterEnd}
                min={filterStart || undefined}
                onChange={(event) => {
                  setFilterEnd(event.target.value);
                  setFilterError("");
                }}
                data-testid="input-financial-history-end"
              />
              {filterError && <p className="financial-date-filter__error" role="alert">{filterError}</p>}
              <div className="financial-date-filter__actions">
                <button type="button" onClick={applyDateRange} data-testid="button-apply-financial-filter">
                  {copy.applyFilter}
                </button>
                <button type="button" onClick={resetDateRange} data-testid="button-reset-financial-filter">
                  {copy.resetFilter}
                </button>
              </div>
            </div>
          )}

          <div className="financial-history-content" role="tabpanel" aria-live="polite">
            {isLoading ? (
              <div className="financial-history-loading" role="status">
                <Loader2 size={30} className="animate-spin" aria-hidden="true" />
              </div>
            ) : isError ? (
              <div className="financial-history-error" role="alert">
                <p>{copy.loadError}</p>
                <button type="button" onClick={() => void refetch()} disabled={isFetching} data-testid="history-retry">
                  <RefreshCw size={16} aria-hidden="true" />
                  {copy.retry}
                </button>
              </div>
            ) : visibleItems.length > 0 ? (
              <div className="financial-history-list">
                {visibleItems.map((item) => {
                  const isWithdrawal = item.category === "withdrawal";
                  const label = item.description?.trim()
                    || (isWithdrawal ? copy.withdrawalFallback : copy.depositFallback);
                  return (
                    <article
                      className={`financial-history-record ${isWithdrawal ? "financial-history-record--withdrawal" : "financial-history-record--deposit"}`}
                      key={item.id}
                      data-testid={`financial-history-record-${item.id}`}
                      data-kind={item.category}
                    >
                      <div className="financial-history-record__text">
                        <p>{label}</p>
                        <time dateTime={item.createdAt}>{formatRecordDate(item.createdAt, lang)}</time>
                      </div>
                      <p className="financial-history-record__amount">
                        {formatRecordAmount(item, lang)}
                      </p>
                    </article>
                  );
                })}
              </div>
            ) : (
              <FinancialEmptyState text={copy.empty} />
            )}
          </div>
        </section>
      </div>
      <FloatingSupport placement="home" />
    </main>
  );
}
