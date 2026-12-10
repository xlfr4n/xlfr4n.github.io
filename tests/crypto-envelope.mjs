import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  CHALLENGE_ENVELOPE_FORMAT,
  CHALLENGE_ENVELOPE_VERSION,
  CHALLENGE_KDF_ITERATIONS,
  openChallengeEnvelope,
  sealChallengeEnvelope
} from "../reto/crypto-envelope.js";

const cryptoProvider = webcrypto;
const demoPassphrase = "cobalt lantern orbit velvet maple signal";
const demoPlaintext = [
  "TEST VECTOR — xLFr4n",
  "Este texto es ficticio y solo sirve para comprobar el cifrado.",
  "No contiene la solución ni pistas reales del reto."
].join("\n");

const envelope = await sealChallengeEnvelope(demoPlaintext, demoPassphrase, { cryptoProvider });

assert.equal(envelope.format, CHALLENGE_ENVELOPE_FORMAT);
assert.equal(envelope.version, CHALLENGE_ENVELOPE_VERSION);
assert.equal(envelope.kdf, "PBKDF2-HMAC-SHA-256");
assert.equal(envelope.iterations, CHALLENGE_KDF_ITERATIONS);
assert.equal(envelope.cipher, "AES-256-GCM");
assert.equal(envelope.tagLength, 128);
assert.equal(Buffer.from(envelope.salt, "base64url").length, 16);
assert.equal(Buffer.from(envelope.iv, "base64url").length, 12);
assert.ok(!JSON.stringify(envelope).includes(demoPlaintext));
assert.equal(await openChallengeEnvelope(envelope, demoPassphrase, { cryptoProvider }), demoPlaintext);
assert.equal(await openChallengeEnvelope(JSON.stringify(envelope), demoPassphrase, { cryptoProvider }), demoPlaintext);

await assert.rejects(
  () => openChallengeEnvelope(envelope, "wrong phrase with enough characters", { cryptoProvider }),
  /frase es incorrecta o el sobre ha sido alterado/
);

const changedCiphertext = { ...envelope };
const cipherBytes = Buffer.from(changedCiphertext.ciphertext, "base64url");
cipherBytes[Math.floor(cipherBytes.length / 2)] ^= 1;
changedCiphertext.ciphertext = cipherBytes.toString("base64url");
await assert.rejects(
  () => openChallengeEnvelope(changedCiphertext, demoPassphrase, { cryptoProvider }),
  /frase es incorrecta o el sobre ha sido alterado/
);

const changedSalt = { ...envelope, salt: Buffer.alloc(16, 7).toString("base64url") };
await assert.rejects(
  () => openChallengeEnvelope(changedSalt, demoPassphrase, { cryptoProvider }),
  /frase es incorrecta o el sobre ha sido alterado/
);

await assert.rejects(
  () => openChallengeEnvelope({ ...envelope, iterations: 1 }, demoPassphrase, { cryptoProvider }),
  /parámetros del sobre/
);
await assert.rejects(
  () => sealChallengeEnvelope("x", "short", { cryptoProvider }),
  /longitud válida/
);
await assert.rejects(
  () => sealChallengeEnvelope("", demoPassphrase, { cryptoProvider }),
  /está vacío/
);

const secondEnvelope = await sealChallengeEnvelope(demoPlaintext, demoPassphrase, { cryptoProvider });
assert.notEqual(envelope.salt, secondEnvelope.salt, "each envelope must use a fresh random salt");
assert.notEqual(envelope.iv, secondEnvelope.iv, "each envelope must use a fresh random IV");

console.log("Challenge envelope tests: PASS");
console.log("AES-256-GCM authentication, PBKDF2 parameters, tamper rejection and per-envelope randomness verified.");
