import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_WITHDRAWAL_FEE_PERCENT } from "@shared/withdrawal-fees";
import {
  DEFAULT_MIN_DEPOSIT_USDT,
  DEFAULT_MIN_WITHDRAWAL_USDT,
  DEFAULT_MAX_WITHDRAWALS_PER_DAY,
  DEFAULT_WITHDRAWAL_END_HOUR,
  DEFAULT_WITHDRAWAL_START_HOUR,
} from "@shared/financial-settings";
import { getContent } from "@/lib/content";
import { DEFAULT_REFERRAL_COMMISSION_RATES } from "@shared/referral-commission-settings";

function FaqItem({ question, children }: { question: string; children: ReactNode }) {
  return (
    <article className="space-y-1.5">
      <h3 className="font-semibold text-[#26352d]">{question}</h3>
      <div className="whitespace-pre-line text-sm leading-6 text-[#3f4d45]">{children}</div>
    </article>
  );
}

function formatUsdtAmount(value: number): string {
  return `${value.toLocaleString("fr-FR", { maximumFractionDigits: 6 })} USDT`;
}

function settingAmount(value: string | undefined, fallback: string): number {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : Number(fallback);
}

export default function RulesPage() {
  const { data: settings } = useQuery<Record<string, string>>({
    queryKey: ["/api/settings"],
  });

  const minDeposit = settings?.minDepositUsdt || DEFAULT_MIN_DEPOSIT_USDT;
  const minWithdrawal = settings?.minWithdrawalUsdt || DEFAULT_MIN_WITHDRAWAL_USDT;
  const withdrawalFees = settings?.withdrawalFees ?? String(DEFAULT_WITHDRAWAL_FEE_PERCENT);
  const withdrawalStartHour = settings?.withdrawalStartHour || DEFAULT_WITHDRAWAL_START_HOUR;
  const withdrawalEndHour = settings?.withdrawalEndHour || DEFAULT_WITHDRAWAL_END_HOUR;
  const maxWithdrawalsPerDay = settings?.maxWithdrawalsPerDay || DEFAULT_MAX_WITHDRAWALS_PER_DAY;
  const lv1 = settings?.level1Commission ?? DEFAULT_REFERRAL_COMMISSION_RATES.level1Commission;
  const lv2 = settings?.level2Commission ?? DEFAULT_REFERRAL_COMMISSION_RATES.level2Commission;
  const lv3 = settings?.level3Commission ?? DEFAULT_REFERRAL_COMMISSION_RATES.level3Commission;
  const lv4 = settings?.level4Commission ?? DEFAULT_REFERRAL_COMMISSION_RATES.level4Commission;

  const rPageTitle = getContent(settings, "content_rulespage_pageTitle", "Règles de la plateforme Axiom");
  const rS1Title = getContent(settings, "content_rulespage_s1Title", "1. Utilisation des produits Axiom");
  const rS1b1 = getContent(settings, "content_rulespage_s1b1", "Chaque produit affiche son prix, sa durée et ses conditions avant l'achat.");
  const rS1b2 = getContent(settings, "content_rulespage_s1b2", "Pour tout nouvel achat, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs conservent leur calendrier de gains. Aucune collecte manuelle n’est nécessaire.");
  const rS1b3 = getContent(settings, "content_rulespage_s1b3", "Consultez les informations du produit avant de confirmer.");
  const productsTitle = getContent(settings, "content_rulespage_productsTitle", "Produits");
  const productsQuestion = getContent(settings, "content_rulespage_productsQuestion", "Comment choisir et acheter un produit ?");
  const productsAnswer = getContent(settings, "content_rulespage_productsAnswer", "Tous les produits sont regroupés dans une seule liste. Consultez le prix, la durée et les gains indiqués sur chaque fiche avant de confirmer votre achat.");
  const earningsQuestion = getContent(settings, "content_rulespage_earningsQuestion", "Quand les gains des produits sont-ils crédités ?");
  const earningsAnswer = getContent(settings, "content_rulespage_earningsAnswer", "Pour tout nouvel achat, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs conservent leur calendrier de gains. Aucune collecte manuelle n’est nécessaire.");
  const balancesQuestion = getContent(settings, "content_rulespage_balancesQuestion", "Comment les soldes sont-ils utilisés ?");
  const balancesAnswer = getContent(settings, "content_rulespage_balancesAnswer", "Les achats utilisent d’abord le solde de dépôt, puis le solde des gains si nécessaire. Les retraits sont effectués depuis le solde des gains.");
  const rS2Title = getContent(settings, "content_rulespage_s2Title", "2. Dépôts et retraits");
  const depositQuestion = getContent(settings, "content_rulespage_depositQuestion", "Comment déposer des USDT ?");
  const depositAnswer = getContent(settings, "content_rulespage_depositAnswer", "Effectuez votre dépôt en USDT en utilisant exactement le réseau indiqué sur la page de dépôt pour l’adresse ou le QR code sélectionné. N’envoyez pas un autre actif ou depuis un réseau différent.");
  const withdrawalQuestion = getContent(settings, "content_rulespage_withdrawalQuestion", "Quelles sont les conditions de retrait ?");
  const withdrawalAnswer = getContent(settings, "content_rulespage_withdrawalAnswer", "Les retraits sont effectués en USDT BEP20 depuis le solde des gains. Les montants minimum, frais, horaires et limites par jour affichés ci-dessous suivent les réglages actuels.");
  const rS3Title = getContent(settings, "content_rulespage_s3Title", "3. Programme de parrainage");
  const referralQuestion = getContent(settings, "content_rulespage_referralQuestion", "Comment sont calculées les commissions de parrainage ?");
  const referralAnswer = getContent(settings, "content_rulespage_referralAnswer", "Les taux ci-dessous sont ceux configurés pour chaque niveau de parrainage et s’appliquent aux achats payants admissibles de vos filleuls. Consultez les conditions du programme; toute fraude ou création de comptes multiples peut entraîner une suspension.");
  const rS3b4 = getContent(settings, "content_rulespage_s3b4", "Toute fraude, tentative de manipulation ou utilisation de comptes multiples peut entraîner la suspension du compte.");
  const rS5Title = getContent(settings, "content_rulespage_s5Title", "4. Sécurité");
  const rS5b1 = getContent(settings, "content_rulespage_s5b1", "Chaque membre est responsable de la sécurité de son mot de passe et de ses moyens de paiement.");
  const rS5b2 = getContent(settings, "content_rulespage_s5b2", "Ne partagez jamais vos identifiants, codes de validation ou adresse de portefeuille.");
  const rS5b3 = getContent(settings, "content_rulespage_s5b3", "Le support officiel Axiom ne vous demandera jamais votre mot de passe ni vos codes confidentiels.");

  return (
    <div className="flex min-h-screen flex-col text-[#26352d]" style={{ background: "#f8f9fa", color: "#26352d" }}>
      <header className="ielp-rules-header flex items-center border-b border-[#dbe8df] bg-[#087a38] px-4 py-3 text-white">
        <Link href="/account">
          <button className="p-1" data-testid="button-back" aria-label="Retour">
            <ChevronLeft className="w-6 h-6 text-white" />
          </button>
        </Link>
        <h1 className="flex-1 pr-6 text-center text-lg font-semibold text-white">{rPageTitle}</h1>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-6">
        <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="ielp-rules-heading border-l-4 border-[#00a651] pl-3 text-lg font-bold text-[#087a38]">{rS1Title}</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-[#3f4d45]">
            <li>{rS1b1}</li>
            <li>{rS1b2}</li>
            <li>{rS1b3}</li>
          </ul>
        </section>

        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="ielp-rules-heading border-l-4 border-[#00a651] pl-3 text-lg font-bold text-[#087a38]">
            {productsTitle}
          </h2>
          <div className="space-y-4">
            <FaqItem question={productsQuestion}><p>{productsAnswer}</p></FaqItem>
            <FaqItem question={earningsQuestion}><p>{earningsAnswer}</p></FaqItem>
            <FaqItem question={balancesQuestion}><p>{balancesAnswer}</p></FaqItem>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="ielp-rules-heading border-l-4 border-[#00a651] pl-3 text-lg font-bold text-[#087a38]">{rS2Title}</h2>
          <FaqItem question={depositQuestion}>
            <p>{depositAnswer}</p>
            <p className="mt-2">Minimum actuel : {formatUsdtAmount(settingAmount(minDeposit, DEFAULT_MIN_DEPOSIT_USDT))}.</p>
          </FaqItem>
          <FaqItem question={withdrawalQuestion}>
            <p>{withdrawalAnswer}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Minimum actuel : {formatUsdtAmount(settingAmount(minWithdrawal, DEFAULT_MIN_WITHDRAWAL_USDT))}.</li>
              <li>Frais actuels : {Number(withdrawalFees).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}% du montant demandé.</li>
              <li>Réseau : USDT BEP20.</li>
              <li>Horaires : {withdrawalStartHour}h00 – {withdrawalEndHour}h00.</li>
              <li>Maximum : {maxWithdrawalsPerDay} retrait(s) par jour et par utilisateur.</li>
            </ul>
          </FaqItem>
        </section>

        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="ielp-rules-heading border-l-4 border-[#00a651] pl-3 text-lg font-bold text-[#087a38]">{rS3Title}</h2>
          <FaqItem question={referralQuestion}>
            <p>{referralAnswer}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Niveau 1 : {lv1}%.</li>
              <li>Niveau 2 : {lv2}%.</li>
              <li>Niveau 3 : {lv3}%.</li>
              <li>Niveau 4 : {lv4}%.</li>
            </ul>
            <p className="mt-2">{rS3b4}</p>
          </FaqItem>
        </section>

        <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="ielp-rules-heading border-l-4 border-[#00a651] pl-3 text-lg font-bold text-[#087a38]">{rS5Title}</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-[#3f4d45]">
            <li>{rS5b1}</li>
            <li>{rS5b2}</li>
            <li>{rS5b3}</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
