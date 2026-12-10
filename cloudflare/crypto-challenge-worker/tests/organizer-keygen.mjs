import assert from "node:assert/strict";
import * as openpgp from "openpgp";

const passphrase = "CI-only organizer key passphrase 2026";
const generated = await openpgp.generateKey({
  type: "ecc",
  curve: "curve25519",
  userIDs: [{ name: "xLFr4n Crypto Challenge" }],
  passphrase,
  format: "armored"
});

assert.match(generated.publicKey, /-----BEGIN PGP PUBLIC KEY BLOCK-----/);
assert.match(generated.privateKey, /-----BEGIN PGP PRIVATE KEY BLOCK-----/);

const publicKey = await openpgp.readKey({ armoredKey: generated.publicKey });
const encryptedPrivateKey = await openpgp.readPrivateKey({ armoredKey: generated.privateKey });
const privateKey = await openpgp.decryptKey({
  privateKey: encryptedPrivateKey,
  passphrase
});
const fingerprint = publicKey.getFingerprint().toUpperCase();
assert.match(fingerprint, /^(?:[A-F0-9]{40}|[A-F0-9]{64})$/);

const plaintext = "xLFr4n official key round-trip test — dummy data only.";
const message = await openpgp.createMessage({ text: plaintext });
const encrypted = await openpgp.encrypt({
  message,
  encryptionKeys: publicKey,
  format: "armored"
});
const reopened = await openpgp.decrypt({
  message: await openpgp.readMessage({ armoredMessage: encrypted }),
  decryptionKeys: privateKey,
  format: "utf8"
});
assert.equal(reopened.data, plaintext);

console.log("Organizer PGP key tests: PASS");
console.log("Curve25519 private-key encryption, fingerprint and public/private round-trip verified with dummy data.");
