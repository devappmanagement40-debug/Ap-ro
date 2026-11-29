import { 
  users, products, userProducts, deposits, shareReports, withdrawalProofs, withdrawals, withdrawalWallets,
  paymentChannels, paymentNumbers, depositChannels, stakingProducts, userStakings, referralCommissions, tasks, userTasks,
  leaderSalaryTiers, userLeaderSalaryClaims, transactions, platformSettings, adminAuditLog,
  giftCodes, giftCodeClaims, countries, supportChatMessages,
  referralCodeAliases,
  type User, type Product, type UserProduct, type Deposit, type ShareReport, type WithdrawalProof, type WithdrawalProofStatus, type Withdrawal,
  type PaymentChannel, type PaymentNumber, type DepositChannel, type StakingProduct, type UserStaking, type ReferralCommission, type Task, type UserTask,
  type LeaderSalaryTier, type UserLeaderSalaryClaim, type Transaction, type PlatformSetting,
  type GiftCode, type GiftCodeClaim, type Country, type SupportChatMessage, type SupportChatSenderRole,
  type SupportChatAttachmentType, type SupportChatConversation, type ProductMarket, type ProductSnapshot
} from "@shared/schema";
import { db, pool } from "./db";
import { eq, and, asc, desc, sql, gte, lt, lte, or, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import {
  canClaimTask,
  countEligibleDirectReferrals,
  formatTaskRewardAmount,
} from "./task-rewards-policy";
import type { AdminTaskCreateInput, AdminTaskUpdateInput } from "@shared/task-validation";
import type { LeaderSalaryTierCreateInput, LeaderSalaryTierUpdateInput } from "@shared/leader-salary-validation";
import { canClaimLeaderSalaryTier } from "@shared/leader-salary-policy";
import bcrypt from "bcryptjs";
import { generateReferralCode } from "./referral-codes";
import {
  getReferralCommissionRates,
} from "@shared/referral-commission-settings";
import {
  calculateProductEarningsSettlement,
  getUnpaidProductEarnings,
} from "@shared/product-earnings";
import { parseUsdtAmountCents } from "@shared/vip-progress";
import { getCustomerMarket, getMarketCurrency, isSupportedMarketCountryCode } from "@shared/country-codes";
import { formatUsdtWithdrawalAmount, parseUsdtWithdrawalAmount } from "@shared/withdrawal-fees";
import {
  amountToXofCents,
  calculatePurchaseDebitAllocation,
  parseProductPurchaseQuantity,
} from "@shared/product-purchase-policy";
import {
  createCustomerDataLookupBlindIndex,
  decodeCustomerDataFields,
  encodeCustomerDataFields,
} from "./customer-data-crypto";

export class TaskHasClaimsError extends Error {
  constructor() {
    super("Cette récompense a déjà été réclamée et doit être désactivée plutôt que supprimée.");
    this.name = "TaskHasClaimsError";
  }
}

export class LeaderSalaryTierHasClaimsError extends Error {
  constructor() {
    super("Ce palier de salaire a déjà été réclamé et doit être désactivé plutôt que supprimé.");
    this.name = "LeaderSalaryTierHasClaimsError";
  }
}

export class LeaderSalaryClaimError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LeaderSalaryClaimError";
  }
}

export type ProductEarningsCollectionErrorCode = "not_found" | "not_collectible" | "not_ready";

export class ProductEarningsCollectionError extends Error {
  constructor(
    public readonly code: ProductEarningsCollectionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ProductEarningsCollectionError";
  }
}

export type TaskWithStatus = Task & {
  isCompleted: boolean;
  canClaim: boolean;
  currentInvites: number;
  claimedName: string | null;
  claimedDescription: string | null;
  claimedRequiredInvites: number | null;
  claimedReward: number | null;
};

export type LeaderSalaryTierWithStatus = LeaderSalaryTier & {
  isClaimed: boolean;
  canClaim: boolean;
  currentInvestmentUsdt: string;
  claimedInvestmentUsdt: string | null;
  claimedRewardUsdt: string | null;
};

export type LeaderSalaryOverview = {
  totalInvestmentUsdt: string;
  tiers: LeaderSalaryTierWithStatus[];
};

// Compares phone numbers regardless of local vs international MSISDN format
// (e.g. "0150839909" vs "+22990150839909") by matching on the last 8 digits.
function normalizePhoneSuffix(phone: string | null | undefined): string {
  return (phone || "").replace(/\D/g, "").slice(-8);
}

function decodeStoredUser<T extends Record<string, any>>(user: T): T {
  const decoded = decodeCustomerDataFields(user);
  const { emailBlindIndex: _emailBlindIndex, phoneBlindIndex: _phoneBlindIndex, ...safeUser } = decoded;
  return safeUser as T;
}

function finiteAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

type ShareReportUser = Pick<User, "id" | "fullName" | "phone" | "country">;
type WithdrawalProofUser = Pick<User, "id" | "fullName" | "phone" | "country">;

export type WithdrawalRequestCreationResult =
  | { status: "created"; withdrawal: Withdrawal }
  | { status: "user_missing" }
  | { status: "withdrawal_blocked" }
  | { status: "insufficient_balance" }
  | { status: "daily_limit"; limit: number };

export type ProductPurchaseBatchResult = {
  product: Product;
  purchases: UserProduct[];
  totalAmount: string;
};

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByPhone(phone: string, country: string): Promise<User | undefined>;
  getUsersByEmail(email: string): Promise<User[]>;
  getSuperAdminByPhone(phone: string): Promise<User | undefined>;
  getUserByReferralCode(code: string): Promise<User | undefined>;
  createUser(data: Partial<User>): Promise<User>;
  updateUser(id: number, data: Partial<User>): Promise<User>;
  migrateLegacyTransactionPasswords(): Promise<number>;
  deleteUser(id: number): Promise<void>;
  getAllUsers(filter?: string, limit?: number, offset?: number): Promise<{ users: User[], total: number }>;
  
  // Products
  getProducts(): Promise<Product[]>;
  getProduct(id: number): Promise<Product | undefined>;
  createProduct(data: Partial<Product>): Promise<Product>;
  updateProduct(id: number, data: Partial<Product>): Promise<Product>;
  deleteProduct(id: number): Promise<{ archived: boolean }>;
  
  // User Products
  getUserProducts(userId: number): Promise<(UserProduct & { product: Product })[]>;
  getAllUserProducts(userId: number): Promise<{ userProduct: UserProduct; product: Product }[]>;
  purchaseProduct(userId: number, productId: number, assignedByAdmin?: boolean): Promise<UserProduct>;
  purchaseProducts(
    userId: number,
    productId: number,
    quantity: number,
    expectedUnitPriceCents?: number,
  ): Promise<ProductPurchaseBatchResult>;
  collectUserProductEarnings(userId: number, userProductId: number): Promise<{
    amount: string;
    totalEarningsUsdt: string;
  }>;
  updateUserProduct(id: number, data: Partial<UserProduct>): Promise<UserProduct>;
  revokeUserProduct(userId: number, userProductId: number): Promise<boolean>;
  closeLegacyPurchasedProducts(): Promise<{ closedCount: number; pendingXof: number }>;
  getLegacyProductClosureSummary(): Promise<{ activeCount: number; pendingXof: number }>;
  getLegacyCurrencySummary(userId: number): Promise<{
    depositXof: string;
    earningsXof: string;
    todayEarningsXof: string;
    unpaidProductEarningsXof: string;
    migratedAt: Date | null;
    depositCreditUsdt: string | null;
    earningsCreditUsdt: string | null;
  }>;
  applyLegacyUsdtCredit(
    userId: number,
    adminId: number,
    depositCreditUsdt: string,
    earningsCreditUsdt: string,
  ): Promise<{ depositXof: string; earningsXof: string; unpaidProductEarningsXof: string }>;
  processEarnings(): Promise<void>;
  
  // Deposits
  createDeposit(data: Partial<Deposit>): Promise<Deposit>;
  getDeposit(id: number): Promise<Deposit | undefined>;
  getDeposits(status?: string): Promise<(Deposit & { user: User })[]>;
  getUserDeposits(userId: number): Promise<Deposit[]>;
  updateDeposit(id: number, data: Partial<Deposit>): Promise<Deposit>;
  getDepositByReference(reference: string): Promise<Deposit | undefined>;
  approveManualDepositExactlyOnce(id: number, processedBy: number): Promise<{ deposit?: Deposit; credited: boolean }>;
  approveCryptoDepositManuallyExactlyOnce(
    id: number,
    processedBy: number,
    transactionReference: string,
    creditAmountUsdt?: string,
  ): Promise<{ deposit?: Deposit; credited: boolean }>;
  approveNowPaymentsDeposit(reference: string, creditAmountUsdt: string): Promise<{ deposit?: Deposit; credited: boolean }>;
  processNowPaymentsDeposit(input: {
    reference: string;
    action: "tracking" | "review" | "credit";
    gatewayStatus?: string | null;
    actuallyPaid?: string | null;
    payCurrency?: string | null;
    outcomeAmount?: string | null;
    outcomeCurrency?: string | null;
    creditAmountUsdt?: string | null;
    error?: string | null;
  }): Promise<{ deposit?: Deposit; credited: boolean }>;
  cleanupDepositScreenshots(): Promise<void>;
  createShareReport(data: Partial<ShareReport>): Promise<ShareReport>;
  getShareReports(status?: string): Promise<(ShareReport & { user: ShareReportUser })[]>;
  updateShareReport(id: number, data: Partial<ShareReport>): Promise<ShareReport>;
  createWithdrawalProof(data: {
    userId: number;
    proofImage: string;
    proofImage2?: string | null;
    message: string;
  }): Promise<WithdrawalProof>;
  getWithdrawalProofs(status?: WithdrawalProofStatus | "all", limit?: number): Promise<(WithdrawalProof & { user: WithdrawalProofUser })[]>;
  getWithdrawalProof(id: number): Promise<(WithdrawalProof & { user: WithdrawalProofUser }) | undefined>;
  deleteWithdrawalProof(id: number, deletedBy: number): Promise<{
    id: number;
    userId: number;
    status: WithdrawalProofStatus;
    shareBonusXof: number;
  } | undefined>;
  approvePendingWithdrawalProof(
    id: number,
    data: { shareBonusUsdt: string; displayAmountUsdt: string; processedAt: Date; processedBy: number },
  ): Promise<WithdrawalProof | undefined>;
  reviewPendingWithdrawalProof(
    id: number,
    data: Pick<WithdrawalProof, "status" | "shareBonusUsdt" | "displayAmountUsdt" | "processedAt" | "processedBy">,
  ): Promise<WithdrawalProof | undefined>;

  // Internal customer support chat
  getSupportChatMessages(userId: number): Promise<SupportChatMessage[]>;
  createSupportChatMessage(data: {
    userId: number;
    senderId: number;
    senderRole: SupportChatSenderRole;
    message: string;
    attachmentUrl?: string | null;
    attachmentType?: SupportChatAttachmentType | null;
    attachmentName?: string | null;
  }): Promise<SupportChatMessage>;
  updateOwnAdminSupportChatMessage(
    userId: number,
    messageId: number,
    adminId: number,
    message: string,
  ): Promise<SupportChatMessage | undefined>;
  markSupportChatMessagesRead(userId: number, readerRole: SupportChatSenderRole): Promise<void>;
  getSupportChatConversations(): Promise<SupportChatConversation[]>;
  getSupportChatAttachmentUserId(attachmentUrl: string): Promise<number | undefined>;
  
  // Withdrawals
  createWithdrawalRequest(
    data: Partial<Withdrawal>,
    maxPerDay: number,
  ): Promise<WithdrawalRequestCreationResult>;
  getWithdrawals(status?: string): Promise<(Withdrawal & { user: User })[]>;
  getUserWithdrawals(userId: number): Promise<Withdrawal[]>;
  updateWithdrawal(id: number, data: Partial<Withdrawal>): Promise<Withdrawal>;
  claimWithdrawalForNowPayments(
    id: number,
    processedBy: number,
    externalId: string,
  ): Promise<Withdrawal | undefined>;
  completeNowPaymentsWithdrawal(
    id: number,
    data: Pick<Partial<Withdrawal>, "nowPaymentsStatus" | "nowPaymentsHash" | "nowPaymentsError">,
  ): Promise<Withdrawal | undefined>;
  trackNowPaymentsWithdrawal(
    id: number,
    status: "pending_2fa" | "processing",
    data: Pick<Partial<Withdrawal>, "nowPaymentsStatus" | "nowPaymentsHash" | "nowPaymentsError">,
  ): Promise<Withdrawal | undefined>;
  verifyNowPaymentsWithdrawal(
    id: number,
    processedBy: number,
  ): Promise<Withdrawal | undefined>;
  markNowPaymentsVerificationForReconciliation(
    id: number,
    reason: string,
  ): Promise<Withdrawal | undefined>;
  getWithdrawalByNowPaymentsPayoutId(payoutId: string): Promise<Withdrawal | undefined>;
  getWithdrawalByNowPaymentsBatchId(batchId: string): Promise<Withdrawal | undefined>;
  refundWithdrawal(id: number, status: "rejected" | "failed", reason: string): Promise<Withdrawal | undefined>;
  getUserWithdrawalCountToday(userId: number): Promise<number>;
  
  // Payment Channels
  getPaymentChannels(): Promise<PaymentChannel[]>;
  getActivePaymentChannels(): Promise<PaymentChannel[]>;
  getPaymentChannel(id: number): Promise<PaymentChannel | undefined>;
  createPaymentChannel(data: Partial<PaymentChannel>): Promise<PaymentChannel>;
  updatePaymentChannel(id: number, data: Partial<PaymentChannel>): Promise<PaymentChannel>;
  deletePaymentChannel(id: number): Promise<void>;
  
  // Referrals
  getReferrals(userId: number, level: number): Promise<User[]>;
  createReferralCommission(data: Partial<ReferralCommission>): Promise<ReferralCommission>;
  getUserCommissions(userId: number): Promise<number>;
  getTeamStats(userId: number, date?: string): Promise<{
    level1Count: number; level2Count: number; level3Count: number; level4Count: number;
    level1ValidCount: number; level2ValidCount: number; level3ValidCount: number; level4ValidCount: number;
    totalCommission: number;
    level1Commission: number; level2Commission: number; level3Commission: number; level4Commission: number;
    level1Invested: number; level2Invested: number; level3Invested: number; level4Invested: number;
    level1Recharged: number; teamTotalDeposits: number; teamTotalWithdrawals: number;
  }>;
  getTeamStatsSimple(userId: number): Promise<{
    level1Count: number; level2Count: number; level3Count: number; level4Count: number;
    totalCommission: number;
  }>;
  
  // Tasks
  getTasks(): Promise<Task[]>;
  getAllTasksAdmin(): Promise<Task[]>;
  getTasksWithStatus(userId: number): Promise<TaskWithStatus[]>;
  claimTask(userId: number, taskId: number): Promise<number>;
  createTask(data: AdminTaskCreateInput): Promise<Task>;
  updateTask(id: number, data: AdminTaskUpdateInput): Promise<Task | undefined>;
  deleteTask(id: number): Promise<boolean>;

  // Team leader salary tiers
  getLeaderSalaryTiers(): Promise<LeaderSalaryTier[]>;
  getLeaderSalaryOverview(userId: number): Promise<LeaderSalaryOverview>;
  claimLeaderSalaryTier(userId: number, tierId: number): Promise<string>;
  createLeaderSalaryTier(data: LeaderSalaryTierCreateInput): Promise<LeaderSalaryTier>;
  updateLeaderSalaryTier(id: number, data: LeaderSalaryTierUpdateInput): Promise<LeaderSalaryTier | undefined>;
  deleteLeaderSalaryTier(id: number): Promise<boolean>;
  
  // Transactions
  createTransaction(data: Partial<Transaction>): Promise<Transaction>;
  getUserTransactions(userId: number): Promise<Transaction[]>;
  getUserTransactionsByType(userId: number, type: string): Promise<Transaction[]>;
  getUserIncomeSummary(userId: number): Promise<{
    productEarningsUsdt: number;
    teamEarningsUsdt: number;
  }>;
  
  // Settings
  getSetting(key: string): Promise<string | null>;
  getSettings(): Promise<Record<string, string>>;
  setSetting(key: string, value: string, modifiedBy?: number): Promise<void>;
  setSettings(values: Record<string, string>, modifiedBy?: number): Promise<void>;
  processEarningsForUser(userId: number): Promise<void>;

  // Admin
  getStats(): Promise<any>;
  logAdminAction(adminId: number, action: string, targetUserId: number | null, details: string): Promise<void>;
  resetStats(): Promise<void>;
  
  // Gift Codes
  getAllGiftCodes(): Promise<GiftCode[]>;
  getGiftCodeByCode(code: string): Promise<GiftCode | undefined>;
  createGiftCode(data: {
    code: string;
    amount: string;
    amountMin?: string | null;
    amountMax?: string | null;
    currency: "USDT";
    maxUses: number;
    expiresAt: Date;
    createdBy: number;
  }): Promise<GiftCode>;
  deleteGiftCode(id: number): Promise<void>;
  hasUserClaimedGiftCode(userId: number, giftCodeId: number): Promise<boolean>;
  claimGiftCode(
    userId: number,
    giftCodeId: number,
    amount: number,
  ): Promise<{ amount: number; currency: "XOF" | "USDT" }>;

  // Countries
  getCountries(): Promise<Country[]>;
  getActiveCountries(): Promise<Country[]>;
  getCountry(id: number): Promise<Country | undefined>;
  createCountry(data: Partial<Country>): Promise<Country>;
  updateCountry(id: number, data: Partial<Country>): Promise<Country>;
  deleteCountry(id: number): Promise<void>;

  // Deposit Channels
  getDepositChannels(): Promise<DepositChannel[]>;
  getDepositChannelsByCountry(country: string): Promise<DepositChannel[]>;
  getDepositChannel(id: number): Promise<DepositChannel | undefined>;
  createDepositChannel(data: Partial<DepositChannel>): Promise<DepositChannel>;
  updateDepositChannel(id: number, data: Partial<DepositChannel>): Promise<DepositChannel>;
  deleteDepositChannel(id: number): Promise<void>;

  // Payment Numbers
  getPaymentNumbers(): Promise<PaymentNumber[]>;
  getPaymentNumbersByCountry(country: string): Promise<PaymentNumber[]>;
  getPaymentNumbersByChannel(channelId: number): Promise<PaymentNumber[]>;
  createPaymentNumber(data: Partial<PaymentNumber>): Promise<PaymentNumber>;
  updatePaymentNumber(id: number, data: Partial<PaymentNumber>): Promise<PaymentNumber>;
  deletePaymentNumber(id: number): Promise<void>;

  // Staking
  getStakingProducts(): Promise<StakingProduct[]>;
  getActiveStakingProducts(): Promise<StakingProduct[]>;
  getStakingProduct(id: number): Promise<StakingProduct | undefined>;
  createStakingProduct(data: Partial<StakingProduct>): Promise<StakingProduct>;
  createStakingProducts(data: Partial<StakingProduct>[]): Promise<StakingProduct[]>;
  updateStakingProduct(id: number, data: Partial<StakingProduct>): Promise<StakingProduct | undefined>;
  deleteStakingProduct(id: number): Promise<void>;
  purchaseStaking(userId: number, stakingProductId: number): Promise<UserStaking>;
  getUserStakings(userId: number): Promise<(UserStaking & { product: StakingProduct })[]>;
  getAllUserStakings(): Promise<(UserStaking & { product: StakingProduct; user: User })[]>;
  releaseMaturedStakings(): Promise<void>;

  getAllProductsAdmin(): Promise<Product[]>;
  getProductInviteCount(userId: number): Promise<number>;
}

