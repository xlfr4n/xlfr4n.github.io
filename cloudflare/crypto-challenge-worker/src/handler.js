import { createCardCodes, deriveRateLimitKey } from "./security.js";
import { normalizeParticipantAlias, verifyRegistrationProof } from "./pgp-registration.js";

const VERIFY_PATH = "/api/verify";
const STATS_PATH = "/api/stats";
const REGISTER_CHALLENGE_PATH = "/api/register/challenge";
const REGISTER_COMPLETE_PATH = "/api/register/complete";
const ADMIN_COMPLETE_PATH = "/api/admin/complete";
const ADMIN_ISSUE_CARDS_PATH = "/api/admin/issue-cards";
const ADMIN_PARTICIPANT_PATH = "/api/admin/participant";
const ADMIN_PARTICIPANTS_PATH = "/api/admin/participants";
const ADMIN_DELETE_PARTICIPANT_PATH = "/api/admin/delete-participant";
const MAX_VERIFY_BODY_BYTES = 512;
const MAX_REGISTRATION_BODY_BYTES = 28_672;
const MAX_ADMIN_BODY_BYTES = 1_024;

async function readLimitedBody(request, maxBytes) {
  const reader = request.body?.getReader();
  if (!reader) return { tooLarge: false, text: "" };
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try { await reader.cancel("Request body exceeds the allowed size."); } catch {}
        return { tooLarge: true, text: "" };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { tooLarge: false, text: new TextDecoder().decode(bytes) };
}

function jsonResponse(payload, status, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

function corsHeaders(origin, allowedOrigin) {
  if (!allowedOrigin || origin !== allowedOrigin) return {};
  return { "Access-Control-Allow-Origin": allowedOrigin, Vary: "Origin" };
}

function randomBase64Url(byteLength) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sha256Hex(value) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeTokenMatch(provided, expected) {
  const left = new TextEncoder().encode(provided);
  const right = new TextEncoder().encode(expected);
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] || 0) ^ (right[index] || 0);
  }
  return difference === 0;
}

function hasAdminAuthorization(request, expectedToken) {
  if (typeof expectedToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(expectedToken)) return false;
  const authorization = request.headers.get("Authorization") || "";
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization);
  return Boolean(match && constantTimeTokenMatch(match[1], expectedToken));
}

async function readJson(request, maxBytes) {
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return { error: { status: 415, payload: { ok: false, message: "Formato no admitido." } } };
  }
  const result = await readLimitedBody(request, maxBytes);
  if (result.tooLarge) {
    return { error: { status: 413, payload: { ok: false, message: "Solicitud demasiado grande." } } };
  }
  try {
    return { payload: JSON.parse(result.text) };
  } catch {
    return { error: { status: 400, payload: { ok: false, message: "Solicitud no válida." } } };
  }
}

function getState(env) {
  const id = env.CHALLENGE_STATE.idFromName("crypto-challenge-v1");
  return env.CHALLENGE_STATE.get(id);
}

async function stateRequest(state, path, payload, method = "POST") {
  return state.fetch("https://challenge-state.internal" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(payload ? { body: JSON.stringify(payload) } : {})
  });
}

