#!/usr/bin/env node
import { lstat, readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { sealChallengeEnvelope } from "../../../reto/crypto-envelope.js";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const defaultPrivateDirectory = resolve(workerDirectory, ".secrets");

function isWithin(parent, candidate) {
  const path = relative(parent, candidate);
  return path !== "" && path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path);
}

export async function resolvePrivateDirectory(directory = defaultPrivateDirectory) {
  const expected = resolve(directory);
  const info = await lstat(expected);
  if (info.isSymbolicLink() || !info.isDirectory() || (info.mode & 0o077) !== 0) {
    throw new Error(".secrets debe ser un directorio real con permisos 700.");
  }
  const actual = await realpath(expected);
  if (actual !== expected) {
    throw new Error(".secrets no puede resolver fuera de su ruta.");
  }
  return actual;
}

export async function readPrivateInput(filePath, privateRoot, label) {
  const candidate = resolve(filePath);
  if (!isWithin(privateRoot, candidate)) {
    throw new Error("El archivo de " + label + " debe estar dentro de .secrets/.");
  }
  const info = await lstat(candidate);
  if (info.isSymbolicLink() || !info.isFile() || (info.mode & 0o077) !== 0) {
    throw new Error("El archivo de " + label + " debe ser un archivo real con permisos 600.");
  }
  const actual = await realpath(candidate);
  if (actual !== candidate || !isWithin(privateRoot, actual)) {
    throw new Error("El archivo de " + label + " no puede usar enlaces ni salir de .secrets/.");
  }
  return readFile(actual, "utf8");
}

function parseArguments(args) {
  const options = { inputFile: null, passphraseFile: null };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    const value = args[index + 1];
    if (argument !== "--input-file" && argument !== "--passphrase-file") {
      throw new Error("Argumento desconocido: " + argument);
    }
    if (!value || value.startsWith("--")) {
      throw new Error("Falta la ruta después de " + argument + ".");
    }
    index += 1;
    const key = argument === "--input-file" ? "inputFile" : "passphraseFile";
    if (options[key]) throw new Error("Argumento repetido: " + argument + ".");
    options[key] = resolve(process.cwd(), value);
  }
  if (!options.inputFile || !options.passphraseFile) {
    throw new Error("Uso: --input-file .secrets/mensaje.txt --passphrase-file .secrets/frase.txt");
  }
  return options;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const privateRoot = await resolvePrivateDirectory();
  const [inputPath, passphrasePath] = await Promise.all([
    realpath(options.inputFile),
    realpath(options.passphraseFile)
  ]);

  if (!isWithin(privateRoot, inputPath) || !isWithin(privateRoot, passphrasePath)) {
    throw new Error("Los dos archivos de entrada deben estar dentro de cloudflare/crypto-challenge-worker/.secrets/.");
  }
  if (inputPath === passphrasePath) {
    throw new Error("El texto y la frase de apertura deben ser archivos separados.");
  }

  const [plaintext, passphrase] = await Promise.all([
    readPrivateInput(inputPath, privateRoot, "texto"),
    readPrivateInput(passphrasePath, privateRoot, "frase de apertura")
  ]);
  if (!plaintext.trim() || !passphrase.trim()) {
    throw new Error("El texto y la frase de apertura no pueden estar vacíos.");
  }

  const envelope = await sealChallengeEnvelope(plaintext, passphrase);
  process.stdout.write(JSON.stringify(envelope, null, 2) + "\\n");
}

main().catch((error) => {
  process.stderr.write("No se pudo generar el sobre criptográfico: " + error.message + "\\n");
  process.exitCode = 1;
});
