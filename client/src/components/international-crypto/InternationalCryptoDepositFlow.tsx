import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, History, Loader2 } from "lucide-react";
import { INTERNATIONAL_CRYPTO_METHODS } from "@shared/international-crypto";
import { DEFAULT_MIN_DEPOSIT_USDT } from "@shared/financial-settings";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { FloatingSupport } from "@/components/floating-support";
import { AuthSceneBackground } from "@/components/auth-scene";
import { Link, useLocation } from "wouter";
import bnbIcon from "@/assets/crypto/bnb.png";
import ethereumIcon from "@/assets/crypto/ethereum.png";
import paypalUsdIcon from "@/assets/crypto/paypal-usd.png";
import polygonIcon from "@/assets/crypto/polygon.png";
import tetherIcon from "@/assets/crypto/tether.png";
import tronIcon from "@/assets/crypto/tron.png";
import usdCoinIcon from "@/assets/crypto/usd-coin.png";
import {
  InternationalCryptoCurrencyList,
  InternationalCryptoPaymentDetail,
  type InternationalCryptoOption,
  type InternationalCryptoPaymentStatus,
} from "./index";

type DepositStage = "methods" | "payment";

type InternationalCryptoPayment = {
  depositId: number;
  paymentId: string;
  payAddress: string;
  payAmount: string;
  payCurrency: string;
  network: string;
  qrCode: string;
  minimumUsdtAmount: string;
  methodLabel: string;
};

type ProviderDepositStatus = "pending" | "processing" | "review" | "approved" | "rejected";

function paymentStatus(status?: ProviderDepositStatus): InternationalCryptoPaymentStatus {
  if (status === "approved") return "confirmed";
  if (status === "rejected" || status === "review") return "failed";
  if (status === "processing") return "confirming";
  return "waiting";
}

function buildPaymentNotes({
  method,
  minimumDepositUsdt,
  payment,
}: {
  method?: (typeof INTERNATIONAL_CRYPTO_METHODS)[number];
  minimumDepositUsdt: number;
  payment: InternationalCryptoPayment;
}) {
  const token = method?.token || payment.payCurrency.toUpperCase();
  const network = payment.network || method?.network || "le réseau affiché";

  return [
    `Note — dépôt ${method?.label || token} sur ${network}.`,
    `1. Copiez l’adresse ou scannez le code QR. Envoyez uniquement ${token} sur ${network}.`,
    `2. Envoyez au moins ${payment.payAmount} ${token}. Vous pouvez envoyer davantage; le montant réellement reçu sera pris en compte.`,
    `3. Le minimum de crédit est de ${minimumDepositUsdt} USDT. Le montant affiché tient aussi compte du minimum technique de ce réseau.`,
    "4. N’envoyez pas un autre actif ni depuis un autre réseau. Un réseau incorrect ou un montant différent peut retarder la confirmation et nécessiter une vérification.",
    "5. Après confirmation, le montant effectivement reçu est converti en USDT et crédité sur votre solde de dépôts. Axiom prend en charge les frais de traitement; les frais réseau de votre portefeuille restent séparés.",
    "6. Le délai dépend des confirmations de la blockchain. Ne renvoyez pas le paiement. Revenez vérifier le statut de cette même demande.",
  ].join("\n");
}

const METHOD_ICONS: Record<string, string> = {
  usdtbsc: tetherIcon,
  usdcbsc: usdCoinIcon,
  bnbbsc: bnbIcon,
  usdttrc20: tetherIcon,
  trx: tronIcon,
  eth: ethereumIcon,
  usdterc20: tetherIcon,
  usdc: usdCoinIcon,
  pyusd: paypalUsdIcon,
  maticmainnet: polygonIcon,
  usdtmatic: tetherIcon,
  usdcmatic: usdCoinIcon,
};

