import { useMemo, useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronLeft, List, Loader2, RefreshCw } from "lucide-react";
import type { Transaction } from "@shared/schema";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useI18n, type Lang } from "@/lib/i18n";
import { FloatingSupport } from "@/components/floating-support";
import couponChest from "@assets/generated_images/axiom-coupon-chest.png";
import "./gift-code.css";

type CouponCopy = {
  title: string;
  exchangeTitle: string;
  historyTitle: string;
  codePlaceholder: string;
  exchange: string;
  emptyHistory: string;
  historyError: string;
  retry: string;
  claimedCoupon: string;
};

const COPY: Record<Lang, CouponCopy> = {
  fr: {
    title: "Coupons",
    exchangeTitle: "Échange de coupons",
    historyTitle: "Registres de coupons",
    codePlaceholder: "Saisissez le code promo pour l'utiliser.",
    exchange: "Échange",
    emptyHistory: "Pas de données",
    historyError: "Impossible de charger les registres de coupons.",
    retry: "Réessayer",
    claimedCoupon: "Coupon utilisé",
  },
  en: {
    title: "Coupons",
    exchangeTitle: "Redeem coupons",
    historyTitle: "Coupon records",
    codePlaceholder: "Enter the promo code to redeem it.",
    exchange: "Redeem",
    emptyHistory: "No data",
    historyError: "Coupon records could not be loaded.",
    retry: "Retry",
    claimedCoupon: "Coupon redeemed",
  },
  ar: {
    title: "القسائم",
    exchangeTitle: "استبدال القسائم",
    historyTitle: "سجل القسائم",
    codePlaceholder: "أدخل الرمز الترويجي لاستخدامه.",
    exchange: "استبدال",
    emptyHistory: "لا توجد بيانات",
    historyError: "تعذر تحميل سجل القسائم.",
    retry: "إعادة المحاولة",
    claimedCoupon: "قسيمة مستخدمة",
  },
  zh: {
    title: "优惠券",
    exchangeTitle: "兑换优惠券",
    historyTitle: "优惠券记录",
    codePlaceholder: "输入优惠码以兑换。",
    exchange: "兑换",
    emptyHistory: "暂无数据",
    historyError: "无法加载优惠券记录。",
    retry: "重试",
    claimedCoupon: "已兑换优惠券",
  },
};

function CouponEmptyState({ text }: { text: string }) {
  return (
    <div className="coupon-empty-state" data-testid="coupon-history-empty">
      <svg className="coupon-empty-state__illustration" viewBox="0 0 200 156" role="img" aria-label={text}>
        <defs>
          <linearGradient id="coupon-empty-building" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d7d9df" />
            <stop offset="1" stopColor="#666b78" />
          </linearGradient>
          <linearGradient id="coupon-empty-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#c9ccd4" />
          </linearGradient>
        </defs>
        <path d="M31 61h39v77H31z" fill="url(#coupon-empty-building)" />
        <path d="M147 20h34v104h-34z" fill="url(#coupon-empty-building)" />
        <path d="M45 53c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16H49c-2 0-3-1-4-4Z" fill="#9da1ab" />
        <path d="M118 13c-5-7 2-15 10-13 2-9 16-9 18 1 9 0 10 13 2 16h-26c-2 0-3-1-4-4Z" fill="#9da1ab" transform="translate(-9 20)" />
        <path d="M71 57h70v82H71z" fill="#151928" />
        <path d="M79 50h68v78H79z" fill="url(#coupon-empty-paper)" />
        <path d="M91 65h43v6H91zm0 15h43v6H91zm0 15h43v6H91z" fill="#d8dae0" />
        <path d="M64 126h97v22H64z" fill="url(#coupon-empty-paper)" />
        <path d="M91 134h42v6H91z" fill="#e8e9ed" />
      </svg>
      <p>{text}</p>
    </div>
  );
}

