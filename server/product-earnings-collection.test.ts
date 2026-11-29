import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { and, eq } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { platformSettings, products, transactions, userProducts, users } from "@shared/schema";

function findPostgresBinDir(): string | undefined {
  try {
    return execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();
  } catch {
    try {
      return path.dirname(execFileSync("which", ["initdb"], { encoding: "utf8" }).trim());
    } catch {
      return undefined;
    }
  }
}

async function getAvailableLocalPort(): Promise<number> {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve a local port");
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

function createTableSql(table: Parameters<typeof getTableConfig>[0]): string {
  const config = getTableConfig(table);
  const columns = config.columns.map((column) => {
    const primaryKey = column.name === "id" ? " PRIMARY KEY" : "";
    return `"${column.name}" ${column.getSQLType()}${primaryKey}`;
  });
  return `CREATE TABLE "${config.name}" (${columns.join(", ")})`;
}

const postgresBinDir = findPostgresBinDir();
const hasLocalPostgres = !!postgresBinDir &&
  ["initdb", "pg_ctl"].every((command) => {
    try {
      execFileSync(path.join(postgresBinDir, command), ["--version"], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  });

test("manual collection credits new purchases exactly once and leaves older schedules unchanged", {
  skip: !hasLocalPostgres && "Local PostgreSQL binaries are required for the isolated storage integration test",
}, async () => {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousSupabaseDatabaseUrl = process.env.SUPABASE_DATABASE_URL;
  const dataDir = await mkdtemp(path.join(tmpdir(), "product-earnings-test-"));
  const port = await getAvailableLocalPort();
  let pool: typeof import("./db").pool | undefined;
  let postgresStarted = false;

  try {
    const initdb = path.join(postgresBinDir!, "initdb");
    const pgCtl = path.join(postgresBinDir!, "pg_ctl");
    execFileSync(initdb, ["-D", dataDir, "-A", "trust", "-U", "runner"], { stdio: "ignore" });
    execFileSync(pgCtl, [
      "-D", dataDir,
      "-l", path.join(dataDir, "postgres.log"),
      "-o", `-h 127.0.0.1 -p ${port} -c listen_addresses=127.0.0.1 -c unix_socket_directories=${dataDir}`,
      "-w", "start",
    ], { stdio: "ignore" });
    postgresStarted = true;

    delete process.env.SUPABASE_DATABASE_URL;
    process.env.DATABASE_URL = `postgres://runner@127.0.0.1:${port}/postgres`;
    const database = await import("./db");
    pool = database.pool;
    for (const table of [users, products, userProducts, transactions, platformSettings]) {
      await pool.query(createTableSql(table));
    }

    const { DatabaseStorage, ProductEarningsCollectionError } = await import("./storage");
    const storage = new DatabaseStorage();
    const [user] = await database.db.insert(users).values({
      fullName: "Test Collection",
      phone: "",
      country: "CI",
      password: "unused-test-password",
      referralCode: "TESTCOLLECT1",
      balanceUsdt: "100.00",
      totalEarningsUsdt: "0",
      todayEarningsUsdt: "0",
    }).returning();
    const [otherUser] = await database.db.insert(users).values({
      fullName: "Other Test Member",
      phone: "",
      country: "CI",
      password: "unused-test-password",
      referralCode: "TESTCOLLECT2",
      totalEarningsUsdt: "0",
      todayEarningsUsdt: "0",
    }).returning();
    const [product] = await database.db.insert(products).values({
      name: "Test USDT product",
      currency: "USDT",
      market: "international",
      price: "10.00",
      dailyEarnings: "0.25",
      cycleDays: 10,
      totalReturn: "2.50",
      isFree: false,
      isActive: true,
      stockPercentage: 0,
      isUnavailable: false,
      collectAtEnd: true,
    }).returning();

    const purchasedBatch = await storage.purchaseProducts(user.id, product.id, 1);
    const newUserPurchase = purchasedBatch.purchases[0];
    assert.equal(newUserPurchase.productSnapshot?.earningsMode, "daily_collectible_24h");

    const purchaseDate = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const createPurchase = async (
      earningsMode: string,
      dailyEarnings: string,
      daysRemaining = 8,
    ) => {
      const snapshot = {
        ...product,
        dailyEarnings,
        earningsMode,
      };
      const [purchase] = await database.db.insert(userProducts).values({
        userId: user.id,
        productId: product.id,
        productSnapshot: snapshot as any,
        purchaseDate,
        lastEarningDate: purchaseDate,
        daysRemaining,
        totalEarned: "0",
        pendingEarnings: "0",
        earningsPaidAt: null,
        isActive: true,
      }).returning();
      return purchase;
    };

    const manualPurchase = await createPurchase("daily_collectible_24h", "0.25");
    const completedManualPurchase = await createPurchase("daily_collectible_24h", "0.05", 2);
    const olderAutomaticPurchase = await createPurchase("daily_24h", "0.10");
    const legacyCycleEndPurchase = await createPurchase("legacy_cycle_end", "0.25");

    await storage.processEarningsForUser(user.id);
    await assert.rejects(
      storage.collectUserProductEarnings(otherUser.id, manualPurchase.id),
      (error: unknown) =>
        error instanceof ProductEarningsCollectionError && error.code === "not_found",
    );

    const [afterAccrual] = await database.db.select().from(users).where(eq(users.id, user.id));
    const accruedPurchases = await database.db.select().from(userProducts);
    assert.equal(afterAccrual.totalEarningsUsdt, "0.20000000");
    assert.equal(accruedPurchases.find((purchase) => purchase.id === manualPurchase.id)?.pendingEarnings, "0.50");
    assert.equal(accruedPurchases.find((purchase) => purchase.id === completedManualPurchase.id)?.pendingEarnings, "0.10");
    assert.equal(accruedPurchases.find((purchase) => purchase.id === completedManualPurchase.id)?.isActive, false);
    assert.equal(accruedPurchases.find((purchase) => purchase.id === completedManualPurchase.id)?.earningsPaidAt, null);
    assert.equal(accruedPurchases.find((purchase) => purchase.id === olderAutomaticPurchase.id)?.pendingEarnings, "0.00");
    assert.equal(accruedPurchases.find((purchase) => purchase.id === legacyCycleEndPurchase.id)?.pendingEarnings, "0.00");
    assert.equal(accruedPurchases.find((purchase) => purchase.id === legacyCycleEndPurchase.id)?.totalEarned, "0.50");

    const claims = await Promise.allSettled([
      storage.collectUserProductEarnings(user.id, manualPurchase.id),
      storage.collectUserProductEarnings(user.id, manualPurchase.id),
    ]);
    assert.equal(claims.filter((claim) => claim.status === "fulfilled").length, 1);
    const rejectedClaim = claims.find((claim) => claim.status === "rejected");
    assert.ok(rejectedClaim && rejectedClaim.status === "rejected");
    assert.ok(rejectedClaim.reason instanceof ProductEarningsCollectionError);
    assert.equal(rejectedClaim.reason.code, "not_ready");

    const completedClaim = await storage.collectUserProductEarnings(user.id, completedManualPurchase.id);
    assert.equal(completedClaim.amount, "0.10");

    await database.db.update(userProducts)
      .set({ lastEarningDate: new Date(Date.now() - 25 * 60 * 60 * 1000) })
      .where(eq(userProducts.id, manualPurchase.id));
    await assert.rejects(
      storage.collectUserProductEarnings(user.id, manualPurchase.id),
      (error: unknown) =>
        error instanceof ProductEarningsCollectionError && error.code === "not_ready",
    );
    const [cooldownBlockedPurchase] = await database.db.select()
      .from(userProducts)
      .where(eq(userProducts.id, manualPurchase.id));
    assert.equal(cooldownBlockedPurchase.pendingEarnings, "0.25");

    await database.db.update(userProducts)
      .set({ lastCollectedAt: new Date(Date.now() - 25 * 60 * 60 * 1000) })
      .where(eq(userProducts.id, manualPurchase.id));
    const secondCollection = await storage.collectUserProductEarnings(user.id, manualPurchase.id);
    assert.equal(secondCollection.amount, "0.25");

    await assert.rejects(
      storage.collectUserProductEarnings(user.id, legacyCycleEndPurchase.id),
      (error: unknown) =>
        error instanceof ProductEarningsCollectionError && error.code === "not_collectible",
    );

    const [afterCollection] = await database.db.select().from(users).where(eq(users.id, user.id));
    const finalPurchases = await database.db.select().from(userProducts);
    const earningTransactions = await database.db.select()
      .from(transactions)
      .where(and(
        eq(transactions.userId, user.id),
        eq(transactions.type, "earning"),
      ));

    assert.equal(afterCollection.totalEarningsUsdt, "1.05000000");
    assert.equal(finalPurchases.find((purchase) => purchase.id === manualPurchase.id)?.pendingEarnings, "0.00");
    assert.ok(finalPurchases.find((purchase) => purchase.id === manualPurchase.id)?.lastCollectedAt);
    assert.ok(finalPurchases.find((purchase) => purchase.id === completedManualPurchase.id)?.earningsPaidAt);
    assert.equal(earningTransactions.length, 4);
    assert.deepEqual(
      earningTransactions.map((transaction) => transaction.amount).sort(),
      ["0.10", "0.20", "0.25", "0.50"],
    );
  } finally {
    if (pool) await pool.end();
    if (postgresStarted) {
      execFileSync(path.join(postgresBinDir!, "pg_ctl"), ["-D", dataDir, "-m", "immediate", "-w", "stop"], {
        stdio: "ignore",
      });
    }
    await rm(dataDir, { recursive: true, force: true });
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousSupabaseDatabaseUrl === undefined) delete process.env.SUPABASE_DATABASE_URL;
    else process.env.SUPABASE_DATABASE_URL = previousSupabaseDatabaseUrl;
  }
});
