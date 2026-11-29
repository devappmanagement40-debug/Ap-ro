import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import {
  storage,
  LeaderSalaryClaimError,
  LeaderSalaryTierHasClaimsError,
  TaskHasClaimsError,
  ProductEarningsCollectionError,
} from "./storage";
import {
  adminTaskCreateSchema,
  adminTaskUpdateSchema,
  taskIdSchema,
} from "@shared/task-validation";
import {
  leaderSalaryTierCreateSchema,
  leaderSalaryTierIdSchema,
  leaderSalaryTierUpdateSchema,
} from "@shared/leader-salary-validation";
import bcrypt from "bcryptjs";
import { PRODUCT_MARKETS, registerSchema, loginSchema, type PaymentNumber, type ProductSnapshot } from "@shared/schema";
import { hasMinimumPasswordLength } from "@shared/password-strength";
import { getInternationalCryptoMethod } from "@shared/international-crypto";
import {
  axiomPresentationContentSchema,
  DEFAULT_AXIOM_PRESENTATION_CONTENT,
  parseAxiomPresentationContent,
} from "@shared/axiom-presentation-content";
import { normalizeProductCardColor } from "@shared/product-card-color";
import { isDailyProductEarnings } from "@shared/product-earnings";
import { isValidTogoUssdTemplate } from "@shared/togo-ussd";
import { validateTogoTransactionId } from "@shared/togo-transaction-id";
import { parseReferralCommissionRate } from "@shared/referral-commission-settings";
import {
  getCustomerMarket,
  getMarketCurrency,
  isCountryCode,
} from "@shared/country-codes";
import { AUTH_COUNTRY_CATALOG } from "@shared/auth-country-catalog";
import { z } from "zod";
import ConnectPgSimple from "connect-pg-simple";
import { db, pool } from "./db";
import QRCode from "qrcode";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { getSafeRasterImageExtension } from "./public-image-validation";
import { getSafeHomeVideoExtension } from "./home-video-validation";
import { isSecureShareLink } from "./share-report-validation";
import { hasAdminPanelAccess, hasSupportInboxAccess } from "./authorization";
import {
  adminStakingProductBulkSchema,
  adminStakingProductSchema,
  adminStakingProductUpdateSchema,
} from "./staking-validation";
import {
  toPublicWithdrawalProofFeedItem,
  withdrawalProofReviewSchema,
  withdrawalProofSubmissionSchema,
} from "./withdrawal-proof-validation";
import {
  parseCountryOperators,
  resolveCountryOperator,
  serializeCountryOperators,
} from "./country-operator-policy";
import {
  calculateUsdtWithdrawalPayoutAmounts,
  convertXofWithdrawalLimitToUsdt,
  DEFAULT_WITHDRAWAL_FEE_PERCENT,
  formatUsdtWithdrawalAmount,
  parseUsdtWithdrawalAmount,
  parseWithdrawalFeePercent,
} from "@shared/withdrawal-fees";
import { isValidUsdtBep20Address } from "@shared/withdrawal-address";
import {
  DEFAULT_MAX_WITHDRAWAL_USDT,
  DEFAULT_MIN_DEPOSIT_USDT,
  DEFAULT_MIN_WITHDRAWAL_USDT,
  DEFAULT_MIN_DEPOSIT_XOF,
  DEFAULT_MIN_WITHDRAWAL_XOF,
  DEFAULT_XOF_PER_USDT,
  parseWithdrawalSchedule,
  parseXofPerUsdt,
} from "@shared/financial-settings";
import {
  DEFAULT_WITHDRAWAL_END_HOUR,
  DEFAULT_WITHDRAWAL_START_HOUR,
} from "@shared/financial-settings";
import { parseProductPurchaseQuantity } from "@shared/product-purchase-policy";
import { notifyAdminTelegram } from "./telegram-admin";
import {
  normalizeTelegramSupportUrl,
  resolveSupportTelegramUrl,
} from "@shared/support-settings";
import {
  hashAdminAccessPin,
  isValidAdminAccessPin,
  verifyAdminAccessPin,
} from "./admin-pin-security";

/**
 * Résout les paramètres WestPay.
 * Le secret du webhook utilise TOUJOURS la variable d'environnement en priorité
 * (Plesk), avec la valeur DB uniquement comme fallback de développement.
 * Les autres paramètres restent configurables via le panel admin puis les env vars.
 */
function resolveWestpay(settings: Record<string, string>) {
  const db_  = (key: string) => settings[key] || "";
  const env_ = (key: string) => process.env[key] || "";
  const pick = (dbKey: string, envKey: string) => db_(dbKey) || env_(envKey);
  const pickSecret = (dbKey: string, envKey: string) => env_(envKey) || db_(dbKey);

  return {
    slug:        pick("westpayMerchantSlug",  "WESTPAY_MERCHANT_SLUG"),
    secret:      pickSecret("westpayWebhookSecret", "WESTPAY_WEBHOOK_SECRET"),
  };
}

function normalizePublicSettings(settings: Record<string, string>): Record<string, string> {
  const normalized = { ...settings };
  for (const key of ["supportLink", "support2Link", "channelLink", "groupLink"]) {
    normalized[key] = normalizeTelegramSupportUrl(normalized[key]);
  }
  normalized.supportLink = resolveSupportTelegramUrl(normalized.supportLink);
  return normalized;
}

const MAX_PAYMENT_QR_DATA_URL_LENGTH = 1_400_000;
const PAYMENT_QR_DATA_URL_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

function parseOptionalPaymentUrl(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > 2048) {
    throw new Error("Le lien de paiement est invalide ou trop long.");
  }

  const normalized = value.trim();
  const testUrl = normalized.replace(/\{(?:amount|phone|currency)\}/g, "1000");
  let parsed: URL;
  try {
    parsed = new URL(testUrl);
  } catch {
    throw new Error("Saisissez un lien de paiement valide.");
  }
  if (!["https:", "wave:"].includes(parsed.protocol)) {
    throw new Error("Le lien de paiement doit utiliser HTTPS ou le lien officiel Wave.");
  }
  return normalized;
}

function parseOptionalPaymentQrDataUrl(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (
    typeof value !== "string" ||
    value.length > MAX_PAYMENT_QR_DATA_URL_LENGTH ||
    !PAYMENT_QR_DATA_URL_PATTERN.test(value)
  ) {
    throw new Error("Le QR doit être une image JPG, PNG ou WebP valide de 1 Mo maximum.");
  }
  return value;
}

import {
  assessNowPaymentsDeposit,
  convertXofToUsdt,
  createNowPaymentsDirectPayment,
  createPayout,
  getExactStablecoinPayAmount,
  getNowPaymentsDepositMinimumUsdt,
  getNowPaymentsUsdtCreditAmount,
  getConfiguredAppUrl,
  getConfiguredAppUrlInfo,
  getNowPaymentsCallbackUrl,
  getSDK,
  isSupportedNowPaymentsDepositCurrency,
  isSupportedNowPaymentsInternationalCurrency,
  isNowPaymentsPayoutConfigured,
  isWithdrawalProcessingAvailable,
  isNowPaymentsVerificationCode,
  nextWithdrawalStatusFromPayoutIpn,
  NowPaymentsPayoutError,
  normalizeWithdrawalMode,
  shouldReconcileNowPaymentsPayoutError,
  verifyPayout,
} from "./nowpayments";
// --- Brute-force protection (in-memory) ---
const loginAttempts = new Map<string, { count: number; blockedUntil: number }>();
const transactionPinAttempts = new Map<string, { count: number; blockedUntil: number }>();
const adminAccessPinAttempts = new Map<string, { count: number; blockedUntil: number }>();
const MAX_LOGIN_ATTEMPTS = 5;
const BLOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

function withdrawalTelegramFields(withdrawal: {
  currency?: string | null;
  amountUsdt?: string | number | null;
  netAmountUsdt?: string | number | null;
  feesUsdt?: string | number | null;
}) {
  return {
    currency: withdrawal.currency,
    amountUsdt: withdrawal.amountUsdt,
    netAmountUsdt: withdrawal.netAmountUsdt,
    feesUsdt: withdrawal.feesUsdt,
  };
}

function getDepositHistoryPaymentMethod(deposit: {
  paymentMethod?: string | null;
  channelName?: string | null;
  nowPaymentsExpectedCurrency?: string | null;
}): string {
  const storedMethod = deposit.paymentMethod?.trim();
  if (!storedMethod?.toLowerCase().startsWith("nowpayments")) {
    return storedMethod || "Dépôt";
  }

  // NOWPayments is the processor, not the member's payment method. The
  // channel label is the method selected at quote time; the stored currency
  // is a verified fallback because the quote response is checked before save.
  const channelName = deposit.channelName?.trim();
  if (channelName) return channelName;

  const expectedCurrency = deposit.nowPaymentsExpectedCurrency?.trim().toLowerCase();
  const cryptoMethod = getInternationalCryptoMethod(expectedCurrency);
  if (cryptoMethod) return cryptoMethod.label;
  if (expectedCurrency === "usdtbsc") return "USDT BEP20";

  return expectedCurrency ? expectedCurrency.toUpperCase() : "Crypto";
}

function getWithdrawalHistoryPaymentMethod(paymentMethod?: string | null): string {
  const storedMethod = paymentMethod?.trim();
  return storedMethod?.toLowerCase().startsWith("nowpayments")
    ? "USDT BEP20"
    : storedMethod || "USDT BEP20";
}

function getClientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : req.socket.remoteAddress || "unknown";
  return ip;
}

function checkBruteForce(req: Request, res: Response): boolean {
  const key = getClientKey(req);
  const now = Date.now();
  const record = loginAttempts.get(key);
  if (record && record.blockedUntil > now) {
    const minutesLeft = Math.ceil((record.blockedUntil - now) / 60000);
    res.status(429).json({ message: `Trop de tentatives. Réessayez dans ${minutesLeft} minute(s).` });
    return true;
  }
  return false;
}

function recordFailedAttempt(req: Request) {
  const key = getClientKey(req);
  const now = Date.now();
  const record = loginAttempts.get(key) || { count: 0, blockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    record.blockedUntil = now + BLOCK_DURATION_MS;
    record.count = 0;
  }
  loginAttempts.set(key, record);
}

function clearFailedAttempts(req: Request) {
  loginAttempts.delete(getClientKey(req));
}

function transactionPinAttemptKey(req: Request, userId: number) {
  return `${userId}:${getClientKey(req)}`;
}

function checkTransactionPinAttempts(req: Request, res: Response, userId: number): boolean {
  const key = transactionPinAttemptKey(req, userId);
  const now = Date.now();
  const record = transactionPinAttempts.get(key);
  if (record && record.blockedUntil > now) {
    const minutesLeft = Math.ceil((record.blockedUntil - now) / 60000);
    res.status(429).json({ message: `Trop de tentatives de PIN. Réessayez dans ${minutesLeft} minute(s).` });
    return true;
  }
  if (record && record.blockedUntil > 0 && record.blockedUntil <= now) {
    transactionPinAttempts.delete(key);
  }
  return false;
}

function recordFailedTransactionPinAttempt(req: Request, userId: number) {
  const key = transactionPinAttemptKey(req, userId);
  const record = transactionPinAttempts.get(key) || { count: 0, blockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    record.blockedUntil = Date.now() + BLOCK_DURATION_MS;
    record.count = 0;
  }
  transactionPinAttempts.set(key, record);
}

function clearTransactionPinAttempts(req: Request, userId: number) {
  transactionPinAttempts.delete(transactionPinAttemptKey(req, userId));
}

function adminAccessPinAttemptKey(req: Request, userId: number) {
  return `${userId}:${getClientKey(req)}`;
}

function checkAdminAccessPinAttempts(req: Request, res: Response, userId: number): boolean {
  const key = adminAccessPinAttemptKey(req, userId);
  const record = adminAccessPinAttempts.get(key);
  const now = Date.now();

  if (record && record.blockedUntil > now) {
    const minutesLeft = Math.ceil((record.blockedUntil - now) / 60000);
    res.status(429).json({
      code: "ADMIN_PIN_TEMPORARILY_LOCKED",
      message: `Trop de tentatives. Réessayez dans ${minutesLeft} minute(s).`,
    });
    return true;
  }
  if (record && record.blockedUntil > 0 && record.blockedUntil <= now) {
    adminAccessPinAttempts.delete(key);
  }
  return false;
}

function recordFailedAdminAccessPinAttempt(req: Request, userId: number) {
  const key = adminAccessPinAttemptKey(req, userId);
  const record = adminAccessPinAttempts.get(key) || { count: 0, blockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    record.blockedUntil = Date.now() + BLOCK_DURATION_MS;
    record.count = 0;
  }
  adminAccessPinAttempts.set(key, record);
}

function clearAdminAccessPinAttempts(req: Request, userId: number) {
  adminAccessPinAttempts.delete(adminAccessPinAttemptKey(req, userId));
}
// --- end brute-force protection ---

function getNowPaymentsPayoutPayload(body: Record<string, unknown>) {
  const batchId =
    typeof body.batch_withdrawal_id === "string"
      ? body.batch_withdrawal_id
      : typeof body.batchWithdrawalId === "string"
        ? body.batchWithdrawalId
        : null;
  const payoutId =
    typeof body.id === "string"
      ? body.id
      : typeof body.payout_id === "string"
        ? body.payout_id
        : null;
  const status = typeof body.status === "string" ? body.status.toLowerCase() : null;
  const hash =
    typeof body.hash === "string"
      ? body.hash
      : typeof body.payout_hash === "string"
        ? body.payout_hash
        : null;
  const error = typeof body.error === "string" ? body.error : null;

  return { batchId, payoutId, status, hash, error };
}

function isNowPaymentsPayout(body: Record<string, unknown>) {
  return Boolean(
    body.batch_withdrawal_id ||
    body.batchWithdrawalId ||
    body.payout_id ||
    (body.type === "payout" && body.status),
  );
}

declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

const PgSession = ConnectPgSimple(session);

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  next();
}

function requireSameOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.get("origin");
  const forwardedHost = req.get("x-forwarded-host");
  const requestHost = (forwardedHost || req.get("host") || "").split(",")[0].trim();

  try {
    if (!origin || !requestHost || new URL(origin).host !== requestHost) {
      return res.status(403).json({ message: "Origine de la requête non autorisée" });
    }
  } catch {
    return res.status(403).json({ message: "Origine de la requête non autorisée" });
  }

  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  try {
    const user = await storage.getUser(req.session.userId);
    if (!hasAdminPanelAccess(user)) {
      return res.status(403).json({ message: "Accès refusé" });
    }
    return next();
  } catch (error) {
    console.error(
      "[auth] Admin authorization lookup failed:",
      error instanceof Error ? error.message : "Unknown database error",
    );
    return res.status(503).json({
      message: "La vérification d’accès est temporairement indisponible. Réessayez dans quelques instants.",
    });
  }
}

async function requireSupportStaff(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  try {
    const user = await storage.getUser(req.session.userId);
    if (!hasSupportInboxAccess(user)) {
      return res.status(403).json({ message: "Accès refusé" });
    }
    return next();
  } catch (error) {
    console.error(
      "[auth] Support authorization lookup failed:",
      error instanceof Error ? error.message : "Unknown database error",
    );
    return res.status(503).json({
      message: "La vérification d’accès est temporairement indisponible. Réessayez dans quelques instants.",
    });
  }
}