function formatClaimDate(value: Date | string, lang: Lang) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(lang, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function GiftCodePage() {
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const { t, lang } = useI18n();
  const [, navigate] = useLocation();
  const copy = COPY[lang];
  const [code, setCode] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const historyQuery = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
    enabled: showHistory,
  });
  const couponRecords = useMemo(
    () => (historyQuery.data ?? []).filter((transaction) => transaction.type === "gift_code"),
    [historyQuery.data],
  );

  const claimMutation = useMutation({
    mutationFn: async (giftCode: string) => {
      const response = await apiRequest("POST", "/api/gift-codes/claim", { code: giftCode });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || t.errorOccurred);
      }
      return response.json();
    },
    onSuccess: (data) => {
      void refreshUser();
      setCode("");
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      toast({ title: "🎉 " + t.purchaseSuccess, description: data.message });
    },
    onError: (error: Error) => {
      toast({ title: t.errorOccurred, description: error.message, variant: "destructive" });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      toast({ title: t.errorOccurred, description: t.requiredFields, variant: "destructive" });
      return;
    }
    claimMutation.mutate(normalizedCode);
  };

  const handleBack = () => {
    if (showHistory) {
      setShowHistory(false);
      return;
    }
    navigate("/account");
  };

  return (
    <main className="coupon-page" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} data-testid="page-gift-code">
      <div className="coupon-shell">
        <header className="coupon-header">
          <button
            type="button"
            className="coupon-header__back"
            onClick={handleBack}
            aria-label={lang === "fr" ? "Retour" : lang === "ar" ? "رجوع" : lang === "zh" ? "返回" : "Back"}
            data-testid="button-coupon-back"
          >
            <ChevronLeft size={25} strokeWidth={2} aria-hidden="true" />
          </button>
          <h1>{showHistory ? copy.historyTitle : copy.title}</h1>
          {!showHistory ? (
            <button
              type="button"
              className="coupon-header__history"
              onClick={() => setShowHistory(true)}
              aria-label={copy.historyTitle}
              data-testid="button-coupon-history"
            >
              <List size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : (
            <span className="coupon-header__spacer" aria-hidden="true" />
          )}
        </header>

        {showHistory ? (
          <section className="coupon-history" aria-label={copy.historyTitle}>
            {historyQuery.isLoading ? (
              <div className="coupon-history__loading" role="status">
                <Loader2 size={30} className="animate-spin" aria-hidden="true" />
              </div>
            ) : historyQuery.isError ? (
              <div className="coupon-history__error" role="alert">
                <p>{copy.historyError}</p>
                <button type="button" onClick={() => void historyQuery.refetch()}>
                  <RefreshCw size={16} aria-hidden="true" />
                  {copy.retry}
                </button>
              </div>
            ) : couponRecords.length === 0 ? (
              <CouponEmptyState text={copy.emptyHistory} />
            ) : (
              <div className="coupon-history__list" data-testid="coupon-history-list">
                {couponRecords.map((record) => {
                  const amount = Number(record.amountUsdt ?? record.amount);
                  const currency = record.currency?.toUpperCase() || "USDT";
                  return (
                    <article className="coupon-history__record" key={record.id} data-testid={`coupon-record-${record.id}`}>
                      <div>
                        <h2>{copy.claimedCoupon}</h2>
                        <time dateTime={new Date(record.createdAt).toISOString()}>
                          {formatClaimDate(record.createdAt, lang)}
                        </time>
                      </div>
                      <strong>
                        +{(Number.isFinite(amount) ? amount : 0).toLocaleString(lang, { maximumFractionDigits: 2 })} {currency}
                      </strong>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="coupon-exchange" aria-labelledby="coupon-exchange-title">
            <h2 id="coupon-exchange-title">{copy.exchangeTitle}</h2>
            <img
              className="coupon-exchange__chest"
              src={couponChest}
              alt=""
              draggable={false}
              data-testid="coupon-chest-image"
            />
            <form className="coupon-exchange__form" onSubmit={handleSubmit}>
              <input
                id="gift-code"
                type="text"
                autoCapitalize="characters"
                autoComplete="off"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder={copy.codePlaceholder}
                aria-label={copy.codePlaceholder}
                maxLength={128}
                data-testid="input-gift-code"
              />
              <button type="submit" disabled={claimMutation.isPending} data-testid="button-submit-code">
                {claimMutation.isPending ? <Loader2 size={22} className="animate-spin" aria-hidden="true" /> : copy.exchange}
              </button>
            </form>
          </section>
        )}
      </div>
      <FloatingSupport placement="home" />
    </main>
  );
}
