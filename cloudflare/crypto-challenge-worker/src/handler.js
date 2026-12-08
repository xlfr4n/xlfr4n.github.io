import { deriveRateLimitKey } from "./security.js";

const VERIFY_PATH = "/api/verify";
const MAX_BODY_BYTES = 512;

async function readLimitedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return { tooLarge: false, text: "" };

  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        try {
          await reader.cancel("Request body exceeds the allowed size.");
        } catch {
          // The stream may already be closed by the sender.
        }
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

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Vary": "Origin"
  };
}

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin") || "";
  const allowedOrigin = env.ALLOWED_ORIGIN || "";
  const cors = corsHeaders(origin, allowedOrigin);

  if (origin !== allowedOrigin || !allowedOrigin) {
    return jsonResponse({ ok: false, message: "Origen no permitido." }, 403);
  }

  if (url.pathname !== VERIFY_PATH) {
    return jsonResponse({ ok: false, message: "Ruta no disponible." }, 404, cors);
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "3600"
      }
    });
  }

  if (request.method !== "POST") {
    return jsonResponse(
      { ok: false, message: "Método no permitido." },
      405,
      { ...cors, "Allow": "POST, OPTIONS" }
    );
  }

  if (env.CHALLENGE_ENABLED !== "true") {
    return jsonResponse(
      { ok: false, message: "El reto todavía no está activo." },
      503,
      cors
    );
  }

  if (!env.CHALLENGE_STATE || !env.CHALLENGE_SIGNING_KEY || !env.RATE_LIMIT_SECRET) {
    return jsonResponse(
      { ok: false, message: "La validación todavía no está configurada." },
      503,
      cors
    );
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 512) {
    return jsonResponse({ ok: false, message: "Solicitud demasiado grande." }, 413, cors);
  }

  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse({ ok: false, message: "Formato no admitido." }, 415, cors);
  }

  let rawBody;
  try {
    const result = await readLimitedBody(request);
    if (result.tooLarge) {
      return jsonResponse({ ok: false, message: "Solicitud demasiado grande." }, 413, cors);
    }
    rawBody = result.text;
  } catch {
    return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400, cors);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400, cors);
  }

  if (!payload || typeof payload.code !== "string" || payload.code.length > 180) {
    return jsonResponse({ ok: false, message: "Código no válido." }, 400, cors);
  }

  // Cloudflare supplies this header at the edge. Never trust a client-provided X-Forwarded-For value.
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
  let rateKey;

  try {
    rateKey = await deriveRateLimitKey(env.RATE_LIMIT_SECRET, clientIp);
  } catch {
    return jsonResponse({ ok: false, message: "La validación no está disponible." }, 503, cors);
  }

  const objectId = env.CHALLENGE_STATE.idFromName("crypto-challenge-v1");
  const state = env.CHALLENGE_STATE.get(objectId);
  let upstream;

  try {
    upstream = await state.fetch("https://challenge-state.internal/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: payload.code, rateKey })
    });
  } catch {
    return jsonResponse({ ok: false, message: "La validación no está disponible." }, 503, cors);
  }

  const headers = new Headers(cors);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");

  const retryAfter = upstream.headers.get("Retry-After");
  if (retryAfter) headers.set("Retry-After", retryAfter);

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers
  });
}
