import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
} from "node:crypto";

const ENCRYPTED_VALUE_PREFIX = "customer-data:v1:";
const ENCRYPTION_KEY_ENV = "CUSTOMER_DATA_ENCRYPTION_KEY";
const AES_GCM_IV_BYTES = 12;
const AES_GCM_TAG_BYTES = 16;
const AES_KEY_BYTES = 32;
const ENCRYPTION_ENABLED_ENV = "CUSTOMER_DATA_ENCRYPTION_ENABLED";

export function isCustomerDataEncryptionEnabled(): boolean {
  return process.env[ENCRYPTION_ENABLED_ENV] === "true";
}

export function createCustomerDataLookupBlindIndex(
  value: string | null | undefined,
  namespace: string,
): string | null {
  const keyLooksConfigured = /^[a-f0-9]{64}$/i.test(
    process.env[ENCRYPTION_KEY_ENV] ?? "",
  );
  if (!isCustomerDataEncryptionEnabled() && !keyLooksConfigured) return null;
  return createCustomerDataBlindIndex(value, namespace);
}

const CUSTOMER_USER_FIELDS = {
  fullName: "users.fullName",
  email: "users.email",
  phone: "users.phone",
  telegram: "users.telegram",
} as const;

export function encodeCustomerDataFields<T extends Record<string, any>>(fields: T): T {
  if (!isCustomerDataEncryptionEnabled()) return fields;

  const encoded: Record<string, any> = { ...fields };
  for (const [field, context] of Object.entries(CUSTOMER_USER_FIELDS)) {
    if (Object.prototype.hasOwnProperty.call(fields, field)) {
      encoded[field] = encryptCustomerValue(fields[field], context);
    }
  }
  if (Object.prototype.hasOwnProperty.call(fields, "phone")) {
    encoded.phoneBlindIndex = createCustomerDataBlindIndex(fields.phone, "users.phone");
  }
  if (Object.prototype.hasOwnProperty.call(fields, "email")) {
    encoded.emailBlindIndex = createCustomerDataBlindIndex(fields.email, "users.email");
  }
  return encoded as T;
}

export function decodeCustomerDataFields<T extends Record<string, any>>(fields: T): T {
  const decoded: Record<string, any> = { ...fields };
  for (const [field, context] of Object.entries(CUSTOMER_USER_FIELDS)) {
    if (Object.prototype.hasOwnProperty.call(fields, field)) {
      decoded[field] = decryptCustomerValue(fields[field], context);
    }
  }
  return decoded as T;
}

export function parseCustomerDataKey(value: string | undefined): Buffer {
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error(`${ENCRYPTION_KEY_ENV} must be set to 64 hexadecimal characters`);
  }
  return Buffer.from(value, "hex");
}

function getCustomerDataKey(): Buffer {
  return parseCustomerDataKey(process.env[ENCRYPTION_KEY_ENV]);
}

export function isEncryptedCustomerValue(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(ENCRYPTED_VALUE_PREFIX);
}

export function encryptCustomerValue(
  value: string | null | undefined,
  context: string,
  key = getCustomerDataKey(),
): string | null | undefined {
  if (value === null || value === undefined || value === "") return value;
  if (isEncryptedCustomerValue(value)) {
    throw new Error("Refusing to encrypt an already encrypted customer value");
  }
  if (key.byteLength !== AES_KEY_BYTES) {
    throw new Error("Customer data encryption key must be 32 bytes");
  }
  if (!context) throw new Error("Customer data encryption context is required");

  const iv = randomBytes(AES_GCM_IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    ENCRYPTED_VALUE_PREFIX.slice(0, -1),
    iv.toString("base64url"),
    authTag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":");
}

export function decryptCustomerValue(
  value: string | null | undefined,
  context: string,
  key = getCustomerDataKey(),
): string | null | undefined {
  if (value === null || value === undefined || value === "") return value;
  if (!isEncryptedCustomerValue(value)) return value;
  if (key.byteLength !== AES_KEY_BYTES) {
    throw new Error("Customer data encryption key must be 32 bytes");
  }
  if (!context) throw new Error("Customer data encryption context is required");

  const parts = value.slice(ENCRYPTED_VALUE_PREFIX.length).split(":");
  if (parts.length !== 3 || parts.some((part) => !part)) {
    throw new Error("Unsupported or malformed customer data ciphertext");
  }
  const [ivValue, authTagValue, encryptedValue] = parts;

  const iv = Buffer.from(ivValue, "base64url");
  const authTag = Buffer.from(authTagValue, "base64url");
  const ciphertext = Buffer.from(encryptedValue, "base64url");
  if (iv.length !== AES_GCM_IV_BYTES || authTag.length !== AES_GCM_TAG_BYTES) {
    throw new Error("Unsupported or malformed customer data ciphertext");
  }

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}

export function createCustomerDataBlindIndex(
  value: string | null | undefined,
  namespace: string,
  key = getCustomerDataKey(),
): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (key.byteLength !== AES_KEY_BYTES) {
    throw new Error("Customer data encryption key must be 32 bytes");
  }
  if (!namespace) throw new Error("Customer data blind-index namespace is required");

  const indexKey = Buffer.from(hkdfSync(
    "sha256",
    key,
    Buffer.from("customer-data-blind-index-v1", "utf8"),
    Buffer.from(namespace, "utf8"),
    AES_KEY_BYTES,
  ));
  const normalizedValue = value.normalize("NFKC").trim();
  const lookupValue = namespace === "users.email"
    ? normalizedValue.toLowerCase()
    : normalizedValue;
  return createHmac("sha256", indexKey)
    .update(lookupValue, "utf8")
    .digest("hex");
}
