import { DurableObject } from "cloudflare:workers";
import { verifyCardCode } from "./security.js";

const MAX_ATTEMPTS = 10;
const WINDOW_SECONDS = 15 * 60;
const RATE_ROW_RETENTION_SECONDS = 24 * 60 * 60;
const CHALLENGE_TTL_SECONDS = 10 * 60;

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

function validRateKey(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

export class ChallengeState extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.nextRateCleanup = 0;
    const sql = ctx.storage.sql;

    sql.exec(
      "CREATE TABLE IF NOT EXISTS ip_limits (" +
      "client_key TEXT PRIMARY KEY, window_started INTEGER NOT NULL, attempts INTEGER NOT NULL)"
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS used_codes (" +
      "code_id TEXT PRIMARY KEY, consumed_at INTEGER NOT NULL)"
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS registration_challenges (" +
      "challenge_id TEXT PRIMARY KEY, alias TEXT NOT NULL, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL)"
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS participants (" +
      "alias TEXT PRIMARY KEY, fingerprint TEXT NOT NULL UNIQUE, public_key TEXT NOT NULL, " +
      "token_hash TEXT NOT NULL UNIQUE, status TEXT NOT NULL CHECK(status IN ('in_progress','completed')), " +
      "created_at INTEGER NOT NULL, completed_at INTEGER, card_validated_at INTEGER)"
    );
  }

  rateLimit(rateKey, now) {
    const sql = this.ctx.storage.sql;
    const current = sql.exec(
      "SELECT window_started, attempts FROM ip_limits WHERE client_key = ?",
      rateKey
    ).toArray()[0];

    if (!current || now - current.window_started >= WINDOW_SECONDS) {
      sql.exec(
        "INSERT INTO ip_limits (client_key, window_started, attempts) VALUES (?, ?, 1) " +
        "ON CONFLICT(client_key) DO UPDATE SET window_started=excluded.window_started, attempts=1",
        rateKey, now
      );
      return { allowed: true, retryAfter: 0 };
    }

    if (current.attempts >= MAX_ATTEMPTS) {
      return {
        allowed: false,
        retryAfter: Math.max(1, WINDOW_SECONDS - (now - current.window_started))
      };
    }

    sql.exec("UPDATE ip_limits SET attempts=attempts+1 WHERE client_key=?", rateKey);
    return { allowed: true, retryAfter: 0 };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Math.floor(Date.now() / 1000);

    if (now >= this.nextRateCleanup) {
      const sql = this.ctx.storage.sql;
      sql.exec(
        "DELETE FROM ip_limits WHERE window_started < ?",
        now - RATE_ROW_RETENTION_SECONDS
      );
      sql.exec(
        "DELETE FROM registration_challenges WHERE expires_at <= ?",
        now
      );
      this.nextRateCleanup = now + 60 * 60;
    }

    if (url.pathname === "/stats" && request.method === "GET") {
      try {
        const rows = this.ctx.storage.sql.exec(
          "SELECT status, COUNT(*) AS total FROM participants GROUP BY status"
        ).toArray();
        const counts = { inProgress: 0, completed: 0 };
        for (const row of rows) {
          if (row.status === "in_progress") counts.inProgress = Number(row.total);
          if (row.status === "completed") counts.completed = Number(row.total);
        }
        return jsonResponse(counts);
      } catch {
        return jsonResponse({ ok: false, message: "Estadísticas no disponibles." }, 503);
      }
    }

    if (url.pathname === "/admin/participants" && request.method === "GET") {
      try {
        const participants = this.ctx.storage.sql.exec(
          "SELECT alias, fingerprint, status, card_validated_at, created_at, completed_at " +
          "FROM participants ORDER BY created_at ASC"
        ).toArray().map((participant) => ({
          alias: participant.alias,
          fingerprint: participant.fingerprint,
          status: participant.status,
          cardValidated: participant.card_validated_at !== null,
          createdAt: Number(participant.created_at),
          completedAt: participant.completed_at === null ? null : Number(participant.completed_at)
        }));
        return jsonResponse({ ok: true, participants });
      } catch {
        return jsonResponse({ ok: false, message: "No se pudo consultar la lista privada." }, 503);
      }
    }

    if (url.pathname === "/admin/participant" && request.method === "GET") {
      const alias = (url.searchParams.get("alias") || "").trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(alias)) {
        return jsonResponse({ ok: false, message: "Alias no válido." }, 400);
      }
      try {
        const participant = this.ctx.storage.sql.exec(
          "SELECT alias, fingerprint, public_key, status, card_validated_at " +
          "FROM participants WHERE alias=?",
          alias
        ).toArray()[0];
        if (!participant) {
          return jsonResponse({ ok: false, message: "Participación no encontrada." }, 404);
        }
        return jsonResponse({
          ok: true,
          participant: {
            alias: participant.alias,
            fingerprint: participant.fingerprint,
            publicKey: participant.public_key,
            status: participant.status,
            cardValidated: participant.card_validated_at !== null
          }
        });
      } catch {
        return jsonResponse({ ok: false, message: "No se pudo consultar la participación." }, 503);
      }
    }

    if (request.method !== "POST") {
      return jsonResponse({ ok: false, message: "Método no permitido." }, 405, { Allow: "POST, GET" });
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400);
    }

    if (!payload || typeof payload !== "object") {
      return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400);
    }

    if (url.pathname.startsWith("/registration/")) {
      if (!validRateKey(payload.rateKey)) {
        return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400);
      }
      let decision;
      try {
        decision = this.ctx.storage.transactionSync(() => this.rateLimit(payload.rateKey, now));
      } catch {
        return jsonResponse({ ok: false, message: "Registro no disponible." }, 503);
      }
      if (!decision.allowed) {
        return jsonResponse(
          { ok: false, message: "Demasiados intentos. Prueba más tarde." },
          429,
          { "Retry-After": String(decision.retryAfter) }
        );
      }
    }

    if (url.pathname === "/registration/challenge") {
      if (
        typeof payload.challengeId !== "string" ||
        !/^[a-f0-9-]{36}$/i.test(payload.challengeId) ||
        typeof payload.alias !== "string" ||
        typeof payload.challenge !== "string" ||
        payload.challenge.length < 32 || payload.challenge.length > 512
      ) {
        return jsonResponse({ ok: false, message: "Solicitud de registro no válida." }, 400);
      }
      try {
        this.ctx.storage.sql.exec("DELETE FROM registration_challenges WHERE expires_at <= ?", now);
        this.ctx.storage.sql.exec(
          "INSERT INTO registration_challenges (challenge_id, alias, challenge, expires_at) VALUES (?, ?, ?, ?)",
          payload.challengeId, payload.alias, payload.challenge, now + CHALLENGE_TTL_SECONDS
        );
        return jsonResponse({ ok: true, expiresIn: CHALLENGE_TTL_SECONDS }, 201);
      } catch {
        return jsonResponse({ ok: false, message: "No se pudo crear el desafío." }, 503);
      }
    }

    if (url.pathname === "/registration/inspect") {
      if (typeof payload.challengeId !== "string" || typeof payload.alias !== "string") {
        return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400);
      }
      const row = this.ctx.storage.sql.exec(
        "SELECT challenge, expires_at FROM registration_challenges WHERE challenge_id=? AND alias=?",
        payload.challengeId, payload.alias
      ).toArray()[0];
      if (!row || row.expires_at <= now) {
        return jsonResponse({ ok: false, message: "Desafío caducado o no válido." }, 404);
      }
      return jsonResponse({ ok: true, challenge: row.challenge });
    }

    if (url.pathname === "/registration/complete") {
      const { challengeId, alias, fingerprint, publicKeyArmored, tokenHash } = payload;
      if (
        typeof challengeId !== "string" || typeof alias !== "string" ||
        typeof fingerprint !== "string" || !/^[A-F0-9]{40,64}$/.test(fingerprint) ||
        typeof publicKeyArmored !== "string" || publicKeyArmored.length > 16384 ||
        typeof tokenHash !== "string" || !/^[a-f0-9]{64}$/.test(tokenHash)
      ) {
        return jsonResponse({ ok: false, message: "Datos de registro no válidos." }, 400);
      }

      let result;
      try {
        result = this.ctx.storage.transactionSync(() => {
          const sql = this.ctx.storage.sql;
          const challenge = sql.exec(
            "SELECT alias, expires_at FROM registration_challenges WHERE challenge_id=?",
            challengeId
          ).toArray()[0];

          if (!challenge || challenge.alias !== alias || challenge.expires_at <= now) {
            return "expired";
          }

          const aliasMatch = sql.exec(
            "SELECT alias, fingerprint, status FROM participants WHERE alias=?",
            alias
          ).toArray()[0];
          const fingerprintMatch = sql.exec(
            "SELECT alias, fingerprint, status FROM participants WHERE fingerprint=?",
            fingerprint
          ).toArray()[0];

          if ((aliasMatch && aliasMatch.fingerprint !== fingerprint) ||
              (fingerprintMatch && fingerprintMatch.alias !== alias)) {
            return "conflict";
          }

          if (aliasMatch) {
            sql.exec(
              "UPDATE participants SET public_key=?, token_hash=? WHERE alias=?",
              publicKeyArmored, tokenHash, alias
            );
          } else {
            sql.exec(
              "INSERT INTO participants (alias,fingerprint,public_key,token_hash,status,created_at,completed_at,card_validated_at) " +
              "VALUES (?,?,?,?, 'in_progress', ?, NULL, NULL)",
              alias, fingerprint, publicKeyArmored, tokenHash, now
            );
          }

          sql.exec("DELETE FROM registration_challenges WHERE challenge_id=?", challengeId);
          return "ok";
        });
      } catch {
        return jsonResponse({ ok: false, message: "No se pudo completar el registro." }, 503);
      }

      if (result === "expired") {
        return jsonResponse({ ok: false, message: "Desafío caducado. Solicita uno nuevo." }, 410);
      }
      if (result === "conflict") {
        return jsonResponse({ ok: false, message: "El alias o la clave ya están registrados." }, 409);
      }
      return jsonResponse({ ok: true, message: "Registro verificado.", status: "in_progress" }, 201);
    }

    if (url.pathname === "/admin/delete-participant") {
      const alias = typeof payload.alias === "string" ? payload.alias.trim() : "";
      const fingerprint = typeof payload.fingerprint === "string" ? payload.fingerprint.toUpperCase() : "";
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(alias) ||
          !/^[A-F0-9]{40,64}$/.test(fingerprint)) {
        return jsonResponse({ ok: false, message: "Datos de eliminación no válidos." }, 400);
      }
      try {
        const deleted = this.ctx.storage.transactionSync(() => {
          const sql = this.ctx.storage.sql;
          const participant = sql.exec(
            "SELECT fingerprint FROM participants WHERE alias=?",
            alias
          ).toArray()[0];
          if (!participant || participant.fingerprint !== fingerprint) return false;
          sql.exec("DELETE FROM registration_challenges WHERE alias=?", alias);
          sql.exec(
            "DELETE FROM participants WHERE alias=? AND fingerprint=?",
            alias, fingerprint
          );
          return true;
        });
        if (!deleted) {
          return jsonResponse({ ok: false, message: "Participación no encontrada." }, 404);
        }
        // Keep used_codes: a previously consumed card must never become reusable.
        return jsonResponse({ ok: true, status: "deleted" }, 200);
      } catch {
        return jsonResponse({ ok: false, message: "No se pudo eliminar la participación." }, 503);
      }
    }

    if (url.pathname === "/admin/complete") {
      const alias = typeof payload.alias === "string" ? payload.alias.trim() : "";
      const fingerprint = typeof payload.fingerprint === "string" ? payload.fingerprint.toUpperCase() : "";
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(alias) ||
          !/^[A-F0-9]{40,64}$/.test(fingerprint)) {
        return jsonResponse({ ok: false, message: "Datos de finalización no válidos." }, 400);
      }
      try {
        const outcome = this.ctx.storage.transactionSync(() => {
          const sql = this.ctx.storage.sql;
          const participant = sql.exec(
            "SELECT fingerprint, status, card_validated_at FROM participants WHERE alias=?",
            alias
          ).toArray()[0];
          if (!participant || participant.fingerprint !== fingerprint) return "not_found";
          if (participant.card_validated_at === null) return "card_not_validated";
          if (participant.status === "completed") return "already_completed";
          sql.exec(
            "UPDATE participants SET status='completed', completed_at=? " +
            "WHERE alias=? AND fingerprint=? AND status='in_progress' AND card_validated_at IS NOT NULL",
            now, alias, fingerprint
          );
          return "completed";
        });
        if (outcome === "not_found") {
          return jsonResponse({ ok: false, message: "Participación no encontrada." }, 404);
        }
        if (outcome === "card_not_validated") {
          return jsonResponse({ ok: false, message: "La tarjeta individual todavía no ha sido validada." }, 409);
        }
        if (outcome === "already_completed") {
          return jsonResponse({ ok: true, status: "completed", alreadyCompleted: true }, 200);
        }
        return jsonResponse({ ok: true, status: "completed", alreadyCompleted: false }, 200);
      } catch {
        return jsonResponse({ ok: false, message: "No se pudo actualizar el estado." }, 503);
      }
    }

    if (url.pathname !== "/verify") {
      return jsonResponse({ ok: false, message: "Ruta no disponible." }, 404);
    }

    if (
      typeof payload.code !== "string" ||
      typeof payload.rateKey !== "string" ||
      !validRateKey(payload.rateKey)
    ) {
      return jsonResponse({ ok: false, message: "Solicitud no válida." }, 400);
    }

    if (this.env.REQUIRE_REGISTERED_PARTICIPANT === "true" &&
        (typeof payload.tokenHash !== "string" || !/^[a-f0-9]{64}$/.test(payload.tokenHash))) {
      return jsonResponse({ ok: false, message: "Registro de participante requerido." }, 401);
    }

    let rateDecision;
    try {
      rateDecision = this.ctx.storage.transactionSync(() => this.rateLimit(payload.rateKey, now));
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
    if (!codeId) return jsonResponse({ ok: false, message: "Código no válido o ya utilizado." });

    let consumed;
    try {
      consumed = this.ctx.storage.transactionSync(() => {
        const sql = this.ctx.storage.sql;
        let participant = null;
        if (payload.tokenHash) {
          participant = sql.exec(
            "SELECT alias, status, card_validated_at FROM participants WHERE token_hash=?",
            payload.tokenHash
          ).toArray()[0];
          if (!participant || participant.status !== "in_progress" || participant.card_validated_at !== null) return false;
        } else if (this.env.REQUIRE_REGISTERED_PARTICIPANT === "true") {
          return false;
        }

        const existing = sql.exec(
          "SELECT code_id FROM used_codes WHERE code_id=? LIMIT 1",
          codeId
        ).toArray()[0];
        if (existing) return false;

        sql.exec("INSERT INTO used_codes (code_id,consumed_at) VALUES (?,?)", codeId, now);
        if (participant) {
          sql.exec(
            "UPDATE participants SET card_validated_at=? WHERE token_hash=?",
            now, payload.tokenHash
          );
        }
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
