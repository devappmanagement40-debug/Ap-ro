import { db } from "./db";
import {
  users,
  referralCodeAliases,
  tasks,
  leaderSalaryTiers,
  paymentChannels,
  paymentNumbers,
  platformSettings,
  countries,
  depositChannels,
} from "@shared/schema";
import bcrypt from "bcryptjs";
import { and, asc, eq, or, sql } from "drizzle-orm";
import { REFERRAL_CODE_PATTERN, generateReferralCode } from "./referral-codes";
import {
  createCustomerDataLookupBlindIndex,
  encodeCustomerDataFields,
} from "./customer-data-crypto";
import { DEFAULT_REFERRAL_COMMISSION_RATES } from "@shared/referral-commission-settings";
import { DEFAULT_WITHDRAWAL_FEE_PERCENT } from "@shared/withdrawal-fees";
import {
  DEFAULT_DEPOSIT_PRESET_AMOUNTS_USDT,
  DEFAULT_MIN_DEPOSIT_USDT,
  DEFAULT_MIN_WITHDRAWAL_USDT,
  DEFAULT_MAX_WITHDRAWAL_USDT,
  DEFAULT_MAX_WITHDRAWALS_PER_DAY,
  DEFAULT_WITHDRAWAL_DAYS,
  DEFAULT_WITHDRAWAL_END_HOUR,
  DEFAULT_WITHDRAWAL_START_HOUR,
} from "@shared/financial-settings";
import { DEFAULT_WITHDRAWAL_OPERATORS_BY_COUNTRY } from "./country-operator-policy";
import { LEADER_SALARY_STARTER_TIERS } from "@shared/leader-salary-defaults";
import { DEFAULT_SUPPORT_TELEGRAM_URL } from "@shared/support-settings";

const USDT_MINIMUM_LIMITS_MIGRATION_KEY = "__migration_usdt_minimum_limits_v1";
const COUNTRY_BOOTSTRAP_MIGRATION_KEY = "__migration_country_bootstrap_v1";
const COUNTRY_WITHDRAWAL_OPERATOR_POLICY_MIGRATION_KEY = "__migration_country_withdrawal_operator_policy_v1";
const PRODUCT_CATALOG_INITIALIZED_KEY = "__migration_product_catalog_initialized_v1";
const SINGLE_PRODUCT_CATEGORY_MIGRATION_KEY = "__migration_single_product_category_v1";
const LEADER_SALARY_CATALOG_INITIALIZED_KEY = "leaderSalaryCatalogInitialized";
const STAKING_CATALOG_INITIALIZED_KEY = "__migration_staking_catalog_initialized_v1";
const NEW_PURCHASE_EARNINGS_COPY =
  "Pour tout nouvel achat, les gains deviennent collectables après chaque période complète de 24 h. Après une collecte, attendez 24 h avant la suivante. Les montants non collectés s’accumulent; les achats antérieurs conservent leur calendrier.";
const NEW_PURCHASE_EARNINGS_POPUP_COPY =
  "🔥 Nouvel achat : collectez vos gains après chaque période complète de 24 h. Après une collecte, la suivante est disponible 24 h plus tard.";

async function migrateReferralCodes(): Promise<number> {
  return db.transaction(async (tx) => {
    const existingUsers = await tx.select().from(users).orderBy(asc(users.id));
    let migratedCount = 0;

    for (const user of existingUsers) {
      const originalCode = user.referralCode.trim();
      const normalizedCode = originalCode.toUpperCase();
      if (!normalizedCode) {
        throw new Error(`Utilisateur ${user.id} sans code de parrainage`);
      }

      // New-format codes are already safe to expose. Normalize any legacy
      // lowercase variant without creating an unnecessary alias.
      if (REFERRAL_CODE_PATTERN.test(normalizedCode)) {
        if (originalCode !== normalizedCode) {
          await tx.update(users)
            .set({ referralCode: normalizedCode })
            .where(eq(users.id, user.id));
          await tx.update(users)
            .set({ referredBy: normalizedCode })
            .where(sql`UPPER(${users.referredBy}) = ${normalizedCode}`);
          migratedCount++;
        }
        continue;
      }

      let newCode = "";
      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = generateReferralCode();
        const [currentCode] = await tx.select({ id: users.id })
          .from(users)
          .where(sql`UPPER(${users.referralCode}) = ${candidate}`);
        const [aliasCode] = await tx.select({ id: referralCodeAliases.id })
          .from(referralCodeAliases)
          .where(sql`UPPER(${referralCodeAliases.aliasCode}) = ${candidate}`);
        if (!currentCode && !aliasCode) {
          newCode = candidate;
          break;
        }
      }
      if (!newCode) {
        throw new Error(`Impossible de générer un nouveau code pour l'utilisateur ${user.id}`);
      }

      const [existingAlias] = await tx.select({ userId: referralCodeAliases.userId })
        .from(referralCodeAliases)
        .where(sql`UPPER(${referralCodeAliases.aliasCode}) = ${normalizedCode}`);
      if (existingAlias && existingAlias.userId !== user.id) {
        throw new Error(`Alias de parrainage en conflit: ${normalizedCode}`);
      }

      await tx.insert(referralCodeAliases)
        .values({ aliasCode: normalizedCode, userId: user.id })
        .onConflictDoNothing({ target: referralCodeAliases.aliasCode });

      await tx.update(users)
        .set({ referralCode: newCode })
        .where(eq(users.id, user.id));

      // Move all stored relationships to the new canonical code. Existing
      // links still resolve through referral_code_aliases.
      await tx.update(users)
        .set({ referredBy: newCode })
        .where(sql`UPPER(${users.referredBy}) = ${normalizedCode}`);

      migratedCount++;
    }

    return migratedCount;
  });
}

