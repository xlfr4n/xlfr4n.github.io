import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import * as openpgp from "../cloudflare/crypto-challenge-worker/node_modules/openpgp/dist/node/openpgp.mjs";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceWorkerRoot = join(repositoryRoot, "cloudflare/crypto-challenge-worker");
const temporaryRoot = mkdtempSync(join(tmpdir(), "xlfr4n-worker-runtime-"));
const localWorkerRoot = join(temporaryRoot, "worker");
const persistDirectory = join(temporaryRoot, "durable-object-state");
const keyFile = join(temporaryRoot, "signing-key.txt");
const allowedOrigin = "https://xlfr4n.github.io";
const signingKey = randomBytes(32).toString("base64url");
const rateLimitSecret = randomBytes(32).toString("base64url");
const adminToken = randomBytes(32).toString("base64url");
const output = [];
let serverProcess;
let serverSpawnError = null;

function collectOutput(chunk) {
  output.push(chunk.toString());
  if (output.join("").length > 16000) output.splice(0, output.length - 4);
}

async function getFreePort() {
  const server = net.createServer();
  await new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolvePromise);
  });
  const port = server.address().port;
  await new Promise((resolvePromise, reject) => server.close((error) => error ? reject(error) : resolvePromise()));
  return port;
}

async function waitForExit() {
  if (!serverProcess || serverProcess.exitCode !== null || serverProcess.signalCode !== null) return;
  await new Promise((resolvePromise) => serverProcess.once("exit", resolvePromise));
}

async function waitForWorker(url) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (serverSpawnError) {
      throw new Error("Could not start Wrangler dev: " + serverSpawnError.message);
    }
    if (serverProcess.exitCode !== null || serverProcess.signalCode !== null) {
      throw new Error("Wrangler dev exited before becoming ready.\n" + output.join(""));
    }

    try {
      const response = await fetch(url, {
        method: "OPTIONS",
        headers: { Origin: allowedOrigin },
        signal: AbortSignal.timeout(1500)
      });
      if (response.status === 204) return;
    } catch {
      // The local workerd server is still starting.
    }

    await delay(250);
  }

  throw new Error("Timed out waiting for local Worker.\n" + output.join(""));
}

async function stopWorker() {
  if (!serverProcess) return;

  // Wrangler starts workerd as a child. Kill the detached process group so no
  // runtime process can keep Node or the Actions runner alive after the test.
  const processGroupId = -serverProcess.pid;
  try {
    process.kill(processGroupId, "SIGTERM");
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }

  await Promise.race([waitForExit(), delay(1500)]);

  try {
    process.kill(processGroupId, "SIGKILL");
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }

  await Promise.race([waitForExit(), delay(1500)]);
}

async function submit(baseUrl, code, participantToken = null, ip = "198.51.100.10") {
  const response = await fetch(baseUrl, {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Origin: allowedOrigin,
      "Content-Type": "application/json",
      "CF-Connecting-IP": ip
    },
    body: JSON.stringify({ code, ...(participantToken ? { participantToken } : {}) })
  });

  return {
    status: response.status,
    body: await response.json(),
    retryAfter: response.headers.get("Retry-After")
  };
}

async function markParticipantCompleted(workerBaseUrl, alias, fingerprint, token = adminToken) {
  const response = await fetch(workerBaseUrl.replace("/api/verify", "/api/admin/complete"), {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Origin: allowedOrigin,
      "Content-Type": "application/json",
      Authorization: "Bearer " + token
    },
    body: JSON.stringify({ alias, fingerprint })
  });
  return { status: response.status, body: await response.json() };
}

