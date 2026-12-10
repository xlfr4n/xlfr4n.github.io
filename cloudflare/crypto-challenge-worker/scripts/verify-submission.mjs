#!/usr/bin/env node
import { chmod, lstat, mkdir, open, readFile, realpath, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stdin, stdout } from "node:process";
import { DEFAULT_CHALLENGE_ID, verifyFinalSubmission } from "../src/submission-verifier.js";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const secretDirectory = resolve(workerDirectory, ".secrets");
const aliasPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;

function isWithin(parent, candidate) {
  const path = relative(parent, candidate);
  return path !== "" && path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path);
}

function usage() {
  process.stderr.write("Uso: node scripts/verify-submission.mjs ALIAS ALIAS-entrega.asc\n");
  process.stderr.write("El mensaje cifrado debe estar dentro de .secrets/incoming/.\n");
  process.exitCode = 2;
}

async function ensurePrivateDirectory(path, privateRoot) {
  await mkdir(path, { recursive: true, mode: 0o700 });
  const localInfo = await lstat(path);
  if (localInfo.isSymbolicLink() || !localInfo.isDirectory()) {
    throw new Error("Las carpetas privadas deben ser directorios reales, no enlaces simbólicos.");
  }
  await chmod(path, 0o700);
  const actualPath = await realpath(path);
  const info = await stat(actualPath);
  if (actualPath !== path || !isWithin(privateRoot, actualPath) ||
      !info.isDirectory() || (info.mode & 0o077) !== 0) {
    throw new Error("Las carpetas privadas deben permanecer dentro de .secrets/ y tener permisos 700.");
  }
  return actualPath;
}

async function readPrivateFile(path, privateRoot, maxBytes) {
  const localInfo = await lstat(path);
  if (localInfo.isSymbolicLink() || !localInfo.isFile()) {
    throw new Error("Los archivos privados no pueden ser enlaces simbólicos.");
  }
  const actualPath = await realpath(path);
  const info = await stat(actualPath);
  if (actualPath !== path || !isWithin(privateRoot, actualPath) ||
      !info.isFile() || (info.mode & 0o077) !== 0 || info.size > maxBytes) {
    throw new Error("El archivo debe estar en .secrets/, tener permisos 600 y respetar el tamaño máximo.");
  }
  return readFile(actualPath, "utf8");
}

async function writePrivateFile(path, content) {
  const handle = await open(path, "wx", 0o600);
  try {
    await handle.writeFile(content, "utf8");
  } finally {
    await handle.close();
  }
}

async function promptHidden(label) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("La contraseña se debe introducir en un terminal interactivo para ocultar su escritura.");
  }

  return new Promise((resolvePrompt, rejectPrompt) => {
    let value = "";
    const cleanup = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };
    const onData = (chunk) => {
      for (const character of String(chunk)) {
        if (character === "\u0003") {
          cleanup();
          rejectPrompt(new Error("Operación cancelada."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolvePrompt(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
        } else if (character >= " ") {
          value += character;
        }
      }
    };

    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function main() {
  const [alias, filename, ...extra] = process.argv.slice(2);
  if (!alias || !filename || extra.length > 0) return usage();
  if (!aliasPattern.test(alias)) throw new Error("Alias no válido.");
  if (basename(filename) !== filename || !filename.startsWith(alias + "-") ||
      !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}\.(?:asc|pgp)$/i.test(filename)) {
    throw new Error("El archivo debe ser un nombre simple ALIAS-... .asc o .pgp, sin rutas.");
  }

  await mkdir(secretDirectory, { recursive: true, mode: 0o700 });
  const localRootInfo = await lstat(secretDirectory);
  if (localRootInfo.isSymbolicLink() || !localRootInfo.isDirectory()) {
    throw new Error(".secrets debe ser un directorio real, no un enlace simbólico.");
  }
  await chmod(secretDirectory, 0o700);
  const privateRoot = await realpath(secretDirectory);
  const rootInfo = await stat(privateRoot);
  if (privateRoot !== secretDirectory || !rootInfo.isDirectory() || (rootInfo.mode & 0o077) !== 0) {
    throw new Error("La carpeta .secrets debe ser privada y no puede resolver fuera de su ruta local.");
  }

  const participants = await ensurePrivateDirectory(resolve(privateRoot, "participants"), privateRoot);
  const incoming = await ensurePrivateDirectory(resolve(privateRoot, "incoming"), privateRoot);
  const review = await ensurePrivateDirectory(resolve(privateRoot, "review"), privateRoot);

  const organizerKey = await readPrivateFile(resolve(privateRoot, "organizer-private.asc"), privateRoot, 65_536);
  const participantKey = await readPrivateFile(resolve(participants, alias + ".public.asc"), privateRoot, 32_768);
  const registeredFingerprint = (await readPrivateFile(
    resolve(participants, alias + ".fingerprint.txt"), privateRoot, 256
  )).trim().toUpperCase();
  const armoredMessage = await readPrivateFile(resolve(incoming, filename), privateRoot, 131_072);
  const organizerPassphrase = await promptHidden("Contraseña de la clave privada oficial (entrada oculta): ");

  const verified = await verifyFinalSubmission({
    armoredMessage,
    organizerPrivateKeyArmored: organizerKey,
    organizerPassphrase,
    participantPublicKeyArmored: participantKey,
    expectedAlias: alias,
    expectedFingerprint: registeredFingerprint,
    expectedChallengeId: DEFAULT_CHALLENGE_ID
  });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportName = alias + "-" + timestamp + "-verified.txt";
  await writePrivateFile(resolve(review, reportName), verified.plaintext + "\n");

  process.stdout.write("Firma OpenPGP válida y huella coincidente.\n");
  process.stdout.write("Alias y edición comprobados: " + verified.fields.alias + " / " + verified.fields.challengeId + "\n");
  process.stdout.write("Contenido descifrado guardado en .secrets/review/" + reportName + ".\n");
  process.stdout.write("La solución aún requiere revisión humana. No se ha completado la participación.\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write("No se pudo verificar la entrega: " + (error.message || "error interno") + "\n");
    process.exitCode = 1;
  });
}