async function getHistoricalReferralInvestmentCents(userId: number, executor: any = db): Promise<number> {
  const result = await executor.execute(sql`
    WITH RECURSIVE referral_levels AS (
      SELECT child.id, 1::integer AS depth, ARRAY[root.id, child.id]::integer[] AS path
      FROM users AS root
      INNER JOIN users AS child
        ON UPPER(child.referred_by) = UPPER(root.referral_code)
        OR EXISTS (
          SELECT 1
          FROM referral_code_aliases AS aliases
          WHERE aliases.user_id = root.id
            AND UPPER(aliases.alias_code) = UPPER(child.referred_by)
        )
      WHERE root.id = ${userId}

      UNION ALL

      SELECT child.id, parent.depth + 1, parent.path || child.id
      FROM referral_levels AS parent
      INNER JOIN users AS parent_user ON parent_user.id = parent.id
      INNER JOIN users AS child
        ON UPPER(child.referred_by) = UPPER(parent_user.referral_code)
        OR EXISTS (
          SELECT 1
          FROM referral_code_aliases AS aliases
          WHERE aliases.user_id = parent_user.id
            AND UPPER(aliases.alias_code) = UPPER(child.referred_by)
        )
      WHERE parent.depth < 3
        AND NOT (child.id = ANY(parent.path))
    )
    SELECT COALESCE(SUM(ROUND(
      COALESCE(
        NULLIF(user_products.product_snapshot->>'price', '')::numeric,
        products.price
      ) * 100
    )), 0)::text AS "totalCents"
    FROM referral_levels
    INNER JOIN user_products ON user_products.user_id = referral_levels.id
    INNER JOIN products ON products.id = user_products.product_id
    WHERE user_products.assigned_by_admin = false
      AND UPPER(COALESCE(
        NULLIF(user_products.product_snapshot->>'currency', ''),
        products.currency,
        ''
      )) = 'USDT'
      AND COALESCE(
        NULLIF(user_products.product_snapshot->>'isFree', '')::boolean,
        products.is_free,
        false
      ) = false
      AND COALESCE(
        NULLIF(user_products.product_snapshot->>'price', '')::numeric,
        products.price
      ) > 0
  `);
  const rows = result.rows as Array<{ totalCents?: string }> | undefined;
  const totalCents = BigInt(rows?.[0]?.totalCents ?? "0");
  if (totalCents > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Le cumul des investissements dépasse la limite autorisée.");
  }
  return Number(totalCents);
}

export class DatabaseStorage implements IStorage {
  private settingsCache: {
    value: Record<string, string>;
    expiresAt: number;
  } | null = null;
  private settingsLoad: Promise<Record<string, string>> | null = null;

