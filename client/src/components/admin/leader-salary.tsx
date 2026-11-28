import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ImageUploader from "@/components/admin/image-uploader";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useI18n, type Lang } from "@/lib/i18n";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { LeaderSalaryTier } from "@shared/schema";
import { Edit, Loader2, Plus, Trash2, Trophy } from "lucide-react";

type TierForm = {
  name: string;
  description: string;
  imageUrl: string;
  requiredInvestmentUsdt: string;
  rewardUsdt: string;
  sortOrder: string;
};

const COPY: Record<Lang, {
  title: string;
  description: string;
  newTier: string;
  editTier: string;
  name: string;
  descriptionLabel: string;
  imageLabel: string;
  threshold: string;
  reward: string;
  order: string;
  create: string;
  save: string;
  cancel: string;
  delete: string;
  deleteConfirm: string;
  active: string;
  inactive: string;
  thresholdSummary: string;
  rewardSummary: string;
  noTiers: string;
  loadError: string;
  created: string;
  updated: string;
  deleted: string;
}> = {
  fr: {
    title: "Paliers Salaire de chef",
    description: "Les montants de départ sont modifiables. Les paliers restent inactifs jusqu’à leur validation par l’administration.",
    newTier: "Ajouter un palier",
    editTier: "Modifier le palier",
    name: "Nom du palier",
    descriptionLabel: "Description",
    imageLabel: "Image du palier",
    threshold: "Investissement requis (USDT)",
    reward: "Gain à collecter (USDT)",
    order: "Ordre d’affichage",
    create: "Créer le palier",
    save: "Enregistrer",
    cancel: "Annuler",
    delete: "Supprimer",
    deleteConfirm: "Supprimer ce palier ? Un palier déjà réclamé ne peut pas être supprimé.",
    active: "Actif",
    inactive: "Inactif",
    thresholdSummary: "Seuil",
    rewardSummary: "Gain",
    noTiers: "Aucun palier configuré.",
    loadError: "Impossible de charger les paliers.",
    created: "Palier créé.",
    updated: "Palier mis à jour.",
    deleted: "Palier supprimé.",
  },
  en: {
    title: "Team leader salary tiers",
    description: "Starter amounts can be edited. Tiers stay inactive until an administrator reviews and enables them.",
    newTier: "Add a tier",
    editTier: "Edit tier",
    name: "Tier name",
    descriptionLabel: "Description",
    imageLabel: "Tier image",
    threshold: "Required investment (USDT)",
    reward: "Claimable reward (USDT)",
    order: "Display order",
    create: "Create tier",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    deleteConfirm: "Delete this tier? A tier that has been claimed cannot be deleted.",
    active: "Active",
    inactive: "Inactive",
    thresholdSummary: "Threshold",
    rewardSummary: "Reward",
    noTiers: "No tiers configured.",
    loadError: "Could not load tiers.",
    created: "Tier created.",
    updated: "Tier updated.",
    deleted: "Tier deleted.",
  },
  ar: {
    title: "مستويات راتب قائد الفريق",
    description: "يمكن تعديل المبالغ الأولية. تبقى المستويات غير نشطة حتى يراجعها المسؤول ويفعّلها.",
    newTier: "إضافة مستوى",
    editTier: "تعديل المستوى",
    name: "اسم المستوى",
    descriptionLabel: "الوصف",
    imageLabel: "صورة المستوى",
    threshold: "الاستثمار المطلوب (USDT)",
    reward: "المكافأة القابلة للتحصيل (USDT)",
    order: "ترتيب العرض",
    create: "إنشاء المستوى",
    save: "حفظ",
    cancel: "إلغاء",
    delete: "حذف",
    deleteConfirm: "حذف هذا المستوى؟ لا يمكن حذف مستوى سبق تحصيله.",
    active: "نشط",
    inactive: "غير نشط",
    thresholdSummary: "الحد",
    rewardSummary: "المكافأة",
    noTiers: "لم يتم إعداد أي مستويات.",
    loadError: "تعذر تحميل المستويات.",
    created: "تم إنشاء المستوى.",
    updated: "تم تحديث المستوى.",
    deleted: "تم حذف المستوى.",
  },
  zh: {
    title: "团队负责人薪酬等级",
    description: "初始金额可编辑。等级在管理员审核并启用前保持停用。",
    newTier: "添加等级",
    editTier: "编辑等级",
    name: "等级名称",
    descriptionLabel: "说明",
    imageLabel: "等级图片",
    threshold: "所需投资额（USDT）",
    reward: "可领取金额（USDT）",
    order: "显示顺序",
    create: "创建等级",
    save: "保存",
    cancel: "取消",
    delete: "删除",
    deleteConfirm: "删除此等级？已领取的等级不能删除。",
    active: "启用",
    inactive: "停用",
    thresholdSummary: "门槛",
    rewardSummary: "奖励",
    noTiers: "尚未配置等级。",
    loadError: "无法加载等级。",
    created: "等级已创建。",
    updated: "等级已更新。",
    deleted: "等级已删除。",
  },
};

