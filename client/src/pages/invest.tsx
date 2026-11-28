import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Image as ImageIcon, Loader2, AlertTriangle, Settings } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { DiamantBrand } from "@/components/diamant-brand";
import { rebrandText } from "@/lib/content";
import type { Product } from "@shared/schema";
import { getProductImageUrl } from "@/lib/product-visuals";


interface ProductWithOwnership extends Product {
  isOwned: boolean;
  ownedCount?: number;
}

export default function InvestPage() {
  const { user, refreshUser } = useAuth();
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const [confirmProduct, setConfirmProduct] = useState<ProductWithOwnership | null>(null);

  const { data: products, isLoading } = useQuery<ProductWithOwnership[]>({
    queryKey: ["/api/products"],
  });

  const purchaseMutation = useMutation({
    mutationFn: async (productId: number) => {
      const response = await apiRequest("POST", `/api/products/${productId}/purchase`, {});
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || t.errorOccurred);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/products"] });
      refreshUser();
      setConfirmProduct(null);
      toast({ title: t.purchaseSuccess, description: t.purchaseSuccessDescription });
    },
    onError: (error: any) => {
      setConfirmProduct(null);
      toast({ title: error.message || t.errorOccurred, variant: "destructive" });
    },
  });

  if (!user) return null;

  const currency = "USDT";
  const balance = parseFloat(user.balanceUsdt || "0");
  const paidProducts = products?.filter(p => !p.isFree) || [];

  return (
    <div className="flex flex-col min-h-full" style={{ background: "#000000" }}>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 shadow-sm" style={{ background: "linear-gradient(135deg, #078438 0%, #034c25 100%)" }}>
        <DiamantBrand variant="on-dark" markSize={28} className="text-xs" />
      </div>

      {/* Products grid */}
      <div className="flex-1 overflow-y-auto pb-16 px-2 pt-3">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2">
            {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-64 w-full rounded-2xl" />)}
          </div>
        ) : paidProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {paidProducts.map((product) => {
              const img = getProductImageUrl(product.imageUrl);
              const isConfiguredForUsdt = product.currency === "USDT";
              const usdtSetupLabel = lang === "en" ? "USDT setup required" : "À configurer en USDT";
              return (
                <div
                  key={product.id}
                  className="bg-white rounded-2xl shadow-sm overflow-hidden flex flex-col"
                  data-testid={`product-card-${product.id}`}
                >
                  <div className="text-center pt-3 pb-1 px-2">
                    <p className="font-bold text-gray-800 text-sm">{rebrandText(product.name)}</p>
                  </div>

                  <div className="mx-3 my-2 rounded-xl overflow-hidden" style={{ height: 110 }}>
                    {img ? (
                      <img src={img} alt={rebrandText(product.name)} className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-gray-100 text-gray-400" aria-label="Aucune image configurée">
                        <ImageIcon className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="px-3 pb-1 space-y-0.5">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400 text-[11px]">{t.price}</span>
                      <span className="font-bold text-[11px]" style={{ color: "#E8192C" }}>
                        {isConfiguredForUsdt ? `${currency} ${Number(product.price).toLocaleString()}` : usdtSetupLabel}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400 text-[11px]">{t.dailyRevenue}</span>
                      <span className="font-bold text-[11px]" style={{ color: "#E8192C" }}>
                        {isConfiguredForUsdt ? `${currency} ${Number(product.dailyEarnings).toLocaleString()}` : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400 text-[11px]">{t.totalRevenue}</span>
                      <span className="font-bold text-[11px]" style={{ color: "#E8192C" }}>
                        {isConfiguredForUsdt ? `${currency} ${Number(product.totalReturn).toLocaleString()}` : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400 text-[11px]">{t.period}</span>
                      <span className="font-bold text-[11px]" style={{ color: "#E8192C" }}>
                        {product.cycleDays} {t.ordersDaysLbl}
                      </span>
                    </div>
                  </div>

                  <div className="mt-auto px-3 pb-3 pt-2">
                    <p className="text-gray-800 font-black text-base text-center mb-2">
                      {isConfiguredForUsdt ? `${currency} ${Number(product.price).toLocaleString()}` : usdtSetupLabel}
                    </p>
                    <div className="flex justify-center">
                      <button
                        onClick={() => setConfirmProduct(product)}
                        disabled={!isConfiguredForUsdt || product.isUnavailable}
                        className="px-6 py-1.5 rounded-lg text-sm font-bold text-white shadow disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{ background: "#E8192C" }}
                        data-testid={`button-purchase-${product.id}`}
                      >
                        {!isConfiguredForUsdt ? usdtSetupLabel : product.isUnavailable ? (lang === "en" ? "Unavailable" : "Indisponible") : t.buy}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12">
            <Settings className="w-16 h-16 text-white/40 mx-auto mb-4" />
            <p className="text-white/70">{t.noProducts}</p>
          </div>
        )}
      </div>

      {/* ══ Purchase confirm modal ══ */}
      {confirmProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60"
          style={{ alignItems: "center" }}
          onClick={() => setConfirmProduct(null)}
        >
          <div
            className="w-full mx-4 rounded-3xl overflow-hidden shadow-2xl"
            style={{ background: "#ffffff", maxWidth: 420 }}
            onClick={e => e.stopPropagation()}
          >
            {/* ── Image produit centrée ── */}
            <div
              className="flex items-center justify-center"
              style={{ background: "#f8f8f8", height: 200 }}
            >
              {getProductImageUrl(confirmProduct.imageUrl) ? (
                <img
                  src={getProductImageUrl(confirmProduct.imageUrl)!}
                  alt={confirmProduct.name}
                  style={{ height: 180, maxWidth: "90%", objectFit: "contain" }}
                />
              ) : (
                <div className="flex h-[180px] items-center justify-center text-gray-400" aria-label="Aucune image configurée">
                  <ImageIcon className="h-10 w-10" aria-hidden="true" />
                </div>
              )}
            </div>

            {/* ── Prix + nom ── */}
            <div className="px-5 pt-4 pb-2">
              <p
                className="font-black"
                style={{ fontSize: 24, color: "#E8192C", lineHeight: 1.2 }}
              >
                {currency} {Number(confirmProduct.price).toLocaleString()}
              </p>
              <p style={{ fontSize: 14, color: "#555", marginTop: 2 }}>
                {confirmProduct.name}
              </p>
            </div>

            {/* ── Séparateur ── */}
            <div style={{ height: 1, background: "#f0f0f0", margin: "0 20px" }} />

            {/* ── Description ── */}
            <div className="px-5 py-3 text-center">
              <p style={{ fontSize: 13, color: "#333", fontWeight: 600 }}>
                {t.investConfirmDesc}
              </p>
              <p style={{ fontSize: 12, color: "#888", marginTop: 3, lineHeight: 1.5 }}>
                {lang === "en"
                  ? "You can buy multiple devices to increase your earnings"
                  : "Vous pouvez acheter plusieurs appareils pour augmenter vos revenus"}
              </p>
            </div>

            {/* ── Alerte solde insuffisant ── */}
            {balance < parseFloat(String(confirmProduct.price)) && (
              <div className="mx-5 mb-2 flex items-center gap-2 p-2.5 rounded-xl"
                style={{ background: "#fff2f2", border: "1px solid #fca5a5" }}>
                <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: "#E8192C" }} />
                <p className="text-xs" style={{ color: "#E8192C" }}>
                  {t.investInsufficient.replace(
                    "{0}",
                    `${currency} ${(parseFloat(String(confirmProduct.price)) - balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  )}
                </p>
              </div>
            )}

            {/* ── Stats 3 colonnes ── */}
            <div
              className="flex"
              style={{
                margin: "0 20px 16px",
                border: "1px solid #eee",
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              {[
                { value: `${confirmProduct.cycleDays} ${t.ordersDaysLbl}`, label: t.period },
                { value: `${currency} ${Number(confirmProduct.dailyEarnings).toLocaleString()}`, label: t.dailyRevenue },
                { value: `${currency} ${Number(confirmProduct.totalReturn).toLocaleString()}`, label: t.totalRevenue },
              ].map((stat, i) => (
                <div
                  key={i}
                  className="flex-1 flex flex-col items-center py-3"
                  style={{ borderRight: i < 2 ? "1px solid #eee" : "none" }}
                >
                  <p style={{ fontSize: 13, fontWeight: 800, color: "#E8192C", lineHeight: 1.3 }}>
                    {stat.value}
                  </p>
                  <p style={{ fontSize: 11, color: "#888", marginTop: 2, textAlign: "center", lineHeight: 1.3 }}>
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            {/* ── Boutons ── */}
            <div
              className="flex"
              style={{ borderTop: "1px solid #f0f0f0" }}
            >
              <button
                onClick={() => setConfirmProduct(null)}
                className="flex-1 font-semibold active:opacity-70 transition-opacity"
                style={{
                  padding: "17px 0",
                  fontSize: 16,
                  color: "#555",
                  background: "#e8e8e8",
                  border: "none",
                  borderBottomLeftRadius: 24,
                }}
                data-testid="button-cancel-purchase"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => purchaseMutation.mutate(confirmProduct.id)}
                disabled={purchaseMutation.isPending || balance < parseFloat(String(confirmProduct.price))}
                className="flex-1 font-bold text-white flex items-center justify-center gap-2 active:opacity-80 disabled:opacity-50 transition-opacity"
                style={{
                  padding: "17px 0",
                  fontSize: 16,
                  background: "#E8192C",
                  border: "none",
                  borderBottomRightRadius: 24,
                }}
                data-testid="button-confirm-purchase"
              >
                {purchaseMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {t.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
