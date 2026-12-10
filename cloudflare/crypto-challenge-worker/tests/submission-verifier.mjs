import assert from "node:assert/strict";
import * as openpgp from "openpgp";
import { DEFAULT_CHALLENGE_ID, parseFinalSubmission, verifyFinalSubmission } from "../src/submission-verifier.js";

const organizerPassphrase = "organizer test passphrase";
const participantPassphrase = "participant test passphrase";
const otherPassphrase = "other participant test passphrase";

const organizerPair = await openpgp.generateKey({
  type: "ecc",
  curve: "curve25519",
  userIDs: [{ name: "Test Organizer" }],
  passphrase: organizerPassphrase
});
const participantPair = await openpgp.generateKey({
  type: "ecc",
  curve: "curve25519",
  userIDs: [{ name: "Test Participant" }],
  passphrase: participantPassphrase
});
const otherPair = await openpgp.generateKey({
  type: "ecc",
  curve: "curve25519",
  userIDs: [{ name: "Other Participant" }],
  passphrase: otherPassphrase
});

const organizerPublicKey = await openpgp.readKey({ armoredKey: organizerPair.publicKey });
const participantPublicKey = await openpgp.readKey({ armoredKey: participantPair.publicKey });
const participantPrivateEncrypted = await openpgp.readPrivateKey({ armoredKey: participantPair.privateKey });
const participantPrivate = await openpgp.decryptKey({
  privateKey: participantPrivateEncrypted,
  passphrase: participantPassphrase
});
const otherPrivateEncrypted = await openpgp.readPrivateKey({ armoredKey: otherPair.privateKey });
const otherPrivate = await openpgp.decryptKey({
  privateKey: otherPrivateEncrypted,
  passphrase: otherPassphrase
});
const fingerprint = participantPublicKey.getFingerprint().toUpperCase();
const alias = "SOMBRA-027";
const testAnswer = "ABCDEFGHIJKLMNOPQRSTUVWX";

const plaintext = [
  "xLFr4n CRYPTO CHALLENGE — FINAL SUBMISSION",
  "Protocol: 1",
  "Challenge-ID: " + DEFAULT_CHALLENGE_ID,
  "Alias: " + alias,
  "Fingerprint: " + fingerprint,
  "Final-answer: " + testAnswer,
  "Reasoning: Explicación ficticia para validar la firma."
].join("\n");

async function createSubmission(signingKey, text = plaintext) {
  const message = await openpgp.createMessage({ text });
  return openpgp.encrypt({
    message,
    encryptionKeys: organizerPublicKey,
    signingKeys: signingKey,
    format: "armored"
  });
}

const validArmored = await createSubmission(participantPrivate);
const valid = await verifyFinalSubmission({
  armoredMessage: validArmored,
  organizerPrivateKeyArmored: organizerPair.privateKey,
  organizerPassphrase,
  participantPublicKeyArmored: participantPair.publicKey,
  expectedAlias: alias,
  expectedFingerprint: fingerprint
});

assert.equal(valid.fields.alias, alias);
assert.equal(valid.fields.challengeId, DEFAULT_CHALLENGE_ID);
assert.equal(valid.fields.answer, testAnswer);
assert.equal(valid.fingerprint, fingerprint);
assert.equal(valid.plaintext, plaintext);
assert.throws(() => parseFinalSubmission(plaintext.replace("Final-answer: " + testAnswer, "Final-answer: CORTA"), {
  alias, fingerprint, challengeId: DEFAULT_CHALLENGE_ID
}), /24 letras/);

assert.throws(() => parseFinalSubmission(plaintext, {
  alias: "OTRO-ALIAS",
  fingerprint,
  challengeId: DEFAULT_CHALLENGE_ID
}), /alias/i);
assert.throws(() => parseFinalSubmission(plaintext, {
  alias,
  fingerprint: "A".repeat(40),
  challengeId: DEFAULT_CHALLENGE_ID
}), /huella declarada/);
assert.throws(() => parseFinalSubmission(plaintext, {
  alias,
  fingerprint,
  challengeId: "OTRA-EDICION"
}), /otra edición/);

const wrongSignerArmored = await createSubmission(otherPrivate);
await assert.rejects(() => verifyFinalSubmission({
  armoredMessage: wrongSignerArmored,
  organizerPrivateKeyArmored: organizerPair.privateKey,
  organizerPassphrase,
  participantPublicKeyArmored: participantPair.publicKey,
  expectedAlias: alias,
  expectedFingerprint: fingerprint
}));

const unsignedMessage = await openpgp.createMessage({ text: plaintext });
const unsignedArmored = await openpgp.encrypt({
  message: unsignedMessage,
  encryptionKeys: organizerPublicKey,
  format: "armored"
});
await assert.rejects(() => verifyFinalSubmission({
  armoredMessage: unsignedArmored,
  organizerPrivateKeyArmored: organizerPair.privateKey,
  organizerPassphrase,
  participantPublicKeyArmored: participantPair.publicKey,
  expectedAlias: alias,
  expectedFingerprint: fingerprint
}), /exactamente una firma/);

await assert.rejects(() => verifyFinalSubmission({
  armoredMessage: validArmored,
  organizerPrivateKeyArmored: organizerPair.privateKey,
  organizerPassphrase: "passphrase incorrecta",
  participantPublicKeyArmored: participantPair.publicKey,
  expectedAlias: alias,
  expectedFingerprint: fingerprint
}));

console.log("OpenPGP final submission tests: PASS");
console.log("Encrypted delivery, one signature, registered fingerprint, alias and edition validated.");
