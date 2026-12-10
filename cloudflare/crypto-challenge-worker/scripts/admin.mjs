#!/usr/bin/env node
import { constants } from "node:fs";
import { chmod, lstat, mkdir, open, readFile, readdir, realpath, stat, unlink } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const secretDirectory = resolve(workerDirectory, ".secrets");
const tokenPath = resolve(secretDirectory, "completion-admin-token.txt");
const workerUrl = "https://xlfr4n-crypto-challenge.xlfr4n.workers.dev";
const allowedOrigin = "https://xlfr4n.github.io";
const aliasPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;
const cardCodePattern = /^v1\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/;

function isWithin(parent, candidate) {
  const path = relative(parent, candidate);
  return path !== "" && path !== ".." && !path.startsWith(".." + sep);
}

function printUsage() {
  console.error([
    "Uso:",
    "  node scripts/admin.mjs issue [CANTIDAD]",
    "  node scripts/admin.mjs roster",
    "  node scripts/admin.mjs lookup ALIAS",
    "  node scripts/admin.mjs complete ALIAS",
    "  node scripts/admin.mjs delete ALIAS",
    "",
    "issue emite de 1 a 50 tarjetas y las guarda en .secrets/cards/ con permisos 600.",
    "Requiere .secrets/completion-admin-token.txt y la administración habilitada en el Worker."
  ].join("\n"));
  process.exitCode = 2;
}

function validateAlias(value) {
  if (typeof value !== "string" || !aliasPattern.test(value)) {
    throw new Error("Alias no válido. Usa entre 3 y 24 letras, números, guion o guion bajo.");
  }
  return value;
}

async function ensurePrivateRoot() {
  await mkdir(secretDirectory, { recursive: true, mode: 0o700 });
  await chmod(secretDirectory, 0o700);
  const localInfo = await lstat(secretDirectory);
  if (localInfo.isSymbolicLink() || !localInfo.isDirectory()) {
    throw new Error(".secrets debe ser un directorio real, no un enlace simbólico.");
  }
  const root = await realpath(secretDirectory);
  if (root !== secretDirectory) {
    throw new Error(".secrets no puede resolver fuera de su ruta local.");
  }
  const info = await stat(root);
  if (!info.isDirectory() || (info.mode & 0o077) !== 0) {
    throw new Error("La carpeta .secrets debe ser un directorio privado con permisos 700.");
  }
  return root;
}

