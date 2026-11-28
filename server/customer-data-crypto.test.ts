import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import express from "express";
import { getTableConfig } from "drizzle-orm/pg-core";
import { users } from "@shared/schema";
import {
  createCustomerDataBlindIndex,
  createCustomerDataLookupBlindIndex,
  decodeCustomerDataFields,
  decryptCustomerValue,
  encodeCustomerDataFields,
  encryptCustomerValue,
  isCustomerDataEncryptionEnabled,
  isEncryptedCustomerValue,
  parseCustomerDataKey,
} from "./customer-data-crypto";

const TEST_KEY = Buffer.alloc(32, 7);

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

async function getAvailableLocalPort(): Promise<number> {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve a local port");
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

function createUsersTableSql(): string {
  const columns = getTableConfig(users).columns.map((column) => {
    const parts = [`"${column.name}"`, column.getSQLType()];
    if (column.name === "id") {
      parts.push("PRIMARY KEY");
    } else if (column.notNull) {
      parts.push("NOT NULL");
    }

    if (column.name === "created_at") {
      parts.push("DEFAULT now()");
    } else if (column.default !== undefined && typeof column.default !== "object") {
      parts.push(`DEFAULT ${typeof column.default === "string" ? `'${column.default}'` : String(column.default)}`);
    }
    return parts.join(" ");
  });

  return `CREATE TABLE users (${columns.join(", ")})`;
}

test("storage integration keeps customer data safe on a temporary local PostgreSQL database", {
  skip: !hasLocalPostgres && "Local PostgreSQL binaries are required for the isolated storage integration test",
}, async () => {
  const previousEnv = {
    databaseUrl: process.env.DATABASE_URL,
    supabaseDatabaseUrl: process.env.SUPABASE_DATABASE_URL,
    encryptionEnabled: process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED,
    encryptionKey: process.env.CUSTOMER_DATA_ENCRYPTION_KEY,
    sessionSecret: process.env.SESSION_SECRET,
  };
  const dataDir = await mkdtemp(path.join(tmpdir(), "customer-data-test-"));
  const port = await getAvailableLocalPort();
  let pool: typeof import("./db").pool | undefined;
  let httpServer: ReturnType<typeof createHttpServer> | undefined;
  let postgresStarted = false;

  const restoreEnv = () => {
    if (previousEnv.databaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousEnv.databaseUrl;
    if (previousEnv.supabaseDatabaseUrl === undefined) delete process.env.SUPABASE_DATABASE_URL;
    else process.env.SUPABASE_DATABASE_URL = previousEnv.supabaseDatabaseUrl;
    if (previousEnv.encryptionEnabled === undefined) delete process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED;
    else process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED = previousEnv.encryptionEnabled;
    if (previousEnv.encryptionKey === undefined) delete process.env.CUSTOMER_DATA_ENCRYPTION_KEY;
    else process.env.CUSTOMER_DATA_ENCRYPTION_KEY = previousEnv.encryptionKey;
    if (previousEnv.sessionSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousEnv.sessionSecret;
  };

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

    // Always point the storage module at this newly-created local cluster.
    // In particular, a configured Supabase URL must never be selected here.
    delete process.env.SUPABASE_DATABASE_URL;
    process.env.DATABASE_URL = `postgres://runner@127.0.0.1:${port}/postgres`;
    process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED = "true";
    process.env.CUSTOMER_DATA_ENCRYPTION_KEY = TEST_KEY.toString("hex");

    const database = await import("./db");
    pool = database.pool;
    await database.pool.query(createUsersTableSql());
    await database.pool.query(`
      CREATE UNIQUE INDEX users_referral_code_test_unique ON users (referral_code);
      CREATE UNIQUE INDEX users_phone_country_test_unique ON users (phone, country) WHERE phone <> '';
      CREATE UNIQUE INDEX users_phone_blind_country_test_unique
        ON users (phone_blind_index, country) WHERE phone_blind_index IS NOT NULL;
      CREATE INDEX users_email_blind_index_test_idx ON users (email_blind_index);
      CREATE TABLE session (sid varchar NOT NULL PRIMARY KEY, sess json NOT NULL, expire timestamp(6) NOT NULL);
    `);
    const { DatabaseStorage } = await import("./storage");
    const storage = new DatabaseStorage();

    const created = await storage.createUser({
      fullName: "Awa Mensah",
      email: "Awa@Example.test",
      phone: "+22501020304",
      country: "CI",
      password: "integration-password",
      telegram: "@awa",
    });
    const [encryptedRow] = (await database.pool.query(
      "SELECT full_name, email, phone, telegram, email_blind_index, phone_blind_index FROM users WHERE id = $1",
      [created.id],
    )).rows;
    assert.ok(isEncryptedCustomerValue(encryptedRow.full_name));
    assert.ok(isEncryptedCustomerValue(encryptedRow.email));
    assert.ok(isEncryptedCustomerValue(encryptedRow.phone));
    assert.ok(isEncryptedCustomerValue(encryptedRow.telegram));
    assert.equal(encryptedRow.email, encryptedRow.email.trim());
    assert.notEqual(encryptedRow.email, "Awa@Example.test");
    assert.equal(encryptedRow.email_blind_index, createCustomerDataBlindIndex("awa@example.test", "users.email"));
    assert.equal(encryptedRow.phone_blind_index, createCustomerDataBlindIndex("+22501020304", "users.phone"));

    const phoneLogin = await storage.getUserByPhone("+22501020304", "CI");
    const emailLogin = await storage.getUsersByEmail("  awa@example.test ");
    assert.equal(phoneLogin?.id, created.id);
    assert.equal(emailLogin.length, 1);
    assert.equal(emailLogin[0].id, created.id);
    const bcrypt = await import("bcryptjs");
    assert.equal(await bcrypt.compare("integration-password", phoneLogin!.password), true);
    assert.equal(await bcrypt.compare("integration-password", emailLogin[0].password), true);

    const loaded = await storage.getUser(created.id);
    assert.equal(loaded?.fullName, "Awa Mensah");
    assert.equal(loaded?.email, "Awa@Example.test");
    assert.equal(loaded?.phone, "+22501020304");
    assert.equal(loaded?.telegram, "@awa");

    const updated = await storage.updateUser(created.id, {
      fullName: "Awa Kone",
      email: "awa.updated@example.test",
      phone: "+22501020305",
      telegram: "@awa_updated",
    });
    assert.equal(updated.fullName, "Awa Kone");
    assert.equal(updated.email, "awa.updated@example.test");
    assert.equal((await storage.getUserByPhone("+22501020305", "CI"))?.id, created.id);
    assert.equal((await storage.getUsersByEmail("AWA.UPDATED@example.test"))[0]?.id, created.id);
    assert.equal(await storage.getUserByPhone("+22501020304", "CI"), undefined);
    const [updatedRaw] = (await database.pool.query(
      "SELECT full_name, email, phone, telegram, email_blind_index, phone_blind_index FROM users WHERE id = $1",
      [created.id],
    )).rows;
    for (const field of ["full_name", "email", "phone", "telegram"]) {
      assert.ok(isEncryptedCustomerValue(updatedRaw[field]), `${field} remains encrypted after update`);
    }
    assert.equal(updatedRaw.email_blind_index, createCustomerDataBlindIndex("awa.updated@example.test", "users.email"));
    assert.equal(updatedRaw.phone_blind_index, createCustomerDataBlindIndex("+22501020305", "users.phone"));

    // Exercise the actual registration and login routes against the same
    // isolated database, including both phone and email authentication.
    process.env.SESSION_SECRET = "isolated-customer-data-integration-test";
    const app = express();
    app.use(express.json());
    httpServer = createHttpServer(app);
    const { registerRoutes } = await import("./routes");
    await registerRoutes(httpServer, app);
    await new Promise<void>((resolve, reject) => {
      httpServer!.once("error", reject);
      httpServer!.listen(0, "127.0.0.1", resolve);
    });
    const address = httpServer.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    let sessionCookie = "";

    const registerThroughRoute = async (account: {
      method: "phone" | "email";
      fullName: string;
      phone?: string;
      email?: string;
      password: string;
    }) => {
      const captchaResponse = await fetch(`${baseUrl}/api/auth/captcha`, {
        headers: sessionCookie ? { cookie: sessionCookie } : {},
      });
      const captchaCookie = captchaResponse.headers.get("set-cookie");
      if (captchaCookie) sessionCookie = captchaCookie.split(";")[0];
      assert.equal(captchaResponse.status, 200);
      const captchaImage = (await captchaResponse.json() as { image: string }).image;
      const captchaSvg = Buffer.from(captchaImage.split(",")[1], "base64").toString("utf8");
      const captchaCode = captchaSvg.match(/<text[^>]*>([^<]+)<\/text>/)?.[1];
      assert.ok(captchaCode);

      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: sessionCookie },
        body: JSON.stringify({ ...account, country: "CI", captchaCode }),
      });
      const responseBody = await response.json() as { user?: { id: number; fullName: string }; message?: string };
      assert.equal(response.status, 200, responseBody.message);
      assert.ok(responseBody.user?.id);
      assert.equal(responseBody.user?.fullName, account.fullName);
      const responseCookie = response.headers.get("set-cookie");
      if (responseCookie) sessionCookie = responseCookie.split(";")[0];
      return responseBody.user;
    };

    const routePhoneUser = await registerThroughRoute({
      method: "phone",
      fullName: "Phone Signup",
      phone: "+22505020304",
      password: "phone-login-password",
    });
    const routeEmailUser = await registerThroughRoute({
      method: "email",
      fullName: "Email Signup",
      email: "signup@example.test",
      password: "email-login-password",
    });
    for (const login of [
      { method: "phone", phone: "+22505020304", country: "CI", password: "phone-login-password", id: routePhoneUser.id },
      { method: "email", email: "SIGNUP@example.test", password: "email-login-password", id: routeEmailUser.id },
    ]) {
      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: sessionCookie },
        body: JSON.stringify(login),
      });
      const responseBody = await response.json() as { user?: { id: number; fullName: string }; message?: string };
      assert.equal(response.status, 200, responseBody.message);
      assert.equal(responseBody.user?.id, login.id);
    }
    const routePhoneRead = await storage.getUser(routePhoneUser.id);
    const routeEmailRead = await storage.getUser(routeEmailUser.id);
    assert.equal(routePhoneRead?.phone, "+22505020304");
    assert.equal(routeEmailRead?.email, "signup@example.test");
    const [routePhoneRaw] = (await database.pool.query(
      "SELECT full_name, phone FROM users WHERE id = $1",
      [routePhoneUser.id],
    )).rows;
    const [routeEmailRaw] = (await database.pool.query(
      "SELECT full_name, email FROM users WHERE id = $1",
      [routeEmailUser.id],
    )).rows;
    assert.ok(isEncryptedCustomerValue(routePhoneRaw.full_name));
    assert.ok(isEncryptedCustomerValue(routePhoneRaw.phone));
    assert.ok(isEncryptedCustomerValue(routeEmailRaw.full_name));
    assert.ok(isEncryptedCustomerValue(routeEmailRaw.email));

    // Legacy plaintext accounts remain searchable and readable while encryption is enabled.
    await database.pool.query(
      `INSERT INTO users (full_name, email, phone, country, password, referral_code)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      ["Legacy Account", "legacy@example.test", "01020304", "TG", "legacy-hash", "LEGACYTEST"],
    );
    const [legacyRow] = (await database.pool.query(
      "SELECT id FROM users WHERE referral_code = 'LEGACYTEST'",
    )).rows;
    assert.equal((await storage.getUser(legacyRow.id))?.fullName, "Legacy Account");
    assert.equal((await storage.getUserByPhone("01020304", "TG"))?.id, legacyRow.id);
    assert.equal((await storage.getUsersByEmail("LEGACY@example.test"))[0]?.id, legacyRow.id);

    // Turning encryption off writes plaintext; turning it back on still reads
    // those rows and can safely update them into encrypted form.
    process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED = "false";
    const plaintextCreated = await storage.createUser({
      fullName: "Plaintext Toggle",
      email: "toggle@example.test",
      phone: "07080910",
      country: "CI",
      password: "toggle-password",
    });
    const [plaintextRow] = (await database.pool.query(
      "SELECT full_name, email, phone FROM users WHERE id = $1",
      [plaintextCreated.id],
    )).rows;
    assert.equal(plaintextRow.full_name, "Plaintext Toggle");
    assert.equal(plaintextRow.email, "toggle@example.test");
    assert.equal(plaintextRow.phone, "07080910");
    assert.equal((await storage.getUserByPhone("07080910", "CI"))?.id, plaintextCreated.id);
    assert.equal((await storage.getUsersByEmail("toggle@example.test"))[0]?.id, plaintextCreated.id);

    process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED = "true";
    assert.equal((await storage.getUser(plaintextCreated.id))?.email, "toggle@example.test");
    const migratedByUpdate = await storage.updateUser(plaintextCreated.id, {
      phone: "07080911",
      email: "toggle.updated@example.test",
    });
    assert.equal(migratedByUpdate.phone, "07080911");
    assert.equal((await storage.getUserByPhone("07080911", "CI"))?.id, plaintextCreated.id);
    assert.equal((await storage.getUsersByEmail("toggle.updated@example.test"))[0]?.id, plaintextCreated.id);
    const [updatedToggleRow] = (await database.pool.query(
      "SELECT email, phone, email_blind_index, phone_blind_index FROM users WHERE id = $1",
      [plaintextCreated.id],
    )).rows;
    assert.ok(isEncryptedCustomerValue(updatedToggleRow.email));
    assert.ok(isEncryptedCustomerValue(updatedToggleRow.phone));
    assert.equal(updatedToggleRow.email_blind_index, createCustomerDataBlindIndex("toggle.updated@example.test", "users.email"));
    assert.equal(updatedToggleRow.phone_blind_index, createCustomerDataBlindIndex("07080911", "users.phone"));
  } finally {
    if (httpServer?.listening) {
      httpServer.closeAllConnections();
      await new Promise<void>((resolve, reject) => httpServer!.close((error) => error ? reject(error) : resolve()));
    }
    if (pool) await pool.end();
    restoreEnv();
    if (postgresStarted) {
      execFileSync(path.join(postgresBinDir!, "pg_ctl"), ["-D", dataDir, "-m", "fast", "-w", "stop"], { stdio: "ignore" });
    }
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("customer account create, login lookup, read, and update use encryption safely", () => {
  const previousEnabled = process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED;
  const previousKey = process.env.CUSTOMER_DATA_ENCRYPTION_KEY;
  process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED = "true";
  process.env.CUSTOMER_DATA_ENCRYPTION_KEY = TEST_KEY.toString("hex");

  try {
    assert.equal(isCustomerDataEncryptionEnabled(), true);

    const created = encodeCustomerDataFields({
      fullName: "Awa Mensah",
      email: "Awa@Example.test",
      phone: "+22501020304",
      telegram: "@awa",
    });
    assert.ok(isEncryptedCustomerValue(created.fullName));
    assert.ok(isEncryptedCustomerValue(created.email));
    assert.ok(isEncryptedCustomerValue(created.phone));
    assert.ok(isEncryptedCustomerValue(created.telegram));

    const emailQueryIndex = createCustomerDataBlindIndex("awa@example.test", "users.email");
    const phoneQueryIndex = createCustomerDataBlindIndex("+22501020304", "users.phone");
    assert.equal(created.emailBlindIndex, emailQueryIndex);
    assert.equal(created.phoneBlindIndex, phoneQueryIndex);

    const loaded = decodeCustomerDataFields(created);
    assert.equal(loaded.fullName, "Awa Mensah");
    assert.equal(loaded.email, "Awa@Example.test");
    assert.equal(loaded.phone, "+22501020304");
    assert.equal(loaded.telegram, "@awa");

    const update = encodeCustomerDataFields({ phone: "+22501020305" });
    const updated = decodeCustomerDataFields({ ...created, ...update });
    assert.equal(updated.phone, "+22501020305");
    assert.equal(updated.fullName, "Awa Mensah");
    assert.equal(
      updated.phoneBlindIndex,
      createCustomerDataBlindIndex("+22501020305", "users.phone"),
    );
  } finally {
    if (previousEnabled === undefined) delete process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED;
    else process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED = previousEnabled;
    if (previousKey === undefined) delete process.env.CUSTOMER_DATA_ENCRYPTION_KEY;
    else process.env.CUSTOMER_DATA_ENCRYPTION_KEY = previousKey;
  }
});

test("customer account fields stay compatible with plaintext before activation", () => {
  const previousEnabled = process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED;
  const previousKey = process.env.CUSTOMER_DATA_ENCRYPTION_KEY;
  delete process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED;
  process.env.CUSTOMER_DATA_ENCRYPTION_KEY = TEST_KEY.toString("hex");
  try {
    const legacy = {
      fullName: "Ancien compte",
      email: "legacy@example.test",
      phone: "01020304",
    };
    assert.deepEqual(encodeCustomerDataFields(legacy), legacy);
    assert.deepEqual(decodeCustomerDataFields(legacy), legacy);
    assert.equal(
      createCustomerDataLookupBlindIndex(legacy.phone, "users.phone"),
      createCustomerDataBlindIndex(legacy.phone, "users.phone", TEST_KEY),
    );
  } finally {
    if (previousEnabled === undefined) delete process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED;
    else process.env.CUSTOMER_DATA_ENCRYPTION_ENABLED = previousEnabled;
    if (previousKey === undefined) delete process.env.CUSTOMER_DATA_ENCRYPTION_KEY;
    else process.env.CUSTOMER_DATA_ENCRYPTION_KEY = previousKey;
  }
});

test("customer values round-trip with authenticated encryption", () => {
  const encrypted = encryptCustomerValue("Client name", "users.fullName", TEST_KEY);
  assert.ok(encrypted);
  assert.notEqual(encrypted, "Client name");
  assert.ok(isEncryptedCustomerValue(encrypted));
  assert.equal(decryptCustomerValue(encrypted, "users.fullName", TEST_KEY), "Client name");
});

test("encrypted values use a fresh nonce for each write", () => {
  const first = encryptCustomerValue("same value", "users.fullName", TEST_KEY);
  const second = encryptCustomerValue("same value", "users.fullName", TEST_KEY);
  assert.notEqual(first, second);
  assert.equal(decryptCustomerValue(first, "users.fullName", TEST_KEY), "same value");
  assert.equal(decryptCustomerValue(second, "users.fullName", TEST_KEY), "same value");
});

test("ciphertext cannot be moved to another field context", () => {
  const encrypted = encryptCustomerValue("person@example.test", "users.email", TEST_KEY);
  assert.throws(
    () => decryptCustomerValue(encrypted, "users.phone", TEST_KEY),
  );
});

test("ciphertext tampering is rejected", () => {
  const encrypted = encryptCustomerValue("private text", "support.message", TEST_KEY)!;
  const replacement = encrypted.slice(-1) === "A" ? "B" : "A";
  assert.throws(() =>
    decryptCustomerValue(`${encrypted.slice(0, -1)}${replacement}`, "support.message", TEST_KEY),
  );
});

test("legacy plaintext remains readable for an explicit backfill", () => {
  assert.equal(decryptCustomerValue("legacy plain value", "users.fullName", TEST_KEY), "legacy plain value");
});

test("empty values remain empty and do not require encryption", () => {
  assert.equal(encryptCustomerValue("", "users.email", TEST_KEY), "");
  assert.equal(decryptCustomerValue(null, "users.email", TEST_KEY), null);
});

test("blind indexes are stable but scoped by field", () => {
  const emailA = createCustomerDataBlindIndex(" Person@Example.test ", "users.email", TEST_KEY);
  const emailB = createCustomerDataBlindIndex("Person@Example.test", "users.email", TEST_KEY);
  const phone = createCustomerDataBlindIndex("Person@Example.test", "users.phone", TEST_KEY);
  assert.equal(emailA, emailB);
  assert.notEqual(emailA, phone);
});

test("encryption key configuration rejects invalid values", () => {
  assert.equal(parseCustomerDataKey("a".repeat(64)).length, 32);
  assert.throws(() => parseCustomerDataKey(undefined));
  assert.throws(() => parseCustomerDataKey("too short"));
});
