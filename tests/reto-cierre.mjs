import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openChallengeEnvelope, sealChallengeEnvelope } from "../reto/crypto-envelope.js";
import { readEditionMessage } from "../cloudflare/crypto-challenge-worker/scripts/edition-v1-message.mjs";
import { readPrivateInput, resolvePrivateDirectory } from "../cloudflare/crypto-challenge-worker/scripts/seal-challenge-envelope.mjs";
import { parseCardFile, renderCardSheet } from "../cloudflare/crypto-challenge-worker/scripts/render-cards.mjs";
import { verifyRegistrationProof } from "../cloudflare/crypto-challenge-worker/src/pgp-registration.js";
import { createCardCodes, verifyCardCode } from "../cloudflare/crypto-challenge-worker/src/security.js";
import * as openpgp from "../cloudflare/crypto-challenge-worker/node_modules/openpgp/dist/node/openpgp.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const html = await read("reto/index.html");
const rules = await read("reto/reglas/index.html");
const privacy = await read("reto/privacidad/index.html");
const specimen = await read("reto/tarjeta/index.html");
const wrangler = await read("cloudflare/crypto-challenge-worker/wrangler.jsonc");
const publicKeyArmored = await read("reto/challenge-public-key.asc");
const sitemap = await read("sitemap.xml");
const launchDoc = await read("docs/RETO-LANZAMIENTO.md");
const workerIgnore = await read("cloudflare/crypto-challenge-worker/.gitignore");

