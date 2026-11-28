import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import AdminDashboard from "@/components/admin/dashboard";
import AdminDeposits from "@/components/admin/deposits";
import AdminWithdrawals from "@/components/admin/withdrawals";
import AdminUsers from "@/components/admin/users";
import AdminProducts from "@/components/admin/products";
import AdminTasks from "@/components/admin/tasks";
import AdminLeaderSalary from "@/components/admin/leader-salary";
import AdminSettings from "@/components/admin/settings";
import AdminGiftCodes from "@/components/admin/gift-codes";
import AdminCountries from "@/components/admin/countries";
import AdminContent from "@/components/admin/content";
import AdminBannerConfig from "@/components/admin/banner-config";
import AdminShareReports from "@/components/admin/share-reports";
import AdminWithdrawalProofs from "@/components/admin/withdrawal-proofs";
import AdminChannels from "@/components/admin/channels";
import AdminDepositChannels from "@/components/admin/deposit-channels";
import { getPreviewTestRole } from "@/lib/preview-test-state";

export default function AdminPage() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("__testAdminTab");
    const previewTabs = ["products", "users", "settings", "payment-channels"];
    return import.meta.env.DEV && params.get("__testSession") === "admin" &&
      previewTabs.includes(requestedTab || "") ? requestedTab! : "dashboard";
  });
  const isPreviewTestSession = getPreviewTestRole() === "admin";
  const leaderSalaryTabLabel = lang === "en"
    ? "Leader salary"
    : lang === "ar"
      ? "راتب القائد"
      : lang === "zh"
        ? "负责人薪酬"
        : "Salaire de chef";

  if (!user?.isAdmin) return null;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-secondary px-4 py-4 flex items-center gap-4 sticky top-0 z-50">
        <Button size="icon" variant="ghost" onClick={() => navigate("/account")} data-testid="button-back">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-xl font-bold text-secondary-foreground" data-testid="text-admin-title">{t.adminPanel}</h1>
      </header>

      <div className="p-4">
        {isPreviewTestSession && (
          <div role="status" className="mb-4 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
            Mode de test en lecture seule : seules les données fictives sont affichées. Les vues sans fixture signalent leur absence et ne contactent pas le serveur réel.
          </div>
        )}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="overflow-x-auto -mx-4 px-4">
            <TabsList className="w-max">
              <TabsTrigger value="dashboard" data-testid="tab-dashboard">{t.adminTabDashboard}</TabsTrigger>
              <TabsTrigger value="content" data-testid="tab-content">{t.adminTabContent}</TabsTrigger>
              <TabsTrigger value="deposits" data-testid="tab-deposits">{t.adminTabDeposits}</TabsTrigger>
              <TabsTrigger value="share-reports" data-testid="tab-share-reports">Rapports partagés</TabsTrigger>
              <TabsTrigger value="withdrawal-proofs" data-testid="tab-withdrawal-proofs">Preuves de retrait</TabsTrigger>
              <TabsTrigger value="withdrawals" data-testid="tab-withdrawals">{t.adminTabWithdrawals}</TabsTrigger>
              <TabsTrigger value="users" data-testid="tab-users">{t.adminTabUsers}</TabsTrigger>
              <TabsTrigger value="products" data-testid="tab-products">{t.adminTabProducts}</TabsTrigger>
              <TabsTrigger value="tasks" data-testid="tab-tasks">{t.adminTabTasks}</TabsTrigger>
              <TabsTrigger value="leader-salary" data-testid="tab-leader-salary">{leaderSalaryTabLabel}</TabsTrigger>
              <TabsTrigger value="countries" data-testid="tab-countries">{t.adminTabCountries}</TabsTrigger>
              <TabsTrigger value="payment-channels" data-testid="tab-payment-channels">Moyens de paiement</TabsTrigger>
              <TabsTrigger value="deposit-channels" data-testid="tab-deposit-channels">Canaux de dépôt</TabsTrigger>
              <TabsTrigger value="giftcodes" data-testid="tab-giftcodes">{t.adminTabGiftCodes}</TabsTrigger>
              <TabsTrigger value="settings" data-testid="tab-settings">{t.adminTabSettings}</TabsTrigger>
              <TabsTrigger value="banners" data-testid="tab-banners">🖼 Bannières</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="dashboard" className="mt-4">
            <AdminDashboard isSuperAdmin={user.isSuperAdmin} />
          </TabsContent>

          <TabsContent value="deposits" className="mt-4">
            <AdminDeposits />
          </TabsContent>
          <TabsContent value="share-reports" className="mt-4">
            <AdminShareReports />
          </TabsContent>
          <TabsContent value="withdrawal-proofs" className="mt-4">
            <AdminWithdrawalProofs />
          </TabsContent>

          <TabsContent value="withdrawals" className="mt-4">
            <AdminWithdrawals />
          </TabsContent>

          <TabsContent value="users" className="mt-4">
            <AdminUsers isSuperAdmin={user.isSuperAdmin} />
          </TabsContent>

          <TabsContent value="products" className="mt-4">
            <AdminProducts />
          </TabsContent>

          <TabsContent value="tasks" className="mt-4">
            <AdminTasks />
          </TabsContent>

          <TabsContent value="leader-salary" className="mt-4">
            <AdminLeaderSalary />
          </TabsContent>

          <TabsContent value="countries" className="mt-4">
            <AdminCountries />
          </TabsContent>

          <TabsContent value="payment-channels" className="mt-4">
            <AdminChannels isSuperAdmin={user.isSuperAdmin} />
          </TabsContent>

          <TabsContent value="deposit-channels" className="mt-4">
            <AdminDepositChannels />
          </TabsContent>

          <TabsContent value="giftcodes" className="mt-4">
            <AdminGiftCodes />
          </TabsContent>

          <TabsContent value="settings" className="mt-4">
            <AdminSettings isSuperAdmin={user.isSuperAdmin} />
          </TabsContent>

          <TabsContent value="content" className="mt-4">
            <AdminContent />
          </TabsContent>

          <TabsContent value="banners" className="mt-4">
            <AdminBannerConfig />
          </TabsContent>

        </Tabs>
      </div>
    </div>
  );
}