const NETWORK_ICONS: Record<string, string> = {
  usdtbsc: bnbIcon,
  usdcbsc: bnbIcon,
  bnbbsc: bnbIcon,
  usdttrc20: tronIcon,
  trx: tronIcon,
  eth: ethereumIcon,
  usdterc20: ethereumIcon,
  usdc: ethereumIcon,
  pyusd: ethereumIcon,
  maticmainnet: polygonIcon,
  usdtmatic: polygonIcon,
  usdcmatic: polygonIcon,
};

export default function InternationalCryptoDepositFlow() {
  const [, navigate] = useLocation();
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const { data: settings } = useQuery<Record<string, string>>({ queryKey: ["/api/settings"] });
  const [stage, setStage] = useState<DepositStage>("methods");
  const [selectedOption, setSelectedOption] = useState<InternationalCryptoOption | null>(null);
  const [payment, setPayment] = useState<InternationalCryptoPayment | null>(null);
  const [providerStatus, setProviderStatus] = useState<ProviderDepositStatus>("pending");
  const [copied, setCopied] = useState<"address" | "amount" | null>(null);
  const configuredMinimumDepositUsdt = Number(settings?.minDepositUsdt);
  const fallbackMinimumDepositUsdt = Number(DEFAULT_MIN_DEPOSIT_USDT);
  const minimumDepositUsdt = Number.isFinite(configuredMinimumDepositUsdt) && configuredMinimumDepositUsdt > 0
    ? configuredMinimumDepositUsdt
    : fallbackMinimumDepositUsdt;
  const selectedMethod = selectedOption
    ? INTERNATIONAL_CRYPTO_METHODS.find((method) => method.code === selectedOption.id)
    : undefined;
  const moveToStage = (nextStage: DepositStage) => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
    setStage(nextStage);
  };
  const paymentNotes = payment
    ? buildPaymentNotes({
        method: selectedMethod,
        minimumDepositUsdt: Number(payment.minimumUsdtAmount) || minimumDepositUsdt,
        payment,
      })
    : "";

  const createPayment = useMutation({
    mutationFn: async (option: InternationalCryptoOption) => {
      const response = await apiRequest("POST", "/api/crypto-deposits/international", {
        payCurrency: option.id,
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || "Impossible de créer le dépôt.");
      }
      return response.json() as Promise<InternationalCryptoPayment>;
    },
    onSuccess: (result) => {
      setPayment(result);
      setProviderStatus("pending");
      moveToStage("payment");
      setCopied(null);
    },
    onError: (error: Error) => {
      setSelectedOption(null);
      moveToStage("methods");
      toast({
        title: "Dépôt indisponible",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const checkStatus = useMutation({
    mutationFn: async () => {
      if (!payment) throw new Error("Aucun dépôt à vérifier.");
      const response = await apiRequest("GET", `/api/crypto-deposits/${encodeURIComponent(payment.paymentId)}/status`);
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || "Impossible de vérifier le dépôt.");
      }
      return response.json() as Promise<{
        status: ProviderDepositStatus;
        creditedUsdtAmount?: string | null;
      }>;
    },
    onSuccess: (result) => {
      setProviderStatus(result.status);
      if (result.status === "approved") {
        void refreshUser();
        queryClient.invalidateQueries({ queryKey: ["/api/deposits/history"] });
        toast({
          title: "Dépôt confirmé",
          description: result.creditedUsdtAmount
            ? `${result.creditedUsdtAmount} USDT ont été crédités sur votre solde de dépôts.`
            : "Le montant reçu a été converti en USDT et crédité sur votre solde de dépôts.",
        });
      }
    },
    onError: (error: Error) => toast({
      title: "Vérification en attente",
      description: error.message,
      variant: "destructive",
    }),
  });

  const copyValue = async (value: string, field: "address" | "amount") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      window.setTimeout(() => setCopied(null), 2200);
      toast({ title: field === "address" ? "Adresse copiée" : "Montant copié" });
    } catch {
      toast({
        title: "Copie impossible",
        description: "Sélectionnez le texte et copiez-le manuellement.",
        variant: "destructive",
      });
    }
  };

  const options: InternationalCryptoOption[] = INTERNATIONAL_CRYPTO_METHODS.map((method) => ({
    id: method.code,
    label: method.label,
    token: method.token,
    network: method.network,
    description: `${method.token} · ${method.network}`,
    iconSrc: METHOD_ICONS[method.code],
    networkIconSrc: NETWORK_ICONS[method.code],
    disabled: createPayment.isPending,
  }));
  const backFromPayment = () => {
    setPayment(null);
    setSelectedOption(null);
    moveToStage("methods");
  };

  return (
    <main
      className="ielp-deposit-page icx-stable relative isolate flex min-h-screen flex-col pb-10 text-white"
      style={{ backgroundColor: "#030916" }}
    >
      <AuthSceneBackground />
      <header className="icx-page-header sticky top-0 z-20 flex h-[52px] shrink-0 items-center gap-3 px-3 text-white shadow-[0_2px_8px_rgba(0,5,30,.28)]">
        <button
          type="button"
          onClick={() => {
            if (stage === "payment") backFromPayment();
            else navigate("/");
          }}
          disabled={createPayment.isPending}
          className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/10"
          aria-label="Retour"
        >
          <ArrowLeft size={24} strokeWidth={2} />
        </button>
        <div className="flex-1 text-center">
          <h1 className="text-[19px] font-semibold">
            {stage === "payment" ? "Dépôt" : "Méthode de dépôt"}
          </h1>
        </div>
        {stage === "methods" ? (
          <span className="h-10 w-10 shrink-0" aria-hidden="true" />
        ) : (
          <Link
            href="/deposit-history"
            className="icx-history-link flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/10"
            aria-label="Historique des dépôts"
          >
            <History size={21} />
          </Link>
        )}
      </header>

      <div className="icx-flow-content mx-auto w-full max-w-xl flex-1 px-4 pt-4">
        {stage === "methods" && (
          <>
            <InternationalCryptoCurrencyList
              options={options}
              onSelect={(option) => {
                setSelectedOption(option);
                setPayment(null);
                setProviderStatus("pending");
                setCopied(null);
                moveToStage("payment");
                createPayment.mutate(option);
              }}
            />
          </>
        )}

        {stage === "payment" && !payment && (
          <section
            className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-[20px] border border-white/15 bg-white/10 p-6 text-center text-white shadow-[0_10px_28px_rgba(0,35,18,.12)] backdrop-blur-sm"
            role="status"
            aria-live="polite"
          >
            <Loader2 size={28} className="animate-spin" aria-hidden="true" />
            <p className="font-semibold">Préparation de l’adresse de dépôt…</p>
            <p className="text-sm text-white/70">La demande est créée au minimum requis pour ce réseau.</p>
          </section>
        )}

        {stage === "payment" && payment && (
          <InternationalCryptoPaymentDetail
            token={selectedMethod?.token || payment.payCurrency}
            network={payment.network}
            iconSrc={selectedMethod ? METHOD_ICONS[selectedMethod.code] : undefined}
            networkIconSrc={selectedMethod ? NETWORK_ICONS[selectedMethod.code] : undefined}
            minimumPayAmount={payment.payAmount}
            minimumPayCurrency={selectedMethod?.token || payment.payCurrency.toUpperCase()}
            minimumUsdtAmount={payment.minimumUsdtAmount || String(minimumDepositUsdt)}
            address={payment.payAddress}
            qrDataUrl={payment.qrCode}
            status={paymentStatus(providerStatus)}
            noteText={paymentNotes}
            onCopyAddress={() => void copyValue(payment.payAddress, "address")}
            onCopyAmount={() => void copyValue(payment.payAmount, "amount")}
            onCheckStatus={() => checkStatus.mutate()}
            addressCopied={copied === "address"}
            amountCopied={copied === "amount"}
            isCheckingStatus={checkStatus.isPending}
            checkStatusLabel={checkStatus.isPending ? "Vérification…" : "VALIDER LE DÉPÔT"}
          />
        )}
      </div>

      <FloatingSupport placement="home" />
    </main>
  );
}