export async function seed() {
  console.log("Seeding database...");

  // ─── Schema migrations (run FIRST, before any table access) ─────────────────
  // Product series table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "product_series" (
      "id" serial PRIMARY KEY,
      "name" text NOT NULL,
      "sort_order" integer NOT NULL DEFAULT 0,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp NOT NULL DEFAULT now()
    )
  `);
  // New columns on products
  await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "product_type" text NOT NULL DEFAULT 'stability'`);
  await db.execute(sql`ALTER TABLE "products" ALTER COLUMN "product_type" SET DEFAULT 'stability'`);
  await db.execute(sql`UPDATE "products" SET "product_type" = 'stability' WHERE "product_type" IS NULL OR "product_type" = 'all'`);
  await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "series_id" integer REFERENCES "product_series"("id")`);
  await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "min_invite_count" integer NOT NULL DEFAULT 0`);
  await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "max_owned" integer NOT NULL DEFAULT 0`);
  await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "collect_at_end" boolean NOT NULL DEFAULT false`);
  await db.execute(sql`ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "stock_percentage" integer NOT NULL DEFAULT 0`);
  await db.execute(sql`ALTER TABLE "user_products" ADD COLUMN IF NOT EXISTS "last_collected_at" timestamp`);

  // Existing purchases did not store the product definition used at purchase.
  // Preserve the currently linked catalog values as their immutable baseline.
  await db.execute(sql`
    UPDATE "user_products" AS up
    SET "product_snapshot" = jsonb_build_object(
      'id', p."id",
      'name', p."name",
      'productType', p."product_type",
      'price', p."price"::text,
      'dailyEarnings', p."daily_earnings"::text,
      'cycleDays', p."cycle_days",
      'totalReturn', p."total_return"::text,
      'imageUrl', p."image_url",
      'isFree', p."is_free",
      'isActive', p."is_active",
      'sortOrder', p."sort_order",
      'seriesId', p."series_id",
      'minInviteCount', p."min_invite_count",
      'maxOwned', p."max_owned",
      'collectAtEnd', p."collect_at_end",
      'stockPercentage', p."stock_percentage",
      'isUnavailable', p."is_unavailable"
    )
    FROM "products" AS p
    WHERE up."product_id" = p."id"
      AND up."product_snapshot" IS NULL
  `);

  // Convert the old categorized catalog and purchase snapshots into one list.
  // Keep every financial field and snapshot payout schedule unchanged; store
  // the former schedule before replacing the category used by older purchases.
  const productCategoryConverted = await db.transaction(async (tx) => {
    const [claim] = await tx.insert(platformSettings)
      .values({ key: SINGLE_PRODUCT_CATEGORY_MIGRATION_KEY, value: "complete" })
      .onConflictDoNothing()
      .returning({ id: platformSettings.id });
    if (!claim) return false;

    await tx.execute(sql`
      UPDATE "user_products" AS up
      SET "product_snapshot" = jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(
                CASE
                  WHEN COALESCE(up."product_snapshot", '{}'::jsonb)->>'earningsMode'
                    IN ('daily_24h', 'daily_collectible_24h', 'legacy_explore_daily', 'legacy_cycle_end')
                  THEN COALESCE(up."product_snapshot", '{}'::jsonb)
                  ELSE jsonb_set(
                    COALESCE(up."product_snapshot", '{}'::jsonb),
                    '{earningsMode}',
                    to_jsonb(
                      CASE
                        WHEN COALESCE(up."product_snapshot"->>'productType', p."product_type", 'stability')
                          IN ('stability', 'all')
                        THEN 'legacy_explore_daily'
                        ELSE 'legacy_cycle_end'
                      END
                    ),
                    true
                  )
                END,
                '{productType}', to_jsonb('stability'::text), true
              ),
              '{seriesId}', 'null'::jsonb, true
            ),
            '{minInviteCount}', to_jsonb(0), true
          ),
          '{requiredVipLevel}', to_jsonb(0), true
        ),
        '{requiredInvestmentUsdt}', to_jsonb('0.00'::text), true
      ),
      "vip_level_awarded" = NULL
      FROM "products" AS p
      WHERE up."product_id" = p."id"
    `);
    await tx.execute(sql`
      UPDATE "products"
      SET "product_type" = 'stability',
          "series_id" = NULL,
          "min_invite_count" = 0,
          "required_vip_level" = 0,
          "required_investment_usdt" = 0
      WHERE "product_type" IS DISTINCT FROM 'stability'
         OR "series_id" IS NOT NULL
         OR "min_invite_count" <> 0
         OR "required_vip_level" <> 0
         OR "required_investment_usdt" <> 0
    `);
    await tx.execute(sql`DELETE FROM "product_series"`);
    await tx.execute(sql`
      DELETE FROM "platform_settings"
      WHERE "key" ~ '^vip[0-7]'
         OR "key" IN (
           'content_rulespage_productRangeTitle',
           'content_rulespage_exploreQuestion',
           'content_rulespage_exploreAnswer',
           'content_rulespage_parcoursQuestion',
           'content_rulespage_parcoursAnswer',
           'content_rulespage_offresQuestion',
           'content_rulespage_offresAnswer',
           'content_rulespage_productAccessQuestion',
           'content_rulespage_productAccessAnswer',
           'content_rulespage_vipProgressQuestion',
           'content_rulespage_vipProgressAnswer',
           'content_rulespage_vipThresholdsTitle',
           'content_rulespage_vipThresholdsAnswer',
           'content_rulespage_parcoursRequirementsQuestion',
           'content_rulespage_parcoursRequirementsAnswer'
         )
    `);
    return true;
  });
  if (productCategoryConverted) {
    console.log("Product catalog and purchase history converted to one category; financial records preserved");
  }

  // Create session table for connect-pg-simple (if not exists)
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "session" (
      "sid" varchar NOT NULL COLLATE "default",
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL,
      CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
    ) WITH (OIDS=FALSE)
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire")
  `);

  // Ensure countries table exists
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "countries" (
      "id" serial PRIMARY KEY,
      "code" text NOT NULL UNIQUE,
      "name" text NOT NULL,
      "currency" text NOT NULL,
      "phone_prefix" text NOT NULL,
      "operators" text NOT NULL DEFAULT '[]',
      "is_active" boolean NOT NULL DEFAULT true
    )
  `);

  // Check if admin already exists
  const adminPhone = "0501682811";
  const adminPhoneBlindIndex = createCustomerDataLookupBlindIndex(adminPhone, "users.phone");
  const existingAdmins = await db.select().from(users).where(
    adminPhoneBlindIndex
      ? or(
          eq(users.phoneBlindIndex, adminPhoneBlindIndex),
          sql`${users.phone} = ${adminPhone}`,
        )
      : sql`${users.phone} = ${adminPhone}`,
  );
  const existingAdmin = existingAdmins.find((user) => user.referralCode === "ADMIN1" || user.isSuperAdmin);
  const existingCiAccount = existingAdmins.find((user) => user.country === "CI");
  // Seed credentials are for initial account creation. Existing admin access
  // credentials are managed explicitly and must not be reset on every startup.
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminPin = process.env.ADMIN_PIN;

  if (!existingAdmin && existingCiAccount) {
    // Never promote an unrelated account just because it occupies the
    // reserved seed phone, and never retry an insert that violates the
    // phone/country uniqueness constraint.
    console.warn(
      "Initial super admin was not created because the reserved CI phone is already assigned to an account.",
    );
  } else if (!existingAdmin) {
    if (!adminPassword || !adminPin) {
      console.warn(
        "Initial super admin was not created; ADMIN_PASSWORD and ADMIN_PIN secrets are required.",
      );
    } else {
      await db.insert(users).values({
        ...encodeCustomerDataFields({
          fullName: "Super Admin",
          phone: adminPhone,
        }),
        country: "CI",
        password: await bcrypt.hash(adminPassword, 12),
        referralCode: "ADMIN1",
        balance: "0",
        isAdmin: true,
        isSuperAdmin: true,
        adminPin: await bcrypt.hash(adminPin, 12),
      });
      console.log("Super admin created");
    }
  } else {
    // Do not let startup credentials replace an existing administrator's
    // password or PIN. Credential changes belong to an explicit admin flow.
    await db
      .update(users)
      .set({ isAdmin: true, isSuperAdmin: true })
      .where(eq(users.id, existingAdmin.id));
    console.log("Super admin updated");
  }

  const migratedReferralCodes = await migrateReferralCodes();
  if (migratedReferralCodes > 0) {
    console.log(`${migratedReferralCodes} referral code(s) migrated; legacy aliases preserved`);
  }

  // Country defaults are a first-install bootstrap only. Do not recreate a
  // country after an administrator intentionally deletes it.
  const countryDefaults = [
    {
      code: "CI",
      name: "Côte d’Ivoire",
      currency: "USDT",
      phonePrefix: "225",
      operators: JSON.stringify(DEFAULT_WITHDRAWAL_OPERATORS_BY_COUNTRY.CI),
      isActive: true,
      autoPaymentEnabled: false,
    },
    {
      code: "TG",
      name: "Togo",
      currency: "USDT",
      phonePrefix: "228",
      operators: JSON.stringify(DEFAULT_WITHDRAWAL_OPERATORS_BY_COUNTRY.TG),
      isActive: true,
      autoPaymentEnabled: false,
    },
  ];

  const countryBootstrapClaimed = await db.transaction(async (tx) => {
    const [claim] = await tx.insert(platformSettings)
      .values({ key: COUNTRY_BOOTSTRAP_MIGRATION_KEY, value: "complete" })
      .onConflictDoNothing()
      .returning({ id: platformSettings.id });
    if (!claim) return false;

    const [existingCountry] = await tx.select({ id: countries.id }).from(countries).limit(1);
    if (existingCountry) return false;

    for (const countryData of countryDefaults) {
      await tx.insert(countries).values(countryData);
      console.log(`Country added: ${countryData.name}`);
    }
    return true;
  });
  if (!countryBootstrapClaimed) {
    console.log("Country bootstrap already completed or country settings already exist");
  }

  // Withdrawal operator settings are stored separately from deposit channels
  // and receiving numbers. Apply this country-specific policy once to existing
  // rows, then leave future administrator edits untouched.
  const withdrawalOperatorPolicyMigrated = await db.transaction(async (tx) => {
    const [claim] = await tx.insert(platformSettings)
      .values({ key: COUNTRY_WITHDRAWAL_OPERATOR_POLICY_MIGRATION_KEY, value: "complete" })
      .onConflictDoNothing()
      .returning({ id: platformSettings.id });
    if (!claim) return false;

    for (const [code, operators] of Object.entries(DEFAULT_WITHDRAWAL_OPERATORS_BY_COUNTRY)) {
      const [country] = await tx.select({ id: countries.id })
        .from(countries)
        .where(eq(countries.code, code))
        .limit(1);
      if (!country) continue;

      await tx.update(countries)
        .set({ operators: JSON.stringify(operators) })
        .where(eq(countries.id, country.id));
    }
    return true;
  });
  if (withdrawalOperatorPolicyMigrated) {
    console.log("Country withdrawal operators configured: CI=Wave; TG=TMoney, Moov");
  }

  // Remove obsolete configuration and content fields from the previous rules page.
  for (const obsoleteKey of [
    "signupBonus",
    "signupBonusEnabled",
    "signupBonusAmount",
    "content_rulespage_s4Title",
  ]) {
    await db.delete(platformSettings).where(eq(platformSettings.key, obsoleteKey));
  }

  // Product records are kept in the database and maintained through the admin panel.
  // Record the cutover without inserting, deleting, or changing catalog rows.
  await db.transaction(async (tx) => {
    const [claim] = await tx.insert(platformSettings)
      .values({ key: PRODUCT_CATALOG_INITIALIZED_KEY, value: "true" })
      .onConflictDoNothing()
      .returning({ id: platformSettings.id });
    if (claim) console.log("Product catalog remains database-managed");
  });

  // Seed the initial catalog once. Afterward, admins are authoritative: intentional
  // deletions must not be recreated on the next application start.
  const newRewardTasks = [
    { name: "🎁 Récompense 1", description: "3 membres actifs requis",  requiredInvites: 3,  reward: 1000,  sortOrder: 1 },
    { name: "🎁 Récompense 2", description: "10 membres actifs requis", requiredInvites: 10, reward: 3000,  sortOrder: 2 },
    { name: "🎁 Récompense 3", description: "30 membres actifs requis", requiredInvites: 30, reward: 5000,  sortOrder: 3 },
    { name: "🎁 Récompense 4", description: "50 membres actifs requis", requiredInvites: 50, reward: 10000, sortOrder: 4 },
    { name: "🎁 Récompense 5", description: "100 membres actifs requis", requiredInvites: 100, reward: 30, sortOrder: 5 },
    { name: "🎁 Récompense 6", description: "150 membres actifs requis", requiredInvites: 150, reward: 70, sortOrder: 6 },
    { name: "🎁 Récompense 7", description: "300 membres actifs requis", requiredInvites: 300, reward: 240, sortOrder: 7 },
    { name: "🎁 Récompense 8", description: "500 membres actifs requis", requiredInvites: 500, reward: 500, sortOrder: 8 },
  ];
  const taskCatalogInitializedKey = "taskRewardsCatalogInitialized";
  await db.transaction(async (tx) => {
    const [initializationClaim] = await tx.insert(platformSettings)
      .values({ key: taskCatalogInitializedKey, value: "true" })
      .onConflictDoNothing()
      .returning({ id: platformSettings.id });
    if (!initializationClaim) return;

    const existingTasks = await tx.select({ id: tasks.id }).from(tasks);
    if (existingTasks.length === 0) {
      await tx.insert(tasks).values(newRewardTasks);
      console.log("Initial reward task catalog seeded");
    } else {
      console.log(`Existing reward task catalog preserved (${existingTasks.length} tasks)`);
    }
  });

  // Starter leader-salary tiers are created once and remain editable in admin.
  // They start inactive so illustrative reward amounts cannot be claimed before review.
  await db.transaction(async (tx) => {
    const [initializationClaim] = await tx.insert(platformSettings)
      .values({ key: LEADER_SALARY_CATALOG_INITIALIZED_KEY, value: "true" })
      .onConflictDoNothing()
      .returning({ id: platformSettings.id });
    if (!initializationClaim) return;

    const existingTiers = await tx.select({ id: leaderSalaryTiers.id }).from(leaderSalaryTiers);
    if (existingTiers.length === 0) {
      await tx.insert(leaderSalaryTiers).values([...LEADER_SALARY_STARTER_TIERS]);
      console.log("Initial leader-salary tiers seeded as inactive drafts");
    } else {
      console.log(`Existing leader-salary tiers preserved (${existingTiers.length} tiers)`);
    }
  });

  // ── Seed deposit channels CI (Canal 1 & Wave) ─────────────────────────────
  const existingDepositChannels = await db.select().from(depositChannels)
    .then(rows => rows.filter(r => r.country === "CI"));
  const hasCanal1 = existingDepositChannels.some(r => r.name === "Canal 1");
  const existingWaveChannel = existingDepositChannels.find(
    r => r.name === "Wave" || r.name === "Canal 2",
  );
  const hasWaveChannel = !!existingWaveChannel;

  let canal1Id: number | null = existingDepositChannels.find(r => r.name === "Canal 1")?.id ?? null;
  let canal2Id: number | null = existingWaveChannel?.id ?? null;

  if (!hasCanal1) {
    const [c1] = await db.insert(depositChannels).values({
      name: "Canal 1", description: "Paiement automatique via WestPay", country: "CI",
      isActive: false, sortOrder: 1, createdBy: 1,
    }).returning();
    canal1Id = c1.id;
    console.log("Deposit channel seeded: Canal 1 (CI)");
  } else {
    await db.update(depositChannels)
      .set({ description: "Paiement automatique via WestPay", isActive: false, sortOrder: 1 })
      .where(eq(depositChannels.id, canal1Id!));
    console.log("Deposit channel preserved: Canal 1 (CI)");
  }
  if (!hasWaveChannel) {
    const [c2] = await db.insert(depositChannels).values({
      name: "Wave", description: "Paiement manuel Wave", country: "CI",
      isActive: false, sortOrder: 2, createdBy: 1,
    }).returning();
    canal2Id = c2.id;
    console.log("Deposit channel seeded: Wave (CI)");
  } else {
    await db.update(depositChannels)
      .set({ name: "Wave", description: "Paiement manuel Wave", isActive: false, sortOrder: 2 })
      .where(eq(depositChannels.id, canal2Id!));
    console.log("Deposit channel preserved: Wave (CI)");
  }

  // ── Seed the manual Wave number for CI — linked to the Wave channel ─────
  const existingNums = await db.select().from(paymentNumbers);
  const ciByOperator = Object.fromEntries(
    existingNums.filter(n => n.country === "CI").map(n => [n.operatorName, n])
  );

  const waveNumber = ciByOperator["Wave"];
  if (!waveNumber) {
    await db.insert(paymentNumbers).values({
      ownerName: "Konan Yao",
      phone: "0701234567",
      operatorName: "Wave",
      country: "CI",
      channelId: canal2Id,
      logoUrl: null,
      isActive: false,
      createdBy: 1,
    });
    console.log("Payment number seeded: Wave (CI, Wave channel)");
  } else {
    await db.update(paymentNumbers)
      .set({ channelId: canal2Id, isActive: false })
      .where(eq(paymentNumbers.id, waveNumber.id));
    console.log("Payment number linked to Wave channel: Wave (CI)");
  }

  // The site now accepts crypto deposits only. Keep old local-payment rows for
  // history/admin reference, but never seed or restore them as active methods.
  await db.update(depositChannels).set({ isActive: false });
  await db.update(paymentNumbers).set({ isActive: false });
  console.log("Legacy local-currency deposit methods disabled; records preserved");

  // Check if payment channels exist
  const existingChannels = await db.select().from(paymentChannels);
  if (existingChannels.length === 0) {
    await db.insert(paymentChannels).values([
      { name: "LeekPay", redirectUrl: "https://leekpay.com/pay", isApi: false },
      { name: "FedaPay", redirectUrl: "https://fedapay.com/payment", isApi: false },
    ]);
    console.log("Payment channels seeded");
  }

  // Check if settings exist - apply new values for new keys or update existing
  const existingSettings = await db.select().from(platformSettings);
  for (const obsoleteKey of [
    "taskLevel1Commission",
    "taskLevel2Commission",
    "taskLevel3Commission",
  ]) {
    await db.delete(platformSettings).where(eq(platformSettings.key, obsoleteKey));
  }
  const requiredSettings = [
    { key: "supportLink", value: DEFAULT_SUPPORT_TELEGRAM_URL },
    { key: "supportType", value: "telegram" },
    { key: "supportLabel", value: "Support client" },
    { key: "support2Link", value: "" },
    { key: "support2Type", value: "telegram" },
    { key: "support2Label", value: "Support client 2" },
    { key: "channelLink", value: "" },
    { key: "channelType", value: "telegram" },
    { key: "channelLabel", value: "Chaîne officielle" },
    { key: "groupLink", value: "" },
    { key: "groupType", value: "telegram" },
    { key: "groupLabel", value: "Groupe de discussion" },
    { key: "popupButtonLabel", value: "Rejoindre le groupe Telegram" },
    { key: "popupTitle", value: "Axiom Group" },
    { key: "popupLine1", value: "Bienvenue sur la plateforme." },
    { key: "popupLine2", value: "🤝 Dépôts sécurisés en USDT BEP20 — consultez le minimum sur l’écran de dépôt" },
    { key: "popupLine3", value: "💚 Les frais de retrait sont affichés avant confirmation." },
    { key: "popupLine4", value: "" },
    { key: "popupLine5", value: "👥 Invitez vos amis et gagnez des commissions" },
    { key: "popupLine6", value: NEW_PURCHASE_EARNINGS_POPUP_COPY },
    { key: "popupLine7", value: NEW_PURCHASE_EARNINGS_POPUP_COPY },
    { key: "popupLine8", value: "📖 Consultez les règles de la plateforme avant toute opération" },
    { key: "floatingSupportTarget", value: "support1" },
    { key: "supportEnabled", value: "true" },
    { key: "support2Enabled", value: "false" },
    { key: "channelEnabled", value: "true" },
    { key: "groupEnabled", value: "false" },
    { key: "minDepositUsdt", value: DEFAULT_MIN_DEPOSIT_USDT },
    { key: "depositPresetAmountsUsdt", value: DEFAULT_DEPOSIT_PRESET_AMOUNTS_USDT },
    { key: "minWithdrawalUsdt", value: DEFAULT_MIN_WITHDRAWAL_USDT },
    { key: "maxWithdrawalUsdt", value: DEFAULT_MAX_WITHDRAWAL_USDT },
    { key: "withdrawalEnabled", value: "true" },
    { key: "withdrawalMode", value: "manual" },
    { key: "withdrawalFees", value: String(DEFAULT_WITHDRAWAL_FEE_PERCENT) },
    { key: "withdrawalStartHour", value: DEFAULT_WITHDRAWAL_START_HOUR },
    { key: "withdrawalEndHour", value: DEFAULT_WITHDRAWAL_END_HOUR },
    { key: "withdrawalDays", value: DEFAULT_WITHDRAWAL_DAYS },
    { key: "maxWithdrawalsPerDay", value: DEFAULT_MAX_WITHDRAWALS_PER_DAY },
    { key: "level1Commission", value: DEFAULT_REFERRAL_COMMISSION_RATES.level1Commission },
    { key: "level2Commission", value: DEFAULT_REFERRAL_COMMISSION_RATES.level2Commission },
    { key: "soleaspayEnabled", value: "false" },
    { key: "soleaspayCountries", value: "" },
    { key: "soleaspayChannelName", value: "Soleaspay" },
    { key: "omnipayEnabled", value: "false" },
    { key: "omnipayChannelName", value: "OmniPay" },
    { key: "omnipayCallbackKey", value: "" },
    { key: "westpayMerchantSlug", value: "" },
    { key: "westpayWebhookSecret", value: "" },
    // Clés API WestPay par pays
    { key: "westpayApiKey_CI", value: "" },
    { key: "westpayApiKey_BF", value: "" },
    { key: "westpayApiKey_BJ", value: "" },
    { key: "westpayApiKey_TG", value: "" },
    { key: "westpayApiKey_CM", value: "" },
    { key: "westpayApiKey_ML", value: "" }, // gardé pour WestPay même si Mali retiré du login
    { key: "content_rulespage_productsTitle", value: "Produits" },
    { key: "content_rulespage_productsQuestion", value: "Comment choisir et acheter un produit ?" },
    { key: "content_rulespage_productsAnswer", value: "Tous les produits sont regroupés dans une seule liste. Consultez le prix, la durée et les gains indiqués sur chaque fiche avant de confirmer votre achat." },
    { key: "banner1Images", value: "[]" },
    { key: "banner2Images", value: "[]" },
  ];

  // Aucune clé n'est écrasée au redémarrage : toute valeur déjà en base est conservée
  // (les modifications admin persistent entre redémarrages)
  const FORCE_UPDATE_KEYS = new Set<string>();

  for (const settingData of requiredSettings) {
    const existing = existingSettings.find(s => s.key === settingData.key);
    if (!existing) {
      await db.insert(platformSettings).values(settingData);
      console.log(`Setting added: ${settingData.key}`);
    } else if (FORCE_UPDATE_KEYS.has(settingData.key)) {
      await db.update(platformSettings)
        .set({ value: settingData.value })
        .where(eq(platformSettings.key, settingData.key));
      console.log(`Setting updated: ${settingData.key}`);
    } else {
      console.log(`Setting preserved: ${settingData.key}`);
    }
  }

  if (!existingSettings.some(setting => setting.key === USDT_MINIMUM_LIMITS_MIGRATION_KEY)) {
    await db.transaction(async tx => {
      await tx.update(platformSettings)
        .set({ value: DEFAULT_MIN_DEPOSIT_USDT })
        .where(eq(platformSettings.key, "minDepositUsdt"));
      await tx.update(platformSettings)
        .set({ value: DEFAULT_MIN_WITHDRAWAL_USDT })
        .where(eq(platformSettings.key, "minWithdrawalUsdt"));
      await tx.insert(platformSettings)
        .values({ key: USDT_MINIMUM_LIMITS_MIGRATION_KEY, value: "1" })
        .onConflictDoNothing();
    });
    console.log("USDT deposit and withdrawal minimums updated to 10 and 0.5");
  }

  // Upgrade only untouched default settings and copy; preserve admin overrides.
  const knownDefaultSettingUpdates = [
    {
      key: "popupLine2",
      oldValue: "🤝 Dépôt minimum : 2 USDT — Dépôt sécurisé en USDT BEP20",
      newValue: "🤝 Dépôts sécurisés en USDT BEP20 — consultez le minimum sur l’écran de dépôt",
    },
    {
      key: "popupLine2",
      oldValue: "🤝 Dépôt minimum : 13 USDT — Dépôt sécurisé en USDT BEP20",
      newValue: "🤝 Dépôts sécurisés en USDT BEP20 — consultez le minimum sur l’écran de dépôt",
    },
    {
      key: "vip0Description",
      oldValue: "Membre inscrit n'ayant pas encore investi.",
      newValue: "Aucun achat Parcours n’a encore attribué de rang VIP.",
    },
    {
      key: "vip0Description",
      oldValue: "Membre n'ayant pas encore acheté de produit Parcours.",
      newValue: "Aucun achat Parcours n’a encore attribué de rang VIP.",
    },
    {
      key: "vip0Advantages",
      oldValue: "Accès à la plateforme. Possibilité de déposer et d'investir.",
      newValue: "Les produits Explore restent disponibles selon leurs conditions.",
    },
    {
      key: "vip1Description",
      oldValue: "Nouveau membre ayant réalisé son premier investissement.",
      newValue: "Rang attribué après l’achat du premier produit Parcours.",
    },
    {
      key: "vip1Description",
      oldValue: "Membre ayant réalisé son premier achat personnel payant dans Parcours.",
      newValue: "Rang attribué après l’achat du premier produit Parcours.",
    },
    {
      key: "vip1Advantages",
      oldValue: "Accès complet à la plateforme. Gains quotidiens. Commissions de parrainage actives.",
      newValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
    },
    {
      key: "vip2Description",
      oldValue: "Membre actif avec 3 filleuls directs (niveau A).",
      newValue: "Rang attribué par le deuxième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip2Description",
      oldValue: "Seuil d'investissement personnel cumulé dans Parcours atteint.",
      newValue: "Rang attribué par le deuxième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip2Advantages",
      oldValue: "Statut VIP 2. Reconnaissance de votre activité de recrutement.",
      newValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
    },
    {
      key: "vip3Description",
      oldValue: "Minimum 3 membres directs (A) ayant commencé à construire leur propre réseau (niveau B).",
      newValue: "Rang attribué par le troisième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip3Description",
      oldValue: "Seuil d'investissement personnel cumulé dans Parcours atteint.",
      newValue: "Rang attribué par le troisième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip3Advantages",
      oldValue: "Statut VIP 3. Équipe structurée sur 2 niveaux.",
      newValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
    },
    {
      key: "vip4Description",
      oldValue: "Minimum 100 membres dans l'équipe totale (niveaux A + B + C).",
      newValue: "Rang attribué par le quatrième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip4Description",
      oldValue: "Seuil d'investissement personnel cumulé dans Parcours atteint.",
      newValue: "Rang attribué par le quatrième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip4Advantages",
      oldValue: "Statut VIP 4. Leader d'équipe confirmé.",
      newValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
    },
    {
      key: "vip5Description",
      oldValue: "Minimum 300 membres dans l'équipe totale.",
      newValue: "Rang attribué par le cinquième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip5Description",
      oldValue: "Seuil d'investissement personnel cumulé dans Parcours atteint.",
      newValue: "Rang attribué par le cinquième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip5Advantages",
      oldValue: "Statut VIP 5. Ambassadeur de la plateforme.",
      newValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
    },
    {
      key: "vip6Description",
      oldValue: "Minimum 600 membres dans l'équipe totale.",
      newValue: "Rang attribué par le sixième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip6Description",
      oldValue: "Seuil d'investissement personnel cumulé dans Parcours atteint.",
      newValue: "Rang attribué par le sixième produit Parcours dans l’ordre du catalogue.",
    },
    {
      key: "vip6Advantages",
      oldValue: "Statut VIP 6. Partenaire élite.",
      newValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
    },
    {
      key: "vip7Description",
      oldValue: "Minimum 1 000 membres dans l'équipe totale.",
      newValue: "Rang maximal attribué par la progression des produits Parcours.",
    },
    {
      key: "vip7Description",
      oldValue: "Seuil d'investissement personnel cumulé dans Parcours atteint.",
      newValue: "Rang maximal attribué par la progression des produits Parcours.",
    },
    {
      key: "vip7Advantages",
      oldValue: "Statut VIP 7. Rang suprême. Reconnaissance maximale.",
      newValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
    },
    {
      key: "popupLine7",
      oldValue: "🔥 Les gains sont crédités chaque jour",
      newValue: "🔥 Explore : gains crédités toutes les 24 h; Parcours et Offres : en fin de cycle",
    },
    {
      key: "popupLine7",
      oldValue: "🔥 Le premier gain est disponible après l'achat. Collectez vos gains dans Revenu toutes les 24 heures",
      newValue: "🔥 Explore : gains crédités toutes les 24 h; Parcours et Offres : en fin de cycle",
    },
    {
      key: "popupLine7",
      oldValue: "🔥 Les gains sont crédités automatiquement à la fin du cycle du produit",
      newValue: "🔥 Explore : gains crédités toutes les 24 h; Parcours et Offres : en fin de cycle",
    },
    {
      key: "content_home_popupLine6",
      oldValue: "Les gains des produits sont crédités automatiquement à la fin de leur cycle.",
      newValue: "Explore : gains crédités après chaque période complète de 24 h; Parcours et Offres : gains crédités à la fin du cycle.",
    },
    {
      key: "content_orders_infoLine1",
      oldValue: "Les revenus du produit sont crédités automatiquement selon le cycle défini sur sa fiche.",
      newValue: "Explore : les gains sont crédités après chaque période complète de 24 h. Parcours et Offres : les gains sont crédités à la fin du cycle.",
    },
    {
      key: "content_orders_infoLine1",
      oldValue: "Le premier gain est disponible immédiatement après l'achat. Collectez vos gains dans la section Revenu, puis collectez un nouveau gain toutes les 24 heures.",
      newValue: "Explore : les gains sont crédités après chaque période complète de 24 h. Parcours et Offres : les gains sont crédités à la fin du cycle.",
    },
    {
      key: "content_orders_infoLine1",
      oldValue: "Les gains du produit sont crédités automatiquement sur le solde des gains à la fin du cycle indiqué. Aucune collecte manuelle n'est nécessaire.",
      newValue: "Explore : les gains sont crédités après chaque période complète de 24 h. Parcours et Offres : les gains sont crédités à la fin du cycle.",
    },
    {
      key: "content_rules_section3Body",
      oldValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Les revenus suivent le cycle défini sur la fiche du produit\n- Consultez les conditions du produit avant de confirmer",
      newValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Explore : gains après chaque période complète de 24 h; Parcours et Offres : gains à la fin du cycle\n- Consultez les conditions du produit avant de confirmer",
    },
    {
      key: "content_rules_section3Body",
      oldValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Le premier gain est disponible immédiatement après l'achat\n- Collectez vos gains dans la section Revenu, puis collectez un nouveau gain toutes les 24 heures",
      newValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Explore : gains après chaque période complète de 24 h; Parcours et Offres : gains à la fin du cycle\n- Consultez les conditions du produit avant de confirmer",
    },
    {
      key: "content_rules_section3Body",
      oldValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Les gains sont crédités automatiquement sur le solde des gains à la fin du cycle\n- Consultez les conditions du produit avant de confirmer",
      newValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Explore : gains après chaque période complète de 24 h; Parcours et Offres : gains à la fin du cycle\n- Consultez les conditions du produit avant de confirmer",
    },
    {
      key: "content_rulespage_exploreAnswer",
      oldValue: "Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Consultez chaque fiche pour connaître son prix et les revenus annoncés.",
      newValue: "Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Les gains Explore sont crédités sur le solde des gains après chaque période complète de 24 heures suivant l’achat, sans versement supplémentaire à la fin du cycle. Consultez chaque fiche pour connaître son prix et les revenus annoncés.",
    },
    {
      key: "content_rulespage_s1b2",
      oldValue: "Les revenus sont générés quotidiennement et accrédités sur votre solde de compte toutes les 24 heures.",
      newValue: "Les gains sont crédités automatiquement selon la catégorie : Explore après chaque période complète de 24 heures; Parcours et Offres à la fin du cycle. Aucune collecte manuelle n’est nécessaire.",
    },
    {
      key: "content_rulespage_s1b2",
      oldValue: "Le premier gain est disponible immédiatement après l'achat. Collectez vos gains dans la section Revenu, puis collectez un nouveau gain toutes les 24 heures.",
      newValue: "Les gains sont crédités automatiquement selon la catégorie : Explore après chaque période complète de 24 heures; Parcours et Offres à la fin du cycle. Aucune collecte manuelle n’est nécessaire.",
    },
    {
      key: "content_rulespage_s1b2",
      oldValue: "Les gains du produit sont crédités automatiquement sur le solde des gains à la fin de la durée indiquée. Aucune collecte manuelle n'est nécessaire.",
      newValue: "Les gains sont crédités automatiquement selon la catégorie : Explore après chaque période complète de 24 heures; Parcours et Offres à la fin du cycle. Aucune collecte manuelle n’est nécessaire.",
    },
    {
      key: "content_rulespage_parcoursAnswer",
      oldValue: "L’achat d’un produit Explore actif reste nécessaire, mais ne suffit pas à débloquer Parcours. Le premier produit Parcours exige aussi le niveau VIP 1; les produits suivants peuvent exiger un niveau supérieur selon leur fiche. Le niveau VIP dépend du total cumulé de vos achats personnels payants dans Explore, Parcours et Offres, selon les seuils USDT configurés par l’administration. Les achats sont comptés dès leur confirmation; les produits gratuits, attribués par l’administration et les achats de vos filleuls ne comptent pas.",
      newValue: "Un produit Explore actif reste obligatoire, mais ne suffit pas. Chaque fiche Parcours peut exiger un montant cumulatif d’investissement personnel avant l’achat. Tous vos achats personnels payants confirmés en USDT dans Explore, Parcours et Offres comptent pour ce montant; les produits gratuits, attribués par l’administration et les achats de filleuls ne comptent pas. Le premier produit Parcours n’exige pas de VIP préalable et attribue VIP 1 après l’achat.",
    },
    {
      key: "content_rulespage_productAccessAnswer",
      oldValue: "Oui. Il faut posséder au moins un produit Explore actif pour acheter Parcours ou Offres. Pour Parcours, il faut aussi atteindre le niveau VIP minimum du produit; le premier exige au moins VIP 1. Un produit terminé, révoqué ou inactif ne satisfait pas la condition Explore.",
      newValue: "Oui. Il faut posséder au moins un produit Explore actif pour acheter Parcours ou Offres. Chaque produit Parcours applique aussi son montant minimum configuré; le premier produit Parcours ne demande pas de VIP préalable. Un produit terminé, révoqué ou inactif ne satisfait pas la condition Explore.",
    },
    {
      key: "content_rulespage_vipProgressAnswer",
      oldValue: "Chaque niveau VIP, de VIP 1 à VIP 7, est débloqué lorsque le total cumulé de vos achats personnels payants atteint le seuil configuré par l’administration. Sont comptés les achats Explore, Parcours et Offres dès leur confirmation, sans attendre la fin du cycle. Les produits gratuits, attribués par l’administration et les achats de vos filleuls ne comptent pas. Certains produits Parcours exigent un niveau VIP minimum.",
      newValue: "Les rangs VIP sont attribués uniquement lors de l’achat d’un produit Parcours, selon l’ordre du catalogue : le premier attribue VIP 1, puis chaque produit suivant attribue le rang correspondant à sa position. Explore et Offres augmentent le total d’investissement personnel requis, mais ne donnent pas de rang VIP. Les achats personnels payants sont comptés dès leur confirmation; les produits gratuits, attribués par l’administration et les achats de filleuls sont exclus.",
    },
    {
      key: "content_rulespage_vipThresholdsTitle",
      oldValue: "Seuils actuels des niveaux VIP",
      newValue: "Montants requis par produit Parcours",
    },
    {
      key: "content_rulespage_vipThresholdsAnswer",
      oldValue: "Les montants ci-dessous sont les seuils cumulatifs configurés dans l’administration. Les achats personnels payants en USDT sont additionnés dès leur confirmation.",
      newValue: "L’administration configure le montant cumulatif minimum sur chaque fiche Parcours. Le total comprend les achats personnels payants confirmés en Explore, Parcours et Offres; l’achat du produit Parcours attribue ensuite le rang indiqué par l’ordre du catalogue.",
    },
    {
      key: "content_rulespage_parcoursRequirementsQuestion",
      oldValue: "Quel niveau VIP est requis pour chaque produit Parcours ?",
      newValue: "Quel montant et quel rang chaque produit Parcours applique-t-il ?",
    },
    {
      key: "content_rulespage_parcoursRequirementsAnswer",
      oldValue: "Le premier produit Parcours exige au minimum VIP 1; les niveaux minimums des autres fiches restent configurables. Le seuil USDT associé à chaque niveau est actualisé automatiquement. Il faut aussi posséder un produit Explore actif.",
      newValue: "Chaque produit affiche son montant minimum d’investissement personnel cumulé, le niveau VIP minimum d’accès et le rang qu’il attribue après achat. Le premier produit attribue VIP 1 sans exiger de VIP préalable; les suivants exigent automatiquement le rang précédent. Il faut aussi posséder un produit Explore actif.",
    },
  ];

  const vipAndFaqDefaultMigrations = [
    {
      key: "vip0Description",
      oldValue: "Aucun achat Parcours n’a encore attribué de rang VIP.",
      newValue: "Aucun achat d’offre VIP ou de produit Parcours n’a encore attribué de rang.",
    },
    {
      key: "vip0Advantages",
      oldValue: "Les produits Explore restent disponibles selon leurs conditions.",
      newValue: "Les offres restent accessibles selon leurs conditions.",
    },
    {
      key: "vip1Description",
      oldValue: "Rang attribué après l’achat du premier produit Parcours.",
      newValue: "Rang attribué après l’achat de la première offre de la séquence VIP.",
    },
    {
      key: "vip1Advantages",
      oldValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
      newValue: "Accès aux offres selon les conditions de chaque fiche.",
    },
    {
      key: "vip2Description",
      oldValue: "Rang attribué par le deuxième produit Parcours dans l’ordre du catalogue.",
      newValue: "Rang attribué par la deuxième offre de la séquence VIP.",
    },
    {
      key: "vip2Advantages",
      oldValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
      newValue: "Accès aux offres selon les conditions de chaque fiche.",
    },
    {
      key: "vip3Description",
      oldValue: "Rang attribué par le troisième produit Parcours dans l’ordre du catalogue.",
      newValue: "Rang attribué par la troisième offre de la séquence VIP.",
    },
    {
      key: "vip3Advantages",
      oldValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
      newValue: "Accès aux offres selon les conditions de chaque fiche.",
    },
    {
      key: "vip4Description",
      oldValue: "Rang attribué par le quatrième produit Parcours dans l’ordre du catalogue.",
      newValue: "Rang attribué par la quatrième offre de la séquence VIP.",
    },
    {
      key: "vip4Advantages",
      oldValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
      newValue: "Accès aux offres selon les conditions de chaque fiche.",
    },
    {
      key: "vip5Description",
      oldValue: "Rang attribué par le cinquième produit Parcours dans l’ordre du catalogue.",
      newValue: "Rang attribué par la cinquième offre de la séquence VIP.",
    },
    {
      key: "vip5Advantages",
      oldValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
      newValue: "Accès aux offres selon les conditions de chaque fiche.",
    },
    {
      key: "vip6Description",
      oldValue: "Rang attribué par le sixième produit Parcours dans l’ordre du catalogue.",
      newValue: "Rang attribué par la sixième offre de la séquence VIP.",
    },
    {
      key: "vip6Advantages",
      oldValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
      newValue: "Accès aux offres selon les conditions de chaque fiche.",
    },
    {
      key: "vip7Description",
      oldValue: "Rang maximal attribué par la progression des produits Parcours.",
      newValue: "Rang maximal attribué par la progression des offres VIP.",
    },
    {
      key: "vip7Advantages",
      oldValue: "Accès aux produits Parcours selon les conditions de chaque fiche.",
      newValue: "Accès aux offres selon les conditions de chaque fiche.",
    },
    {
      key: "content_rulespage_s1b2",
      oldValue: "Les gains sont crédités automatiquement selon la catégorie : Explore après chaque période complète de 24 heures; Parcours et Offres à la fin du cycle. Aucune collecte manuelle n’est nécessaire.",
      newValue: "Les gains sont crédités automatiquement selon la catégorie : Explore après chaque période complète de 24 heures; Parcours, Offres et VIP à la fin du cycle. Aucune collecte manuelle n’est nécessaire.",
    },
    {
      key: "content_rulespage_productRangeTitle",
      oldValue: "FAQ — Gamme des produits Explore, Parcours et Offres",
      newValue: "FAQ — Gamme des produits Explore, Parcours, Offres et VIP",
    },
    {
      key: "content_rulespage_vipProgressAnswer",
      oldValue: "Les rangs VIP sont attribués uniquement lors de l’achat d’un produit Parcours, selon l’ordre du catalogue : le premier attribue VIP 1, puis chaque produit suivant attribue le rang correspondant à sa position. Explore et Offres augmentent le total d’investissement personnel requis, mais ne donnent pas de rang VIP. Les achats personnels payants sont comptés dès leur confirmation; les produits gratuits, attribués par l’administration et les achats de filleuls sont exclus.",
      newValue: "Les rangs VIP sont attribués par les offres VIP et les produits Parcours selon l’ordre de la séquence : la première offre attribue VIP 1, puis chaque suivante attribue le rang correspondant. Les offres VIP n’exigent pas de produit Explore actif; les produits Parcours conservent leurs conditions. Explore et Offres ne donnent pas de rang VIP. Les achats personnels payants USDT sont comptés dès leur confirmation; les produits gratuits, attribués par l’administration et les achats de filleuls sont exclus.",
    },
    {
      key: "content_rulespage_earningsAnswer",
      oldValue: "Explore crédite les gains après chaque période complète de 24 heures. Parcours et Offres créditent leurs gains à la fin du cycle. Les crédits sont automatiques : aucune collecte manuelle n’est nécessaire.",
      newValue: "Explore crédite les gains après chaque période complète de 24 heures. Parcours, Offres et VIP créditent leurs gains à la fin du cycle. Les crédits sont automatiques : aucune collecte manuelle n’est nécessaire.",
    },
  ];
  knownDefaultSettingUpdates.push(...vipAndFaqDefaultMigrations);
  knownDefaultSettingUpdates.push(
    {
      key: "content_home_popupLine5",
      oldValue: "Les retraits et le support sont disponibles de 09:00 à 17:00.",
      newValue: "Les retraits sont disponibles de {{withdrawalStartHour}}h à {{withdrawalEndHour}}h.",
    },
    {
      key: "popupLine6",
      oldValue: "🕘 Retraits et support disponibles de 09:00 à 17:00",
      newValue: NEW_PURCHASE_EARNINGS_POPUP_COPY,
    },
    {
      key: "content_rules_section2Body",
      oldValue: "- Minimum : {{minWithdrawal}} USDT\n- Frais de retrait : {{withdrawalFees}} % retenus sur le montant demandé\n- Retraits disponibles uniquement sur une adresse USDT BEP20\n- Horaires : 09:00 - 17:00\n- Maximum 1 retrait par jour\n- Un produit actif et un portefeuille enregistré sont requis",
      newValue: "- Minimum : {{minWithdrawal}} USDT\n- Frais de retrait : {{withdrawalFees}} % retenus sur le montant demandé\n- Retraits disponibles uniquement sur une adresse USDT BEP20\n- Horaires : {{withdrawalStartHour}}:00 - {{withdrawalEndHour}}:00\n- Maximum {{maxWithdrawalsPerDay}} retrait(s) par jour\n- Un produit actif et un portefeuille enregistré sont requis",
    },
    {
      key: "content_rules_section4Body",
      oldValue: "- Les taux des niveaux 1, 2 et 3 sont ceux affichés dans les paramètres\n- Les commissions sont créditées selon les conditions du programme\n- Toute tentative de manipulation peut entraîner la suspension du compte",
      newValue: "- Les taux de tous les niveaux de parrainage sont affichés ci-dessous et suivent les paramètres de la plateforme.\n- Les commissions sont créditées selon les conditions du programme\n- Toute tentative de manipulation peut entraîner la suspension du compte",
    },
    {
      key: "content_withdrawal_instruction2",
      oldValue: "2. Un seul retrait par jour est autorisé, selon les paramètres actuels de la plateforme.",
      newValue: "2. La limite quotidienne est de {{maxWithdrawalsPerDay}} retrait(s), selon les paramètres actuels.",
    },
    {
      key: "content_withdrawal_instruction4",
      oldValue: "4. Les retraits sont disponibles de 09:00 à 17:00. Le délai de traitement dépend de la vérification de la demande.",
      newValue: "4. Les retraits sont disponibles de {{withdrawalStartHour}}:00 à {{withdrawalEndHour}}:00. Le délai de traitement dépend de la vérification de la demande.",
    },
  );

  for (const update of knownDefaultSettingUpdates) {
    const existing = existingSettings.find((setting) => setting.key === update.key);
    if (existing?.value === update.oldValue) {
      await db.update(platformSettings)
        .set({ value: update.newValue })
        .where(eq(platformSettings.key, update.key));
      console.log(`Default setting updated: ${update.key}`);
    }
  }

  const scheduleCopyMigrations: Array<{ key: string; oldValues: string[]; newValue: string }> = [
    {
      key: "popupLine6",
      oldValues: [
        "🔥 Nouvel achat : collectez vos gains sur la page Revenus après chaque période complète de 24 h.",
      ],
      newValue: NEW_PURCHASE_EARNINGS_POPUP_COPY,
    },
    {
      key: "popupLine7",
      oldValues: [
        "🔥 Explore : gains crédités toutes les 24 h; Parcours et Offres : en fin de cycle",
        "🔥 Explore : gains après chaque période complète de 24 h; Parcours et Offres : gains en fin de cycle",
        "🔥 Les gains sont crédités automatiquement à la fin du cycle du produit",
        "🔥 Nouvel achat : collectez vos gains sur la page Revenus après chaque période complète de 24 h.",
      ],
      newValue: NEW_PURCHASE_EARNINGS_POPUP_COPY,
    },
    {
      key: "content_home_popupLine6",
      oldValues: [
        "Explore : gains crédités après chaque période complète de 24 h; Parcours et Offres : gains crédités à la fin du cycle.",
        "Les gains des produits sont crédités automatiquement à la fin de leur cycle.",
        "Pour les nouveaux achats, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions.",
        "Pour les nouveaux achats, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.",
      ],
      newValue: NEW_PURCHASE_EARNINGS_COPY,
    },
    {
      key: "content_orders_infoLine1",
      oldValues: [
        "Explore : les gains sont crédités après chaque période complète de 24 h. Parcours et Offres : les gains sont crédités à la fin du cycle.",
        "Les revenus du produit sont crédités automatiquement selon le cycle défini sur sa fiche.",
        "Le premier gain est disponible immédiatement après l'achat. Collectez vos gains dans la section Revenu, puis collectez un nouveau gain toutes les 24 heures.",
        "Les gains du produit sont crédités automatiquement sur le solde des gains à la fin du cycle indiqué. Aucune collecte manuelle n'est nécessaire.",
        "Pour les nouveaux achats, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions.",
        "Pour les nouveaux achats, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.",
      ],
      newValue: NEW_PURCHASE_EARNINGS_COPY,
    },
    {
      key: "content_rules_section3Body",
      oldValues: [
        "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Explore : gains après chaque période complète de 24 h; Parcours et Offres : gains à la fin du cycle\n- Consultez les conditions du produit avant de confirmer",
        "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Les gains sont crédités automatiquement sur le solde des gains à la fin du cycle\n- Consultez les conditions du produit avant de confirmer",
        "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Le premier gain est disponible immédiatement après l'achat\n- Collectez vos gains dans la section Revenu, puis collectez un nouveau gain toutes les 24 heures",
        "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Pour les nouveaux achats, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l'achat\n- Les achats antérieurs gardent leurs conditions de crédit",
        "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Les gains des nouveaux achats deviennent collectables après chaque période complète de 24 h\n- Après une collecte, attendez 24 h avant la suivante; les gains non collectés s'accumulent",
      ],
      newValue: "- Chaque produit affiche son prix, sa durée et ses revenus avant l'achat\n- Les gains des nouveaux achats deviennent collectables après chaque période complète de 24 h\n- Après une collecte, attendez 24 h avant la suivante; les gains non collectés s'accumulent",
    },
    {
      key: "content_rulespage_exploreAnswer",
      oldValues: [
        "Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Consultez chaque fiche pour connaître son prix et les revenus annoncés.",
        "Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Les gains Explore sont crédités sur le solde des gains après chaque période complète de 24 heures suivant l’achat, sans versement supplémentaire à la fin du cycle. Consultez chaque fiche pour connaître son prix et les revenus annoncés.",
        "Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Pour tout nouvel achat, les gains sont crédités après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs gardent leurs conditions.",
        "Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Pour tout nouvel achat, les gains deviennent collectables sur la page Revenus après chaque période complète de 24 h à compter de l’achat. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.",
      ],
      newValue: "Explore est la gamme d’entrée obligatoire. Chaque produit Explore a une durée de 150 jours. Vous devez posséder au moins un produit Explore actif avant de pouvoir acheter un produit Parcours ou Offres. Pour tout nouvel achat, les gains deviennent collectables après chaque période complète de 24 h. Après une collecte, attendez 24 h avant la suivante. Les montants non collectés s’accumulent; les achats antérieurs gardent leurs conditions.",
    },
    {
      key: "content_rulespage_s1b2",
      oldValues: [
        "Les gains sont crédités automatiquement selon la catégorie : Explore après chaque période complète de 24 heures; Parcours et Offres à la fin du cycle. Aucune collecte manuelle n’est nécessaire.",
        "Les gains sont crédités automatiquement selon la catégorie : Explore après chaque période complète de 24 heures; Parcours, Offres et VIP à la fin du cycle. Aucune collecte manuelle n’est nécessaire.",
        "Explore : gains crédités après chaque période complète de 24 h; Parcours et Offres : gains crédités à la fin du cycle.",
        "Pour tout nouvel achat, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs conservent leur calendrier de gains. Aucune collecte manuelle n’est nécessaire.",
        "Pour tout nouvel achat, les gains deviennent collectables après chaque période complète de 24 h. Après une collecte, attendez 24 h avant la suivante. Les montants non collectés s’accumulent; les achats antérieurs conservent leur calendrier.",
      ],
      newValue: NEW_PURCHASE_EARNINGS_COPY,
    },
    {
      key: "content_rulespage_earningsAnswer",
      oldValues: [
        "Explore crédite les gains après chaque période complète de 24 heures. Parcours et Offres créditent leurs gains à la fin du cycle. Les crédits sont automatiques : aucune collecte manuelle n’est nécessaire.",
        "Explore crédite les gains après chaque période complète de 24 heures. Parcours, Offres et VIP créditent leurs gains à la fin du cycle. Les crédits sont automatiques : aucune collecte manuelle n’est nécessaire.",
        "Pour tout nouvel achat, les gains sont crédités automatiquement après chaque période complète de 24 h à compter de l’achat. Les achats antérieurs conservent leur calendrier de gains. Aucune collecte manuelle n’est nécessaire.",
        "Pour tout nouvel achat, les gains deviennent collectables après chaque période complète de 24 h. Après une collecte, attendez 24 h avant la suivante. Les montants non collectés s’accumulent; les achats antérieurs conservent leur calendrier.",
      ],
      newValue: NEW_PURCHASE_EARNINGS_COPY,
    },
  ];
  const settingsAfterDefaultMigrations = await db.select().from(platformSettings);
  for (const migration of scheduleCopyMigrations) {
    const current = settingsAfterDefaultMigrations.find((setting) => setting.key === migration.key);
    if (current && migration.oldValues.includes(current.value)) {
      await db.update(platformSettings)
        .set({ value: migration.newValue })
        .where(eq(platformSettings.key, migration.key));
      console.log(`Product earnings copy updated: ${migration.key}`);
    }
  }

  const retiredRewardCopyPattern =
    /(?:\b(?:bonus|prime)\b[\s\S]{0,60}\b(?:inscription|registration|sign[\s-]?up|welcome|bienvenue)\b|\b(?:inscription|registration|sign[\s-]?up|welcome|bienvenue)\b[\s\S]{0,60}\b(?:bonus|prime)\b)/i;
  const retiredRewardCopyReplacements: Record<string, string> = {
    popupLine4: "",
    content_home_popupLine6: NEW_PURCHASE_EARNINGS_COPY,
    content_rules_section5Title: "5. Sécurité",
    content_rules_section5Body: "Protégez votre compte et ne partagez jamais vos identifiants ou codes de validation.",
  };
  for (const setting of existingSettings) {
    if (
      !(setting.key.startsWith("content_") || setting.key.startsWith("popupLine")) ||
      !retiredRewardCopyPattern.test(setting.value)
    ) {
      continue;
    }
    await db.update(platformSettings)
      .set({ value: retiredRewardCopyReplacements[setting.key] ?? "" })
      .where(eq(platformSettings.key, setting.key));
    console.log(`Obsolete announcement copy cleared: ${setting.key}`);
  }

  const obsoletePaymentCopyPattern =
    /\b(?:XOF|FCFA)\b|mobile[\s-]?money|\b(?:wave|westpay)\b|orange\s+money|moov\s+money|tmoney/i;
  const currentAnnouncementCopy: Record<string, string> = {
    popupTitle: "Axiom Group",
    popupButtonLabel: "Rejoindre le groupe Telegram",
    popupConfirmLabel: "OK",
    popupLine1: "🚀 Bienvenue sur la plateforme.",
    popupLine2: "🤝 Dépôts crypto en USDT uniquement — utilisez le réseau indiqué sur la page de dépôt.",
    popupLine3: "💚 Les frais et le montant net sont affichés avant confirmation.",
    popupLine4: "",
    popupLine5: "👥 Invitez vos amis et gagnez des commissions",
    popupLine6: NEW_PURCHASE_EARNINGS_POPUP_COPY,
    popupLine7: NEW_PURCHASE_EARNINGS_POPUP_COPY,
    popupLine8: "📖 Consultez les règles de la plateforme avant toute opération",
    content_home_popupTitle: "Axiom Group",
    content_home_popupLine1: "Bienvenue sur la plateforme.",
    content_home_popupLine2: "Dépôts en USDT crypto uniquement. Utilisez le réseau indiqué sur la page de dépôt.",
    content_home_popupLine3: "Dépôt minimum : {{minDeposit}} USDT.",
    content_home_popupLine4: "Retrait minimum : {{minWithdrawal}} USDT. Frais de {{withdrawalFees}} %; retraits uniquement en USDT BEP20.",
    content_home_popupLine5: "Les retraits sont disponibles de {{withdrawalStartHour}}h à {{withdrawalEndHour}}h.",
    content_home_popupLine6: NEW_PURCHASE_EARNINGS_COPY,
    content_home_popupLine7: "Invitez vos amis et gagnez des commissions de parrainage.",
    content_home_popupLine8: "Consultez les règles de la plateforme avant toute opération.",
  };
  for (const setting of existingSettings) {
    const isAnnouncementSetting =
      setting.key === "popupTitle"
      || setting.key === "popupButtonLabel"
      || setting.key === "popupConfirmLabel"
      || /^popupLine[1-8]$/.test(setting.key)
      || setting.key.startsWith("content_home_popup");
    if (!isAnnouncementSetting || !obsoletePaymentCopyPattern.test(setting.value)) continue;
    await db.update(platformSettings)
      .set({ value: currentAnnouncementCopy[setting.key] ?? "" })
      .where(eq(platformSettings.key, setting.key));
    console.log(`Obsolete payment copy replaced in announcement: ${setting.key}`);
  }

  console.log("Settings check complete");

  // Staking product records are also database-owned and managed from the admin panel.
  // Record the cutover without inserting, deleting, or changing catalog rows.
  await db.transaction(async (tx) => {
    const [claim] = await tx.insert(platformSettings)
      .values({ key: STAKING_CATALOG_INITIALIZED_KEY, value: "true" })
      .onConflictDoNothing()
      .returning({ id: platformSettings.id });
    if (claim) console.log("Staking catalog remains database-managed");
  });

  console.log("Database seeding complete!");
}
