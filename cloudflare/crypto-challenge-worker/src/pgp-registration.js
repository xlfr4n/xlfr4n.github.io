import * as openpgp from "openpgp";

const MAX_PUBLIC_KEY_LENGTH = 16_384;
const MAX_SIGNATURE_LENGTH = 8_192;
const ALIAS_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;

export function normalizeParticipantAlias(value) {
  if (typeof value !== "string") return null;
  const alias = value.trim();
  return ALIAS_PATTERN.test(alias) ? alias : null;
}

export async function verifyRegistrationProof({ alias, challenge, publicKeyArmored, signatureArmored }) {
  if (!normalizeParticipantAlias(alias) || typeof challenge !== "string" ||
      challenge.length < 32 || challenge.length > 512) {
    throw new TypeError("Invalid registration challenge.");
  }

  if (typeof publicKeyArmored !== "string" ||
      publicKeyArmored.length > MAX_PUBLIC_KEY_LENGTH ||
      !publicKeyArmored.includes("-----BEGIN PGP PUBLIC KEY BLOCK-----") ||
      !publicKeyArmored.includes("-----END PGP PUBLIC KEY BLOCK-----")) {
    throw new TypeError("Invalid OpenPGP public key.");
  }

  if (typeof signatureArmored !== "string" ||
      signatureArmored.length > MAX_SIGNATURE_LENGTH ||
      !signatureArmored.includes("-----BEGIN PGP SIGNATURE-----") ||
      !signatureArmored.includes("-----END PGP SIGNATURE-----")) {
    throw new TypeError("Invalid detached OpenPGP signature.");
  }

  const trimmedSignature = signatureArmored.trim();
  if (!trimmedSignature.startsWith("-----BEGIN PGP SIGNATURE-----") ||
      trimmedSignature.includes("-----BEGIN PGP SIGNED MESSAGE-----") ||
      trimmedSignature.includes("-----BEGIN PGP PUBLIC KEY BLOCK-----") ||
      trimmedSignature.includes("-----BEGIN PGP MESSAGE-----")) {
    throw new TypeError("La firma tiene que ser una firma separada en ASCII, no un mensaje firmado en claro.");
  }

  const publicKey = await openpgp.readKey({ armoredKey: publicKeyArmored });
  const signature = await openpgp.readSignature({ armoredSignature: signatureArmored });
  const message = await openpgp.createMessage({ text: challenge });
  const result = await openpgp.verify({
    message,
    signature,
    verificationKeys: publicKey
  });

  if (!Array.isArray(result.signatures) || result.signatures.length !== 1) {
    throw new Error("A single valid signature is required.");
  }

  await result.signatures[0].verified;

  const fingerprint = publicKey.getFingerprint();
  if (!/^[a-f0-9]{40,64}$/i.test(fingerprint)) {
    throw new Error("Unsupported OpenPGP fingerprint.");
  }

  return {
    fingerprint: fingerprint.toUpperCase(),
    publicKeyArmored
  };
}
