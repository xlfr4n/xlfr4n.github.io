#!/usr/bin/env node
import { lstat, readFile, realpath } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const defaultSecretDirectory = resolve(workerDirectory, ".secrets");
const MESSAGE_NAME = "edition-v1-message.txt";
const MAX_MESSAGE_BYTES = 32_768;

function isWithin(parent, candidate) {
  const path = relative(parent, candidate);
  return path !== "" && path !== ".." && !path.startsWith(".." + sep);
}

/**
 * Lee el texto del sobre desde un archivo privado.
 * No contiene el texto, no lo escribe y no lo imprime.
 */
export async function readEditionMessage(options = {}) {
  const root = resolve(options.root || defaultSecretDirectory);
  const rootInfo = await lstat(root);
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory() || (rootInfo.mode & 0o077) !== 0) {
    throw new Error(".secrets debe ser un directorio real con permisos 700.");
  }
  const actualRoot = await realpath(root);
  if (actualRoot !== root) {
    throw new Error(".secrets no puede resolver fuera de su ruta.");
  }

  const requested = resolve(actualRoot, MESSAGE_NAME);
  let info;
  try {
    info = await lstat(requested);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("Falta .secrets/edition-v1-message.txt. El texto del sobre no está en el repositorio.");
    }
    throw error;
  }
  if (info.isSymbolicLink() || !info.isFile() || (info.mode & 0o077) !== 0) {
    throw new Error("El mensaje privado debe ser un archivo real con permisos 600.");
  }
  const actualFile = await realpath(requested);
  if (!isWithin(actualRoot, actualFile) || actualFile !== requested) {
    throw new Error("El mensaje privado debe permanecer dentro de .secrets/.");
  }
  if (info.size < 1 || info.size > MAX_MESSAGE_BYTES) {
    throw new Error("El mensaje privado no tiene un tamaño válido.");
  }

  const passphrasePath = resolve(actualRoot, "edition-v1-passphrase.txt");
  if (actualFile === passphrasePath) {
    throw new Error("El texto y la frase de apertura deben ser archivos separados.");
  }

  const message = await readFile(actualFile, "utf8");
  if (!message.trim()) {
    throw new Error("El mensaje privado está vacío.");
  }
  return { path: actualFile, message };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  readEditionMessage()
    .then((result) => {
      process.stdout.write("Mensaje privado aceptado. No se muestra el texto.\n");
      process.stdout.write(result.path + "\n");
    })
    .catch((error) => {
      process.stderr.write(error.message + "\n");
      process.exitCode = 1;
    });
}
