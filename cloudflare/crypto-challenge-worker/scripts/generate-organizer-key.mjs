#!/usr/bin/env node
import * as openpgp from "openpgp";
import { chmod, lstat, mkdir, open, realpath, stat, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stdin, stdout } from "node:process";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const repositoryRoot = resolve(workerDirectory, "../..");
const secretDirectory = resolve(workerDirectory, ".secrets");
const privateKeyPath = resolve(secretDirectory, "organizer-private.asc");
const publicKeyPath = resolve(repositoryRoot, "reto/challenge-public-key.asc");

async function ensurePrivateDirectory() {
  await mkdir(secretDirectory, { recursive: true, mode: 0o700 });
  const info = await lstat(secretDirectory);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error(".secrets debe ser un directorio real, no un enlace simbólico.");
  }
  await chmod(secretDirectory, 0o700);
  const real = await realpath(secretDirectory);
  if (real !== secretDirectory) {
    throw new Error(".secrets no resuelve a su ruta local esperada.");
  }
  const finalInfo = await stat(real);
  if ((finalInfo.mode & 0o077) !== 0) {
    throw new Error(".secrets debe tener permisos 700.");
  }
  return real;
}

async function assertDoesNotExist(path) {
  try {
    await lstat(path);
    throw new Error("Ya existe " + path + ". No se sobrescribirá ninguna clave.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function promptHidden(label) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("La contraseña debe introducirse en un terminal interactivo con entrada oculta.");
  }

  return new Promise((resolvePrompt, rejectPrompt) => {
    let value = "";
    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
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

async function writeExclusive(path, contents, mode) {
  const handle = await open(path, "wx", mode);
  try {
    await handle.writeFile(contents, "utf8");
  } finally {
    await handle.close();
  }
  await chmod(path, mode);
}

async function main() {
  await ensurePrivateDirectory();
  await assertDoesNotExist(privateKeyPath);
  await assertDoesNotExist(publicKeyPath);

  const first = (await promptHidden("Contraseña PGP oficial (mínimo 16 caracteres; entrada oculta): ")).normalize("NFC");
  const second = (await promptHidden("Repite la contraseña PGP oficial: ")).normalize("NFC");
  if (first.length < 16 || new TextEncoder().encode(first).length < 16) {
    throw new Error("La contraseña debe tener al menos 16 bytes UTF-8.");
  }
  if (first.trim() !== first) {
    throw new Error("No uses espacios al principio o al final de la contraseña.");
  }
  if (first !== second) {
    throw new Error("Las contraseñas no coinciden. No se ha generado ninguna clave.");
  }

  const generated = await openpgp.generateKey({
    type: "ecc",
    curve: "curve25519",
    userIDs: [{ name: "xLFr4n Crypto Challenge" }],
    passphrase: first,
    format: "armored"
  });

  if (!generated.privateKey?.includes("-----BEGIN PGP PRIVATE KEY BLOCK-----") ||
      !generated.publicKey?.includes("-----BEGIN PGP PUBLIC KEY BLOCK-----")) {
    throw new Error("OpenPGP.js no devolvió un par de claves en formato armado.");
  }

  const parsedPublic = await openpgp.readKey({ armoredKey: generated.publicKey });
  const parsedPrivate = await openpgp.readPrivateKey({ armoredKey: generated.privateKey });
  await openpgp.decryptKey({ privateKey: parsedPrivate, passphrase: first });
  const fingerprint = parsedPublic.getFingerprint().toUpperCase();

  let privateWritten = false;
  let publicWritten = false;
  try {
    await writeExclusive(privateKeyPath, generated.privateKey.trim() + "\n", 0o600);
    privateWritten = true;
    await writeExclusive(publicKeyPath, generated.publicKey.trim() + "\n", 0o644);
    publicWritten = true;
  } catch (error) {
    if (publicWritten) await unlink(publicKeyPath).catch(() => {});
    if (privateWritten) await unlink(privateKeyPath).catch(() => {});
    throw error;
  }

  stdout.write("Clave PGP oficial creada y verificada.\n");
  stdout.write("Clave privada cifrada (NO subir): " + privateKeyPath + "\n");
  stdout.write("Clave pública (se puede publicar): " + publicKeyPath + "\n");
  stdout.write("Huella pública: " + fingerprint + "\n");
  stdout.write("La contraseña no se ha guardado ni mostrado. Haz una copia segura de la clave privada cifrada y conserva la contraseña por separado.\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write((error.message || "No se pudo generar la clave oficial.") + "\n");
    process.exitCode = 1;
  });
}
