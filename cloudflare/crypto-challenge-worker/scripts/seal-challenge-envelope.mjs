#!/usr/bin/env node
import { readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { sealChallengeEnvelope } from "../../../reto/crypto-envelope.js";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const privateDirectory = resolve(workerDirectory, ".secrets");

function isWithin(parent, candidate) {
  const path = relative(parent, candidate);
  return path !== "" && path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path);
}

function parseArguments(args) {
  const options = { inputFile: null, passphraseFile: null };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--input-file") {
      options.inputFile = resolve(process.cwd(), args[++index] || "");
    } else if (argument === "--passphrase-file") {
      options.passphraseFile = resolve(process.cwd(), args[++index] || "");
    } else {
      throw new Error("Argumento desconocido: " + argument);
    }
  }
  if (!options.inputFile || !options.passphraseFile) {
    throw new Error("Uso: --input-file .secrets/mensaje.txt --passphrase-file .secrets/frase.txt");
  }
  return options;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const privateRoot = await realpath(privateDirectory);
  const inputPath = await realpath(options.inputFile);
  const passphrasePath = await realpath(options.passphraseFile);

  if (!isWithin(privateRoot, inputPath) || !isWithin(privateRoot, passphrasePath)) {
    throw new Error("Los dos archivos de entrada deben estar dentro de cloudflare/crypto-challenge-worker/.secrets/.");
  }
  if (inputPath === passphrasePath) {
    throw new Error("El texto y la frase de apertura deben ser archivos separados.");
  }

  const [plaintext, passphrase] = await Promise.all([
    readFile(inputPath, "utf8"),
    readFile(passphrasePath, "utf8")
  ]);
  if (!plaintext.trim() || !passphrase.trim()) {
    throw new Error("El texto y la frase de apertura no pueden estar vacíos.");
  }

  const envelope = await sealChallengeEnvelope(plaintext, passphrase);
  process.stdout.write(JSON.stringify(envelope, null, 2) + "\n");
}

main().catch((error) => {
  process.stderr.write("No se pudo generar el sobre criptográfico: " + error.message + "\n");
  process.exitCode = 1;
});
