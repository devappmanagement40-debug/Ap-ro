import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  Copy,
  Star,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DiamantBrand } from "@/components/diamant-brand";
import { FloatingSupport } from "@/components/floating-support";
import { LanguagePicker } from "@/components/language-picker";
import { BalanceActionCard } from "@/components/balance-action-card";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useI18n, type Lang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { DEFAULT_VIP_CONFIGS } from "@/lib/vip";
import { calculateVipProgress } from "@shared/vip-progress";
import "./account.css";

type AccountCopy = {
  deposit: string;
  withdraw: string;
  statements: string;
  leaderSalary: string;
  orders: string;
  walletCard: string;
  coupons: string;
  balance: string;
  depositBalance: string;
  memberId: string;
  grade: string;
  team: string;
  myCompany: string;
  earnings: string;
  rewards: string;
  vipTitle: string;
  vipAmountRemaining: string;
  vipReadyToBuy: string;
  vipThresholdPending: string;
  vipMax: string;
  idCopied: string;
  idCopyFailed: string;
  faq: string;
  password: string;
  securityPin: string;
  adminAccessPin: string;
  support: string;
  companyDetails: string;
  application: string;
  logout: string;
  accountMenu: string;
  member: string;
  installing: string;
  installHint: string;
  installSuccess: string;
  pinUnavailable: string;
  pinUnavailableHint: string;
};

