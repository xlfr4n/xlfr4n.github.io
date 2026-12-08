import { DurableObject } from "cloudflare:workers";
import { verifyCardCode } from "./security.js";

const MAX_ATTEMPTS = 10;
const WINDOW_SECONDS = 15 * 60;
const RATE_ROW_RETENTION_SECONDS = 24 * 60 * 60;

function jsonResponse(payload, status = 200, extraHeaders = {}) {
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

export class ChallengeState extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.nextRateCleanup = 0;

    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS ip_limits (" +
      "client_key TEXT PRIMARY KEY, " +
      "window_started INTEGER NOT NULL, " +
      "attempts INTEGER NOT NULL)"
    );

    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS used_codes (" +
      "code_id TEXT PRIMARY KEY, " +
      "consumed_at INTEGER NOT NULL)"
    );
  }

  async fetch(request) {
    if (request.method !== "POST") {
      return jsonResponse({ ok: false, message: "Método no permitido." }, 405, { Allow: "POST" });
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400);
    }

    if (
      !payload ||
      typeof payload.code !== "string" ||
      typeof payload.rateKey !== "string" ||
      !/^[a-f0-9]{64}$/.test(payload.rateKey)
    ) {
      return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400);
    }

    const now = Math.floor(Date.now() / 1000);
    let rateDecision;

    try {
      rateDecision = this.ctx.storage.transactionSync(() => {
        const sql = this.ctx.storage.sql;

        if (now >= this.nextRateCleanup) {
          sql.exec(
            "DELETE FROM ip_limits WHERE window_started < ?",
            now - RATE_ROW_RETENTION_SECONDS
          );
          this.nextRateCleanup = now + 60 * 60;
        }

        const rows = sql.exec(
          "SELECT window_started, attempts FROM ip_limits WHERE client_key = ?",
          payload.rateKey
        ).toArray();
        const current = rows[0];

        if (!current || now - current.window_started >= WINDOW_SECONDS) {
          sql.exec(
            "INSERT INTO ip_limits (client_key, window_started, attempts) " +
            "VALUES (?, ?, 1) " +
            "ON CONFLICT(client_key) DO UPDATE SET " +
            "window_started = excluded.window_started, attempts = 1",
            payload.rateKey,
            now
          );
          return { allowed: true, retryAfter: 0 };
        }

        if (current.attempts >= MAX_ATTEMPTS) {
          return {
            allowed: false,
            retryAfter: Math.max(1, WINDOW_SECONDS - (now - current.window_started))
          };
        }

        sql.exec(
          "UPDATE ip_limits SET attempts = attempts + 1 WHERE client_key = ?",
          payload.rateKey
        );

        return { allowed: true, retryAfter: 0 };
      });
    } catch {
      return jsonResponse({ ok: false, message: "La validación no está disponible." }, 503);
    }

    if (!rateDecision.allowed) {
      return jsonResponse(
        { ok: false, message: "Demasiados intentos. Prueba más tarde." },
        429,
        { "Retry-After": String(rateDecision.retryAfter) }
      );
    }

    if (!this.env.CHALLENGE_SIGNING_KEY) {
      return jsonResponse({ ok: false, message: "La validación no está configurada." }, 503);
    }

    const codeId = await verifyCardCode(payload.code, this.env.CHALLENGE_SIGNING_KEY);

    // Invalid and previously consumed codes deliberately share the same response.
    if (!codeId) {
      return jsonResponse({ ok: false, message: "Código no válido o ya utilizado." });
    }

    let consumed;
    try {
      consumed = this.ctx.storage.transactionSync(() => {
        const sql = this.ctx.storage.sql;
        const existing = sql.exec(
          "SELECT code_id FROM used_codes WHERE code_id = ? LIMIT 1",
          codeId
        ).toArray()[0];

        if (existing) return false;

        sql.exec(
          "INSERT INTO used_codes (code_id, consumed_at) VALUES (?, ?)",
          codeId,
          now
        );
        return true;
      });
    } catch {
      return jsonResponse({ ok: false, message: "La validación no está disponible." }, 503);
    }

    if (!consumed) {
      return jsonResponse({ ok: false, message: "Código no válido o ya utilizado." });
    }

    return jsonResponse({ ok: true, message: "Prueba validada." });
  }
}
