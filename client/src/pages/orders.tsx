import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, Image as ImageIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { rebrandText } from "@/lib/content";
import { localeForLang, useI18n } from "@/lib/i18n";
import { useLocation } from "wouter";
import { ProductOrderCard } from "@/components/product-order-card";
import { formatProductCardAmount } from "@/components/product-card-frame";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PRODUCT_EARNINGS_COLLECTION_COPY } from "@/components/product-earnings-collection";

function isProductActive(product: any): boolean {
  return product.status === "active" && Number(product.daysRemaining) > 0;
}

function EmptyProductsIllustration() {
  return (
    <svg width="210" height="170" viewBox="0 0 210 170" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="orders-empty-silver" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#f5f5f5" />
          <stop offset="1" stopColor="#969696" />
        </linearGradient>
      </defs>
      <path d="M18 103h42v-50H18v50Z" fill="url(#orders-empty-silver)" />
      <path d="M145 103h40V24h-40v79Z" fill="url(#orders-empty-silver)" />
      <path d="M184 103h19V43h-19v60Z" fill="url(#orders-empty-silver)" />
      <rect x="63" y="23" width="85" height="99" rx="2" fill="#fafafa" />
      <rect x="71" y="32" width="69" height="69" rx="2" fill="#fff" />
      <rect x="85" y="45" width="41" height="6" rx="2" fill="#e6e8eb" />
      <rect x="85" y="62" width="41" height="6" rx="2" fill="#e6e8eb" />
      <rect x="85" y="79" width="41" height="6" rx="2" fill="#e6e8eb" />
      <rect x="51" y="101" width="111" height="36" fill="#ebedf0" />
      <rect x="90" y="114" width="35" height="7" rx="2" fill="#fff" />
      <path d="M39 29c7-11 25-5 23 7-2 9-14 8-23 8-10 0-13-9 0-15Z" fill="url(#orders-empty-silver)" />
      <path d="M127 10c13-20 43-7 39 13-3 14-22 12-39 12-17 0-22-15 0-25Z" fill="url(#orders-empty-silver)" />
    </svg>
  );
}

