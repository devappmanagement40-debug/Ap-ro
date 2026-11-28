import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Check, ChevronLeft, Eye, EyeOff, History, Loader2, Megaphone } from "lucide-react";
import { formatSettingPlaceholders, getContent } from "@/lib/content";
import { useLocation } from "wouter";
import { localeForLang, useI18n, type Lang } from "@/lib/i18n";
import { isValidUsdtBep20Address } from "@shared/withdrawal-address";
import {
  calculateUsdtWithdrawalPayoutAmounts,
  DEFAULT_WITHDRAWAL_FEE_PERCENT,
  parseUsdtWithdrawalAmount,
} from "@shared/withdrawal-fees";
import {
  DEFAULT_MAX_WITHDRAWAL_USDT,
  DEFAULT_MIN_WITHDRAWAL_USDT,
  DEFAULT_WITHDRAWAL_DAYS,
  DEFAULT_WITHDRAWAL_END_HOUR,
  DEFAULT_WITHDRAWAL_START_HOUR,
} from "@shared/financial-settings";
import { getSafeWithdrawalErrorMessage } from "@/lib/withdrawal-errors";
import { PasswordStrengthIndicator } from "@/components/password-strength-indicator";
import { hasMinimumPasswordLength, MIN_PASSWORD_LENGTH } from "@shared/password-strength";
import axiomGroupLogo from "@assets/generated_images/axiom-group-logo-transparent.png";
import tetherTokenIcon from "@/assets/crypto/tether.png";
import bnbNetworkIcon from "@/assets/crypto/bnb.png";
import "./withdrawal.css";