async function readAdminToken() {
  const root = await ensurePrivateRoot();
  let actualPath;
  try {
    actualPath = await realpath(tokenPath);
  } catch {
    throw new Error("Falta .secrets/completion-admin-token.txt. Se creará en la fase de preparación de producción.");
  }
  if (!isWithin(root, actualPath)) {
    throw new Error("El token administrativo debe permanecer dentro de .secrets/.");
  }
  const info = await stat(actualPath);
  if (!info.isFile() || (info.mode & 0o077) !== 0) {
    throw new Error("El archivo del token debe ser un archivo privado con permisos 600.");
  }

  const token = (await readFile(actualPath, "utf8")).trim();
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
    redirect: "error",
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

async function writeCardsPrivately(cards) {
  const root = await ensurePrivateRoot();
  const cardsDirectory = resolve(root, "cards");
  await mkdir(cardsDirectory, { recursive: true, mode: 0o700 });
  const cardsInfo = await lstat(cardsDirectory);
  if (cardsInfo.isSymbolicLink() || !cardsInfo.isDirectory()) {
    throw new Error("La carpeta de tarjetas debe ser un directorio real.");
  }
  await chmod(cardsDirectory, 0o700);
  const actualDirectory = await realpath(cardsDirectory);
  if (!isWithin(root, actualDirectory) || actualDirectory !== cardsDirectory) {
    throw new Error("La carpeta de tarjetas debe permanecer dentro de .secrets/ y no ser un enlace simbólico.");
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = "edition-v1-cards-" + timestamp + ".txt";
  const filePath = resolve(actualDirectory, filename);
  const contents = [
    "xLFr4n CRYPTO CHALLENGE — TARJETAS PRIVADAS",
    "Emitidas: " + new Date().toISOString(),
    "No subir a GitHub, no enviar por canales públicos y no incluir en capturas.",
    "",
    ...cards.map((card) => card.label + ": " + card.code),
    ""
  ].join("\n");

  const handle = await open(filePath, "wx", 0o600);
  try {
    await handle.writeFile(contents, "utf8");
  } finally {
    await handle.close();
  }
  await chmod(filePath, 0o600);
  return { filename, filePath };
}

async function issueCards(count, token) {
  const result = await requestJson("/api/admin/issue-cards", {
    method: "POST",
    token,
    body: { count }
  });
  if (!Array.isArray(result.cards) || result.cards.length !== count) {
    throw new Error("El Worker no devolvió la cantidad esperada de tarjetas. No se ha guardado ningún archivo.");
  }

  const labels = new Set();
  const codes = new Set();
  for (let index = 0; index < result.cards.length; index += 1) {
    const card = result.cards[index];
    const expectedLabel = "CARD-" + String(index + 1).padStart(3, "0");
    if (!card || card.label !== expectedLabel || typeof card.code !== "string" ||
        !cardCodePattern.test(card.code) || labels.has(card.label) || codes.has(card.code)) {
      throw new Error("El Worker devolvió una tarjeta con formato incorrecto. No se ha guardado ningún archivo.");
    }
    labels.add(card.label);
    codes.add(card.code);
  }

  const saved = await writeCardsPrivately(result.cards);
  console.log("Tarjetas emitidas y guardadas fuera del repositorio.");
  console.log("Cantidad: " + count);
  console.log("Archivo privado: " + saved.filePath);
  console.log("Permisos: 600. Conserva una única copia segura y entrega cada tarjeta una sola vez.");
}

async function writePrivateImmutableFile(path, contents) {
  const flags = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL |
    (constants.O_NOFOLLOW || 0);
  try {
    const handle = await open(path, flags, 0o600);
    try {
      await handle.writeFile(contents, "utf8");
    } finally {
      await handle.close();
    }
    await chmod(path, 0o600);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const info = await lstat(path);
    if (info.isSymbolicLink() || !info.isFile() || (info.mode & 0o077) !== 0) {
      throw new Error("El archivo privado existente no es seguro.");
    }
    const existing = await readFile(path, "utf8");
    if (existing !== contents) {
      throw new Error("Ya existe un archivo privado con contenido distinto. No se sobrescribió.");
    }
  }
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

  const root = await ensurePrivateRoot();
  const participantsDirectory = resolve(root, "participants");
  await mkdir(participantsDirectory, { recursive: true, mode: 0o700 });
  const participantsInfo = await lstat(participantsDirectory);
  if (participantsInfo.isSymbolicLink() || !participantsInfo.isDirectory()) {
    throw new Error("La carpeta de participantes debe ser un directorio real.");
  }
  await chmod(participantsDirectory, 0o700);
  const actualDirectory = await realpath(participantsDirectory);
  if (!isWithin(root, actualDirectory) || actualDirectory !== participantsDirectory) {
    throw new Error("La carpeta de participantes debe permanecer dentro de .secrets/ y no ser un enlace simbólico.");
  }

  const publicKeyPath = resolve(actualDirectory, alias + ".public.asc");
  const fingerprintPath = resolve(actualDirectory, alias + ".fingerprint.txt");
  await writePrivateImmutableFile(publicKeyPath, participant.publicKey + "\n");
  await writePrivateImmutableFile(fingerprintPath, participant.fingerprint + "\n");
  return { ...participant, publicKeyPath, fingerprintPath };
}

function printParticipant(participant) {
  console.log("Alias: " + participant.alias);
  console.log("Huella PGP: " + participant.fingerprint);
  console.log("Estado: " + participant.status);
  console.log("Tarjeta validada: " + (participant.cardValidated ? "sí" : "no"));
  console.log("Clave pública guardada en: " + participant.publicKeyPath);
}

export async function hasVerifiedReview(participant, privateRootOverride = null) {
  if (!participant || !aliasPattern.test(participant.alias || "") ||
      !/^[A-F0-9]{40,64}$/.test(participant.fingerprint || "")) return false;

  const root = privateRootOverride
    ? resolve(privateRootOverride)
    : await ensurePrivateRoot();
  const rootInfo = await lstat(root);
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory() || (rootInfo.mode & 0o077) !== 0) {
    throw new Error("La carpeta privada debe ser un directorio real con permisos 700.");
  }
  const actualRoot = await realpath(root);
  if (actualRoot !== root) {
    throw new Error("La carpeta privada no puede resolver fuera de su ruta.");
  }

  const reviewDirectory = resolve(root, "review");
  let directoryInfo;
  try {
    directoryInfo = await lstat(reviewDirectory);
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  if (directoryInfo.isSymbolicLink() || !directoryInfo.isDirectory()) {
    throw new Error("La carpeta de revisión debe ser un directorio privado real.");
  }
  const actualDirectory = await realpath(reviewDirectory);
  if (!isWithin(root, actualDirectory) || actualDirectory !== reviewDirectory) {
    throw new Error("La carpeta de revisión debe permanecer dentro de .secrets/.");
  }
  if ((directoryInfo.mode & 0o077) !== 0) {
    throw new Error("La carpeta de revisión debe tener permisos 700.");
  }

  const entries = await readdir(actualDirectory, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() ||
        !entry.name.startsWith(participant.alias + "-") ||
        !entry.name.endsWith("-verified.txt")) continue;
    const path = resolve(actualDirectory, entry.name);
    const info = await lstat(path);
    if (info.isSymbolicLink() || !info.isFile() || (info.mode & 0o077) !== 0) continue;
    const actualPath = await realpath(path);
    if (actualPath !== path || !isWithin(root, actualPath) || info.size > 32_768) continue;
    const contents = await readFile(actualPath, "utf8");
    const lines = contents.replace(/\r\n/g, "\n").split("\n");
    if (lines[0] !== "xLFr4n CRYPTO CHALLENGE — FINAL SUBMISSION") continue;
    if (!lines.includes("Challenge-ID: XLFR4N-CRYPTO-001")) continue;
    if (!lines.includes("Alias: " + participant.alias)) continue;
    if (!lines.includes("Fingerprint: " + participant.fingerprint)) continue;
    const answer = lines.find((line) => line.startsWith("Final-answer:"));
    const reasoning = lines.find((line) => line.startsWith("Reasoning:"));
    if (!answer || !/^Final-answer: [A-Z]{24}$/.test(answer) ||
        !reasoning || reasoning.slice("Reasoning:".length).trim().length < 8) continue;
    return true;
  }
  return false;
}

async function listParticipants(token) {
  const result = await requestJson("/api/admin/participants", { token });
  if (!Array.isArray(result.participants)) {
    throw new Error("El servicio no devolvió una lista privada válida.");
  }
  console.log("Participaciones registradas: " + result.participants.length);
  console.log("Alias | Estado | Tarjeta validada");
  for (const participant of result.participants) {
    if (!participant || !aliasPattern.test(participant.alias || "") ||
        !/^[A-F0-9]{40,64}$/.test(participant.fingerprint || "") ||
        !["in_progress", "completed"].includes(participant.status) ||
        typeof participant.cardValidated !== "boolean") {
      throw new Error("La lista privada contiene datos no válidos.");
    }
    console.log(
      participant.alias + " | " + participant.status + " | " +
      (participant.cardValidated ? "sí" : "no")
    );
  }
}

async function safeRemovePrivateFile(root, path) {
  let info;
  try {
    info = await lstat(path);
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  if (info.isSymbolicLink() || !info.isFile() || (info.mode & 0o077) !== 0) {
    throw new Error("Se encontró un archivo local no seguro; no se eliminó: " + path);
  }
  const actualPath = await realpath(path);
  if (actualPath !== path || !isWithin(root, actualPath)) {
    throw new Error("La ruta local no está dentro de .secrets/: " + path);
  }
  await unlink(actualPath);
  return true;
}

async function safePrivateDirectory(root, name) {
  const path = resolve(root, name);
  let info;
  try {
    info = await lstat(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  if (info.isSymbolicLink() || !info.isDirectory() || (info.mode & 0o077) !== 0) {
    throw new Error("La carpeta local no es segura: " + path);
  }
  const actualPath = await realpath(path);
  if (actualPath !== path || !isWithin(root, actualPath)) {
    throw new Error("La carpeta local no está dentro de .secrets/: " + path);
  }
  return actualPath;
}

async function removeLocalParticipantFiles(alias) {
  const root = await ensurePrivateRoot();
  const participants = await safePrivateDirectory(root, "participants");
  const review = await safePrivateDirectory(root, "review");
  const incoming = await safePrivateDirectory(root, "incoming");
  let removed = 0;

  if (participants) {
    for (const suffix of [".public.asc", ".fingerprint.txt"]) {
      if (await safeRemovePrivateFile(root, resolve(participants, alias + suffix))) removed += 1;
    }
  }

  for (const [directory, matches] of [
    [review, (name) => name.startsWith(alias + "-") && name.endsWith("-verified.txt")],
    [incoming, (name) => name.startsWith(alias + "-") && /\.(?:asc|pgp)$/i.test(name)]
  ]) {
    if (!directory) continue;
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !matches(entry.name)) continue;
      if (await safeRemovePrivateFile(root, resolve(directory, entry.name))) removed += 1;
    }
  }
  return removed;
}

async function deleteParticipant(participant, token) {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const confirmation = await rl.question(
      "\nPara borrar la participación " + participant.alias +
      " y sus ficheros locales conocidos, escribe exactamente BORRAR " + participant.alias + ": "
    );
    if (confirmation !== "BORRAR " + participant.alias) {
      console.log("Cancelado. No se ha eliminado ningún dato.");
      return;
    }
  } finally {
    rl.close();
  }

  await requestJson("/api/admin/delete-participant", {
    method: "POST",
    token,
    body: { alias: participant.alias, fingerprint: participant.fingerprint }
  });
  const removed = await removeLocalParticipantFiles(participant.alias);
  console.log("Registro eliminado del Worker y " + removed + " fichero(s) local(es) conocido(s) eliminado(s).");
  console.log("El identificador de una tarjeta ya consumida se conserva para impedir su reutilización.");
  console.log("Borra también el correo y sus adjuntos del buzón privado del organizador cuando proceda.");
}

async function completeParticipant(participant, token) {
  if (!await hasVerifiedReview(participant)) {
    throw new Error("No existe un informe local de entrega PGP verificada para este alias. Ejecuta primero npm run verify-submission -- ALIAS archivo.asc.");
  }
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
  const [action, argument, ...extra] = process.argv.slice(2);
  if (action === "roster" && !argument && extra.length === 0) {
    const token = await readAdminToken();
    await listParticipants(token);
    return;
  }
  if (action === "issue") {
    const count = argument === undefined ? 20 : Number(argument);
    if (extra.length > 0 || !Number.isInteger(count) || count < 1 || count > 50) {
      return printUsage();
    }
    const token = await readAdminToken();
    await issueCards(count, token);
    return;
  }

  if (!["lookup", "complete", "delete"].includes(action) || !argument || extra.length > 0) {
    return printUsage();
  }

  const alias = validateAlias(argument);
  const token = await readAdminToken();
  const participant = await lookupParticipant(alias, token);
  printParticipant(participant);

  if (action === "complete") {
    await completeParticipant(participant, token);
  } else if (action === "delete") {
    await deleteParticipant(participant, token);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message || "Error en la operación administrativa.");
    process.exitCode = 1;
  });
}
