#!/usr/bin/env node
import { createHmac, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");

function readArguments(args) {
  const options = {
    count: 1,
    keyFile: resolve(workerDirectory, ".secrets/challenge-signing-key.txt")
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    if (argument === "--count") {
      options.count = Number(args[index + 1]);
      index += 1;
    } else if (argument === "--key-file") {
      options.keyFile = resolve(process.cwd(), args[index + 1] || "");
      index += 1;
    } else {
      throw new Error("Argumento desconocido: " + argument);
    }
  }

  if (!Number.isInteger(options.count) || options.count < 1 || options.count > 500) {
    throw new Error("--count debe ser un entero entre 1 y 500.");
  }

  return options;
}

async function main() {
  const options = readArguments(process.argv.slice(2));
  const signingKey = (await readFile(options.keyFile, "utf8")).trim();

  if (Buffer.byteLength(signingKey, "utf8") < 32) {
    throw new Error("La clave de firma debe tener al menos 32 bytes.");
  }

  const issuedIds = new Set();

  console.log("CÓDIGOS DE TARJETA — guárdalos fuera del repositorio y no los publiques.");
  for (let index = 1; index <= options.count; index += 1) {
    let id;
    do {
      id = randomBytes(16).toString("hex");
    } while (issuedIds.has(id));
    issuedIds.add(id);

    const nonce = randomBytes(32).toString("base64url");
    const payload = "v1." + id + "." + nonce;
    const signature = createHmac("sha256", signingKey).update(payload).digest("base64url");
    const code = payload + "." + signature;

    console.log("CARD-" + String(index).padStart(3, "0") + ": " + code);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