async function requireBanker(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  try {
    const user = await storage.getUser(req.session.userId);
    if (!user?.isAdmin && !user?.isBanker) {
      return res.status(403).json({ message: "Accès refusé" });
    }
    return next();
  } catch (error) {
    console.error(
      "[auth] Banker authorization lookup failed:",
      error instanceof Error ? error.message : "Unknown database error",
    );
    return res.status(503).json({
      message: "La vérification d’accès est temporairement indisponible. Réessayez dans quelques instants.",
    });
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Trust proxy for production HTTPS (Développer Studio deployment)
  app.set("trust proxy", 1);

  // Health check — verifies DB connectivity without exposing sensitive data
  app.get("/api/health", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ status: "ok" });
    } catch (err: any) {
      res.status(503).json({ status: "error", message: "Service temporairement indisponible" });
    }
  });

  const sessionMiddleware = session({
      store: new PgSession({
        // Reuse the application's PostgreSQL pool instead of creating a
        // second pool for sessions. This limits concurrent Supabase
        // connections and keeps session writes on the same healthy pool.
        pool: pool as unknown as NonNullable<
          NonNullable<ConstructorParameters<typeof PgSession>[0]>["pool"]
        >,
        tableName: "session",
        createTableIfMissing: true,
        pruneSessionInterval: 60 * 60,
      }),
      secret: (() => {
        const s = process.env.SESSION_SECRET;
        if (!s) throw new Error("SESSION_SECRET environment variable is required but not set");
        return s;
      })(),
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      },
    });

  // Public bootstrap endpoints do not need a session lookup. Keeping them
  // outside connect-pg-simple removes a database round-trip from the first
  // render and leaves session loading for authenticated routes only.
  const publicApiPathsWithoutSession = new Set([
    "/countries",
    "/auth/countries",
    "/settings",
    "/settings/links",
    "/nowpayments/ipn",
  ]);
  app.use("/api", (req, res, next) => {
    if (publicApiPathsWithoutSession.has(req.path)) return next();
    return sessionMiddleware(req, res, next);
  });

  // ── Mode Maintenance ─────────────────────────────────────────────────────
  // Logique :
  //   - Routes /api/admin et /api/auth → toujours accessibles
  //   - Admin connecté (isAdmin=true en DB) → laissé passer
  //   - Tout le reste (visiteurs + membres normaux) → page blanche si maintenance ON
  let _maintenanceCache: { value: boolean; expiry: number } = { value: false, expiry: 0 };
  // Cache du statut admin par userId (TTL 30 s) pour éviter une requête DB à chaque hit
  const _adminCache = new Map<number, { isAdmin: boolean; expiry: number }>();

  app.use(async (req: Request, res: Response, next: NextFunction) => {
    // 1. Routes admin/auth et webhook signé → toujours libres. Le webhook
    // NOWPayments vérifie sa signature dans sa propre route, plus bas.
    if (
      req.path.startsWith("/api/admin") ||
      req.path.startsWith("/api/auth") ||
      req.path === "/api/nowpayments/ipn"
    ) {
      return next();
    }

    // 2. Vérifier d'abord si la maintenance est active (cache 5 s)
    let maintenanceOn = false;
    try {
      const now = Date.now();
      if (now > _maintenanceCache.expiry) {
        const val = await storage.getSetting("maintenanceMode");
        _maintenanceCache = { value: val === "true", expiry: now + 5000 };
      }
      maintenanceOn = _maintenanceCache.value;
    } catch {
      // Erreur DB → fail-open (ne pas bloquer le site)
    }

    if (!maintenanceOn) return next();

    // 3. Maintenance active — vérifier si c'est un admin connecté
    const userId = req.session?.userId;
    if (userId) {
      try {
        const now = Date.now();
        const cached = _adminCache.get(userId);
        let isAdmin: boolean;
        if (cached && now < cached.expiry) {
          isAdmin = cached.isAdmin;
        } else {
          const user = await storage.getUser(userId);
          isAdmin = !!(user?.isAdmin);
          _adminCache.set(userId, { isAdmin, expiry: now + 30_000 });
        }
        if (isAdmin) return next(); // admin → laissé passer
      } catch {
        // Erreur DB → bloquer par sécurité
      }
    }

    // 4. Pas admin → page blanche
    return res.status(200).send("");
  });

  // Auth routes
  app.get("/api/auth/captcha", (req, res) => {
    const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
    const code = Array.from({ length: 4 }, () => alphabet[crypto.randomInt(0, alphabet.length)]).join("");
    (req.session as any).registrationCaptcha = {
      code: code.toLowerCase(),
      expiresAt: Date.now() + 10 * 60 * 1000,
    };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="90" height="49" viewBox="0 0 90 49"><rect width="90" height="49" rx="4" fill="#fff"/><path d="M5 12L81 37M8 40L72 7M18 47L87 15" stroke="#a682c5" stroke-width="2.1" opacity=".55"/><path d="M2 24L88 31" stroke="#5c82b6" stroke-width="1" opacity=".4"/><text x="45" y="33" text-anchor="middle" font-family="Georgia,serif" font-size="27" font-weight="700" letter-spacing="-2" fill="#19131d" transform="rotate(-5 45 25)">${code}</text></svg>`;
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.json({ image: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}` });
  });

  app.post("/api/auth/register", async (req, res) => {
    try {
      const captcha = (req.session as any).registrationCaptcha as { code: string; expiresAt: number } | undefined;
      delete (req.session as any).registrationCaptcha;
      const submittedCaptcha = typeof req.body?.captchaCode === "string"
        ? req.body.captchaCode.trim().toLowerCase()
        : "";
      if (!captcha || captcha.expiresAt < Date.now() || !submittedCaptcha || submittedCaptcha !== captcha.code) {
        return res.status(400).json({
          message: captcha && captcha.expiresAt >= Date.now()
            ? "Code de vérification incorrect"
            : "Code de vérification expiré, actualisez l’image",
        });
      }

      const data = registerSchema.parse(req.body);
      if (data.method === "email") {
        const existingUsers = await storage.getUsersByEmail(data.email!);
        if (existingUsers.length > 0) {
          return res.status(400).json({ message: "Cette adresse e-mail est déjà utilisée" });
        }
      } else {
        const existing = await storage.getUserByPhone(data.phone, data.country);
        if (existing) {
          return res.status(400).json({ message: "Ce numéro est déjà utilisé" });
        }
      }

      let referredBy: string | undefined;
      if (data.invitationCode && data.invitationCode.trim()) {
        const cleanCode = data.invitationCode.trim().toUpperCase();
        const referrer = await storage.getUserByReferralCode(cleanCode);
        if (!referrer) {
          return res.status(400).json({ message: "Code d'invitation invalide" });
        }
        referredBy = cleanCode;
      }

      const user = await storage.createUser({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        country: data.country,
        password: data.password,
        referredBy,
        transactionPassword: data.transactionPassword
          ? await bcrypt.hash(data.transactionPassword, 10)
          : undefined,
        telegram: data.telegram || undefined,
      });
      notifyAdminTelegram({
        kind: "signup",
        userId: user.id,
        country: user.country,
      });

      req.session.userId = user.id;
      const currentUser = await storage.getUser(user.id);
      res.json({
        user: {
          ...(currentUser || user),
          password: undefined,
          transactionPassword: undefined,
          adminPin: undefined,
        },
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      if (error?.name === "CountryNotAvailableError") {
        return res.status(400).json({ message: error.message });
      }
      if (error?.code === "23505") {
        return res.status(400).json({
          message: req.body?.method === "email"
            ? "Cette adresse e-mail est déjà utilisée"
            : "Ce numéro est déjà utilisé pour ce pays",
        });
      }
      console.error("Registration error:", error);
      res.status(500).json({ message: "Impossible de créer le compte pour le moment" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    if (checkBruteForce(req, res)) return;
    try {
      const data = loginSchema.parse(req.body);
      
      // Normal users must match both phone and country. Keep the legacy
      // super-admin phone-suffix sign-in so older admin accounts remain reachable.
      let user: Awaited<ReturnType<typeof storage.getUserByPhone>>;
      if (data.method === "email") {
        const matchingUsers = await storage.getUsersByEmail(data.email);
        if (matchingUsers.length !== 1) {
          recordFailedAttempt(req);
          return res.status(400).json({ message: "Identifiants incorrects" });
        }
        user = matchingUsers[0];
      } else {
        user =
          await storage.getUserByPhone(data.phone, data.country) ||
          await storage.getSuperAdminByPhone(data.phone);
      }

      if (!user) {
        recordFailedAttempt(req);
        return res.status(400).json({ message: "Identifiants incorrects" });
      }

      const validPassword = await bcrypt.compare(data.password, user.password);
      if (!validPassword) {
        if (user.isAdmin || user.isSuperAdmin) {
          notifyAdminTelegram({
            kind: "security_alert",
            source: "Connexion",
            issue: "admin_login_failed",
            userId: user.id,
          });
        }
        recordFailedAttempt(req);
        return res.status(400).json({ message: "Identifiants incorrects" });
      }

      if (user.isBanned) {
        return res.status(403).json({ message: "Compte suspendu" });
      }

      clearFailedAttempts(req);
      req.session.userId = user.id;
      if (user.isAdmin || user.isSuperAdmin) {
        notifyAdminTelegram({
          kind: "admin_login",
          userId: user.id,
          country: user.country,
        });
      }
      res.json({
        user: {
          ...user,
          balance: undefined,
          totalEarnings: undefined,
          todayEarnings: undefined,
          password: undefined,
          transactionPassword: undefined,
          adminPin: undefined,
        },
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Login error:", error);
      res.status(500).json({ message: "Connexion momentanément indisponible. Réessayez plus tard." });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Non authentifié" });
    }
    try {
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ message: "Non authentifié" });
      }
      res.json({
        user: {
          ...user,
          balance: undefined,
          totalEarnings: undefined,
          todayEarnings: undefined,
          password: undefined,
          transactionPassword: undefined,
          adminPin: undefined,
        },
      });
    } catch (error: any) {
      console.error("Auth/me error:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.get("/api/auth/transaction-pin-status", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ message: "Non authentifié" });
      }
      res.json({
        hasPin: Boolean(user.transactionPassword),
        resetRequired: Boolean(user.mustResetTransactionPassword),
      });
    } catch (error: any) {
      console.error("Transaction PIN status error:", error);
      res.status(500).json({ message: "Impossible de vérifier le PIN de retrait" });
    }
  });

  app.post("/api/auth/transaction-pin/reset", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const accountPassword = typeof req.body.accountPassword === "string" ? req.body.accountPassword : "";
      const newPin = typeof req.body.newPin === "string" ? req.body.newPin : "";
      if (!accountPassword || !newPin.trim()) {
        return res.status(400).json({ message: "Veuillez remplir tous les champs" });
      }
      if (!hasMinimumPasswordLength(newPin)) {
        return res.status(400).json({ message: "Le PIN de retrait doit contenir au moins 8 caractères" });
      }
      if (Buffer.byteLength(newPin, "utf8") > 72) {
        return res.status(400).json({ message: "Le code PIN ne peut pas dépasser 72 octets" });
      }

      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ message: "Non authentifié" });
      }
      if (user.transactionPassword && !user.mustResetTransactionPassword) {
        return res.status(409).json({ message: "Une réinitialisation du PIN n'a pas été demandée" });
      }
      if (checkTransactionPinAttempts(req, res, user.id)) return;

      const validPassword = await bcrypt.compare(accountPassword, user.password);
      if (!validPassword) {
        recordFailedTransactionPinAttempt(req, user.id);
        return res.status(401).json({ message: "Mot de passe du compte incorrect" });
      }

      const transactionPassword = await bcrypt.hash(newPin, 10);
      await storage.updateUser(user.id, {
        transactionPassword,
        mustResetTransactionPassword: false,
      });
      clearTransactionPinAttempts(req, user.id);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Transaction PIN reset error:", error);
      res.status(500).json({ message: "Impossible de réinitialiser le PIN de retrait" });
    }
  });

  app.post("/api/auth/transaction-pin/change", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const currentPin = typeof req.body.currentPin === "string" ? req.body.currentPin : "";
      const newPin = typeof req.body.newPin === "string" ? req.body.newPin : "";
      if (!currentPin || !newPin.trim()) {
        return res.status(400).json({ message: "Veuillez remplir tous les champs" });
      }
      if (!hasMinimumPasswordLength(newPin)) {
        return res.status(400).json({ message: "Le PIN de retrait doit contenir au moins 8 caractères" });
      }
      if (Buffer.byteLength(newPin, "utf8") > 72) {
        return res.status(400).json({ message: "Le nouveau code PIN ne peut pas dépasser 72 octets" });
      }

      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ message: "Non authentifié" });
      }
      if (!user.transactionPassword || user.mustResetTransactionPassword) {
        return res.status(409).json({
          code: "TRANSACTION_PIN_RESET_REQUIRED",
          message: "Réinitialisez votre code PIN avant de le modifier.",
        });
      }
      if (checkTransactionPinAttempts(req, res, user.id)) return;

      const validCurrentPin = await bcrypt.compare(currentPin, user.transactionPassword);
      if (!validCurrentPin) {
        recordFailedTransactionPinAttempt(req, user.id);
        return res.status(401).json({
          code: "INVALID_TRANSACTION_PIN",
          message: "Code PIN incorrect",
        });
      }
      clearTransactionPinAttempts(req, user.id);

      const pinIsUnchanged = await bcrypt.compare(newPin, user.transactionPassword);
      if (pinIsUnchanged) {
        return res.status(400).json({
          code: "TRANSACTION_PIN_UNCHANGED",
          message: "Le nouveau PIN doit être différent de l'ancien",
        });
      }

      const transactionPassword = await bcrypt.hash(newPin, 10);
      await storage.updateUser(user.id, { transactionPassword });
      res.json({ success: true });
    } catch (error: any) {
      console.error("Transaction PIN change error:", error);
      res.status(500).json({ message: "Impossible de modifier le PIN de retrait" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  app.post("/api/change-password", requireAuth, async (req, res) => {
    try {
      const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
      const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
      
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Veuillez remplir tous les champs" });
      }

      if (!hasMinimumPasswordLength(newPassword)) {
        return res.status(400).json({ message: "Le nouveau mot de passe doit contenir au moins 8 caractères" });
      }

      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ message: "Utilisateur non trouve" });
      }

      const validPassword = await bcrypt.compare(currentPassword, user.password);
      if (!validPassword) {
        return res.status(400).json({ message: "Mot de passe actuel incorrect" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateUser(user.id, { password: hashedPassword });

      res.json({ success: true, message: "Mot de passe modifie avec succes" });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Erreur serveur" });
    }
  });

  // Products
  app.get("/api/products", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Non authentifié" });
      const market = getCustomerMarket(user.country);
      const marketCurrency = getMarketCurrency(market);
      const [products, allUserProducts] = await Promise.all([
        storage.getProducts(market),
        storage.getAllUserProducts(userId),
      ]);
      const currentMarketProducts = products.filter(
        (product) => product.currency?.toUpperCase() === marketCurrency,
      );
      const userProductsList = allUserProducts.filter(
        ({ userProduct }) => userProduct.productSnapshot?.currency?.toUpperCase() === marketCurrency,
      );
      
      const productCounts = new Map<number, number>();
      userProductsList.forEach(({ userProduct }) => {
        if (userProduct.isActive) {
          productCounts.set(userProduct.productId, (productCounts.get(userProduct.productId) || 0) + 1);
        }
      });
      
      const productsWithOwnership = currentMarketProducts.map((p) => ({
        ...p,
        isOwned: productCounts.has(p.id),
        ownedCount: productCounts.get(p.id) || 0,
      }));

      res.json(productsWithOwnership);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Deprecated compatibility route: collections are now requested per purchased product.
  app.post("/api/user/collect-final/:userProductId", requireAuth, (_req, res) => {
    return res.status(410).json({
      message: "Cette ancienne route n’est plus prise en charge. Collectez chaque nouvel achat depuis la page Revenus.",
    });
  });

  app.post("/api/products/:id/purchase", requireAuth, async (req, res) => {
    try {
      const productId = Number(req.params.id);
      if (!Number.isSafeInteger(productId) || productId <= 0) {
        return res.status(400).json({ message: "Identifiant de produit invalide" });
      }
      const quantity = parseProductPurchaseQuantity(req.body?.quantity);
      const product = await storage.getProduct(productId);
      
      if (!product) {
        return res.status(404).json({ message: "Produit non trouvé" });
      }

      const expectedPriceInput = req.body?.expectedUnitPriceCents;
      let expectedUnitPriceCents: number | undefined;
      if (expectedPriceInput !== undefined) {
        expectedUnitPriceCents = Number(expectedPriceInput);
        if (!Number.isSafeInteger(expectedUnitPriceCents) || expectedUnitPriceCents < 0) {
          return res.status(400).json({ message: "Prix affiché invalide." });
        }
      }

      const userId = req.session.userId!;
      const result = await storage.purchaseProducts(
        userId,
        productId,
        quantity,
        expectedUnitPriceCents,
      );
      notifyAdminTelegram({
        kind: "purchase",
        userId,
        productName: quantity > 1 ? `${result.product.name} ×${quantity}` : result.product.name,
        amount: Number(result.totalAmount) || 0,
        currency: "USDT",
      });
      res.json({
        ...result.purchases[0],
        quantity,
        totalAmount: result.totalAmount,
        purchases: result.purchases,
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Get user's purchased products
  app.get("/api/user/products", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      // Accrue complete 24-hour periods; each purchase snapshot determines its payout schedule.
      await storage.processEarningsForUser(userId);
      const userProductsList = (await storage.getAllUserProducts(userId))
        .filter((up) => up.userProduct.productSnapshot?.currency?.toUpperCase() === "USDT");
      
      const formattedProducts = userProductsList.map(up => {
        const isActive = up.userProduct.isActive && up.userProduct.daysRemaining > 0;
        const purchaseSnapshot = (up.userProduct.productSnapshot ?? up.product) as ProductSnapshot;
        const isDailyEarnings = isDailyProductEarnings({
          productType: purchaseSnapshot.productType,
          earningsMode: purchaseSnapshot.earningsMode,
        });
        const isCollectible = purchaseSnapshot.earningsMode === "daily_collectible_24h";
        const lastEarningDate = up.userProduct.lastEarningDate
          ? new Date(up.userProduct.lastEarningDate)
          : null;
        const purchasedAt = new Date(up.userProduct.purchaseDate);
        const dayInMilliseconds = 24 * 60 * 60 * 1000;
        const lastCollectedAt = up.userProduct.lastCollectedAt
          ? new Date(up.userProduct.lastCollectedAt)
          : null;
        const now = Date.now();
        const nextEarningAt = isActive && isDailyEarnings
          ? (lastEarningDate ?? purchasedAt).getTime() + dayInMilliseconds
          : null;
        const nextCooldownAt = lastCollectedAt
          ? lastCollectedAt.getTime() + dayInMilliseconds
          : null;
        const manualCollectionDates = isCollectible
          ? [nextEarningAt, nextCooldownAt].filter((date): date is number => date !== null)
          : [];
        const nextCollectionAt = isCollectible
          ? manualCollectionDates.length > 0
            ? new Date(Math.max(...manualCollectionDates))
            : null
          : !isActive
            ? null
            : isDailyEarnings && nextEarningAt !== null
              ? new Date(nextEarningAt)
              : new Date(purchasedAt.getTime() + Number(purchaseSnapshot.cycleDays) * dayInMilliseconds);
        const collectionCooldownElapsed = !lastCollectedAt ||
          now >= lastCollectedAt.getTime() + dayInMilliseconds;
        const pendingAmount = Number(up.userProduct.pendingEarnings || 0);

        return {
          id: up.userProduct.id,
          productId: up.userProduct.productId,
          purchasedAt: up.userProduct.purchaseDate,
          lastEarningDate: up.userProduct.lastEarningDate,
          daysRemaining: up.userProduct.daysRemaining,
          totalEarned: up.userProduct.totalEarned,
          pendingEarnings: up.userProduct.pendingEarnings,
          earningsMode: purchaseSnapshot.earningsMode ?? null,
          collectibleAmount: isCollectible ? up.userProduct.pendingEarnings : "0",
          canCollect: isCollectible && pendingAmount > 0 && collectionCooldownElapsed,
          assignedByAdmin: up.userProduct.assignedByAdmin,
          nextCollectionAt,
          status: isActive ? "active" : "completed",
          product: {
            ...purchaseSnapshot,
            imageUrl: purchaseSnapshot.imageUrl || up.product.imageUrl,
            cardColor: up.product.cardColor,
          },
        };
      });
      
      res.json(formattedProducts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/user/products/:userProductId/collect", requireAuth, async (req, res) => {
    const userProductId = Number(req.params.userProductId);
    if (!Number.isSafeInteger(userProductId) || userProductId <= 0) {
      return res.status(400).json({ message: "Identifiant de produit acheté invalide." });
    }

    try {
      const result = await storage.collectUserProductEarnings(req.session.userId!, userProductId);
      return res.json({ success: true, ...result });
    } catch (error) {
      if (error instanceof ProductEarningsCollectionError) {
        const status = error.code === "not_found" ? 404 : 409;
        return res.status(status).json({ message: error.message, code: error.code });
      }
      console.error("Product earnings collection error:", error);
      return res.status(500).json({ message: "Impossible de collecter les gains pour le moment." });
    }
  });

  // Keep the old global path explicit for outdated clients; collection is per purchase now.
  app.post("/api/user/collect-earnings", requireAuth, (_req, res) => {
    return res.status(410).json({
      message: "Cette ancienne route n’est plus prise en charge. Collectez chaque nouvel achat depuis la page Revenus.",
    });
  });

  app.get("/api/user/income-summary", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Non authentifié" });

      return res.json(await storage.getUserIncomeSummary(userId));
    } catch (error) {
      console.error("User income summary error:", error);
      return res.status(500).json({ message: "Impossible de charger le récapitulatif des revenus" });
    }
  });

  // Payment Channels
  app.get("/api/payment-channels", requireAuth, async (req, res) => {
    try {
      const [channels, settings] = await Promise.all([
        storage.getPaymentChannels(),
        storage.getSettings(),
      ]);

      // Manual channels created by admin
      const manualChannels = channels.map((ch) => ({ ...ch, gateway: null }));

      res.json(manualChannels);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Staking Products (public)
  app.get("/api/staking/products", requireAuth, async (req, res) => {
    try {
      const all = await storage.getActiveStakingProducts();
      res.json(all);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/staking/purchase/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      const staking = await storage.purchaseStaking(req.session.userId!, id);
      res.json(staking);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/staking/my", requireAuth, async (req, res) => {
    try {
      const stakings = await storage.getUserStakings(req.session.userId!);
      res.json(stakings);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Admin Staking
  app.get("/api/admin/staking/products", requireAdmin, async (req, res) => {
    try {
      const all = await storage.getStakingProducts();
      res.json(all);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/staking/products", requireAdmin, async (req, res) => {
    try {
      const parsed = adminStakingProductSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0]?.message || "Les données du produit sont invalides." });
      }
      const { name, description, price, returnAmount, lockDays, launchDate, imageUrl, isActive } = parsed.data;
      const sp = await storage.createStakingProduct({
        name,
        description: description || null,
        price,
        returnAmount,
        lockDays,
        launchDate: launchDate ? new Date(launchDate) : null,
        imageUrl: imageUrl || null,
        isActive: isActive !== false,
        createdBy: req.session.userId,
      });
      res.json(sp);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/admin/staking/products/bulk", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const parsed = adminStakingProductBulkSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0]?.message || "Les produits à ajouter sont invalides." });
      }
      const products = await storage.createStakingProducts(parsed.data.products.map((product) => ({
        ...product,
        launchDate: product.launchDate ? new Date(product.launchDate) : null,
        imageUrl: product.imageUrl || null,
        createdBy: req.session.userId,
      })));
      res.status(201).json(products);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/admin/staking/products/:id", requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Identifiant de produit invalide." });
      }
      const parsed = adminStakingProductUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0]?.message || "Les modifications sont invalides." });
      }
      const { launchDate, ...updates } = parsed.data;
      const updateData = {
        ...updates,
        ...(launchDate !== undefined ? { launchDate: launchDate ? new Date(launchDate) : null } : {}),
      };
      const sp = await storage.updateStakingProduct(id, updateData);
      if (!sp) return res.status(404).json({ message: "Produit de staking introuvable." });
      res.json(sp);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/staking/products/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteStakingProduct(parseInt(req.params.id as string));
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/admin/staking/stakings", requireAdmin, async (req, res) => {
    try {
      const all = await storage.getAllUserStakings();
      res.json(all);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ── Deposit Channels (public) ──────────────────────────────────────
  app.get("/api/deposit-channels", requireAuth, async (req, res) => {
    try {
      const country = req.query.country as string | undefined;
      const channels = country
        ? await storage.getDepositChannelsByCountry(country)
        : await storage.getDepositChannels().then(all => all.filter(c => c.isActive));
      res.json(channels);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/deposit-countries", requireAuth, async (_req, res) => {
    try {
      const countries = await storage.getActiveCountries();
      res.json(
        countries
          .filter((country) => !country.autoPaymentEnabled)
          .map(({ code, name }) => ({ code, name })),
      );
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/deposit-channels/:id/operators", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      const operators = await storage.getPaymentNumbersByChannel(id);
      res.json(operators);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ── Deposit Channels (admin CRUD) ───────────────────────────────────
  app.get("/api/admin/deposit-channels", requireAdmin, async (req, res) => {
    try {
      res.json(await storage.getDepositChannels());
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/deposit-channels", requireAdmin, async (req, res) => {
    try {
      const { name, description, country, isActive, sortOrder } = req.body;
      if (!name || !country) return res.status(400).json({ message: "name et country sont requis" });
      const ch = await storage.createDepositChannel({
        name, description: description || null, country,
        isActive: isActive !== false,
        sortOrder: sortOrder ?? 0,
        createdBy: req.session.userId,
      });
      res.json(ch);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/admin/deposit-channels/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      const { name, description, country, isActive, sortOrder } = req.body;
      const ch = await storage.updateDepositChannel(id, { name, description, country, isActive, sortOrder });
      res.json(ch);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/deposit-channels/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteDepositChannel(parseInt(req.params.id as string));
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Payment Numbers (public — filtered by country)
  app.get("/api/payment-numbers", requireAuth, async (req, res) => {
    // Legacy payment-number rows remain untouched for historical/admin reference.
    res.json([]);
  });

  // Admin Payment Numbers CRUD
  app.get("/api/admin/payment-numbers", requireAdmin, async (req, res) => {
    try {
      const nums = await storage.getPaymentNumbers();
      res.json(nums);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/payment-numbers", requireAdmin, async (req, res) => {
    try {
      const { ownerName, phone, operatorName, country, channelId, logoUrl, paymentRecipientLabel,
        paymentBadgeLabel, ussdTemplate, paymentUrl, paymentQrDataUrl, isActive } = req.body;
      if (!ownerName || !phone || !operatorName || !country) {
        return res.status(400).json({ message: "Tous les champs sont requis" });
      }
      const normalizedCountry = String(country).trim().toUpperCase();
      const normalizedOperatorName = String(operatorName).trim();
      const normalizedUssdTemplate = typeof ussdTemplate === "string" ? ussdTemplate.trim() : "";
      if (normalizedCountry === "TG" && !isValidTogoUssdTemplate(normalizedUssdTemplate)) {
        return res.status(400).json({
          message: "Le modèle USSD du Togo doit contenir {amount} pour insérer automatiquement le montant et ne peut utiliser que les balises {amount}, {number}, {phone}, {currency} et {operator}.",
        });
      }
      if (normalizedCountry === "CI" && normalizedOperatorName.toLowerCase() !== "wave") {
        return res.status(400).json({ message: "En Côte d’Ivoire, seul Wave est autorisé pour les dépôts." });
      }
      const normalizedPaymentUrl = parseOptionalPaymentUrl(paymentUrl);
      const normalizedPaymentQrDataUrl = parseOptionalPaymentQrDataUrl(paymentQrDataUrl);
      if (
        normalizedCountry !== "CI" &&
        (normalizedPaymentUrl || normalizedPaymentQrDataUrl)
      ) {
        return res.status(400).json({ message: "Le lien et le QR de paiement ne sont disponibles ici que pour la Côte d’Ivoire." });
      }
      const num = await storage.createPaymentNumber({
        ownerName,
        phone,
        operatorName: normalizedCountry === "CI" ? "Wave" : operatorName,
        country: normalizedCountry === "CI" ? "CI" : country,
        channelId: channelId ? parseInt(channelId) : null,
        logoUrl: logoUrl || null,
        paymentRecipientLabel: normalizedCountry === "TG" ? String(paymentRecipientLabel || "").trim() || null : null,
        paymentBadgeLabel: normalizedCountry === "TG" ? String(paymentBadgeLabel || "").trim() || null : null,
        ussdTemplate: normalizedCountry === "TG" ? normalizedUssdTemplate : null,
        paymentUrl: normalizedPaymentUrl || null,
        paymentQrDataUrl: normalizedPaymentQrDataUrl || null,
        isActive: isActive !== false,
        createdBy: req.session.userId,
      });
      res.json(num);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/admin/payment-numbers/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      const { ownerName, phone, operatorName, country, channelId, logoUrl, paymentRecipientLabel,
        paymentBadgeLabel, ussdTemplate, paymentUrl, paymentQrDataUrl, isActive } = req.body;
      const existing = (await storage.getPaymentNumbers()).find((item) => item.id === id);
      if (!existing) return res.status(404).json({ message: "Numéro de paiement introuvable." });

      const normalizedPaymentUrl = parseOptionalPaymentUrl(paymentUrl);
      const normalizedPaymentQrDataUrl = parseOptionalPaymentQrDataUrl(paymentQrDataUrl);
      const effectiveCountry = typeof country === "string" ? country.trim().toUpperCase() : existing.country.trim().toUpperCase();
      const effectiveOperatorName = typeof operatorName === "string"
        ? operatorName.trim()
        : existing.operatorName.trim();
      const effectiveUssdTemplate = typeof ussdTemplate === "string"
        ? ussdTemplate.trim()
        : existing.ussdTemplate;
      if (
        effectiveCountry === "TG" &&
        (country !== undefined || ussdTemplate !== undefined) &&
        !isValidTogoUssdTemplate(effectiveUssdTemplate)
      ) {
        return res.status(400).json({
          message: "Le modèle USSD du Togo doit contenir {amount} pour insérer automatiquement le montant et ne peut utiliser que les balises {amount}, {number}, {phone}, {currency} et {operator}.",
        });
      }
      if (
        effectiveCountry === "CI" &&
        (country !== undefined || operatorName !== undefined) &&
        effectiveOperatorName.toLowerCase() !== "wave"
      ) {
        return res.status(400).json({ message: "En Côte d’Ivoire, seul Wave est autorisé pour les dépôts." });
      }
      const effectivePaymentUrl = normalizedPaymentUrl === undefined ? existing.paymentUrl : normalizedPaymentUrl;
      const effectivePaymentQrDataUrl = normalizedPaymentQrDataUrl === undefined
        ? existing.paymentQrDataUrl
        : normalizedPaymentQrDataUrl;
      if (
        effectiveCountry !== "CI" &&
        (effectivePaymentUrl || effectivePaymentQrDataUrl)
      ) {
        return res.status(400).json({ message: "Le lien et le QR de paiement ne sont disponibles ici que pour la Côte d’Ivoire." });
      }

      const updateData: Partial<PaymentNumber> = {};
      if (ownerName !== undefined) updateData.ownerName = ownerName;
      if (phone !== undefined) updateData.phone = phone;
      if (operatorName !== undefined) updateData.operatorName = effectiveCountry === "CI" ? "Wave" : operatorName;
      if (country !== undefined) updateData.country = effectiveCountry === "CI" ? "CI" : country;
      if (channelId !== undefined) {
        if (channelId === null || channelId === "") {
          updateData.channelId = null;
        } else {
          const parsedChannelId = Number(channelId);
          if (!Number.isSafeInteger(parsedChannelId) || parsedChannelId <= 0) {
            return res.status(400).json({ message: "Canal de paiement invalide." });
          }
          updateData.channelId = parsedChannelId;
        }
      }
      if (logoUrl !== undefined) updateData.logoUrl = logoUrl || null;
      if (paymentRecipientLabel !== undefined) updateData.paymentRecipientLabel = String(paymentRecipientLabel || "").trim() || null;
      if (paymentBadgeLabel !== undefined) updateData.paymentBadgeLabel = String(paymentBadgeLabel || "").trim() || null;
      if (ussdTemplate !== undefined) updateData.ussdTemplate = String(ussdTemplate || "").trim() || null;
      if (normalizedPaymentUrl !== undefined) updateData.paymentUrl = normalizedPaymentUrl;
      if (normalizedPaymentQrDataUrl !== undefined) updateData.paymentQrDataUrl = normalizedPaymentQrDataUrl;
      if (isActive !== undefined) updateData.isActive = isActive;

      const num = await storage.updatePaymentNumber(id, updateData);
      res.json(num);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/payment-numbers/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deletePaymentNumber(parseInt(req.params.id as string));
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // All countries create deposits through the USDT ledger and crypto networks.
  app.post("/api/crypto-deposits/international", requireAuth, requireSameOrigin, async (req, res) => {
    let stage = "account_lookup";
    let payCurrencyForLog = "unknown";
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) return res.status(401).json({ message: "Non authentifié" });

      stage = "settings_read";
      const settings = await storage.getSettings();
      const minDepositUsdt = Number(settings.minDepositUsdt ?? DEFAULT_MIN_DEPOSIT_USDT);
      if (
        !Number.isFinite(minDepositUsdt)
        || minDepositUsdt <= 0
      ) {
        return res.status(400).json({
          message: "Le minimum de dépôt configuré est invalide.",
        });
      }

      const method = getInternationalCryptoMethod(req.body?.payCurrency);
      if (!method || !isSupportedNowPaymentsInternationalCurrency(req.body?.payCurrency)) {
        return res.status(400).json({ message: "Cette devise ou ce réseau n’est pas pris en charge." });
      }
      payCurrencyForLog = method.code;
      if (!process.env.NOWPAYMENTS_API_KEY || !process.env.NOWPAYMENTS_IPN_SECRET) {
        return res.status(503).json({ message: "Le service de paiement crypto n'est pas encore configuré" });
      }
      if (!getNowPaymentsCallbackUrl()) {
        return res.status(503).json({
          message: "Les dépôts automatiques nécessitent APP_URL ou PUBLIC_URL avec l'URL HTTPS publique de l'application",
        });
      }

      stage = "provider_minimum";
      const amountUsdt = await getNowPaymentsDepositMinimumUsdt(method.code, minDepositUsdt);
      if (!Number.isFinite(amountUsdt) || amountUsdt > 1_000_000) {
        return res.status(503).json({
          message: "Le minimum requis pour ce réseau est actuellement trop élevé.",
        });
      }
      const exactStablecoinPayAmount = getExactStablecoinPayAmount(method.token, amountUsdt);
      stage = "payment_creation";
      const payment = await createNowPaymentsDirectPayment({
        amount: amountUsdt,
        // NOWPayments cannot estimate generic USDT into its network-specific
        // USDT tickers. USD is only the internal quote currency; the member UI
        // and credited balance remain USDT.
        priceCurrency: "usd",
        payCurrency: method.code,
        payAmount: exactStablecoinPayAmount,
        // The route already checks NOWPayments' minimum for payCurrency -> USD.
        // The SDK's duplicate preflight omits required currency_to when no
        // merchant payout currency is supplied, so skip only that duplicate.
        skipPreflight: true,
        orderId: `diamant-int-${user.id}-${crypto.randomUUID()}`,
        description: `Dépôt en USDT · ${method.label}`,
      });
      const paymentId = String(payment.payment_id || "");
      const payAddress = String(payment.pay_address || "");
      const payAmount = Number(payment.pay_amount);
      const payCurrency = String(payment.pay_currency || "").trim().toLowerCase();
      if (
        !paymentId ||
        !payAddress ||
        !Number.isFinite(payAmount) ||
        payAmount <= 0 ||
        payCurrency !== method.code
      ) {
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "NOWPayments",
          stage: "deposit",
          code: "payment_response_incomplete",
        });
        console.error("NOWPayments international deposit returned incomplete quote metadata");
        return res.status(502).json({ message: "Le prestataire n’a pas renvoyé les détails exacts du paiement." });
      }
      if (
        exactStablecoinPayAmount !== undefined &&
        Math.abs(payAmount - exactStablecoinPayAmount) > 0.00000001
      ) {
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "NOWPayments",
          stage: "deposit",
          code: "payment_amount_mismatch",
        });
        console.error("NOWPayments international deposit did not confirm the requested stablecoin amount");
        return res.status(502).json({
          message: "Le montant exact n’a pas été confirmé. N’envoyez pas de fonds et réessayez plus tard.",
        });
      }

      stage = "deposit_persistence";
      const deposit = await storage.createDeposit({
        userId: user.id,
        amount: 0,
        amountUsdt: amountUsdt.toFixed(8),
        currency: "USDT",
        accountName: user.fullName,
        accountNumber: payAddress,
        country: user.country,
        paymentMethod: "NOWPayments",
        channelName: method.label,
        reference: paymentId,
        status: "pending",
        nowPaymentsStatus: "WAITING",
        nowPaymentsExpectedAmount: String(payment.pay_amount),
        nowPaymentsExpectedCurrency: payCurrency,
      });
      notifyAdminTelegram({
        kind: "deposit_created",
        id: deposit.id,
        userId: deposit.userId,
        amount: amountUsdt,
        amountUsdt: amountUsdt.toFixed(8),
        currency: "USDT",
        country: deposit.country,
        paymentMethod: `NOWPayments · ${method.label} · crédit USDT`,
        reference: deposit.reference,
        status: deposit.status,
      });

      stage = "qr_generation";
      const qrCode = await QRCode.toDataURL(payAddress, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 320,
      });
      return res.json({
        depositId: deposit.id,
        paymentId,
        payAddress,
        payAmount: String(payment.pay_amount),
        payCurrency,
        payinExtraId: payment.payin_extra_id || undefined,
        network: payment.network || method.network,
        qrCode,
        minimumUsdtAmount: amountUsdt.toFixed(8),
        methodLabel: method.label,
      });
    } catch (error: any) {
      const apiError = error && typeof error === "object" ? error as {
        code?: unknown;
        httpStatus?: unknown;
        requestId?: unknown;
      } : {};
      let message = error instanceof Error ? error.message : "Unknown error";
      for (const secret of [
        process.env.NOWPAYMENTS_API_KEY,
        process.env.NOWPAYMENTS_IPN_SECRET,
        process.env.NOWPAYMENTS_ACCOUNT_PASSWORD,
      ]) {
        if (secret) message = message.split(secret).join("[redacted]");
      }
      console.error("NOWPayments international deposit error", {
        stage,
        payCurrency: payCurrencyForLog,
        name: error instanceof Error ? error.name : "UnknownError",
        code: typeof apiError.code === "string" ? apiError.code : undefined,
        httpStatus: Number.isInteger(apiError.httpStatus) ? apiError.httpStatus : undefined,
        requestId: typeof apiError.requestId === "string" ? apiError.requestId : undefined,
        message: message.slice(0, 400),
      });
      return res.status(502).json({
        message: "Impossible de préparer une adresse pour ce réseau. Réessayez ou choisissez un autre réseau.",
      });
    }
  });

  app.get("/api/crypto-deposits/:paymentId/status", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const deposit = await storage.getDepositByReference(String(req.params.paymentId));
      if (!deposit || deposit.userId !== userId || deposit.currency.toUpperCase() !== "USDT") {
        return res.status(404).json({ message: "Dépôt introuvable." });
      }
      if (deposit.status === "approved" || deposit.status === "rejected") {
        return res.json({ status: deposit.status });
      }
      if (!process.env.NOWPAYMENTS_API_KEY) {
        return res.status(503).json({ message: "Le service de paiement crypto n'est pas encore configuré" });
      }
      const providerStatus = await getSDK().getPaymentStatus(String(deposit.reference));
      const payment = providerStatus as any;
      const creditAmountUsdt = getNowPaymentsUsdtCreditAmount({
        payCurrency: payment.pay_currency || deposit.nowPaymentsExpectedCurrency,
        actuallyPaid: payment.actually_paid,
        actuallyPaidAtFiat: payment.actually_paid_at_fiat,
      });
      const action = assessNowPaymentsDeposit({
        gatewayStatus: payment.payment_status,
        expectedAmount: deposit.nowPaymentsExpectedAmount,
        expectedCurrency: deposit.nowPaymentsExpectedCurrency,
        actuallyPaid: payment.actually_paid,
        payCurrency: payment.pay_currency,
        minimumCreditUsdt: deposit.amountUsdt,
        creditAmountUsdt,
      });
      const result = await storage.processNowPaymentsDeposit({
        reference: String(deposit.reference),
        action,
        gatewayStatus: payment.payment_status,
        actuallyPaid: payment.actually_paid === undefined ? null : String(payment.actually_paid),
        payCurrency: payment.pay_currency || null,
        outcomeAmount: payment.outcome_amount === undefined ? null : String(payment.outcome_amount),
        outcomeCurrency: payment.outcome_currency || null,
        creditAmountUsdt: creditAmountUsdt || null,
        error: payment.error || null,
      });
      return res.json({
        status: result.deposit?.status || deposit.status,
        creditedUsdtAmount: result.deposit?.amountUsdt || null,
      });
    } catch (error: any) {
      console.error("NOWPayments payment status check failed:", error);
      return res.status(502).json({ message: "Impossible de vérifier le statut pour le moment." });
    }
  });

  // NOWPayments crypto deposits — uses the official SDK direct-payment flow.
  app.post("/api/crypto-deposits", requireAuth, requireSameOrigin, async (req, res) => {
    return res.status(410).json({
      message: "Les dépôts dans l’ancienne devise sont désactivés. Créez un dépôt directement en USDT BEP20.",
    });
    try {
      const { amount, payCurrency } = req.body as {
        amount?: number;
        payCurrency?: string;
      };
      const user = (await storage.getUser(req.session.userId!))!;
      const amountXof = Number(amount);

      if (!user) return res.status(401).json({ message: "Non authentifié" });
      if (getCustomerMarket(user.country) !== "legacy") {
        return res.status(403).json({ message: "Les comptes internationaux doivent utiliser le parcours de dépôt USDT." });
      }
      if (!process.env.NOWPAYMENTS_API_KEY || !process.env.NOWPAYMENTS_IPN_SECRET) {
        return res.status(503).json({ message: "Le service de paiement crypto n'est pas encore configuré" });
      }
      if (!getNowPaymentsCallbackUrl()) {
        return res.status(503).json({
          message: "Les dépôts automatiques nécessitent APP_URL ou PUBLIC_URL avec l'URL HTTPS publique de l'application",
        });
      }
      if (!Number.isSafeInteger(amountXof) || amountXof <= 0 || amountXof > 2_147_483_647) {
        return res.status(400).json({ message: "Montant invalide" });
      }
      if (!isSupportedNowPaymentsDepositCurrency(payCurrency)) {
        return res.status(400).json({ message: "Seul USDT BEP20 est disponible pour les dépôts crypto." });
      }

      const settings = await storage.getSettings();
      const minDeposit = parseInt(settings.minDeposit || String(DEFAULT_MIN_DEPOSIT_XOF), 10);
      if (amountXof < minDeposit) {
        return res.status(400).json({ message: `Montant minimum: ${minDeposit.toLocaleString()} XOF` });
      }

      const xofPerUsdt = parseXofPerUsdt(
        settings.xofPerUsdt ?? DEFAULT_XOF_PER_USDT,
      );
      if (xofPerUsdt === null) {
        console.error("NOWPayments deposit rejected: invalid XOF/USDT conversion setting");
        return res.status(503).json({
          message: "Le taux de conversion des dépôts USDT est indisponible. Réessayez plus tard.",
        });
      }
      const amountUsdt = convertXofToUsdt(amountXof, xofPerUsdt!);

      // Provider-facing IDs are persisted externally; keep this prefix stable across the rebrand.
      const orderId = `tgood-${user.id}-${Date.now()}`;

      const payCurrencyLower = String(payCurrency ?? "").toLowerCase();
      const priceCurrency = payCurrencyLower;

      const payment = await createNowPaymentsDirectPayment({
        amount: amountUsdt,
        priceCurrency,
        payCurrency: payCurrencyLower,
        orderId,
        description: "Dépôt",
      });

      const payAddress = payment.pay_address!;
      if (!payAddress || !payment.payment_id) {
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "NOWPayments",
          stage: "deposit",
          code: "payment_response_incomplete",
        });
        console.error("NOWPayments: missing pay_address or payment_id in response", payment);
        return res.status(502).json({ message: "Impossible de générer l'adresse de dépôt" });
      }

      const deposit = await storage.createDeposit({
        userId: user.id,
        amount: amountXof,
        accountName: user.fullName,
        accountNumber: payAddress,
        country: user.country,
        paymentMethod: "NOWPayments",
        channelName: "USDT BEP20",
        reference: String(payment.payment_id),
        status: "pending",
        nowPaymentsStatus: "WAITING",
        nowPaymentsExpectedAmount: String(payment.pay_amount ?? amountUsdt),
        nowPaymentsExpectedCurrency: String(payment.pay_currency || payCurrencyLower).toLowerCase(),
      });
      notifyAdminTelegram({
        kind: "deposit_created",
        id: deposit.id,
        userId: deposit.userId,
        amount: deposit.amount,
        country: deposit.country,
        paymentMethod: "NOWPayments · USDT BEP20",
        reference: deposit.reference,
        status: deposit.status,
      });

      const qrCode = await QRCode.toDataURL(payAddress, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 320,
      });

      return res.json({
        depositId: deposit.id,
        paymentId: String(payment.payment_id),
        payAddress,
        payAmount: payment.pay_amount ?? amountUsdt,
        payCurrency: payment.pay_currency || payCurrencyLower,
        payinExtraId: payment.payin_extra_id || undefined,
        network: payment.network || undefined,
        qrCode,
      });
    } catch (error: any) {
      console.error("NOWPayments deposit error:", error);
      notifyAdminTelegram({
        kind: "payment_error",
        provider: "NOWPayments",
        stage: "deposit",
        code: "creation_failed",
      });
      const message = error?.details?.message || error?.message || "Une erreur est survenue lors de la création du dépôt";
      return res.status(502).json({ message });
    }
  });

  // NOWPayments IPN webhook — called automatically by NOWPayments when payment status changes.
  // Uses the SDK's HMAC-SHA512 verification before touching any payment data.
  app.post("/api/nowpayments/ipn", async (req, res) => {
    try {
      const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;
      const sig = req.headers["x-nowpayments-sig"] as string | undefined;

      if (!ipnSecret) {
        console.error("NOWPayments IPN rejected: NOWPAYMENTS_IPN_SECRET is not configured");
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "NOWPayments",
          stage: "webhook",
          code: "ipn_secret_missing",
        });
        return res.status(503).json({ message: "NOWPayments IPN is not configured" });
      }
      if (!sig) {
        notifyAdminTelegram({
          kind: "security_alert",
          source: "NOWPayments",
          issue: "invalid_webhook_signature",
        });
        return res.status(401).json({ message: "Missing signature" });
      }

      const sdk = getSDK();
      if (!sdk.verifyWebhookSignature(req.body, sig)) {
        console.warn("NOWPayments IPN: invalid signature");
        notifyAdminTelegram({
          kind: "security_alert",
          source: "NOWPayments",
          issue: "invalid_webhook_signature",
        });
        return res.status(401).json({ message: "Invalid signature" });
      }

      if (isNowPaymentsPayout(req.body)) {
        const payout = getNowPaymentsPayoutPayload(req.body);
        const withdrawal =
          (payout.payoutId
            ? await storage.getWithdrawalByNowPaymentsPayoutId(payout.payoutId)
            : undefined) ||
          (payout.batchId
            ? await storage.getWithdrawalByNowPaymentsBatchId(payout.batchId)
            : undefined);

        if (!withdrawal) {
          console.warn(
            `NOWPayments payout IPN: no withdrawal found for payout=${payout.payoutId || "unknown"} batch=${payout.batchId || "unknown"}`,
          );
          return res.status(200).json({ received: true });
        }

        const status = payout.status || "unknown";
        const statusUpdate = {
          nowPaymentsStatus: status.toUpperCase(),
          ...(payout.hash ? { nowPaymentsHash: payout.hash } : {}),
          ...(payout.error ? { nowPaymentsError: payout.error } : {}),
        };

        const nextStatus = nextWithdrawalStatusFromPayoutIpn(
          withdrawal.status,
          status,
        );

        if (nextStatus === "failed" || nextStatus === "rejected") {
          const refunded = await storage.refundWithdrawal(
            withdrawal.id,
            nextStatus,
            payout.error || `NOWPayments payout ${status}`,
          );
          if (refunded) {
            notifyAdminTelegram({
              kind: "withdrawal_status",
              id: withdrawal.id,
              amount: withdrawal.amount,
              netAmount: withdrawal.netAmount,
              fees: withdrawal.fees,
              ...withdrawalTelegramFields(withdrawal),
              country: withdrawal.country,
              paymentMethod: withdrawal.paymentMethod,
              status: nextStatus,
              providerStatus: statusUpdate.nowPaymentsStatus,
            });
          }
          return res.status(200).json({
            received: true,
            status,
            refunded: Boolean(refunded),
          });
        }

        if (nextStatus === "approved") {
          const completed = await storage.completeNowPaymentsWithdrawal(
            withdrawal.id,
            statusUpdate,
          );
          if (completed && completed.status !== withdrawal.status) {
            notifyAdminTelegram({
              kind: "withdrawal_status",
              id: completed.id,
              amount: completed.amount,
              netAmount: completed.netAmount,
              fees: completed.fees,
              ...withdrawalTelegramFields(completed),
              country: completed.country,
              paymentMethod: completed.paymentMethod,
              status: completed.status,
              providerStatus: completed.nowPaymentsStatus,
            });
          }
          return res.status(200).json({
            received: true,
            status: completed?.status || "approved",
          });
        }

        const tracked = await storage.trackNowPaymentsWithdrawal(
          withdrawal.id,
          nextStatus,
          statusUpdate,
        );
        if (
          tracked &&
          (
            tracked.status !== withdrawal.status ||
            tracked.nowPaymentsStatus !== withdrawal.nowPaymentsStatus
          )
        ) {
          notifyAdminTelegram({
            kind: "withdrawal_status",
            id: tracked.id,
            amount: tracked.amount,
            netAmount: tracked.netAmount,
            fees: tracked.fees,
            ...withdrawalTelegramFields(tracked),
            country: tracked.country,
            paymentMethod: tracked.paymentMethod,
            status: tracked.status,
            providerStatus: tracked.nowPaymentsStatus,
          });
        }
        return res.status(200).json({
          received: true,
          status: tracked?.status || nextStatus,
        });
      }

      // Signature has already been verified above. Avoid the redundant second
      // verification while retaining the SDK's normalized payment status.
      const webhook = sdk.parseWebhook(req.body, sig ?? "", { verify: false });
      if (webhook.type !== "payment.status_changed") {
        return res.status(200).json({ received: true, type: webhook.type });
      }
      const { payment } = webhook;

      if (!payment.payment_id) {
        console.warn("NOWPayments IPN: payment notification missing payment_id");
        return res.status(400).json({ message: "Missing payment id" });
      }

      const reference = String(payment.payment_id);
      const deposit = await storage.getDepositByReference(reference);
      if (!deposit) {
        notifyAdminTelegram({
          kind: "security_alert",
          source: "NOWPayments",
          issue: "webhook_unmatched_payment",
        });
        console.warn(`NOWPayments IPN: no deposit found for payment_id=${payment.payment_id}`);
        return res.status(200).json({ received: true }); // 200 to stop NowPayments retries
      }

      const paymentData = payment as typeof payment & {
        pay_currency?: string;
        actually_paid_at_fiat?: number | string | null;
        outcome_amount?: string | number;
        outcome_currency?: string;
        error?: string;
      };
      // The SDK exposes the final payment status as "paid"; NOWPayments calls
      // the corresponding API/IPN state "finished".
      const gatewayStatus = payment.status === "paid" ? "finished" : payment.status;
      const creditAmountUsdt = getNowPaymentsUsdtCreditAmount({
        payCurrency: paymentData.pay_currency || deposit.nowPaymentsExpectedCurrency,
        actuallyPaid: payment.actually_paid,
        actuallyPaidAtFiat: paymentData.actually_paid_at_fiat,
      });
      const decision = assessNowPaymentsDeposit({
        gatewayStatus,
        expectedAmount: deposit.nowPaymentsExpectedAmount,
        expectedCurrency: deposit.nowPaymentsExpectedCurrency,
        actuallyPaid: payment.actually_paid,
        payCurrency: paymentData.pay_currency,
        minimumCreditUsdt: deposit.amountUsdt,
        creditAmountUsdt,
      });
      const result = await storage.processNowPaymentsDeposit({
        reference,
        action: decision,
        gatewayStatus,
        actuallyPaid: payment.actually_paid ? String(payment.actually_paid) : null,
        payCurrency: paymentData.pay_currency || null,
        outcomeAmount: paymentData.outcome_amount != null ? String(paymentData.outcome_amount) : null,
        outcomeCurrency: paymentData.outcome_currency || null,
        creditAmountUsdt: creditAmountUsdt || null,
        error: paymentData.error || (
          decision === "review"
            ? "Paiement NOWPayments incomplet, différent ou finalisé dans une devise inattendue"
            : null
        ),
      });
      if (
        result.deposit &&
        (
          result.deposit.status !== deposit.status ||
          result.deposit.nowPaymentsStatus !== deposit.nowPaymentsStatus
        )
      ) {
        notifyAdminTelegram({
          kind: "deposit_status",
          id: result.deposit.id,
          amount: result.deposit.amount,
          amountUsdt: result.deposit.amountUsdt,
          currency: result.deposit.currency,
          country: result.deposit.country,
          paymentMethod: result.deposit.paymentMethod,
          status: result.deposit.status,
          providerStatus: result.deposit.nowPaymentsStatus,
        });
      }

      if (decision === "review") {
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "NOWPayments",
          stage: "deposit",
          code: "deposit_requires_review",
          recordId: deposit.id,
        });
        console.warn(
          `NOWPayments IPN: deposit ${deposit.id} requires review (status=${gatewayStatus}, paid=${payment.actually_paid})`,
        );
      }
      return res.status(200).json({
        received: true,
        status: gatewayStatus,
        decision,
        credited: result.credited,
      });
    } catch (error: any) {
      console.error("NOWPayments IPN error:", error);
      notifyAdminTelegram({
        kind: "payment_error",
        provider: "NOWPayments",
        stage: "webhook",
        code: "ipn_processing_failed",
      });
      return res.status(500).json({ message: "Internal error" });
    }
  });

  // Deposits
  const shareReportSchema = z.object({
    shareLink: z.string()
      .trim()
      .url()
      .max(2048)
      .refine(isSecureShareLink, "Le lien de partage doit utiliser HTTPS"),
    proof: z.string()
      .regex(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "Une image de preuve valide est requise")
      .max(4_200_000, "L'image de preuve est trop volumineuse"),
  });

  app.post("/api/share-reports", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const payload = shareReportSchema.parse(req.body);
      const user = await storage.getUser(req.session.userId!);
      if (!user) return res.status(401).json({ message: "Non authentifié" });

      const shareReport = await storage.createShareReport({
        userId: user.id,
        shareLink: payload.shareLink,
        proofImage: payload.proof,
        status: "pending",
      });

      return res.status(201).json({ shareReport });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0]?.message || "Informations de partage invalides" });
      }
      console.error("Share report submission error:", error);
      return res.status(500).json({ message: "Impossible d'envoyer le rapport de partage pour le moment" });
    }
  });

  const sendWithdrawalProofImage = (
    res: Response,
    dataUrl: string,
    downloadFileStem?: string,
  ) => {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
    if (!match) return res.status(500).json({ message: "Image de preuve invalide" });

    res.setHeader("Content-Type", match[1]);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    if (downloadFileStem && /^withdrawal-proof-\d+-[12]$/.test(downloadFileStem)) {
      const extension = match[1] === "image/jpeg" ? "jpg" : match[1].slice("image/".length);
      res.setHeader("Content-Disposition", `attachment; filename="${downloadFileStem}.${extension}"`);
    }
    return res.status(200).send(Buffer.from(match[2], "base64"));
  };

  app.get("/api/withdrawal-proofs", requireAuth, async (_req, res) => {
    try {
      const proofs = await storage.getWithdrawalProofs("approved", 100);
      return res.json(proofs.map(toPublicWithdrawalProofFeedItem));
    } catch (error) {
      console.error("Withdrawal proof feed error:", error);
      return res.status(500).json({ message: "Impossible de charger les preuves de retrait" });
    }
  });

  app.get("/api/withdrawal-proofs/:id/image", requireAuth, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ message: "Identifiant de preuve invalide" });
    }
    const requestedImage = req.query.image;
    if (requestedImage !== undefined && requestedImage !== "1" && requestedImage !== "2") {
      return res.status(400).json({ message: "Numéro de capture invalide" });
    }

    try {
      const proof = await storage.getWithdrawalProof(id);
      if (!proof || proof.status !== "approved") return res.status(404).json({ message: "Image introuvable" });
      const image = requestedImage === "2" ? proof.proofImage2 : proof.proofImage;
      if (!image) return res.status(404).json({ message: "Image introuvable" });
      return sendWithdrawalProofImage(res, image);
    } catch (error) {
      console.error("Withdrawal proof image error:", error);
      return res.status(500).json({ message: "Impossible de charger cette image" });
    }
  });

  app.post("/api/withdrawal-proofs", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const payload = withdrawalProofSubmissionSchema.parse(req.body);
      const user = await storage.getUser(req.session.userId!);
      if (!user) return res.status(401).json({ message: "Non authentifié" });

      const proof = await storage.createWithdrawalProof({
        userId: user.id,
        proofImage: payload.proof,
        proofImage2: payload.proof2 ?? null,
        message: payload.message,
      });
      return res.status(201).json({ id: proof.id, status: proof.status });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0]?.message || "Preuve de retrait invalide" });
      }
      console.error("Withdrawal proof submission error:", error);
      return res.status(500).json({ message: "Impossible d'envoyer la preuve de retrait pour le moment" });
    }
  });

  // Keep the stored conversation history readable for archival access. The send
  // and upload endpoints below are retired, and reads no longer change history.
  app.get("/api/support-chat/messages", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Non authentifié" });

      return res.json(await storage.getSupportChatMessages(userId));
    } catch (error) {
      console.error("Support chat history error:", error);
      return res.status(500).json({ message: "Impossible de charger la conversation" });
    }
  });

  app.post("/api/support-chat/messages", (_req, res) => {
    return res.status(410).json({ message: "Le chat interne est désactivé." });
  });

  app.post("/api/deposit-issues", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const data = z.object({
        transactionId: z.string().trim().min(1, "L’identifiant de transaction est requis").max(180),
        amount: z.string()
          .trim()
          .regex(/^\d+(?:\.\d{1,8})?$/, "Saisissez un montant USDT valide avec 8 décimales au maximum.")
          .transform(Number)
          .refine((amount) => Number.isFinite(amount) && amount > 0 && amount <= 1_000_000, "Montant USDT invalide."),
        depositNumber: z.string().trim().min(1, "Le numéro de dépôt est requis").max(100),
        screenshot: z.string()
          .max(4_200_000)
          .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, "La capture doit être une image JPG, PNG ou WebP valide"),
      }).parse(req.body);

      const user = await storage.getUser(req.session.userId!);
      if (!user) return res.status(401).json({ message: "Utilisateur introuvable" });

      const settings = await storage.getSettings();
      const minDepositUsdt = Number(settings.minDepositUsdt ?? DEFAULT_MIN_DEPOSIT_USDT);
      if (!Number.isFinite(minDepositUsdt) || minDepositUsdt <= 0) {
        return res.status(500).json({ message: "Le minimum de dépôt USDT est mal configuré." });
      }
      if (data.amount < minDepositUsdt) {
        return res.status(400).json({
          message: `Montant minimum : ${minDepositUsdt.toLocaleString("fr-FR")} USDT`,
        });
      }

      const existingReference = await storage.getDepositByReference(data.transactionId);
      if (existingReference) {
        return res.status(409).json({ message: "Cet identifiant de transaction a déjà été déclaré ou traité." });
      }

      const deposit = await storage.createDeposit({
        userId: user.id,
        amount: 0,
        amountUsdt: data.amount.toFixed(8),
        currency: "USDT",
        accountName: user.fullName || user.phone,
        accountNumber: user.phone,
        country: user.country,
        paymentMethod: "USDT BEP20 · Signalement",
        channelName: data.depositNumber,
        screenshot: data.screenshot,
        reference: data.transactionId,
        status: "pending",
      });
      notifyAdminTelegram({
        kind: "deposit_created",
        id: deposit.id,
        userId: deposit.userId,
        amount: data.amount,
        amountUsdt: data.amount.toFixed(8),
        currency: "USDT",
        country: deposit.country,
        paymentMethod: "Signalement de dépôt",
        reference: deposit.reference,
        status: deposit.status,
      });

      return res.status(201).json({ deposit });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0]?.message || "Informations de dépôt invalides" });
      }
      if (error?.code === "23505" && error?.constraint === "deposits_issue_reference_unique") {
        return res.status(409).json({ message: "Cet identifiant de transaction a déjà été déclaré." });
      }
      console.error("Deposit issue submission error:", error);
      return res.status(500).json({ message: "Impossible d’envoyer le signalement pour le moment." });
    }
  });

  app.post("/api/deposits", requireAuth, requireSameOrigin, async (req, res) => {
    return res.status(410).json({
      message: "Les dépôts Mobile Money ont été supprimés. Utilisez le dépôt crypto en USDT.",
    });
    try {
      const { amount, accountName, accountNumber, paymentMethod, country, paymentChannelId,
        depositChannelId, paymentNumberId, channelName, screenshot, paymentMessage, reference } = req.body;
      const user = (await storage.getUser(req.session.userId!))!;
      
      if (!user) {
        return res.status(401).json({ message: "Non authentifie" });
      }
      if (getCustomerMarket(user.country) !== "legacy") {
        return res.status(403).json({ message: "Les comptes internationaux utilisent les dépôts crypto en USDT." });
      }

      const settings = await storage.getSettings();
      const minDeposit = parseInt(settings.minDeposit || String(DEFAULT_MIN_DEPOSIT_XOF));
      const amountValue = Number(amount);
      if (!Number.isSafeInteger(amountValue) || amountValue < minDeposit) {
        return res.status(400).json({ message: `Montant minimum: ${minDeposit.toLocaleString()} XOF` });
      }

      const cleanAccountName = typeof accountName === "string" ? accountName.trim() : "";
      const cleanAccountNumber = typeof accountNumber === "string" ? accountNumber.trim() : "";
      const requestedPaymentMethod = typeof paymentMethod === "string" ? paymentMethod.trim() : "";
      const depositReference = typeof reference === "string" ? reference.trim() : "";
      const requestedDepositCountry = typeof country === "string" ? country.trim().toUpperCase() : "";
      const isTogoRequest = requestedDepositCountry === "TG";
      if (isTogoRequest) {
        const transactionIdValidation = validateTogoTransactionId(reference);
        if (!transactionIdValidation.ok) {
        const validationReason = (transactionIdValidation as { reason?: string }).reason;
          return res.status(400).json({
            message: validationReason === "too_long"
              ? "L’identifiant de transaction ne peut pas dépasser 180 caractères."
              : "L’ID de transaction est obligatoire pour un dépôt au Togo.",
          });
        }
      }
      if (!cleanAccountName || !cleanAccountNumber || !requestedPaymentMethod || !country || (!depositReference && !isTogoRequest)) {
        return res.status(400).json({ message: "Tous les champs sont requis" });
      }
      const depositCountry = (await storage.getActiveCountries()).find(
        (availableCountry) => availableCountry.code.trim().toUpperCase() === requestedDepositCountry,
      )!;
      if (!depositCountry || depositCountry.autoPaymentEnabled) {
        return res.status(400).json({ message: "Ce canal Mobile Money n’est plus disponible." });
      }
      if (
        depositCountry.code.trim().toUpperCase() === "CI" &&
        !/^\+225\d{10}$/.test(cleanAccountNumber.replace(/[\s()-]/g, ""))
      ) {
        return res.status(400).json({ message: "Saisissez un numéro ivoirien valide de 10 chiffres après +225." });
      }
      if (
        depositCountry.code.trim().toUpperCase() === "TG" &&
        !/^\+228\d{8}$/.test(cleanAccountNumber.replace(/[\s()-]/g, ""))
      ) {
        return res.status(400).json({ message: "Saisissez un numéro togolais valide de 8 chiffres après +228." });
      }
      if (depositCountry.code.trim().toUpperCase() === "CI") {
        if (depositReference.length > 180) {
          return res.status(400).json({ message: "L’identifiant de transaction ne peut pas dépasser 180 caractères." });
        }
        const existingReference = await storage.getDepositByReference(depositReference);
        if (existingReference) {
          return res.status(409).json({ message: "Cet identifiant de transaction a déjà été déclaré ou traité." });
        }
      }

      let resolvedChannelName: string | null = null;
      let resolvedPaymentMethod = requestedPaymentMethod;
      const parsedPaymentNumberId = paymentNumberId === undefined || paymentNumberId === null
        ? null
        : Number(paymentNumberId);
      const parsedDepositChannelId = depositChannelId === undefined || depositChannelId === null
        ? null
        : Number(depositChannelId);
      const paymentNumberIdValue = parsedPaymentNumberId ?? 0;

      if (!Number.isSafeInteger(paymentNumberIdValue) || paymentNumberIdValue <= 0) {
        return res.status(400).json({ message: "Choisissez un opérateur Mobile Money actif." });
      }
      const operators = await storage.getPaymentNumbersByCountry(depositCountry.code);
      const selectedOperator = operators.find((operator) => operator.id === paymentNumberIdValue)!;
      if (!selectedOperator) {
        return res.status(400).json({ message: "Cet opérateur n’est plus disponible." });
      }
      if (
        depositCountry.code.trim().toUpperCase() === "TG" &&
        !selectedOperator.isActive
      ) {
        return res.status(400).json({ message: "Cet opérateur n’est plus disponible." });
      }
      if (
        depositCountry.code.trim().toUpperCase() === "TG" &&
        !isValidTogoUssdTemplate(selectedOperator.ussdTemplate)
      ) {
        return res.status(400).json({ message: "Les instructions de paiement de cet opérateur ne sont pas configurées." });
      }
      if (
        depositCountry.code.trim().toUpperCase() === "CI" &&
        selectedOperator.operatorName.trim().toLowerCase() !== "wave"
      ) {
        return res.status(400).json({ message: "En Côte d’Ivoire, seul Wave est autorisé pour les dépôts." });
      }
      if (selectedOperator.operatorName.trim().toLowerCase() !== resolvedPaymentMethod.toLowerCase()) {
        return res.status(400).json({ message: "Le moyen de paiement ne correspond pas à l’opérateur choisi." });
      }
      const operatorChannelId = selectedOperator.channelId;
      if (typeof operatorChannelId === "number") {
        const selectedChannel = (await storage.getDepositChannel(Number(operatorChannelId)))!;
        if (
          !selectedChannel ||
          !selectedChannel.isActive ||
          selectedChannel.country.toUpperCase() !== depositCountry.code.toUpperCase() ||
          (parsedDepositChannelId !== null && parsedDepositChannelId !== operatorChannelId)
        ) {
          return res.status(400).json({ message: "Le canal Mobile Money n’est plus disponible." });
        }
        resolvedChannelName = selectedChannel.name;
      } else {
        if (parsedDepositChannelId !== null) {
          return res.status(400).json({ message: "Canal Mobile Money invalide." });
        }
        resolvedChannelName = selectedOperator.operatorName;
      }

      const deposit = await storage.createDeposit({
        userId: req.session.userId!,
        amount: amountValue,
        accountName: cleanAccountName,
        accountNumber: cleanAccountNumber,
        country: depositCountry.code,
        paymentMethod: resolvedPaymentMethod,
        paymentChannelId: depositCountry.code.trim().toUpperCase() === "CI"
          ? selectedOperator.channelId || null
          : paymentChannelId && Number(paymentChannelId) > 0 ? Number(paymentChannelId) : null,
        paymentNumberId: paymentNumberIdValue,
        channelName: resolvedChannelName,
        screenshot: screenshot || null,
        paymentMessage: paymentMessage || null,
        reference: depositReference,
        status: "pending",
      });
      notifyAdminTelegram({
        kind: "deposit_created",
        id: deposit.id,
        userId: deposit.userId,
        amount: deposit.amount,
        country: deposit.country,
        paymentMethod: deposit.paymentMethod,
        reference: deposit.reference,
        status: deposit.status,
      });

      res.json({ deposit });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ── WestPay : initiate hosted payment ──────────────────────────────────
  app.post("/api/deposits/westpay/initiate", requireAuth, (_req, res) => {
    return res.status(410).json({
      message: "Les dépôts Mobile Money ont été supprimés. Utilisez le dépôt crypto en USDT.",
    });
  });

  // Verify deposit status
  app.get("/api/deposits/:id/verify", requireAuth, async (req, res) => {
    try {
      const depositId = parseInt(req.params.id as string);
      const deposit = await storage.getDeposit(depositId);
      if (!deposit) return res.status(404).json({ message: "Depot non trouve" });
      if (deposit.userId !== req.session.userId) return res.status(403).json({ message: "Acces refuse" });
      if (deposit.currency?.toUpperCase() !== "USDT") return res.status(404).json({ message: "Dépôt introuvable." });
      return res.json({ status: deposit.status });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/deposits/history", requireAuth, async (req, res) => {
    try {
      const deposits = (await storage.getUserDeposits(req.session.userId!))
        .filter((deposit) => deposit.currency?.toUpperCase() === "USDT");
      const publicDeposits = deposits.map((deposit) => {
        const {
          nowPaymentsStatus,
          nowPaymentsExpectedAmount,
          nowPaymentsExpectedCurrency,
          nowPaymentsActuallyPaid,
          nowPaymentsOutcomeAmount,
          nowPaymentsOutcomeCurrency,
          nowPaymentsError,
          ...publicDeposit
        } = deposit;
        return {
          ...publicDeposit,
          paymentMethod: getDepositHistoryPaymentMethod(deposit),
        };
      });
      res.json(publicDeposits);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Unified history: deposits + withdrawals + all transactions merged & sorted
  app.get("/api/history/all", requireAuth, async (req, res) => {
    try {
      const uid = req.session.userId!;
      const [allDeposits, allWithdrawals, allTransactions] = await Promise.all([
        storage.getUserDeposits(uid),
        storage.getUserWithdrawals(uid),
        storage.getUserTransactions(uid),
      ]);
      const deposits = allDeposits.filter((deposit) => deposit.currency?.toUpperCase() === "USDT");
      const withdrawals = allWithdrawals.filter((withdrawal) => withdrawal.currency?.toUpperCase() === "USDT");
      const txs = allTransactions.filter((transaction) => transaction.currency?.toUpperCase() === "USDT");

      const items: any[] = [
        ...deposits.map((d: any) => ({
          id: `dep-${d.id}`,
          category: "deposit",
          amount: d.currency?.toUpperCase() === "USDT" ? d.amountUsdt ?? d.amount : d.amount,
          amountUsdt: d.amountUsdt,
          currency: "USDT",
          status: d.status,
          description: getDepositHistoryPaymentMethod(d),
          createdAt: d.createdAt,
          extra: {
            fees: null,
            netAmount: null,
            paymentMethod: getDepositHistoryPaymentMethod(d),
            reference: d.reference,
          },
        })),
        ...withdrawals.map((w: any) => ({
          id: `wd-${w.id}`,
          category: "withdrawal",
          amount: w.currency?.toUpperCase() === "USDT" ? w.amountUsdt ?? "0" : w.amount,
          amountUsdt: w.amountUsdt,
          currency: "USDT",
          status: w.status,
          description: w.paymentMethod || "Retrait",
          createdAt: w.createdAt,
          extra: {
            fees: w.currency?.toUpperCase() === "USDT" ? w.feesUsdt : w.fees,
            netAmount: w.currency?.toUpperCase() === "USDT" ? w.netAmountUsdt : w.netAmount,
            paymentMethod: w.paymentMethod,
          },
        })),
        ...txs.map((t: any) => ({
          id: `tx-${t.id}`,
          category: t.type,
          amount: t.currency?.toUpperCase() === "USDT" ? t.amountUsdt ?? t.amount : t.amount,
          amountUsdt: t.amountUsdt,
          currency: "USDT",
          status: "completed",
          description: t.description,
          createdAt: t.createdAt,
          extra: {},
        })),
      ];

      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json(items);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });


  // Withdrawals
  app.post("/api/withdrawals", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const requestBody = req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body as Record<string, unknown>
        : {};
      const rawAmount = requestBody.amount;
      const amountUsdtMicros = parseUsdtWithdrawalAmount(rawAmount);
      const amountUsdt = amountUsdtMicros === null
        ? null
        : formatUsdtWithdrawalAmount(amountUsdtMicros);
      const user = await storage.getUser(req.session.userId!);
      
      if (!user) {
        return res.status(401).json({ message: "Non authentifié" });
      }
      if (!user.transactionPassword || user.mustResetTransactionPassword) {
        return res.status(403).json({
          code: "TRANSACTION_PIN_RESET_REQUIRED",
          message: "Réinitialisez votre code PIN avant d'effectuer un retrait.",
        });
      }

      const transactionPassword = typeof requestBody.transactionPassword === "string"
        ? requestBody.transactionPassword
        : "";
      if (!transactionPassword) {
        return res.status(400).json({ message: "Saisissez votre code PIN de sécurité" });
      }
      if (checkTransactionPinAttempts(req, res, user.id)) return;
      const validTransactionPassword = await bcrypt.compare(transactionPassword, user.transactionPassword);
      if (!validTransactionPassword) {
        recordFailedTransactionPinAttempt(req, user.id);
        return res.status(401).json({
          code: "INVALID_TRANSACTION_PIN",
          message: "Code PIN incorrect",
        });
      }
      clearTransactionPinAttempts(req, user.id);

      // Vérifier que l'utilisateur possède au moins un produit actif
      const activeProducts = await storage.getUserProducts(req.session.userId!);
      if (activeProducts.length === 0) {
        return res.status(400).json({ message: "Vous devez posséder un produit actif pour effectuer un retrait." });
      }

      if (amountUsdt === null) {
        return res.status(400).json({ message: "Montant de retrait invalide" });
      }

      const settingsForWithdrawal = await storage.getSettings();
      if (settingsForWithdrawal.withdrawalEnabled === "false") {
        return res.status(400).json({ message: "Les retraits sont temporairement désactivés par l'administration" });
      }
      if (!isWithdrawalProcessingAvailable(
        settingsForWithdrawal.withdrawalMode,
        isNowPaymentsPayoutConfigured(),
      )) {
        return res.status(503).json({
          code: "NOWPAYMENTS_PAYOUT_NOT_CONFIGURED",
          message: "Le service de retrait NOWPayments n'est pas configuré. Contactez l'administration.",
        });
      }

      const schedule = parseWithdrawalSchedule(settingsForWithdrawal);
      if (!schedule) {
        console.error("Invalid withdrawal schedule in platform settings");
        return res.status(500).json({ message: "Les horaires de retrait sont mal configurés. Contactez l'administration." });
      }

      // ── Vérification jour + heure (fuseau Côte d'Ivoire = UTC+0) ──
      {
        const nowCI = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Abidjan" }));
        const currentDay = nowCI.getDay();   // 0=Dim, 1=Lun … 6=Sam
        const currentHour = nowCI.getHours();
        const { days: allowedDays, startHour, endHour } = schedule;

        const DAY_NAMES: Record<number, string> = {
          0: "Dimanche", 1: "Lundi", 2: "Mardi", 3: "Mercredi",
          4: "Jeudi", 5: "Vendredi", 6: "Samedi",
        };
        if (!allowedDays.includes(currentDay)) {
          const dayLabels = allowedDays.map((d: number) => DAY_NAMES[d] || d).join(", ");
          return res.status(400).json({ message: `Les retraits sont disponibles uniquement : ${dayLabels}` });
        }
        if (currentHour < startHour || currentHour >= endHour) {
          return res.status(400).json({ message: `Les retraits sont disponibles de ${startHour}h à ${endHour}h` });
        }
      }
      const minWithdrawalUsdtMicros = parseUsdtWithdrawalAmount(
        settingsForWithdrawal.minWithdrawalUsdt ?? DEFAULT_MIN_WITHDRAWAL_USDT,
      );
      const maxWithdrawalUsdtMicros = parseUsdtWithdrawalAmount(
        settingsForWithdrawal.maxWithdrawalUsdt ?? DEFAULT_MAX_WITHDRAWAL_USDT,
      );
      if (minWithdrawalUsdtMicros === null
        || maxWithdrawalUsdtMicros === null
        || maxWithdrawalUsdtMicros < minWithdrawalUsdtMicros) {
        console.error("Invalid withdrawal amount limits in platform settings");
        return res.status(500).json({ message: "Les limites de retrait sont mal configurées. Contactez l'administration." });
      }
      const minWithdrawal = minWithdrawalUsdtMicros / 1_000_000;
      const maxWithdrawal = maxWithdrawalUsdtMicros / 1_000_000;
      if (
        amountUsdtMicros === null
        || minWithdrawalUsdtMicros === null
        || maxWithdrawalUsdtMicros === null
      ) {
        return res.status(400).json({ message: "Montant USDT invalide — utilisez au maximum 6 décimales." });
      }
      if (amountUsdtMicros < minWithdrawalUsdtMicros) {
        return res.status(400).json({
          message: `Montant minimum : ${minWithdrawal} USDT`,
        });
      }
      if (amountUsdtMicros > maxWithdrawalUsdtMicros) {
        return res.status(400).json({
          message: `Montant maximum : ${maxWithdrawal} USDT`,
        });
      }

      if (user.isWithdrawalBlocked) {
        return res.status(400).json({ message: "Retraits bloqués sur ce compte" });
      }

      if (user.mustInviteToWithdraw) {
        const stats = await storage.getTeamStats(user.id);
        if (stats.level1Invested < 1) {
          return res.status(400).json({ message: "Invitez quelqu'un qui investit" });
        }
      }

      const withdrawalFeePercent = parseWithdrawalFeePercent(
        settingsForWithdrawal.withdrawalFees ?? String(DEFAULT_WITHDRAWAL_FEE_PERCENT),
      );
      if (withdrawalFeePercent === null) {
        console.error("Invalid withdrawal fee percentage in platform settings");
        return res.status(500).json({ message: "Les frais de retrait sont mal configurés. Contactez l'administration." });
      }
      let payoutAmountsUsdt: ReturnType<typeof calculateUsdtWithdrawalPayoutAmounts> = { fees: "0", netAmount: "0" };
      try {
        payoutAmountsUsdt = calculateUsdtWithdrawalPayoutAmounts(amountUsdt, withdrawalFeePercent);
      } catch (error) {
        console.error("Could not calculate withdrawal fee:", error);
        return res.status(500).json({ message: "Impossible de calculer les frais de retrait." });
      }

      // The destination address is supplied for this request only. It is
      // stored on the withdrawal record so admins can process the payout;
      // it is never read from or written to the reusable-wallet table.
      const withdrawalAddress = typeof requestBody.address === "string"
        ? requestBody.address.trim()
        : "";
      if (!isValidUsdtBep20Address(withdrawalAddress)) {
        return res.status(400).json({
          message: "Adresse USDT BEP20 invalide. Saisissez une adresse BSC valide commençant par 0x.",
        });
      }

      const maxPerDay = schedule.maxPerDay;

      // Withdrawals can only use the earnings balance, never the deposit balance.
      // Debit and pending request creation are one transaction so a failed
      // insert cannot leave the user's earnings deducted without a request.
      const reservation = await storage.createWithdrawalRequest({
        userId: user.id,
        amount: 0,
        netAmount: 0,
        fees: 0,
        currency: "USDT",
        amountUsdt,
        netAmountUsdt: payoutAmountsUsdt.netAmount,
        feesUsdt: payoutAmountsUsdt.fees,
        accountName: String(user.fullName || user.phone || user.email || "Utilisateur"),
        accountNumber: withdrawalAddress,
        country: user.country,
        paymentMethod: "USDT BEP20",
        status: "pending",
      }, maxPerDay);

      if (reservation.status === "user_missing") {
        return res.status(401).json({ message: "La session a expiré. Reconnectez-vous." });
      }
      if (reservation.status === "withdrawal_blocked") {
        return res.status(400).json({ message: "Retraits bloqués sur ce compte" });
      }
      if (reservation.status === "insufficient_balance") {
        return res.status(400).json({ message: "Solde insuffisant" });
      }
      if (reservation.status === "daily_limit") {
        return res.status(400).json({
          message: `Maximum ${reservation.limit} retrait${reservation.limit > 1 ? "s" : ""} par jour`,
        });
      }

      if ("withdrawal" in reservation && reservation.withdrawal) {
        const withdrawal = reservation.withdrawal;
        notifyAdminTelegram({
          kind: "withdrawal_created",
          id: withdrawal.id,
          amount: withdrawal.amount,
          netAmount: withdrawal.netAmount,
          fees: withdrawal.fees,
          amountUsdt: withdrawal.amountUsdt,
          netAmountUsdt: withdrawal.netAmountUsdt,
          feesUsdt: withdrawal.feesUsdt,
          currency: withdrawal.currency,
          country: withdrawal.country,
          paymentMethod: withdrawal.paymentMethod,
          status: withdrawal.status,
        });
      }

      return res.json({
        ...reservation.withdrawal,
        withdrawalMode: normalizeWithdrawalMode(settingsForWithdrawal.withdrawalMode),
      });
    } catch (error: unknown) {
      console.error("[withdrawals] Failed to create a withdrawal request:", error);
      return res.status(500).json({ message: "Impossible de créer le retrait pour le moment. Réessayez plus tard." });
    }
  });

  app.get("/api/withdrawals/history", requireAuth, async (req, res) => {
    try {
      const withdrawals = (await storage.getUserWithdrawals(req.session.userId!))
        .filter((withdrawal) => withdrawal.currency?.toUpperCase() === "USDT");
      const publicWithdrawals = withdrawals.map((withdrawal) => {
        const {
          nowPaymentsPayoutId,
          nowPaymentsBatchId,
          nowPaymentsExternalId,
          nowPaymentsStatus,
          nowPaymentsHash,
          nowPaymentsError,
          ...publicWithdrawal
        } = withdrawal;
        return {
          ...publicWithdrawal,
          paymentMethod: getWithdrawalHistoryPaymentMethod(publicWithdrawal.paymentMethod),
        };
      });
      res.json(publicWithdrawals);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/withdrawals/:id/verify-nowpayments", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const withdrawalId = parseInt(req.params.id as string, 10);
      const verificationCode = String(req.body.verificationCode || "").trim();
      if (!isNowPaymentsVerificationCode(verificationCode)) {
        return res.status(400).json({ message: "Le code 2FA NOWPayments doit contenir 6 chiffres" });
      }

      const withdrawals = await storage.getWithdrawals();
      const withdrawal = withdrawals.find((item) => item.id === withdrawalId);
      if (!withdrawal) return res.status(404).json({ message: "Retrait non trouvé" });
      if (!withdrawal.nowPaymentsBatchId) {
        return res.status(400).json({ message: "Ce retrait n'a pas de payout NOWPayments à vérifier" });
      }
      if (withdrawal.status !== "pending_2fa") {
        return res.status(400).json({ message: "Ce retrait n'est plus en attente de validation 2FA" });
      }

      await verifyPayout(withdrawal.nowPaymentsBatchId, verificationCode);
      const updated = await storage.verifyNowPaymentsWithdrawal(
        withdrawal.id,
        req.session.userId!,
      );
      if (!updated) {
        return res.status(409).json({
          message: "Le statut du payout a changé pendant la validation; consultez son état actuel avant toute nouvelle action",
        });
      }
      await storage.logAdminAction(
        req.session.userId!,
        "verify_nowpayments_withdrawal",
        withdrawal.userId,
        `Payout NOWPayments vérifié pour le retrait ${withdrawal.id}`,
      );
      notifyAdminTelegram({
        kind: "withdrawal_status",
        id: updated.id,
        amount: updated.amount,
        netAmount: updated.netAmount,
        fees: updated.fees,
        ...withdrawalTelegramFields(updated),
        country: updated.country,
        paymentMethod: updated.paymentMethod,
        status: updated.status,
        providerStatus: updated.nowPaymentsStatus,
      });
      return res.json(updated);
    } catch (error: any) {
      if (shouldReconcileNowPaymentsPayoutError(error)) {
        const withdrawalId = parseInt(req.params.id as string, 10);
        const reconciled = await storage.markNowPaymentsVerificationForReconciliation(
          withdrawalId,
          `Validation 2FA NOWPayments possiblement acceptée : ${error.message || "réponse ambiguë"}`,
        );
        if (reconciled) {
          notifyAdminTelegram({
            kind: "withdrawal_status",
            id: reconciled.id,
            amount: reconciled.amount,
            netAmount: reconciled.netAmount,
            fees: reconciled.fees,
            ...withdrawalTelegramFields(reconciled),
            country: reconciled.country,
            paymentMethod: reconciled.paymentMethod,
            status: reconciled.status,
            providerStatus: reconciled.nowPaymentsStatus,
          });
          notifyAdminTelegram({
            kind: "payment_error",
            provider: "NOWPayments",
            stage: "reconciliation",
            code: "verification_response_ambiguous",
            recordId: reconciled.id,
          });
        }
        return res.status(502).json({
          message: reconciled
            ? "La réponse à la validation 2FA est ambiguë. Le retrait est conservé pour rapprochement et ne doit pas être relancé."
            : "La réponse à la validation 2FA est ambiguë. Consultez l'état actuel du retrait avant toute nouvelle action.",
        });
      }
      notifyAdminTelegram({
        kind: "payment_error",
        provider: "NOWPayments",
        stage: "withdrawal",
        code: "payout_verification_failed",
        recordId: Number.isSafeInteger(Number(req.params.id)) ? Number(req.params.id) : undefined,
      });
      return res.status(400).json({
        message: error?.message || "La validation du payout NOWPayments a échoué",
      });
    }
  });

  // Team
  app.get("/api/team/stats", requireAuth, async (req, res) => {
    try {
      const rawDate = req.query.date;
      let date: string | undefined;
      if (rawDate !== undefined) {
        if (typeof rawDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
          return res.status(400).json({ message: "Date invalide" });
        }
        const parsedDate = new Date(`${rawDate}T00:00:00.000Z`);
        if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== rawDate) {
          return res.status(400).json({ message: "Date invalide" });
        }
        date = rawDate;
      }
      const stats = await storage.getTeamStats(req.session.userId!, date);
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/team/details", requireAuth, async (req, res) => {
    try {
      const team = await storage.getDetailedTeam(req.session.userId!);
      res.json(team);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Tasks
  app.get("/api/tasks", requireAuth, async (req, res) => {
    try {
      const tasks = await storage.getTasksWithStatus(req.session.userId!);
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/tasks/:id/claim", requireAuth, async (req, res) => {
    try {
      const parsedId = taskIdSchema.safeParse(req.params.id);
      if (!parsedId.success) return res.status(400).json({ message: "Identifiant de récompense invalide" });
      const taskId = parsedId.data;
      const userId = req.session.userId!;

      const reward = await storage.claimTask(userId, taskId);
      const claimant = await storage.getUser(userId);
      const currency = claimant
        ? getMarketCurrency(getCustomerMarket(claimant.country))
        : "USDT";

      res.json({
        success: true,
        amount: reward,
        currency,
        message: `Félicitations ! Vous avez reçu ${reward.toLocaleString()} ${currency}`,
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Team leader salary
  app.get("/api/leader-salary", requireAuth, async (req, res) => {
    try {
      const overview = await storage.getLeaderSalaryOverview(req.session.userId!);
      res.json(overview);
    } catch (error: any) {
      console.error("[leader salary] Failed to load member overview:", error);
      res.status(500).json({ message: "Impossible de charger les paliers de salaire pour le moment." });
    }
  });

  app.post("/api/leader-salary/tiers/:id/claim", requireAuth, async (req, res) => {
    try {
      const parsedId = leaderSalaryTierIdSchema.safeParse(req.params.id);
      if (!parsedId.success) return res.status(400).json({ message: "Identifiant de palier invalide." });
      const amount = await storage.claimLeaderSalaryTier(req.session.userId!, parsedId.data);
      res.json({
        success: true,
        amount,
        currency: "USDT",
        message: `Salaire de chef crédité : ${amount} USDT`,
      });
    } catch (error: any) {
      if (error instanceof LeaderSalaryClaimError) {
        return res.status(400).json({ message: error.message });
      }
      console.error("[leader salary] Failed to collect tier:", error);
      res.status(500).json({ message: "Impossible de collecter ce salaire pour le moment." });
    }
  });

  // Transactions
  app.get("/api/transactions", requireAuth, async (req, res) => {
    try {
      const transactions = (await storage.getUserTransactions(req.session.userId!))
        .filter((transaction) => transaction.currency?.toUpperCase() === "USDT");
      res.json(transactions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Settings
  app.get("/api/settings", async (req, res) => {
    try {
      const settings = await storage.getSettings();
      // Never expose secret keys via this public (unauthenticated) endpoint
      const {
        omnipayCallbackKey, soleaspayEnabled, soleaspayChannelName, soleaspayCountries,
        westpayWebhookSecret, westpayMerchantSlug,
        westpayApiKey_CI, westpayApiKey_BF, westpayApiKey_BJ,
        westpayApiKey_TG, westpayApiKey_CM, westpayApiKey_ML,
        xofPerUsdt,
        minDeposit,
        depositPresetAmounts,
        minWithdrawal,
        maxWithdrawal,
        __migration_referral_commission_defaults_v1,
        __migration_product_catalog_initialized_v1,
        __migration_staking_catalog_initialized_v1,
        ...publicSettings
      } = settings;
       res.json(normalizePublicSettings(publicSettings));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/axiom-presentation", async (_req, res) => {
    try {
      const savedContent = await storage.getSetting("axiomPresentationContent");
      res.json(parseAxiomPresentationContent(savedContent ?? DEFAULT_AXIOM_PRESENTATION_CONTENT));
    } catch (error: any) {
      res.status(500).json({ message: "Impossible de charger la présentation." });
    }
  });

  app.post("/api/admin/axiom-presentation", requireAdmin, requireSameOrigin, async (req, res) => {
    const parsed = axiomPresentationContentSchema.safeParse(req.body?.content);
    if (!parsed.success) {
      return res.status(400).json({
        message: "La présentation contient un bloc invalide. Vérifiez les textes et les images.",
      });
    }

    try {
      await storage.setSetting(
        "axiomPresentationContent",
        JSON.stringify(parsed.data),
        req.session.userId,
      );
      await storage.logAdminAction(
        req.session.userId!,
        "update_axiom_presentation",
        null,
        "Présentation Axiom mise à jour",
      );
      res.json(parsed.data);
    } catch (error: any) {
      res.status(500).json({ message: "Impossible d’enregistrer la présentation." });
    }
  });

  let publicHomeStatsCache: {
    expiresAt: number;
    value: { totalUsers: number; totalProduction: number };
  } | undefined;
  app.get("/api/home/stats", requireAuth, async (_req, res) => {
    const now = Date.now();
    if (publicHomeStatsCache && publicHomeStatsCache.expiresAt > now) {
      return res.json(publicHomeStatsCache.value);
    }
    try {
      const stats = await storage.getStats();
      const value = {
        totalUsers: Number(stats.totalUsers) || 0,
        totalProduction: Number(stats.totalEarnings) || 0,
      };
      publicHomeStatsCache = { expiresAt: now + 60_000, value };
      res.json(value);
    } catch (error: any) {
      console.error("Home stats error:", error);
      res.status(500).json({ message: "Statistiques temporairement indisponibles" });
    }
  });

  app.get("/api/settings/links", async (req, res) => {
    try {
      const settings = await storage.getSettings();
      const normalizedSettings = normalizePublicSettings(settings);
      res.json({
        supportLink: normalizedSettings.supportLink || "",
        support2Link: normalizedSettings.support2Link || "",
        channelLink: normalizedSettings.channelLink || "",
        groupLink: normalizedSettings.groupLink || "",
        supportType: normalizedSettings.supportType || "telegram",
        support2Type: normalizedSettings.support2Type || "telegram",
        channelType: normalizedSettings.channelType || "telegram",
        groupType: normalizedSettings.groupType || "telegram",
        supportLabel: normalizedSettings.supportLabel || "Support client",
        support2Label: normalizedSettings.support2Label || "Support client 2",
        channelLabel: normalizedSettings.channelLabel || "Chaîne officielle",
        groupLabel: normalizedSettings.groupLabel || "Groupe officiel",
        supportEnabled: normalizedSettings.supportEnabled ?? "true",
        support2Enabled: normalizedSettings.support2Enabled ?? "true",
        channelEnabled: normalizedSettings.channelEnabled ?? "true",
        groupEnabled: normalizedSettings.groupEnabled ?? "true",
        withdrawalStartHour: normalizedSettings.withdrawalStartHour || DEFAULT_WITHDRAWAL_START_HOUR,
        withdrawalEndHour: normalizedSettings.withdrawalEndHour || DEFAULT_WITHDRAWAL_END_HOUR,
        floatingSupportTarget: normalizedSettings.floatingSupportTarget || "support1",
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/settings/withdrawal", requireAuth, async (req, res) => {
    try {
      const settings = await storage.getSettings();
      const user = await storage.getUser(req.session.userId!);
      if (!user) return res.status(401).json({ message: "Non authentifié" });
      const withdrawalFees = parseWithdrawalFeePercent(
        settings.withdrawalFees ?? String(DEFAULT_WITHDRAWAL_FEE_PERCENT),
      );
      if (withdrawalFees === null) {
        return res.status(500).json({ message: "Les frais de retrait sont mal configurés." });
      }
      const minWithdrawalUsdtMicros = parseUsdtWithdrawalAmount(
        settings.minWithdrawalUsdt ?? DEFAULT_MIN_WITHDRAWAL_USDT,
      );
      const maxWithdrawalUsdtMicros = parseUsdtWithdrawalAmount(
        settings.maxWithdrawalUsdt ?? DEFAULT_MAX_WITHDRAWAL_USDT,
      );
      const schedule = parseWithdrawalSchedule(settings);
      if (
        minWithdrawalUsdtMicros === null
        || maxWithdrawalUsdtMicros === null
        || maxWithdrawalUsdtMicros < minWithdrawalUsdtMicros
        || !schedule
      ) {
        return res.status(500).json({ message: "Les limites de retrait sont mal configurées." });
      }
      const minWithdrawal = minWithdrawalUsdtMicros / 1_000_000;
      const maxWithdrawal = maxWithdrawalUsdtMicros / 1_000_000;
      res.json({
        withdrawalEnabled: settings.withdrawalEnabled !== "false",
        currency: "USDT",
        payoutConfigured: isWithdrawalProcessingAvailable(
          settings.withdrawalMode,
          isNowPaymentsPayoutConfigured(),
        ),
        withdrawalStartHour: schedule.startHour,
        withdrawalEndHour: schedule.endHour,
        withdrawalDays: schedule.days.join(","),
        maxWithdrawalsPerDay: schedule.maxPerDay,
        minWithdrawal,
        maxWithdrawal,
        withdrawalFees,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Admin routes
  app.get("/api/admin/stats", requireAdmin, async (req, res) => {
    try {
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
      const stats = await storage.getStats(startDate, endDate);
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/deposits", requireAdmin, async (req, res) => {
    try {
      const status = req.query.status as string || "pending";
      const deposits = (await storage.getDeposits(status === "pending" ? "pending" : undefined))
        .filter((deposit) => deposit.currency?.toUpperCase() === "USDT");
      const filtered = status === "all" ? deposits : deposits.filter(d => d.status === status);
      res.json(filtered);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/share-reports", requireAdmin, async (req, res) => {
    try {
      const status = String(req.query.status || "pending");
      const shareReports = await storage.getShareReports(status === "all" ? undefined : status);
      return res.json(shareReports);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/withdrawal-proofs", requireAdmin, async (req, res) => {
    try {
      const status = String(req.query.status || "pending");
      if (!["pending", "approved", "rejected", "all"].includes(status)) {
        return res.status(400).json({ message: "Filtre de preuve invalide" });
      }

      const proofs = await storage.getWithdrawalProofs(
        status as "pending" | "approved" | "rejected" | "all",
        250,
      );
      return res.json(proofs.map(({ proofImage: _proofImage, proofImage2, ...proof }) => ({
        ...proof,
        imageCount: proofImage2 ? 2 : 1,
      })));
    } catch (error) {
      console.error("Admin withdrawal proofs list error:", error);
      return res.status(500).json({ message: "Impossible de charger les preuves de retrait" });
    }
  });

  app.get("/api/admin/withdrawal-proofs/:id/image", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ message: "Identifiant de preuve invalide" });
    }
    const requestedImage = req.query.image;
    if (requestedImage !== undefined && requestedImage !== "1" && requestedImage !== "2") {
      return res.status(400).json({ message: "Numéro de capture invalide" });
    }
    const requestedDownload = req.query.download;
    if (requestedDownload !== undefined && requestedDownload !== "1") {
      return res.status(400).json({ message: "Paramètre de téléchargement invalide" });
    }

    try {
      const proof = await storage.getWithdrawalProof(id);
      if (!proof) return res.status(404).json({ message: "Image introuvable" });
      const image = requestedImage === "2" ? proof.proofImage2 : proof.proofImage;
      if (!image) return res.status(404).json({ message: "Image introuvable" });
      const fileStem = requestedDownload === "1"
        ? `withdrawal-proof-${id}-${requestedImage === "2" ? 2 : 1}`
        : undefined;
      return sendWithdrawalProofImage(res, image, fileStem);
    } catch (error) {
      console.error("Admin withdrawal proof image error:", error);
      return res.status(500).json({ message: "Impossible de charger cette image" });
    }
  });

  app.delete("/api/admin/withdrawal-proofs/:id", requireAdmin, requireSameOrigin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ message: "Identifiant de preuve invalide" });
    }

    try {
      const deleted = await storage.deleteWithdrawalProof(id, req.session.userId!);
      if (!deleted) return res.status(404).json({ message: "Preuve introuvable" });
      return res.status(204).end();
    } catch (error) {
      console.error("Admin withdrawal proof deletion error:", error);
      return res.status(500).json({ message: "Impossible de supprimer cette preuve pour le moment" });
    }
  });

  app.post("/api/admin/withdrawal-proofs/:id/review", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: "Identifiant de preuve invalide" });
      }

      const payload = withdrawalProofReviewSchema.parse(req.body);
      const current = await storage.getWithdrawalProof(id);
      if (!current) return res.status(404).json({ message: "Preuve introuvable" });
      if (current.status !== "pending") {
        return res.status(409).json({ message: "Cette preuve a déjà été traitée" });
      }

      const action = payload.action;
      const processedAt = new Date();
      const processedBy = req.session.userId!;
      if (action === "approve") {
        const updated = await storage.approvePendingWithdrawalProof(id, {
          shareBonusUsdt: payload.shareBonusUsdt.toFixed(8),
          displayAmountUsdt: payload.displayAmountUsdt.toFixed(8),
          processedAt,
          processedBy,
        });
        if (!updated) return res.status(409).json({ message: "Cette preuve a déjà été traitée" });
        return res.json(updated);
      }

      const updated = await storage.reviewPendingWithdrawalProof(id, {
        status: "rejected",
        shareBonusUsdt: "0",
        displayAmountUsdt: "0",
        processedAt,
        processedBy,
      });
      if (!updated) return res.status(409).json({ message: "Cette preuve a déjà été traitée" });
      await storage.logAdminAction(
        processedBy,
        "reject_withdrawal_proof",
        current.userId,
        `Preuve de retrait ${id} rejetée`,
      );
      return res.json(updated);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0]?.message || "Décision invalide" });
      }
      console.error("Admin withdrawal proof review error:", error);
      return res.status(500).json({ message: "Impossible de traiter cette preuve pour le moment" });
    }
  });

  app.get("/api/admin/support-chat/conversations", requireSupportStaff, async (_req, res) => {
    try {
      return res.json(await storage.getSupportChatConversations());
    } catch (error) {
      console.error("Admin support chat list error:", error);
      return res.status(500).json({ message: "Impossible de charger les conversations" });
    }
  });

  app.get("/api/admin/support-chat/conversations/:userId/messages", requireSupportStaff, async (req, res) => {
    try {
      const userId = Number.parseInt(String(req.params.userId), 10);
      if (!Number.isInteger(userId) || userId < 1) {
        return res.status(400).json({ message: "Identifiant de membre invalide" });
      }

      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "Membre introuvable" });

      return res.json(await storage.getSupportChatMessages(userId));
    } catch (error) {
      console.error("Admin support chat history error:", error);
      return res.status(500).json({ message: "Impossible de charger cette conversation" });
    }
  });

  app.post("/api/admin/support-chat/conversations/:userId/messages", (_req, res) => {
    return res.status(410).json({ message: "Les réponses du chat interne sont désactivées." });
  });

  app.patch("/api/admin/support-chat/conversations/:userId/messages/:messageId", (_req, res) => {
    return res.status(410).json({ message: "La modification des messages du chat interne est désactivée." });
  });

  app.post("/api/admin/share-reports/:id/:action", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const reportId = Number.parseInt(req.params.id as string, 10);
      const action = String(req.params.action);
      if (!Number.isInteger(reportId) || !["approve", "reject"].includes(action)) {
        return res.status(400).json({ message: "Action de rapport invalide" });
      }

      const reports = await storage.getShareReports();
      const report = reports.find((item) => item.id === reportId);
      if (!report) return res.status(404).json({ message: "Rapport introuvable" });
      if (report.status !== "pending") {
        return res.status(400).json({ message: "Ce rapport a déjà été traité" });
      }

      const updatedReport = await storage.updateShareReport(reportId, {
        status: action === "approve" ? "approved" : "rejected",
        processedAt: new Date(),
        processedBy: req.session.userId,
      });
      await storage.logAdminAction(
        req.session.userId!,
        `${action}_share_report`,
        report.userId,
        `Rapport de partage ${report.id} ${action === "approve" ? "approuvé" : "rejeté"}`,
      );
      return res.json(updatedReport);
    } catch (error: any) {
      return res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/admin/deposits/:id/approve-crypto-manual", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const parsed = z.object({
        transactionReference: z.string().trim().min(8).max(200).regex(/^\S+$/),
        verified: z.literal(true),
      }).safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Saisissez le hash de transaction et confirmez sa vérification avant de valider.",
        });
      }

      const depositId = Number.parseInt(String(req.params.id), 10);
      if (!Number.isSafeInteger(depositId) || depositId <= 0) {
        return res.status(400).json({ message: "Dépôt invalide." });
      }
      const existing = await storage.getDeposit(depositId);
      if (!existing) return res.status(404).json({ message: "Dépôt introuvable." });

      const normalizedMethod = existing.paymentMethod.trim().toLowerCase();
      const isCryptoProviderDeposit =
        normalizedMethod.startsWith("nowpayments")
        || normalizedMethod.startsWith("usdt bep20 · signalement");
      const amountUsdt = String(existing.amountUsdt ?? "").trim();
      if (
        !isCryptoProviderDeposit ||
        existing.currency.toUpperCase() !== "USDT" ||
        !/^\d+(?:\.\d{1,8})?$/.test(amountUsdt) ||
        Number(amountUsdt) <= 0
      ) {
        return res.status(400).json({ message: "Ce dossier n’est pas un dépôt crypto USDT admissible." });
      }
      if (!["pending", "processing", "review"].includes(existing.status)) {
        return res.status(409).json({ message: "Ce dépôt a déjà été traité." });
      }

      let manuallyVerifiedCreditAmountUsdt: string | undefined;
      if (normalizedMethod.startsWith("nowpayments")) {
        if (!existing.reference || !process.env.NOWPAYMENTS_API_KEY) {
          return res.status(503).json({ message: "Le paiement ne peut pas être vérifié auprès du prestataire." });
        }
        const providerPayment = await getSDK().getPaymentStatus(existing.reference) as any;
        const providerCurrency = String(providerPayment.pay_currency || "").trim().toLowerCase();
        if (
          String(providerPayment.payment_id || "") !== existing.reference ||
          providerCurrency !== String(existing.nowPaymentsExpectedCurrency || "").trim().toLowerCase()
        ) {
          return res.status(409).json({ message: "La devise ou la référence du paiement ne correspond pas au dossier." });
        }
        manuallyVerifiedCreditAmountUsdt = getNowPaymentsUsdtCreditAmount({
          payCurrency: providerCurrency,
          actuallyPaid: providerPayment.actually_paid,
          actuallyPaidAtFiat: providerPayment.actually_paid_at_fiat,
        });
        if (
          !manuallyVerifiedCreditAmountUsdt ||
          Number(manuallyVerifiedCreditAmountUsdt) < Number(amountUsdt)
        ) {
          return res.status(409).json({
            message: "Le montant réellement reçu est indisponible ou inférieur au minimum du dépôt.",
          });
        }
      }

      const submittedReference = parsed.data.transactionReference;
      const transactionReference = /^0x[0-9a-f]+$/i.test(submittedReference)
        ? submittedReference.toLowerCase()
        : submittedReference;
      const approval = await storage.approveCryptoDepositManuallyExactlyOnce(
        depositId,
        req.session.userId!,
        transactionReference,
        manuallyVerifiedCreditAmountUsdt,
      );
      if (!approval.deposit) return res.status(404).json({ message: "Dépôt introuvable." });
      if (!approval.credited) return res.status(409).json({ message: "Ce dépôt a déjà été traité." });

      await storage.logAdminAction(
        req.session.userId!,
        "approve_crypto_deposit_manually",
        approval.deposit.userId,
        `Dépôt crypto ${approval.deposit.amountUsdt} USDT validé manuellement; transaction ${transactionReference}`,
      );
      notifyAdminTelegram({
        kind: "deposit_status",
        id: approval.deposit.id,
        amount: Number(approval.deposit.amountUsdt),
        amountUsdt: approval.deposit.amountUsdt,
        currency: "USDT",
        country: approval.deposit.country,
        paymentMethod: "Dépôt crypto USDT",
        status: approval.deposit.status,
      });
      return res.json(approval.deposit);
    } catch (error: any) {
      if (
        error?.code === "23505" &&
        error?.constraint === "deposits_manual_approval_reference_unique"
      ) {
        return res.status(409).json({ message: "Ce hash de transaction est déjà associé à un autre dépôt." });
      }
      return res.status(400).json({ message: error?.message || "Impossible de valider ce dépôt crypto." });
    }
  });

  app.post("/api/admin/deposits/:id/approve", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const depositId = parseInt(req.params.id as string, 10);
      const existing = await storage.getDeposit(depositId);
      if (!existing) return res.status(404).json({ message: "Dépôt introuvable" });
      if (existing.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé et ne peut pas être validé ici." });
      }
      return res.status(400).json({ message: "Utilisez l’action de validation crypto USDT avec vérification du hash." });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/admin/deposits/:id/reject", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const { ban } = req.body;
      const depositId = parseInt(req.params.id as string, 10);
      const existing = await storage.getDeposit(depositId);
      if (!existing) return res.status(404).json({ message: "Dépôt introuvable" });
      if (existing.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé." });
      }
      if (existing.paymentMethod.trim().toLowerCase().startsWith("nowpayments")) {
        return res.status(400).json({
          message: "Les dépôts crypto sont traités dans leur parcours dédié.",
        });
      }
      if (!["pending", "processing", "review"].includes(existing.status)) {
        return res.status(409).json({ message: "Ce dépôt a déjà été traité" });
      }
      const deposit = await storage.updateDeposit(depositId, {
        status: "rejected",
        processedAt: new Date(),
        processedBy: req.session.userId,
        screenshot: null,
      });

      if (ban) {
        await storage.updateUser(deposit.userId, { isBanned: true });
        await storage.logAdminAction(req.session.userId!, "ban_user", deposit.userId, `Utilisateur banni pour fraude`);
      }

      await storage.logAdminAction(req.session.userId!, "reject_deposit", deposit.userId, `Dépôt ${deposit.id} rejeté`);
      notifyAdminTelegram({
        kind: "deposit_status",
        id: deposit.id,
        amount: deposit.amount,
        country: deposit.country,
        paymentMethod: deposit.paymentMethod,
        status: deposit.status,
      });
      res.json(deposit);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/admin/verify-pin", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const pin = typeof req.body?.pin === "string" ? req.body.pin : "";
      const user = await storage.getUser(req.session.userId!);
      
      if (!user?.isAdmin) {
        return res.status(403).json({ message: "Acces refuse" });
      }
      
      // If password is not required for this admin, auto-verify
      if (user.isAdminPasswordRequired === false) {
        return res.json({ success: true });
      }

      if (!user.adminPin) {
        return res.status(400).json({ message: "Code PIN non configure" });
      }

      if (checkAdminAccessPinAttempts(req, res, user.id)) return;
      const verification = await verifyAdminAccessPin(pin, user.adminPin);
      if (!verification.valid) {
        recordFailedAdminAccessPinAttempt(req, user.id);
        return res.status(401).json({ code: "INVALID_ADMIN_PIN", message: "Code PIN incorrect" });
      }

      clearAdminAccessPinAttempts(req, user.id);
      if (verification.upgradedHash) {
        await storage.updateUser(user.id, { adminPin: verification.upgradedHash });
      }
      res.json({ success: true });
    } catch (error: any) {
      console.error("Admin PIN verification error:", error);
      res.status(500).json({ message: "Impossible de vérifier le code administrateur" });
    }
  });

  app.post("/api/admin/change-pin", requireAuth, requireSameOrigin, async (req, res) => {
    try {
      const accountPassword =
        typeof req.body?.accountPassword === "string" ? req.body.accountPassword : "";
      const newPin = typeof req.body?.newPin === "string" ? req.body.newPin : "";
      const confirmPin = typeof req.body?.confirmPin === "string" ? req.body.confirmPin : "";

      if (!accountPassword) {
        return res.status(400).json({ code: "ACCOUNT_PASSWORD_REQUIRED" });
      }
      if (!isValidAdminAccessPin(newPin)) {
        return res.status(400).json({ code: "INVALID_ADMIN_PIN_FORMAT" });
      }
      if (newPin !== confirmPin) {
        return res.status(400).json({ code: "ADMIN_PIN_MISMATCH" });
      }

      const user = await storage.getUser(req.session.userId!);
      if (!user?.isAdmin) {
        return res.status(403).json({ code: "ADMIN_REQUIRED" });
      }
      if (checkAdminAccessPinAttempts(req, res, user.id)) return;

      const validPassword = await bcrypt.compare(accountPassword, user.password);
      if (!validPassword) {
        recordFailedAdminAccessPinAttempt(req, user.id);
        return res.status(401).json({ code: "INVALID_ACCOUNT_PASSWORD" });
      }

      if (newPin === accountPassword) {
        return res.status(400).json({ code: "ADMIN_PIN_SAME_AS_PASSWORD" });
      }
      if (user.adminPin && (await verifyAdminAccessPin(newPin, user.adminPin)).valid) {
        return res.status(400).json({ code: "ADMIN_PIN_UNCHANGED" });
      }

      const adminPin = await hashAdminAccessPin(newPin);
      await storage.updateUser(user.id, { adminPin });
      clearAdminAccessPinAttempts(req, user.id);
      try {
        await storage.logAdminAction(user.id, "change_admin_pin", user.id, "PIN d’accès administrateur modifié");
      } catch (auditError) {
        console.error("Admin PIN audit logging error:", auditError);
      }
      res.json({ success: true });
    } catch (error: any) {
      console.error("Admin PIN change error:", error);
      res.status(500).json({ message: "Impossible de modifier le code administrateur" });
    }
  });

  app.get("/api/admin/withdrawals", requireAdmin, async (req, res) => {
    try {
      const status = req.query.status as string || "pending";
      const withdrawals = (await storage.getWithdrawals(status === "pending" ? "pending" : undefined))
        .filter((withdrawal) => withdrawal.currency?.toUpperCase() === "USDT");
      const filtered = status === "all" ? withdrawals : withdrawals.filter(w => w.status === status);
      res.json(filtered);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/withdrawals/:id/start-nowpayments", requireAdmin, requireSameOrigin, async (req, res) => {
    let claimedWithdrawalId: number | undefined;
    let payoutMayExist = false;
    try {
      const settings = await storage.getSettings();
      if (!isNowPaymentsPayoutConfigured()) {
        return res.status(503).json({
          message: "NOWPayments payout n'est pas entièrement configuré (API, IPN HTTPS et identifiants de compte requis)",
        });
      }

      const withdrawalId = parseInt(req.params.id as string, 10);
      if (!Number.isInteger(withdrawalId)) {
        return res.status(400).json({ message: "Identifiant de retrait invalide" });
      }
      const existingWithdrawal = (await storage.getWithdrawals()).find((item) => item.id === withdrawalId);
      if (!existingWithdrawal) {
        return res.status(404).json({ message: "Retrait introuvable" });
      }
      const isUsdtAccountWithdrawal = existingWithdrawal.currency?.toUpperCase() === "USDT";
      if (
        !isUsdtAccountWithdrawal
        && normalizeWithdrawalMode(settings.withdrawalMode) !== "semi_auto"
      ) {
        return res.status(400).json({ message: "Le mode semi-automatique NOWPayments est désactivé" });
      }
      if (existingWithdrawal.paymentMethod !== "USDT BEP20") {
        return res.status(400).json({ message: "NOWPayments prend uniquement en charge les retraits USDT BEP20." });
      }
      const payoutAmount = Number(
        isUsdtAccountWithdrawal ? existingWithdrawal.netAmountUsdt : existingWithdrawal.netAmount,
      );
      if (!Number.isFinite(payoutAmount) || payoutAmount <= 0) {
        return res.status(400).json({ message: "Le montant net du payout est invalide." });
      }
      // NOWPayments uses this durable reference for reconciliation; do not rename it.
      const externalId = `tgood-withdrawal-${withdrawalId}`;
      const withdrawal = await storage.claimWithdrawalForNowPayments(
        withdrawalId,
        req.session.userId!,
        externalId,
      );
      if (!withdrawal) {
        return res.status(409).json({
          message: "Ce retrait est déjà en cours de traitement ou a déjà été envoyé",
        });
      }
      claimedWithdrawalId = withdrawal.id;

      const payout = await createPayout({
        address: withdrawal.accountNumber,
        currency: "usdtbsc",
        amount: Number(
          withdrawal.currency?.toUpperCase() === "USDT"
            ? withdrawal.netAmountUsdt
            : withdrawal.netAmount,
        ),
        uniqueExternalId: withdrawal.nowPaymentsExternalId || externalId,
        description: `Retrait #${withdrawal.id}`,
      });
      payoutMayExist = true;
      const payoutItem = payout.withdrawals?.[0];
      const payoutId = payoutItem?.id;
      const batchId = payoutItem?.batchWithdrawalId || payoutItem?.batch_withdrawal_id || payout.id;
      if (!payoutId || !batchId) {
        throw new Error("NOWPayments n'a pas retourné les identifiants de payout attendus");
      }

      const updated = await storage.updateWithdrawal(withdrawal.id, {
        status: "pending_2fa",
        nowPaymentsPayoutId: payoutId,
        nowPaymentsBatchId: batchId,
        nowPaymentsStatus: (payoutItem.status || "PENDING_2FA").toUpperCase(),
        nowPaymentsError: null,
      });
      notifyAdminTelegram({
        kind: "withdrawal_status",
        id: updated.id,
        amount: updated.amount,
        netAmount: updated.netAmount,
        fees: updated.fees,
        ...withdrawalTelegramFields(updated),
        country: updated.country,
        paymentMethod: updated.paymentMethod,
        status: updated.status,
        providerStatus: updated.nowPaymentsStatus,
      });
      await storage.logAdminAction(
        req.session.userId!,
        "start_nowpayments_withdrawal",
        withdrawal.userId,
        `Retrait ${withdrawal.id} envoyé à NOWPayments; validation 2FA requise`,
      );
      return res.json(updated);
    } catch (error: any) {
      const requestMayHaveReachedProvider =
        payoutMayExist ||
        (error instanceof NowPaymentsPayoutError && error.requestMayHaveReachedProvider);
      if (claimedWithdrawalId && !requestMayHaveReachedProvider) {
        const refunded = await storage.refundWithdrawal(
          claimedWithdrawalId,
          "failed",
          `Échec de création du payout NOWPayments: ${error.message || "erreur inconnue"}`,
        );
        if (refunded) {
          notifyAdminTelegram({
            kind: "withdrawal_status",
            id: refunded.id,
            amount: refunded.amount,
            netAmount: refunded.netAmount,
            fees: refunded.fees,
            ...withdrawalTelegramFields(refunded),
            country: refunded.country,
            paymentMethod: refunded.paymentMethod,
            status: refunded.status,
          });
        }
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "NOWPayments",
          stage: "withdrawal",
          code: "payout_creation_failed",
          recordId: claimedWithdrawalId,
        });
      }
      if (claimedWithdrawalId && requestMayHaveReachedProvider) {
        try {
          const reconciling = await storage.updateWithdrawal(claimedWithdrawalId, {
            status: "reconciling",
            nowPaymentsStatus: "RECONCILIATION_REQUIRED",
            nowPaymentsError: `Payout NOWPayments possiblement créé : ${error.message || "réponse ambiguë"}`,
          });
          notifyAdminTelegram({
            kind: "withdrawal_status",
            id: reconciling.id,
            amount: reconciling.amount,
            netAmount: reconciling.netAmount,
            fees: reconciling.fees,
            ...withdrawalTelegramFields(reconciling),
            country: reconciling.country,
            paymentMethod: reconciling.paymentMethod,
            status: reconciling.status,
            providerStatus: reconciling.nowPaymentsStatus,
          });
        } catch (reconciliationError) {
          console.error(
            `NOWPayments reconciliation state could not be saved for withdrawal ${claimedWithdrawalId}:`,
            reconciliationError,
          );
        }
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "NOWPayments",
          stage: "reconciliation",
          code: "provider_response_ambiguous",
          recordId: claimedWithdrawalId,
        });
        return res.status(502).json({
          message: "La réponse NOWPayments est ambiguë. Le retrait est conservé pour rapprochement et n'a pas été remboursé automatiquement.",
        });
      }
      return res.status(502).json({ message: error.message || "Impossible de créer le payout NOWPayments" });
    }
  });

  app.post("/api/admin/withdrawals/:id/approve", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const settings = await storage.getSettings();
      const withdrawalId = parseInt(req.params.id as string);
      const existingWithdrawal = await storage.getWithdrawals();
      const withdrawalData = existingWithdrawal.find(w => w.id === withdrawalId);
      
      if (!withdrawalData) {
        return res.status(404).json({ message: "Retrait non trouve" });
      }
      if (withdrawalData.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé." });
      }
      if (withdrawalData.status !== "pending") {
        return res.status(409).json({ message: "Ce retrait a déjà été traité" });
      }
      const isUsdtBep20 = withdrawalData.paymentMethod === "USDT BEP20";
      const isMobileMoney = typeof withdrawalData.paymentMethod === "string"
        && withdrawalData.paymentMethod.startsWith("Mobile Money - ");
      if (!isUsdtBep20 && !isMobileMoney) {
        return res.status(400).json({ message: "Ce moyen de retrait n'est pas pris en charge." });
      }
      if (isUsdtBep20 && normalizeWithdrawalMode(settings.withdrawalMode) !== "manual") {
        return res.status(400).json({ message: "Utilisez l'action NOWPayments en mode semi-automatique" });
      }

      const withdrawal = await storage.updateWithdrawal(withdrawalId, {
        status: "approved",
        processedAt: new Date(),
        processedBy: req.session.userId,
      });

      await storage.logAdminAction(
        req.session.userId!,
        "approve_withdrawal",
        withdrawalData.userId,
        `Retrait ${withdrawal.id} approuvé: ${withdrawalData.netAmountUsdt ?? withdrawalData.netAmount} USDT`,
      );
      notifyAdminTelegram({
        kind: "withdrawal_status",
        id: withdrawal.id,
        amount: withdrawal.amount,
        netAmount: withdrawal.netAmount,
        fees: withdrawal.fees,
        currency: withdrawal.currency,
        amountUsdt: withdrawal.amountUsdt,
        netAmountUsdt: withdrawal.netAmountUsdt,
        feesUsdt: withdrawal.feesUsdt,
        country: withdrawal.country,
        paymentMethod: withdrawal.paymentMethod,
        status: withdrawal.status,
      });
      res.json(withdrawal);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/admin/withdrawals/:id/reject", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const withdrawalId = parseInt(req.params.id as string, 10);
      const withdrawals = await storage.getWithdrawals();
      const existing = withdrawals.find((item) => item.id === withdrawalId);
      if (!existing) return res.status(404).json({ message: "Retrait non trouvé" });
      if (existing.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé." });
      }
      if (existing.status !== "pending") {
        return res.status(409).json({ message: "Seul un retrait en attente peut être rejeté" });
      }
      const withdrawal = await storage.refundWithdrawal(
        withdrawalId,
        "rejected",
        "Retrait rejeté par l'administration",
      );
      if (!withdrawal) {
        return res.status(409).json({ message: "Ce retrait a déjà été traité" });
      }

      await storage.logAdminAction(req.session.userId!, "reject_withdrawal", withdrawal.userId, `Retrait ${withdrawal.id} rejeté et remboursé`);
      notifyAdminTelegram({
        kind: "withdrawal_status",
        id: withdrawal.id,
        amount: withdrawal.amount,
        netAmount: withdrawal.netAmount,
        fees: withdrawal.fees,
        currency: withdrawal.currency,
        amountUsdt: withdrawal.amountUsdt,
        netAmountUsdt: withdrawal.netAmountUsdt,
        feesUsdt: withdrawal.feesUsdt,
        country: withdrawal.country,
        paymentMethod: withdrawal.paymentMethod,
        status: withdrawal.status,
      });
      res.json(withdrawal);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const search = (req.query.search as string) || "";
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;
      
      const { users: allUsers, total } = await storage.getAllUsers(search, limit, offset);
      const usersWithTeam = await Promise.all(allUsers.map(async (user) => {
        const teamStats = await storage.getTeamStatsSimple(user.id);
        return {
          ...user,
          balance: undefined,
          totalEarnings: undefined,
          todayEarnings: undefined,
          password: undefined,
          transactionPassword: undefined,
          adminPin: undefined,
          hasTransactionPassword: Boolean(user.transactionPassword),
          ...teamStats,
          referrerName: null,
        };
      }));
      res.json({ users: usersWithTeam, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/users/:id/transaction-pin/reset", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const userId = Number(req.params.id);
      if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ message: "Identifiant utilisateur invalide" });
      }
      const targetUser = await storage.getUser(userId);
      if (!targetUser) {
        return res.status(404).json({ message: "Utilisateur introuvable" });
      }

      if (!targetUser.mustResetTransactionPassword) {
        await storage.updateUser(userId, { mustResetTransactionPassword: true });
        await storage.logAdminAction(
          req.session.userId!,
          "request_transaction_pin_reset",
          userId,
          "Réinitialisation du PIN de retrait demandée",
        );
      }

      res.json({ success: true, resetRequired: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      const adminUser = await storage.getUser(req.session.userId!);
      const targetUser = await storage.getUser(userId);

      if (!targetUser) {
        return res.status(404).json({ message: "Utilisateur introuvable" });
      }
      if (userId === req.session.userId) {
        return res.status(400).json({ message: "Vous ne pouvez pas supprimer votre propre compte" });
      }
      if ((targetUser.isAdmin || targetUser.isSuperAdmin) && !adminUser?.isSuperAdmin) {
        return res.status(403).json({ message: "Seul un super admin peut supprimer un administrateur" });
      }
      if (targetUser.isSuperAdmin) {
        return res.status(403).json({ message: "Impossible de supprimer un super administrateur" });
      }

      await storage.deleteUser(userId);
      await storage.logAdminAction(req.session.userId!, "delete_user", userId, `Utilisateur ${targetUser.phone} supprimé définitivement`);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/admin/users/:id/team", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      const team = await storage.getDetailedTeam(userId);
      res.json(team);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/users/:id/:action", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      const action = req.params.action;
      const { value } = req.body;
      const adminUser = await storage.getUser(req.session.userId!);

      switch (action) {
        case "balance":
        case "total-earnings":
          return res.status(410).json({ message: "Les anciens soldes sont archivés. Utilisez uniquement les champs USDT." });
        case "balance-usdt": {
          const amount = String(value ?? "").trim();
          if (!/^\d+(?:\.\d{1,8})?$/.test(amount) || !Number.isFinite(Number(amount)) || Number(amount) > 1_000_000_000) {
            return res.status(400).json({ message: "Montant USDT invalide." });
          }
          await storage.updateUser(userId, { balanceUsdt: amount });
          await storage.logAdminAction(req.session.userId!, "update_balance_usdt", userId, `Solde dépôt modifié: ${amount} USDT`);
          break;
        }
        case "password":
          if (typeof value !== "string" || !hasMinimumPasswordLength(value)) {
            return res.status(400).json({ message: "Le mot de passe doit contenir au moins 8 caractères" });
          }
          await storage.updateUser(userId, { password: value });
          await storage.logAdminAction(req.session.userId!, "reset_password", userId, `Mot de passe réinitialisé`);
          break;
        case "toggle-ban":
          const user1 = await storage.getUser(userId);
          await storage.updateUser(userId, { isBanned: !user1?.isBanned });
          await storage.logAdminAction(req.session.userId!, "toggle_ban", userId, `Statut banni: ${!user1?.isBanned}`);
          break;
        case "toggle-withdrawal":
          const user2 = await storage.getUser(userId);
          await storage.updateUser(userId, { isWithdrawalBlocked: !user2?.isWithdrawalBlocked });
          await storage.logAdminAction(req.session.userId!, "toggle_withdrawal", userId, `Retrait bloqué: ${!user2?.isWithdrawalBlocked}`);
          break;
        case "toggle-promoter":
          const user3 = await storage.getUser(userId);
          await storage.updateUser(userId, { isPromoter: !user3?.isPromoter, promoterSetBy: req.session.userId });
          await storage.logAdminAction(req.session.userId!, "toggle_promoter", userId, `Promoteur: ${!user3?.isPromoter}`);
          break;
        case "toggle-must-invite":
          const user4 = await storage.getUser(userId);
          await storage.updateUser(userId, { mustInviteToWithdraw: !user4?.mustInviteToWithdraw });
          await storage.logAdminAction(req.session.userId!, "toggle_must_invite", userId, `Doit inviter: ${!user4?.mustInviteToWithdraw}`);
          break;
        case "toggle-admin":
          if (!adminUser?.isSuperAdmin) {
            return res.status(403).json({ message: "Action réservée au super admin" });
          }
          const user5 = await storage.getUser(userId);
          const newAdminStatus = !user5?.isAdmin;
          if (newAdminStatus && !isValidAdminAccessPin(value)) {
            return res.status(400).json({
              message: "Le code administrateur doit contenir exactement 4 chiffres.",
            });
          }
          await storage.updateUser(userId, { 
            isAdmin: newAdminStatus,
            ...(newAdminStatus ? { isSupportAgent: false } : {}),
            adminSetBy: req.session.userId,
            adminSetAt: new Date(),
            adminPin: newAdminStatus ? await hashAdminAccessPin(value as string) : null,
          });
          await storage.logAdminAction(req.session.userId!, "toggle_admin", userId, `Admin: ${newAdminStatus}`);
          break;
        case "update-admin-pin":
          if (!adminUser?.isSuperAdmin) {
            return res.status(403).json({ message: "Action réservée au super admin" });
          }
          if (!isValidAdminAccessPin(value)) {
            return res.status(400).json({
              message: "Le code administrateur doit contenir exactement 4 chiffres.",
            });
          }
          await storage.updateUser(userId, { adminPin: await hashAdminAccessPin(value) });
          await storage.logAdminAction(req.session.userId!, "update_admin_pin", userId, `PIN admin mis à jour`);
          break;
        case "toggle-password-required":
          if (!adminUser?.isSuperAdmin) {
            return res.status(403).json({ message: "Action réservée au super admin" });
          }
          await storage.updateUser(userId, { isAdminPasswordRequired: value });
          await storage.logAdminAction(req.session.userId!, "toggle_password_required", userId, `Mot de passe admin requis: ${value}`);
          break;
        case "assign-product":
          await storage.purchaseProduct(userId, value, true);
          await storage.logAdminAction(req.session.userId!, "assign_product", userId, `Produit ${value} attribué`);
          break;
        case "revoke-product":
          if (!Number.isSafeInteger(value) || value <= 0) {
            return res.status(400).json({ message: "Identifiant d'achat invalide" });
          }
          if (await storage.revokeUserProduct(userId, value)) {
            await storage.logAdminAction(
              req.session.userId!,
              "revoke_product",
              userId,
              `Achat ${value} révoqué par l'administration`,
            );
          }
          break;
        case "toggle-super-admin":
          if (!adminUser?.isSuperAdmin) {
            return res.status(403).json({ message: "Action réservée au super admin" });
          }
          const userSA = await storage.getUser(userId);
          const newSuperAdminStatus = !userSA?.isSuperAdmin;
          await storage.updateUser(userId, {
            isSuperAdmin: newSuperAdminStatus,
            isAdmin: newSuperAdminStatus ? true : userSA?.isAdmin,
            ...(newSuperAdminStatus ? { isSupportAgent: false } : {}),
          });
          await storage.logAdminAction(req.session.userId!, "toggle_super_admin", userId, `Super Admin: ${newSuperAdminStatus}`);
          break;
        case "toggle-banker":
          if (!adminUser?.isSuperAdmin && !adminUser?.isAdmin) {
            return res.status(403).json({ message: "Action réservée aux admins" });
          }
          const userBanker = await storage.getUser(userId);
          const newBankerStatus = !userBanker?.isBanker;
          await storage.updateUser(userId, { 
            isBanker: newBankerStatus,
            ...(newBankerStatus ? { isSupportAgent: false } : {}),
            bankerSetBy: newBankerStatus ? req.session.userId : null,
          });
          await storage.logAdminAction(req.session.userId!, "toggle_banker", userId, `Bankier: ${newBankerStatus}`);
          break;
        case "total-earnings-usdt": {
          const amount = String(value ?? "").trim();
          if (!/^\d+(?:\.\d{1,8})?$/.test(amount) || !Number.isFinite(Number(amount)) || Number(amount) > 1_000_000_000) {
            return res.status(400).json({ message: "Montant USDT invalide." });
          }
          await storage.updateUser(userId, { totalEarningsUsdt: amount });
          await storage.logAdminAction(req.session.userId!, "update_total_earnings_usdt", userId, `Solde des gains modifié: ${amount} USDT`);
          break;
        }
        default:
          return res.status(400).json({ message: "Action invalide" });
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/admin/products/all", requireAdmin, async (req, res) => {
    try {
      const allProducts = (await storage.getAllProductsAdmin()).filter(
        (product) =>
          product.market === "international" &&
          product.currency?.toUpperCase() === "USDT",
      );
      res.json(allProducts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/users/:id/products", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      const userProductsList = (await storage.getAllUserProducts(userId))
        .filter(({ product }) => product.currency?.toUpperCase() === "USDT");
      res.json(userProductsList.map(up => ({
        id: up.userProduct.id,
        productId: up.userProduct.productId,
        productName: up.product.name,
        productPrice: Number(up.product.price),
        currency: up.product.currency,
        dailyEarnings: up.product.dailyEarnings,
        pendingEarnings: up.userProduct.pendingEarnings,
        totalEarned: up.userProduct.totalEarned,
        isActive: up.userProduct.isActive,
        purchaseDate: up.userProduct.purchaseDate,
        daysClaimed: up.product.cycleDays - up.userProduct.daysRemaining,
        totalCycle: up.product.cycleDays,
      })));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/users/:id/legacy-currency", requireAdmin, async (req, res) => {
    try {
      const userId = Number(req.params.id);
      if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(400).json({ message: "Identifiant utilisateur invalide." });
      }
      const summary = await storage.getLegacyCurrencySummary(userId);
      res.json({
        migratedAt: summary.migratedAt,
        depositCreditUsdt: summary.depositCreditUsdt,
        earningsCreditUsdt: summary.earningsCreditUsdt,
      });
    } catch (error: any) {
      res.status(404).json({ message: error.message || "Utilisateur introuvable." });
    }
  });

  app.post(
    "/api/admin/users/:id/legacy-currency-credit",
    requireAdmin,
    requireSameOrigin,
    async (req, res) => {
      try {
        const userId = Number(req.params.id);
        if (!Number.isSafeInteger(userId) || userId <= 0) {
          return res.status(400).json({ message: "Identifiant utilisateur invalide." });
        }
        const depositCreditUsdt = String(req.body?.depositCreditUsdt ?? "").trim();
        const earningsCreditUsdt = String(req.body?.earningsCreditUsdt ?? "").trim();
        const summary = await storage.applyLegacyUsdtCredit(
          userId,
          req.session.userId!,
          depositCreditUsdt,
          earningsCreditUsdt,
        );
        await storage.logAdminAction(
          req.session.userId!,
          "manual_legacy_usdt_credit",
          userId,
          `Crédit manuel USDT appliqué : ${depositCreditUsdt} USDT sur le solde de dépôts et ${earningsCreditUsdt} USDT sur le solde des gains`,
        );
        res.json({ success: true });
      } catch (error: any) {
        res.status(400).json({ message: error.message || "Le crédit manuel n’a pas pu être appliqué." });
      }
    },
  );

  app.get("/api/admin/currency-migration/summary", requireAdmin, async (_req, res) => {
    try {
      const { activeCount } = await storage.getLegacyProductClosureSummary();
      res.json({ activeCount });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post(
    "/api/admin/currency-migration/close-purchased-products",
    requireAdmin,
    requireSameOrigin,
    async (req, res) => {
      if (req.body?.confirmation !== "CLOTURER LES ACHATS ACTIFS") {
        return res.status(400).json({
          message: "Confirmez l’opération en saisissant exactement : CLOTURER LES ACHATS ACTIFS.",
        });
      }
      try {
        const result = await storage.closeLegacyPurchasedProducts();
        await storage.logAdminAction(
          req.session.userId!,
          "close_legacy_purchased_products",
          null,
          `${result.closedCount} ancien(s) achat(s) clôturé(s); historique conservé; aucun ancien gain non confirmé n’a été payé automatiquement`,
        );
        res.json({ success: true, closedCount: result.closedCount });
      } catch (error: any) {
        res.status(400).json({ message: error.message || "La clôture des achats a échoué." });
      }
    },
  );

  app.post("/api/admin/products/:id/duplicate-international", requireAdmin, async (_req, res) => {
    return res.status(410).json({
      message: "Le catalogue des produits est commun à tous les pays; cette duplication n’est plus disponible.",
    });
  });

  app.post("/api/admin/products", requireAdmin, async (req, res) => {
    try {
      const {
        name,
        price,
        dailyEarnings,
        cycleDays,
        imageUrl,
        cardColor,
        maxOwned,
        stockPercentage,
      } = req.body;
      // New catalog entries use one category; existing product categories remain untouched.
      const productType = "stability";
      if (!name || !price || !dailyEarnings || !cycleDays) {
        return res.status(400).json({ message: "Champs requis manquants" });
      }
      const priceNum = parseFloat(price);
      const dailyNum = parseFloat(dailyEarnings);
      const cycleInt = parseInt(cycleDays);
      if (
        !Number.isFinite(priceNum) || priceNum <= 0 ||
        !Number.isFinite(dailyNum) || dailyNum <= 0 ||
        !Number.isInteger(cycleInt) || cycleInt <= 0
      ) {
        return res.status(400).json({ message: "Prix, gains et durée doivent être des valeurs positives valides" });
      }
      const product = await storage.createProduct({
        name,
        productType,
        market: "international",
        currency: "USDT",
        price: String(priceNum),
        dailyEarnings: String(dailyNum),
        cycleDays: cycleInt,
        totalReturn: String((dailyNum * cycleInt).toFixed(2)),
        imageUrl: imageUrl || null,
        cardColor: normalizeProductCardColor(cardColor),
        isFree: false,
        isActive: true,
        seriesId: null,
        minInviteCount: 0,
        requiredVipLevel: 0,
        requiredInvestmentUsdt: "0.00",
        maxOwned: parseInt(maxOwned) || 0,
        collectAtEnd: false,
        stockPercentage: Math.min(100, Math.max(0, parseInt(stockPercentage) || 0)),
      });
      await storage.logAdminAction(req.session.userId!, "create_product", null, `Produit ${product.name} créé`);
      res.json(product);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/admin/products/:id", requireAdmin, async (req, res) => {
    try {
      const body = { ...req.body };
      delete body.sourceProductId;
      // This legacy switch no longer controls payout behavior. Preserve stored
      // values so existing purchases can still be interpreted correctly.
      delete body.collectAtEnd;
      // Product categories and category-specific purchase rules are retired.
      delete body.productType;
      delete body.seriesId;
      delete body.requiredVipLevel;
      delete body.requiredInvestmentUsdt;
      // Product invitation gates are retired; ignore stale clients that still
      // submit the legacy field.
      delete body.minInviteCount;
      if (body.cardColor !== undefined) {
        try {
          body.cardColor = normalizeProductCardColor(body.cardColor);
        } catch (error: any) {
          return res.status(400).json({ message: error.message });
        }
      }
      // Normalize numeric fields when present
      if (body.maxOwned !== undefined) body.maxOwned = parseInt(body.maxOwned) || 0;
      if (body.stockPercentage !== undefined) body.stockPercentage = Math.min(100, Math.max(0, parseInt(body.stockPercentage) || 0));
      const id = parseInt(req.params.id as string);
      const existingProduct = await storage.getProduct(id);
      if (!existingProduct) return res.status(404).json({ message: "Produit introuvable." });
      if (body.price !== undefined || body.dailyEarnings !== undefined || body.totalReturn !== undefined) {
        const price = Number(body.price);
        const dailyEarnings = Number(body.dailyEarnings);
        const cycleDays = Number(body.cycleDays);
        if (
          !Number.isFinite(price) || price <= 0
          || !Number.isFinite(dailyEarnings) || dailyEarnings <= 0
          || !Number.isInteger(cycleDays) || cycleDays <= 0
        ) {
          return res.status(400).json({ message: "Saisissez le nouveau prix et les gains quotidiens en USDT avant d’enregistrer ce plan." });
        }
        body.market = "international";
        body.currency = "USDT";
        body.totalReturn = String(Number((dailyEarnings * cycleDays).toFixed(2)));
      }
      if (body.isActive === true) {
        const price = Number(body.price ?? existingProduct.price);
        const dailyEarnings = Number(body.dailyEarnings ?? existingProduct.dailyEarnings);
        const willBeUsdt = body.currency === "USDT" || existingProduct.currency === "USDT";
        if (!willBeUsdt || price <= 0 || dailyEarnings <= 0 || existingProduct.isUnavailable) {
          return res.status(400).json({ message: "Configurez d’abord le prix et les gains en USDT, puis rendez le plan disponible avant de l’activer." });
        }
      }
      const product = await storage.updateProduct(id, body);
      await storage.logAdminAction(req.session.userId!, "update_product", null, `Produit ${product.id} modifié`);
      res.json(product);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/products/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      const result = await storage.deleteProduct(id);
      const details = result.archived
        ? `Produit ${id} retiré du catalogue; achats conservés`
        : `Produit ${id} supprimé`;
      await storage.logAdminAction(req.session.userId!, "delete_product", null, details);
      res.json({ success: true, archived: result.archived });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ─── Admin Tasks CRUD ───────────────────────────────────────────────────────
  app.get("/api/admin/tasks", requireAdmin, async (req, res) => {
    try {
      const allTasks = await storage.getAllTasksAdmin();
      res.json(allTasks);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/tasks", requireAdmin, async (req, res) => {
    try {
      const parsed = adminTaskCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Les valeurs du palier sont invalides.",
          errors: parsed.error.flatten(),
        });
      }
      const task = await storage.createTask(parsed.data);
      await storage.logAdminAction(req.session.userId!, "create_task", null, `Tâche "${task.name}" créée`);
      res.json(task);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/admin/tasks/:id", requireAdmin, async (req, res) => {
    try {
      const parsedId = taskIdSchema.safeParse(req.params.id);
      if (!parsedId.success) return res.status(400).json({ message: "Identifiant de récompense invalide" });
      const parsed = adminTaskUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Les valeurs du palier sont invalides.",
          errors: parsed.error.flatten(),
        });
      }
      const id = parsedId.data;
      const task = await storage.updateTask(id, parsed.data);
      if (!task) return res.status(404).json({ message: "Récompense introuvable" });
      await storage.logAdminAction(req.session.userId!, "update_task", null, `Tâche ${id} modifiée`);
      res.json(task);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/tasks/:id", requireAdmin, async (req, res) => {
    try {
      const parsedId = taskIdSchema.safeParse(req.params.id);
      if (!parsedId.success) return res.status(400).json({ message: "Identifiant de récompense invalide" });
      const id = parsedId.data;
      const deleted = await storage.deleteTask(id);
      if (!deleted) return res.status(404).json({ message: "Récompense introuvable" });
      await storage.logAdminAction(req.session.userId!, "delete_task", null, `Tâche ${id} supprimée`);
      res.json({ success: true });
    } catch (error: any) {
      if (error instanceof TaskHasClaimsError) {
        return res.status(409).json({
          code: "TASK_HAS_CLAIMS",
          message: error.message,
        });
      }
      res.status(400).json({ message: error.message });
    }
  });

  // ─── Admin Team Leader Salary Tiers CRUD ────────────────────────────────────
  app.get("/api/admin/leader-salary/tiers", requireAdmin, async (_req, res) => {
    try {
      res.json(await storage.getLeaderSalaryTiers());
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/leader-salary/tiers", requireAdmin, async (req, res) => {
    try {
      const parsed = leaderSalaryTierCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Les valeurs du palier de salaire sont invalides.",
          errors: parsed.error.flatten(),
        });
      }
      const tier = await storage.createLeaderSalaryTier(parsed.data);
      await storage.logAdminAction(req.session.userId!, "create_leader_salary_tier", null, `Palier "${tier.name}" créé`);
      res.status(201).json(tier);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/admin/leader-salary/tiers/:id", requireAdmin, async (req, res) => {
    try {
      const parsedId = leaderSalaryTierIdSchema.safeParse(req.params.id);
      if (!parsedId.success) return res.status(400).json({ message: "Identifiant de palier invalide." });
      const parsed = leaderSalaryTierUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Les valeurs du palier de salaire sont invalides.",
          errors: parsed.error.flatten(),
        });
      }
      const id = parsedId.data;
      const tier = await storage.updateLeaderSalaryTier(id, parsed.data);
      if (!tier) return res.status(404).json({ message: "Palier de salaire introuvable." });
      await storage.logAdminAction(req.session.userId!, "update_leader_salary_tier", null, `Palier ${id} modifié`);
      res.json(tier);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/leader-salary/tiers/:id", requireAdmin, async (req, res) => {
    try {
      const parsedId = leaderSalaryTierIdSchema.safeParse(req.params.id);
      if (!parsedId.success) return res.status(400).json({ message: "Identifiant de palier invalide." });
      const id = parsedId.data;
      const deleted = await storage.deleteLeaderSalaryTier(id);
      if (!deleted) return res.status(404).json({ message: "Palier de salaire introuvable." });
      await storage.logAdminAction(req.session.userId!, "delete_leader_salary_tier", null, `Palier ${id} supprimé`);
      res.json({ success: true });
    } catch (error: any) {
      if (error instanceof LeaderSalaryTierHasClaimsError) {
        return res.status(409).json({
          code: "LEADER_SALARY_TIER_HAS_CLAIMS",
          message: error.message,
        });
      }
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/admin/channels", requireAdmin, async (req, res) => {
    try {
      const channels = await storage.getPaymentChannels();
      res.json(channels);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/channels", requireAdmin, async (req, res) => {
    try {
      const channel = await storage.createPaymentChannel({
        ...req.body,
        modifiedBy: req.session.userId,
      });
      await storage.logAdminAction(req.session.userId!, "create_channel", null, `Canal ${channel.name} créé`);
      res.json(channel);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/admin/channels/:id", requireAdmin, async (req, res) => {
    try {
      const channel = await storage.updatePaymentChannel(parseInt(req.params.id as string), {
        ...req.body,
        modifiedBy: req.session.userId,
      });
      await storage.logAdminAction(req.session.userId!, "update_channel", null, `Canal ${channel.name} modifié`);
      res.json(channel);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/channels/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deletePaymentChannel(parseInt(req.params.id as string));
      await storage.logAdminAction(req.session.userId!, "delete_channel", null, `Canal supprimé`);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/admin/settings", requireAdmin, async (req, res) => {
    try {
      const settings = await storage.getSettings();
      const {
        xofPerUsdt,
        minDeposit,
        depositPresetAmounts,
        minWithdrawal,
        maxWithdrawal,
        ...activeSettings
      } = settings;
      res.json(normalizePublicSettings(activeSettings));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/settings", requireAdmin, requireSameOrigin, async (req, res) => {
    try {
      const body = req.body;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return res.status(400).json({ message: "Paramètres invalides" });
      }

      // Existing admin editors submit one setting as { key, value }; newer
      // editors may submit a whole key/value map in one request.
      const isSingleSettingPayload =
        typeof body.key === "string" &&
        Object.prototype.hasOwnProperty.call(body, "value") &&
        Object.keys(body).length === 2;
      const entries: Array<[string, unknown]> = isSingleSettingPayload
        ? [[body.key as string, body.value]]
        : Object.entries(body as Record<string, unknown>);
      const referralCommissionSettingKeys = new Set([
        "level1Commission",
        "level2Commission",
      ]);
      const retiredReferralCommissionSettingKeys = new Set([
        "level3Commission",
        "level4Commission",
      ]);
      const withdrawalFeeSettingKey = "withdrawalFees";
      const retiredVipSettingKeyPattern = /^vip[0-7]/;
      const retiredProductFaqKeyPattern =
        /^content_rulespage_(?:productRange|explore|parcours|offres|productAccess|vipProgress|vipThresholds|parcoursRequirements)/;
      if (entries.some(([key]) =>
        retiredVipSettingKeyPattern.test(key) || retiredProductFaqKeyPattern.test(key),
      )) {
        return res.status(400).json({
          message: "Les anciens réglages VIP et catégories de produits ont été supprimés.",
        });
      }
      if (entries.some(([key]) => retiredReferralCommissionSettingKeys.has(key))) {
        return res.status(400).json({
          message: "Les commissions de parrainage sont limitées aux niveaux 1 et 2.",
        });
      }
      if (entries.some(([key]) => key === "xofPerUsdt")) {
        return res.status(400).json({ message: "Saisissez les montants directement en USDT; cette option n’est pas disponible." });
      }

      for (const [key, value] of entries) {
        if (!referralCommissionSettingKeys.has(key)) continue;
        if (parseReferralCommissionRate(value) === null) {
          return res.status(400).json({
            message: "Chaque taux de commission doit être un nombre entre 0 et 100",
          });
        }
      }

      for (const [key, value] of entries) {
        if (key !== withdrawalFeeSettingKey) continue;
        if (parseWithdrawalFeePercent(value) === null) {
          return res.status(400).json({
            message: "Les frais de retrait doivent être un taux entre 0 et 99 %, avec au plus 2 décimales.",
          });
        }
      }

      const withdrawalScheduleKeys = new Set([
        "withdrawalStartHour",
        "withdrawalEndHour",
        "withdrawalDays",
        "maxWithdrawalsPerDay",
      ]);
      if (entries.some(([key]) => withdrawalScheduleKeys.has(key))) {
        const current = await storage.getSettings();
        const merged = { ...current, ...Object.fromEntries(entries) };
        if (!parseWithdrawalSchedule(merged)) {
          return res.status(400).json({
            message: "Vérifiez les jours, les horaires et la limite quotidienne de retrait.",
          });
        }
      }

      const usdtSettingsKeys = new Set([
        "minDepositUsdt",
        "depositPresetAmountsUsdt",
        "minWithdrawalUsdt",
        "maxWithdrawalUsdt",
      ]);
      if (entries.some(([key]) => usdtSettingsKeys.has(key))) {
        const current = await storage.getSettings();
        const proposed = Object.fromEntries(entries);
        const merged = { ...current, ...proposed };
        const readPositiveAmount = (key: string) => {
          const raw = String(merged[key] ?? "").trim();
          const micros = parseUsdtWithdrawalAmount(raw);
          return /^\d{1,15}(?:\.\d{1,6})?$/.test(raw)
            && micros !== null
            && micros <= 100_000 * 1_000_000
            ? micros
            : null;
        };
        const minDeposit = readPositiveAmount("minDepositUsdt");
        const minWithdrawal = readPositiveAmount("minWithdrawalUsdt");
        const maxWithdrawal = readPositiveAmount("maxWithdrawalUsdt");
        const presets = String(merged.depositPresetAmountsUsdt ?? "")
          .split(",").map((value) => value.trim()).filter(Boolean);
        const validPresets = presets.length >= 1 && presets.length <= 20
          && presets.every((value) =>
            /^\d{1,15}(?:\.\d{1,6})?$/.test(value)
            && parseUsdtWithdrawalAmount(value) !== null
            && parseUsdtWithdrawalAmount(value)! <= 100_000 * 1_000_000);
        if (
          minDeposit === null
          || minWithdrawal === null
          || maxWithdrawal === null
          || minWithdrawal > maxWithdrawal
          || !validPresets
        ) {
          return res.status(400).json({
            message: "Vérifiez les limites, minimums et montants prédéfinis USDT avant d’enregistrer.",
          });
        }
      }

      const valuesToSave: Record<string, string> = {};
      for (const [key, value] of entries) {
        if (key === "withdrawalMode") {
          const mode = normalizeWithdrawalMode(typeof value === "string" ? value : undefined);
          if (
            typeof value !== "string" ||
            !["manual", "semi_auto", "auto"].includes(value)
          ) {
            return res.status(400).json({ message: "Mode de retrait invalide" });
          }
          valuesToSave[key] = mode;
        } else if (referralCommissionSettingKeys.has(key)) {
          const rate = parseReferralCommissionRate(value)!;
          valuesToSave[key] = String(rate);
        } else if (key === withdrawalFeeSettingKey) {
          const rate = parseWithdrawalFeePercent(value)!;
          valuesToSave[key] = String(rate);
        } else {
          const normalizedValue = typeof value === "string" && [
            "supportLink",
            "support2Link",
            "channelLink",
            "groupLink",
          ].includes(key)
            ? normalizeTelegramSupportUrl(value)
            : value;
          if (!["string", "number", "boolean"].includes(typeof normalizedValue)) {
            return res.status(400).json({ message: "Valeur de paramètre invalide." });
          }
          valuesToSave[key] = String(normalizedValue);
        }
      }
      await storage.setSettings(valuesToSave, req.session.userId);
      await storage.logAdminAction(req.session.userId!, "update_settings", null, `Paramètres modifiés`);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Reset stats route (Super Admin only)
  app.post("/api/admin/reset-stats", requireAdmin, async (req, res) => {
    try {
      const adminUser = await storage.getUser(req.session.userId!);
      if (!adminUser?.isSuperAdmin) {
        return res.status(403).json({ message: "Action réservée au super admin" });
      }

      await storage.resetStats();
      await storage.logAdminAction(req.session.userId!, "reset_stats", null, "Réinitialisation des statistiques de la plateforme");
      res.json({ success: true, message: "Statistiques réinitialisées" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Gift Codes Routes
  app.get("/api/admin/gift-codes", requireAdmin, async (req, res) => {
    try {
      const codes = await storage.getAllGiftCodes();
      res.json(codes);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  const createGiftCodeSchema = z.object({
    code: z.string().min(1, "Le code est requis"),
    amount: z.preprocess(
      (value) => value === "" || value === null || value === undefined ? undefined : Number(value),
      z.number().positive("Le montant doit etre positif").optional(),
    ),
    amountMin: z.preprocess(
      (value) => value === "" || value === null || value === undefined ? undefined : Number(value),
      z.number().positive("Le montant minimum doit etre positif").optional(),
    ),
    amountMax: z.preprocess(
      (value) => value === "" || value === null || value === undefined ? undefined : Number(value),
      z.number().positive("Le montant maximum doit etre positif").optional(),
    ),
    randomAmount: z.boolean().optional().default(false),
    maxUses: z.number().int().positive("Le nombre d'utilisations doit etre positif"),
    expiresAt: z.string().refine((val) => !isNaN(Date.parse(val)), "Date d'expiration invalide"),
  }).superRefine((data, ctx) => {
    if (data.randomAmount) {
      if (data.amountMin === undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["amountMin"], message: "Le montant minimum est requis" });
      }
      if (data.amountMax === undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["amountMax"], message: "Le montant maximum est requis" });
      }
      if (data.amountMin !== undefined && data.amountMax !== undefined && data.amountMin > data.amountMax) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["amountMax"], message: "Le maximum doit etre superieur ou egal au minimum" });
      }
    } else if (data.amount === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["amount"], message: "Le montant est requis" });
    }
  });

  app.post("/api/admin/gift-codes", requireAdmin, async (req, res) => {
    try {
      const parseResult = createGiftCodeSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: parseResult.error.errors[0]?.message || "Donnees invalides" });
      }

      const { code, amount, amountMin, amountMax, randomAmount, maxUses, expiresAt } = parseResult.data;

      const existingCode = await storage.getGiftCodeByCode(code);
      if (existingCode) {
        return res.status(400).json({ message: "Ce code existe deja" });
      }

      const giftCode = await storage.createGiftCode({
        code,
        amount: (randomAmount ? amountMin : amount)!.toString(),
        amountMin: randomAmount ? amountMin!.toString() : null,
        amountMax: randomAmount ? amountMax!.toString() : null,
        currency: "USDT",
        maxUses,
        expiresAt: new Date(expiresAt),
        createdBy: req.session.userId!,
      });

      const amountLabel = randomAmount
        ? `${amountMin} à ${amountMax} USDT (aléatoire)`
        : `${amount} USDT`;
      await storage.logAdminAction(req.session.userId!, "create_gift_code", null, `Code cadeau cree: ${code} - ${amountLabel}`);
      res.json(giftCode);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/gift-codes/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      await storage.deleteGiftCode(id);
      await storage.logAdminAction(req.session.userId!, "delete_gift_code", null, `Code cadeau supprimé: #${id}`);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  const claimGiftCodeSchema = z.object({
    code: z.string().min(1, "Le code est requis"),
  });

  app.post("/api/gift-codes/claim", requireAuth, async (req, res) => {
    try {
      const parseResult = claimGiftCodeSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: parseResult.error.errors[0]?.message || "Le code est requis" });
      }

      const code = parseResult.data.code.trim().toUpperCase();
      const userId = req.session.userId!;

      const giftCode = await storage.getGiftCodeByCode(code);
      if (!giftCode) {
        return res.status(404).json({ message: "Code invalide" });
      }

      if (!giftCode.isActive) {
        return res.status(400).json({ message: "Ce code n'est plus actif" });
      }

      if (new Date() > new Date(giftCode.expiresAt)) {
        return res.status(400).json({ message: "Ce code a expiré" });
      }

      if (giftCode.currentUses >= giftCode.maxUses) {
        return res.status(400).json({ message: "Ce code a atteint sa limite d'utilisation" });
      }

      const hasClaimed = await storage.hasUserClaimedGiftCode(userId, giftCode.id);
      if (hasClaimed) {
        return res.status(400).json({ message: "Vous avez déjà utilisé ce code" });
      }

      let rewardAmount = parseFloat(giftCode.amount);
      if (giftCode.amountMin !== null && giftCode.amountMax !== null) {
        const minCents = Math.round(parseFloat(giftCode.amountMin) * 100);
        const maxCents = Math.round(parseFloat(giftCode.amountMax) * 100);
        rewardAmount = crypto.randomInt(minCents, maxCents + 1) / 100;
      }

      const creditedReward = await storage.claimGiftCode(userId, giftCode.id, rewardAmount);
      
      res.json({ 
        success: true, 
        message: `Félicitations! Vous avez reçu ${creditedReward.amount.toLocaleString()} ${creditedReward.currency}`,
        amount: creditedReward.amount,
        currency: creditedReward.currency,
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Authentication countries are independent of the admin-managed payment markets.
  app.get("/api/auth/countries", async (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.json(AUTH_COUNTRY_CATALOG);
  });

  // Country-dependent public controls use active payment markets only.
  app.get("/api/countries", async (req, res) => {
    try {
      const activeCountries = await storage.getActiveCountries();
      res.json(activeCountries.map((country) => ({ ...country, currency: "USDT" })));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Withdrawal networks are country-configured for Mobile Money; USDT uses BEP20.
  app.get("/api/countries/:code/operators", requireAuth, async (req, res) => {
    try {
      const codeParam = req.params.code;
      const code = (Array.isArray(codeParam) ? codeParam[0] : codeParam).toUpperCase();
      const user = await storage.getUser(req.session.userId!);
      if (!user) return res.status(401).json({ message: "Non authentifié" });
      if (code !== user.country.toUpperCase()) {
        return res.status(403).json({ message: "Les opérateurs d’un autre pays ne sont pas accessibles." });
      }

      const allCountries = await storage.getActiveCountries();
      const country = allCountries.find((entry) => entry.code === code);
      if (!country) return res.json([]);

      const type = typeof req.query.type === "string" ? req.query.type.trim().toLowerCase() : "usdt";
      if (type === "usdt") return res.json(["USDT BEP20"]);
      if (type !== "mobile-money" && type !== "mobile money") {
        return res.status(400).json({ message: "Type de retrait invalide." });
      }

      res.json(parseCountryOperators(country.operators));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Admin country routes
  app.get("/api/admin/countries", requireAdmin, async (req, res) => {
    try {
       const allCountries = await storage.getCountries();
       res.json(allCountries.map((country) => ({ ...country, currency: "USDT" })));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/countries", requireAdmin, async (req, res) => {
    try {
      const body = req.body ?? {};
      const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const rawPhonePrefix = typeof body.phonePrefix === "string" ? body.phonePrefix.trim() : "";
      const phonePrefix = rawPhonePrefix.replace(/^\+/, "").replace(/[\s().-]/g, "");
      if (!isCountryCode(code)) {
        return res.status(400).json({ message: "Le code pays doit contenir deux lettres majuscules." });
      }
      if (!name || name.length > 100) {
        return res.status(400).json({ message: "Le nom du pays est requis et ne doit pas dépasser 100 caractères." });
      }
      if (!/^\d{1,4}$/.test(phonePrefix)) {
        return res.status(400).json({ message: "L’indicatif doit contenir de 1 à 4 chiffres." });
      }
      const isActive = body.isActive === undefined ? true : body.isActive;
      const autoPaymentEnabled = body.autoPaymentEnabled === undefined ? false : body.autoPaymentEnabled;
      if (typeof isActive !== "boolean" || typeof autoPaymentEnabled !== "boolean") {
        return res.status(400).json({ message: "Les options du pays doivent être activées ou désactivées." });
      }
      const country = await storage.createCountry({
        code,
        name,
        currency: "USDT",
        phonePrefix,
        operators: serializeCountryOperators(body.operators ?? []),
        isActive,
        autoPaymentEnabled,
      });
      res.json(country);
    } catch (error: any) {
      if (error?.code === "23505") {
        return res.status(409).json({ message: "Un pays avec ce code existe déjà." });
      }
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/admin/countries/:id", requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Identifiant de pays invalide." });
      }
      const existing = await storage.getCountry(id);
      if (!existing) return res.status(404).json({ message: "Pays introuvable." });

      const body = req.body ?? {};
      const updateData: any = {};
      if (body.name !== undefined) {
        if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100) {
          return res.status(400).json({ message: "Le nom du pays est requis et ne doit pas dépasser 100 caractères." });
        }
        updateData.name = body.name.trim();
      }
      updateData.currency = "USDT";
      if (body.phonePrefix !== undefined) {
        if (typeof body.phonePrefix !== "string") {
          return res.status(400).json({ message: "L’indicatif doit contenir de 1 à 4 chiffres." });
        }
        const rawPhonePrefix = body.phonePrefix.trim();
        const phonePrefix = rawPhonePrefix.replace(/^\+/, "").replace(/[\s().-]/g, "");
        if (!/^\d{1,4}$/.test(phonePrefix)) {
          return res.status(400).json({ message: "L’indicatif doit contenir de 1 à 4 chiffres." });
        }
        updateData.phonePrefix = phonePrefix;
      }
      if (body.operators !== undefined) {
        updateData.operators = serializeCountryOperators(body.operators);
      }
      if (body.isActive !== undefined) {
        if (typeof body.isActive !== "boolean") {
          return res.status(400).json({ message: "L’état actif doit être vrai ou faux." });
        }
        updateData.isActive = body.isActive;
      }
      if (body.autoPaymentEnabled !== undefined) {
        if (typeof body.autoPaymentEnabled !== "boolean") {
          return res.status(400).json({ message: "Le mode de paiement doit être activé ou désactivé." });
        }
        updateData.autoPaymentEnabled = body.autoPaymentEnabled;
      }
      const country = await storage.updateCountry(id, updateData);
      if (!country) return res.status(404).json({ message: "Pays introuvable." });
      res.json(country);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/admin/countries/:id", requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Identifiant de pays invalide." });
      }
      await storage.deleteCountry(id);
      res.json({ success: true });
    } catch (error: any) {
      if (error?.name === "CountryNotFoundError") {
        return res.status(404).json({ message: error.message });
      }
      if (error?.name === "CountryInUseError") {
        return res.status(409).json({ message: error.message });
      }
      res.status(400).json({ message: error.message });
    }
  });

  // ==================== FILE UPLOAD ====================
  const uploadsDir = path.join(process.cwd(), "client", "public", "uploads");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  const adminUploadStagingDir = path.join(process.cwd(), "uploads", "admin-staging");
  if (!fs.existsSync(adminUploadStagingDir)) {
    fs.mkdirSync(adminUploadStagingDir, { recursive: true });
  }
  const supportChatUploadsDir = path.join(process.cwd(), "uploads", "support-chat");
  if (!fs.existsSync(supportChatUploadsDir)) fs.mkdirSync(supportChatUploadsDir, { recursive: true });
  const homeVideoUploadsDir = path.join(process.cwd(), "uploads", "home-videos");
  const homeVideoStagingDir = path.join(process.cwd(), "uploads", "home-video-staging");
  if (!fs.existsSync(homeVideoUploadsDir)) fs.mkdirSync(homeVideoUploadsDir, { recursive: true });
  if (!fs.existsSync(homeVideoStagingDir)) fs.mkdirSync(homeVideoStagingDir, { recursive: true });

  const adminUploadLimits = {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 5,
    parts: 6,
    fieldNameSize: 100,
    fieldNestingDepth: 2,
    fieldArrayIndexLimit: 100,
  };
  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, adminUploadStagingDir),
      filename: (_req, _file, cb) =>
        cb(null, `image-${crypto.randomBytes(20).toString("hex")}.upload`),
    }),
    limits: adminUploadLimits,
    fileFilter: (_req, file, cb) => {
      if (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
        cb(null, true);
      }
      else cb(new Error("Seules les images sont acceptées"));
    },
  });

  app.post("/api/admin/upload", requireAdmin, requireSameOrigin, (req: Request, res: Response) => {
    upload.single("file")(req, res, async (error: any) => {
      if (error) {
        if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => undefined);
        const status = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        return res.status(status).json({ message: error.message || "Impossible de recevoir l’image" });
      }
      if (!req.file) return res.status(400).json({ message: "Aucun fichier reçu" });

      try {
        const bytes = await fs.promises.readFile(req.file.path);
        const extension = getSafeRasterImageExtension(req.file.mimetype, bytes);
        if (!extension) {
          await fs.promises.unlink(req.file.path).catch(() => undefined);
          return res.status(400).json({ message: "Image invalide ou format non accepté" });
        }

        const filename = `image-${crypto.randomBytes(20).toString("hex")}${extension}`;
        await fs.promises.rename(req.file.path, path.join(uploadsDir, filename));
        return res.status(201).json({ url: `/uploads/${filename}` });
      } catch (err) {
        await fs.promises.unlink(req.file.path).catch(() => undefined);
        console.error(
          "[upload] Admin image processing failed:",
          err instanceof Error ? err.message : "Unknown error",
        );
        return res.status(500).json({ message: "Impossible de traiter l’image" });
      }
    });
  });

  const homeVideoUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, homeVideoStagingDir),
      filename: (_req, _file, cb) =>
        cb(null, `home-video-${crypto.randomBytes(16).toString("hex")}.upload`),
    }),
    limits: { fileSize: 100 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype === "video/mp4" || file.mimetype === "video/webm") {
        cb(null, true);
      } else {
        cb(new Error("Choisissez une vidéo MP4 ou WebM."));
      }
    },
  });

  const removeStoredHomeVideo = async (url: string | null | undefined) => {
    const match = /^\/uploads\/home-videos\/(home-video-[a-f0-9]{32}\.(?:mp4|webm))$/.exec(url || "");
    if (!match) return;
    await fs.promises.unlink(path.join(homeVideoUploadsDir, match[1])).catch(() => undefined);
  };

  app.post("/api/admin/home-video", requireAdmin, requireSameOrigin, (req: Request, res: Response) => {
    homeVideoUpload.single("file")(req, res, async (error: any) => {
      if (error) {
        if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => undefined);
        const tooLarge = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE";
        return res.status(tooLarge ? 413 : 400).json({
          message: tooLarge ? "La vidéo dépasse la limite de 100 Mo." : error.message || "Impossible de recevoir la vidéo.",
        });
      }
      if (!req.file) return res.status(400).json({ message: "Aucune vidéo reçue." });

      let destination: string | undefined;
      try {
        const handle = await fs.promises.open(req.file.path, "r");
        const header = Buffer.alloc(16);
        let bytesRead = 0;
        try {
          ({ bytesRead } = await handle.read(header, 0, header.length, 0));
        } finally {
          await handle.close();
        }

        const extension = getSafeHomeVideoExtension(
          req.file.mimetype,
          header.subarray(0, bytesRead),
        );
        if (!extension) {
          await fs.promises.unlink(req.file.path).catch(() => undefined);
          return res.status(400).json({ message: "Le fichier n’est pas une vidéo MP4 ou WebM valide." });
        }

        const filename = `home-video-${crypto.randomBytes(16).toString("hex")}${extension}`;
        destination = path.join(homeVideoUploadsDir, filename);
        await fs.promises.rename(req.file.path, destination);

        const previousUrl = await storage.getSetting("homePresentationVideoUrl");
        const publicUrl = `/uploads/home-videos/${filename}`;
        try {
          await storage.setSetting("homePresentationVideoUrl", publicUrl, req.session.userId);
        } catch (saveError) {
          await fs.promises.unlink(destination).catch(() => undefined);
          throw saveError;
        }

        await removeStoredHomeVideo(previousUrl);
        void storage
          .logAdminAction(req.session.userId!, "update_home_video", null, "Vidéo de présentation remplacée")
          .catch(() => undefined);
        return res.status(201).json({ url: publicUrl });
      } catch (uploadError) {
        await fs.promises.unlink(req.file.path).catch(() => undefined);
        if (destination) await fs.promises.unlink(destination).catch(() => undefined);
        console.error(
          "[upload] Homepage video processing failed:",
          uploadError instanceof Error ? uploadError.message : "Unknown error",
        );
        return res.status(500).json({ message: "Impossible d’enregistrer la vidéo." });
      }
    });
  });

  app.delete("/api/admin/home-video", requireAdmin, requireSameOrigin, async (req: Request, res: Response) => {
    try {
      const currentUrl = await storage.getSetting("homePresentationVideoUrl");
      await storage.setSetting("homePresentationVideoUrl", "", req.session.userId);
      await removeStoredHomeVideo(currentUrl);
      void storage
        .logAdminAction(req.session.userId!, "delete_home_video", null, "Vidéo de présentation supprimée")
        .catch(() => undefined);
      res.json({ success: true });
    } catch (error) {
      console.error(
        "[upload] Homepage video removal failed:",
        error instanceof Error ? error.message : "Unknown error",
      );
      res.status(500).json({ message: "Impossible de supprimer la vidéo." });
    }
  });

  app.get("/api/support-chat/files/:fileName", requireAuth, async (req, res) => {
    try {
      const fileName = String(req.params.fileName);
      if (!/^support-[a-f0-9]{32}\.(?:jpg|png|webp|gif|mp4|webm|pdf)$/i.test(fileName)) {
        return res.status(404).json({ message: "Fichier introuvable" });
      }

      const viewer = await storage.getUser(req.session.userId!);
      if (!viewer) return res.status(401).json({ message: "Non authentifié" });

      const attachmentUrl = `/api/support-chat/files/${fileName}`;
      const ownerId = await storage.getSupportChatAttachmentUserId(attachmentUrl);
      if (ownerId === undefined || (!hasSupportInboxAccess(viewer) && ownerId !== viewer.id)) {
        return res.status(404).json({ message: "Fichier introuvable" });
      }

      const filePath = path.join(supportChatUploadsDir, fileName);
      if (!fs.existsSync(filePath)) return res.status(404).json({ message: "Fichier introuvable" });

      res.setHeader("X-Content-Type-Options", "nosniff");
      if (path.extname(fileName).toLowerCase() === ".pdf") {
        res.setHeader("Content-Disposition", "attachment; filename=\"piece-jointe.pdf\"");
      }
      return res.sendFile(filePath);
    } catch (error) {
      console.error("Support chat attachment access error:", error);
      return res.status(500).json({ message: "Impossible d'ouvrir cette pièce jointe" });
    }
  });

  app.post("/api/support-chat/upload", (_req, res) => {
    return res.status(410).json({ message: "L’envoi de fichiers par le chat interne est désactivé." });
  });

  // ==================== BANKER ROUTES ====================
  // Accessible to both admins and bankers

  app.get("/api/banker/deposits", requireBanker, async (req, res) => {
    try {
      const deposits = (await storage.getDeposits())
        .filter((deposit) => deposit.currency?.toUpperCase() === "USDT");
      res.json(deposits);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/banker/withdrawals", requireBanker, async (req, res) => {
    try {
      const withdrawals = (await storage.getWithdrawals())
        .filter((withdrawal) => withdrawal.currency?.toUpperCase() === "USDT");
      res.json(withdrawals);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/banker/deposits/:id/approve", requireBanker, requireSameOrigin, async (req, res) => {
    try {
      const depositId = parseInt(req.params.id as string, 10);
      const existing = await storage.getDeposit(depositId);
      if (!existing) return res.status(404).json({ message: "Dépôt introuvable" });
      if (existing.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé." });
      }
      return res.status(400).json({ message: "La vérification des dépôts crypto est réservée à l’administrateur." });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/banker/deposits/:id/reject", requireBanker, requireSameOrigin, async (req, res) => {
    try {
      const depositId = parseInt(req.params.id as string, 10);
      const existing = await storage.getDeposit(depositId);
      if (!existing) return res.status(404).json({ message: "Dépôt introuvable" });
      if (existing.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé." });
      }
      if (existing.paymentMethod.trim().toLowerCase().startsWith("nowpayments")) {
        return res.status(400).json({
          message: "Les dépôts NOWPayments sont suivis automatiquement et ne peuvent pas être rejetés manuellement.",
        });
      }
      if (!["pending", "processing", "review"].includes(existing.status)) {
        return res.status(409).json({ message: "Ce dépôt a déjà été traité" });
      }
      const deposit = await storage.updateDeposit(depositId, {
        status: "rejected",
        processedAt: new Date(),
        processedBy: req.session.userId,
        screenshot: null,
      });
      await storage.logAdminAction(req.session.userId!, "reject_deposit", deposit.userId, `Dépôt ${deposit.id} rejeté par bankier`);
      notifyAdminTelegram({
        kind: "deposit_status",
        id: deposit.id,
        amount: deposit.amount,
        country: deposit.country,
        paymentMethod: deposit.paymentMethod,
        status: deposit.status,
      });
      res.json(deposit);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/banker/withdrawals/:id/approve", requireBanker, requireSameOrigin, async (req, res) => {
    try {
      const settings = await storage.getSettings();
      if (normalizeWithdrawalMode(settings.withdrawalMode) !== "manual") {
        return res.status(400).json({ message: "Le mode semi-automatique exige le lancement et le 2FA NOWPayments par un administrateur" });
      }
      const allWithdrawals = await storage.getWithdrawals();
      const withdrawalData = allWithdrawals.find(w => w.id === parseInt(req.params.id as string));
      if (!withdrawalData) return res.status(404).json({ message: "Retrait non trouvé" });
      if (withdrawalData.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé." });
      }
      if (withdrawalData.currency?.toUpperCase() === "USDT") {
        return res.status(400).json({ message: "Les retraits internationaux USDT doivent être envoyés par NOWPayments." });
      }
      if (withdrawalData.status !== "pending") {
        return res.status(409).json({ message: "Ce retrait a déjà été traité" });
      }
      const withdrawal = await storage.updateWithdrawal(parseInt(req.params.id as string), {
        status: "approved",
        processedAt: new Date(),
        processedBy: req.session.userId,
      });
       await storage.logAdminAction(
         req.session.userId!,
         "approve_withdrawal",
         withdrawalData.userId,
         `Retrait ${withdrawal.id} approuvé par bankier: ${withdrawalData.netAmountUsdt ?? withdrawalData.netAmount} USDT`,
       );
      notifyAdminTelegram({
        kind: "withdrawal_status",
        id: withdrawal.id,
        amount: withdrawal.amount,
        netAmount: withdrawal.netAmount,
        fees: withdrawal.fees,
        currency: withdrawal.currency,
        amountUsdt: withdrawal.amountUsdt,
        netAmountUsdt: withdrawal.netAmountUsdt,
        feesUsdt: withdrawal.feesUsdt,
        country: withdrawal.country,
        paymentMethod: withdrawal.paymentMethod,
        status: withdrawal.status,
      });
      res.json(withdrawal);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/banker/withdrawals/:id/reject", requireBanker, requireSameOrigin, async (req, res) => {
    try {
      const withdrawalId = parseInt(req.params.id as string, 10);
      const allWithdrawals = await storage.getWithdrawals();
      const existing = allWithdrawals.find((item) => item.id === withdrawalId);
      if (!existing) return res.status(404).json({ message: "Retrait non trouvé" });
      if (existing.currency?.toUpperCase() !== "USDT") {
        return res.status(410).json({ message: "Cet ancien dossier est archivé." });
      }
      if (existing.status !== "pending") {
        return res.status(409).json({ message: "Seul un retrait en attente peut être rejeté" });
      }
      const withdrawal = await storage.refundWithdrawal(
        withdrawalId,
        "rejected",
        "Retrait rejeté par le banker",
      );
      if (!withdrawal) {
        return res.status(409).json({ message: "Ce retrait a déjà été traité" });
      }
      await storage.logAdminAction(req.session.userId!, "reject_withdrawal", withdrawal.userId, `Retrait ${withdrawal.id} rejeté par bankier et remboursé`);
      notifyAdminTelegram({
        kind: "withdrawal_status",
        id: withdrawal.id,
        amount: withdrawal.amount,
        netAmount: withdrawal.netAmount,
        fees: withdrawal.fees,
        ...withdrawalTelegramFields(withdrawal),
        country: withdrawal.country,
        paymentMethod: withdrawal.paymentMethod,
        status: withdrawal.status,
      });
      res.json(withdrawal);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ── WestPay webhook ────────────────────────────────────────────────────
  // Must be declared BEFORE the static-file catch-all.
  // WestPay sends: POST with X-RobotPay-Signature + X-RobotPay-Event headers.
  // A GET/empty POST health check is safe because it never processes a payment.
  app.get("/api/webhook/westpay", (_req, res) => {
    res.status(200).json({ received: true, service: "westpay-webhook" });
  });

  app.post("/api/webhook/westpay", async (req, res) => {
    try {
      const signature = (req.headers["x-robotpay-signature"] as string) || "";
      const event     = (req.headers["x-robotpay-event"]     as string) || "";
      const hasBody = req.body && typeof req.body === "object" && Object.keys(req.body).length > 0;

      // Some merchant dashboards only perform a connectivity ping. A ping
      // cannot approve a deposit, so acknowledge it without bypassing HMAC
      // verification for any non-empty payment event.
      if (!signature && !event && !hasBody) {
        return res.status(200).json({ received: true, service: "westpay-webhook" });
      }

      const settings = await storage.getSettings();
      const wp = resolveWestpay(settings);
      const secret = wp.secret;

      if (!secret) {
        console.error("[WestPay webhook] Secret non configuré — requête ignorée");
        notifyAdminTelegram({
          kind: "payment_error",
          provider: "WestPay",
          stage: "webhook",
          code: "webhook_secret_missing",
        });
        return res.status(200).json({ received: true }); // 200 so WestPay doesn't retry endlessly
      }

      // Verify HMAC-SHA256 over the raw JSON body
      const rawBody: Buffer | undefined = (req as any).rawBody;
      const bodyStr = rawBody ? rawBody.toString("utf8") : JSON.stringify(req.body ?? {});
      const expected = crypto.createHmac("sha256", secret).update(bodyStr).digest("hex");

      let sigValid = false;
      try {
        sigValid =
          signature.length === expected.length &&
          crypto.timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
      } catch {
        sigValid = false;
      }

      if (!sigValid) {
        console.error("[WestPay webhook] Signature invalide");
        notifyAdminTelegram({
          kind: "security_alert",
          source: "WestPay",
          issue: "invalid_webhook_signature",
        });
        return res.status(401).json({ error: "Signature invalide" });
      }

      if (event === "payment.confirmed") {
        const { txId, amount, payer, country } = req.body;
        const numAmount  = Number(amount);
        const payerPhone = payer ? String(payer).replace(/^\+/, "") : null;

        const deposit = await storage.findProcessingWestpayDeposit(numAmount, payerPhone, country || "");
        if (deposit) {
          await storage.approveWestpayDeposit(deposit.id, txId, payer || null);
          const updatedDeposit = await storage.getDeposit(deposit.id);
          if (updatedDeposit && updatedDeposit.status !== deposit.status) {
            notifyAdminTelegram({
              kind: "deposit_status",
              id: updatedDeposit.id,
              amount: updatedDeposit.amount,
              country: updatedDeposit.country,
              paymentMethod: updatedDeposit.paymentMethod,
              status: updatedDeposit.status,
            });
          }
          console.log(
            `[WestPay webhook] Dépôt #${deposit.id} approuvé — ${numAmount} USDT (txId: ${txId})`,
          );
        } else {
          notifyAdminTelegram({
            kind: "security_alert",
            source: "WestPay",
            issue: "webhook_unmatched_payment",
          });
          console.warn(
            `[WestPay webhook] Aucun dépôt en attente pour amount=${numAmount} country=${country}`,
          );
        }
      }

      res.json({ received: true });
    } catch (error: any) {
      console.error("[WestPay webhook] Erreur:", error.message);
      notifyAdminTelegram({
        kind: "payment_error",
        provider: "WestPay",
        stage: "webhook",
        code: "webhook_processing_failed",
      });
      res.status(500).json({ message: "Internal error" });
    }
  });

  return httpServer;
}