export default function OrdersPage() {
  const { user, refreshUser } = useAuth();
  const { t, lang } = useI18n();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const collectionCopy = PRODUCT_EARNINGS_COLLECTION_COPY[lang];
  const [now, setNow] = useState(() => Date.now());

  const { data: userProducts = [], isLoading, isError, refetch } = useQuery<any[]>({
    queryKey: ["/api/user/products"],
    refetchInterval: 60_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const collectMutation = useMutation({
    mutationFn: async (userProductId: number) => {
      const response = await apiRequest("POST", `/api/user/products/${userProductId}/collect`);
      return response.json() as Promise<{ amount: string }>;
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/user/products"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/user/income-summary"] }),
      ]);
      await refreshUser();
      toast({
        title: collectionCopy.success,
        description: `USDT ${Number(result.amount).toLocaleString(localeForLang(lang), {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`,
      });
    },
    onError: async (error: Error) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/user/products"] });
      toast({ title: error.message, variant: "destructive" });
    },
  });

  if (!user) return null;

  const headerTitle = {
    fr: "Acquisition",
    en: "Acquisitions",
    ar: "مشترياتي",
    zh: "已购商品",
  }[lang];
  const emptyLabel = {
    fr: "Pas de données",
    en: "No data",
    ar: "لا توجد بيانات",
    zh: "暂无数据",
  }[lang];

  return (
    <main className="flex min-h-screen flex-col bg-[#10121f]">
      <header className="sticky top-0 z-[80] flex h-[49px] shrink-0 items-center justify-center bg-[#16cfa1] text-white">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="absolute left-3 flex h-10 w-10 items-center justify-center"
          aria-label={t.back}
        >
          <ChevronLeft className={lang === "ar" ? "rotate-180" : undefined} size={24} strokeWidth={2.2} />
        </button>
        <h1 className="text-[17px] font-medium">{headerTitle}</h1>
      </header>

      <div className="flex-1 px-[18px] pb-[92px] pt-[18px]">
        {isError ? (
          <div
            className="rounded-xl border border-white/15 px-5 py-7 text-center"
            style={{ backgroundColor: "#101c49" }}
            role="alert"
            data-testid="orders-load-error"
          >
            <AlertCircle className="mx-auto mb-3 h-7 w-7 text-amber-300" aria-hidden="true" />
            <p className="text-sm font-semibold text-white">{t.errorOccurred}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 min-h-10 rounded-lg px-5 text-sm font-semibold text-white"
              style={{ background: "linear-gradient(135deg, #7041f2, #8c46df)" }}
              data-testid="button-retry-orders"
            >
              {t.retry}
            </button>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            {Array(3).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : userProducts.length > 0 ? (
          <div className="space-y-4">
            {userProducts.map((up: any) => {
              const productIsActive = isProductActive(up);
              const daysCompleted = (up.product?.cycleDays || 0) - (up.daysRemaining || 0);
              const totalEarned = Number(up.totalEarned ?? daysCompleted * Number(up.product?.dailyEarnings || 0));
              const purchaseDateTime = up.purchasedAt ? new Date(up.purchasedAt) : null;
              const purchaseDate = purchaseDateTime ? purchaseDateTime.toLocaleDateString() : '-';
              const purchaseTime = purchaseDateTime ? purchaseDateTime.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '-';
              const cycleDays = Number(up.product?.cycleDays);
              const expirationDateTime = purchaseDateTime
                && Number.isFinite(purchaseDateTime.getTime())
                && Number.isSafeInteger(cycleDays)
                && cycleDays > 0
                ? new Date(purchaseDateTime.getTime() + cycleDays * 24 * 60 * 60 * 1000)
                : null;
              const expirationDate = expirationDateTime?.toLocaleDateString() ?? "-";
              const expirationTime = expirationDateTime
                ? expirationDateTime.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
                : "";
              const product = up.productSnapshot ?? up.product ?? {
                price: "0",
                currency: "USDT",
                imageUrl: null,
                cardColor: null,
              };
              const pendingAmount = Math.max(0, Number(up.collectibleAmount) || 0);
              const nextCollectionAt = up.nextCollectionAt ?? null;
              const nextCollectionTime = nextCollectionAt ? new Date(nextCollectionAt).getTime() : Number.NaN;
              const isCollectionDue = Number.isFinite(nextCollectionTime) && nextCollectionTime <= now;
              const hasManualCollection = (up.earningsMode ?? product.earningsMode) === "daily_collectible_24h"
                && (productIsActive || pendingAmount > 0);
              const canCollect = !!up.canCollect || (pendingAmount > 0 && isCollectionDue);
              const displayCollectionAmount = pendingAmount > 0
                ? pendingAmount
                : Math.max(0, Number(product.dailyEarnings || 0));
              const productCurrency = "USDT";
              const details = [
                {
                  label: t.ordersDailyLbl,
                  value: <>{formatProductCardAmount(Number(product.dailyEarnings || 0))} <small>{productCurrency}</small></>,
                },
                {
                  label: t.ordersCycleLbl,
                  value: `${product.cycleDays || 0} ${t.ordersDaysLbl}`,
                },
                {
                  label: t.totalRevenue,
                  value: <>{formatProductCardAmount(Number(product.totalReturn || 0))} <small>{productCurrency}</small></>,
                },
                ...(productIsActive ? [{
                  label: t.ordersRemainingLbl,
                  value: `${up.daysRemaining || 0} ${t.ordersDaysLbl}`,
                }] : []),
                {
                  label: t.ordersTotalEarnedLbl,
                  value: <>{formatProductCardAmount(totalEarned)} <small>{productCurrency}</small></>,
                },
                {
                  label: t.ordersDateLbl,
                  value: purchaseDateTime ? `${purchaseDate} · ${purchaseTime}` : "-",
                  className: "diamant-order-date-row",
                },
                {
                  label: t.ordersExpirationLbl,
                  value: expirationDateTime ? `${expirationDate} · ${expirationTime}` : "-",
                  className: "diamant-order-date-row",
                },
              ];

              return (
                <ProductOrderCard
                  key={up.id}
                  product={product}
                  displayName={rebrandText(product.name || t.noProducts)}
                  details={details}
                  active={productIsActive}
                  statusLabel={productIsActive ? t.ordersOngoing : t.ordersStatusDone}
                  rootTestId={`order-card-${up.id}`}
                  collection={hasManualCollection ? {
                    amount: displayCollectionAmount,
                    canCollect,
                    nextCollectionAt,
                    now,
                    isCollecting: collectMutation.isPending && collectMutation.variables === up.id,
                    isBusy: collectMutation.isPending,
                    onCollect: () => collectMutation.mutate(up.id),
                  } : undefined}
                />
              );
            })}
          </div>
        ) : (
          <div
            className="flex min-h-[364px] flex-col items-center justify-center rounded-xl border px-5 py-8 text-center"
            style={{ backgroundColor: "#25283a", borderColor: "#278b79" }}
            data-testid="orders-empty-state"
          >
            <EmptyProductsIllustration />
            <p className="mt-5 text-[15px] font-semibold text-white">{emptyLabel}</p>
          </div>
        )}
      </div>
    </main>
  );
}