const COPY: Record<Lang, AccountCopy> = {
  fr: {
    deposit: "Recharger",
    withdraw: "Retirer",
    statements: "Dossiers financiers",
    leaderSalary: "Salaire de chef",
    coupons: "Coupons",
    orders: "Commandes",
    walletCard: "Portefeuille carte",
    balance: "Solde total (USDT)",
    depositBalance: "Solde de recharge (USDT)",
    memberId: "ID",
    grade: "Grade",
    team: "Équipe",
    myCompany: "Mon entreprise",
    earnings: "Solde",
    rewards: "Récompenses",
    vipTitle: "Niveau VIP",
    vipAmountRemaining: "Pour le prochain produit Parcours, il vous manque {amount} USDT d’investissements personnels payants.",
    vipReadyToBuy: "Le montant cumulatif requis est atteint. Achetez le produit Parcours suivant pour obtenir VIP {level}.",
    vipThresholdPending: "Aucun produit Parcours actif n’est disponible pour le prochain rang.",
    vipMax: "Vous avez atteint le niveau VIP maximum.",
    idCopied: "ID copié",
    idCopyFailed: "Impossible de copier l’ID.",
    faq: "FAQ",
    password: "Mot de passe",
    securityPin: "PIN de retrait",
    adminAccessPin: "Changer le PIN administrateur",
    support: "Soutien",
    companyDetails: "Détails de l'entreprise Axiom",
    application: "Application",
    logout: "Se déconnecter",
    accountMenu: "Compte",
    member: "Membre Axiom",
    installing: "Installation…",
    installHint: "Utilisez le menu de votre navigateur pour installer l’application.",
    installSuccess: "Application installée.",
    pinUnavailable: "Code PIN non disponible",
    pinUnavailableHint: "Contactez le soutien pour toute question concernant votre code PIN.",
  },
  en: {
    deposit: "Deposit",
    withdraw: "Withdraw",
    statements: "Financial records",
    leaderSalary: "Team leader salary",
    coupons: "Coupons",
    orders: "Orders",
    walletCard: "Card wallet",
    balance: "Total balance (USDT)",
    depositBalance: "Recharge balance (USDT)",
    memberId: "ID",
    grade: "Grade",
    team: "Team",
    myCompany: "My company",
    earnings: "Balance",
    rewards: "Rewards",
    vipTitle: "VIP level",
    vipAmountRemaining: "{amount} USDT more in personal paid investments are needed for the next Parcours product.",
    vipReadyToBuy: "The cumulative investment requirement is met. Buy the next Parcours product to receive VIP {level}.",
    vipThresholdPending: "No active Parcours product is available for the next rank.",
    vipMax: "You have reached the maximum VIP level.",
    idCopied: "ID copied",
    idCopyFailed: "Could not copy the ID.",
    faq: "FAQ",
    password: "Password",
    securityPin: "Withdrawal PIN",
    adminAccessPin: "Change admin access PIN",
    support: "Support",
    companyDetails: "Axiom company details",
    application: "App",
    logout: "Log out",
    accountMenu: "Account",
    member: "Axiom member",
    installing: "Installing…",
    installHint: "Use your browser menu to install the app.",
    installSuccess: "App installed.",
    pinUnavailable: "Security PIN unavailable",
    pinUnavailableHint: "Contact support for help with your security PIN.",
  },
  ar: {
    deposit: "إيداع",
    withdraw: "سحب",
    statements: "السجلات المالية",
    leaderSalary: "راتب قائد الفريق",
    coupons: "قسائم",
    orders: "الطلبات",
    walletCard: "المحفظة",
    balance: "الرصيد الإجمالي (USDT)",
    depositBalance: "رصيد الإيداع (USDT)",
    memberId: "المعرّف",
    grade: "المستوى",
    team: "الفريق",
    myCompany: "شركتي",
    earnings: "الرصيد",
    rewards: "المكافآت",
    vipTitle: "مستوى VIP",
    vipAmountRemaining: "يلزم استثمار {amount} USDT إضافية من المشتريات الشخصية المدفوعة للمنتج التالي من Parcours.",
    vipReadyToBuy: "تم بلوغ مبلغ الاستثمار المطلوب. اشترِ منتج Parcours التالي للحصول على VIP {level}.",
    vipThresholdPending: "لا يوجد منتج Parcours نشط متاح للرتبة التالية.",
    vipMax: "لقد وصلت إلى أعلى مستوى VIP.",
    idCopied: "تم نسخ المعرّف",
    idCopyFailed: "تعذر نسخ المعرّف.",
    faq: "الأسئلة الشائعة",
    password: "كلمة المرور",
    securityPin: "رمز PIN للسحب",
    adminAccessPin: "تغيير رمز دخول الإدارة",
    support: "الدعم",
    companyDetails: "تفاصيل شركة Axiom",
    application: "التطبيق",
    logout: "تسجيل الخروج",
    accountMenu: "حسابي",
    member: "عضو Axiom",
    installing: "جارٍ التثبيت…",
    installHint: "استخدم قائمة المتصفح لتثبيت التطبيق.",
    installSuccess: "تم تثبيت التطبيق.",
    pinUnavailable: "رمز PIN غير متاح",
    pinUnavailableHint: "تواصل مع الدعم للمساعدة بشأن رمز PIN.",
  },
  zh: {
    deposit: "存款",
    withdraw: "提现",
    statements: "财务记录",
    leaderSalary: "团队负责人薪酬",
    coupons: "优惠券",
    orders: "订单",
    walletCard: "卡包",
    balance: "总余额 (USDT)",
    depositBalance: "充值余额 (USDT)",
    memberId: "编号",
    grade: "等级",
    team: "团队",
    myCompany: "我的企业",
    earnings: "余额",
    rewards: "奖励",
    vipTitle: "VIP等级",
    vipAmountRemaining: "还需 {amount} USDT 的个人付费投资才能满足下一个 Parcours 产品的要求。",
    vipReadyToBuy: "已达到累计投资要求。购买下一个 Parcours 产品即可获得 VIP {level}。",
    vipThresholdPending: "当前没有可购买的下一个 Parcours 产品。",
    vipMax: "您已达到最高VIP等级。",
    idCopied: "编号已复制",
    idCopyFailed: "无法复制编号。",
    faq: "常见问题",
    password: "密码",
    securityPin: "提现 PIN",
    adminAccessPin: "更改管理员访问 PIN",
    support: "支持",
    companyDetails: "Axiom 公司详情",
    application: "应用",
    logout: "退出登录",
    accountMenu: "我的账户",
    member: "Axiom 会员",
    installing: "正在安装…",
    installHint: "使用浏览器菜单安装应用。",
    installSuccess: "应用已安装。",
    pinUnavailable: "安全 PIN 不可用",
    pinUnavailableHint: "如需 PIN 帮助，请联系支持。",
  },
};

