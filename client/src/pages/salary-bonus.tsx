import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ChevronLeft, Gift } from "lucide-react";
import { useI18n, type Lang } from "@/lib/i18n";
import { apiRequest } from "@/lib/queryClient";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

type LeaderSalaryTierWithStatus = {
  id: number;
  name: string;
  description: string;
  imageUrl: string | null;
  requiredInvestmentUsdt: string;
  rewardUsdt: string;
  sortOrder: number;
  isActive: boolean;
  isClaimed: boolean;
  canClaim: boolean;
  currentInvestmentUsdt: string;
  claimedInvestmentUsdt: string | null;
  claimedRewardUsdt: string | null;
};

type LeaderSalaryOverview = {
  totalInvestmentUsdt: string;
  tiers: LeaderSalaryTierWithStatus[];
};

function getSalaryLocale(lang: Lang): string {
  if (lang === "ar") return "ar";
  if (lang === "zh") return "zh-CN";
  return lang === "en" ? "en-US" : "fr-FR";
}

export default function SalaryBonusPage() {
  const { user, refreshUser } = useAuth();
  const { t, lang } = useI18n();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const locale = getSalaryLocale(lang);

  const { data, isLoading, isError, refetch } = useQuery<LeaderSalaryOverview>({
    queryKey: ["/api/leader-salary"],
    refetchInterval: 30000,
    staleTime: 0,
  });

  const claimMutation = useMutation({
    mutationFn: async (tierId: number) => {
      const res = await apiRequest("POST", `/api/leader-salary/tiers/${tierId}/claim`, {});
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || t.errorOccurred);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leader-salary"] });
      refreshUser();
      toast({
        title: t.salaryClaimedToast,
        description: t.salaryClaimedDesc,
      });
      setClaimingId(null);
    },
    onError: (err: any) => {
      toast({ title: t.errorOccurred, description: err.message, variant: "destructive" });
      setClaimingId(null);
    },
  });

  if (!user) return null;

  const tiers = data?.tiers ?? [];
  const formatUsdt = (value: string | number) => Number(value || 0).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  });

  return (
    <div className="flex min-h-screen flex-col text-white" style={{ background: "#0e1020" }}>

      {/* ── Header ── */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/10 px-4 pb-4 pt-6 shadow-sm" style={{ background: "#10131f" }}>
        <button
          onClick={() => navigate("/account")}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#a8cf3f]"
          data-testid="button-back"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <p className="flex-1 pr-9 text-center text-lg font-extrabold text-white">
          {t.salaryPageTitle}
        </p>
      </div>

      <div
        className="flex-1 space-y-3 overflow-y-auto px-4 pt-4"
        style={{ paddingBottom: "calc(96px + env(safe-area-inset-bottom, 0px))" }}
      >

        {!isLoading && !isError && data && (
          <section
            className="rounded-xl border px-4 py-4"
            style={{ borderColor: "rgba(168, 207, 63, .55)", backgroundColor: "#25293a" }}
            data-testid="leader-salary-total-investment"
          >
            <p className="text-sm font-semibold text-white">{t.salaryTotalInvestment}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#a8cf3f]">
              {formatUsdt(data.totalInvestmentUsdt)} USDT
            </p>
            <p className="mt-1 text-xs text-white/65">{t.salaryLevelsDefinition}</p>
          </section>
        )}

        {/* ── Reward cards ── */}
        {isLoading ? (
          <div className="space-y-3" role="status" aria-label={t.loading} aria-busy="true" data-testid="rewards-loading">
            <span className="sr-only">{t.loading}</span>
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-xl border border-white/10"
                style={{ backgroundColor: "#25293a" }}
              />
            ))}
          </div>
        ) : isError ? (
          <div
            className="rounded-xl border border-white/10 px-5 py-6 text-center"
            style={{ backgroundColor: "#25293a" }}
            role="alert"
            data-testid="rewards-load-error"
          >
            <AlertCircle className="mx-auto mb-3 h-7 w-7 text-[#a8cf3f]" aria-hidden="true" />
            <p className="text-sm font-semibold text-white">{t.salaryRewardsLoadError}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 min-h-10 rounded-lg px-5 text-sm font-semibold text-white"
              style={{ color: "#141622", background: "#a8cf3f" }}
              data-testid="button-retry-rewards"
            >
              {t.retry}
            </button>
          </div>
        ) : tiers.length === 0 ? (
          <div
            className="rounded-xl border px-5 py-7 text-center"
            style={{ borderColor: "rgba(168, 207, 63, .35)", backgroundColor: "#25293a" }}
            data-testid="rewards-empty-state"
          >
            <Gift className="mx-auto mb-3 h-8 w-8 text-[#a8cf3f]" aria-hidden="true" />
            <p className="text-sm font-bold text-white">{t.salaryRewardsUnconfiguredTitle}</p>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-white/70">
              {t.salaryRewardsUnconfiguredDescription}
            </p>
          </div>
        ) : (
          tiers.map((tier, index) => {
            const current = Number(tier.currentInvestmentUsdt) || 0;
            const required = Number(tier.requiredInvestmentUsdt) || 0;
            const progress = Math.min(current, required);
            const pct = required > 0 ? Math.min((progress / required) * 100, 100) : 0;
            const isThisClaiming = claimingId === tier.id;
            const status = tier.isClaimed
              ? { label: t.salaryClaimed, className: "bg-[#a8cf3f] text-[#141622]" }
              : !tier.isActive
                ? { label: t.salaryInactive, className: "bg-white/15 text-white/75" }
                : tier.canClaim
                ? { label: t.salaryUnlocked, className: "bg-[#a8cf3f] text-[#141622]" }
                : { label: t.salaryIncomplete, className: "bg-white/15 text-white" };
            return (
              <div
                key={tier.id}
                className="relative pt-3"
                data-testid={`reward-card-${index + 1}`}
              >
                <span
                  className={`absolute left-0 top-0 z-10 rounded-tl-xl rounded-br-xl px-3 py-1 text-[11px] font-semibold ${status.className}`}
                >
                  {tier.isClaimed && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                  {status.label}
                </span>
                <div
                  className="rounded-xl border px-3 pb-3 pt-5 shadow-sm"
                  style={{ borderColor: "rgba(168, 207, 63, .45)", backgroundColor: "#25293a" }}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl bg-[#a8cf3f]/10">
                      {tier.imageUrl
                        ? <img src={tier.imageUrl} alt={tier.name} className="h-full w-full object-contain p-1" />
                        : <Gift className="h-8 w-8 text-[#a8cf3f]" aria-hidden="true" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold leading-snug text-white">
                        {tier.name}
                      </p>
                      {tier.description && <p className="mt-1 text-[12px] leading-snug text-white/65">{tier.description}</p>}
                      <p className="mt-2 text-[12px] font-medium leading-snug text-white/85 sm:text-[13px]">
                        {t.salaryRequiredInvestment.replace("{0}", formatUsdt(required))}
                      </p>
                      <p className="mt-1 text-[12px] leading-snug text-white/80 sm:text-[13px]">
                        {t.salaryRewardLabel} :{" "}
                        <span className="font-bold text-[#a8cf3f]">
                          {formatUsdt(tier.rewardUsdt)} USDT
                        </span>
                      </p>
                      <div className="mt-2 flex items-center gap-2.5">
                        <div
                          role="progressbar"
                          aria-label={t.salaryProgress}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(pct)}
                          className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-black/35"
                        >
                          <div
                            className="h-full rounded-full transition-all duration-700 ease-out"
                            style={{ width: `${pct}%`, backgroundColor: "#a8cf3f" }}
                          />
                        </div>
                        <span className="shrink-0 text-right text-xs font-bold text-white/80">
                          {formatUsdt(current)} / {formatUsdt(required)} USDT
                        </span>
                      </div>
                      {!tier.isClaimed && tier.isActive && tier.canClaim && (
                        <button
                          className="mt-2.5 min-h-[40px] w-full rounded-lg text-xs font-bold text-[#141622] transition-opacity disabled:opacity-60"
                          style={{ background: "#a8cf3f" }}
                          disabled={isThisClaiming}
                          onClick={() => {
                            setClaimingId(tier.id);
                            claimMutation.mutate(tier.id);
                          }}
                          data-testid={`button-claim-leader-salary-${tier.id}`}
                        >
                          {isThisClaiming ? "..." : t.salaryClaim}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

      </div>
    </div>
  );
}
