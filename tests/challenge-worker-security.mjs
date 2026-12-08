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
const workerSource = readFileSync(join(workerRoot, "src/index.js"), "utf8");
const stateSource = readFileSync(join(workerRoot, "src/challenge-state.js"), "utf8");
const config = readFileSync(join(workerRoot, "wrangler.jsonc"), "utf8");
const ignore = readFileSync(join(workerRoot, ".gitignore"), "utf8");
const challengePage = readFileSync(join(root, "reto/index.html"), "utf8");
const challengePlan = readFileSync(join(root, "docs/CRYPTO-CHALLENGE.md"), "utf8");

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

  const firstRateKey = await security.deriveRateLimitKey(signingKey, "192.0.2.10");
  const repeatedRateKey = await security.deriveRateLimitKey(signingKey, "192.0.2.10");
  const secondRateKey = await security.deriveRateLimitKey(signingKey, "192.0.2.11");
  assert.match(firstRateKey, /^[a-f0-9]{64}$/);
  assert.equal(firstRateKey, repeatedRateKey, "the same IP must map to the same pseudonymous key");
  assert.notEqual(firstRateKey, secondRateKey, "different IPs must map to different keys");

  assert.ok(workerSource.includes('request.headers.get("CF-Connecting-IP")'));
  assert.ok(workerSource.includes('request.headers.get("Origin")'));
  assert.ok(workerSource.includes('"/api/verify"'));
  assert.ok(workerSource.includes('export { ChallengeState }'), "Worker entrypoint must export the Durable Object class");
  assert.ok(stateSource.includes("transactionSync"), "rate limiting and one-time consumption must be transactional");
  assert.ok(stateSource.includes("CREATE TABLE IF NOT EXISTS used_codes"));
  assert.ok(stateSource.includes("CREATE TABLE IF NOT EXISTS ip_limits"));
  assert.ok(config.includes('"storage": "sqlite"'));
  assert.ok(ignore.includes(".secrets/") && ignore.includes(".dev.vars"));
  assert.ok(stateSource.includes("const MAX_ATTEMPTS = 10"));
  assert.ok(stateSource.includes("const WINDOW_SECONDS = 15 * 60"));
  assert.ok(challengePlan.includes("La validación de respuestas se realiza en servidor"));
  assert.ok(challengePage.includes("EN PREPARACIÓN") && !/<form\b/i.test(challengePage));
  assert.ok(!challengePage.includes("CHALLENGE_SIGNING_KEY"));
  console.log("Challenge worker security smoke: PASS");
  console.log("Signed high-entropy cards, tamper rejection and pseudonymous IP keys verified.");
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