  // Users
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user ? decodeStoredUser(user) : undefined;
  }

  async getUserByPhone(phone: string, country: string): Promise<User | undefined> {
    const conditions = [eq(users.country, country)];
    const phoneIndex = createCustomerDataLookupBlindIndex(phone, "users.phone");
    conditions.push(phoneIndex
      ? or(eq(users.phoneBlindIndex, phoneIndex), sql`${users.phone} = ${phone}`) as any
      : sql`${users.phone} = ${phone}` as any);
    const [user] = await db.select().from(users).where(and(...conditions));
    return user ? decodeStoredUser(user) : undefined;
  }

  async getUsersByEmail(email: string): Promise<User[]> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return [];

    const emailIndex = createCustomerDataLookupBlindIndex(normalizedEmail, "users.email");
    const conditions = emailIndex
      ? or(
          eq(users.emailBlindIndex, emailIndex),
          sql`LOWER(BTRIM(${users.email})) = ${normalizedEmail}`,
        )
      : sql`LOWER(BTRIM(${users.email})) = ${normalizedEmail}`;
    const matchingUsers = await db
      .select()
      .from(users)
      .where(conditions)
      .limit(2);
    return matchingUsers.map((user) => decodeStoredUser(user));
  }

  async getSuperAdminByPhone(phone: string): Promise<User | undefined> {
    const phoneSuffix = normalizePhoneSuffix(phone);
    if (!phoneSuffix) return undefined;

    const superAdmins = await db.select().from(users).where(eq(users.isSuperAdmin, true));
    return superAdmins
      .map((user) => decodeStoredUser(user))
      .find((user) => normalizePhoneSuffix(user.phone) === phoneSuffix);
  }

  async getUserByReferralCode(code: string): Promise<User | undefined> {
    const normalizedCode = code.trim().toUpperCase();
    const [user] = await db.select().from(users).where(
      sql`UPPER(${users.referralCode}) = ${normalizedCode}`
    );
    if (user) return decodeStoredUser(user);

    const [alias] = await db.select().from(referralCodeAliases).where(
      sql`UPPER(${referralCodeAliases.aliasCode}) = ${normalizedCode}`
    );
    if (!alias) return undefined;

    return this.getUser(alias.userId);
  }

  async createUser(data: Partial<User>): Promise<User> {
    const hashedPassword = await bcrypt.hash(data.password!, 10);

    return db.transaction(async (tx) => {
      if (!data.country) {
        const error = new Error("Le pays du compte est requis.");
        error.name = "CountryNotAvailableError";
        throw error;
      }

      let referralCode = "";
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = generateReferralCode();
        const [existingUser] = await tx.select({ id: users.id })
          .from(users)
          .where(eq(users.referralCode, candidate));
        if (!existingUser) {
          referralCode = candidate;
          break;
        }
      }
      if (!referralCode) {
        throw new Error("Impossible de générer un code de parrainage unique");
      }

      const [user] = await tx.insert(users).values({
        ...encodeCustomerDataFields(data),
        password: hashedPassword,
        referralCode,
        balance: "0",
        totalEarnings: "0",
      } as any).returning();

      return decodeStoredUser(user);
    });
  }

  async updateUser(id: number, data: Partial<User>): Promise<User> {
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }
    const [user] = await db.update(users).set(encodeCustomerDataFields(data)).where(eq(users.id, id)).returning();
    return decodeStoredUser(user);
  }

  async migrateLegacyTransactionPasswords(): Promise<number> {
    const usersWithTransactionPasswords = await db.select({
      id: users.id,
      transactionPassword: users.transactionPassword,
    }).from(users).where(isNotNull(users.transactionPassword));

    let migratedCount = 0;
    for (const user of usersWithTransactionPasswords) {
      const value = user.transactionPassword;
      if (!value || /^\$2[aby]\$\d{2}\$/.test(value)) continue;

      await db.update(users)
        .set({ transactionPassword: await bcrypt.hash(value, 10) })
        .where(eq(users.id, user.id));
      migratedCount += 1;
    }
    return migratedCount;
  }

  async deleteUser(id: number): Promise<void> {
    await db.transaction(async (tx) => {
      // Gift codes created by this user (createdBy is NOT NULL FK) must be
      // removed along with their claims before the user row can go.
      const createdCodes = await tx.select({ id: giftCodes.id }).from(giftCodes).where(eq(giftCodes.createdBy, id));
      for (const code of createdCodes) {
        await tx.delete(giftCodeClaims).where(eq(giftCodeClaims.giftCodeId, code.id));
      }
      await tx.delete(giftCodes).where(eq(giftCodes.createdBy, id));

      await tx.delete(giftCodeClaims).where(eq(giftCodeClaims.userId, id));
      await tx.delete(userTasks).where(eq(userTasks.userId, id));
      await tx.delete(referralCommissions).where(or(eq(referralCommissions.userId, id), eq(referralCommissions.fromUserId, id)));
      await tx.delete(userStakings).where(eq(userStakings.userId, id));
      await tx.delete(withdrawals).where(eq(withdrawals.userId, id));
      await tx.delete(deposits).where(eq(deposits.userId, id));
      await tx.delete(shareReports).where(eq(shareReports.userId, id));
      await tx.delete(userProducts).where(eq(userProducts.userId, id));
      await tx.delete(withdrawalWallets).where(eq(withdrawalWallets.userId, id));
      await tx.delete(transactions).where(eq(transactions.userId, id));
      // Admin action history performed BY this user (adminId is a NOT NULL FK).
      // Actions performed ON this user (targetUserId, not a FK) are left intact.
      await tx.delete(adminAuditLog).where(eq(adminAuditLog.adminId, id));

      await tx.delete(users).where(eq(users.id, id));
    });
  }

  async getAllUsers(filter?: string, limit: number = 50, offset: number = 0): Promise<{ users: User[], total: number }> {
    const normalizedFilter = filter?.trim().toLowerCase();
    if (!normalizedFilter) {
      const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(users);
      const userList = await db.select().from(users)
        .orderBy(desc(users.createdAt))
        .limit(limit)
        .offset(offset);
      return {
        users: userList.map((user) => decodeStoredUser(user)),
        total: Number(countResult.count),
      };
    }

    // Name and phone substring matching must happen after decryption. Referral
    // codes remain searchable without exposing any customer value to SQL.
    const allUsers = (await db.select().from(users).orderBy(desc(users.createdAt)))
      .map((user) => decodeStoredUser(user));
    const matchingUsers = allUsers.filter((user) =>
      user.phone.toLowerCase().includes(normalizedFilter) ||
      user.fullName.toLowerCase().includes(normalizedFilter) ||
      user.referralCode.toLowerCase().includes(normalizedFilter),
    );
    return {
      users: matchingUsers.slice(offset, offset + limit),
      total: matchingUsers.length,
    };
  }

  // Products
  async getProducts(market?: ProductMarket): Promise<Product[]> {
    const whereClause = market
      ? and(eq(products.isActive, true), eq(products.market, market))
      : eq(products.isActive, true);
    return await db.select().from(products)
      .where(whereClause)
      .orderBy(products.sortOrder, products.id);
  }

  async getProduct(id: number): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product || undefined;
  }

  async createProduct(data: Partial<Product>): Promise<Product> {
    const market = data.market || "international";
    const [lastProduct] = await db.select({ sortOrder: products.sortOrder })
      .from(products)
      .where(eq(products.market, market))
      .orderBy(desc(products.sortOrder), desc(products.id))
      .limit(1);
    const nextSortOrder = Math.max(0, (lastProduct?.sortOrder ?? -1) + 1);
    const [product] = await db.insert(products)
      .values({
        ...data,
        productType: "stability",
        seriesId: null,
        minInviteCount: 0,
        requiredVipLevel: 0,
        requiredInvestmentUsdt: "0.00",
        sortOrder: nextSortOrder,
      } as any)
      .returning();
    return product;
  }

  async updateProduct(id: number, data: Partial<Product>): Promise<Product> {
    const [product] = await db.update(products).set({
      ...data,
      productType: "stability",
      seriesId: null,
      minInviteCount: 0,
      requiredVipLevel: 0,
      requiredInvestmentUsdt: "0.00",
    }).where(eq(products.id, id)).returning();
    return product;
  }

  async deleteProduct(id: number): Promise<{ archived: boolean }> {
    const [existingProduct] = await db.select({ id: products.id })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    if (!existingProduct) throw new Error("Produit introuvable");

    const [existingPurchase] = await db.select({ id: userProducts.id })
      .from(userProducts)
      .where(eq(userProducts.productId, id))
      .limit(1);

    if (existingPurchase) {
      // Keep the product row for its foreign-key relationship; user purchases
      // use their own snapshot and remain available in the history.
      await db.update(products)
        .set({ isActive: false })
        .where(eq(products.id, id));
      return { archived: true };
    }

    await db.delete(products).where(eq(products.id, id));
    return { archived: false };
  }

  // User Products
  async getUserProducts(userId: number): Promise<(UserProduct & { product: Product })[]> {
    const result = await db.select({
      userProduct: userProducts,
      product: products,
    }).from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(and(eq(userProducts.userId, userId), eq(userProducts.isActive, true)));
    
    return result.map(r => {
      const snapshot = r.userProduct.productSnapshot ?? r.product;
      return {
        ...r.userProduct,
        product: {
          ...snapshot,
          imageUrl: snapshot.imageUrl || r.product.imageUrl,
          // Card color is presentation-only, so follow the current catalog
          // setting without changing any purchase-time terms in the snapshot.
          cardColor: r.product.cardColor,
        },
      };
    });
  }

  async getAllUserProducts(userId: number): Promise<{ userProduct: UserProduct; product: Product }[]> {
    const result = await db.select({
      userProduct: userProducts,
      product: products,
    }).from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(eq(userProducts.userId, userId));
    
    const purchasesWithSnapshots = result.map(r => {
      const snapshot = r.userProduct.productSnapshot ?? r.product;
      return {
        ...r,
        product: {
          ...snapshot,
          imageUrl: snapshot.imageUrl || r.product.imageUrl,
          cardColor: r.product.cardColor,
        },
      };
    });

    return purchasesWithSnapshots.sort((a, b) => {
      const dateA = a.userProduct.purchaseDate ? new Date(a.userProduct.purchaseDate).getTime() : 0;
      const dateB = b.userProduct.purchaseDate ? new Date(b.userProduct.purchaseDate).getTime() : 0;
      return dateB - dateA;
    });
  }

  async purchaseProducts(
    userId: number,
    productId: number,
    requestedQuantity: number,
    expectedUnitPriceCents?: number,
  ): Promise<ProductPurchaseBatchResult> {
    const quantity = parseProductPurchaseQuantity(requestedQuantity);
    if (
      expectedUnitPriceCents !== undefined &&
      (!Number.isSafeInteger(expectedUnitPriceCents) || expectedUnitPriceCents < 0)
    ) {
      throw new Error("Prix affiché invalide.");
    }
    const settings = await this.getSettings();
    const commissionRates = getReferralCommissionRates(settings);

    return db.transaction(async (tx) => {
      // Lock the buyer first so simultaneous orders cannot spend the same
      // balance or both pass the same per-user product limit.
      const [user] = await tx.select()
        .from(users)
        .where(eq(users.id, userId))
        .for("update");
      if (!user) throw new Error("Utilisateur non trouvé");

      const [product] = await tx.select()
        .from(products)
        .where(eq(products.id, productId))
        .for("update");
      if (!product) throw new Error("Produit non trouvé");
      if (!product.isActive) throw new Error("Ce produit n'est plus disponible");
      if (product.isFree) throw new Error("Ce produit n'est pas disponible à l'achat");
      if (product.currency !== "USDT") {
        throw new Error("Ce plan doit être reconfiguré en USDT avant de pouvoir être acheté.");
      }
      const productCurrency: "USDT" = "USDT";
      if (product.isUnavailable) throw new Error("Ce produit n'est pas encore disponible");
      if ((product.stockPercentage ?? 0) >= 100) {
        throw new Error("Ce produit est épuisé — stock complet");
      }
      if (
        expectedUnitPriceCents !== undefined &&
        amountToXofCents(product.price) !== expectedUnitPriceCents
      ) {
        throw new Error(
          "Le prix du produit a changé. Rouvrez la fenêtre d'achat pour vérifier le nouveau montant.",
        );
      }

      const [activeOwnedCountRow] = await tx.select({
        count: sql<number>`count(*)::int`,
      })
        .from(userProducts)
        .where(and(
          eq(userProducts.userId, userId),
          eq(userProducts.productId, productId),
          eq(userProducts.isActive, true),
        ));
      const activeOwnedCount = Number(activeOwnedCountRow?.count) || 0;
      const maxOwned = Math.max(0, Number(product.maxOwned) || 0);
      if (maxOwned > 0 && quantity > maxOwned - activeOwnedCount) {
        const remaining = Math.max(0, maxOwned - activeOwnedCount);
        throw new Error(
          remaining > 0
            ? `Vous pouvez encore acheter ${remaining} unité(s) de ce produit (maximum ${maxOwned}).`
            : `Vous avez atteint la limite d'achat pour ce produit (maximum ${maxOwned}).`,
        );
      }

      const unitPriceCents = amountToXofCents(product.price);
      const depositBalanceCents = amountToXofCents(productCurrency === "USDT" ? user.balanceUsdt : user.balance);
      const earningsBalanceCents = amountToXofCents(productCurrency === "USDT" ? user.totalEarningsUsdt : user.totalEarnings);
      const allocation = calculatePurchaseDebitAllocation({
        unitPriceCents,
        quantity,
        depositBalanceCents,
        earningsBalanceCents,
      });
      if (!allocation) throw new Error("Montant total de l'achat invalide.");
      if (allocation.shortfallCents > 0) throw new Error("Solde insuffisant");
      const { totalPriceCents, depositDebitCents, earningsDebitCents } = allocation;

      // Keep the established priority: deposits first, then earnings.
      const buyerUpdate: Record<string, unknown> = {
        hasActiveProduct: true,
      };
      if (productCurrency === "USDT") {
        buyerUpdate.balanceUsdt = ((depositBalanceCents - depositDebitCents) / 100).toFixed(2);
        buyerUpdate.totalEarningsUsdt = ((earningsBalanceCents - earningsDebitCents) / 100).toFixed(2);
      } else {
        buyerUpdate.balance = ((depositBalanceCents - depositDebitCents) / 100).toFixed(2);
        buyerUpdate.totalEarnings = ((earningsBalanceCents - earningsDebitCents) / 100).toFixed(2);
      }
      await tx.update(users).set(buyerUpdate as any).where(eq(users.id, userId));

      const productTransactions = Array.from({ length: quantity }, () => ({
        userId,
        type: "purchase",
        amount: (-(unitPriceCents / 100)).toFixed(2),
        currency: productCurrency,
        description: `Achat ${product.name}`,
      }));
      await tx.insert(transactions).values(productTransactions);

      const referralChain: User[] = [];
      const findUserByReferralCode = async (code: string): Promise<User | undefined> => {
        const normalizedCode = code.trim().toUpperCase();
        const [directUser] = await tx.select()
          .from(users)
          .where(sql`UPPER(${users.referralCode}) = ${normalizedCode}`)
          .limit(1);
        if (directUser) return directUser;

        const [alias] = await tx.select()
          .from(referralCodeAliases)
          .where(sql`UPPER(${referralCodeAliases.aliasCode}) = ${normalizedCode}`)
          .limit(1);
        if (!alias) return undefined;

        const [aliasedUser] = await tx.select()
          .from(users)
          .where(eq(users.id, alias.userId))
          .limit(1);
        return aliasedUser;
      };
      let referralCode = user.referredBy;
      const seenSponsorIds = new Set<number>([userId]);
      for (let level = 0; level < commissionRates.length && referralCode; level += 1) {
        const sponsor = await findUserByReferralCode(referralCode);
        if (!sponsor || seenSponsorIds.has(sponsor.id)) break;
        seenSponsorIds.add(sponsor.id);
        referralChain.push(sponsor);
        referralCode = sponsor.referredBy;
      }

      const commissionTotals = new Map<number, { currency: "XOF" | "USDT"; cents: number }>();
      const commissionRows: Array<{
        userId: number;
        fromUserId: number;
        level: number;
        amount: string;
        currency: "XOF" | "USDT";
        productId: number;
      }> = [];
      const commissionTransactions: Array<{
        userId: number;
        type: string;
        amount: string;
        currency: "XOF" | "USDT";
        description: string;
      }> = [];
      for (let purchaseIndex = 0; purchaseIndex < quantity; purchaseIndex += 1) {
        referralChain.forEach((sponsor, index) => {
          const sourceCommissionCents = Math.round(unitPriceCents * commissionRates[index]);
          const sponsorCurrency = getMarketCurrency(getCustomerMarket(sponsor.country));
          if (productCurrency !== "USDT" || sponsorCurrency !== "USDT") {
            throw new Error("Les commissions ne peuvent être calculées que sur des achats et comptes en USDT.");
          }
          const commissionCents = sourceCommissionCents;
          const commissionAmount = (commissionCents / 100).toFixed(2);
          const priorTotal = commissionTotals.get(sponsor.id);
          commissionTotals.set(sponsor.id, {
            currency: sponsorCurrency,
            cents: (priorTotal?.cents || 0) + commissionCents,
          });
          commissionRows.push({
            userId: sponsor.id,
            fromUserId: userId,
            level: index + 1,
            amount: commissionAmount,
            currency: sponsorCurrency,
            productId,
          });
          commissionTransactions.push({
            userId: sponsor.id,
            type: "commission",
            amount: commissionAmount,
            currency: sponsorCurrency,
            description: index === 0
              ? `Commission niveau 1 de ${user.fullName}`
              : `Commission niveau ${index + 1}`,
          });
        });
      }

      if (commissionRows.length > 0) {
        await tx.insert(referralCommissions).values(commissionRows);
        await tx.insert(transactions).values(commissionTransactions);
      }
      for (const [sponsorId, { currency, cents }] of Array.from(commissionTotals.entries())) {
        await tx.update(users)
          .set({
            ...(currency === "USDT"
              ? { totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric + ${(cents / 100).toFixed(2)}::numeric)::numeric(15, 8)` }
              : { totalEarnings: sql`(COALESCE(${users.totalEarnings}, 0)::numeric + ${(cents / 100).toFixed(2)}::numeric)::numeric(15, 2)` }),
          })
          .where(eq(users.id, sponsorId));
      }

      const purchaseDate = new Date();
      const purchases = await tx.insert(userProducts)
        .values(Array.from({ length: quantity }, () => ({
          userId,
          productId,
          productSnapshot: { ...product, earningsMode: "daily_collectible_24h" as const },
          daysRemaining: product.cycleDays,
          assignedByAdmin: false,
          lastEarningDate: purchaseDate,
          totalEarned: "0",
          pendingEarnings: "0",
          earningsPaidAt: null,
          isActive: product.cycleDays > 0,
          vipLevelAwarded: null,
        })))
        .returning();

      return {
        product,
        purchases,
        totalAmount: (totalPriceCents / 100).toFixed(2),
      };
    });
  }

  async purchaseProduct(userId: number, productId: number, assignedByAdmin = false): Promise<UserProduct> {
    const product = await this.getProduct(productId);
    if (!product) throw new Error("Produit non trouvé");

    const user = await this.getUser(userId);
    if (!user) throw new Error("Utilisateur non trouvé");

    const isPaidUserPurchase = !product.isFree && !assignedByAdmin;

    if (!product.isFree && !assignedByAdmin) {
      const parsedDepositBalance = Number.parseFloat(user.balance || "0");
      const parsedEarningsBalance = Number.parseFloat(user.totalEarnings || "0");
      const depositBalance = Number.isFinite(parsedDepositBalance) ? Math.max(0, parsedDepositBalance) : 0;
      const earningsBalance = Number.isFinite(parsedEarningsBalance) ? Math.max(0, parsedEarningsBalance) : 0;
      const productPrice = Number.parseFloat(product.price as string);
      const availableBalance = depositBalance + earningsBalance;
      if (!Number.isFinite(productPrice) || availableBalance < productPrice) {
        throw new Error("Solde insuffisant");
      }

      // Product purchases use the deposit balance first, then the earnings
      // balance for any remaining amount.
      const depositDebit = Math.min(depositBalance, productPrice);
      const earningsDebit = productPrice - depositDebit;
      
      await this.updateUser(userId, { 
        balance: (depositBalance - depositDebit).toFixed(2),
        totalEarnings: (earningsBalance - earningsDebit).toFixed(2),
        hasActiveProduct: true,
      });

      await this.createTransaction({
        userId,
        type: "purchase",
        amount: (-productPrice).toString(),
        description: `Achat ${product.name}`,
      });

      // Pay configured referral commissions on every paid purchase.
      if (isPaidUserPurchase) {
        await this.processReferralCommissions(userId, productPrice, productId);
      }

    } else {
      await this.updateUser(userId, { hasActiveProduct: true });
    }

    // Product snapshots preserve payout terms; new user purchases require manual daily collection.
    const [userProduct] = await db.insert(userProducts).values({
      userId,
      productId,
      productSnapshot: assignedByAdmin
        ? product
        : { ...product, earningsMode: "daily_collectible_24h" as const },
      daysRemaining: product.cycleDays,
      assignedByAdmin,
      lastEarningDate: new Date(),
      totalEarned: "0",
      pendingEarnings: "0",
      earningsPaidAt: null,
      isActive: product.cycleDays > 0,
      vipLevelAwarded: null,
    }).returning();

    return userProduct;
  }

  async updateUserProduct(id: number, data: Partial<UserProduct>): Promise<UserProduct> {
    const [updated] = await db.update(userProducts)
      .set(data as any)
      .where(eq(userProducts.id, id))
      .returning();
    return updated;
  }

  async collectUserProductEarnings(
    userId: number,
    userProductId: number,
  ): Promise<{ amount: string; totalEarningsUsdt: string }> {
    const [candidate] = await db.select({
      userProduct: userProducts,
      product: products,
    }).from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(and(
        eq(userProducts.id, userProductId),
        eq(userProducts.userId, userId),
      ))
      .limit(1);

    if (!candidate) {
      throw new ProductEarningsCollectionError("not_found", "Produit acheté introuvable.");
    }
    const candidateSnapshot = (candidate.userProduct.productSnapshot ?? candidate.product) as ProductSnapshot;
    if (
      candidateSnapshot.earningsMode !== "daily_collectible_24h" ||
      candidateSnapshot.currency?.toUpperCase() !== "USDT"
    ) {
      throw new ProductEarningsCollectionError(
        "not_collectible",
        "La collecte manuelle n’est disponible que pour les nouveaux achats.",
      );
    }

    if (candidate.userProduct.isActive && candidate.userProduct.daysRemaining > 0) {
      await this.accrueProductEarnings([candidate]);
    }

    return db.transaction(async (tx) => {
      const [current] = await tx.select()
        .from(userProducts)
        .where(and(
          eq(userProducts.id, userProductId),
          eq(userProducts.userId, userId),
        ))
        .for("update");
      if (!current) {
        throw new ProductEarningsCollectionError("not_found", "Produit acheté introuvable.");
      }
      if (current.earningsPaidAt) {
        throw new ProductEarningsCollectionError("not_ready", "Aucun gain n’est disponible à collecter.");
      }

      const snapshot = (current.productSnapshot ?? candidate.product) as ProductSnapshot;
      if (
        snapshot.earningsMode !== "daily_collectible_24h" ||
        snapshot.currency?.toUpperCase() !== "USDT"
      ) {
        throw new ProductEarningsCollectionError(
          "not_collectible",
          "La collecte manuelle n’est disponible que pour les nouveaux achats.",
        );
      }

      const now = new Date();
      const collectionCooldownMs = 24 * 60 * 60 * 1000;
      const lastCollectedAt = current.lastCollectedAt?.getTime();
      if (
        lastCollectedAt !== undefined &&
        Number.isFinite(lastCollectedAt) &&
        now.getTime() < lastCollectedAt + collectionCooldownMs
      ) {
        throw new ProductEarningsCollectionError(
          "not_ready",
          "La prochaine collecte sera disponible 24 h après la dernière collecte.",
        );
      }

      const amount = Number(current.pendingEarnings || "0");
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new ProductEarningsCollectionError(
          "not_ready",
          "Aucun gain n’est encore disponible. Réessayez après le prochain délai de 24 h.",
        );
      }

      const [user] = await tx.select()
        .from(users)
        .where(eq(users.id, userId))
        .for("update");
      if (!user) {
        throw new ProductEarningsCollectionError("not_found", "Utilisateur introuvable.");
      }

      const currentEarnings = Number(user.totalEarningsUsdt || "0");
      const currentTodayEarnings = Number(user.todayEarningsUsdt || "0");
      if (!Number.isFinite(currentEarnings) || !Number.isFinite(currentTodayEarnings)) {
        throw new Error(`Solde de gains invalide pour l'utilisateur ${userId}`);
      }
      const amountText = amount.toFixed(2);
      const nextBalance = (currentEarnings + amount).toFixed(2);

      await tx.update(users).set({
        totalEarningsUsdt: nextBalance,
        todayEarningsUsdt: (currentTodayEarnings + amount).toFixed(2),
      }).where(eq(users.id, userId));
      await tx.insert(transactions).values({
        userId,
        type: "earning",
        amount: amountText,
        currency: "USDT",
        description: `Collecte des gains — ${snapshot.name}`,
      });
      await tx.update(userProducts).set({
        pendingEarnings: "0",
        lastCollectedAt: now,
        earningsPaidAt: !current.isActive || current.daysRemaining <= 0 ? new Date() : null,
      }).where(eq(userProducts.id, userProductId));

      return { amount: amountText, totalEarningsUsdt: nextBalance };
    });
  }

  async revokeUserProduct(userId: number, userProductId: number): Promise<boolean> {
    // Credit any full 24-hour periods already elapsed before stopping the cycle.
    await this.processEarningsForUser(userId);

    return db.transaction(async (tx) => {
      const [purchase] = await tx.select()
        .from(userProducts)
        .where(and(
          eq(userProducts.id, userProductId),
          eq(userProducts.userId, userId),
        ))
        .for("update");

      if (!purchase) throw new Error("Achat introuvable pour cet utilisateur");
      if (!purchase.isActive) return false;

      await tx.update(userProducts)
        .set({ isActive: false })
        .where(eq(userProducts.id, userProductId));

      const [otherActiveProduct] = await tx.select({ id: userProducts.id })
        .from(userProducts)
        .where(and(
          eq(userProducts.userId, userId),
          eq(userProducts.isActive, true),
        ))
        .limit(1);

      await tx.update(users)
        .set({ hasActiveProduct: Boolean(otherActiveProduct) })
        .where(eq(users.id, userId));

      return true;
    });
  }

  async getLegacyProductClosureSummary(): Promise<{ activeCount: number; pendingXof: number }> {
    const rows = await db.select({
      purchase: userProducts,
      product: products,
    }).from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(eq(userProducts.isActive, true));
    const legacyRows = rows.filter(({ purchase, product }) =>
      (purchase.productSnapshot ?? product).currency !== "USDT",
    );
    const pendingXof = legacyRows.reduce((total, { purchase, product }) => {
      const snapshot = purchase.productSnapshot ?? product;
      if (purchase.earningsPaidAt) return total;
      const unpaid = snapshot.collectAtEnd
        ? Number(purchase.totalEarned || 0)
        : Number(purchase.pendingEarnings || 0);
      return total + (Number.isFinite(unpaid) ? Math.max(0, unpaid) : 0);
    }, 0);
    return { activeCount: legacyRows.length, pendingXof: Number(pendingXof.toFixed(2)) };
  }

  async closeLegacyPurchasedProducts(): Promise<{ closedCount: number; pendingXof: number }> {
    return db.transaction(async (tx) => {
      const activeRows = await tx.select({
        purchase: userProducts,
        product: products,
      }).from(userProducts)
        .innerJoin(products, eq(userProducts.productId, products.id))
        .where(eq(userProducts.isActive, true))
        .for("update");

      const legacyRows = activeRows.filter(({ purchase, product }) => {
        const snapshot = purchase.productSnapshot ?? product;
        return snapshot.currency !== "USDT";
      });
      const ids = legacyRows.map(({ purchase }) => purchase.id);
      const affectedUserIds = Array.from(new Set(legacyRows.map(({ purchase }) => purchase.userId)));
      const pendingXof = legacyRows.reduce((total, { purchase, product }) => {
        const snapshot = purchase.productSnapshot ?? product;
        if (purchase.earningsPaidAt) return total;
        const unpaid = snapshot.collectAtEnd
          ? Number(purchase.totalEarned || 0)
          : Number(purchase.pendingEarnings || 0);
        return total + (Number.isFinite(unpaid) ? Math.max(0, unpaid) : 0);
      }, 0);

      if (ids.length > 0) {
        await tx.update(userProducts)
          .set({ isActive: false, daysRemaining: 0 })
          .where(inArray(userProducts.id, ids));
      }
      for (const userId of affectedUserIds) {
        const [remaining] = await tx.select({ id: userProducts.id })
          .from(userProducts)
          .where(and(eq(userProducts.userId, userId), eq(userProducts.isActive, true)))
          .limit(1);
        await tx.update(users)
          .set({ hasActiveProduct: Boolean(remaining) })
          .where(eq(users.id, userId));
      }

      return { closedCount: ids.length, pendingXof: Number(pendingXof.toFixed(2)) };
    });
  }

  async getLegacyCurrencySummary(userId: number): Promise<{
    depositXof: string;
    earningsXof: string;
    todayEarningsXof: string;
    unpaidProductEarningsXof: string;
    migratedAt: Date | null;
    depositCreditUsdt: string | null;
    earningsCreditUsdt: string | null;
  }> {
    const user = await this.getUser(userId);
    if (!user) throw new Error("Utilisateur introuvable");
    const rows = await db.select({
      purchase: userProducts,
      product: products,
    }).from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(eq(userProducts.userId, userId));
    const unpaidProductEarningsXof = rows.reduce((total, { purchase, product }) => {
      const snapshot = purchase.productSnapshot ?? product;
      if (snapshot.currency === "USDT" || purchase.earningsPaidAt) return total;
      const unpaid = snapshot.collectAtEnd
        ? Number(purchase.totalEarned || 0)
        : Number(purchase.pendingEarnings || 0);
      return total + (Number.isFinite(unpaid) ? Math.max(0, unpaid) : 0);
    }, 0);

    return {
      depositXof: user.balance,
      earningsXof: user.totalEarnings,
      todayEarningsXof: user.todayEarnings,
      unpaidProductEarningsXof: unpaidProductEarningsXof.toFixed(2),
      migratedAt: user.legacyCurrencyMigratedAt ?? null,
      depositCreditUsdt: user.legacyDepositCreditUsdt ?? null,
      earningsCreditUsdt: user.legacyEarningsCreditUsdt ?? null,
    };
  }

  async applyLegacyUsdtCredit(
    userId: number,
    adminId: number,
    depositCreditUsdt: string,
    earningsCreditUsdt: string,
  ): Promise<{ depositXof: string; earningsXof: string; unpaidProductEarningsXof: string }> {
    const isUsdtAmount = (value: string) => /^\d+(?:\.\d{1,8})?$/.test(value)
      && Number.isFinite(Number(value))
      && Number(value) >= 0
      && Number(value) <= 1_000_000_000;
    if (!isUsdtAmount(depositCreditUsdt) || !isUsdtAmount(earningsCreditUsdt)) {
      throw new Error("Saisissez deux montants USDT valides, positifs ou nuls, avec 8 décimales maximum.");
    }

    return db.transaction(async (tx) => {
      const [user] = await tx.select().from(users)
        .where(eq(users.id, userId))
        .for("update");
      if (!user) throw new Error("Utilisateur introuvable");
      if (user.legacyCurrencyMigratedAt) {
        throw new Error("Le crédit manuel de ce compte a déjà été appliqué.");
      }

      const rows = await tx.select({
        purchase: userProducts,
        product: products,
      }).from(userProducts)
        .innerJoin(products, eq(userProducts.productId, products.id))
        .where(eq(userProducts.userId, userId))
        .for("update");
      const legacyRows = rows.filter(({ purchase, product }) =>
        (purchase.productSnapshot ?? product).currency !== "USDT",
      );
      const unpaidProductEarningsXof = legacyRows.reduce((total, { purchase, product }) => {
        const snapshot = purchase.productSnapshot ?? product;
        if (purchase.earningsPaidAt) return total;
        const unpaid = snapshot.collectAtEnd
          ? Number(purchase.totalEarned || 0)
          : Number(purchase.pendingEarnings || 0);
        return total + (Number.isFinite(unpaid) ? Math.max(0, unpaid) : 0);
      }, 0);
      const legacyIds = legacyRows.map(({ purchase }) => purchase.id);

      const depositXof = user.balance;
      const earningsXof = user.totalEarnings;
      const depositCredit = Number(depositCreditUsdt);
      const earningsCredit = Number(earningsCreditUsdt);
      const migratedAt = new Date();

      await tx.update(users).set({
        balance: "0",
        totalEarnings: "0",
        todayEarnings: "0",
        balanceUsdt: sql`(COALESCE(${users.balanceUsdt}, 0)::numeric + ${depositCreditUsdt}::numeric)::numeric(15, 8)`,
        totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric + ${earningsCreditUsdt}::numeric)::numeric(15, 8)`,
        todayEarningsUsdt: "0",
        legacyCurrencyMigratedAt: migratedAt,
        legacyCurrencyMigratedBy: adminId,
        legacyDepositCreditUsdt: depositCreditUsdt,
        legacyEarningsCreditUsdt: earningsCreditUsdt,
      }).where(eq(users.id, userId));

      if (legacyIds.length > 0) {
        await tx.update(userProducts).set({
          isActive: false,
          daysRemaining: 0,
          totalEarned: "0",
          pendingEarnings: "0",
          earningsPaidAt: migratedAt,
        }).where(inArray(userProducts.id, legacyIds));
      }
      const [remainingProduct] = await tx.select({ id: userProducts.id })
        .from(userProducts)
        .where(and(eq(userProducts.userId, userId), eq(userProducts.isActive, true)))
        .limit(1);
      await tx.update(users).set({ hasActiveProduct: Boolean(remainingProduct) })
        .where(eq(users.id, userId));

      if (depositCredit > 0) {
        await tx.insert(transactions).values({
          userId,
          type: "manual_usdt_migration",
          amount: depositCredit.toFixed(2),
          amountUsdt: depositCreditUsdt,
          currency: "USDT",
          description: "Crédit USDT manuel de l’ancien solde de dépôt",
        });
      }
      if (earningsCredit > 0) {
        await tx.insert(transactions).values({
          userId,
          type: "manual_usdt_migration",
          amount: earningsCredit.toFixed(2),
          amountUsdt: earningsCreditUsdt,
          currency: "USDT",
          description: "Crédit USDT manuel des anciens gains",
        });
      }

      return {
        depositXof,
        earningsXof,
        unpaidProductEarningsXof: unpaidProductEarningsXof.toFixed(2),
      };
    });
  }

  async processReferralCommissions(userId: number, amount: number, productId: number): Promise<void> {
    const user = await this.getUser(userId);
    if (!user || !user.referredBy) return;

    const settings = await this.getSettings();
    const commissionRates = getReferralCommissionRates(settings);

    let referrerCode: string | null | undefined = user.referredBy;
    for (let level = 1; level <= commissionRates.length && referrerCode; level++) {
      const referrer = await this.getUserByReferralCode(referrerCode);
      if (!referrer) break;

      const commission = amount * commissionRates[level - 1];
      await this.updateUser(referrer.id, {
        totalEarnings: (parseFloat(referrer.totalEarnings) + commission).toFixed(2),
      });
      await this.createReferralCommission({
        userId: referrer.id,
        fromUserId: userId,
        level,
        amount: commission.toFixed(2),
        productId,
      });
      await this.createTransaction({
        userId: referrer.id,
        type: "commission",
        amount: commission.toFixed(2),
        description: level === 1
          ? `Commission niveau 1 de ${user.fullName}`
          : `Commission niveau ${level}`,
      });

      referrerCode = referrer.referredBy;
    }
  }

  private async accrueProductEarnings(
    productRows: Array<{ userProduct: UserProduct; product: Product }>,
  ): Promise<void> {
    const dayInMilliseconds = 24 * 60 * 60 * 1000;

    for (const { userProduct } of productRows) {
      try {
        await db.transaction(async (tx) => {
          const [current] = await tx.select()
            .from(userProducts)
            .where(eq(userProducts.id, userProduct.id))
            .for("update");
          if (
            !current ||
            !current.isActive ||
            current.daysRemaining <= 0 ||
            current.earningsPaidAt
          ) return;

          const [currentProduct] = await tx.select()
            .from(products)
            .where(eq(products.id, current.productId));
          if (!currentProduct) throw new Error(`Produit introuvable pour l'achat ${current.id}`);
          const originalProduct: ProductSnapshot = current.productSnapshot ?? currentProduct;
          if (current.productSnapshot?.currency?.toUpperCase() !== "USDT") return;

          const purchaseDate = new Date(current.purchaseDate);
          const lastEarning = current.lastEarningDate
            ? new Date(current.lastEarningDate)
            : purchaseDate;
          const now = new Date();
          if (!Number.isFinite(purchaseDate.getTime()) || !Number.isFinite(lastEarning.getTime())) {
            throw new Error(`Date de cycle invalide pour l'achat ${current.id}`);
          }

          const cyclesSinceLastEarning = Math.max(
            0,
            Math.floor((now.getTime() - lastEarning.getTime()) / dayInMilliseconds),
          );
          const cyclesToAccrue = Math.min(cyclesSinceLastEarning, current.daysRemaining);

          const earningsPerCycle = Number(originalProduct.dailyEarnings);
          const previousTotal = Number(current.totalEarned || "0");
          const previousPending = Number(current.pendingEarnings || "0");
          if (
            !Number.isFinite(earningsPerCycle) ||
            earningsPerCycle < 0 ||
            !Number.isFinite(previousTotal) ||
            !Number.isFinite(previousPending)
          ) {
            throw new Error(`Montant de gain invalide pour l'achat ${current.id}`);
          }

          const settlement = calculateProductEarningsSettlement({
            productType: originalProduct.productType ?? currentProduct.productType,
            earningsMode: originalProduct.earningsMode,
            dailyEarnings: earningsPerCycle,
            cyclesToAccrue,
            previousTotal,
            previousPending,
            cycleCompleted: cyclesToAccrue >= current.daysRemaining,
            collectAtEnd: Boolean(originalProduct.collectAtEnd),
          });
          if (cyclesToAccrue < 1 && settlement.payout <= 0) return;

          const newTotal = settlement.totalEarned;
          const newPending = settlement.pendingEarnings;
          const newDaysRemaining = Math.max(0, current.daysRemaining - cyclesToAccrue);
          const completedAt = newDaysRemaining === 0 ? new Date() : null;
          const isManualDailySnapshot = originalProduct.earningsMode === "daily_collectible_24h";
          const newLastEarningDate = cyclesToAccrue > 0
            ? new Date(lastEarning.getTime() + cyclesToAccrue * dayInMilliseconds)
            : lastEarning;
          const payout = settlement.payout;

          if (payout > 0) {
            const [user] = await tx.select()
              .from(users)
              .where(eq(users.id, current.userId))
              .for("update");
            if (!user) throw new Error(`Utilisateur introuvable pour l'achat ${current.id}`);

            const earningCurrency = originalProduct.currency === "USDT" ? "USDT" : "XOF";
            const totalEarnings = Number(earningCurrency === "USDT" ? user.totalEarningsUsdt || "0" : user.totalEarnings || "0");
            const todayEarnings = Number(earningCurrency === "USDT" ? user.todayEarningsUsdt || "0" : user.todayEarnings || "0");
            if (!Number.isFinite(totalEarnings) || !Number.isFinite(todayEarnings)) {
              throw new Error(`Solde de gains invalide pour l'utilisateur ${current.userId}`);
            }

            await tx.update(users).set(earningCurrency === "USDT" ? {
              totalEarningsUsdt: (totalEarnings + payout).toFixed(2),
              todayEarningsUsdt: (todayEarnings + payout).toFixed(2),
            } : {
              totalEarnings: (totalEarnings + payout).toFixed(2),
              todayEarnings: (todayEarnings + payout).toFixed(2),
            }).where(eq(users.id, current.userId));
            await tx.insert(transactions).values({
              userId: current.userId,
              type: "earning",
              amount: payout.toFixed(2),
              currency: earningCurrency,
              description: settlement.isDaily
                ? `Crédit automatique — gains journaliers ${originalProduct.name}`
                : `Crédit automatique — fin du cycle ${originalProduct.name}`,
            });
          }

          await tx.update(userProducts).set({
            lastEarningDate: newLastEarningDate,
            daysRemaining: newDaysRemaining,
            totalEarned: newTotal.toFixed(2),
            pendingEarnings: completedAt && !isManualDailySnapshot ? "0" : newPending.toFixed(2),
            isActive: !completedAt,
            earningsPaidAt: isManualDailySnapshot
              ? completedAt && newPending <= 0 ? completedAt : null
              : completedAt,
          }).where(eq(userProducts.id, current.id));
        });
      } catch (productError) {
        console.error(`processEarnings error for product ${userProduct.id}:`, productError);
      }
    }
  }

  private async settleCompletedProductEarnings(userId?: number): Promise<void> {
    const conditions = [
      sql`${userProducts.daysRemaining} <= 0`,
      isNull(userProducts.earningsPaidAt),
    ];
    if (userId !== undefined) conditions.push(eq(userProducts.userId, userId));

    const completedProducts = (await db.select({
      id: userProducts.id,
      productSnapshot: userProducts.productSnapshot,
    })
      .from(userProducts)
      .where(and(...conditions)))
      .filter(({ productSnapshot }) => productSnapshot?.earningsMode !== "daily_collectible_24h");

    for (const { id } of completedProducts) {
      try {
        await db.transaction(async (tx) => {
          const [current] = await tx.select()
            .from(userProducts)
            .where(eq(userProducts.id, id))
            .for("update");
          if (!current || current.daysRemaining > 0 || current.earningsPaidAt) return;

          const [product] = await tx.select()
            .from(products)
            .where(eq(products.id, current.productId));
          if (!product) throw new Error(`Produit introuvable pour l'achat ${current.id}`);
          const originalProduct: ProductSnapshot = current.productSnapshot ?? product;
          if (current.productSnapshot?.currency?.toUpperCase() !== "USDT") return;

          const isDailySnapshot = originalProduct.earningsMode === "daily_24h";
          const unpaidEarnings = getUnpaidProductEarnings({
            earningsMode: originalProduct.earningsMode,
            previousTotal: Number(current.totalEarned || "0"),
            previousPending: Number(current.pendingEarnings || "0"),
            collectAtEnd: Boolean(originalProduct.collectAtEnd),
          });
          if (!Number.isFinite(unpaidEarnings) || unpaidEarnings < 0) {
            throw new Error(`Montant de gain invalide pour l'achat ${current.id}`);
          }

          const settledAt = new Date();
          if (unpaidEarnings > 0) {
            const [user] = await tx.select()
              .from(users)
              .where(eq(users.id, current.userId))
              .for("update");
            if (!user) throw new Error(`Utilisateur introuvable pour l'achat ${current.id}`);

            const earningCurrency = originalProduct.currency === "USDT" ? "USDT" : "XOF";
            const totalEarnings = Number(earningCurrency === "USDT" ? user.totalEarningsUsdt || "0" : user.totalEarnings || "0");
            const todayEarnings = Number(earningCurrency === "USDT" ? user.todayEarningsUsdt || "0" : user.todayEarnings || "0");
            if (!Number.isFinite(totalEarnings) || !Number.isFinite(todayEarnings)) {
              throw new Error(`Solde de gains invalide pour l'utilisateur ${current.userId}`);
            }

            await tx.update(users).set(earningCurrency === "USDT" ? {
              totalEarningsUsdt: (totalEarnings + unpaidEarnings).toFixed(2),
              todayEarningsUsdt: (todayEarnings + unpaidEarnings).toFixed(2),
            } : {
              totalEarnings: (totalEarnings + unpaidEarnings).toFixed(2),
              todayEarnings: (todayEarnings + unpaidEarnings).toFixed(2),
            }).where(eq(users.id, current.userId));
            await tx.insert(transactions).values({
              userId: current.userId,
              type: "earning",
              amount: unpaidEarnings.toFixed(2),
              currency: earningCurrency,
              description: isDailySnapshot
                ? `Crédit automatique — gains journaliers ${originalProduct.name}`
                : `Crédit automatique — fin du cycle ${originalProduct.name}`,
            });
          }

          await tx.update(userProducts).set({
            isActive: false,
            pendingEarnings: "0",
            earningsPaidAt: settledAt,
          }).where(eq(userProducts.id, current.id));
        });
      } catch (productError) {
        console.error(`settleCompletedProductEarnings error for product ${id}:`, productError);
      }
    }
  }

  async processEarnings(): Promise<void> {
    const activeProducts = await db.select({
      userProduct: userProducts,
      product: products,
    }).from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(and(
        eq(userProducts.isActive, true),
        sql`${userProducts.daysRemaining} > 0`,
        isNull(userProducts.earningsPaidAt),
      ));

    await this.accrueProductEarnings(activeProducts);
    await this.settleCompletedProductEarnings();
  }

  async processEarningsForUser(userId: number): Promise<void> {
    const activeProducts = await db.select({
      userProduct: userProducts,
      product: products,
    }).from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(and(
        eq(userProducts.userId, userId),
        eq(userProducts.isActive, true),
        sql`${userProducts.daysRemaining} > 0`,
        isNull(userProducts.earningsPaidAt),
      ));

    await this.accrueProductEarnings(activeProducts);
    await this.settleCompletedProductEarnings(userId);
  }

  // Deposits
  async createDeposit(data: Partial<Deposit>): Promise<Deposit> {
    const [deposit] = await db.insert(deposits).values(data as any).returning();
    return deposit;
  }

  async createShareReport(data: Partial<ShareReport>): Promise<ShareReport> {
    const [shareReport] = await db.insert(shareReports).values(data as any).returning();
    return shareReport;
  }

  async getShareReports(status?: string): Promise<(ShareReport & { user: ShareReportUser })[]> {
    let query = db.select({
      shareReport: shareReports,
      user: {
        id: users.id,
        fullName: users.fullName,
        phone: users.phone,
        country: users.country,
      },
    }).from(shareReports)
      .innerJoin(users, eq(shareReports.userId, users.id))
      .orderBy(desc(shareReports.createdAt));

    if (status && status !== "all") {
      query = query.where(eq(shareReports.status, status)) as any;
    }

    const results = await query;
    return results.map((result) => ({
      ...result.shareReport,
      user: decodeStoredUser(result.user),
    }));
  }

  async updateShareReport(id: number, data: Partial<ShareReport>): Promise<ShareReport> {
    const [shareReport] = await db.update(shareReports).set(data).where(eq(shareReports.id, id)).returning();
    return shareReport;
  }

  async createWithdrawalProof(data: {
    userId: number;
    proofImage: string;
    proofImage2?: string | null;
    message: string;
  }): Promise<WithdrawalProof> {
    const [proof] = await db.insert(withdrawalProofs).values(data).returning();
    return proof;
  }

  async getWithdrawalProofs(
    status?: WithdrawalProofStatus | "all",
    limit = 100,
  ): Promise<(WithdrawalProof & { user: WithdrawalProofUser })[]> {
    let query = db.select({
      proof: withdrawalProofs,
      user: {
        id: users.id,
        fullName: users.fullName,
        phone: users.phone,
        country: users.country,
      },
    }).from(withdrawalProofs)
      .innerJoin(users, eq(withdrawalProofs.userId, users.id));

    if (status && status !== "all") {
      query = query.where(eq(withdrawalProofs.status, status)) as any;
    }

    const results = await query
      .orderBy(desc(withdrawalProofs.createdAt))
      .limit(Math.min(Math.max(Math.floor(limit), 1), 500));

    return results.map((result) => ({
      ...result.proof,
      user: decodeStoredUser(result.user),
    }));
  }

  async getWithdrawalProof(id: number): Promise<(WithdrawalProof & { user: WithdrawalProofUser }) | undefined> {
    const [result] = await db.select({
      proof: withdrawalProofs,
      user: {
        id: users.id,
        fullName: users.fullName,
        phone: users.phone,
        country: users.country,
      },
    }).from(withdrawalProofs)
      .innerJoin(users, eq(withdrawalProofs.userId, users.id))
      .where(eq(withdrawalProofs.id, id))
      .limit(1);

    return result ? {
      ...result.proof,
      user: decodeStoredUser(result.user),
    } : undefined;
  }

  async deleteWithdrawalProof(
    id: number,
    deletedBy: number,
  ): Promise<{
    id: number;
    userId: number;
    status: WithdrawalProofStatus;
    shareBonusXof: number;
  } | undefined> {
    return db.transaction(async (tx) => {
      const [proof] = await tx.delete(withdrawalProofs)
        .where(eq(withdrawalProofs.id, id))
        .returning({
          id: withdrawalProofs.id,
          userId: withdrawalProofs.userId,
          status: withdrawalProofs.status,
          shareBonusXof: withdrawalProofs.shareBonusXof,
        });
      if (!proof) return undefined;

      await tx.insert(adminAuditLog).values({
        adminId: deletedBy,
        action: "delete_withdrawal_proof",
        targetUserId: proof.userId,
        details: `Preuve de retrait ${proof.id} supprimée (statut ${proof.status}); aucun ajustement du solde ni de l’historique financier`,
      });

      return proof;
    });
  }

  async approvePendingWithdrawalProof(
    id: number,
    data: { shareBonusUsdt: string; displayAmountUsdt: string; processedAt: Date; processedBy: number },
  ): Promise<WithdrawalProof | undefined> {
    return db.transaction(async (tx) => {
      const [proof] = await tx.update(withdrawalProofs)
        .set({ ...data, status: "approved" })
        .where(and(eq(withdrawalProofs.id, id), eq(withdrawalProofs.status, "pending")))
        .returning();
      if (!proof) return undefined;

      let bonusDetails = "aucune prime de partage";
      const bonusAmount = Number(proof.shareBonusUsdt || "0");
      if (bonusAmount > 0) {
        const [user] = await tx.select({ id: users.id })
          .from(users)
          .where(eq(users.id, proof.userId))
          .for("update");
        if (!user) throw new Error("Utilisateur introuvable pour créditer la prime de partage.");
        const [creditedUser] = await tx.update(users)
          .set({ totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric + ${proof.shareBonusUsdt}::numeric)::numeric(15, 8)` })
          .where(eq(users.id, proof.userId))
          .returning({ id: users.id });
        if (!creditedUser) {
          throw new Error("Impossible de créditer la prime de partage au compte du membre");
        }

        await tx.insert(transactions).values({
          userId: proof.userId,
          type: "withdrawal_proof_bonus",
          amount: proof.shareBonusUsdt,
          currency: "USDT",
          description: `Prime de partage de preuve de retrait #${proof.id}`,
        });
        bonusDetails = `prime de partage ${proof.shareBonusUsdt} USDT créditée au solde des gains`;
      }

      const displayDetails = Number(proof.displayAmountUsdt) > 0
        ? `montant indicatif ${proof.displayAmountUsdt} USDT affiché publiquement sans crédit`
        : "aucun montant indicatif affiché";
      await tx.insert(adminAuditLog).values({
        adminId: data.processedBy,
        action: "approve_withdrawal_proof",
        targetUserId: proof.userId,
        details: `Preuve de retrait ${proof.id} approuvée; ${bonusDetails}; ${displayDetails}`,
      });

      return proof;
    });
  }

  async reviewPendingWithdrawalProof(
    id: number,
    data: Pick<WithdrawalProof, "status" | "shareBonusUsdt" | "displayAmountUsdt" | "processedAt" | "processedBy">,
  ): Promise<WithdrawalProof | undefined> {
    const [proof] = await db.update(withdrawalProofs)
      .set(data)
      .where(and(eq(withdrawalProofs.id, id), eq(withdrawalProofs.status, "pending")))
      .returning();
    return proof;
  }

  async getSupportChatMessages(userId: number): Promise<SupportChatMessage[]> {
    return db.select()
      .from(supportChatMessages)
      .where(eq(supportChatMessages.userId, userId))
      .orderBy(asc(supportChatMessages.createdAt), asc(supportChatMessages.id));
  }

  async createSupportChatMessage(data: {
    userId: number;
    senderId: number;
    senderRole: SupportChatSenderRole;
    message: string;
    attachmentUrl?: string | null;
    attachmentType?: SupportChatAttachmentType | null;
    attachmentName?: string | null;
  }): Promise<SupportChatMessage> {
    const [message] = await db.insert(supportChatMessages).values(data).returning();
    return message;
  }

  async updateOwnAdminSupportChatMessage(
    userId: number,
    messageId: number,
    adminId: number,
    message: string,
  ): Promise<SupportChatMessage | undefined> {
    const [updatedMessage] = await db.update(supportChatMessages)
      .set({ message })
      .where(and(
        eq(supportChatMessages.userId, userId),
        eq(supportChatMessages.id, messageId),
        eq(supportChatMessages.senderId, adminId),
        eq(supportChatMessages.senderRole, "admin"),
      ))
      .returning();
    return updatedMessage;
  }

  async markSupportChatMessagesRead(userId: number, readerRole: SupportChatSenderRole): Promise<void> {
    const senderRole = readerRole === "admin" ? "user" : "admin";
    await db.update(supportChatMessages)
      .set({ readAt: new Date() })
      .where(and(
        eq(supportChatMessages.userId, userId),
        eq(supportChatMessages.senderRole, senderRole),
        isNull(supportChatMessages.readAt),
      ));
  }

  async getSupportChatConversations(): Promise<SupportChatConversation[]> {
    const result = await pool.query<{
      user_id: number;
      full_name: string;
      phone: string;
      country: string;
      message: string;
      sender_role: SupportChatSenderRole;
      attachment_type: SupportChatAttachmentType | null;
      attachment_name: string | null;
      created_at: Date;
      unread_count: number;
    }>(`
      SELECT
        u.id AS user_id,
        u.full_name,
        u.phone,
        u.country,
        latest.message,
        latest.sender_role,
        latest.attachment_type,
        latest.attachment_name,
        latest.created_at,
        COALESCE(unread.unread_count, 0)::int AS unread_count
      FROM users u
      JOIN LATERAL (
        SELECT message, sender_role, attachment_type, attachment_name, created_at, id
        FROM support_chat_messages
        WHERE user_id = u.id
        ORDER BY created_at DESC, id DESC
        LIMIT 1
      ) latest ON TRUE
      LEFT JOIN LATERAL (
        SELECT COUNT(*) AS unread_count
        FROM support_chat_messages
        WHERE user_id = u.id
          AND sender_role = 'user'
          AND read_at IS NULL
      ) unread ON TRUE
      ORDER BY latest.created_at DESC, latest.id DESC
    `);

    return result.rows.map((row) => ({
      user: {
        ...decodeCustomerDataFields({
          fullName: row.full_name,
          phone: row.phone,
        }),
        id: row.user_id,
        country: row.country,
      },
      lastMessage: {
        message: row.message,
        senderRole: row.sender_role,
        attachmentType: row.attachment_type,
        attachmentName: row.attachment_name,
        createdAt: row.created_at,
      },
      unreadCount: Number(row.unread_count),
    }));
  }

  async getSupportChatAttachmentUserId(attachmentUrl: string): Promise<number | undefined> {
    const [message] = await db.select({ userId: supportChatMessages.userId })
      .from(supportChatMessages)
      .where(eq(supportChatMessages.attachmentUrl, attachmentUrl))
      .limit(1);
    return message?.userId;
  }

  async getDeposit(id: number): Promise<Deposit | undefined> {
    const [deposit] = await db.select().from(deposits).where(eq(deposits.id, id));
    return deposit;
  }

  async getDepositByReference(reference: string): Promise<Deposit | undefined> {
    const [deposit] = await db.select().from(deposits).where(eq(deposits.reference, reference));
    return deposit;
  }

  async getDeposits(status?: string): Promise<(Deposit & { user: User })[]> {
    let query = db.select({
      deposit: deposits,
      user: users,
    }).from(deposits)
      .innerJoin(users, eq(deposits.userId, users.id))
      .orderBy(desc(deposits.createdAt));
    
    if (status && status !== "all") {
      query = query.where(eq(deposits.status, status)) as any;
    }
    
    const result = await query;
    return result.map(r => ({
      ...r.deposit,
      user: decodeStoredUser(r.user),
    }));
  }

  async getUserDeposits(userId: number): Promise<Deposit[]> {
    return await db.select().from(deposits).where(eq(deposits.userId, userId)).orderBy(desc(deposits.createdAt));
  }

  async updateDeposit(id: number, data: Partial<Deposit>): Promise<Deposit> {
    const [deposit] = await db.update(deposits).set(data).where(eq(deposits.id, id)).returning();
    return deposit;
  }

  async approveManualDepositExactlyOnce(
    id: number,
    processedBy: number,
  ): Promise<{ deposit?: Deposit; credited: boolean }> {
    return db.transaction(async (tx) => {
      const [deposit] = await tx
        .update(deposits)
        .set({
          status: "approved",
          processedAt: new Date(),
          processedBy,
        })
        .where(
          and(
            eq(deposits.id, id),
            inArray(deposits.status, ["pending", "processing"]),
            sql`LOWER(${deposits.paymentMethod}) NOT LIKE 'nowpayments%'`,
          ),
        )
        .returning();

      if (!deposit) {
        const [existing] = await tx.select().from(deposits).where(eq(deposits.id, id));
        return { deposit: existing, credited: false };
      }

      const [creditedUser] = await tx
        .update(users)
        .set({
          balance: sql`(${users.balance}::numeric + ${deposit.amount})::numeric(15, 2)`,
          hasDeposited: true,
        })
        .where(eq(users.id, deposit.userId))
        .returning({ id: users.id });

      if (!creditedUser) {
        throw new Error("Utilisateur du dépôt introuvable");
      }

      await tx.insert(transactions).values({
        userId: deposit.userId,
        type: "deposit",
        amount: deposit.amount.toString(),
        description: deposit.paymentMethod === "Deposit issue"
          ? "Réclamation de dépôt approuvée"
          : "Dépôt validé",
      });

      return { deposit, credited: true };
    });
  }

  async approveCryptoDepositManuallyExactlyOnce(
    id: number,
    processedBy: number,
    transactionReference: string,
    creditAmountUsdt?: string,
  ): Promise<{ deposit?: Deposit; credited: boolean }> {
    return db.transaction(async (tx) => {
      const normalizedCreditAmount = creditAmountUsdt == null
        ? null
        : Number(creditAmountUsdt);
      if (
        normalizedCreditAmount !== null &&
        (!Number.isFinite(normalizedCreditAmount) || normalizedCreditAmount <= 0 || normalizedCreditAmount > 1_000_000)
      ) {
        throw new Error("Montant USDT converti invalide pour la validation manuelle.");
      }
      const normalizedCreditAmountText = normalizedCreditAmount === null
        ? null
        : normalizedCreditAmount.toFixed(8);
      const [deposit] = await tx
        .update(deposits)
        .set({
          status: "approved",
          processedAt: new Date(),
          processedBy,
          manualApprovalReference: transactionReference,
          ...(normalizedCreditAmountText ? { amountUsdt: normalizedCreditAmountText } : {}),
        })
        .where(
          and(
            eq(deposits.id, id),
            eq(deposits.currency, "USDT"),
            sql`LOWER(${deposits.paymentMethod}) LIKE 'nowpayments%'`,
            inArray(deposits.status, ["pending", "processing", "review"]),
            isNull(deposits.manualApprovalReference),
          ),
        )
        .returning();

      if (!deposit) {
        const [existing] = await tx.select().from(deposits).where(eq(deposits.id, id));
        return { deposit: existing, credited: false };
      }

      const amountUsdt = String(normalizedCreditAmountText ?? deposit.amountUsdt ?? "").trim();
      const numericAmount = Number(amountUsdt);
      if (
        !/^\d+(?:\.\d{1,8})?$/.test(amountUsdt) ||
        !Number.isFinite(numericAmount) ||
        numericAmount <= 0
      ) {
        throw new Error("Montant USDT invalide pour la validation manuelle du dépôt.");
      }

      const [creditedUser] = await tx
        .update(users)
        .set({
          balanceUsdt: sql`(COALESCE(${users.balanceUsdt}, 0)::numeric + ${amountUsdt}::numeric)::numeric(15, 8)`,
          hasDeposited: true,
        })
        .where(eq(users.id, deposit.userId))
        .returning({ id: users.id });

      if (!creditedUser) {
        throw new Error("Utilisateur du dépôt introuvable");
      }

      await tx.insert(transactions).values({
        userId: deposit.userId,
        type: "deposit",
        amount: amountUsdt,
        amountUsdt,
        currency: "USDT",
        description: "Dépôt crypto validé manuellement par l’administration",
      });

      return { deposit, credited: true };
    });
  }

  /**
   * Credits a NOWPayments deposit exactly once.
   *
   * IPN deliveries can be retried or delivered concurrently. The conditional
   * pending → approved transition acts as the idempotency lock; only the
   * request that wins it can increment the user's balance and create a
   * transaction record.
   */
  async approveNowPaymentsDeposit(
    reference: string,
    creditAmountUsdt: string,
  ): Promise<{ deposit?: Deposit; credited: boolean }> {
    return this.processNowPaymentsDeposit({
      reference,
      action: "credit",
      gatewayStatus: "FINISHED",
      creditAmountUsdt,
    });
  }

  async processNowPaymentsDeposit(input: {
    reference: string;
    action: "tracking" | "review" | "credit";
    gatewayStatus?: string | null;
    actuallyPaid?: string | null;
    payCurrency?: string | null;
    outcomeAmount?: string | null;
    outcomeCurrency?: string | null;
    creditAmountUsdt?: string | null;
    error?: string | null;
  }): Promise<{ deposit?: Deposit; credited: boolean }> {
    return db.transaction(async (tx) => {
      const parsedCreditAmount = input.creditAmountUsdt == null
        ? null
        : Number(input.creditAmountUsdt);
      if (
        parsedCreditAmount !== null &&
        (!Number.isFinite(parsedCreditAmount) || parsedCreditAmount <= 0 || parsedCreditAmount > 1_000_000)
      ) {
        throw new Error("Montant USDT converti invalide pour un dépôt NOWPayments.");
      }
      const normalizedCreditAmount = parsedCreditAmount === null
        ? null
        : parsedCreditAmount.toFixed(8);
      if (input.action === "credit" && !normalizedCreditAmount) {
        throw new Error("Le montant réellement créditable doit être confirmé par NOWPayments.");
      }
      const metadata = {
        nowPaymentsStatus: input.gatewayStatus || null,
        nowPaymentsActuallyPaid: input.actuallyPaid || null,
        nowPaymentsOutcomeAmount: input.outcomeAmount || null,
        nowPaymentsOutcomeCurrency: input.outcomeCurrency || null,
        nowPaymentsError: input.error || null,
      };
      const eligibleStatuses = inArray(deposits.status, [
        "pending",
        "processing",
        "review",
      ]);

      if (input.action !== "credit") {
        const [updated] = await tx
          .update(deposits)
          .set({
            ...metadata,
            ...(input.action === "review" ? { status: "review" } : {}),
          })
          .where(
            and(eq(deposits.reference, input.reference), eligibleStatuses),
          )
          .returning();

        if (updated) return { deposit: updated, credited: false };
        const [existing] = await tx
          .select()
          .from(deposits)
          .where(eq(deposits.reference, input.reference));
        return { deposit: existing, credited: false };
      }

      const [deposit] = await tx
        .update(deposits)
        .set({
          ...metadata,
          amountUsdt: normalizedCreditAmount!,
          status: "approved",
          processedAt: new Date(),
        })
        .where(
          and(
            eq(deposits.reference, input.reference),
            eligibleStatuses,
          ),
        )
        .returning();

      if (!deposit) {
        const [existing] = await tx
          .select()
          .from(deposits)
          .where(eq(deposits.reference, input.reference));
        return { deposit: existing, credited: false };
      }

      const isUsdtDeposit = deposit.currency.toUpperCase() === "USDT";
      const creditedAmount = isUsdtDeposit
        ? Number(deposit.amountUsdt)
        : Number(deposit.amount);
      if (!Number.isFinite(creditedAmount) || creditedAmount <= 0) {
        throw new Error(`Montant à créditer invalide pour le dépôt ${deposit.id}`);
      }

      await tx.update(users).set(isUsdtDeposit ? {
        balanceUsdt: sql`(COALESCE(${users.balanceUsdt}, 0)::numeric + ${creditedAmount})::numeric(15, 8)`,
        hasDeposited: true,
      } : {
        balance: sql`(${users.balance}::numeric + ${creditedAmount})::numeric(15, 2)`,
        hasDeposited: true,
      }).where(eq(users.id, deposit.userId));

      await tx.insert(transactions).values({
        userId: deposit.userId,
        type: "deposit",
        amount: creditedAmount.toString(),
        currency: isUsdtDeposit ? "USDT" : "XOF",
        description: `Dépôt crypto confirmé — ${deposit.channelName || "NOWPayments"}`,
      });

      return { deposit, credited: true };
    });
  }

  /* ── WestPay helpers ──────────────────────────────────────── */

  async findProcessingWestpayDeposit(
    amount: number,
    payerPhone: string | null,
    _country: string,
  ): Promise<Deposit | null> {
    const candidates = await db
      .select()
      .from(deposits)
      .where(
        and(
          eq(deposits.status, "processing"),
          eq(deposits.paymentMethod, "WestPay"),
          sql`${deposits.amount} = ${amount}`,
        ),
      )
      .orderBy(asc(deposits.createdAt));

    if (candidates.length === 0) return null;

    if (payerPhone) {
      const normalized = payerPhone.replace(/^\+/, "");
      const match = candidates.find((d) => {
        const stored = (d.accountNumber || "").replace(/^\+/, "");
        return stored === normalized || normalized.endsWith(stored) || stored.endsWith(normalized);
      });
      if (match) return match;
      // Phone given but no match and multiple candidates → don't guess
      if (candidates.length > 1) return null;
    }

    return candidates[0] ?? null;
  }

  async approveWestpayDeposit(
    depositId: number,
    txId: string,
    payerPhone: string | null,
  ): Promise<void> {
    const deposit = await this.getDeposit(depositId);
    if (!deposit) throw new Error("Deposit not found");

    await this.updateDeposit(depositId, {
      status: "approved",
      processedAt: new Date(),
      reference: txId,
      accountNumber: payerPhone || deposit.accountNumber,
    });

    const user = await this.getUser(deposit.userId);
    if (user) {
      const newBalance = parseFloat(user.balance) + deposit.amount;
      await this.updateUser(user.id, {
        balance: newBalance.toFixed(2),
        hasDeposited: true,
      });
      await this.createTransaction({
        userId: user.id,
        type: "deposit",
        amount: deposit.amount.toString(),
        description: "Dépôt WestPay confirmé",
      });
    }
  }

  async cleanupDepositScreenshots(): Promise<void> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await db.update(deposits)
      .set({ screenshot: null })
      .where(
        and(
          sql`${deposits.screenshot} IS NOT NULL`,
          or(
            and(eq(deposits.status, "approved"), lte(deposits.processedAt, cutoff)),
            and(eq(deposits.status, "rejected"), lte(deposits.processedAt, cutoff)),
          )
        )
      );
  }


  // Withdrawals
  async createWithdrawalRequest(
    data: Partial<Withdrawal>,
    maxPerDay: number,
  ): Promise<WithdrawalRequestCreationResult> {
    const userId = Number(data.userId);
    const currency = data.currency?.toUpperCase() === "USDT" ? "USDT" : "XOF";
    const amount = currency === "XOF" ? Number(data.amount) : 0;
    const amountUsdtMicros = currency === "USDT"
      ? parseUsdtWithdrawalAmount(data.amountUsdt)
      : null;
    const amountUsdt = amountUsdtMicros === null
      ? null
      : formatUsdtWithdrawalAmount(amountUsdtMicros);
    if (
      !Number.isSafeInteger(userId)
      || userId <= 0
      || (currency === "XOF" && (!Number.isSafeInteger(amount) || amount <= 0))
      || (currency === "USDT" && amountUsdt === null)
    ) {
      throw new RangeError("Invalid withdrawal reservation data.");
    }
    if (!Number.isSafeInteger(maxPerDay) || maxPerDay <= 0) {
      throw new RangeError("Invalid daily withdrawal limit.");
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return db.transaction(async (tx) => {
      // Serializing requests on the user's row prevents parallel withdrawals
      // from spending the same earnings balance or passing the daily limit.
      const [user] = await tx
        .select({
          id: users.id,
          totalEarnings: users.totalEarnings,
          totalEarningsUsdt: users.totalEarningsUsdt,
          isWithdrawalBlocked: users.isWithdrawalBlocked,
        })
        .from(users)
        .where(eq(users.id, userId))
        .for("update");
      if (!user) return { status: "user_missing" };
      if (user.isWithdrawalBlocked) return { status: "withdrawal_blocked" };

      const requestedAmount = currency === "USDT" ? Number(amountUsdt) : amount;
      const availableEarnings = Number(
        currency === "USDT" ? user.totalEarningsUsdt || "0" : user.totalEarnings || "0",
      );
      if (!Number.isFinite(availableEarnings) || availableEarnings < requestedAmount) {
        return { status: "insufficient_balance" };
      }

      const [todayCountRow] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(withdrawals)
        .where(and(
          eq(withdrawals.userId, userId),
          gte(withdrawals.createdAt, today),
        ));
      const todayCount = Number(todayCountRow?.count ?? 0);
      if (!Number.isSafeInteger(todayCount) || todayCount >= maxPerDay) {
        return { status: "daily_limit", limit: maxPerDay };
      }

      const [debitedUser] = currency === "USDT"
        ? await tx
            .update(users)
            .set({
              totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric - ${amountUsdt}::numeric)::numeric(15, 8)`,
            })
            .where(and(
              eq(users.id, userId),
              sql`COALESCE(${users.totalEarningsUsdt}, 0)::numeric >= ${amountUsdt}::numeric`,
            ))
            .returning({ id: users.id })
        : await tx
            .update(users)
            .set({ totalEarnings: sql`${users.totalEarnings} - ${amount}` })
            .where(and(
              eq(users.id, userId),
              sql`${users.totalEarnings} >= ${amount}`,
            ))
            .returning({ id: users.id });
      if (!debitedUser) return { status: "insufficient_balance" };

      const [withdrawal] = await tx
        .insert(withdrawals)
        .values({
          ...data,
          userId,
          amount,
          ...(currency === "USDT"
            ? {
                currency: "USDT",
                netAmount: 0,
                fees: 0,
                amountUsdt,
              }
            : { currency: "XOF" }),
        } as any)
        .returning();
      if (!withdrawal) throw new Error("The withdrawal request could not be saved.");

      return { status: "created", withdrawal };
    });
  }

  async getWithdrawals(status?: string): Promise<(Withdrawal & { user: User })[]> {
    let query = db.select({
      withdrawal: withdrawals,
      user: users,
    }).from(withdrawals)
      .innerJoin(users, eq(withdrawals.userId, users.id))
      .orderBy(desc(withdrawals.createdAt));
    
    if (status && status !== "all") {
      query = query.where(eq(withdrawals.status, status)) as any;
    }
    
    const result = await query;
    return result.map(r => ({
      ...r.withdrawal,
      user: decodeStoredUser(r.user),
    }));
  }

  async getUserWithdrawals(userId: number): Promise<Withdrawal[]> {
    return await db.select().from(withdrawals).where(eq(withdrawals.userId, userId)).orderBy(desc(withdrawals.createdAt));
  }

  async updateWithdrawal(id: number, data: Partial<Withdrawal>): Promise<Withdrawal> {
    const [withdrawal] = await db.update(withdrawals).set(data).where(eq(withdrawals.id, id)).returning();
    return withdrawal;
  }

  /**
   * Claims a pending withdrawal before calling the external payout service.
   * This atomic transition prevents parallel admin requests from double-paying.
   */
  async claimWithdrawalForNowPayments(
    id: number,
    processedBy: number,
    externalId: string,
  ): Promise<Withdrawal | undefined> {
    const [withdrawal] = await db
      .update(withdrawals)
      .set({
        status: "processing",
        processedBy,
        nowPaymentsExternalId: externalId,
        nowPaymentsStatus: "CREATING",
        nowPaymentsError: null,
      })
      .where(
        and(
          eq(withdrawals.id, id),
          eq(withdrawals.status, "pending"),
          sql`${withdrawals.nowPaymentsPayoutId} IS NULL`,
        ),
      )
      .returning();
    return withdrawal || undefined;
  }

  /**
   * A payout completion may only win while the withdrawal is non-terminal.
   * Together with refundWithdrawal's equivalent predicate, this keeps delayed
   * or concurrent signed IPNs from reversing a completed/refunded outcome.
   */
  async completeNowPaymentsWithdrawal(
    id: number,
    data: Pick<Partial<Withdrawal>, "nowPaymentsStatus" | "nowPaymentsHash" | "nowPaymentsError">,
  ): Promise<Withdrawal | undefined> {
    const [updated] = await db
      .update(withdrawals)
      .set({
        ...data,
        status: "approved",
        processedAt: new Date(),
      })
      .where(and(
        eq(withdrawals.id, id),
        sql`${withdrawals.status} NOT IN ('approved', 'rejected', 'failed')`,
      ))
      .returning();
    if (updated) return updated;
    const [existing] = await db.select().from(withdrawals).where(eq(withdrawals.id, id));
    return existing || undefined;
  }

  async trackNowPaymentsWithdrawal(
    id: number,
    status: "pending_2fa" | "processing",
    data: Pick<Partial<Withdrawal>, "nowPaymentsStatus" | "nowPaymentsHash" | "nowPaymentsError">,
  ): Promise<Withdrawal | undefined> {
    const [updated] = await db
      .update(withdrawals)
      .set({
        ...data,
        // A delayed provider "waiting" update can never undo an already
        // submitted admin 2FA verification.
        ...(status === "processing"
          ? { status: sql`CASE WHEN ${withdrawals.status} = 'pending_2fa' THEN ${withdrawals.status} ELSE 'processing' END` }
          : {}),
      })
      .where(and(
        eq(withdrawals.id, id),
        sql`${withdrawals.status} NOT IN ('approved', 'rejected', 'failed')`,
      ))
      .returning();
    if (updated) return updated;
    const [existing] = await db.select().from(withdrawals).where(eq(withdrawals.id, id));
    return existing || undefined;
  }

  /**
   * Applies the admin's successful 2FA verification only if the payout is
   * still awaiting 2FA. A signed terminal IPN that wins the race remains
   * terminal and is never overwritten back to processing.
   */
  async verifyNowPaymentsWithdrawal(
    id: number,
    processedBy: number,
  ): Promise<Withdrawal | undefined> {
    const [updated] = await db
      .update(withdrawals)
      .set({
        status: "processing",
        nowPaymentsStatus: "PROCESSING",
        processedAt: new Date(),
        processedBy,
      })
      .where(and(
        eq(withdrawals.id, id),
        eq(withdrawals.status, "pending_2fa"),
      ))
      .returning();
    return updated || undefined;
  }

  async markNowPaymentsVerificationForReconciliation(
    id: number,
    reason: string,
  ): Promise<Withdrawal | undefined> {
    const [updated] = await db
      .update(withdrawals)
      .set({
        status: "reconciling",
        nowPaymentsStatus: "RECONCILIATION_REQUIRED",
        nowPaymentsError: reason,
      })
      .where(and(
        eq(withdrawals.id, id),
        eq(withdrawals.status, "pending_2fa"),
      ))
      .returning();
    return updated || undefined;
  }

  async getWithdrawalByNowPaymentsPayoutId(payoutId: string): Promise<Withdrawal | undefined> {
    const [withdrawal] = await db
      .select()
      .from(withdrawals)
      .where(eq(withdrawals.nowPaymentsPayoutId, payoutId));
    return withdrawal || undefined;
  }

  async getWithdrawalByNowPaymentsBatchId(batchId: string): Promise<Withdrawal | undefined> {
    const [withdrawal] = await db
      .select()
      .from(withdrawals)
      .where(eq(withdrawals.nowPaymentsBatchId, batchId));
    return withdrawal || undefined;
  }

  async refundWithdrawal(
    id: number,
    status: "rejected" | "failed",
    reason: string,
  ): Promise<Withdrawal | undefined> {
    return db.transaction(async (tx) => {
      const [withdrawal] = await tx
        .update(withdrawals)
        .set({
          status,
          processedAt: new Date(),
          nowPaymentsStatus: status.toUpperCase(),
          nowPaymentsError: reason,
        })
        .where(and(
          eq(withdrawals.id, id),
          sql`${withdrawals.status} NOT IN ('approved', 'rejected', 'failed')`,
        ))
        .returning();

      if (!withdrawal) return undefined;

      const isUsdtWithdrawal = withdrawal.currency?.toUpperCase() === "USDT";
      const [user] = isUsdtWithdrawal
        ? await tx
            .update(users)
            .set({
              totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric + ${withdrawal.amountUsdt || "0"}::numeric)::numeric(15, 8)`,
            })
            .where(eq(users.id, withdrawal.userId))
            .returning({ id: users.id })
        : await tx
            .update(users)
            .set({ totalEarnings: sql`${users.totalEarnings} + ${withdrawal.amount}` })
            .where(eq(users.id, withdrawal.userId))
            .returning({ id: users.id });
      if (user) {
        await tx.insert(transactions).values({
          userId: user.id,
          type: "withdrawal_refund",
          amount: isUsdtWithdrawal ? "0" : withdrawal.amount.toString(),
          ...(isUsdtWithdrawal ? { amountUsdt: withdrawal.amountUsdt || "0" } : {}),
          currency: isUsdtWithdrawal ? "USDT" : "XOF",
          description: `Remboursement du retrait ${withdrawal.id}: ${reason}`,
        });
      }

      return withdrawal;
    });
  }

  async getUserWithdrawalCountToday(userId: number): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(withdrawals)
      .where(and(
        eq(withdrawals.userId, userId),
        gte(withdrawals.createdAt, today)
      ));
    
    return result[0]?.count || 0;
  }

  // Payment Channels
  async getPaymentChannels(): Promise<PaymentChannel[]> {
    return await db.select().from(paymentChannels);
  }

  async getActivePaymentChannels(): Promise<PaymentChannel[]> {
    return await db.select().from(paymentChannels).where(eq(paymentChannels.isActive, true));
  }

  async getPaymentChannel(id: number): Promise<PaymentChannel | undefined> {
    const [channel] = await db.select().from(paymentChannels).where(eq(paymentChannels.id, id));
    return channel || undefined;
  }

  async createPaymentChannel(data: Partial<PaymentChannel>): Promise<PaymentChannel> {
    const [channel] = await db.insert(paymentChannels).values(data as any).returning();
    return channel;
  }

  async updatePaymentChannel(id: number, data: Partial<PaymentChannel>): Promise<PaymentChannel> {
    const [channel] = await db.update(paymentChannels).set({ ...data, modifiedAt: new Date() }).where(eq(paymentChannels.id, id)).returning();
    return channel;
  }

  async deletePaymentChannel(id: number): Promise<void> {
    await db.delete(paymentChannels).where(eq(paymentChannels.id, id));
  }

  // Referrals
  private async getReferralLevels(userId: number, maxLevel: number): Promise<User[][]> {
    const user = await this.getUser(userId);
    const levels: User[][] = [];
    let parentCodes = user ? [user.referralCode] : [];

    for (let level = 1; level <= maxLevel; level++) {
      if (parentCodes.length === 0) {
        levels.push([]);
        continue;
      }
      const referrals = await db.select()
        .from(users)
        .where(inArray(users.referredBy, parentCodes));
      levels.push(referrals.map((referral) => decodeStoredUser(referral)));
      parentCodes = referrals.map((referral) => referral.referralCode);
    }
    return levels;
  }

  async getReferrals(userId: number, level: number): Promise<User[]> {
    if (!Number.isInteger(level) || level < 1 || level > 4) return [];
    const levels = await this.getReferralLevels(userId, level);
    return levels[level - 1] || [];
  }

  async createReferralCommission(data: Partial<ReferralCommission>): Promise<ReferralCommission> {
    const [commission] = await db.insert(referralCommissions).values(data as any).returning();
    return commission;
  }

  async getUserCommissions(userId: number): Promise<number> {
    const result = await db.select({ total: sql<string>`COALESCE(SUM(${referralCommissions.amount}), 0)` })
      .from(referralCommissions)
      .where(and(
        eq(referralCommissions.userId, userId),
        eq(referralCommissions.currency, "USDT"),
      ));
    return parseFloat(result[0]?.total || "0");
  }

  async getUserIncomeSummary(userId: number): Promise<{
    productEarningsUsdt: number;
    teamEarningsUsdt: number;
  }> {
    const [usdtProductIncome, usdtTeamIncome] = await Promise.all([
      db.select({ total: sql<string>`COALESCE(SUM(${transactions.amount}), 0)` })
        .from(transactions)
        .where(and(
          eq(transactions.userId, userId),
          eq(transactions.type, "earning"),
          eq(transactions.currency, "USDT"),
        )),
      db.select({ total: sql<string>`COALESCE(SUM(${referralCommissions.amount}), 0)` })
        .from(referralCommissions)
        .where(and(
          eq(referralCommissions.userId, userId),
          eq(referralCommissions.currency, "USDT"),
        )),
    ]);

    return {
      productEarningsUsdt: finiteAmount(usdtProductIncome[0]?.total),
      teamEarningsUsdt: finiteAmount(usdtTeamIncome[0]?.total),
    };
  }

  async getTeamStatsSimple(userId: number): Promise<{
    level1Count: number;
    level2Count: number;
    level3Count: number;
    level4Count: number;
    totalCommission: number;
  }> {
    const user = await this.getUser(userId);
    if (!user) {
      return { level1Count: 0, level2Count: 0, level3Count: 0, level4Count: 0, totalCommission: 0 };
    }

    const [level1, level2, level3, level4] = await this.getReferralLevels(userId, 4);
    const commResult = await db.select({ total: sql<string>`COALESCE(SUM(${referralCommissions.amount}), 0)` })
      .from(referralCommissions)
      .where(and(
        eq(referralCommissions.userId, userId),
        eq(referralCommissions.currency, "USDT"),
      ));
    const totalCommission = parseFloat(commResult[0]?.total || "0");

    return {
      level1Count: level1.length,
      level2Count: level2.length,
      level3Count: level3.length,
      level4Count: level4.length,
      totalCommission,
    };
  }

  async getTeamStats(userId: number, date?: string): Promise<{
    level1Count: number; level2Count: number; level3Count: number; level4Count: number;
    level1ValidCount: number; level2ValidCount: number; level3ValidCount: number; level4ValidCount: number;
    totalCommission: number;
    level1Commission: number; level2Commission: number; level3Commission: number; level4Commission: number;
    level1Invested: number; level2Invested: number; level3Invested: number; level4Invested: number;
    level1Recharged: number; teamTotalDeposits: number; teamTotalWithdrawals: number;
  }> {
    const dateStart = date ? new Date(`${date}T00:00:00.000Z`) : null;
    if (dateStart && Number.isNaN(dateStart.getTime())) {
      throw new Error("Invalid team statistics date");
    }
    const dateEnd = dateStart ? new Date(dateStart.getTime() + 24 * 60 * 60 * 1000) : null;
    const includesDate = (member: User) => !dateStart || (
      member.createdAt >= dateStart && member.createdAt < dateEnd!
    );

    const [allLevel1, allLevel2, allLevel3, allLevel4] = await this.getReferralLevels(userId, 4);
    const level1 = allLevel1.filter(includesDate);
    const level2 = allLevel2.filter(includesDate);
    const level3 = allLevel3.filter(includesDate);
    const level4 = allLevel4.filter(includesDate);

    const totalCommissionFilters = [
      eq(referralCommissions.userId, userId),
      eq(referralCommissions.currency, "USDT"),
      ...(dateStart && dateEnd
        ? [gte(referralCommissions.createdAt, dateStart), lt(referralCommissions.createdAt, dateEnd)]
        : []),
    ];
    const [totalCommissionRow] = await db.select({
      total: sql<string>`COALESCE(SUM(${referralCommissions.amount}), 0)`,
    })
      .from(referralCommissions)
      .where(and(...totalCommissionFilters));
    const totalCommission = parseFloat(totalCommissionRow?.total || "0");

    const getCommissionByLevel = async (level: number) => {
      const filters = [
        eq(referralCommissions.userId, userId),
        eq(referralCommissions.level, level),
        eq(referralCommissions.currency, "USDT"),
        ...(dateStart && dateEnd
          ? [gte(referralCommissions.createdAt, dateStart), lt(referralCommissions.createdAt, dateEnd)]
          : []),
      ];
      const result = await db.select({ total: sql<string>`COALESCE(SUM(${referralCommissions.amount}), 0)` })
        .from(referralCommissions)
        .where(and(...filters));
      return parseFloat(result[0]?.total || "0");
    };

    const countInvested = async (userList: User[]) => {
      let count = 0;
      for (const member of userList) {
        const activePositions = await db.select({
            id: userProducts.id,
            currency: products.currency,
            snapshotCurrency: sql<string | null>`${userProducts.productSnapshot}->>'currency'`,
          })
          .from(userProducts)
          .innerJoin(products, eq(userProducts.productId, products.id))
          .where(and(
            eq(userProducts.userId, member.id),
            eq(userProducts.isActive, true),
          ))
          .limit(50);
        if (activePositions.some((position) => position.snapshotCurrency?.toUpperCase() === "USDT")) count++;
      }
      return count;
    };

    const countRecharged = async (userList: User[]) => {
      let count = 0;
      for (const member of userList) {
        const filters = [
          eq(deposits.userId, member.id),
          eq(deposits.status, "approved"),
          eq(deposits.currency, "USDT"),
          ...(dateStart && dateEnd
            ? [gte(deposits.createdAt, dateStart), lt(deposits.createdAt, dateEnd)]
            : []),
        ];
        const userDeposits = await db.select({ id: deposits.id }).from(deposits)
          .where(and(...filters))
          .limit(1);
        if (userDeposits.length > 0) count++;
      }
      return count;
    };

    const allMembers = [...allLevel1, ...allLevel2, ...allLevel3, ...allLevel4];
    let teamTotalDeposits = 0;
    let teamTotalWithdrawals = 0;

    for (const member of allMembers) {
      const depositFilters = [
        eq(deposits.userId, member.id),
        eq(deposits.status, "approved"),
        eq(deposits.currency, "USDT"),
        ...(dateStart && dateEnd
          ? [gte(deposits.createdAt, dateStart), lt(deposits.createdAt, dateEnd)]
          : []),
      ];
      const [depositTotal] = await db.select({
        total: sql<string>`COALESCE(SUM(CAST(${deposits.amountUsdt} AS DECIMAL)), 0)`,
      })
        .from(deposits)
        .where(and(...depositFilters));
      teamTotalDeposits += parseFloat(depositTotal?.total || "0");

      const withdrawalFilters = [
        eq(withdrawals.userId, member.id),
        eq(withdrawals.status, "approved"),
        eq(withdrawals.currency, "USDT"),
        ...(dateStart && dateEnd
          ? [gte(withdrawals.createdAt, dateStart), lt(withdrawals.createdAt, dateEnd)]
          : []),
      ];
      const [withdrawalTotal] = await db.select({
        total: sql<string>`COALESCE(SUM(CAST(${withdrawals.amountUsdt} AS DECIMAL)), 0)`,
      })
        .from(withdrawals)
        .where(and(...withdrawalFilters));
      teamTotalWithdrawals += parseFloat(withdrawalTotal?.total || "0");
    }

    return {
      level1Count: level1.length,
      level2Count: level2.length,
      level3Count: level3.length,
      level4Count: level4.length,
      level1ValidCount: await countRecharged(level1),
      level2ValidCount: await countRecharged(level2),
      level3ValidCount: await countRecharged(level3),
      level4ValidCount: await countRecharged(level4),
      totalCommission,
      level1Commission: await getCommissionByLevel(1),
      level2Commission: await getCommissionByLevel(2),
      level3Commission: await getCommissionByLevel(3),
      level4Commission: await getCommissionByLevel(4),
      level1Invested: await countInvested(level1),
      level2Invested: await countInvested(level2),
      level3Invested: await countInvested(level3),
      level4Invested: await countInvested(level4),
      level1Recharged: await countRecharged(level1),
      teamTotalDeposits,
      teamTotalWithdrawals,
    };
  }

  async getDetailedTeam(userId: number): Promise<any> {
    const [level1, level2, level3, level4] = await this.getReferralLevels(userId, 4);

    const enrichUser = async (user: User, vipLevel: number) => {
      const userProductsList = await db.select({ 
        productName: products.name,
        productPrice: products.price,
        currency: products.currency,
        snapshotCurrency: sql<string | null>`${userProducts.productSnapshot}->>'currency'`,
        snapshotPrice: sql<string | null>`${userProducts.productSnapshot}->>'price'`,
        purchaseDate: userProducts.purchaseDate,
        isActive: userProducts.isActive,
      })
      .from(userProducts)
      .innerJoin(products, eq(userProducts.productId, products.id))
      .where(eq(userProducts.userId, user.id));
      
      const usdtUserProducts = userProductsList
        .filter((position) => position.snapshotCurrency?.toUpperCase() === "USDT")
        .map((position) => ({
          productName: position.productName,
          productPrice: finiteAmount(position.snapshotPrice ?? position.productPrice),
          purchaseDate: position.purchaseDate,
          isActive: position.isActive,
        }));
      const totalInvested = usdtUserProducts
        .reduce((sum, p) => sum + finiteAmount(p.productPrice), 0);

      // Bonus earned by current user FROM this specific member
      const bonusResult = await db
        .select({ total: sql<string>`COALESCE(SUM(${referralCommissions.amount}), 0)` })
        .from(referralCommissions)
        .where(and(
          eq(referralCommissions.userId, userId),
          eq(referralCommissions.fromUserId, user.id),
          eq(referralCommissions.currency, "USDT"),
        ));
      const bonusFromMember = finiteAmount(bonusResult[0]?.total);
      const usdtDeposit = await db.select({ id: deposits.id })
        .from(deposits)
        .where(and(
          eq(deposits.userId, user.id),
          eq(deposits.currency, "USDT"),
          eq(deposits.status, "approved"),
        ))
        .limit(1);

      return {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        referralCode: user.referralCode,
        country: user.country,
        balance: user.balanceUsdt,
        hasActiveProduct: usdtUserProducts.some((position) => position.isActive),
        hasDeposited: usdtDeposit.length > 0,
        createdAt: user.createdAt,
        totalInvested,
        vipLevel,
        bonusFromMember,
        products: usdtUserProducts,
      };
    };

    const level1Details = await Promise.all(level1.map(u => enrichUser(u, 1)));
    const level2Details = await Promise.all(level2.map(u => enrichUser(u, 2)));
    const level3Details = await Promise.all(level3.map(u => enrichUser(u, 3)));
    const level4Details = await Promise.all(level4.map(u => enrichUser(u, 4)));

    return {
      level1: level1Details,
      level2: level2Details,
      level3: level3Details,
      level4: level4Details,
      totalLevel1Invested: level1Details.reduce((sum, u) => sum + u.totalInvested, 0),
      totalLevel2Invested: level2Details.reduce((sum, u) => sum + u.totalInvested, 0),
      totalLevel3Invested: level3Details.reduce((sum, u) => sum + u.totalInvested, 0),
      totalLevel4Invested: level4Details.reduce((sum, u) => sum + u.totalInvested, 0),
    };
  }

  // Tasks
  async getTasks(): Promise<Task[]> {
    return await db.select().from(tasks)
      .where(eq(tasks.isActive, true))
      .orderBy(asc(tasks.sortOrder), asc(tasks.id));
  }

  async getAllTasksAdmin(): Promise<Task[]> {
    return await db.select().from(tasks).orderBy(asc(tasks.sortOrder), asc(tasks.id));
  }

  async createTask(data: AdminTaskCreateInput): Promise<Task> {
    const [task] = await db.insert(tasks).values({
      ...data,
      reward: 0,
      rewardUsdt: String(data.rewardUsdt),
      isActive: true,
    }).returning();
    return task;
  }

  async updateTask(id: number, data: AdminTaskUpdateInput): Promise<Task | undefined> {
    const { rewardUsdt, ...otherFields } = data;
    const updateData = rewardUsdt === undefined
      ? otherFields
      : { ...otherFields, rewardUsdt: String(rewardUsdt) };
    const [task] = await db.update(tasks).set(updateData).where(eq(tasks.id, id)).returning();
    return task;
  }

  async deleteTask(id: number): Promise<boolean> {
    const [existingTask] = await db.select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.id, id))
      .limit(1);
    if (!existingTask) return false;

    const [existingClaim] = await db.select({ id: userTasks.id })
      .from(userTasks)
      .where(eq(userTasks.taskId, id))
      .limit(1);
    if (existingClaim) throw new TaskHasClaimsError();

    try {
      const [deletedTask] = await db.delete(tasks)
        .where(eq(tasks.id, id))
        .returning({ id: tasks.id });
      return Boolean(deletedTask);
    } catch (error: any) {
      // The foreign key remains the final safeguard if a claim races with deletion.
      if (error?.code === "23503") throw new TaskHasClaimsError();
      throw error;
    }
  }

  async getTasksWithStatus(userId: number): Promise<TaskWithStatus[]> {
    const allTasks = (await this.getTasks()).filter((task) => Number(task.rewardUsdt || "0") > 0);
    const user = await this.getUser(userId);
    if (!user) return [];

    const level1Refs = await this.getReferrals(userId, 1);
    // Active member = direct referral not banned who has at least one active
    // paid product.
    // We do NOT use hasActiveProduct because it is also set for free products.
    let currentInvites = 0;
    if (level1Refs.length > 0) {
      const referralIds = level1Refs.map((referral) => referral.id);
      if (referralIds.length > 0) {
        const rows = await db
          .selectDistinct({ userId: userProducts.userId })
          .from(userProducts)
          .innerJoin(products, eq(userProducts.productId, products.id))
          .where(and(
            inArray(userProducts.userId, referralIds),
            eq(products.isFree, false),
            eq(userProducts.isActive, true),
          ));
        currentInvites = countEligibleDirectReferrals(
          level1Refs,
          rows.map((row) => row.userId),
        );
      }
    }

    const completedTasks = await db.select().from(userTasks).where(eq(userTasks.userId, userId));
    const claimsByTaskId = new Map(completedTasks.map((claim) => [claim.taskId, claim]));

    return allTasks.map((task) => {
      const claim = claimsByTaskId.get(task.id);
      const isCompleted = Boolean(claim);
      const configuredUsdtReward = Number(task.rewardUsdt || "0");
      return {
        ...task,
        reward: configuredUsdtReward,
        rewardCurrency: "USDT",
        isCompleted,
        canClaim: canClaimTask(currentInvites, task.requiredInvites, isCompleted),
        currentInvites,
        claimedName: claim?.taskNameSnapshot ?? null,
        claimedDescription: claim?.taskDescriptionSnapshot ?? null,
        claimedRequiredInvites: claim?.requiredInvitesSnapshot ?? null,
        claimedReward: claim?.rewardCurrency === "USDT" && claim.rewardSnapshotUsdt
          ? Number(claim.rewardSnapshotUsdt)
          : null,
        claimedRewardCurrency: claim?.rewardCurrency === "USDT" ? "USDT" : undefined,
      };
    });
  }

  async claimTask(userId: number, taskId: number): Promise<number> {
    const tasksStatus = await this.getTasksWithStatus(userId);
    const taskStatus = tasksStatus.find(t => t.id === taskId);

    if (!taskStatus) throw new Error("Tâche non trouvée");
    if (taskStatus.isCompleted) throw new Error("Tâche déjà réclamée");
    if (!taskStatus.canClaim) {
      throw new Error(`Invitations insuffisantes (${taskStatus.currentInvites}/${taskStatus.requiredInvites})`);
    }

    const claimant = await this.getUser(userId);
    if (!claimant) throw new Error("Utilisateur non trouvé");
    const rewardCurrency = "USDT" as const;

    let claimedReward = 0;
    try {
      await db.transaction(async (tx) => {
        const [currentTask] = await tx.select().from(tasks)
          .where(eq(tasks.id, taskId))
          .for("update");
        if (!currentTask || !currentTask.isActive) throw new Error("Tâche non trouvée");

        const existingClaim = await tx.select({ id: userTasks.id })
          .from(userTasks)
          .where(and(eq(userTasks.userId, userId), eq(userTasks.taskId, taskId)))
          .limit(1);

        if (existingClaim.length > 0) {
          throw new Error("Tâche déjà réclamée");
        }

        if (!canClaimTask(taskStatus.currentInvites, currentTask.requiredInvites, false)) {
          throw new Error(`Invitations insuffisantes (${taskStatus.currentInvites}/${currentTask.requiredInvites})`);
        }

        const configuredUsdtReward = Number(currentTask.rewardUsdt || "0");
        const rewardAmount = configuredUsdtReward;
        if (!Number.isFinite(rewardAmount) || rewardAmount <= 0) {
          throw new Error("Montant de récompense invalide.");
        }
        await tx.insert(userTasks).values({
          userId,
          taskId,
          rewardClaimed: true,
          taskNameSnapshot: currentTask.name,
          taskDescriptionSnapshot: currentTask.description,
          requiredInvitesSnapshot: currentTask.requiredInvites,
          rewardSnapshot: currentTask.reward,
          rewardSnapshotUsdt: rewardCurrency === "USDT" ? rewardAmount.toFixed(8) : null,
          rewardCurrency,
        });

        const updatedUser = await tx.update(users)
          .set(rewardCurrency === "USDT"
            ? { totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric + ${rewardAmount.toFixed(8)}::numeric)::numeric(15, 8)` }
            : { totalEarnings: sql`${users.totalEarnings} + ${rewardAmount.toFixed(2)}::numeric` })
          .where(eq(users.id, userId))
          .returning({ id: users.id });
        if (updatedUser.length === 0) throw new Error("Utilisateur non trouvé");

        await tx.insert(transactions).values({
          userId,
          type: "task_reward",
          amount: rewardCurrency === "USDT" ? rewardAmount.toFixed(8) : rewardAmount.toFixed(2),
          currency: rewardCurrency,
          description: `Récompense: ${currentTask.name}`,
        });

        claimedReward = rewardAmount;
      });
    } catch (error: any) {
      if (error?.code === "23505") {
        throw new Error("Tâche déjà réclamée");
      }
      throw error;
    }

    return claimedReward;
  }

  async getLeaderSalaryTiers(): Promise<LeaderSalaryTier[]> {
    return db.select().from(leaderSalaryTiers)
      .orderBy(asc(leaderSalaryTiers.sortOrder), asc(leaderSalaryTiers.id));
  }

  async getLeaderSalaryOverview(userId: number): Promise<LeaderSalaryOverview> {
    const [investmentCents, allTiers, claims] = await Promise.all([
      getHistoricalReferralInvestmentCents(userId),
      this.getLeaderSalaryTiers(),
      db.select().from(userLeaderSalaryClaims)
        .where(eq(userLeaderSalaryClaims.userId, userId)),
    ]);
    const claimsByTier = new Map(claims.map((claim) => [claim.tierId, claim]));
    const totalInvestmentUsdt = (investmentCents / 100).toFixed(2);
    const visibleTiers = allTiers.map((tier): LeaderSalaryTierWithStatus => {
      const claim = claimsByTier.get(tier.id);
      const requiredInvestmentUsdt = claim?.requiredInvestmentUsdtSnapshot ?? tier.requiredInvestmentUsdt;
      const requiredCents = parseUsdtAmountCents(requiredInvestmentUsdt);
      return {
        ...tier,
        name: claim?.tierNameSnapshot ?? tier.name,
        requiredInvestmentUsdt,
        rewardUsdt: claim?.rewardUsdtSnapshot ?? tier.rewardUsdt,
        isClaimed: Boolean(claim),
        canClaim: tier.isActive && canClaimLeaderSalaryTier(
          investmentCents,
          requiredCents ?? -1,
          Boolean(claim),
        ),
        currentInvestmentUsdt: totalInvestmentUsdt,
        claimedInvestmentUsdt: claim?.investmentAtClaimUsdtSnapshot ?? null,
        claimedRewardUsdt: claim?.rewardUsdtSnapshot ?? null,
      };
    });

    return { totalInvestmentUsdt, tiers: visibleTiers };
  }

  async claimLeaderSalaryTier(userId: number, tierId: number): Promise<string> {
    try {
      return await db.transaction(async (tx) => {
        const [tier] = await tx.select().from(leaderSalaryTiers)
          .where(eq(leaderSalaryTiers.id, tierId))
          .for("update");
        if (!tier || !tier.isActive) throw new LeaderSalaryClaimError("Palier de salaire indisponible.");

        const existingClaims = await tx.select({ id: userLeaderSalaryClaims.id })
          .from(userLeaderSalaryClaims)
          .where(and(
            eq(userLeaderSalaryClaims.userId, userId),
            eq(userLeaderSalaryClaims.tierId, tierId),
          ))
          .limit(1);
        if (existingClaims.length > 0) throw new LeaderSalaryClaimError("Ce palier a déjà été collecté.");

        const investmentCents = await getHistoricalReferralInvestmentCents(userId, tx);
        const requiredCents = parseUsdtAmountCents(tier.requiredInvestmentUsdt);
        if (!canClaimLeaderSalaryTier(investmentCents, requiredCents ?? -1, false)) {
          throw new LeaderSalaryClaimError("Le montant d’investissement requis pour ce palier n’est pas atteint.");
        }

        const rewardUsdt = String(tier.rewardUsdt);
        const rewardAmount = Number(rewardUsdt);
        if (!Number.isFinite(rewardAmount) || rewardAmount <= 0) {
          throw new Error("Le montant du salaire est invalide.");
        }

        await tx.insert(userLeaderSalaryClaims).values({
          userId,
          tierId,
          tierNameSnapshot: tier.name,
          requiredInvestmentUsdtSnapshot: String(tier.requiredInvestmentUsdt),
          investmentAtClaimUsdtSnapshot: (investmentCents / 100).toFixed(2),
          rewardUsdtSnapshot: rewardUsdt,
        });

        const updatedUser = await tx.update(users)
          .set({
            totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric + ${rewardUsdt}::numeric)::numeric(15, 8)`,
          })
          .where(eq(users.id, userId))
          .returning({ id: users.id });
        if (updatedUser.length === 0) throw new Error("Utilisateur non trouvé.");

        await tx.insert(transactions).values({
          userId,
          type: "leader_salary",
          amount: rewardAmount.toFixed(2),
          amountUsdt: rewardUsdt,
          currency: "USDT",
          description: `Salaire de chef : ${tier.name}`,
        });

        return rewardUsdt;
      });
    } catch (error: any) {
      if (error?.code === "23505") throw new LeaderSalaryClaimError("Ce palier a déjà été collecté.");
      throw error;
    }
  }

  async createLeaderSalaryTier(data: LeaderSalaryTierCreateInput): Promise<LeaderSalaryTier> {
    const [tier] = await db.insert(leaderSalaryTiers).values({
      ...data,
      imageUrl: data.imageUrl || null,
      requiredInvestmentUsdt: String(data.requiredInvestmentUsdt),
      rewardUsdt: String(data.rewardUsdt),
    }).returning();
    return tier;
  }

  async updateLeaderSalaryTier(
    id: number,
    data: LeaderSalaryTierUpdateInput,
  ): Promise<LeaderSalaryTier | undefined> {
    const updateData: Partial<typeof leaderSalaryTiers.$inferInsert> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl || null;
    if (data.requiredInvestmentUsdt !== undefined) {
      updateData.requiredInvestmentUsdt = String(data.requiredInvestmentUsdt);
    }
    if (data.rewardUsdt !== undefined) {
      updateData.rewardUsdt = String(data.rewardUsdt);
    }
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    const [tier] = await db.update(leaderSalaryTiers)
      .set(updateData)
      .where(eq(leaderSalaryTiers.id, id))
      .returning();
    return tier;
  }

  async deleteLeaderSalaryTier(id: number): Promise<boolean> {
    try {
      const deleted = await db.delete(leaderSalaryTiers)
        .where(eq(leaderSalaryTiers.id, id))
        .returning({ id: leaderSalaryTiers.id });
      return deleted.length > 0;
    } catch (error: any) {
      if (error?.code === "23503") throw new LeaderSalaryTierHasClaimsError();
      throw error;
    }
  }

  // Transactions
  async createTransaction(data: Partial<Transaction>): Promise<Transaction> {
    const [transaction] = await db.insert(transactions).values(data as any).returning();
    return transaction;
  }

  async getUserTransactions(userId: number): Promise<Transaction[]> {
    return await db.select().from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.createdAt));
  }

  async getUserTransactionsByType(userId: number, type: string): Promise<Transaction[]> {
    return await db.select().from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.type, type)))
      .orderBy(desc(transactions.createdAt));
  }

  // Settings
  async getSetting(key: string): Promise<string | null> {
    const [setting] = await db.select().from(platformSettings).where(eq(platformSettings.key, key));
    return setting?.value || null;
  }

  async getSettings(): Promise<Record<string, string>> {
    const now = Date.now();
    if (this.settingsCache && this.settingsCache.expiresAt > now) {
      return { ...this.settingsCache.value };
    }

    // Coalesce concurrent public-page requests during a cold cache.
    if (!this.settingsLoad) {
      this.settingsLoad = (async () => {
        const allSettings = await db.select().from(platformSettings);
        const result: Record<string, string> = {};
        for (const s of allSettings) {
          result[s.key] = s.value;
        }
        this.settingsCache = {
          value: result,
          expiresAt: Date.now() + 5_000,
        };
        return result;
      })().finally(() => {
        this.settingsLoad = null;
      });
    }

    return { ...(await this.settingsLoad) };
  }

  async setSetting(key: string, value: string, modifiedBy?: number): Promise<void> {
    await this.setSettings({ [key]: value }, modifiedBy);
  }

  async setSettings(values: Record<string, string>, modifiedBy?: number): Promise<void> {
    const modifiedAt = new Date();
    const rows = Object.entries(values).map(([key, value]) => ({ key, value, modifiedBy, modifiedAt }));
    if (!rows.length) return;
    // One atomic statement avoids partial form saves and two DB round trips
    // per field over the connection to the settings database.
    await db.insert(platformSettings).values(rows).onConflictDoUpdate({
      target: platformSettings.key,
      set: { value: sql`excluded.value`, modifiedBy, modifiedAt },
    });
    this.settingsCache = null;
  }

  // Admin
  async getStats(startDate?: Date, endDate?: Date): Promise<any> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Récupérer la date de réinitialisation des stats
    const statsResetDateStr = await this.getSetting("statsResetDate");
    const statsResetDate = statsResetDateStr ? new Date(statsResetDateStr) : new Date(0);
    
    const filterStart = startDate || new Date(0);
    const filterEnd = endDate || new Date();
    filterEnd.setHours(23, 59, 59, 999);

    const [totalUsersResult] = await db.select({ count: sql<number>`count(*)` }).from(users).where(gte(users.createdAt, statsResetDate));
    const [todayUsersResult] = await db.select({ count: sql<number>`count(*)` }).from(users).where(gte(users.createdAt, today));
    const [periodUsersResult] = await db.select({ count: sql<number>`count(*)` }).from(users)
      .where(and(gte(users.createdAt, filterStart), lte(users.createdAt, filterEnd)));
    
    const depositUsdtTotal = sql`COALESCE(SUM(COALESCE(${deposits.amountUsdt}, ${deposits.amount})), 0)`;
    const [totalDepositsResult] = await db.select({ total: sql<string>`${depositUsdtTotal}` })
      .from(deposits).where(and(eq(deposits.currency, "USDT"), eq(deposits.status, "approved"), gte(deposits.createdAt, statsResetDate)));
    const [todayDepositsResult] = await db.select({ total: sql<string>`${depositUsdtTotal}` })
      .from(deposits).where(and(eq(deposits.currency, "USDT"), eq(deposits.status, "approved"), gte(deposits.createdAt, today)));
    const [periodDepositsResult] = await db.select({ total: sql<string>`${depositUsdtTotal}` })
      .from(deposits).where(and(eq(deposits.currency, "USDT"), eq(deposits.status, "approved"), gte(deposits.createdAt, filterStart), lte(deposits.createdAt, filterEnd)));
    const [pendingDepositsResult] = await db.select({ total: sql<string>`${depositUsdtTotal}`, count: sql<number>`count(*)` })
      .from(deposits).where(and(eq(deposits.currency, "USDT"), eq(deposits.status, "pending")));
    
    const withdrawalUsdtTotal = sql`COALESCE(SUM(COALESCE(${withdrawals.amountUsdt}, ${withdrawals.amount})), 0)`;
    const [totalWithdrawalsResult] = await db.select({ total: sql<string>`${withdrawalUsdtTotal}` })
      .from(withdrawals).where(and(eq(withdrawals.currency, "USDT"), eq(withdrawals.status, "approved"), gte(withdrawals.createdAt, statsResetDate)));
    const [todayWithdrawalsResult] = await db.select({ total: sql<string>`${withdrawalUsdtTotal}` })
      .from(withdrawals).where(and(eq(withdrawals.currency, "USDT"), eq(withdrawals.status, "approved"), gte(withdrawals.createdAt, today)));
    const [periodWithdrawalsResult] = await db.select({ total: sql<string>`${withdrawalUsdtTotal}` })
      .from(withdrawals).where(and(eq(withdrawals.currency, "USDT"), eq(withdrawals.status, "approved"), gte(withdrawals.createdAt, filterStart), lte(withdrawals.createdAt, filterEnd)));
    const [pendingWithdrawalsResult] = await db.select({ total: sql<string>`${withdrawalUsdtTotal}`, count: sql<number>`count(*)` })
      .from(withdrawals).where(and(eq(withdrawals.currency, "USDT"), eq(withdrawals.status, "pending")));
    
    const [usersWithProductsResult] = await db.select({ count: sql<number>`count(DISTINCT ${userProducts.userId})` })
      .from(userProducts).where(and(eq(userProducts.isActive, true), gte(userProducts.purchaseDate, statsResetDate)));
    
    // Récupérer les valeurs baseline pour les compteurs cumulatifs
    const baselineBalance = parseFloat(await this.getSetting("baselineTotalBalanceUsdt") || "0");
    const baselineEarnings = parseFloat(await this.getSetting("baselineTotalEarningsUsdt") || "0");
    const baselineCommissions = parseFloat(await this.getSetting("baselineTotalCommissionsUsdt") || "0");
    
    const [totalBalanceResult] = await db.select({ total: sql<string>`COALESCE(SUM(CAST(${users.balanceUsdt} AS DECIMAL)), 0)` })
      .from(users);
    
    const [totalEarningsResult] = await db.select({ total: sql<string>`COALESCE(SUM(CAST(${users.totalEarningsUsdt} AS DECIMAL)), 0)` })
      .from(users);
    
    const [totalProductsResult] = await db.select({ count: sql<number>`count(*)` })
      .from(userProducts).where(and(eq(userProducts.isActive, true), gte(userProducts.purchaseDate, statsResetDate)));
    
    const [totalCommissionsResult] = await db.select({ total: sql<string>`COALESCE(SUM(CAST(COALESCE(${transactions.amountUsdt}, ${transactions.amount}) AS DECIMAL)), 0)` })
      .from(transactions).where(and(eq(transactions.type, "commission"), eq(transactions.currency, "USDT")));

    // Soustraire les valeurs baseline pour obtenir les stats depuis la réinitialisation
    const adjustedBalance = Math.max(0, parseFloat(totalBalanceResult?.total || "0") - baselineBalance);
    const adjustedEarnings = Math.max(0, parseFloat(totalEarningsResult?.total || "0") - baselineEarnings);
    const adjustedCommissions = Math.max(0, parseFloat(totalCommissionsResult?.total || "0") - baselineCommissions);

    return {
      totalUsers: totalUsersResult?.count || 0,
      todayUsers: todayUsersResult?.count || 0,
      periodUsers: periodUsersResult?.count || 0,
      totalDeposits: parseFloat(totalDepositsResult?.total || "0"),
      todayDeposits: parseFloat(todayDepositsResult?.total || "0"),
      periodDeposits: parseFloat(periodDepositsResult?.total || "0"),
      pendingDeposits: parseFloat(pendingDepositsResult?.total || "0"),
      pendingDepositsCount: pendingDepositsResult?.count || 0,
      totalWithdrawals: parseFloat(totalWithdrawalsResult?.total || "0"),
      todayWithdrawals: parseFloat(todayWithdrawalsResult?.total || "0"),
      periodWithdrawals: parseFloat(periodWithdrawalsResult?.total || "0"),
      pendingWithdrawals: parseFloat(pendingWithdrawalsResult?.total || "0"),
      pendingWithdrawalsCount: pendingWithdrawalsResult?.count || 0,
      usersWithProducts: usersWithProductsResult?.count || 0,
      totalBalance: adjustedBalance,
      totalEarnings: adjustedEarnings,
      totalActiveProducts: totalProductsResult?.count || 0,
      totalCommissions: adjustedCommissions,
    };
  }

  async logAdminAction(adminId: number, action: string, targetUserId: number | null, details: string): Promise<void> {
    try {
      await db.insert(adminAuditLog).values({ adminId, action, targetUserId, details });
    } catch (error) {
      // The business mutation has already committed by the time routes record
      // this audit entry. Do not report a saved change as failed and invite a
      // duplicate retry; keep the audit failure visible in server logs instead.
      const errorType = error instanceof Error ? error.name : "UnknownError";
      console.error(`[admin-audit] Could not record completed action "${action}" (${errorType}).`);
    }
  }

  async resetStats(): Promise<void> {
    // Stocke la date de réinitialisation - les stats ne comptent que les données après cette date
    await this.setSetting("statsResetDate", new Date().toISOString());
    
    // Stocker les valeurs baseline pour les compteurs cumulatifs (solde et gains)
    const [currentBalance] = await db.select({ total: sql<string>`COALESCE(SUM(CAST(${users.balanceUsdt} AS DECIMAL)), 0)` }).from(users);
    const [currentEarnings] = await db.select({ total: sql<string>`COALESCE(SUM(CAST(${users.totalEarningsUsdt} AS DECIMAL)), 0)` }).from(users);
    const [currentCommissions] = await db.select({ total: sql<string>`COALESCE(SUM(CAST(COALESCE(${transactions.amountUsdt}, ${transactions.amount}) AS DECIMAL)), 0)` }).from(transactions).where(and(eq(transactions.type, "commission"), eq(transactions.currency, "USDT")));
    
    await this.setSetting("baselineTotalBalanceUsdt", currentBalance?.total || "0");
    await this.setSetting("baselineTotalEarningsUsdt", currentEarnings?.total || "0");
    await this.setSetting("baselineTotalCommissionsUsdt", currentCommissions?.total || "0");
  }

  // Gift Codes
  async getAllGiftCodes(): Promise<GiftCode[]> {
    return await db.select().from(giftCodes).orderBy(desc(giftCodes.createdAt));
  }

  async getGiftCodeByCode(code: string): Promise<GiftCode | undefined> {
    const [giftCode] = await db.select().from(giftCodes).where(
      sql`UPPER(${giftCodes.code}) = UPPER(${code})`
    );
    return giftCode || undefined;
  }

  async createGiftCode(data: {
    code: string;
    amount: string;
    amountMin?: string | null;
    amountMax?: string | null;
    currency: "USDT";
    maxUses: number;
    expiresAt: Date;
    createdBy: number;
  }): Promise<GiftCode> {
    const [giftCode] = await db.insert(giftCodes).values(data).returning();
    return giftCode;
  }

  async deleteGiftCode(id: number): Promise<void> {
    await db.delete(giftCodes).where(eq(giftCodes.id, id));
  }

  async hasUserClaimedGiftCode(userId: number, giftCodeId: number): Promise<boolean> {
    const [claim] = await db.select().from(giftCodeClaims).where(
      and(eq(giftCodeClaims.userId, userId), eq(giftCodeClaims.giftCodeId, giftCodeId))
    );
    return !!claim;
  }

  async claimGiftCode(
    userId: number,
    giftCodeId: number,
    amount: number,
  ): Promise<{ amount: number; currency: "USDT" }> {
    return db.transaction(async (tx) => {
      const [giftCode] = await tx.select().from(giftCodes)
        .where(eq(giftCodes.id, giftCodeId))
        .for("update");
      const [user] = await tx.select({ country: users.country })
        .from(users)
        .where(eq(users.id, userId))
        .for("update");
      if (!giftCode) throw new Error("Code cadeau introuvable");
      if (!user) throw new Error("Utilisateur non trouvé");

      if (giftCode.currency !== "USDT") {
        throw new Error("Ce code cadeau est dans l’ancienne devise et ne peut pas être converti automatiquement. Demandez à l’administration un code USDT.");
      }
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Montant du code cadeau invalide.");
      await tx.insert(giftCodeClaims).values({ userId, giftCodeId });
      await tx.update(giftCodes).set({
        currentUses: sql`${giftCodes.currentUses} + 1`
      }).where(eq(giftCodes.id, giftCodeId));
      await tx.update(users).set({
        totalEarningsUsdt: sql`(COALESCE(${users.totalEarningsUsdt}, 0)::numeric + ${amount.toFixed(8)}::numeric)::numeric(15, 8)`,
      }).where(eq(users.id, userId));
      await tx.insert(transactions).values({
        userId,
        type: "gift_code",
        amount: amount.toFixed(8),
        currency: "USDT",
        description: `Bonus code cadeau`
      });
      return { amount, currency: "USDT" };
    });
  }

  // Countries
  async getCountries(): Promise<Country[]> {
    return await db.select().from(countries).orderBy(asc(countries.name));
  }

  async getActiveCountries(): Promise<Country[]> {
    const activeCountries = await db.select().from(countries)
      .where(eq(countries.isActive, true))
      .orderBy(asc(countries.name));
    return activeCountries.filter((country) => isSupportedMarketCountryCode(country.code));
  }

  async getCountry(id: number): Promise<Country | undefined> {
    const [country] = await db.select().from(countries).where(eq(countries.id, id));
    return country || undefined;
  }

  async createCountry(data: Partial<Country>): Promise<Country> {
    const [country] = await db.insert(countries).values(data as any).returning();
    return country;
  }

  async updateCountry(id: number, data: Partial<Country>): Promise<Country> {
    const [country] = await db.update(countries).set(data as any).where(eq(countries.id, id)).returning();
    return country;
  }

  async deleteCountry(id: number): Promise<void> {
    await db.transaction(async (tx) => {
      const [country] = await tx.select({ id: countries.id, code: countries.code })
        .from(countries)
        .where(eq(countries.id, id))
        .for("update")
        .limit(1);
      if (!country) {
        const error = new Error("Pays introuvable.");
        error.name = "CountryNotFoundError";
        throw error;
      }

      const usersWithCountry = await tx.select({ id: users.id })
        .from(users).where(eq(users.country, country.code)).limit(1);
      const depositsWithCountry = await tx.select({ id: deposits.id })
        .from(deposits).where(eq(deposits.country, country.code)).limit(1);
      const withdrawalsWithCountry = await tx.select({ id: withdrawals.id })
        .from(withdrawals).where(eq(withdrawals.country, country.code)).limit(1);
      const walletsWithCountry = await tx.select({ id: withdrawalWallets.id })
        .from(withdrawalWallets).where(eq(withdrawalWallets.country, country.code)).limit(1);
      const channelsWithCountry = await tx.select({ id: depositChannels.id })
        .from(depositChannels).where(eq(depositChannels.country, country.code)).limit(1);
      const paymentNumbersWithCountry = await tx.select({ id: paymentNumbers.id })
        .from(paymentNumbers).where(eq(paymentNumbers.country, country.code)).limit(1);

      if (
        usersWithCountry.length ||
        depositsWithCountry.length ||
        withdrawalsWithCountry.length ||
        walletsWithCountry.length ||
        channelsWithCountry.length ||
        paymentNumbersWithCountry.length
      ) {
        const error = new Error(
          "Ce pays est encore utilisé par des comptes ou des opérations. Désactivez-le à la place.",
        );
        error.name = "CountryInUseError";
        throw error;
      }

      await tx.delete(countries).where(eq(countries.id, id));
    });
  }

  // Deposit Channels
  async getDepositChannels(): Promise<DepositChannel[]> {
    return await db.select().from(depositChannels)
      .orderBy(depositChannels.sortOrder, depositChannels.createdAt);
  }

  async getDepositChannelsByCountry(country: string): Promise<DepositChannel[]> {
    return await db.select().from(depositChannels)
      .where(and(eq(depositChannels.country, country), eq(depositChannels.isActive, true)))
      .orderBy(depositChannels.sortOrder);
  }

  async getDepositChannel(id: number): Promise<DepositChannel | undefined> {
    const [ch] = await db.select().from(depositChannels).where(eq(depositChannels.id, id));
    return ch || undefined;
  }

  async createDepositChannel(data: Partial<DepositChannel>): Promise<DepositChannel> {
    const [ch] = await db.insert(depositChannels).values(data as any).returning();
    return ch;
  }

  async updateDepositChannel(id: number, data: Partial<DepositChannel>): Promise<DepositChannel> {
    const [ch] = await db.update(depositChannels).set(data as any).where(eq(depositChannels.id, id)).returning();
    return ch;
  }

  async deleteDepositChannel(id: number): Promise<void> {
    await db.delete(depositChannels).where(eq(depositChannels.id, id));
  }

  // Payment Numbers
  async getPaymentNumbers(): Promise<PaymentNumber[]> {
    return await db.select().from(paymentNumbers).orderBy(desc(paymentNumbers.createdAt));
  }

  async getPaymentNumbersByCountry(country: string): Promise<PaymentNumber[]> {
    return await db.select().from(paymentNumbers)
      .where(and(eq(paymentNumbers.country, country), eq(paymentNumbers.isActive, true)))
      .orderBy(paymentNumbers.operatorName);
  }

  async getPaymentNumbersByChannel(channelId: number): Promise<PaymentNumber[]> {
    return await db.select().from(paymentNumbers)
      .where(and(eq(paymentNumbers.channelId, channelId), eq(paymentNumbers.isActive, true)))
      .orderBy(paymentNumbers.operatorName);
  }

  async createPaymentNumber(data: Partial<PaymentNumber>): Promise<PaymentNumber> {
    const [num] = await db.insert(paymentNumbers).values(data as any).returning();
    return num;
  }

  async updatePaymentNumber(id: number, data: Partial<PaymentNumber>): Promise<PaymentNumber> {
    const [num] = await db.update(paymentNumbers).set(data as any).where(eq(paymentNumbers.id, id)).returning();
    return num;
  }

  async deletePaymentNumber(id: number): Promise<void> {
    await db.delete(paymentNumbers).where(eq(paymentNumbers.id, id));
  }

  // Staking Products
  async getStakingProducts(): Promise<StakingProduct[]> {
    return await db.select().from(stakingProducts).orderBy(stakingProducts.createdAt);
  }

  async getActiveStakingProducts(): Promise<StakingProduct[]> {
    return await db.select().from(stakingProducts)
      .where(eq(stakingProducts.isActive, true))
      .orderBy(stakingProducts.launchDate);
  }

  async getStakingProduct(id: number): Promise<StakingProduct | undefined> {
    const [sp] = await db.select().from(stakingProducts).where(eq(stakingProducts.id, id));
    return sp || undefined;
  }

  async createStakingProduct(data: Partial<StakingProduct>): Promise<StakingProduct> {
    const [sp] = await db.insert(stakingProducts).values(data as any).returning();
    return sp;
  }

  async createStakingProducts(data: Partial<StakingProduct>[]): Promise<StakingProduct[]> {
    return db.transaction(async (tx) => {
      const created: StakingProduct[] = [];
      for (const product of data) {
        const [row] = await tx.insert(stakingProducts).values(product as any).returning();
        created.push(row);
      }
      return created;
    });
  }

  async updateStakingProduct(id: number, data: Partial<StakingProduct>): Promise<StakingProduct | undefined> {
    const [sp] = await db.update(stakingProducts).set(data as any).where(eq(stakingProducts.id, id)).returning();
    return sp || undefined;
  }

  async deleteStakingProduct(id: number): Promise<void> {
    await db.delete(stakingProducts).where(eq(stakingProducts.id, id));
  }

  async purchaseStaking(userId: number, stakingProductId: number): Promise<UserStaking> {
    const sp = await this.getStakingProduct(stakingProductId);
    if (!sp) throw new Error("Produit de staking introuvable");
    if (!sp.isActive) throw new Error("Produit de staking inactif");

    const now = new Date();
    if (sp.launchDate && new Date(sp.launchDate) > now) {
      throw new Error("Ce produit n'est pas encore disponible à l'achat");
    }

    const user = await this.getUser(userId);
    if (!user) throw new Error("Utilisateur introuvable");
    if (parseFloat(user.balance) < sp.price) {
      throw new Error("Solde insuffisant pour effectuer cet achat.");
    }

    // Check user has at least one active regular product
    const activeProds = await db.select().from(userProducts)
      .where(and(eq(userProducts.userId, userId), eq(userProducts.isActive, true)));
    if (activeProds.length === 0) {
      throw new Error("Vous devez posséder un produit actif avant d'accéder au Staking");
    }

    const releaseDate = new Date(now.getTime() + sp.lockDays * 24 * 60 * 60 * 1000);

    const [staking] = await db.insert(userStakings).values({
      userId,
      stakingProductId,
      amountPaid: sp.price,
      returnAmount: sp.returnAmount,
      purchasedAt: now,
      releaseDate,
      status: "active",
    }).returning();

    // Deduct balance
    const newBalance = (parseFloat(user.balance) - sp.price).toFixed(2);
    await this.updateUser(userId, { balance: newBalance });

    await this.createTransaction({
      userId,
      type: "staking",
      amount: (-sp.price).toString(),
      description: `Staking: ${sp.name}`,
    });

    return staking;
  }

  async getUserStakings(userId: number): Promise<(UserStaking & { product: StakingProduct })[]> {
    const result = await db.select({ staking: userStakings, product: stakingProducts })
      .from(userStakings)
      .innerJoin(stakingProducts, eq(userStakings.stakingProductId, stakingProducts.id))
      .where(eq(userStakings.userId, userId))
      .orderBy(desc(userStakings.purchasedAt));
    return result.map(r => ({ ...r.staking, product: r.product }));
  }

  async getAllUserStakings(): Promise<(UserStaking & { product: StakingProduct; user: User })[]> {
    const result = await db.select({ staking: userStakings, product: stakingProducts, user: users })
      .from(userStakings)
      .innerJoin(stakingProducts, eq(userStakings.stakingProductId, stakingProducts.id))
      .innerJoin(users, eq(userStakings.userId, users.id))
      .orderBy(desc(userStakings.purchasedAt));
    return result.map(r => ({
      ...r.staking,
      product: r.product,
      user: decodeStoredUser(r.user),
    }));
  }

  async releaseMaturedStakings(): Promise<void> {
    const now = new Date();
    const matured = await db.select().from(userStakings)
      .where(and(eq(userStakings.status, "active"), lte(userStakings.releaseDate, now)));

    for (const staking of matured) {
      try {
        const user = await this.getUser(staking.userId);
        if (!user) continue;
        const newBalance = (parseFloat(user.balance) + staking.returnAmount).toFixed(2);
        await this.updateUser(staking.userId, { balance: newBalance });
        await db.update(userStakings)
          .set({ status: "released", releasedAt: now })
          .where(eq(userStakings.id, staking.id));
        await this.createTransaction({
          userId: staking.userId,
          type: "staking_release",
          amount: staking.returnAmount.toString(),
          description: `Déblocage staking #${staking.id}`,
        });
      } catch (e) {
        console.error("Error releasing staking:", staking.id, e);
      }
    }
  }

  // ── Product Series ──────────────────────────────────────────────────────────
  async getAllProductsAdmin(): Promise<Product[]> {
    return db.select().from(products).orderBy(products.sortOrder, products.id);
  }

  async getProductInviteCount(userId: number): Promise<number> {
    const user = await this.getUser(userId);
    if (!user) return 0;
    const refs = await this.getReferrals(userId, 1);
    return refs.length;
  }
}

export const storage = new DatabaseStorage();
