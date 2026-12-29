#!/usr/bin/env node
import { chmod, lstat, mkdir, open, realpath, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const secretDirectory = resolve(workerDirectory, ".secrets");
const messagePath = resolve(secretDirectory, "edition-v1-message.txt");

/**
 * Texto del primer sobre. No contiene la frase de apertura, el sello,
 * la matriz ni la ubicación. La frase la aporta el propietario al sellar.
 */
export const EDITION_V1_MESSAGE = [
  "Has abierto el primer sobre.",
  "",
  "La frase que acabas de usar sale de la estación. No la publiques. Tampoco publiques la matriz, fotografías que identifiquen el lugar ni el recorrido hasta llegar aquí.",
  "",
  "Registro.",
  "Cuando la organización abra el registro en la página oficial, elige un alias de 3 a 24 caracteres: letras, números, guion o guion bajo. No hace falta tu nombre ni tu correo. Crea un desafío, cópialo sin cambiar ni un salto de línea y fírmalo en PGPony como firma separada en ASCII. El bloque tiene que empezar por -----BEGIN PGP SIGNATURE-----. Una firma en claro no sirve. Pega solo tu clave pública y esa firma. La clave privada no se envía. Antes, revisa que el certificado no lleve tu nombre o tu correo reales. El desafío caduca a los diez minutos. Si pierdes la pestaña, repite el registro con el mismo alias y la misma clave: la credencial anterior deja de valer.",
  "",
  "Tarjeta.",
  "La organización entrega una tarjeta física con un código de un solo uso. No la fotografíes ni la compartas. En la misma página, y solo después de registrarte en esa pestaña, introduce el código. Un código malo y uno ya usado reciben la misma respuesta. Hay diez intentos por dirección cada quince minutos. Validar la tarjeta no termina el reto.",
  "",
  "Entrega.",
  "Redacta un texto UTF-8 con este formato, sin datos personales:",
  "",
  "xLFr4n CRYPTO CHALLENGE — FINAL SUBMISSION",
  "Protocol: 1",
  "Challenge-ID: XLFR4N-CRYPTO-001",
  "Alias: <tu alias>",
  "Fingerprint: <la huella de la clave con la que te registraste>",
  "Final-answer: <veinticuatro letras mayúsculas>",
  "Reasoning: <cómo llegaste hasta aquí, sin revelar el lugar>",
  "",
  "Fírmalo con esa misma clave privada y cífralo para la clave pública del organizador, publicada en la página del reto. El resultado es un bloque que empieza por -----BEGIN PGP MESSAGE-----. El canal de envío se anunciará al abrir el reto. Hasta entonces no envíes nada. No pongas el alias ni la respuesta en el asunto.",
  "",
  "Cierre.",
  "El organizador descifra y verifica la entrega en su equipo. Si la firma, la huella, la tarjeta y la respuesta encajan, marca el cierre a mano. El contador de completados no se mueve solo con la tarjeta.",
  "",
  "Sigue sin publicar la frase, la matriz ni el lugar."
].join("\n");

async function ensurePrivateRoot() {
  await mkdir(secretDirectory, { recursive: true, mode: 0o700 });
  const info = await lstat(secretDirectory);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error(".secrets debe ser un directorio real, no un enlace simbólico.");
  }
  await chmod(secretDirectory, 0o700);
  const root = await realpath(secretDirectory);
  if (root !== secretDirectory) {
    throw new Error(".secrets no puede resolver fuera de su ruta local.");
  }
  const finalInfo = await stat(root);
  if ((finalInfo.mode & 0o077) !== 0) {
    throw new Error(".secrets debe tener permisos 700.");
  }
  return root;
}

export async function writeEditionMessage() {
  await ensurePrivateRoot();
  const actualPath = await realpath(secretDirectory);
  const target = resolve(actualPath, "edition-v1-message.txt");
  if (target !== messagePath) {
    throw new Error("La ruta del mensaje no permanece dentro de .secrets/.");
  }
  try {
    const existing = await lstat(target);
    if (existing.isSymbolicLink() || !existing.isFile() || (existing.mode & 0o077) !== 0) {
      throw new Error("El mensaje privado existente no es un archivo seguro.");
    }
    const { readFile } = await import("node:fs/promises");
    const current = await readFile(target, "utf8");
    if (current !== EDITION_V1_MESSAGE) {
      throw new Error("Ya existe un mensaje distinto. No se ha sobrescrito.");
    }
    return target;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const handle = await open(target, "wx", 0o600);
  try {
    await handle.writeFile(EDITION_V1_MESSAGE, "utf8");
  } finally {
    await handle.close();
  }
  await chmod(target, 0o600);
  return target;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeEditionMessage()
    .then((path) => {
      process.stdout.write("Mensaje privado escrito. La frase de apertura no se ha leído ni guardado.\n");
      process.stdout.write(path + "\n");
    })
    .catch((error) => {
      process.stderr.write(error.message + "\n");
      process.exitCode = 1;
    });
}

