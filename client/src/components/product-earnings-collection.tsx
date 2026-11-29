import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, Loader2, PackageCheck, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { localeForLang, useI18n, type Lang } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";

type PurchasedProduct = {
  id: number;
  status: "active" | "completed";
  daysRemaining: number;
  earningsMode: string | null;
  collectibleAmount: string;
  canCollect: boolean;
  nextCollectionAt: string | null;
  product: {
    name: string;
    dailyEarnings: string | number;
    currency: string;
  };
};

export const PRODUCT_EARNINGS_COLLECTION_COPY: Record<Lang, {
  title: string;
  description: string;
  available: string;
  daily: string;
  nextCollection: string;
  collect: string;
  collecting: string;
  empty: string;
  loadError: string;
  retry: string;
  success: string;
}> = {
  fr: {
    title: "Collecte des gains produits",
    description: "Les gains des nouveaux achats deviennent collectables après chaque période complète de 24 h. Après une collecte, attendez 24 h avant la suivante; les montants non collectés s’additionnent.",
    available: "Disponible à collecter",
    daily: "Gain quotidien",
    nextCollection: "Prochaine collecte dans",
    collect: "Collecter les gains",
    collecting: "Collecte en cours…",
    empty: "Aucun nouvel achat à collecter pour le moment.",
    loadError: "Impossible de charger les produits à collecter.",
    retry: "Réessayer",
    success: "Gains collectés",
  },
  en: {
    title: "Collect product earnings",
    description: "Earnings from new purchases become collectible after each full 24-hour period. After collecting, wait 24 hours before the next collection; uncollected amounts accumulate.",
    available: "Available to collect",
    daily: "Daily earnings",
    nextCollection: "Next collection in",
    collect: "Collect earnings",
    collecting: "Collecting…",
    empty: "No new purchases are ready for collection yet.",
    loadError: "Could not load products for collection.",
    retry: "Retry",
    success: "Earnings collected",
  },
  ar: {
    title: "تحصيل أرباح المنتجات",
    description: "تصبح أرباح المشتريات الجديدة قابلة للتحصيل بعد كل فترة كاملة مدتها 24 ساعة. بعد التحصيل، انتظر 24 ساعة قبل التحصيل التالي؛ وتتراكم المبالغ غير المحصلة.",
    available: "متاح للتحصيل",
    daily: "الأرباح اليومية",
    nextCollection: "التحصيل التالي خلال",
    collect: "تحصيل الأرباح",
    collecting: "جارٍ التحصيل…",
    empty: "لا توجد مشتريات جديدة جاهزة للتحصيل حاليًا.",
    loadError: "تعذر تحميل المنتجات للتحصيل.",
    retry: "إعادة المحاولة",
    success: "تم تحصيل الأرباح",
  },
  zh: {
    title: "领取产品收益",
    description: "新购买的产品每满 24 小时即可领取收益。每次领取后需等待 24 小时才能再次领取，未领取的金额会累积。",
    available: "可领取",
    daily: "每日收益",
    nextCollection: "距离下次领取",
    collect: "领取收益",
    collecting: "领取中…",
    empty: "目前没有可领取的新购买产品。",
    loadError: "无法加载待领取的产品。",
    retry: "重试",
    success: "收益已领取",
  },
};

export function formatProductCollectionCountdown(milliseconds: number, locale: string): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const format = (value: number) =>
    new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(value);
  return `${format(hours)}:${format(minutes)}:${format(seconds)}`;
}

export function ProductEarningsCollectionSection() {
  const { refreshUser } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const copy = PRODUCT_EARNINGS_COLLECTION_COPY[lang];
  const [now, setNow] = useState(() => Date.now());
  const productsQuery = useQuery<PurchasedProduct[]>({
    queryKey: ["/api/user/products"],
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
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
        title: copy.success,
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

  const collectibleProducts = (productsQuery.data ?? []).filter((item) =>
    item.earningsMode === "daily_collectible_24h" &&
    Number(item.product.dailyEarnings) > 0 &&
    (item.status === "active" || Number(item.collectibleAmount) > 0),
  );

  return (
    <section className="mt-5 rounded-2xl border border-white/10 bg-[#101a35] p-4 text-white" aria-labelledby="product-earnings-collection-title">
      <div className="mb-3">
        <h2 id="product-earnings-collection-title" className="text-base font-semibold">
          {copy.title}
        </h2>
        <p className="mt-1 text-xs leading-5 text-white/65">{copy.description}</p>
      </div>

      {productsQuery.isLoading ? (
        <div className="flex min-h-20 items-center justify-center" aria-label={copy.title}>
          <Loader2 className="h-6 w-6 animate-spin text-[#83d93b]" aria-hidden="true" />
        </div>
      ) : productsQuery.isError ? (
        <div className="rounded-xl border border-amber-300/30 bg-amber-300/5 px-3 py-4 text-center" role="alert">
          <p className="text-sm">{copy.loadError}</p>
          <button
            type="button"
            onClick={() => void productsQuery.refetch()}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/20 px-4 text-sm font-medium hover:bg-white/10"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {copy.retry}
          </button>
        </div>
      ) : collectibleProducts.length === 0 ? (
        <p className="rounded-xl bg-white/5 px-3 py-4 text-center text-sm text-white/60">
          {copy.empty}
        </p>
      ) : (
        <div className="space-y-3">
          {collectibleProducts.map((item) => {
            const pendingAmount = Math.max(0, Number(item.collectibleAmount) || 0);
            const nextCollectionTime = item.nextCollectionAt
              ? new Date(item.nextCollectionAt).getTime()
              : Number.NaN;
            const canCollect = item.canCollect;
            const isCollecting = collectMutation.isPending && collectMutation.variables === item.id;
            const displayAmount = pendingAmount > 0
              ? pendingAmount
              : Math.max(0, Number(item.product.dailyEarnings) || 0);

            return (
              <article
                key={item.id}
                className="rounded-xl border border-white/10 bg-[#182441] p-3"
                data-testid={`collectible-product-${item.id}`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#83d93b]/15 text-[#a4ec5b]">
                    <PackageCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold">{item.product.name}</h3>
                    <p className="mt-1 text-xs text-white/65">
                      {canCollect ? copy.available : copy.daily}: <span className="font-semibold text-white">USDT {displayAmount.toLocaleString(localeForLang(lang), {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}</span>
                    </p>
                    {canCollect ? (
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#a4ec5b]" role="status">
                        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        {copy.available}
                      </p>
                    ) : Number.isFinite(nextCollectionTime) ? (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-white/70">
                        <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                        {copy.nextCollection}: {formatProductCollectionCountdown(nextCollectionTime - now, localeForLang(lang))}
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => collectMutation.mutate(item.id)}
                  disabled={!canCollect || collectMutation.isPending}
                  className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
                  style={canCollect && !collectMutation.isPending
                    ? { background: "linear-gradient(135deg, #75c832, #a4ec5b)", color: "#102013" }
                    : undefined}
                  data-testid={`button-collect-product-${item.id}`}
                >
                  {isCollecting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {isCollecting ? copy.collecting : copy.collect}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
