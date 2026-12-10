import * as openpgp from "openpgp";

export const DEFAULT_CHALLENGE_ID = "XLFR4N-CRYPTO-001";
const TITLE = "xLFr4n CRYPTO CHALLENGE — FINAL SUBMISSION";
const MAX_PLAINTEXT_BYTES = 32_768;
const MAX_ARMORED_BYTES = 131_072;

function normalizeFingerprint(value) {
  if (typeof value !== "string") throw new TypeError("La huella registrada no es válida.");
  const fingerprint = value.replace(/\s+/g, "").toUpperCase();
  if (!/^(?:[A-F0-9]{40}|[A-F0-9]{64})$/.test(fingerprint)) {
    throw new TypeError("La huella registrada no es válida.");
  }
  return fingerprint;
}

function readUniqueField(lines, name) {
  const prefix = name + ":";
  const matches = lines.filter((line) => line.startsWith(prefix));
  if (matches.length !== 1) throw new Error("La entrega debe contener un único campo " + name + ".");
  const value = matches[0].slice(prefix.length).trim();
  if (!value) throw new Error("El campo " + name + " está vacío.");
  return value;
}

export function parseFinalSubmission(plaintext, expected) {
  if (typeof plaintext !== "string" ||
      new TextEncoder().encode(plaintext).length > MAX_PLAINTEXT_BYTES) {
    throw new TypeError("El contenido descifrado no tiene un tamaño válido.");
  }

  const lines = plaintext.replace(/\r\n/g, "\n").split("\n");
  if (lines[0] !== TITLE) throw new Error("La entrega no utiliza el encabezado oficial.");

  const protocol = readUniqueField(lines, "Protocol");
  const challengeId = readUniqueField(lines, "Challenge-ID");
  const alias = readUniqueField(lines, "Alias");
  const fingerprint = normalizeFingerprint(readUniqueField(lines, "Fingerprint"));
  const answer = readUniqueField(lines, "Final-answer");
  const reasoning = readUniqueField(lines, "Reasoning");
  if (!/^[A-Z]{24}$/.test(answer)) {
    throw new Error("La respuesta final debe contener exactamente 24 letras mayúsculas.");
  }

  if (protocol !== "1") throw new Error("La versión del protocolo no es compatible.");
  if (challengeId !== expected.challengeId) throw new Error("La entrega pertenece a otra edición.");
  if (alias !== expected.alias) throw new Error("El alias no coincide con la participación consultada.");
  if (fingerprint !== normalizeFingerprint(expected.fingerprint)) {
    throw new Error("La huella declarada no coincide con la clave pública registrada.");
  }

  return { protocol, challengeId, alias, fingerprint, answer, reasoning };
}

export async function verifyFinalSubmission(options) {
  const {
    armoredMessage,
    organizerPrivateKeyArmored,
    organizerPassphrase,
    participantPublicKeyArmored,
    expectedAlias,
    expectedFingerprint,
    expectedChallengeId = DEFAULT_CHALLENGE_ID
  } = options;

  if (typeof armoredMessage !== "string" ||
      armoredMessage.length > MAX_ARMORED_BYTES ||
      !armoredMessage.includes("-----BEGIN PGP MESSAGE-----") ||
      !armoredMessage.includes("-----END PGP MESSAGE-----")) {
    throw new TypeError("La entrega no es un mensaje OpenPGP cifrado válido.");
  }
  if (typeof organizerPrivateKeyArmored !== "string" ||
      !organizerPrivateKeyArmored.includes("-----BEGIN PGP PRIVATE KEY BLOCK-----") ||
      !organizerPrivateKeyArmored.includes("-----END PGP PRIVATE KEY BLOCK-----")) {
    throw new TypeError("La clave privada oficial no tiene un formato OpenPGP válido.");
  }
  if (typeof participantPublicKeyArmored !== "string" ||
      !participantPublicKeyArmored.includes("-----BEGIN PGP PUBLIC KEY BLOCK-----") ||
      !participantPublicKeyArmored.includes("-----END PGP PUBLIC KEY BLOCK-----")) {
    throw new TypeError("La clave pública registrada no tiene un formato OpenPGP válido.");
  }
  if (typeof organizerPassphrase !== "string" || !organizerPassphrase.trim()) {
    throw new TypeError("Falta la contraseña local de la clave privada oficial.");
  }
  if (typeof expectedAlias !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(expectedAlias)) {
    throw new TypeError("El alias esperado no es válido.");
  }

  const participantPublicKey = await openpgp.readKey({ armoredKey: participantPublicKeyArmored });
  const registeredFingerprint = normalizeFingerprint(expectedFingerprint);
  const actualFingerprint = participantPublicKey.getFingerprint().toUpperCase();
  if (actualFingerprint !== registeredFingerprint) {
    throw new Error("La clave pública local no coincide con la huella registrada en el servicio.");
  }

  const encryptedPrivateKey = await openpgp.readPrivateKey({ armoredKey: organizerPrivateKeyArmored });
  const organizerPrivateKey = await openpgp.decryptKey({
    privateKey: encryptedPrivateKey,
    passphrase: organizerPassphrase
  });
  const message = await openpgp.readMessage({ armoredMessage });
  const decrypted = await openpgp.decrypt({
    message,
    decryptionKeys: organizerPrivateKey,
    verificationKeys: participantPublicKey,
    format: "utf8"
  });

  if (typeof decrypted.data !== "string") throw new Error("El contenido descifrado no es texto UTF-8.");
  if (!Array.isArray(decrypted.signatures) || decrypted.signatures.length !== 1) {
    throw new Error("La entrega debe contener exactamente una firma OpenPGP.");
  }
  await decrypted.signatures[0].verified;

  const fields = parseFinalSubmission(decrypted.data, {
    alias: expectedAlias,
    fingerprint: registeredFingerprint,
    challengeId: expectedChallengeId
  });

  return { plaintext: decrypted.data, fields, fingerprint: actualFingerprint };
}
