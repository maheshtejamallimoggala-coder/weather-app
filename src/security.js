const DEVICE_KEY = "skycast.deviceKey.v1";
const AUDIT_KEY = "skycast.audit.v1";

function bytesToBase64(bytes) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function getDeviceKey() {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure browser storage is unavailable.");
  }

  let serializedKey = localStorage.getItem(DEVICE_KEY);
  if (!serializedKey) {
    const key = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"],
    );
    serializedKey = bytesToBase64(
      new Uint8Array(await crypto.subtle.exportKey("raw", key)),
    );
    localStorage.setItem(DEVICE_KEY, serializedKey);
  }

  return crypto.subtle.importKey(
    "raw",
    base64ToBytes(serializedKey),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptJson(value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await getDeviceKey();
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded,
  );

  return JSON.stringify({
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  });
}

export async function decryptJson(serialized) {
  const envelope = JSON.parse(serialized);
  const key = await getDeviceKey();
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(envelope.iv) },
    key,
    base64ToBytes(envelope.ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}

export async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure password hashing is unavailable.");
  }

  const passwordKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const passwordSalt = salt || bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: new TextEncoder().encode(passwordSalt),
      iterations: 210000,
      hash: "SHA-256",
    },
    passwordKey,
    256,
  );

  return { hash: bytesToBase64(new Uint8Array(bits)), salt: passwordSalt };
}

export async function verifyPassword(password, account) {
  const result = await hashPassword(password, account.passwordSalt);
  return result.hash === account.passwordHash;
}

export function recordAuditEvent(event, details = {}) {
  try {
    const existing = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
    const entries = Array.isArray(existing) ? existing : [];
    entries.push({
      event,
      details,
      timestamp: new Date().toISOString(),
    });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(entries.slice(-100)));
  } catch (error) {
    console.error("Could not write the SkyCast audit event.", error);
  }
}
