const encoder = new TextEncoder();
const CARD_CODE_PATTERN = /^v1\.([a-f0-9]{32})\.([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/;

function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function importHmacKey(secret, usages) {
  if (typeof secret !== "string" || encoder.encode(secret).byteLength < 32) {
    throw new TypeError("Required secret is missing or too short.");
  }

  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usages
  );
}

export async function createCardCodes(signingSecret, count) {
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    throw new RangeError("Card batch size must be an integer between 1 and 50.");
  }

  const key = await importHmacKey(signingSecret, ["sign"]);
  const identifiers = new Set();
  const cards = [];

  for (let index = 0; index < count; index += 1) {
    let id;
    do {
      id = toHex(randomBytes(16));
    } while (identifiers.has(id));
    identifiers.add(id);

    const nonce = encodeBase64Url(randomBytes(32));
    const payload = "v1." + id + "." + nonce;
    const signature = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, encoder.encode(payload))
    );

    cards.push({
      label: "CARD-" + String(index + 1).padStart(3, "0"),
      code: payload + "." + encodeBase64Url(signature)
    });
  }

  return cards;
}

export async function deriveRateLimitKey(secret, clientIp) {
  const key = await importHmacKey(secret, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(clientIp));
  return toHex(new Uint8Array(signature));
}

export async function verifyCardCode(code, signingSecret) {
  if (typeof code !== "string") return null;

  const match = CARD_CODE_PATTERN.exec(code);
  if (!match) return null;

  try {
    const key = await importHmacKey(signingSecret, ["verify"]);
    const payload = encoder.encode("v1." + match[1] + "." + match[2]);
    const signature = decodeBase64Url(match[3]);
    const valid = await crypto.subtle.verify("HMAC", key, signature, payload);

    return valid ? match[1] : null;
  } catch {
    return null;
  }
}

export { CARD_CODE_PATTERN };
