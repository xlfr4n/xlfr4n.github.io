#!/usr/bin/env node
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const secretDirectory = resolve(workerDirectory, ".secrets");
const tokenPath = resolve(secretDirectory, "completion-admin-token.txt");
const workerUrl = "https://xlfr4n-crypto-challenge.xlfr4n.workers.dev";
const allowedOrigin = "https://xlfr4n.github.io";
const aliasPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;

function printUsage() {
  console.error([
    "Uso:",
    "  node scripts/admin.mjs lookup ALIAS",
    "  node scripts/admin.mjs complete ALIAS",
    "",
    "Requiere .secrets/completion-admin-token.txt, aprovisionado en la fase de producción."
  ].join("\n"));
  process.exitCode = 2;
}

function validateAlias(value) {
  if (typeof value !== "string" || !aliasPattern.test(value)) {
    throw new Error("Alias no válido. Usa entre 3 y 24 letras, números, guion o guion bajo.");
  }
  return value;
}

async function readAdminToken() {
  let info;
  try {
    info = await stat(tokenPath);
  } catch {
    throw new Error("Falta .secrets/completion-admin-token.txt. Se creará en la fase de despliegue.");
  }
  if ((info.mode & 0o077) !== 0) {
    throw new Error("El archivo del token debe tener permisos 600. Ejecuta chmod 600 sobre él.");
  }

  const token = (await readFile(tokenPath, "utf8")).trim();
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new Error("El token administrativo local no tiene el formato esperado.");
  }
  return token;
}

async function requestJson(path, { method = "GET", token, body } = {}) {
  const response = await fetch(workerUrl + path, {
    method,
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.timeout(10_000),
    headers: {
      Origin: allowedOrigin,
      Accept: "application/json",
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || result.ok !== true) {
    throw new Error(result?.message || "El servicio administrativo respondió con HTTP " + response.status + ".");
  }
  return result;
}

async function lookupParticipant(alias, token) {
  const result = await requestJson("/api/admin/participant?alias=" + encodeURIComponent(alias), { token });
  const participant = result.participant;
  if (!participant ||
      participant.alias !== alias ||
      typeof participant.publicKey !== "string" ||
      !participant.publicKey.includes("-----BEGIN PGP PUBLIC KEY BLOCK-----") ||
      !participant.publicKey.includes("-----END PGP PUBLIC KEY BLOCK-----") ||
      !/^[A-F0-9]{40,64}$/.test(participant.fingerprint || "")) {
    throw new Error("El servicio devolvió datos de participante incompletos o no válidos.");
  }

  const participantsDirectory = resolve(secretDirectory, "participants");
  await mkdir(participantsDirectory, { recursive: true, mode: 0o700 });
  await chmod(participantsDirectory, 0o700);
  const publicKeyPath = resolve(participantsDirectory, alias + ".public.asc");
  await writeFile(publicKeyPath, participant.publicKey + "\n", { encoding: "utf8", mode: 0o600 });
  await chmod(publicKeyPath, 0o600);
  const fingerprintPath = resolve(participantsDirectory, alias + ".fingerprint.txt");
  await writeFile(fingerprintPath, participant.fingerprint + "\n", { encoding: "utf8", mode: 0o600 });
  await chmod(fingerprintPath, 0o600);
  return { ...participant, publicKeyPath, fingerprintPath };
}

function printParticipant(participant) {
  console.log("Alias: " + participant.alias);
  console.log("Huella PGP: " + participant.fingerprint);
  console.log("Estado: " + participant.status);
  console.log("Tarjeta validada: " + (participant.cardValidated ? "sí" : "no"));
  console.log("Clave pública guardada en: " + participant.publicKeyPath);
}

async function completeParticipant(participant, token) {
  if (!participant.cardValidated) {
    throw new Error("La tarjeta individual todavía no está validada. No se puede completar.");
  }
  if (participant.status === "completed") {
    console.log("Esta participación ya figura como completada. No se ha modificado.");
    return;
  }
  if (participant.status !== "in_progress") {
    throw new Error("Estado de participación inesperado: " + participant.status);
  }

  console.log("\nAntes de aprobar, confirma que has:");
  console.log("  1. Descifrado la entrega con la clave privada oficial del reto.");
  console.log("  2. Verificado la firma con la clave pública registrada descargada por este comando.");
  console.log("  3. Comparado la huella del firmante con: " + participant.fingerprint);
  console.log("  4. Comprobado el alias y el identificador de esta edición.");
  console.log("  5. Revisado que la respuesta y su explicación son correctas.");
  console.log("  6. Confirmado que la tarjeta individual está validada.");

  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const confirmation = await rl.question("\nPara marcar " + participant.alias + " como COMPLETADO, escribe exactamente APROBAR " + participant.alias + ": ");
    if (confirmation !== "APROBAR " + participant.alias) {
      console.log("Cancelado. No se ha cambiado el estado.");
      return;
    }
  } finally {
    rl.close();
  }

  const result = await requestJson("/api/admin/complete", {
    method: "POST",
    token,
    body: { alias: participant.alias, fingerprint: participant.fingerprint }
  });

  console.log(result.alreadyCompleted
    ? "La participación ya estaba completada."
    : "Participación marcada como COMPLETADO.");
}

async function main() {
  const [action, rawAlias, ...extra] = process.argv.slice(2);
  if (!["lookup", "complete"].includes(action) || !rawAlias || extra.length > 0) {
    printUsage();
    return;
  }

  const alias = validateAlias(rawAlias);
  const token = await readAdminToken();
  const participant = await lookupParticipant(alias, token);
  printParticipant(participant);

  if (action === "complete") {
    await completeParticipant(participant, token);
  }
}

main().catch((error) => {
  console.error(error.message || "Error en la operación administrativa.");
  process.exitCode = 1;
});
