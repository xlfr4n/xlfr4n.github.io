import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workerRoot = join(root, "cloudflare/crypto-challenge-worker");
const generator = join(workerRoot, "scripts/generate-codes.mjs");
const security = await import("../cloudflare/crypto-challenge-worker/src/security.js");
const { handleRequest } = await import("../cloudflare/crypto-challenge-worker/src/handler.js");
const workerSource = readFileSync(join(workerRoot, "src/index.js"), "utf8");
const handlerSource = readFileSync(join(workerRoot, "src/handler.js"), "utf8");
const stateSource = readFileSync(join(workerRoot, "src/challenge-state.js"), "utf8");
const config = readFileSync(join(workerRoot, "wrangler.jsonc"), "utf8");
const ignore = readFileSync(join(workerRoot, ".gitignore"), "utf8");
const challengePage = readFileSync(join(root, "reto/index.html"), "utf8");
const challengeClient = readFileSync(join(root, "reto/challenge.js"), "utf8");
const challengePlan = readFileSync(join(root, "docs/CRYPTO-CHALLENGE.md"), "utf8");
const adminClient = readFileSync(join(workerRoot, "scripts/admin.mjs"), "utf8");
const verifyCliSource = readFileSync(join(workerRoot, "scripts/verify-submission.mjs"), "utf8");
const adminCliHelp = spawnSync(process.execPath, [join(workerRoot, "scripts/admin.mjs")], {
  encoding: "utf8",
  timeout: 5000
});
assert.equal(adminCliHelp.status, 2, adminCliHelp.stderr || "admin CLI usage should exit with status 2");
assert.match(adminCliHelp.stderr, /Uso:/, "admin CLI must load and display usage without requiring secrets");