export default function AccountPage() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { t, lang } = useI18n();
  const copy = COPY[lang];
  const depositAmount = Number(user?.balanceUsdt);
  const earningsAmount = Number(user?.totalEarningsUsdt);
  const displayedBalance = Number.isFinite(earningsAmount) ? earningsAmount : 0;
  const [showPinModal, setShowPinModal] = useState(false);
  const [adminPin, setAdminPin] = useState("");
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [installing, setInstalling] = useState(false);
  const { data: userProducts = [] } = useQuery<any[]>({
    queryKey: ["/api/user/products"],
  });
  const vipConfigs = DEFAULT_VIP_CONFIGS;
  const vipProgress = calculateVipProgress(userProducts);
  const vipLevel = vipProgress.level;
  const currentVip = vipConfigs[vipLevel] ?? DEFAULT_VIP_CONFIGS[0];

  useEffect(() => {
    if ((window as any)._installPrompt) setInstallPrompt((window as any)._installPrompt);
    const onPrompt = (event: any) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const verifyPinMutation = useMutation({
    mutationFn: async (pin: string) => {
      const res = await apiRequest("POST", "/api/admin/verify-pin", { pin });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || t.incorrectPin);
      }
      return res.json();
    },
    onSuccess: () => {
      setShowPinModal(false);
      setAdminPin("");
      navigate("/admin");
    },
    onError: (error: Error) => toast({ title: error.message, variant: "destructive" }),
  });

  if (!user) return null;

  const phoneDigits = String(user.phone || "").replace(/\D/g, "");
  const maskedPhone = phoneDigits.length > 4
    ? `${phoneDigits.slice(0, 2)}${"*".repeat(phoneDigits.length - 4)}${phoneDigits.slice(-2)}`
    : "*".repeat(phoneDigits.length);
  const memberCode = user.referralCode || user.id;

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleInstall = async () => {
    if (!installPrompt) {
      toast({ title: copy.installHint });
      return;
    }
    setInstalling(true);
    try {
      await installPrompt.prompt();
      const result = await installPrompt.userChoice;
      if (result.outcome === "accepted") {
        toast({ title: copy.installSuccess });
        setInstallPrompt(null);
      }
    } catch {
      toast({ title: copy.installHint });
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyMemberId = async () => {
    try {
      await navigator.clipboard.writeText(String(memberCode));
      toast({ title: copy.idCopied });
    } catch {
      toast({ title: copy.idCopyFailed, variant: "destructive" });
    }
  };

  const openAdmin = () => {
    if (user.isAdminPasswordRequired === false) {
      navigate("/admin");
      return;
    }
    setShowPinModal(true);
  };


  return (
    <main className="ielp-home-page ielp-account-page" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="ielp-home-shell ielp-account-shell">
        <header className="ielp-home-header">
          <a className="ielp-home-brand" href="#/" aria-label="Axiom accueil" onClick={(event) => { event.preventDefault(); navigate("/"); }}>
            <DiamantBrand variant="on-dark" markSize={36} className="diamant-home-brand" />
          </a>
          <div className="ielp-home-header__actions">
            <LanguagePicker variant="home" />
          </div>
        </header>

        <div className="ielp-account-content">
          <section className="ielp-account-profile-card" aria-label={copy.accountMenu}>
            <button
              type="button"
              className="ielp-account-avatar-button"
              onClick={user.isAdmin ? openAdmin : undefined}
              aria-label={user.isAdmin ? t.adminPanel : copy.accountMenu}
              data-testid="button-account-menu"
            >
              <span className="ielp-account-avatar" aria-hidden="true">
                <DiamantBrand variant="on-light" markSize={62} showWordmark={false} />
              </span>
            </button>
            <div className="ielp-account-profile-copy">
              <h1 className="ielp-account-name" data-testid="account-profile-identity">
                {user.email || maskedPhone || copy.member}
              </h1>
              <div className="ielp-account-member-row">
                <span>{copy.memberId}.{memberCode}</span>
                <button
                  type="button"
                  className="ielp-account-copy-id"
                  onClick={handleCopyMemberId}
                  aria-label={copy.idCopied}
                  data-testid="button-copy-member-id"
                >
                  <Copy size={17} aria-hidden="true" />
                </button>
              </div>
              <div className="ielp-account-grade-row">
                <span>{copy.grade}</span>
                <strong>{currentVip.label}</strong>
                <Star size={18} strokeWidth={2.5} aria-hidden="true" />
              </div>
            </div>
          </section>

          <BalanceActionCard
            totalBalance={displayedBalance}
            depositBalance={Number.isFinite(depositAmount) ? depositAmount : 0}
            lang={lang}
            labels={{
              totalBalance: copy.balance,
              depositBalance: copy.depositBalance,
              deposit: copy.deposit,
              withdraw: copy.withdraw,
              actionsLabel: copy.accountMenu,
            }}
            testIdPrefix="account"
            className="ielp-account-balance-card"
          />

          <section className="ielp-account-links" aria-label={copy.accountMenu}>
            <h2>{copy.accountMenu}</h2>
            <button
              type="button"
              className="ielp-account-link"
              onClick={() => navigate("/history")}
              data-testid="account-link-statements"
            >
              <span>{copy.statements}</span>
              <ChevronRight size={21} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ielp-account-link"
              onClick={() => navigate("/salary-bonus")}
              data-testid="account-link-leader-salary"
              aria-label={copy.leaderSalary}
            >
              <span>{copy.leaderSalary}</span>
              <ChevronRight size={21} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ielp-account-link"
              onClick={() => navigate("/gift-code")}
              data-testid="account-link-coupons"
            >
              <span>{copy.coupons}</span>
              <ChevronRight size={21} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ielp-account-link"
              onClick={() => navigate("/change-password")}
              data-testid="account-link-password"
            >
              <span>{copy.password}</span>
              <ChevronRight size={21} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ielp-account-link"
              onClick={() => void handleInstall()}
              disabled={installing}
              data-testid="account-link-application"
            >
              <span>{installing ? copy.installing : copy.application}</span>
            </button>
            <button
              type="button"
              className="ielp-account-link ielp-account-link--logout"
              onClick={() => void handleLogout()}
              data-testid="button-account-logout"
            >
              <span>{copy.logout}</span>
            </button>
          </section>
        </div>

      </div>

      <FloatingSupport placement="home" />

      <Dialog open={showPinModal} onOpenChange={setShowPinModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-center">{t.adminAccessCode}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              type="password"
              value={adminPin}
              onChange={(event) => setAdminPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder={t.pinPlaceholder}
              className="text-center text-2xl tracking-widest"
              maxLength={4}
              data-testid="input-admin-pin"
            />
            <Button
              onClick={() => {
                if (adminPin.length !== 4) {
                  toast({ title: t.pinMinLength, variant: "destructive" });
                  return;
                }
                verifyPinMutation.mutate(adminPin);
              }}
              disabled={verifyPinMutation.isPending || adminPin.length !== 4}
              className="w-full"
              data-testid="button-verify-pin"
              style={{ backgroundColor: "#a8cf3f", color: "#171925" }}
            >
              {verifyPinMutation.isPending ? "Verifying…" : t.confirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}