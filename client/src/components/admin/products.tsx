import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useConfirmDialog, useTextPromptDialog } from "@/components/ui/confirm-dialog-provider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { rebrandText } from "@/lib/content";
import { Edit, Image as ImageIcon, Loader2, Plus, Trash2, ShoppingBag } from "lucide-react";
import type { Product } from "@shared/schema";
import { DEFAULT_EXPLORE_CYCLE_DAYS } from "@shared/product-settings";
import ImageUploader from "@/components/admin/image-uploader";
import { getProductImageUrl } from "@/lib/product-visuals";

const productSchema = z.object({
  name: z.string().min(2, "Nom requis"),
  price: z.string().min(1, "Prix requis"),
  dailyEarnings: z.string().min(1, "Gains journaliers requis"),
  cycleDays: z.string().min(1, "Durée requise"),
  imageUrl: z.string().optional(),
  maxOwned: z.string().optional(),
  stockPercentage: z.number().min(0).max(100).optional(),
});

type ProductForm = z.infer<typeof productSchema>;

// ─── ImageUploadField ────────────────────────────────────────────────────────
function ImageUploadField({ form }: { form: any }) {
  const currentValue: string = form.watch("imageUrl") || "";
  return (
    <FormField
      control={form.control}
      name="imageUrl"
      render={() => (
        <FormItem>
          <FormLabel>Image <span className="text-muted-foreground font-normal">(optionnel)</span></FormLabel>
          <ImageUploader
            value={currentValue}
            onChange={(url) => form.setValue("imageUrl", url, { shouldValidate: true, shouldDirty: true })}
            label=""
            previewHeight={112}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

// ─── ProductFormFields ───────────────────────────────────────────────────────
interface ProductFormFieldsProps {
  form: any;
  isPending: boolean;
  submitLabel: string;
  currency: "USDT";
  onSubmit: (data: ProductForm) => void;
}

function ProductFormFields({ form, isPending, submitLabel, currency, onSubmit }: ProductFormFieldsProps) {
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {/* Name */}
      <FormField control={form.control} name="name" render={({ field }) => (
        <FormItem>
          <FormLabel>Nom du produit</FormLabel>
          <FormControl><Input {...field} placeholder="Ex. Produit 1" /></FormControl>
          <FormMessage />
        </FormItem>
      )} />

      {/* Price + Daily */}
      <div className="grid grid-cols-2 gap-4">
        <FormField control={form.control} name="price" render={({ field }) => (
          <FormItem>
            <FormLabel>Prix ({currency})</FormLabel>
            <FormControl><Input {...field} type="number" placeholder="Ex: 15000" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="dailyEarnings" render={({ field }) => (
          <FormItem>
            <FormLabel>Gains/jour ({currency})</FormLabel>
            <FormControl><Input {...field} type="number" placeholder="Ex: 300" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
      </div>

      {/* Cycle */}
      <FormField control={form.control} name="cycleDays" render={({ field }) => (
        <FormItem>
          <FormLabel>Durée (jours)</FormLabel>
          <FormControl><Input {...field} type="number" /></FormControl>
          <FormMessage />
        </FormItem>
      )} />

      {/* Total return preview */}
      {form.watch("price") && form.watch("dailyEarnings") && form.watch("cycleDays") && (
        <div className="bg-primary/10 rounded-lg p-3 text-sm">
          <p className="text-muted-foreground">Retour total estimé :</p>
          <p className="font-bold text-primary text-lg">
             {(parseFloat(form.watch("dailyEarnings") || "0") * parseInt(form.watch("cycleDays") || "0")).toLocaleString()} {currency}
          </p>
        </div>
      )}

      {/* Conditions */}
      <div className="border rounded-lg p-3 space-y-3 bg-muted/30">
        <p className="text-sm font-semibold text-foreground flex items-center gap-2">
          <ShoppingBag className="w-4 h-4" /> Conditions d'achat
        </p>
        <div className="grid grid-cols-2 gap-3">
          <FormField control={form.control} name="maxOwned" render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Max achats / utilisateur</FormLabel>
              <FormControl>
                <Input {...field} type="number" min="0" placeholder="0 = illimité" />
              </FormControl>
              <p className="text-[10px] text-muted-foreground">0 = illimité</p>
              <FormMessage />
            </FormItem>
          )} />
        </div>
      </div>

      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
        <p className="text-sm font-semibold text-emerald-800">Crédit automatique après 24 heures</p>
        <p className="mt-0.5 text-[11px] text-emerald-700">
          Pour chaque nouvel achat, les gains sont crédités après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions.
        </p>
      </div>

      {/* Stock percentage */}
      <div className="border rounded-lg p-3 space-y-2 bg-slate-50">
        <FormField control={form.control} name="stockPercentage" render={({ field }) => (
          <FormItem>
            <div className="flex items-center justify-between mb-1">
              <FormLabel className="text-sm font-semibold">
                📊 Taux de remplissage du stock
              </FormLabel>
              <span
                className="text-sm font-extrabold px-2 py-0.5 rounded-full text-white"
                style={{
                  background: (field.value ?? 0) >= 100
                    ? "#ef4444"
                    : (field.value ?? 0) >= 75
                    ? "#8b5cf6"
                    : (field.value ?? 0) >= 50
                    ? "#f97316"
                    : (field.value ?? 0) >= 25
                    ? "#eab308"
                    : "#22c55e",
                }}
              >
                {field.value ?? 0}%
              </span>
            </div>
            <FormControl>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={field.value ?? 0}
                onChange={e => field.onChange(Number(e.target.value))}
                className="w-full accent-current h-2 rounded-full cursor-pointer"
              />
            </FormControl>
            <p className="text-[10px] text-muted-foreground">
              À 100% → produit épuisé, achat bloqué
            </p>
            <FormMessage />
          </FormItem>
        )} />
      </div>

      {/* Image */}
      <ImageUploadField form={form} />

      <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-product">
        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : submitLabel}
      </Button>
    </form>
  );
}

// ─── AdminProducts ────────────────────────────────────────────────────────────
export default function AdminProducts() {
  const { toast } = useToast();
  const confirm = useConfirmDialog();
  const promptText = useTextPromptDialog();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ["/api/admin/products/all"],
  });
  const visibleProducts = (products || []).filter(
    (product) =>
      product.market === "international" &&
      product.currency?.toUpperCase() === "USDT",
  );
  const { data: legacyPositionSummary } = useQuery<{ activeCount: number }>({
    queryKey: ["/api/admin/currency-migration/summary"],
  });

  const defaultValues: ProductForm = {
    name: "", price: "", dailyEarnings: "", cycleDays: String(DEFAULT_EXPLORE_CYCLE_DAYS),
    imageUrl: "", maxOwned: "0", stockPercentage: 0,
  };

  const editForm = useForm<ProductForm>({ resolver: zodResolver(productSchema), defaultValues });
  const createForm = useForm<ProductForm>({ resolver: zodResolver(productSchema), defaultValues });

  const createMutation = useMutation({
    mutationFn: async (data: ProductForm) => {
      const res = await apiRequest("POST", "/api/admin/products", {
        ...data,
        productType: "stability",
        requiredVipLevel: 0,
        requiredInvestmentUsdt: "0.00",
        market: "international",
        currency: "USDT",
      });
      if (!res.ok) { const r = await res.json(); throw new Error(r.message || "Erreur"); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      toast({ title: "✅ Produit créé!" });
      setShowCreateForm(false);
      createForm.reset(defaultValues);
    },
    onError: (e: any) => toast({ title: e.message || "Erreur", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: ProductForm }) => {
      const payload = {
        name: data.name,
        market: "international",
        currency: "USDT",
        price: parseFloat(data.price),
        dailyEarnings: parseFloat(data.dailyEarnings),
        cycleDays: parseInt(data.cycleDays),
        totalReturn: parseFloat((parseFloat(data.dailyEarnings) * parseInt(data.cycleDays)).toFixed(2)),
        imageUrl: data.imageUrl || null,
        maxOwned: parseInt(data.maxOwned || "0") || 0,
        stockPercentage: Math.min(100, Math.max(0, data.stockPercentage ?? 0)),
      };
      const res = await apiRequest("PATCH", `/api/admin/products/${id}`, payload);
      if (!res.ok) { const r = await res.json(); throw new Error(r.message || "Erreur"); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      toast({ title: "✅ Produit mis à jour!" });
      setSelectedProduct(null);
    },
    onError: (e: any) => toast({ title: e.message || "Erreur", variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/products/${id}`, { isActive });
      if (!res.ok) { const r = await res.json(); throw new Error(r.message || "Erreur"); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
    },
    onError: (e: any) => toast({ title: e.message || "Erreur", variant: "destructive" }),
  });

  const toggleUnavailableMutation = useMutation({
    mutationFn: async ({ id, isUnavailable }: { id: number; isUnavailable: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/products/${id}`, { isUnavailable });
      if (!res.ok) { const r = await res.json(); throw new Error(r.message || "Erreur"); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
    },
    onError: (e: any) => toast({ title: e.message || "Erreur", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/admin/products/${id}`, {});
      if (!res.ok) { const r = await res.json(); throw new Error(r.message || "Erreur"); }
      return res.json();
    },
      onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        toast({
          title: result.archived ? "Produit retiré du catalogue" : "Produit supprimé",
          description: result.archived ? "Les achats existants et leur historique sont conservés." : undefined,
        });
    },
    onError: (e: any) => toast({ title: e.message || "Erreur", variant: "destructive" }),
  });

  const closeLegacyPositionsMutation = useMutation({
    mutationFn: async (confirmation: string) => {
      const response = await apiRequest("POST", "/api/admin/currency-migration/close-purchased-products", { confirmation });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message || "La clôture des achats a échoué.");
      }
      return response.json() as Promise<{ closedCount: number }>;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/currency-migration/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      toast({
        title: "Anciens achats clôturés",
        description: `${result.closedCount} achat(s) retiré(s) des portefeuilles actifs. L’historique reste conservé; les gains en attente ne sont pas crédités automatiquement.`,
      });
    },
    onError: (error: Error) => toast({ title: "Clôture impossible", description: error.message, variant: "destructive" }),
  });

  const openEdit = (product: Product) => {
    setSelectedProduct(product);
    editForm.reset({
      name: rebrandText(product.name),
      price: product.currency === "USDT" ? product.price.toString() : "",
      dailyEarnings: product.currency === "USDT" ? product.dailyEarnings.toString() : "",
      cycleDays: product.cycleDays.toString(),
      imageUrl: product.imageUrl || "",
      maxOwned: String(product.maxOwned ?? 0),
      stockPercentage: product.stockPercentage ?? 0,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Catalogue commun · nouveaux produits dans une catégorie unique · USDT</p>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">{visibleProducts.length} plan(s)</p>
          <Button onClick={() => { setShowCreateForm(true); createForm.reset(defaultValues); }} data-testid="button-add-product">
            <Plus className="w-4 h-4 mr-2" />Nouveau plan USDT
          </Button>
        </div>
      </div>

      {legacyPositionSummary && legacyPositionSummary.activeCount > 0 && (
        <Card className="border-amber-500/50">
          <CardContent className="space-y-2 p-4">
            <p className="font-semibold">Anciens achats à retirer des portefeuilles actifs</p>
            <p className="text-sm text-muted-foreground">
              {legacyPositionSummary.activeCount} achat(s) historique(s) à archiver.
              La clôture arrête les gains futurs et masque ces achats du portefeuille actif. L’historique reste conservé; les gains en attente ne sont pas crédités automatiquement.
            </p>
            <Button
              type="button"
              variant="destructive"
              disabled={closeLegacyPositionsMutation.isPending}
              onClick={async () => {
                const phrase = "CLOTURER LES ACHATS ACTIFS";
                const confirmation = await promptText({
                  message: "Cette action clôture tous les anciens achats actifs sans verser les gains en attente. L’historique sera conservé. Saisissez exactement CLOTURER LES ACHATS ACTIFS pour continuer.",
                  expectedText: phrase,
                  placeholder: phrase,
                });
                if (confirmation !== null) closeLegacyPositionsMutation.mutate(confirmation);
              }}
            >
              {closeLegacyPositionsMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Clôturer les anciens achats actifs
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-32" />)
      ) : visibleProducts.length > 0 ? (
        visibleProducts.map((product) => (
          <Card key={product.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  {getProductImageUrl(product.imageUrl) ? (
                    <img
                      src={getProductImageUrl(product.imageUrl)!}
                      alt={`Image de ${rebrandText(product.name)}`}
                      className="w-12 h-12 rounded-lg object-cover border border-border"
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-lg border border-dashed border-border bg-muted/50 flex items-center justify-center text-muted-foreground"
                      title="Aucune image configurée"
                    >
                      <ImageIcon className="w-5 h-5" aria-hidden="true" />
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-foreground">{rebrandText(product.name)}</p>
                      {product.isFree && <Badge variant="secondary" className="text-xs">Gratuit</Badge>}
                      <Badge variant={product.isActive ? "default" : "outline"} className="text-xs">
                        {product.isActive ? "Actif" : "Inactif"}
                      </Badge>
                      {product.isUnavailable && (
                        <Badge className="text-xs bg-orange-500 text-white">Indisponible</Badge>
                      )}
                    </div>
                     {product.currency === "USDT" ? (
                       <p className="text-sm text-muted-foreground">
                         {Number(product.price).toLocaleString()} USDT — {Number(product.dailyEarnings).toLocaleString()} USDT/jour
                       </p>
                     ) : (
                       <p className="text-sm font-medium text-amber-700">Anciennes valeurs non converties — reconfigurer en USDT</p>
                     )}
                    <div className="flex gap-2 mt-0.5 flex-wrap">
                      {Number(product.maxOwned) > 0 && (
                        <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">
                          🛒 Max {product.maxOwned}/utilisateur
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {/* Unavailable toggle */}
                  <div className="flex flex-col items-center gap-0.5 mr-1">
                    <span className="text-[9px] text-muted-foreground leading-none">Indispo</span>
                    <Switch
                      checked={!!product.isUnavailable}
                      onCheckedChange={(checked) => toggleUnavailableMutation.mutate({ id: product.id, isUnavailable: checked })}
                      className="data-[state=checked]:bg-orange-500 scale-75"
                      data-testid={`switch-unavailable-${product.id}`}
                    />
                  </div>
                  {/* Active toggle */}
                  <div className="flex flex-col items-center gap-0.5 mr-1">
                    <span className="text-[9px] text-muted-foreground leading-none">Actif</span>
                    <Switch
                      checked={product.isActive}
                      onCheckedChange={(checked) => toggleMutation.mutate({ id: product.id, isActive: checked })}
                      className="scale-75"
                      data-testid={`switch-product-${product.id}`}
                    />
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => openEdit(product)} data-testid={`button-edit-product-${product.id}`}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  {!product.isFree && (
                    <Button
                      size="icon" variant="ghost" className="text-destructive"
                      onClick={async () => {
                        if (await confirm({ message: `Supprimer "${product.name}" ?` })) {
                          deleteMutation.mutate(product.id);
                        }
                      }}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-product-${product.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>

              {product.currency === "USDT" && (
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Prix (USDT)</p>
                    <p className="font-medium text-foreground">{Number(product.price).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Gains/jour (USDT)</p>
                    <p className="font-medium text-foreground">{Number(product.dailyEarnings).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Total (USDT, {product.cycleDays}j)</p>
                    <p className="font-medium text-primary">{Number(product.totalReturn).toLocaleString()}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))
      ) : (
        <div className="text-center py-8 text-muted-foreground">Aucun produit</div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreateForm} onOpenChange={(open) => { if (!open) { setShowCreateForm(false); createForm.reset(defaultValues); } }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Nouveau plan USDT</DialogTitle></DialogHeader>
          <Form {...createForm}>
            <ProductFormFields
              form={createForm}
              isPending={createMutation.isPending}
              submitLabel="Créer"
              currency="USDT"
              onSubmit={(d) => createMutation.mutate(d)}
            />
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!selectedProduct} onOpenChange={(open) => { if (!open) setSelectedProduct(null); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Modifier — {selectedProduct?.name}</DialogTitle></DialogHeader>
          <Form {...editForm}>
            <ProductFormFields
              form={editForm}
              isPending={updateMutation.isPending}
              submitLabel="Enregistrer"
              currency="USDT"
              onSubmit={(d) => { if (selectedProduct) updateMutation.mutate({ id: selectedProduct.id, data: d }); }}
            />
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