const temporaryDirectory = mkdtempSync(join(tmpdir(), "xlfr4n-challenge-"));
try {
  const signingKey = randomBytes(32).toString("base64url");
  const keyFile = join(temporaryDirectory, "signing-key.txt");
  writeFileSync(keyFile, signingKey + "\n", { mode: 0o600 });

  const generated = spawnSync(
    process.execPath,
    [generator, "--count", "3", "--key-file", keyFile],
    { encoding: "utf8" }
  );

  assert.equal(generated.status, 0, generated.stderr || "code generator failed");
  const codes = Array.from(generated.stdout.matchAll(/^CARD-\d{3}: (\S+)$/gm), (match) => match[1]);
  assert.equal(codes.length, 3, "generator must output the requested number of cards");
  assert.equal(new Set(codes).size, 3, "each generated code must be unique");

  const ids = [];
  for (const code of codes) {
    const id = await security.verifyCardCode(code, signingKey);
    assert.match(id || "", /^[a-f0-9]{32}$/, "generated code signature must verify");
    ids.push(id);
  }

  assert.equal(new Set(ids).size, 3, "each physical card must have a different identifier");
  assert.equal(await security.verifyCardCode(codes[0], randomBytes(32).toString("base64url")), null);

  const firstCodeParts = codes[0].split(".");
  firstCodeParts[3] = (firstCodeParts[3][0] === "A" ? "B" : "A") + firstCodeParts[3].slice(1);
  assert.equal(await security.verifyCardCode(firstCodeParts.join("."), signingKey), null);
  assert.equal(await security.verifyCardCode("respuesta-corta", signingKey), null);

  const workerIssuedCards = await security.createCardCodes(signingKey, 3);
  assert.equal(workerIssuedCards.length, 3);
  assert.deepEqual(workerIssuedCards.map((card) => card.label), ["CARD-001", "CARD-002", "CARD-003"]);
  assert.equal(new Set(workerIssuedCards.map((card) => card.code)).size, 3);
  for (const card of workerIssuedCards) {
    assert.match(card.code, security.CARD_CODE_PATTERN);
    assert.match(await security.verifyCardCode(card.code, signingKey) || "", /^[a-f0-9]{32}$/);
  }
  await assert.rejects(() => security.createCardCodes(signingKey, 0), /between 1 and 50/);
  await assert.rejects(() => security.createCardCodes(signingKey, 51), /between 1 and 50/);

  const firstRateKey = await security.deriveRateLimitKey(signingKey, "192.0.2.10");
  const repeatedRateKey = await security.deriveRateLimitKey(signingKey, "192.0.2.10");
  const secondRateKey = await security.deriveRateLimitKey(signingKey, "192.0.2.11");
  assert.match(firstRateKey, /^[a-f0-9]{64}$/);
  assert.equal(firstRateKey, repeatedRateKey, "the same IP must map to the same pseudonymous key");
  assert.notEqual(firstRateKey, secondRateKey, "different IPs must map to different keys");

  const allowedOrigin = "https://xlfr4n.github.io";
  const rateSecret = randomBytes(32).toString("base64url");
  let forwardedPayload = null;
  let forwardedUrl = null;
  const fakeNamespace = {
    idFromName(name) {
      assert.equal(name, "crypto-challenge-v1");
      return "challenge-state-id";
    },
    get(id) {
      assert.equal(id, "challenge-state-id");
      return {
        async fetch(url, init) {
          forwardedUrl = url;
          forwardedPayload = init.body ? JSON.parse(init.body) : null;
          const body = url.includes("/admin/participant?")
            ? { ok: true, participant: { alias: "TEST-ALIAS", fingerprint: "A".repeat(40), publicKey: "PUBLIC-KEY-ARMOR", status: "in_progress", cardValidated: true } }
            : url.endsWith("/admin/complete")
              ? { ok: true, status: "completed", alreadyCompleted: false }
              : { ok: true, message: "Prueba validada." };
          return new Response(JSON.stringify(body), {
            status: 200,
            headers: { "Content-Type": "application/json" }
          });
        }
      };
    }
  };
  const adminToken = randomBytes(32).toString("base64url");
  const workerEnv = {
    ALLOWED_ORIGIN: allowedOrigin,
    CHALLENGE_ENABLED: "true",
    CHALLENGE_SIGNING_KEY: signingKey,
    RATE_LIMIT_SECRET: rateSecret,
    COMPLETION_ADMIN_ENABLED: "true",
    COMPLETION_ADMIN_TOKEN: adminToken,
    CHALLENGE_STATE: fakeNamespace
  };

  const rejectedOrigin = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "POST",
    headers: { Origin: "https://untrusted.example", "Content-Type": "application/json" },
    body: JSON.stringify({ code: codes[0] })
  }), workerEnv);
  assert.equal(rejectedOrigin.status, 403, "unapproved browser origins must be rejected");

  const preflight = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "OPTIONS",
    headers: { Origin: allowedOrigin }
  }), workerEnv);
  assert.equal(preflight.status, 204, "CORS preflight must succeed for the portfolio origin");
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), allowedOrigin);

  const missingSecret = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ code: codes[0] })
  }), { ...workerEnv, RATE_LIMIT_SECRET: undefined });
  assert.equal(missingSecret.status, 503, "the validator must fail closed until secrets exist");

  const closedChallenge = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ code: codes[0] })
  }), { ...workerEnv, CHALLENGE_ENABLED: "false" });
  assert.equal(closedChallenge.status, 503, "the server-side activation switch must reject all canje while closed");
  assert.equal(forwardedPayload, null, "a closed challenge must not reach the Durable Object");

  const closedRegistration = await handleRequest(new Request("https://worker.test/api/register/challenge", {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ alias: "TEST-ALIAS" })
  }), workerEnv);
  assert.equal(closedRegistration.status, 503, "registration must remain closed by default");

  const missingParticipant = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ code: codes[0] })
  }), { ...workerEnv, REQUIRE_REGISTERED_PARTICIPANT: "true" });
  assert.equal(missingParticipant.status, 401, "production redemption must require a registered participant token");
  assert.equal(forwardedPayload, null, "missing participant tokens must not reach the Durable Object");

  const wrongContentType = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "text/plain" },
    body: codes[0]
  }), workerEnv);
  assert.equal(wrongContentType.status, 415);
  assert.deepEqual(await wrongContentType.json(), { ok: false, message: "Formato no admitido." });

  const oversizedBody = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ code: "x".repeat(600) })
  }), workerEnv);
  assert.equal(oversizedBody.status, 413, "oversized chunked bodies must be cut off before full buffering");
  assert.deepEqual(await oversizedBody.json(), { ok: false, message: "Solicitud demasiado grande." });

  const accepted = await handleRequest(new Request("https://worker.test/api/verify", {
    method: "POST",
    headers: {
      Origin: allowedOrigin,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "192.0.2.10"
    },
    body: JSON.stringify({ code: codes[1] })
  }), workerEnv);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get("Access-Control-Allow-Origin"), allowedOrigin);
  assert.equal(accepted.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await accepted.json(), { ok: true, message: "Prueba validada." });
  assert.equal(forwardedUrl, "https://challenge-state.internal/verify");
  assert.equal(forwardedPayload.code, codes[1]);
  assert.equal(
    forwardedPayload.rateKey,
    await security.deriveRateLimitKey(rateSecret, "192.0.2.10"),
    "the Worker must pass only a pseudonymous IP key to its state object"
  );


  const issueCardsUrl = "https://worker.test/api/admin/issue-cards";
  const issueCardsBody = { count: 3 };
  const closedCardIssuance = await handleRequest(new Request(issueCardsUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
    body: JSON.stringify(issueCardsBody)
  }), { ...workerEnv, COMPLETION_ADMIN_ENABLED: "false" });
  assert.equal(closedCardIssuance.status, 503, "administrative card issuance must remain closed by default");
  const deniedCardIssuance = await handleRequest(new Request(issueCardsUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json", Authorization: "Bearer " + "B".repeat(43) },
    body: JSON.stringify(issueCardsBody)
  }), workerEnv);
  assert.equal(deniedCardIssuance.status, 403, "card issuance must require the independent admin token");
  const invalidCardBatch = await handleRequest(new Request(issueCardsUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
    body: JSON.stringify({ count: 51 })
  }), workerEnv);
  assert.equal(invalidCardBatch.status, 400, "card issuance must enforce a maximum batch size");
  const issuedCardBatch = await handleRequest(new Request(issueCardsUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
    body: JSON.stringify(issueCardsBody)
  }), workerEnv);
  const issuedCardPayload = await issuedCardBatch.json();
  assert.equal(issuedCardBatch.status, 201);
  assert.equal(issuedCardPayload.cards.length, 3);
  assert.ok(!JSON.stringify(issuedCardPayload).includes(signingKey), "the signing secret must never be returned by card issuance");
  for (const card of issuedCardPayload.cards) {
    assert.match(await security.verifyCardCode(card.code, signingKey) || "", /^[a-f0-9]{32}$/);
  }

  const adminUrl = "https://worker.test/api/admin/complete";
  const adminBody = { alias: "TEST-ALIAS", fingerprint: "A".repeat(40) };
  const closedAdmin = await handleRequest(new Request(adminUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
    body: JSON.stringify(adminBody)
  }), { ...workerEnv, COMPLETION_ADMIN_ENABLED: "false" });
  assert.equal(closedAdmin.status, 503, "admin completion must be disabled by default");
  const wrongAdminToken = await handleRequest(new Request(adminUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json", Authorization: "Bearer " + "B".repeat(43) },
    body: JSON.stringify(adminBody)
  }), workerEnv);
  assert.equal(wrongAdminToken.status, 403, "invalid administrative credentials must be rejected");
  const authorizedAdmin = await handleRequest(new Request(adminUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
    body: JSON.stringify(adminBody)
  }), workerEnv);
  assert.equal(authorizedAdmin.status, 200);
  assert.deepEqual(await authorizedAdmin.json(), { ok: true, status: "completed", alreadyCompleted: false });
  assert.equal(forwardedUrl, "https://challenge-state.internal/admin/complete");
  assert.deepEqual(forwardedPayload, adminBody);
  const missingAdminToken = await handleRequest(new Request(adminUrl, {
    method: "POST",
    headers: { Origin: allowedOrigin, "Content-Type": "application/json" },
    body: JSON.stringify(adminBody)
  }), { ...workerEnv, COMPLETION_ADMIN_TOKEN: undefined });
  assert.equal(missingAdminToken.status, 503, "admin operation must fail closed without its separate secret");

  const participantLookupUrl = "https://worker.test/api/admin/participant?alias=TEST-ALIAS";
  const privateLookup = await handleRequest(new Request(participantLookupUrl, {
    method: "GET",
    headers: { Origin: allowedOrigin, Authorization: "Bearer " + adminToken }
  }), workerEnv);
  assert.equal(privateLookup.status, 200);
  assert.deepEqual(await privateLookup.json(), {
    ok: true,
    participant: {
      alias: "TEST-ALIAS",
      fingerprint: "A".repeat(40),
      publicKey: "PUBLIC-KEY-ARMOR",
      status: "in_progress",
      cardValidated: true
    }
  });
  assert.ok(forwardedUrl.endsWith("/admin/participant?alias=TEST-ALIAS"));
  const deniedPrivateLookup = await handleRequest(new Request(participantLookupUrl, {
    method: "GET",
    headers: { Origin: allowedOrigin, Authorization: "Bearer " + "B".repeat(43) }
  }), workerEnv);
  assert.equal(deniedPrivateLookup.status, 403, "private participant lookup must require the admin secret");

  assert.ok(handlerSource.includes('request.headers.get("CF-Connecting-IP")'));
  assert.ok(handlerSource.includes('request.headers.get("Origin")'));
  assert.ok(handlerSource.includes('"/api/verify"'));
  assert.ok(workerSource.includes('export { ChallengeState }'), "Worker entrypoint must export the Durable Object class");
  assert.ok(stateSource.includes("transactionSync"), "rate limiting and one-time consumption must be transactional");
  assert.ok(stateSource.includes("CREATE TABLE IF NOT EXISTS used_codes"));
  assert.ok(stateSource.includes("CREATE TABLE IF NOT EXISTS ip_limits"));
  assert.ok(stateSource.includes("CREATE TABLE IF NOT EXISTS participants"));
  assert.ok(stateSource.includes("CREATE TABLE IF NOT EXISTS registration_challenges"));
  assert.ok(stateSource.includes("DELETE FROM registration_challenges WHERE expires_at <= ?"), "expired PGP challenges must be purged on scheduled request cleanup");
  assert.ok(handlerSource.includes("/api/register/challenge") && handlerSource.includes("/api/register/complete"));
  assert.ok(config.includes('"REGISTRATION_ENABLED": "false"'));
  assert.ok(config.includes('"REQUIRE_REGISTERED_PARTICIPANT": "true"'));
  assert.ok(config.includes('"storage": "sqlite"'));
  assert.ok(config.includes('"CHALLENGE_ENABLED": "false"'), "the deployed Worker must default to a server-side closed state");
  assert.ok(config.includes('"COMPLETION_ADMIN_ENABLED": "false"'), "administrative completion must default to closed");
  assert.ok(handlerSource.includes('"/api/admin/complete"'));
  assert.ok(handlerSource.includes('"/api/admin/issue-cards"'));
  assert.ok(handlerSource.includes('"/api/admin/participant"'));
  assert.ok(handlerSource.includes('"/api/admin/participants"'));
  assert.ok(handlerSource.includes('"/api/admin/delete-participant"'));
  assert.ok(stateSource.includes('url.pathname === "/admin/participants"'));
  assert.ok(stateSource.includes('url.pathname === "/admin/delete-participant"'));
  assert.ok(verifyCliSource.includes('filename.startsWith(alias + "-")'), "submission attachments must be alias-prefixed for safe local erasure");
  assert.ok(stateSource.includes('url.pathname === "/admin/complete"'));
  assert.ok(stateSource.includes('url.pathname === "/admin/participant"'));
  assert.ok(stateSource.includes("card_validated_at IS NOT NULL"));
  assert.ok(adminClient.includes(".secrets/completion-admin-token.txt"));
  assert.ok(adminClient.includes("O_NOFOLLOW"), "admin CLI must refuse symbolic-link file replacement");
  assert.ok(adminClient.includes('redirect: "error"'), "admin CLI must not forward admin credentials through redirects");
  assert.ok(adminClient.includes("isSymbolicLink()"), "admin CLI must reject symbolic-link secret directories");
  assert.ok(verifyCliSource.includes("isSymbolicLink()"), "offline submission verifier must reject symbolic-link paths");
  assert.ok(adminClient.includes("/api/admin/issue-cards"));
  assert.ok(adminClient.includes("edition-v1-cards-"));
  assert.ok(adminClient.includes("hasVerifiedReview"), "admin completion must require a local verified report");
  assert.ok(adminClient.includes("verified.txt"), "review reports must be clearly marked as verified");
  assert.ok(adminClient.includes('APROBAR " + participant.alias'));
  assert.ok(adminClient.includes("participant.cardValidated"), "admin CLI must check the participant card before completion");
  assert.ok(adminClient.includes("writePrivateImmutableFile"), "admin CLI must create participant files without overwriting existing files");
  assert.ok(adminClient.includes("open(path, flags, 0o600)"), "admin CLI must create participant files with restricted permissions");
  assert.ok(ignore.includes(".secrets/") && ignore.includes(".dev.vars"));
  assert.ok(stateSource.includes("const MAX_ATTEMPTS = 10"));
  assert.ok(stateSource.includes("const WINDOW_SECONDS = 15 * 60"));
  assert.ok(challengePlan.includes("La validación de respuestas se realiza en servidor"));
  assert.ok(challengePage.includes("EN PREPARACIÓN") && challengePage.includes('data-enabled="false"'));
  assert.ok(challengeClient.includes('form.dataset.enabled !== "true"'), "public challenge client must remain closed until manually enabled");
  assert.ok(!challengePage.includes("CHALLENGE_SIGNING_KEY"));
  console.log("Challenge worker security smoke: PASS");
  console.log("Signed high-entropy cards, tamper rejection and pseudonymous IP keys verified.");
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