async function getRateKey(request, env) {
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
  return deriveRateLimitKey(env.RATE_LIMIT_SECRET, clientIp);
}

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin") || "";
  const allowedOrigin = env.ALLOWED_ORIGIN || "";
  const cors = corsHeaders(origin, allowedOrigin);

  if (!allowedOrigin || origin !== allowedOrigin) {
    return jsonResponse({ ok: false, message: "Origen no permitido." }, 403);
  }

  const knownPaths = [VERIFY_PATH, STATS_PATH, REGISTER_CHALLENGE_PATH, REGISTER_COMPLETE_PATH, ADMIN_COMPLETE_PATH, ADMIN_PARTICIPANT_PATH, ADMIN_PARTICIPANTS_PATH, ADMIN_DELETE_PARTICIPANT_PATH, ADMIN_ISSUE_CARDS_PATH];
  if (!knownPaths.includes(url.pathname)) {
    return jsonResponse({ ok: false, message: "Ruta no disponible." }, 404, cors);
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "3600"
      }
    });
  }

  if (url.pathname === STATS_PATH) {
    if (request.method !== "GET") {
      return jsonResponse({ ok: false, message: "Método no permitido." }, 405, { ...cors, Allow: "GET, OPTIONS" });
    }
    if (!env.CHALLENGE_STATE) {
      return jsonResponse({ ok: false, message: "Estadísticas no disponibles." }, 503, cors);
    }
    try {
      const upstream = await stateRequest(getState(env), "/stats", null, "GET");
      return new Response(await upstream.text(), {
        status: upstream.status,
        headers: {
          ...cors,
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff"
        }
      });
    } catch {
      return jsonResponse({ ok: false, message: "Estadísticas no disponibles." }, 503, cors);
    }
  }

  if (url.pathname === ADMIN_PARTICIPANTS_PATH) {
    if (request.method !== "GET") {
      return jsonResponse({ ok: false, message: "Método no permitido." }, 405, { ...cors, Allow: "GET, OPTIONS" });
    }
    if (env.COMPLETION_ADMIN_ENABLED !== "true" || !env.COMPLETION_ADMIN_TOKEN) {
      return jsonResponse({ ok: false, message: "La consulta administrativa no está disponible." }, 503, cors);
    }
    if (!hasAdminAuthorization(request, env.COMPLETION_ADMIN_TOKEN)) {
      return jsonResponse({ ok: false, message: "No autorizado." }, 403, cors);
    }
    if (!env.CHALLENGE_STATE) {
      return jsonResponse({ ok: false, message: "Registro no disponible." }, 503, cors);
    }
    try {
      const upstream = await stateRequest(getState(env), "/admin/participants", null, "GET");
      const result = await upstream.json();
      return jsonResponse(result, upstream.status, cors);
    } catch {
      return jsonResponse({ ok: false, message: "No se pudo consultar la lista privada." }, 503, cors);
    }
  }

  if (url.pathname === ADMIN_PARTICIPANT_PATH) {
    if (request.method !== "GET") {
      return jsonResponse({ ok: false, message: "Método no permitido." }, 405, { ...cors, Allow: "GET, OPTIONS" });
    }
    if (env.COMPLETION_ADMIN_ENABLED !== "true") {
      return jsonResponse({ ok: false, message: "La consulta administrativa no está disponible." }, 503, cors);
    }
    if (!env.COMPLETION_ADMIN_TOKEN) {
      return jsonResponse({ ok: false, message: "La consulta administrativa no está configurada." }, 503, cors);
    }
    if (!hasAdminAuthorization(request, env.COMPLETION_ADMIN_TOKEN)) {
      return jsonResponse({ ok: false, message: "No autorizado." }, 403, cors);
    }
    if (!env.CHALLENGE_STATE) {
      return jsonResponse({ ok: false, message: "Registro no disponible." }, 503, cors);
    }
    const alias = normalizeParticipantAlias(url.searchParams.get("alias"));
    if (!alias) {
      return jsonResponse({ ok: false, message: "Alias no válido." }, 400, cors);
    }
    try {
      const upstream = await stateRequest(
        getState(env),
        "/admin/participant?alias=" + encodeURIComponent(alias),
        null,
        "GET"
      );
      const result = await upstream.json();
      return jsonResponse(result, upstream.status, cors);
    } catch {
      return jsonResponse({ ok: false, message: "No se pudo consultar la participación." }, 503, cors);
    }
  }

  if (request.method !== "POST") {
    return jsonResponse(
      { ok: false, message: "Método no permitido." },
      405,
      { ...cors, Allow: "POST, OPTIONS" }
    );
  }

  const isRegistration = url.pathname === REGISTER_CHALLENGE_PATH || url.pathname === REGISTER_COMPLETE_PATH;
  const isAdminCompletion = url.pathname === ADMIN_COMPLETE_PATH;
  const isAdminIssueCards = url.pathname === ADMIN_ISSUE_CARDS_PATH;
  const isAdminDeleteParticipant = url.pathname === ADMIN_DELETE_PARTICIPANT_PATH;
  const isAdminPostAction = isAdminCompletion || isAdminIssueCards || isAdminDeleteParticipant;
  if (isRegistration && env.REGISTRATION_ENABLED !== "true") {
    return jsonResponse({ ok: false, message: "El registro todavía no está abierto." }, 503, cors);
  }
  if (url.pathname === VERIFY_PATH && env.CHALLENGE_ENABLED !== "true") {
    return jsonResponse({ ok: false, message: "El reto todavía no está activo." }, 503, cors);
  }
  if (isAdminPostAction && env.COMPLETION_ADMIN_ENABLED !== "true") {
    return jsonResponse({ ok: false, message: "La operación administrativa no está disponible." }, 503, cors);
  }
  if (isAdminPostAction && !env.COMPLETION_ADMIN_TOKEN) {
    return jsonResponse({ ok: false, message: "La operación administrativa no está configurada." }, 503, cors);
  }
  if (isAdminPostAction && !hasAdminAuthorization(request, env.COMPLETION_ADMIN_TOKEN)) {
    return jsonResponse({ ok: false, message: "No autorizado." }, 403, cors);
  }

  if (!env.CHALLENGE_STATE || !env.RATE_LIMIT_SECRET) {
    return jsonResponse({ ok: false, message: "El servicio no está configurado." }, 503, cors);
  }
  if (url.pathname === VERIFY_PATH && !env.CHALLENGE_SIGNING_KEY) {
    return jsonResponse({ ok: false, message: "La validación no está configurada." }, 503, cors);
  }

  const parsed = await readJson(
    request,
    isRegistration ? MAX_REGISTRATION_BODY_BYTES
      : isAdminPostAction ? MAX_ADMIN_BODY_BYTES
      : MAX_VERIFY_BODY_BYTES
  );
  if (parsed.error) {
    return jsonResponse(parsed.error.payload, parsed.error.status, cors);
  }
  const payload = parsed.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400, cors);
  }

  let rateKey;
  try {
    rateKey = await getRateKey(request, env);
  } catch {
    return jsonResponse({ ok: false, message: "El servicio no está disponible." }, 503, cors);
  }

  const state = getState(env);

  if (isAdminIssueCards) {
    if (!Number.isInteger(payload.count) || payload.count < 1 || payload.count > 50) {
      return jsonResponse({ ok: false, message: "La cantidad debe estar entre 1 y 50 tarjetas." }, 400, cors);
    }
    if (!env.CHALLENGE_SIGNING_KEY) {
      return jsonResponse({ ok: false, message: "La emisión de tarjetas no está configurada." }, 503, cors);
    }
    try {
      const cards = await createCardCodes(env.CHALLENGE_SIGNING_KEY, payload.count);
      return jsonResponse({ ok: true, cards }, 201, cors);
    } catch {
      return jsonResponse({ ok: false, message: "No se pudieron emitir las tarjetas." }, 503, cors);
    }
  }

  if (isAdminDeleteParticipant) {
    const alias = normalizeParticipantAlias(payload.alias);
    const fingerprint = typeof payload.fingerprint === "string"
      ? payload.fingerprint.toUpperCase()
      : "";
    if (!alias || !/^[A-F0-9]{40,64}$/.test(fingerprint)) {
      return jsonResponse({ ok: false, message: "Datos de eliminación no válidos." }, 400, cors);
    }
    try {
      const upstream = await stateRequest(state, "/admin/delete-participant", { alias, fingerprint });
      const result = await upstream.json();
      return jsonResponse(result, upstream.status, cors);
    } catch {
      return jsonResponse({ ok: false, message: "No se pudo eliminar la participación." }, 503, cors);
    }
  }

  if (isAdminCompletion) {
    const alias = normalizeParticipantAlias(payload.alias);
    const fingerprint = typeof payload.fingerprint === "string"
      ? payload.fingerprint.toUpperCase()
      : "";
    if (!alias || !/^[A-F0-9]{40,64}$/.test(fingerprint)) {
      return jsonResponse({ ok: false, message: "Datos de finalización no válidos." }, 400, cors);
    }
    try {
      const upstream = await stateRequest(state, "/admin/complete", { alias, fingerprint });
      const result = await upstream.json();
      return jsonResponse(result, upstream.status, cors);
    } catch {
      return jsonResponse({ ok: false, message: "No se pudo actualizar el estado." }, 503, cors);
    }
  }

  if (url.pathname === REGISTER_CHALLENGE_PATH) {
    const alias = normalizeParticipantAlias(payload.alias);
    if (!alias) {
      return jsonResponse({ ok: false, message: "El alias debe tener entre 3 y 24 caracteres: letras, números, guion o guion bajo." }, 400, cors);
    }
    const challengeId = crypto.randomUUID();
    const nonce = randomBase64Url(32);
    const issuedAt = Math.floor(Date.now() / 1000);
    const challenge = [
      "xLFr4n-Reto participant registration v1",
      "Purpose: prove control of the OpenPGP private key for this alias.",
      "Alias: " + alias,
      "Challenge ID: " + challengeId,
      "Nonce: " + nonce,
      "Issued at: " + issuedAt,
      "Sign this exact text as a detached OpenPGP signature."
    ].join("\n");

    try {
      const upstream = await stateRequest(state, "/registration/challenge", {
        challengeId, alias, challenge, rateKey
      });
      const result = await upstream.json();
      if (!upstream.ok) return jsonResponse(result, upstream.status, cors);
      return jsonResponse({ ok: true, challengeId, challenge, expiresIn: result.expiresIn }, 201, cors);
    } catch {
      return jsonResponse({ ok: false, message: "No se pudo crear el desafío." }, 503, cors);
    }
  }

  if (url.pathname === REGISTER_COMPLETE_PATH) {
    const alias = normalizeParticipantAlias(payload.alias);
    if (!alias || typeof payload.challengeId !== "string" ||
        typeof payload.publicKey !== "string" || typeof payload.signature !== "string") {
      return jsonResponse({ ok: false, message: "Faltan datos de registro válidos." }, 400, cors);
    }

    try {
      const challengeResponse = await stateRequest(state, "/registration/inspect", {
        challengeId: payload.challengeId, alias, rateKey
      });
      const challengePayload = await challengeResponse.json();
      if (!challengeResponse.ok || typeof challengePayload.challenge !== "string") {
        return jsonResponse({ ok: false, message: challengePayload.message || "Desafío caducado o no válido." }, challengeResponse.status, cors);
      }

      const proof = await verifyRegistrationProof({
        alias,
        challenge: challengePayload.challenge,
        publicKeyArmored: payload.publicKey,
        signatureArmored: payload.signature
      });
      const participantToken = randomBase64Url(32);
      const tokenHash = await sha256Hex(participantToken);
      const upstream = await stateRequest(state, "/registration/complete", {
        challengeId: payload.challengeId,
        alias,
        fingerprint: proof.fingerprint,
        publicKeyArmored: proof.publicKeyArmored,
        tokenHash,
        rateKey
      });
      const result = await upstream.json();
      if (!upstream.ok) return jsonResponse(result, upstream.status, cors);
      return jsonResponse({
        ok: true,
        message: "Registro verificado.",
        participantToken,
        status: "in_progress"
      }, 201, cors);
    } catch (error) {
      const detachedHint = "La firma tiene que ser una firma separada en ASCII, no un mensaje firmado en claro.";
      const message = error instanceof TypeError && error.message === detachedHint
        ? detachedHint
        : "No se pudo verificar la prueba PGP.";
      return jsonResponse({ ok: false, message }, 400, cors);
    }
  }

  if (typeof payload.code !== "string" || payload.code.length > 180) {
    return jsonResponse({ ok: false, message: "Código no válido." }, 400, cors);
  }

  let tokenHash = null;
  if (typeof payload.participantToken === "string" &&
      /^[A-Za-z0-9_-]{43}$/.test(payload.participantToken)) {
    try {
      tokenHash = await sha256Hex(payload.participantToken);
    } catch {
      return jsonResponse({ ok: false, message: "La validación no está disponible." }, 503, cors);
    }
  } else if (env.REQUIRE_REGISTERED_PARTICIPANT === "true") {
    return jsonResponse({ ok: false, message: "Primero debes registrar tu participación." }, 401, cors);
  }

  try {
    const upstream = await stateRequest(state, "/verify", { code: payload.code, rateKey, tokenHash });
    const headers = new Headers(cors);
    headers.set("Content-Type", "application/json; charset=utf-8");
    headers.set("Cache-Control", "no-store");
    headers.set("X-Content-Type-Options", "nosniff");
    const retryAfter = upstream.headers.get("Retry-After");
    if (retryAfter) headers.set("Retry-After", retryAfter);
    return new Response(await upstream.text(), { status: upstream.status, headers });
  } catch {
    return jsonResponse({ ok: false, message: "La validación no está disponible." }, 503, cors);
  }
}