try {
  cpSync(sourceWorkerRoot, localWorkerRoot, {
    recursive: true,
    filter(source) {
      return (!source.includes("/node_modules") || source.endsWith("/node_modules") || source.includes("/node_modules/openpgp")) &&
        !source.includes("/.wrangler") &&
        !source.endsWith("/.dev.vars") &&
        !source.includes("/.secrets");
    }
  });

  const localConfigPath = join(localWorkerRoot, "wrangler.jsonc");
  const localConfig = JSON.parse(readFileSync(localConfigPath, "utf8"));
  localConfig.vars.CHALLENGE_ENABLED = "true";
  localConfig.vars.REGISTRATION_ENABLED = "true";
  localConfig.vars.REQUIRE_REGISTERED_PARTICIPANT = "false";
  localConfig.vars.COMPLETION_ADMIN_ENABLED = "true";
  writeFileSync(localConfigPath, JSON.stringify(localConfig, null, 2) + "\n");

  writeFileSync(
    join(localWorkerRoot, ".dev.vars"),
    "CHALLENGE_SIGNING_KEY=" + signingKey + "\n" +
    "RATE_LIMIT_SECRET=" + rateLimitSecret + "\n" +
    "COMPLETION_ADMIN_TOKEN=" + adminToken + "\n",
    { mode: 0o600 }
  );
  writeFileSync(keyFile, signingKey, { mode: 0o600 });

  const generator = join(localWorkerRoot, "scripts/generate-codes.mjs");
  const generated = spawnSync(
    process.execPath,
    [generator, "--count", "5", "--key-file", keyFile],
    { cwd: localWorkerRoot, encoding: "utf8" }
  );
  assert.equal(generated.status, 0, generated.stderr || "local card generation failed");

  const codes = Array.from(
    generated.stdout.matchAll(/^CARD-\d{3}: (\S+)$/gm),
    (match) => match[1]
  );
  assert.equal(codes.length, 5, "runtime test requires five independent card codes");

  const port = await getFreePort();
  const baseUrl = "http://127.0.0.1:" + port + "/api/verify";
  console.log("Starting temporary local Worker runtime...");

  serverProcess = spawn(
    "npx",
    [
      "--yes",
      "wrangler@4.171.1",
      "dev",
      "--local",
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--persist-to",
      persistDirectory,
      "--show-interactive-dev-session=false"
    ],
    {
      cwd: localWorkerRoot,
      env: { ...process.env, CI: "1" },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true
    }
  );

  serverProcess.once("error", (error) => { serverSpawnError = error; });
  serverProcess.stdout.on("data", collectOutput);
  serverProcess.stderr.on("data", collectOutput);

  await waitForWorker(baseUrl);
  console.log("Local Worker ready; testing authenticated card issuance...");

  const issueCardsResponse = await fetch(baseUrl.replace("/api/verify", "/api/admin/issue-cards"), {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Origin: allowedOrigin,
      "Content-Type": "application/json",
      Authorization: "Bearer " + adminToken,
      "CF-Connecting-IP": "198.51.100.15"
    },
    body: JSON.stringify({ count: 5 })
  });
  const issueCardsPayload = await issueCardsResponse.json();
  assert.equal(issueCardsResponse.status, 201, JSON.stringify(issueCardsPayload));
  assert.equal(issueCardsPayload.cards.length, 5);
  const issuedCodes = issueCardsPayload.cards.map((card) => card.code);
  assert.equal(new Set(issuedCodes).size, 5);
  assert.ok(issuedCodes.every((code) => /^v1\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/.test(code)));
  assert.ok(!JSON.stringify(issueCardsPayload).includes(signingKey), "card issuance must not expose the HMAC signing secret");

  console.log("Authenticated one-time card batch generated by the Worker.");
  console.log("Testing private PGP registration...");

  const keyPair = await openpgp.generateKey({
    type: "ecc",
    curve: "curve25519",
    userIDs: [{ name: "Runtime registration test" }],
    format: "armored"
  });
  const challengeUrl = baseUrl.replace("/api/verify", "/api/register/challenge");
  const completeUrl = baseUrl.replace("/api/verify", "/api/register/complete");
  const statsUrl = baseUrl.replace("/api/verify", "/api/stats");
  const registrationHeaders = {
    Origin: allowedOrigin,
    "Content-Type": "application/json",
    "CF-Connecting-IP": "198.51.100.11"
  };
  const challengeResponse = await fetch(challengeUrl, {
    method: "POST",
    headers: registrationHeaders,
    body: JSON.stringify({ alias: "RUNTIME-TEST" })
  });
  const challengeResult = await challengeResponse.json();
  assert.equal(challengeResponse.status, 201);
  assert.equal(challengeResult.ok, true);

  const privateKey = await openpgp.readPrivateKey({ armoredKey: keyPair.privateKey });
  const signedMessage = await openpgp.createMessage({ text: challengeResult.challenge });
  const detachedSignature = await openpgp.sign({
    message: signedMessage,
    signingKeys: privateKey,
    detached: true
  });
  const otherKeyPair = await openpgp.generateKey({
    type: "ecc",
    curve: "curve25519",
    userIDs: [{ name: "Wrong signer test" }],
    format: "armored"
  });
  const otherPrivateKey = await openpgp.readPrivateKey({ armoredKey: otherKeyPair.privateKey });
  const invalidSignature = await openpgp.sign({
    message: await openpgp.createMessage({ text: challengeResult.challenge }),
    signingKeys: otherPrivateKey,
    detached: true
  });
  const invalidProofResponse = await fetch(completeUrl, {
    method: "POST",
    headers: registrationHeaders,
    body: JSON.stringify({
      alias: "RUNTIME-TEST",
      challengeId: challengeResult.challengeId,
      publicKey: keyPair.publicKey,
      signature: invalidSignature
    })
  });
  assert.equal(invalidProofResponse.status, 400, "a signature from a different private key must be rejected");

  const registrationResponse = await fetch(completeUrl, {
    method: "POST",
    headers: registrationHeaders,
    body: JSON.stringify({
      alias: "RUNTIME-TEST",
      challengeId: challengeResult.challengeId,
      publicKey: keyPair.publicKey,
      signature: detachedSignature
    })
  });
  const registrationResult = await registrationResponse.json();
  assert.equal(registrationResponse.status, 201, JSON.stringify(registrationResult));
  assert.equal(registrationResult.ok, true);
  assert.equal(typeof registrationResult.participantToken, "string");
  assert.match(registrationResult.participantToken, /^[A-Za-z0-9_-]{43}$/);
  const registeredPublicKey = await openpgp.readKey({ armoredKey: keyPair.publicKey });
  const participantFingerprint = registeredPublicKey.getFingerprint().toUpperCase();

  const statsBefore = await (await fetch(statsUrl, { headers: { Origin: allowedOrigin } })).json();
  assert.deepEqual(statsBefore, { inProgress: 1, completed: 0 });

  const privateLookupUrl = baseUrl.replace("/api/verify", "/api/admin/participant?alias=RUNTIME-TEST");
  const privateLookupResponse = await fetch(privateLookupUrl, {
    method: "GET",
    headers: { Origin: allowedOrigin, Authorization: "Bearer " + adminToken }
  });
  const privateLookup = await privateLookupResponse.json();
  assert.equal(privateLookupResponse.status, 200);
  assert.deepEqual(privateLookup, {
    ok: true,
    participant: {
      alias: "RUNTIME-TEST",
      fingerprint: participantFingerprint,
      publicKey: keyPair.publicKey,
      status: "in_progress",
      cardValidated: false
    }
  });
  const privateLookupDenied = await fetch(privateLookupUrl, {
    method: "GET",
    headers: { Origin: allowedOrigin, Authorization: "Bearer " + "B".repeat(43) }
  });
  assert.equal(privateLookupDenied.status, 403, "registered public keys must only be retrievable with admin authorization");
  const rosterUrl = baseUrl.replace("/api/verify", "/api/admin/participants");
  const rosterResponse = await fetch(rosterUrl, {
    method: "GET",
    headers: { Origin: allowedOrigin, Authorization: "Bearer " + adminToken }
  });
  const rosterPayload = await rosterResponse.json();
  assert.equal(rosterResponse.status, 200);
  assert.deepEqual(rosterPayload, {
    ok: true,
    participants: [{
      alias: "RUNTIME-TEST",
      fingerprint: participantFingerprint,
      status: "in_progress",
      cardValidated: false,
      createdAt: rosterPayload.participants[0].createdAt,
      completedAt: null
    }]
  });
  assert.equal(typeof rosterPayload.participants[0].createdAt, "number");
  assert.ok(!JSON.stringify(rosterPayload).includes("-----BEGIN PGP PUBLIC KEY BLOCK-----"));
  const deniedRoster = await fetch(rosterUrl, {
    method: "GET",
    headers: { Origin: allowedOrigin, Authorization: "Bearer " + "B".repeat(43) }
  });
  assert.equal(deniedRoster.status, 403, "the private roster must require the admin secret");


  const prematureCompletion = await markParticipantCompleted(baseUrl, "RUNTIME-TEST", participantFingerprint);
  assert.equal(prematureCompletion.status, 409, "a participant cannot complete before validating a card");
  const mismatchCompletion = await markParticipantCompleted(baseUrl, "RUNTIME-TEST", "F".repeat(40));
  assert.equal(mismatchCompletion.status, 404, "admin completion must match the registered PGP fingerprint");
  const unauthenticatedCompletion = await markParticipantCompleted(baseUrl, "RUNTIME-TEST", participantFingerprint, "Z".repeat(43));
  assert.equal(unauthenticatedCompletion.status, 403, "admin completion must require the separate secret");

  const registeredCompletion = await submit(baseUrl, issuedCodes[4], registrationResult.participantToken, "198.51.100.11");
  assert.equal(registeredCompletion.status, 200);
  assert.equal(registeredCompletion.body.ok, true);
  const statsAfter = await (await fetch(statsUrl, { headers: { Origin: allowedOrigin } })).json();
  assert.deepEqual(statsAfter, { inProgress: 1, completed: 0 });
  const secondCardForSameParticipant = await submit(baseUrl, codes[3], registrationResult.participantToken, "198.51.100.11");
  assert.equal(secondCardForSameParticipant.body.ok, false, "one participant must not validate multiple cards");

  const completed = await markParticipantCompleted(baseUrl, "RUNTIME-TEST", participantFingerprint);
  assert.equal(completed.status, 200);
  assert.deepEqual(completed.body, { ok: true, status: "completed", alreadyCompleted: false });
  const repeatedCompletion = await markParticipantCompleted(baseUrl, "RUNTIME-TEST", participantFingerprint);
  assert.equal(repeatedCompletion.status, 200);
  assert.deepEqual(repeatedCompletion.body, { ok: true, status: "completed", alreadyCompleted: true });
  const statsCompleted = await (await fetch(statsUrl, { headers: { Origin: allowedOrigin } })).json();
  assert.deepEqual(statsCompleted, { inProgress: 0, completed: 1 });
  const deleteParticipantResponse = await fetch(baseUrl.replace("/api/verify", "/api/admin/delete-participant"), {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Origin: allowedOrigin,
      "Content-Type": "application/json",
      Authorization: "Bearer " + adminToken
    },
    body: JSON.stringify({ alias: "RUNTIME-TEST", fingerprint: participantFingerprint })
  });
  const deleteParticipantPayload = await deleteParticipantResponse.json();
  assert.equal(deleteParticipantResponse.status, 200);
  assert.deepEqual(deleteParticipantPayload, { ok: true, status: "deleted" });
  const statsAfterDeletion = await (await fetch(statsUrl, { headers: { Origin: allowedOrigin } })).json();
  assert.deepEqual(statsAfterDeletion, { inProgress: 0, completed: 0 });

  const deletedLookup = await fetch(privateLookupUrl, {
    method: "GET",
    headers: { Origin: allowedOrigin, Authorization: "Bearer " + adminToken }
  });
  assert.equal(deletedLookup.status, 404, "a deleted participant must no longer be present in the private roster/lookup");

  const newChallenge = await fetch(challengeUrl, {
    method: "POST",
    headers: registrationHeaders,
    body: JSON.stringify({ alias: "RUNTIME-TEST" })
  });
  const newChallengeResult = await newChallenge.json();
  assert.equal(newChallenge.status, 201);
  const newDetached = await openpgp.sign({
    message: await openpgp.createMessage({ text: newChallengeResult.challenge }),
    signingKeys: privateKey,
    detached: true
  });
  const reRegistration = await fetch(completeUrl, {
    method: "POST",
    headers: registrationHeaders,
    body: JSON.stringify({
      alias: "RUNTIME-TEST",
      challengeId: newChallengeResult.challengeId,
      publicKey: keyPair.publicKey,
      signature: newDetached
    })
  });
  const reRegistrationResult = await reRegistration.json();
  assert.equal(reRegistration.status, 201);
  const replayAfterDeletion = await submit(baseUrl, issuedCodes[4], reRegistrationResult.participantToken, "198.51.100.11");
  assert.equal(replayAfterDeletion.body.ok, false, "deleting participant data must not make a consumed card reusable");
  const finalDeletion = await fetch(baseUrl.replace("/api/verify", "/api/admin/delete-participant"), {
    method: "POST",
    headers: {
      Origin: allowedOrigin,
      "Content-Type": "application/json",
      Authorization: "Bearer " + adminToken
    },
    body: JSON.stringify({ alias: "RUNTIME-TEST", fingerprint: participantFingerprint })
  });
  assert.equal(finalDeletion.status, 200);


  console.log("PGP proof, private alias registration and aggregate progress counters passed.");
  console.log("Manual final-review completion gate, authorization and idempotence passed.");
  console.log("Testing signed card redemption and replay protection...");

  const rejectedOrigin = await fetch(baseUrl, {
    method: "POST",
    headers: { Origin: "https://untrusted.example", "Content-Type": "application/json" },
    body: JSON.stringify({ code: codes[0] })
  });
  assert.equal(rejectedOrigin.status, 403, "the local Worker must reject an unapproved Origin");

  const first = await submit(baseUrl, codes[0]);
  assert.equal(first.status, 200);
  assert.equal(first.body.ok, true, "a correctly signed unused card must be accepted");

  const replay = await submit(baseUrl, codes[0]);
  assert.equal(replay.status, 200);
  assert.equal(replay.body.ok, false, "the same card must be rejected after its first use");

  const invalid = await submit(baseUrl, "not-a-valid-card");
  assert.equal(invalid.status, 200);
  assert.equal(invalid.body.ok, false);
  assert.equal(replay.body.message, invalid.body.message, "used and invalid cards must not be distinguishable");

  const secondCard = await submit(baseUrl, codes[1]);
  assert.equal(secondCard.body.ok, true, "a different physical card must remain usable");

  console.log("Single-use replay passed; testing concurrent redemption...");
  const concurrent = await Promise.all([
    submit(baseUrl, codes[2]),
    submit(baseUrl, codes[2])
  ]);
  assert.equal(
    concurrent.filter((result) => result.body.ok === true).length,
    1,
    "two simultaneous submissions of one card must produce exactly one success"
  );
  assert.equal(concurrent.filter((result) => result.body.ok === false).length, 1);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const failed = await submit(baseUrl, "invalid-card-" + attempt);
    assert.equal(failed.status, 200);
    assert.equal(failed.body.ok, false);
  }

  console.log("Concurrent redemption passed; testing IP attempt limit...");
  const limited = await submit(baseUrl, "one-attempt-too-many");
  assert.equal(limited.status, 429, "the eleventh attempt from one IP must be rate limited");
  assert.ok(Number(limited.retryAfter) > 0, "rate-limited responses must include Retry-After");

  console.log("Challenge worker runtime integration: PASS");
  console.log("Local workerd/SQLite verified: signed card, one-use replay, concurrent redemption and 10-attempt IP limit.");
} finally {
  await stopWorker();
  rmSync(temporaryRoot, { recursive: true, force: true });
}
