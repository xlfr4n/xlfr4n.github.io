/**
 * xLFr4n challenge envelope v1.
 *
 * Browser-compatible Web Crypto implementation:
 * PBKDF2-HMAC-SHA-256 -> AES-256-GCM with authenticated context.
 * No external crypto libraries, network calls, or secret material embedded.
 */

export const CHALLENGE_ENVELOPE_FORMAT = "xLFr4n-crypto-envelope";
export const CHALLENGE_ENVELOPE_VERSION = 1;
export const CHALLENGE_KDF_ITERATIONS = 600_000;

const KDF_NAME = "PBKDF2-HMAC-SHA-256";
const CIPHER_NAME = "AES-256-GCM";
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BITS = 128;
const MAX_PASSPHRASE_BYTES = 512;
const MAX_PLAINTEXT_BYTES = 32_768;
const MAX_CIPHERTEXT_BYTES = MAX_PLAINTEXT_BYTES + TAG_BITS / 8;
const AUTHENTICATED_CONTEXT = new TextEncoder().encode(
  "xLFr4n:reto-criptografico:envelope:v1"
);

function getCryptoProvider(provider) {
  const resolved = provider || globalThis.crypto;
  if (!resolved?.subtle || typeof resolved.getRandomValues !== "function") {
    throw new Error("Este navegador no dispone de Web Crypto en un contexto seguro.");
  }
  return resolved;
}

function normalizePassphrase(value) {
  if (typeof value !== "string") {
    throw new TypeError("Introduce la frase de apertura.");
  }
  const normalized = value.normalize("NFC").trim();
  const bytes = new TextEncoder().encode(normalized);
  if (bytes.length < 24 || bytes.length > MAX_PASSPHRASE_BYTES) {
    throw new TypeError("La frase de apertura no tiene una longitud válida.");
  }
  return bytes;
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 1) {
    binary += String.fromCharCode(bytes[offset]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeBase64Url(value, expectedLength, maxLength) {
  if (typeof value !== "string" ||
      !/^[A-Za-z0-9_-]+$/.test(value) ||
      value.length % 4 === 1 ||
      value.length > Math.ceil(maxLength * 4 / 3) + 4) {
    throw new TypeError("El sobre criptográfico no tiene un formato válido.");
  }

  const padded = value.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - value.length % 4) % 4);
  let binary;
  try {
    binary = atob(padded);
  } catch {
    throw new TypeError("El sobre criptográfico no tiene un formato válido.");
  }

  if (binary.length > maxLength || (expectedLength !== null && binary.length !== expectedLength)) {
    throw new TypeError("El sobre criptográfico no tiene tamaños válidos.");
  }

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function deriveAesKey(passphraseBytes, salt, cryptoProvider) {
  const material = await cryptoProvider.subtle.importKey(
    "raw",
    passphraseBytes,
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return cryptoProvider.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: CHALLENGE_KDF_ITERATIONS,
      hash: "SHA-256"
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

function validateEnvelope(envelope) {
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope) ||
      envelope.format !== CHALLENGE_ENVELOPE_FORMAT ||
      envelope.version !== CHALLENGE_ENVELOPE_VERSION ||
      envelope.kdf !== KDF_NAME ||
      envelope.iterations !== CHALLENGE_KDF_ITERATIONS ||
      envelope.cipher !== CIPHER_NAME ||
      envelope.tagLength !== TAG_BITS) {
    throw new TypeError("Versión o parámetros del sobre criptográfico no compatibles.");
  }

  return {
    salt: decodeBase64Url(envelope.salt, SALT_BYTES, SALT_BYTES),
    iv: decodeBase64Url(envelope.iv, IV_BYTES, IV_BYTES),
    ciphertext: decodeBase64Url(
      envelope.ciphertext,
      null,
      MAX_CIPHERTEXT_BYTES
    )
  };
}

/**
 * Encrypts a UTF-8 message to a portable JSON envelope.
 * Intended for offline preparation; never call with the real passphrase in public UI.
 */
export async function sealChallengeEnvelope(plaintext, passphrase, options = {}) {
  if (typeof plaintext !== "string" || plaintext.length === 0) {
    throw new TypeError("El texto que se va a cifrar está vacío.");
  }

  const cryptoProvider = getCryptoProvider(options.cryptoProvider);
  const plaintextBytes = new TextEncoder().encode(plaintext);
  if (plaintextBytes.length > MAX_PLAINTEXT_BYTES) {
    throw new TypeError("El texto supera el tamaño permitido.");
  }

  const passphraseBytes = normalizePassphrase(passphrase);
  const salt = cryptoProvider.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = cryptoProvider.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveAesKey(passphraseBytes, salt, cryptoProvider);

  const encrypted = await cryptoProvider.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: AUTHENTICATED_CONTEXT,
      tagLength: TAG_BITS
    },
    key,
    plaintextBytes
  );

  return {
    format: CHALLENGE_ENVELOPE_FORMAT,
    version: CHALLENGE_ENVELOPE_VERSION,
    kdf: KDF_NAME,
    iterations: CHALLENGE_KDF_ITERATIONS,
    cipher: CIPHER_NAME,
    tagLength: TAG_BITS,
    salt: encodeBase64Url(salt),
    iv: encodeBase64Url(iv),
    ciphertext: encodeBase64Url(new Uint8Array(encrypted))
  };
}

/**
 * Opens a v1 envelope locally in the browser.
 * Wrong phrases and modified ciphertext deliberately produce the same error.
 */
export async function openChallengeEnvelope(envelope, passphrase, options = {}) {
  const cryptoProvider = getCryptoProvider(options.cryptoProvider);
  const parsed = typeof envelope === "string" ? JSON.parse(envelope) : envelope;
  const { salt, iv, ciphertext } = validateEnvelope(parsed);
  const passphraseBytes = normalizePassphrase(passphrase);
  const key = await deriveAesKey(passphraseBytes, salt, cryptoProvider);

  let plaintext;
  try {
    plaintext = await cryptoProvider.subtle.decrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: AUTHENTICATED_CONTEXT,
        tagLength: TAG_BITS
      },
      key,
      ciphertext
    );
  } catch {
    throw new Error("No se pudo abrir el mensaje: la frase es incorrecta o el sobre ha sido alterado.");
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
  } catch {
    throw new Error("El contenido descifrado no es texto UTF-8 válido.");
  }
}