const WITHDRAWAL_COPY: Record<Lang, {
  accountTitle: string;
  methodTitle: string;
  amountTitle: string;
  amountPlaceholder: string;
  minMax: (min: string, max: string) => string;
  received: string;
  fee: string;
  rulesTitle: string;
  schedule: string;
  addressPlaceholder: string;
  addressPrivacyNote: string;
  addressInvalidTitle: string;
  addressInvalidDescription: string;
  pinShow: string;
  pinHide: string;
  minimumRule: (min: string, currency: string) => string;
  dailyRule: string;
  feeRule: (fee: string) => string;
  scheduleRule: (days: string, hours: string) => string;
  addressRule: string;
  securityRule: string;
  weekdays: string;
  dayNames: string[];
}> = {
  fr: {
    accountTitle: "Compte de retrait",
    methodTitle: "Mode de retrait",
    amountTitle: "Montant du retrait",
    amountPlaceholder: "Quota",
    minMax: (min, max) => `Minimum ${min} USDT · Maximum ${max} USDT`,
    received: "Effectivement reçu",
    fee: "Frais estimés",
    rulesTitle: "Dernières règles de retrait",
    schedule: "Disponibilité",
    addressPlaceholder: "Adresse USDT BEP20 (0x…)",
    addressPrivacyNote: "Elle est conservée uniquement avec cette demande, pas pour les prochains retraits.",
    addressInvalidTitle: "Adresse USDT BEP20 invalide",
    addressInvalidDescription: "Saisissez une adresse BSC valide commençant par 0x.",
    pinShow: "Afficher le code PIN",
    pinHide: "Masquer le code PIN",
    minimumRule: (min, currency) => `Montant minimum de retrait : ${min} ${currency}.`,
    dailyRule: "La fréquence des retraits suit les limites configurées sur votre compte.",
    feeRule: (fee) => `Frais de retrait configurés : ${fee} %. Le montant net est indiqué avant confirmation.`,
    scheduleRule: (days, hours) => `Les retraits sont disponibles ${days}, de ${hours}, selon les paramètres actuels.`,
    addressRule: "Vérifiez soigneusement votre adresse USDT BEP20 avant de confirmer.",
    securityRule: "Votre code PIN de retrait est requis pour autoriser la demande.",
    weekdays: "du lundi au vendredi",
    dayNames: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  },
  en: {
    accountTitle: "Withdrawal account",
    methodTitle: "Withdrawal method",
    amountTitle: "Withdrawal amount",
    amountPlaceholder: "Amount",
    minMax: (min, max) => `Minimum ${min} USDT · Maximum ${max} USDT`,
    received: "You will receive",
    fee: "Estimated fee",
    rulesTitle: "Latest withdrawal rules",
    schedule: "Availability",
    addressPlaceholder: "USDT BEP20 address (0x…)",
    addressPrivacyNote: "Stored only with this request, not saved for future withdrawals.",
    addressInvalidTitle: "Invalid USDT BEP20 address",
    addressInvalidDescription: "Enter a valid BSC address starting with 0x.",
    pinShow: "Show withdrawal PIN",
    pinHide: "Hide withdrawal PIN",
    minimumRule: (min, currency) => `Minimum withdrawal amount: ${min} ${currency}.`,
    dailyRule: "Withdrawal frequency follows the limits configured for your account.",
    feeRule: (fee) => `Configured withdrawal fee: ${fee}%. Your net amount is shown before confirmation.`,
    scheduleRule: (days, hours) => `Withdrawals are available ${days}, from ${hours}, under the current settings.`,
    addressRule: "Carefully check your USDT BEP20 address before confirming.",
    securityRule: "Your withdrawal PIN is required to authorize the request.",
    weekdays: "Monday to Friday",
    dayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  },
  ar: {
    accountTitle: "حساب السحب",
    methodTitle: "طريقة السحب",
    amountTitle: "مبلغ السحب",
    amountPlaceholder: "المبلغ",
    minMax: (min, max) => `الحد الأدنى ${min} USDT · الحد الأقصى ${max} USDT`,
    received: "المبلغ الذي ستستلمه",
    fee: "الرسوم المقدرة",
    rulesTitle: "أحدث قواعد السحب",
    schedule: "أوقات الإتاحة",
    addressPlaceholder: "عنوان USDT BEP20 (0x…)",
    addressPrivacyNote: "يُحفظ العنوان مع هذا الطلب فقط، ولا يُستخدم في عمليات السحب القادمة.",
    addressInvalidTitle: "عنوان USDT BEP20 غير صالح",
    addressInvalidDescription: "أدخل عنوان BSC صالحًا يبدأ بـ 0x.",
    pinShow: "إظهار رمز PIN",
    pinHide: "إخفاء رمز PIN",
    minimumRule: (min, currency) => `الحد الأدنى للسحب: ${min} ${currency}.`,
    dailyRule: "يتبع تكرار السحب الحدود المحددة لحسابك.",
    feeRule: (fee) => `رسوم السحب المحددة: ${fee}%. يظهر صافي المبلغ قبل التأكيد.`,
    scheduleRule: (days, hours) => `السحب متاح ${days} من ${hours} وفق الإعدادات الحالية.`,
    addressRule: "تحقق جيدًا من عنوان USDT BEP20 قبل التأكيد.",
    securityRule: "يلزم رمز PIN للسحب لتأكيد الطلب.",
    weekdays: "من الاثنين إلى الجمعة",
    dayNames: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  },
  zh: {
    accountTitle: "提现账户",
    methodTitle: "提现方式",
    amountTitle: "提现金额",
    amountPlaceholder: "金额",
    minMax: (min, max) => `最低 ${min} USDT · 最高 ${max} USDT`,
    received: "实际到账",
    fee: "预计手续费",
    rulesTitle: "最新提现规则",
    schedule: "可用时间",
    addressPlaceholder: "USDT BEP20 地址 (0x…)",
    addressPrivacyNote: "地址仅保存在本次申请中，不会保存供以后提现使用。",
    addressInvalidTitle: "USDT BEP20 地址无效",
    addressInvalidDescription: "请输入以 0x 开头的有效 BSC 地址。",
    pinShow: "显示提现 PIN",
    pinHide: "隐藏提现 PIN",
    minimumRule: (min, currency) => `最低提现金额：${min} ${currency}。`,
    dailyRule: "提现频率遵循您账户的当前设置。",
    feeRule: (fee) => `当前提现手续费：${fee}%。确认前会显示到账金额。`,
    scheduleRule: (days, hours) => `当前设置下，提现时间为${days}，${hours}。`,
    addressRule: "确认前请仔细核对您的 USDT BEP20 地址。",
    securityRule: "提交提现申请需要输入提现 PIN。",
    weekdays: "周一至周五",
    dayNames: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  },
};

interface UserProduct {
  id: number;
  status: string;
}

