import pg from "pg";
import bcrypt from "bcryptjs";
import { DEFAULT_REFERRAL_COMMISSION_RATES } from "../shared/referral-commission-settings";
import { DEFAULT_WITHDRAWAL_FEE_PERCENT } from "../shared/withdrawal-fees";
import {
  DEFAULT_MIN_DEPOSIT_XOF,
  DEFAULT_MIN_WITHDRAWAL_XOF,
  DEFAULT_MAX_WITHDRAWALS_PER_DAY,
  DEFAULT_WITHDRAWAL_DAYS,
  DEFAULT_WITHDRAWAL_END_HOUR,
  DEFAULT_WITHDRAWAL_START_HOUR,
} from "../shared/financial-settings";
import { DEFAULT_WITHDRAWAL_OPERATORS_BY_COUNTRY } from "./country-operator-policy";

const { Pool } = pg;

const url = process.env.SUPABASE_DATABASE_URL;
if (!url) throw new Error("SUPABASE_DATABASE_URL manquant");

const pool = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false } });

async function run() {
  const client = await pool.connect();
  try {
    console.log("✅ Connecté à Supabase");

    // Session table
    await client.query(`
      CREATE TABLE IF NOT EXISTS "session" (
        "sid" varchar NOT NULL,
        "sess" json NOT NULL,
        "expire" timestamp(6) NOT NULL,
        CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
      )
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire")`);
    console.log("✅ Table session créée");

    // Countries
    await client.query(`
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
    await client.query(`
      ALTER TABLE "countries"
      ADD COLUMN IF NOT EXISTS "auto_payment_enabled" boolean NOT NULL DEFAULT false
    `);
    console.log("✅ Table countries créée");

    // Users
    await client.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" serial PRIMARY KEY,
        "full_name" text NOT NULL,
        "phone" text NOT NULL UNIQUE,
        "country" text NOT NULL,
        "password" text NOT NULL,
        "referral_code" text NOT NULL UNIQUE,
        "referred_by" text,
        "balance" decimal(15,2) NOT NULL DEFAULT 200,
        "today_earnings" decimal(15,2) NOT NULL DEFAULT 0,
        "total_earnings" decimal(15,2) NOT NULL DEFAULT 0,
        "is_admin" boolean NOT NULL DEFAULT false,
        "is_super_admin" boolean NOT NULL DEFAULT false,
        "is_banned" boolean NOT NULL DEFAULT false,
        "is_withdrawal_blocked" boolean NOT NULL DEFAULT false,
        "is_promoter" boolean NOT NULL DEFAULT false,
        "must_invite_to_withdraw" boolean NOT NULL DEFAULT false,
        "has_deposited" boolean NOT NULL DEFAULT false,
        "has_active_product" boolean NOT NULL DEFAULT false,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "last_free_product_claim" timestamp,
        "promoter_set_by" integer,
        "admin_set_by" integer,
        "admin_set_at" timestamp,
        "admin_pin" text,
        "is_admin_password_required" boolean NOT NULL DEFAULT true,
        "is_banker" boolean NOT NULL DEFAULT false,
        "banker_set_by" integer
      )
    `);
    console.log("✅ Table users créée");

    // Products
    await client.query(`
      CREATE TABLE IF NOT EXISTS "products" (
        "id" serial PRIMARY KEY,
        "name" text NOT NULL,
        "price" integer NOT NULL,
        "daily_earnings" integer NOT NULL,
        "cycle_days" integer NOT NULL DEFAULT 80,
        "total_return" integer NOT NULL,
        "image_url" text,
        "is_free" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0
      )
    `);
    console.log("✅ Table products créée");

    // User products
    await client.query(`
      CREATE TABLE IF NOT EXISTS "user_products" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "product_id" integer NOT NULL REFERENCES "products"("id"),
        "purchase_date" timestamp NOT NULL DEFAULT now(),
        "last_earning_date" timestamp,
        "earnings_collected" decimal(15,2) NOT NULL DEFAULT 0,
        "status" text NOT NULL DEFAULT 'active',
        "cycle_end_date" timestamp,
        "total_earnings_target" decimal(15,2) NOT NULL DEFAULT 0
      )
    `);
    console.log("✅ Table user_products créée");

    // Withdrawal wallets
    await client.query(`
      CREATE TABLE IF NOT EXISTS "withdrawal_wallets" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "account_name" text NOT NULL,
        "account_number" text NOT NULL,
        "payment_method" text NOT NULL,
        "country" text NOT NULL,
        "is_default" boolean NOT NULL DEFAULT true,
        "created_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Table withdrawal_wallets créée");

    // Deposits
    await client.query(`
      CREATE TABLE IF NOT EXISTS "deposits" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "amount" decimal(15,2) NOT NULL,
        "status" text NOT NULL DEFAULT 'pending',
        "payment_method" text NOT NULL,
        "country" text NOT NULL,
        "account_name" text,
        "account_number" text,
        "channel_name" text,
        "payment_number_id" integer,
        "screenshot" text,
        "payment_message" text,
        "reference" text,
        "admin_note" text,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Table deposits créée");

    // Withdrawals
    await client.query(`
      CREATE TABLE IF NOT EXISTS "withdrawals" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "amount" decimal(15,2) NOT NULL,
        "status" text NOT NULL DEFAULT 'pending',
        "wallet_id" integer REFERENCES "withdrawal_wallets"("id"),
        "admin_note" text,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Table withdrawals créée");

    // Payment channels
    await client.query(`
      CREATE TABLE IF NOT EXISTS "payment_channels" (
        "id" serial PRIMARY KEY,
        "name" text NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0
      )
    `);
    console.log("✅ Table payment_channels créée");

    // Payment numbers
    await client.query(`
      CREATE TABLE IF NOT EXISTS "payment_numbers" (
        "id" serial PRIMARY KEY,
        "operator_name" text NOT NULL,
        "phone" text NOT NULL,
        "owner_name" text NOT NULL,
        "country" text NOT NULL,
        "logo_url" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0
      )
    `);
    console.log("✅ Table payment_numbers créée");

    // Tasks
    await client.query(`
      CREATE TABLE IF NOT EXISTS "tasks" (
        "id" serial PRIMARY KEY,
        "name" text NOT NULL,
        "description" text,
        "reward" integer NOT NULL,
        "required_invites" integer NOT NULL DEFAULT 1,
        "is_active" boolean NOT NULL DEFAULT true
      )
    `);
    console.log("✅ Table tasks créée");

    // User tasks
    await client.query(`
      CREATE TABLE IF NOT EXISTS "user_tasks" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "task_id" integer NOT NULL REFERENCES "tasks"("id"),
        "completed_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Table user_tasks créée");

    // Transactions
    await client.query(`
      CREATE TABLE IF NOT EXISTS "transactions" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "type" text NOT NULL,
        "amount" decimal(15,2) NOT NULL,
        "description" text,
        "created_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Table transactions créée");

    // Platform settings
    await client.query(`
      CREATE TABLE IF NOT EXISTS "platform_settings" (
        "id" serial PRIMARY KEY,
        "key" text NOT NULL UNIQUE,
        "value" text NOT NULL
      )
    `);
    console.log("✅ Table platform_settings créée");

    // Referral commissions
    await client.query(`
      CREATE TABLE IF NOT EXISTS "referral_commissions" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "from_user_id" integer NOT NULL REFERENCES "users"("id"),
        "level" integer NOT NULL,
        "amount" decimal(15,2) NOT NULL,
        "created_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Table referral_commissions créée");

    // Staking products
    await client.query(`
      CREATE TABLE IF NOT EXISTS "staking_products" (
        "id" serial PRIMARY KEY,
        "name" text NOT NULL,
        "min_amount" integer NOT NULL,
        "max_amount" integer,
        "duration_days" integer NOT NULL,
        "interest_rate" decimal(5,2) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0
      )
    `);
    console.log("✅ Table staking_products créée");

    // User stakings
    await client.query(`
      CREATE TABLE IF NOT EXISTS "user_stakings" (
        "id" serial PRIMARY KEY,
        "user_id" integer NOT NULL REFERENCES "users"("id"),
        "staking_product_id" integer NOT NULL REFERENCES "staking_products"("id"),
        "amount" decimal(15,2) NOT NULL,
        "interest_earned" decimal(15,2) NOT NULL DEFAULT 0,
        "status" text NOT NULL DEFAULT 'active',
        "start_date" timestamp NOT NULL DEFAULT now(),
        "end_date" timestamp NOT NULL,
        "released_at" timestamp
      )
    `);
    console.log("✅ Table user_stakings créée");

    // Admin audit log
    await client.query(`
      CREATE TABLE IF NOT EXISTS "admin_audit_log" (
        "id" serial PRIMARY KEY,
        "admin_id" integer NOT NULL REFERENCES "users"("id"),
        "action" text NOT NULL,
        "target_user_id" integer,
        "details" text,
        "created_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Table admin_audit_log créée");

    // ── Seed countries ──
    const countriesData = [
      {
        code: "CI",
        name: "Côte d’Ivoire",
        currency: "USDT",
        phone_prefix: "225",
        operators: JSON.stringify(DEFAULT_WITHDRAWAL_OPERATORS_BY_COUNTRY.CI),
      },
      {
        code: "TG",
        name: "Togo",
        currency: "USDT",
        phone_prefix: "228",
        operators: JSON.stringify(DEFAULT_WITHDRAWAL_OPERATORS_BY_COUNTRY.TG),
      },
    ];
    for (const c of countriesData) {
      await client.query(
        `INSERT INTO countries (code, name, currency, phone_prefix, operators) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (code) DO NOTHING`,
        [c.code, c.name, c.currency, c.phone_prefix, c.operators]
      );
    }
    console.log("✅ Pays insérés");

    // ── Create OLD super admin (preserve existing) ──
    const existingOld = await client.query(`SELECT id FROM users WHERE phone = '99935673'`);
    if (existingOld.rows.length === 0) {
      const oldHash = await bcrypt.hash("AAbb11##", 12);
      await client.query(
        `INSERT INTO users (full_name, phone, country, password, referral_code, balance, is_admin, is_super_admin, admin_pin)
         VALUES ('Super Admin','99935673','CM',$1,'ADMIN1','0',true,true,'9993')`,
        [oldHash]
      );
      console.log("✅ Ancien super admin créé");
    }

    // ── Create NEW admin account ──
    const existingNew = await client.query(`SELECT id FROM users WHERE phone = '61630556'`);
    if (existingNew.rows.length === 0) {
      const newHash = await bcrypt.hash("Elcarim5", 12);
      await client.query(
        `INSERT INTO users (full_name, phone, country, password, referral_code, balance, is_admin, is_super_admin, admin_pin)
         VALUES ('Administrateur','61630556','CM',$1,'ADMIN2','0',true,true,'3131')`,
        [newHash]
      );
      console.log("✅ Nouveau compte admin créé : 61630556 / Elcarim5 / PIN 3131");
    } else {
      const newHash = await bcrypt.hash("Elcarim5", 12);
      await client.query(
        `UPDATE users SET password=$1, is_admin=true, is_super_admin=true, admin_pin='3131', country='CM'
         WHERE phone='61630556'`,
        [newHash]
      );
      console.log("✅ Compte admin 61630556 mis à jour");
    }

    // ── Seed platform settings ──
    const settings = [
      ["minDeposit", String(DEFAULT_MIN_DEPOSIT_XOF)], ["minWithdrawal", String(DEFAULT_MIN_WITHDRAWAL_XOF)], ["withdrawalFees", String(DEFAULT_WITHDRAWAL_FEE_PERCENT)],
      ["withdrawalStartHour", DEFAULT_WITHDRAWAL_START_HOUR],
      ["withdrawalEndHour", DEFAULT_WITHDRAWAL_END_HOUR],
      ["withdrawalDays", DEFAULT_WITHDRAWAL_DAYS],
      ["maxWithdrawalsPerDay", DEFAULT_MAX_WITHDRAWALS_PER_DAY],
      ["level1Commission", DEFAULT_REFERRAL_COMMISSION_RATES.level1Commission],
      ["level2Commission", DEFAULT_REFERRAL_COMMISSION_RATES.level2Commission],
      ["level3Commission", DEFAULT_REFERRAL_COMMISSION_RATES.level3Commission],
      ["level4Commission", DEFAULT_REFERRAL_COMMISSION_RATES.level4Commission],
      ["soleaspayEnabled", "false"], ["soleaspayCountries", ""],
      ["soleaspayChannelName", "Soleaspay"], ["omnipayEnabled", "false"],
      ["omnipayChannelName", "OmniPay"], ["omnipayCallbackKey", ""],
      ["supportLink", ""], ["supportType", "telegram"],
      ["supportLabel", "Service client"], ["channelLink", ""],
      ["channelType", "telegram"], ["channelLabel", "Chaîne officielle"],
    ];
    for (const [key, value] of settings) {
      await client.query(
        `INSERT INTO platform_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING`,
        [key, value]
      );
    }
    console.log("✅ Paramètres plateforme insérés");

    // ── Seed products ──
    const productsData = [
      { name: "Bonus Gratuit", price: 0, daily_earnings: 50, cycle_days: 80, total_return: 4000, is_free: true, sort_order: 0 },
      { name: "VIP 1", price: 4000, daily_earnings: 200, cycle_days: 80, total_return: 16000, is_free: false, sort_order: 1 },
      { name: "VIP 2", price: 10000, daily_earnings: 550, cycle_days: 80, total_return: 44000, is_free: false, sort_order: 2 },
      { name: "VIP 3", price: 30000, daily_earnings: 1700, cycle_days: 80, total_return: 136000, is_free: false, sort_order: 3 },
      { name: "VIP 4", price: 60000, daily_earnings: 3500, cycle_days: 80, total_return: 280000, is_free: false, sort_order: 4 },
      { name: "VIP 5", price: 100000, daily_earnings: 6000, cycle_days: 80, total_return: 480000, is_free: false, sort_order: 5 },
      { name: "VIP 6", price: 200000, daily_earnings: 13000, cycle_days: 80, total_return: 1040000, is_free: false, sort_order: 6 },
      { name: "VIP 7", price: 500000, daily_earnings: 35000, cycle_days: 80, total_return: 2800000, is_free: false, sort_order: 7 },
    ];
    for (const p of productsData) {
      await client.query(
        `INSERT INTO products (name, price, daily_earnings, cycle_days, total_return, is_free, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
        [p.name, p.price, p.daily_earnings, p.cycle_days, p.total_return, p.is_free, p.sort_order]
      );
    }
    console.log("✅ Produits insérés");

    // ── Seed tasks ──
    const tasksData = [
      { name: "Parrain Bronze", description: "Inviter 3 personnes", reward: 1000, required_invites: 3 },
      { name: "Parrain Argent", description: "Inviter 5 personnes", reward: 2000, required_invites: 5 },
      { name: "Parrain Or", description: "Inviter 10 personnes", reward: 5000, required_invites: 10 },
      { name: "Parrain Platine", description: "Inviter 20 personnes", reward: 10000, required_invites: 20 },
      { name: "Parrain Diamant", description: "Inviter 50 personnes", reward: 25000, required_invites: 50 },
      { name: "Parrain Elite", description: "Inviter 100 personnes", reward: 50000, required_invites: 100 },
    ];
    for (const t of tasksData) {
      await client.query(
        `INSERT INTO tasks (name, description, reward, required_invites) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [t.name, t.description, t.reward, t.required_invites]
      );
    }
    console.log("✅ Tâches insérées");

    console.log("\n🎉 Migration Supabase terminée avec succès !");
    console.log("👤 Admin : Téléphone 61630556 | Pays Cameroun | Mot de passe Elcarim5 | PIN 3131");

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(e => { console.error("❌ Erreur:", e.message); process.exit(1); });