const EMPTY_FORM: TierForm = {
  name: "",
  description: "",
  imageUrl: "",
  requiredInvestmentUsdt: "",
  rewardUsdt: "",
  sortOrder: "1",
};

function tierPayload(form: TierForm) {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    imageUrl: form.imageUrl.trim(),
    requiredInvestmentUsdt: Number(form.requiredInvestmentUsdt),
    rewardUsdt: Number(form.rewardUsdt),
    sortOrder: Number(form.sortOrder),
  };
}

export default function AdminLeaderSalary() {
  const { lang } = useI18n();
  const copy = COPY[lang];
  const { toast } = useToast();
  const [editorTier, setEditorTier] = useState<LeaderSalaryTier | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTierId, setDeleteTierId] = useState<number | null>(null);
  const [form, setForm] = useState<TierForm>(EMPTY_FORM);

  const { data: tiers = [], isLoading, isError } = useQuery<LeaderSalaryTier[]>({
    queryKey: ["/api/admin/leader-salary/tiers"],
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/api/admin/leader-salary/tiers"] });
  const fail = (error: any) => toast({ title: error.message, variant: "destructive" });

  const createMutation = useMutation({
    mutationFn: async (data: TierForm) => {
      const response = await apiRequest("POST", "/api/admin/leader-salary/tiers", tierPayload(data));
      if (!response.ok) throw new Error((await response.json()).message || copy.loadError);
      return response.json();
    },
    onSuccess: () => {
      void refresh();
      setShowCreate(false);
      setForm(EMPTY_FORM);
      toast({ title: copy.created });
    },
    onError: fail,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: TierForm }) => {
      const response = await apiRequest("PATCH", `/api/admin/leader-salary/tiers/${id}`, tierPayload(data));
      if (!response.ok) throw new Error((await response.json()).message || copy.loadError);
      return response.json();
    },
    onSuccess: () => {
      void refresh();
      setEditorTier(null);
      toast({ title: copy.updated });
    },
    onError: fail,
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const response = await apiRequest("PATCH", `/api/admin/leader-salary/tiers/${id}`, { isActive });
      if (!response.ok) throw new Error((await response.json()).message || copy.loadError);
      return response.json();
    },
    onSuccess: () => void refresh(),
    onError: fail,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/admin/leader-salary/tiers/${id}`, {});
      if (!response.ok) throw new Error((await response.json()).message || copy.loadError);
      return response.json();
    },
    onSuccess: () => {
      void refresh();
      setDeleteTierId(null);
      toast({ title: copy.deleted });
    },
    onError: (error: any) => {
      setDeleteTierId(null);
      fail(error);
    },
  });

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      sortOrder: String(Math.max(0, ...tiers.map((tier) => tier.sortOrder)) + 1),
    });
    setShowCreate(true);
  };

  const openEdit = (tier: LeaderSalaryTier) => {
    setForm({
      name: tier.name,
      description: tier.description,
      imageUrl: tier.imageUrl || "",
      requiredInvestmentUsdt: tier.requiredInvestmentUsdt,
      rewardUsdt: tier.rewardUsdt,
      sortOrder: String(tier.sortOrder),
    });
    setEditorTier(tier);
  };

  const formFields = (
    <div className="space-y-3">
      <label className="block space-y-1 text-sm font-medium">
        <span>{copy.name}</span>
        <Input value={form.name} maxLength={200} required onChange={(event) => setForm({ ...form, name: event.target.value })} />
      </label>
      <label className="block space-y-1 text-sm font-medium">
        <span>{copy.descriptionLabel}</span>
        <Input value={form.description} maxLength={2000} onChange={(event) => setForm({ ...form, description: event.target.value })} />
      </label>
      <ImageUploader
        value={form.imageUrl}
        onChange={(imageUrl) => setForm({ ...form, imageUrl })}
        label={copy.imageLabel}
        previewHeight={136}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block space-y-1 text-sm font-medium">
          <span>{copy.threshold}</span>
          <Input type="number" min="0.01" step="0.01" required value={form.requiredInvestmentUsdt} onChange={(event) => setForm({ ...form, requiredInvestmentUsdt: event.target.value })} />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          <span>{copy.reward}</span>
          <Input type="number" min="0.00000001" step="0.00000001" required value={form.rewardUsdt} onChange={(event) => setForm({ ...form, rewardUsdt: event.target.value })} />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          <span>{copy.order}</span>
          <Input type="number" min="0" step="1" required value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: event.target.value })} />
        </label>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{copy.title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{copy.description}</p>
        </div>
        <Button size="sm" onClick={openCreate} data-testid="button-add-leader-salary-tier">
          <Plus className="mr-1 h-4 w-4" />
          {copy.newTier}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true">
          {[1, 2, 3].map((item) => <Skeleton key={item} className="h-24" />)}
        </div>
      ) : isError ? (
        <Card><CardContent className="py-8 text-center text-sm text-destructive">{copy.loadError}</CardContent></Card>
      ) : tiers.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">{copy.noTiers}</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {tiers.map((tier) => (
            <Card key={tier.id} className={!tier.isActive ? "opacity-65" : ""} data-testid={`leader-salary-tier-${tier.id}`}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="mt-0.5 rounded-lg bg-lime-100 p-2 text-lime-700 dark:bg-lime-900/30 dark:text-lime-300">
                    {tier.imageUrl
                      ? <img src={tier.imageUrl} alt="" className="h-10 w-10 object-contain" />
                      : <Trophy className="h-4 w-4" aria-hidden="true" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{tier.name}</span>
                      <Badge variant={tier.isActive ? "default" : "secondary"}>{tier.isActive ? copy.active : copy.inactive}</Badge>
                      <Badge variant="outline">#{tier.sortOrder}</Badge>
                    </div>
                    {tier.description && <p className="mt-1 text-xs text-muted-foreground">{tier.description}</p>}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      <span className="font-medium text-lime-700 dark:text-lime-300">
                        {copy.thresholdSummary}: {Number(tier.requiredInvestmentUsdt).toLocaleString()} USDT
                      </span>
                      <span className="font-medium text-foreground">
                        {copy.rewardSummary}: {Number(tier.rewardUsdt).toLocaleString()} USDT
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Switch
                    checked={tier.isActive}
                    onCheckedChange={(isActive) => toggleMutation.mutate({ id: tier.id, isActive })}
                    aria-label={`${tier.name}: ${tier.isActive ? copy.active : copy.inactive}`}
                  />
                  <Button size="icon" variant="ghost" onClick={() => openEdit(tier)} aria-label={copy.editTier}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setDeleteTierId(tier.id)} aria-label={copy.delete}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showCreate || Boolean(editorTier)} onOpenChange={(open) => {
        if (!open) {
          setShowCreate(false);
          setEditorTier(null);
        }
      }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editorTier ? copy.editTier : copy.newTier}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (editorTier) updateMutation.mutate({ id: editorTier.id, data: form });
              else createMutation.mutate(form);
            }}
          >
            {formFields}
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => {
                setShowCreate(false);
                setEditorTier(null);
              }}>
                {copy.cancel}
              </Button>
              <Button type="submit" className="flex-1" disabled={createMutation.isPending || updateMutation.isPending}>
                {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editorTier ? copy.save : copy.create}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteTierId !== null} onOpenChange={(open) => !open && setDeleteTierId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{copy.delete}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{copy.deleteConfirm}</p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteTierId(null)}>{copy.cancel}</Button>
            <Button
              variant="destructive"
              className="flex-1"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTierId !== null && deleteMutation.mutate(deleteTierId)}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {copy.delete}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