export default function WithdrawalPage() {
  const { user, refreshUser } = useAuth();
  const { t, lang } = useI18n();
  const copy = WITHDRAWAL_COPY[lang];
  const locale = localeForLang(lang);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [withdrawalAddress, setWithdrawalAddress] = useState("");
  const [transactionPin, setTransactionPin] = useState("");
  const [showTransactionPin, setShowTransactionPin] = useState(false);
  const [resetAccountPassword, setResetAccountPassword] = useState("");
  const [newTransactionPin, setNewTransactionPin] = useState("");
  const [confirmTransactionPin, setConfirmTransactionPin] = useState("");
  const [forceTransactionPinReset, setForceTransactionPinReset] = useState(false);
  const withdrawalSubmissionLock = useRef(false);
  const [, navigate] = useLocation();

  const currency = "USDT";

  const {
    data: transactionPinStatus,
    isLoading: transactionPinStatusLoading,
    refetch: refetchTransactionPinStatus,
  } = useQuery<{ hasPin: boolean; resetRequired: boolean }>({
    queryKey: ["/api/auth/transaction-pin-status", user?.id],
    queryFn: async () => {
      const response = await fetch("/api/auth/transaction-pin-status", {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Impossible de vérifier le PIN de retrait");
      return response.json();
    },
    enabled: Boolean(user?.id),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const needsTransactionPinReset = forceTransactionPinReset || Boolean(
    transactionPinStatus && (!transactionPinStatus.hasPin || transactionPinStatus.resetRequired),
  );

  const {
    data: withdrawalSettings,
    isLoading: withdrawalSettingsLoading,
    isError: withdrawalSettingsError,
  } = useQuery<{
    withdrawalEnabled: boolean;
    currency: "USDT";
    payoutConfigured: boolean;
    withdrawalStartHour: number;
    withdrawalEndHour: number;
    withdrawalDays: string;
    maxWithdrawalsPerDay: number;
    minWithdrawal: number;
    maxWithdrawal: number;
    withdrawalFees: number;
  }>({
    queryKey: ["/api/settings/withdrawal"],
    enabled: Boolean(user?.id),
    staleTime: 0,
    refetchOnMount: true,
  });

  const { data: allSettings } = useQuery<Record<string, string>>({
    queryKey: ["/api/settings"],
  });

  const minWithdrawal = withdrawalSettings?.minWithdrawal ?? Number(DEFAULT_MIN_WITHDRAWAL_USDT);
  const maxWithdrawal = withdrawalSettings?.maxWithdrawal ?? Number(DEFAULT_MAX_WITHDRAWAL_USDT);
  const withdrawalFeePercent = withdrawalSettings?.withdrawalFees ?? DEFAULT_WITHDRAWAL_FEE_PERCENT;
  const withdrawalEnabled = withdrawalSettings?.withdrawalEnabled === true;
  const amountValue = amount.trim() ? Number(amount) : Number.NaN;
  const amountUsdtMicros = parseUsdtWithdrawalAmount(amount);
  const grossWithdrawalAmount = Number.isFinite(amountValue)
    && amountValue >= minWithdrawal
    && amountValue <= maxWithdrawal
    && amountUsdtMicros !== null
    ? amountValue
    : 0;
  let payoutEstimateUsdt: { fees: string; netAmount: string } | null = null;
  if (grossWithdrawalAmount > 0) {
    try {
      payoutEstimateUsdt = calculateUsdtWithdrawalPayoutAmounts(amount, withdrawalFeePercent);
    } catch {
      payoutEstimateUsdt = null;
    }
  }
  const payoutFee = Number(payoutEstimateUsdt?.fees || "0");
  const payoutNet = Number(payoutEstimateUsdt?.netAmount || "0");
  const rawEarningsBalance = Number(user?.totalEarningsUsdt ?? 0);
  const earningsBalance = Number.isFinite(rawEarningsBalance) ? Math.max(0, rawEarningsBalance) : 0;
  const withdrawalStartHour = withdrawalSettings?.withdrawalStartHour ?? Number(DEFAULT_WITHDRAWAL_START_HOUR);
  const withdrawalEndHour = withdrawalSettings?.withdrawalEndHour ?? Number(DEFAULT_WITHDRAWAL_END_HOUR);
  const withdrawalDaysRaw = withdrawalSettings?.withdrawalDays ?? DEFAULT_WITHDRAWAL_DAYS;

  const allowedDayNums = withdrawalDaysRaw.split(",").map(d => parseInt(d.trim())).filter(n => !isNaN(n));
  const sortedAllowedDayNums = [...allowedDayNums].sort((a, b) => a - b);
  const isConsecutiveWeekdays = JSON.stringify(sortedAllowedDayNums) === JSON.stringify([1, 2, 3, 4, 5]);
  const daysLabel = isConsecutiveWeekdays
    ? copy.weekdays
    : sortedAllowedDayNums.map(day => copy.dayNames[day] ?? String(day)).join(", ");
  const formatHour = (hour: number) => `${String(Math.max(0, Math.min(23, Math.floor(hour)))).padStart(2, "0")}:00`;
  const scheduleHours = `${formatHour(withdrawalStartHour)}–${formatHour(withdrawalEndHour)}`;
  const formatUsdt = (value: number) => value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  });

  const withdrawalWarningNoProduct = getContent(allSettings, "content_withdrawal_warningNoProduct", "You must have an active product to make a withdrawal.");

  const { data: userProducts = [] } = useQuery<UserProduct[]>({
    queryKey: ["/api/user/products"],
    enabled: Boolean(user?.id),
  });

  const hasActiveProduct = userProducts.some((p) => p.status === "active");

  const transactionPinResetMutation = useMutation({
    mutationFn: async (data: { accountPassword: string; newPin: string }) => {
      const response = await apiRequest("POST", "/api/auth/transaction-pin/reset", data);
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(typeof result.message === "string" ? result.message : "");
      }
      return response.json();
    },
    onSuccess: async () => {
      setResetAccountPassword("");
      setNewTransactionPin("");
      setConfirmTransactionPin("");
      setForceTransactionPinReset(false);
      toast({ title: t.withdrawalPinResetSuccess });
      await Promise.all([refetchTransactionPinStatus(), refreshUser()]);
    },
    onError: (error: Error) => {
      toast({
        title: getSafeWithdrawalErrorMessage(error, "pin-reset", t.withdrawalPinIncorrect),
        variant: "destructive",
      });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async (data: { amount: string; address: string; transactionPassword: string }) => {
      const response = await fetch("/api/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      const responseBody: unknown = await response.json().catch(() => null);
      const result = responseBody && typeof responseBody === "object" && !Array.isArray(responseBody)
        ? responseBody as Record<string, unknown>
        : {};
      if (!response.ok) {
        const error = new Error(typeof result.message === "string" ? result.message : "") as Error & { code?: string };
        if (typeof result.code === "string") error.code = result.code;
        throw error;
      }
      return result;
    },
    onSuccess: async (data) => {
      toast({
        title: data?.payoutRequiresVerification ? t.withdrawalCreated : t.withdrawalSubmitted,
        description: data?.payoutRequiresVerification
          ? t.withdrawalCreatedDesc
          : t.withdrawalSubmittedDesc,
      });
      setAmount("");
      setWithdrawalAddress("");
      setTransactionPin("");
      setShowTransactionPin(false);
      await Promise.allSettled([
        refreshUser(),
        queryClient.invalidateQueries({ queryKey: ["/api/withdrawals/history"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/history/all"] }),
      ]);
    },
    onError: (error: Error) => {
      const code = (error as Error & { code?: string }).code;
      if (code === "TRANSACTION_PIN_RESET_REQUIRED") {
        setTransactionPin("");
        setForceTransactionPinReset(true);
        void refetchTransactionPinStatus();
        return;
      }
      toast({
        title: getSafeWithdrawalErrorMessage(error, "request", t.withdrawalPinIncorrect),
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (withdrawalSubmissionLock.current || withdrawMutation.isPending) return;
    if (!withdrawalSettings) {
      toast({
        title: "Impossible de vérifier les paramètres de retrait",
        description: "Réessayez lorsque les paramètres seront disponibles.",
        variant: "destructive",
      });
      return;
    }
    if (!withdrawalEnabled) {
      toast({ title: "Les retraits sont désactivés pour le moment.", variant: "destructive" });
      return;
    }
    if (!hasActiveProduct) {
      toast({ title: "Un produit actif est requis pour effectuer un retrait.", variant: "destructive" });
      return;
    }
    if (!amount.trim() || !Number.isFinite(amountValue) || amountValue <= 0) {
      toast({ title: t.invalidAmount, variant: "destructive" });
      return;
    }
    if (amountUsdtMicros === null) {
      toast({ title: "Montant de retrait invalide", description: "Utilisez au maximum 6 décimales pour le montant USDT.", variant: "destructive" });
      return;
    }
    if (amountValue < minWithdrawal) {
      toast({ title: "Montant inférieur au minimum autorisé", description: `${t.minAmountPrefix} ${minWithdrawal.toLocaleString("fr-FR", { maximumFractionDigits: 6 })} ${currency}`, variant: "destructive" });
      return;
    }
    if (amountValue > maxWithdrawal) {
      toast({ title: "Montant supérieur au maximum autorisé", description: `Maximum : ${maxWithdrawal.toLocaleString()} ${currency}`, variant: "destructive" });
      return;
    }
    if (amountValue > earningsBalance) {
      toast({ title: "Solde de gains insuffisant.", variant: "destructive" });
      return;
    }
    const normalizedAddress = withdrawalAddress.trim();
    if (!isValidUsdtBep20Address(normalizedAddress)) {
      toast({
        title: copy.addressInvalidTitle,
        description: copy.addressInvalidDescription,
        variant: "destructive",
      });
      return;
    }
    if (withdrawalSettings?.payoutConfigured !== true) {
      toast({
        title: "Retraits USDT indisponibles",
        description: "Le traitement BEP20 n'est pas encore configuré.",
        variant: "destructive",
      });
      return;
    }
    if (!transactionPin) {
      toast({ title: "Saisissez votre code PIN de retrait.", variant: "destructive" });
      return;
    }
    withdrawalSubmissionLock.current = true;
    withdrawMutation.mutate({
      amount,
      address: normalizedAddress,
      transactionPassword: transactionPin,
    }, {
      onSettled: () => {
        withdrawalSubmissionLock.current = false;
      },
    });
  };

  if (!user) return null;

  // Use admin instructions when configured, otherwise generate the defaults.
  const instructions = [
    getContent(allSettings, "content_withdrawal_instruction1", copy.minimumRule(formatUsdt(minWithdrawal), currency)),
    formatSettingPlaceholders(
      getContent(allSettings, "content_withdrawal_instruction2", copy.dailyRule),
      allSettings,
    ),
    formatSettingPlaceholders(
      getContent(allSettings, "content_withdrawal_instruction3", copy.feeRule(formatUsdt(withdrawalFeePercent))),
      allSettings,
    ),
    formatSettingPlaceholders(
      getContent(allSettings, "content_withdrawal_instruction4", copy.scheduleRule(daysLabel, scheduleHours)),
      allSettings,
    ),
    getContent(allSettings, "content_withdrawal_instruction5", copy.addressRule),
    getContent(allSettings, "content_withdrawal_instruction6", copy.securityRule),
  ];

  return (
    <main className="ielp-withdrawal-page axiom-withdrawal-page" dir={lang === "ar" ? "rtl" : "ltr"}>
      <header className="ielp-withdrawal-header axiom-withdrawal-header">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="axiom-withdrawal-header__action"
          aria-label={t.back}
          data-testid="button-withdrawal-back"
        >
          <ChevronLeft size={25} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <h1 className="axiom-withdrawal-header__title">{t.withdrawTitle}</h1>
        <button
          type="button"
          onClick={() => navigate("/withdrawal-history")}
          className="axiom-withdrawal-header__action"
          aria-label={t.withdrawalHistory}
          data-testid="button-withdrawal-history"
        >
          <History size={21} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <section className="ielp-withdrawal-content axiom-withdrawal-content">
        {transactionPinStatusLoading ? (
          <div className="axiom-withdrawal-card axiom-withdrawal-loading-card" role="status">
            <Loader2 size={22} className="animate-spin" aria-hidden="true" />
            <span>{t.loading}</span>
          </div>
        ) : needsTransactionPinReset ? (
          <form
            className="axiom-withdrawal-card axiom-withdrawal-pin-reset"
            onSubmit={(event) => {
              event.preventDefault();
              if (newTransactionPin !== confirmTransactionPin) {
                toast({ title: t.errPasswordMismatch, variant: "destructive" });
                return;
              }
              if (!hasMinimumPasswordLength(newTransactionPin)) {
                toast({ title: t.errMinPassword, variant: "destructive" });
                return;
              }
              transactionPinResetMutation.mutate({
                accountPassword: resetAccountPassword,
                newPin: newTransactionPin,
              });
            }}
            data-testid="form-reset-withdrawal-pin"
          >
            <h2>{t.withdrawalPinResetTitle}</h2>
            <p className="axiom-withdrawal-muted">{t.withdrawalPinResetDescription}</p>

            <label htmlFor="pin-reset-account-password">{t.withdrawalPinResetAccountPassword}</label>
            <input
              id="pin-reset-account-password"
              type="password"
              autoComplete="current-password"
              value={resetAccountPassword}
              onChange={(event) => setResetAccountPassword(event.target.value)}
              placeholder={t.passwordPlaceholder}
              className="axiom-withdrawal-input"
              data-testid="input-pin-reset-account-password"
            />

            <label htmlFor="pin-reset-new">{t.withdrawalPinResetNew}</label>
            <input
              id="pin-reset-new"
              type="password"
              autoComplete="new-password"
              value={newTransactionPin}
              onChange={(event) => setNewTransactionPin(event.target.value)}
              placeholder={t.authPinLabel}
              maxLength={72}
              minLength={MIN_PASSWORD_LENGTH}
              className="axiom-withdrawal-input"
              data-testid="input-pin-reset-new"
            />
            <PasswordStrengthIndicator value={newTransactionPin} />

            <label htmlFor="pin-reset-confirm">{t.withdrawalPinResetConfirm}</label>
            <input
              id="pin-reset-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmTransactionPin}
              onChange={(event) => setConfirmTransactionPin(event.target.value)}
              placeholder={t.withdrawalPinResetConfirm}
              maxLength={72}
              className="axiom-withdrawal-input"
              data-testid="input-pin-reset-confirm"
            />

            <button
              type="submit"
              disabled={
                transactionPinResetMutation.isPending
                || !resetAccountPassword
                || !hasMinimumPasswordLength(newTransactionPin)
                || !confirmTransactionPin
              }
              className="axiom-withdrawal-submit"
              data-testid="button-save-withdrawal-pin"
            >
              {transactionPinResetMutation.isPending ? t.saving : t.withdrawalPinResetButton}
            </button>
          </form>
        ) : (
          <>
            <section className="axiom-withdrawal-card axiom-withdrawal-form" aria-labelledby="withdrawal-account-title">
              <div className="axiom-withdrawal-form__heading">
                <div>
                  <h2 id="withdrawal-account-title">{copy.accountTitle}</h2>
                  <p>{copy.schedule} · {daysLabel} · {scheduleHours}</p>
                </div>
                <img src={axiomGroupLogo} alt="" className="axiom-withdrawal-form__logo" />
              </div>

              <div className="axiom-withdrawal-balance">
                <span>{t.withdrawalEarningsBalance}</span>
                <strong data-testid="text-balance">{currency} {formatUsdt(earningsBalance)}</strong>
              </div>

              <div className="axiom-withdrawal-field">
                <span className="axiom-withdrawal-label">{copy.methodTitle}</span>
                <div className="axiom-withdrawal-method" aria-label="USDT BEP20">
                  <span className="axiom-withdrawal-method__logos" aria-hidden="true">
                    <img className="axiom-withdrawal-method__token" src={tetherTokenIcon} alt="" />
                    <img className="axiom-withdrawal-method__network" src={bnbNetworkIcon} alt="" />
                  </span>
                  <span>USDT BEP20</span>
                  <Check size={17} aria-hidden="true" />
                </div>
              </div>

              <div className="axiom-withdrawal-field">
                <label className="axiom-withdrawal-label" htmlFor="withdrawal-amount">{copy.amountTitle}</label>
                <div className="axiom-withdrawal-input-wrap">
                  <input
                    id="withdrawal-amount"
                    type="number"
                    min={minWithdrawal}
                    max={maxWithdrawal}
                    step="0.000001"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder={`${copy.amountPlaceholder} · ${formatUsdt(minWithdrawal)}–${formatUsdt(maxWithdrawal)}`}
                    className="axiom-withdrawal-input axiom-withdrawal-input--amount"
                    data-testid="input-withdrawal-amount"
                  />
                  <span className="axiom-withdrawal-input-wrap__suffix">{currency}</span>
                </div>
                <p className="axiom-withdrawal-hint">
                  {copy.minMax(formatUsdt(minWithdrawal), formatUsdt(maxWithdrawal))}
                </p>
              </div>

              <div className="axiom-withdrawal-field">
                <label className="axiom-withdrawal-label" htmlFor="withdrawal-address">
                  {t.withdrawalAddressLabel}
                </label>
                <input
                  id="withdrawal-address"
                  type="text"
                  name="withdrawal-address-once"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={42}
                  aria-describedby="withdrawal-address-note"
                  value={withdrawalAddress}
                  onChange={(event) => setWithdrawalAddress(event.target.value)}
                  placeholder={copy.addressPlaceholder}
                  className="axiom-withdrawal-input"
                  data-testid="input-withdrawal-address"
                />
                <p id="withdrawal-address-note" className="axiom-withdrawal-hint">
                  {copy.addressPrivacyNote}
                </p>
              </div>

              <div className="axiom-withdrawal-field">
                <label className="axiom-withdrawal-label" htmlFor="withdrawal-transaction-pin">{t.authPinLabel}</label>
                <div className="axiom-withdrawal-input-wrap">
                  <input
                    id="withdrawal-transaction-pin"
                    type={showTransactionPin ? "text" : "password"}
                    autoComplete="off"
                    value={transactionPin}
                    onChange={(event) => setTransactionPin(event.target.value)}
                    placeholder={t.authPinLabel}
                    className="axiom-withdrawal-input axiom-withdrawal-input--pin"
                    data-testid="input-withdrawal-pin"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTransactionPin((visible) => !visible)}
                    className="axiom-withdrawal-visibility"
                    aria-label={showTransactionPin ? copy.pinHide : copy.pinShow}
                    aria-pressed={showTransactionPin}
                  >
                    {showTransactionPin ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              <div className="axiom-withdrawal-payout" data-testid="withdrawal-fee-estimate" aria-live="polite">
                <div>
                  <span>{copy.received}</span>
                  <strong>{currency} {formatUsdt(payoutNet)}</strong>
                </div>
                <p>
                  <span>{copy.fee} ({formatUsdt(withdrawalFeePercent)}%)</span>
                  <span>{currency} {formatUsdt(payoutFee)}</span>
                </p>
              </div>
            </section>

            {!withdrawalSettings && withdrawalSettingsLoading && (
              <div className="axiom-withdrawal-status" role="status">{t.loading}</div>
            )}
            {!withdrawalSettings && withdrawalSettingsError && (
              <div className="axiom-withdrawal-status axiom-withdrawal-status--error" role="alert">
                Impossible de charger les paramètres de retrait. Réessayez plus tard.
              </div>
            )}
            {withdrawalSettings && !withdrawalEnabled && (
              <div className="axiom-withdrawal-status axiom-withdrawal-status--error">
                Les retraits sont désactivés pour le moment.
              </div>
            )}
            {withdrawalSettings && withdrawalSettings.payoutConfigured !== true && (
              <div className="axiom-withdrawal-status axiom-withdrawal-status--error">
                Les retraits USDT BEP20 ne sont pas encore configurés.
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={
                withdrawMutation.isPending
                || !withdrawalSettings
                || !withdrawalEnabled
                || withdrawalSettings.payoutConfigured !== true
              }
              aria-describedby={!hasActiveProduct ? "withdrawal-product-notice" : undefined}
              className="axiom-withdrawal-submit"
              data-testid="button-submit-withdrawal"
            >
              {withdrawMutation.isPending ? (
                <span className="axiom-withdrawal-submit__pending">
                  <Loader2 size={19} className="animate-spin" aria-hidden="true" />
                  {t.withdrawalSubmitting}
                </span>
              ) : t.confirm}
            </button>

            {!hasActiveProduct && (
              <p id="withdrawal-product-notice" className="sr-only">
                {withdrawalWarningNoProduct}
              </p>
            )}
          </>
        )}

        <section className="axiom-withdrawal-rules" aria-labelledby="withdrawal-rules-title">
          <h2 id="withdrawal-rules-title">
            <Megaphone size={20} aria-hidden="true" />
            {copy.rulesTitle}
          </h2>
          <div className="axiom-withdrawal-rules__list">
            {instructions.map((line, index) => (
              <p key={index}>
                <span aria-hidden="true">•</span>
                <span>{line}</span>
              </p>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