assert.equal((html.match(/data-enabled="false"/g) || []).length, 4);
assert.match(launchDoc, /data-enabled.*cuatro compuertas.*preludio, sobre, registro y canje/);
assert.match(workerIgnore, /^\.secrets\/$/m);
assert.match(html, /EN PREPARACIÓN/);
assert.doesNotMatch(html, /data-enabled="true"/);
assert.match(html, /reto\/reglas\/|href="\.\/reglas\/"/);
assert.match(wrangler, /"CHALLENGE_ENABLED": "false"/);
assert.match(wrangler, /"REGISTRATION_ENABLED": "false"/);
assert.match(wrangler, /"COMPLETION_ADMIN_ENABLED": "false"/);
assert.match(wrangler, /"REQUIRE_REGISTERED_PARTICIPANT": "true"/);
assert.doesNotMatch(rules + privacy + specimen + html, /edition-v1-passphrase|BEGIN PGP PRIVATE KEY BLOCK/);
assert.match(sitemap, /https:\/\/xlfr4n\.github\.io\/reto\/reglas\//);
assert.match(sitemap, /https:\/\/xlfr4n\.github\.io\/reto\/privacidad\//);
assert.match(specimen, /v1\.especimen\.no-valido/);
const messageScript = await read("cloudflare/crypto-challenge-worker/scripts/edition-v1-message.mjs");
assert.doesNotMatch(messageScript, /export const EDITION_V1_MESSAGE|FINAL SUBMISSION/);
assert.ok(messageScript.length < 4000, "the public reader must not carry the envelope text");
const trialPlaintext = "Texto de ensayo local. No es el sobre del reto.";
assert.doesNotMatch(trialPlaintext, /Final-answer: [A-Z]{24}/);
assert.equal(await verifyCardCode("v1.especimen.no-valido", "x".repeat(40)), null);
assert.throws(() => parseCardFile("CARD-000: v1.especimen.no-valido\n"), /formato privado/);

const trialKey = "ensayo-local-" + "k".repeat(24);
const trialCards = await createCardCodes(trialKey, 2);
const sheet = renderCardSheet(trialCards);
assert.match(sheet, new RegExp(trialCards[0].code));
assert.equal(await verifyCardCode(trialCards[0].code, trialKey), trialCards[0].code.split(".")[1]);
assert.equal(await verifyCardCode(trialCards[0].code, "y".repeat(40)), null);

const started = Date.now();
const envelope = await sealChallengeEnvelope(trialPlaintext, "auditoria-local-desechable-xxxx");
const opened = await openChallengeEnvelope(envelope, "auditoria-local-desechable-xxxx");
assert.equal(opened, trialPlaintext);
assert.doesNotMatch(JSON.stringify(envelope), /Texto de ensayo local/);
await assert.rejects(() => openChallengeEnvelope(envelope, "auditoria-local-desechable-yyyy"));
const chars = envelope.ciphertext.split("");
chars[8] = chars[8] === "A" ? "B" : "A";
const tampered = { ...envelope, ciphertext: chars.join("") };
await assert.rejects(() => openChallengeEnvelope(tampered, "auditoria-local-desechable-xxxx"));
console.log("Sobre de ensayo, milisegundos locales:", Date.now() - started);

const privateRoot = await mkdtemp(join(tmpdir(), "xlfr4n-message-"));
await chmod(privateRoot, 0o700);
const privateMessage = join(privateRoot, "edition-v1-message.txt");
await writeFile(privateMessage, trialPlaintext, { mode: 0o600 });
await chmod(privateMessage, 0o600);
const accepted = await readEditionMessage({ root: privateRoot });
assert.equal(accepted.message, trialPlaintext);
const privateRootResolved = await resolvePrivateDirectory(privateRoot);
const privatePassphrase = join(privateRoot, "edition-v1-passphrase.txt");
const trialPassphrase = "frase-desechable-de-prueba-para-ci";
await writeFile(privatePassphrase, trialPassphrase, { mode: 0o600 });
await chmod(privatePassphrase, 0o600);
assert.equal(await readPrivateInput(privateMessage, privateRootResolved, "texto"), trialPlaintext);
assert.equal(await readPrivateInput(privatePassphrase, privateRootResolved, "frase"), trialPassphrase);
await assert.rejects(() => readPrivateInput(join(root, "README.md"), privateRootResolved, "texto"), /dentro de \.secrets/);
const linkedMessage = join(privateRoot, "linked-message.txt");
await symlink(privateMessage, linkedMessage);
await assert.rejects(() => readPrivateInput(linkedMessage, privateRootResolved, "texto"), /archivo real/);
const linkedRoot = join(privateRoot, "linked-root");
await symlink(privateRoot, linkedRoot);
await assert.rejects(() => resolvePrivateDirectory(linkedRoot), /directorio real/);
await chmod(privateMessage, 0o644);
await assert.rejects(() => readEditionMessage({ root: privateRoot }), /permisos 600/);
await assert.rejects(() => readPrivateInput(privateMessage, privateRootResolved, "texto"), /permisos 600/);
await rm(privateRoot, { recursive: true, force: true });

const organizerKey = await openpgp.readKey({ armoredKey: publicKeyArmored });
assert.equal(organizerKey.getFingerprint().toUpperCase(), "97DBEF58B57F3ECEA132DB52F84318E6A40B18A1");
assert.match(organizerKey.getUserIDs().join(" "), /xLFr4n Crypto Challenge/);
const encrypted = await openpgp.encrypt({
  message: await openpgp.createMessage({ text: "ensayo de cifrado, sin la respuesta" }),
  encryptionKeys: organizerKey,
  format: "armored"
});
assert.match(encrypted, /-----BEGIN PGP MESSAGE-----/);
const stranger = await openpgp.generateKey({
  type: "ecc",
  curve: "curve25519",
  userIDs: [{ name: "Stranger local test" }],
  format: "armored"
});
const strangerPrivate = await openpgp.readPrivateKey({ armoredKey: stranger.privateKey });
await assert.rejects(async () => openpgp.decrypt({
  message: await openpgp.readMessage({ armoredMessage: encrypted }),
  decryptionKeys: strangerPrivate
}));

const challenge = [
  "xLFr4n-Reto participant registration v1",
  "Purpose: prove control of the OpenPGP private key for this alias.",
  "Alias: INTEROP1",
  "Challenge ID: 11111111-1111-1111-1111-111111111111",
  "Nonce: interop-local-only-not-a-secret",
  "Sign this exact text as a detached OpenPGP signature."
].join("\n");
const home = await mkdtemp(join(tmpdir(), "xlfr4n-gpg-"));
const env = { ...process.env, GNUPGHOME: home };
function gpg(args) {
  return new Promise((resolvePromise, reject) => {
    execFile("gpg", ["--batch", "--pinentry-mode", "loopback", "--passphrase", "prueba-local-pgp-123", ...args], { env, timeout: 20000 }, (error, stdout, stderr) => {
      if (error) {
        error.stderr = stderr;
        reject(error);
      } else resolvePromise(stdout);
    });
  });
}
try {
  await gpg(["--quick-generate-key", "xLFr4n Interop <interop@example.invalid>", "ed25519", "sign", "0"]);
  const exported = await gpg(["--armor", "--export"]);
  const challengePath = join(home, "challenge.txt");
  const signaturePath = join(home, "challenge.sig");
  const clearPath = join(home, "challenge.clear");
  await writeFile(challengePath, challenge);
  await gpg(["--detach-sign", "--armor", "--output", signaturePath, challengePath]);
  const signature = await readFile(signaturePath, "utf8");
  const proof = await verifyRegistrationProof({
    alias: "INTEROP1",
    challenge,
    publicKeyArmored: exported,
    signatureArmored: signature
  });
  assert.match(proof.fingerprint, /^[A-F0-9]{40}$/);
  await gpg(["--clearsign", "--output", clearPath, challengePath]);
  const clear = await readFile(clearPath, "utf8");
  await assert.rejects(
    () => verifyRegistrationProof({
      alias: "INTEROP1",
      challenge,
      publicKeyArmored: exported,
      signatureArmored: clear
    }),
    /firma separada en ASCII/
  );
  console.log("GnuPG: firma separada aceptada, firma en claro rechazada. PGPony no se ha ejecutado.");
} finally {
  await rm(home, { recursive: true, force: true });
}

console.log("Cierre del reto, pruebas locales: PASS");
