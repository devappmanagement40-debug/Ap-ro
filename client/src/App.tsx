import { Switch, Route, useLocation, Redirect, Router } from "wouter";
import { lazy, Suspense, useState, useEffect, useCallback } from "react";
import { getSearchFromLocation, internalPathFromLocation, toIndexPath } from "@/lib/opaque-routes";

// Use readable /index/... page URLs instead of hash-based navigation.
function useIndexPath(_opts?: object): [string, (to: string, opts?: object) => void] {
  const getPath = () => internalPathFromLocation(window.location);
  const [loc, setLoc] = useState(getPath);
  useEffect(() => {
    const handler = () => setLoc(getPath());
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, []);
  const navigate = useCallback((to: string, opts?: any) => {
    const method = opts?.replace ? "replaceState" : "pushState";
    history[method](opts?.state ?? null, "", toIndexPath(to));
    window.dispatchEvent(new PopStateEvent("popstate", { state: opts?.state ?? null }));
  }, []);
  return [loc, navigate];
}
// Expose readable /index/... URLs to <Link> and <Redirect>.
(useIndexPath as any).hrefs = (href: string) => toIndexPath(href);

// Read query parameters from the page URL or the public root invitation URL.
function useIndexSearch(_opts?: object): string {
  const getSearch = () => getSearchFromLocation(window.location);
  const [search, setSearch] = useState(getSearch);
  useEffect(() => {
    const handler = () => setSearch(getSearch());
    window.addEventListener("hashchange", handler);
    window.addEventListener("popstate", handler);
    return () => {
      window.removeEventListener("hashchange", handler);
      window.removeEventListener("popstate", handler);
    };
  }, []);
  return search;
}
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import NavigationLoader from "@/components/navigation-loader";
import { AuthProvider, useAuth } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import BottomNav from "@/components/bottom-nav";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
// Do not download the member/admin application before displaying sign-in.
const HomePage = lazy(() => import("@/pages/ielp-home"));
const TasksPage = lazy(() => import("@/pages/tasks"));
const ProductsPage = lazy(() => import("@/pages/products"));
const OrdersPage = lazy(() => import("@/pages/orders"));
const TeamPage = lazy(() => import("@/pages/team"));
const ShareInformationPage = lazy(() => import("@/pages/share-information"));
const WithdrawalProofsPage = lazy(() => import("@/pages/withdrawal-proofs"));
const AccountPage = lazy(() => import("@/pages/account"));
const AdminPage = lazy(() => import("@/pages/admin"));
const AdminTeamPage = lazy(() => import("@/pages/admin-team"));
const BankerPage = lazy(() => import("@/pages/banker"));
const DepositPage = lazy(() => import("@/pages/deposit"));
const WithdrawalPage = lazy(() => import("@/pages/withdrawal"));
const DepositHistoryPage = lazy(() => import("@/pages/deposit-history"));
const DepositsHistoryPage = lazy(() => import("@/pages/deposit-history-real"));
const HistoryPage = lazy(() => import("@/pages/history"));
const ChangePasswordPage = lazy(() => import("@/pages/change-password"));
const ChangeWithdrawalPinPage = lazy(() => import("@/pages/change-withdrawal-pin"));
const ChangeAdminPinPage = lazy(() => import("@/pages/change-admin-pin"));
const AboutPage = lazy(() => import("@/pages/about"));
const RulesPage = lazy(() => import("@/pages/rules"));
const GiftCodePage = lazy(() => import("@/pages/gift-code"));
const TeamDetailsPage = lazy(() => import("@/pages/team-details"));
const MembersPage = lazy(() => import("@/pages/members"));
const EarningsPage = lazy(() => import("@/pages/earnings"));
const WithdrawalHistoryPage = lazy(() => import("@/pages/withdrawal-history"));
const DepositOrdersPage = lazy(() => import("@/pages/deposit-orders"));
const DepositCallbackPage = lazy(() => import("@/pages/deposit-callback"));
const SalaryBonusPage = lazy(() => import("@/pages/salary-bonus"));
import NotFound from "@/pages/not-found";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { getPreviewTestRole } from "@/lib/preview-test-state";
import "./ielp-member-theme.css";

function BannedMessage() {
  const { t } = useI18n();
  return (
    <>
      <h1 className="text-2xl font-bold text-destructive mb-2">{t.accountSuspended}</h1>
      <p className="text-muted-foreground">{t.accountSuspendedDesc}</p>
    </>
  );
}

/** Spinner de chargement unifié */
function AuthLoadingScreen() {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "#191c27",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", zIndex: 9999,
    }}>
      <div style={{
        width: 136, height: 136, borderRadius: 9,
        background: "#000000",
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 6px 18px rgba(0,0,0,0.18)",
      }}>
        <svg width="38" height="38" viewBox="0 0 38 38" fill="none"
          style={{ animation: "diamant-spin 0.8s linear infinite" }}>
          <circle cx="19" cy="19" r="15" stroke="rgba(255,255,255,0.3)" strokeWidth="2.5"/>
          <path d="M19 4 A15 15 0 0 1 34 19" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round"/>
        </svg>
      </div>
      <style>{`@keyframes diamant-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) return <AuthLoadingScreen />;

  if (!user) {
    return <Redirect to="/login" />;
  }

  if (user.isBanned) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center">
          <BannedMessage />
        </div>
      </div>
    );
  }

  if ((user as any).isBanker && !user.isAdmin && location !== "/banker") {
    return <Redirect to="/banker" />;
  }

  return <>{children}</>;
}

function BankerRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return <AuthLoadingScreen />;

  if (!user) return <Redirect to="/login" />;
  if (!(user as any).isBanker && !user.isAdmin) return <Redirect to="/" />;

  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return <AuthLoadingScreen />;

  if (!user || !user.isAdmin) {
    return <Redirect to="/" />;
  }

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return <AuthLoadingScreen />;

  if (user) {
    return <Redirect to="/" />;
  }

  return <>{children}</>;
}

function AppLayout({ children, home = false, homeVariant = true, productListScroll = false, showNavigation = true }: { children: React.ReactNode; home?: boolean; homeVariant?: boolean; productListScroll?: boolean; showNavigation?: boolean }) {
  return (
    <div className={`app-shell min-h-screen ${home ? "ielp-home-app-shell" : showNavigation ? "member-app-shell bg-background" : "bg-background"} ${productListScroll ? "diamant-invest-app-shell" : ""}`}>
      {children}
      {showNavigation && <BottomNav home={home} homeVariant={homeVariant} />}
    </div>
  );
}

function RouterComponent() {
  const [location] = useLocation();

  useEffect(() => {
    const path = location.split("?")[0] || "/";
    const outsideScope =
      path === "/banker" ||
      path.startsWith("/banker/") ||
      path === "/admin" ||
      path.startsWith("/admin/");
    const fullIelpIdentity = new Set([
      "/login",
      "/register",
      "/invitation",
      "/rejoindre",
      "/",
      "/invest",
      "/team",
      "/account",
    ]).has(path);
    const enabled = !outsideScope && !fullIelpIdentity;

    document.documentElement.classList.toggle("ielp-route-theme", enabled);
    document.body.classList.toggle("ielp-route-theme", enabled);
    return () => {
      document.documentElement.classList.remove("ielp-route-theme");
      document.body.classList.remove("ielp-route-theme");
    };
  }, [location]);

  useEffect(() => {
    const viewport = document.querySelector<HTMLElement>(".diamant-route-viewport");
    if (viewport) viewport.scrollTop = 0;
  }, [location]);

  return (
    <div className="diamant-route-viewport">
      <Switch>
        <Route path="/login">
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        </Route>
        <Route path="/register">
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        </Route>
        <Route path="/invitation">
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        </Route>
        <Route path="/rejoindre">
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        </Route>
        <Route path="/">
          <ProtectedRoute>
            <AppLayout home homeVariant>
              <HomePage />
            </AppLayout>
          </ProtectedRoute>
        </Route>
      <Route path="/tasks">
        <ProtectedRoute>
          <AppLayout>
            <TasksPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/invest">
        <ProtectedRoute>
          <AppLayout home productListScroll>
            <ProductsPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/orders">
        <ProtectedRoute>
          <AppLayout>
            <OrdersPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/team">
        <ProtectedRoute>
          <AppLayout home>
            <TeamPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/share-information">
        <ProtectedRoute>
          <AppLayout>
            <ShareInformationPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/withdrawal-proofs">
        <ProtectedRoute>
          <AppLayout>
            <WithdrawalProofsPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/my-products">
        <Redirect to="/orders" />
      </Route>
      <Route path="/earnings">
        <ProtectedRoute>
          <AppLayout>
            <EarningsPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/account">
        <ProtectedRoute>
          <AppLayout home>
            <AccountPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/deposit">
        <ProtectedRoute>
          <AppLayout>
            <DepositPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/deposit-issue">
        <ProtectedRoute>
          <AppLayout>
            <DepositPage startInIssue />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/withdrawal">
        <ProtectedRoute>
          <AppLayout showNavigation={false}>
            <WithdrawalPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/deposit-history">
        <ProtectedRoute>
          <AppLayout>
            <DepositHistoryPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/deposits-history">
        <ProtectedRoute>
          <AppLayout>
            <DepositsHistoryPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/history">
        <ProtectedRoute>
          <AppLayout showNavigation={false}>
            <HistoryPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/withdrawal-history">
        <ProtectedRoute>
          <AppLayout>
            <WithdrawalHistoryPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/deposit-orders">
        <ProtectedRoute>
          <AppLayout>
            <DepositOrdersPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/deposit-callback/:id">
        <ProtectedRoute>
          <AppLayout>
            <DepositCallbackPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/support-chat">
        <Redirect to="/account" />
      </Route>
      <Route path="/wallet">
        <ProtectedRoute>
          <Redirect to="/withdrawal" />
        </ProtectedRoute>
      </Route>
      <Route path="/change-password">
        <ProtectedRoute>
          <AppLayout showNavigation={false}>
            <ChangePasswordPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/change-withdrawal-pin">
        <ProtectedRoute>
          <AppLayout>
            <ChangeWithdrawalPinPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/change-admin-pin">
        <ProtectedRoute>
          <AppLayout>
            <ChangeAdminPinPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/about">
        <ProtectedRoute>
          <AppLayout showNavigation={false}>
            <AboutPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/rules">
        <ProtectedRoute>
          <AppLayout>
            <RulesPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/gift-code">
        <ProtectedRoute>
          <AppLayout showNavigation={false}>
            <GiftCodePage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/team-details/:level">
        <ProtectedRoute>
          <AppLayout showNavigation={false}>
            <TeamDetailsPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/team-details">
        <ProtectedRoute>
          <AppLayout showNavigation={false}>
            <TeamDetailsPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/members">
        <ProtectedRoute>
          <AppLayout>
            <MembersPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/salary-bonus">
        <ProtectedRoute>
          <AppLayout>
            <SalaryBonusPage />
          </AppLayout>
        </ProtectedRoute>
      </Route>
      <Route path="/support-agent">
        <Redirect to="/account" />
      </Route>
      <Route path="/admin">
        <AdminRoute>
          <AdminPage />
        </AdminRoute>
      </Route>
      <Route path="/admin/team/:id">
        <AdminRoute>
          <AdminTeamPage />
        </AdminRoute>
      </Route>
      <Route path="/banker">
        <BankerRoute>
          <BankerPage />
        </BankerRoute>
      </Route>
        <Route component={NotFound} />
      </Switch>
    </div>
  );
}

function App() {
  const previewTestRole = getPreviewTestRole();
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <TooltipProvider>
          <ConfirmDialogProvider>
            <AuthProvider>
              <Router hook={useIndexPath} searchHook={useIndexSearch}>
                <Suspense fallback={<AuthLoadingScreen />}>
                  <RouterComponent />
                </Suspense>
              </Router>
              {import.meta.env.DEV && previewTestRole && (
                <div
                  role="status"
                  data-testid="preview-test-banner"
                  style={{
                    position: "fixed",
                    top: 8,
                    left: "50%",
                    transform: "translateX(-50%)",
                    zIndex: 10000,
                    borderRadius: 999,
                    padding: "7px 14px",
                    background: "#fff3cd",
                    color: "#573c00",
                    border: "1px solid #e0bd64",
                    fontSize: 12,
                    fontWeight: 700,
                    boxShadow: "0 2px 10px rgba(0,0,0,.2)",
                    whiteSpace: "nowrap",
                  }}
                >
                  MODE TEST · {previewTestRole === "admin" ? "ADMIN" : "MEMBRE"} · données fictives · modifications bloquées
                </div>
              )}
              <Toaster />
              <NavigationLoader />
            </AuthProvider>
          </ConfirmDialogProvider>
        </TooltipProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
