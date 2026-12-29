#!/usr/bin/env node
import { chmod, lstat, mkdir, open, readFile, readdir, realpath, stat } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workerDirectory = resolve(scriptDirectory, "..");
const secretDirectory = resolve(workerDirectory, ".secrets");
const cardCodePattern = /^v1\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/;
const labelPattern = /^CARD-\d{3}$/;

function isWithin(parent, candidate) {
  const path = relative(parent, candidate);
  return path !== "" && path !== ".." && !path.startsWith(".." + sep);
}

function escapeHtml(value) {
  return value.replace(/[&<>"]/g, (character) => ({
    "&": "&" + "amp;",
    "<": "&" + "lt;",
    ">": "&" + "gt;",
    "\"": "&" + "quot;"
  })[character]);
}

export function parseCardFile(contents) {
  if (typeof contents !== "string" || contents.length > 200_000) {
    throw new TypeError("El archivo de tarjetas no tiene un tamaño válido.");
  }
  const cards = [];
  for (const line of contents.split(/\r?\n/)) {
    if (!line.includes(": v1.")) continue;
    const separator = line.indexOf(": ");
    const label = line.slice(0, separator);
    const code = line.slice(separator + 2).trim();
    if (!labelPattern.test(label) || !cardCodePattern.test(code)) {
      throw new TypeError("Hay una línea de tarjeta que no tiene el formato privado esperado.");
    }
    cards.push({ label, code });
  }
  if (cards.length < 1 || cards.length > 50) {
    throw new RangeError("El archivo debe contener entre 1 y 50 tarjetas.");
  }
  return cards;
}

export function renderCardSheet(cards) {
  const parsed = cards.map((card) => {
    if (!card || !labelPattern.test(card.label) || !cardCodePattern.test(card.code)) {
      throw new TypeError("Tarjeta no válida.");
    }
    return card;
  });
  const articles = parsed.map((card) => [
    "<article class=\"card-sheet\">",
    "<p class=\"card-watermark\">xLFr4n · RETO · USO ÚNICO</p>",
    "<h2>Tarjeta de participante</h2>",
    "<p>Regístrate en la página oficial, en esa misma pestaña, antes de introducir el código. No lo fotografíes ni lo publiques.</p>",
    "<p class=\"card-label\">" + escapeHtml(card.label) + "</p>",
    "<p class=\"card-code\">" + escapeHtml(card.code) + "</p>",
    "</article>"
  ].join(""));
  return [
    "<!doctype html>",
    "<html lang=\"es\">",
    "<head><meta charset=\"utf-8\"><title>Tarjetas privadas</title></head>",
    "<body>",
    articles.join(""),
    "</body></html>"
  ].join("");
}

async function ensureCardsDirectory() {
  await mkdir(secretDirectory, { recursive: true, mode: 0o700 });
  const rootInfo = await lstat(secretDirectory);
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) {
    throw new Error(".secrets debe ser un directorio real.");
  }
  await chmod(secretDirectory, 0o700);
  const root = await realpath(secretDirectory);
  if (root !== secretDirectory) throw new Error(".secrets no puede resolver fuera de su ruta.");
  const cardsDirectory = resolve(root, "cards");
  await mkdir(cardsDirectory, { recursive: true, mode: 0o700 });
  const info = await lstat(cardsDirectory);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error("La carpeta de tarjetas debe ser un directorio real.");
  }
  await chmod(cardsDirectory, 0o700);
  const actual = await realpath(cardsDirectory);
  if (!isWithin(root, actual) || actual !== cardsDirectory) {
    throw new Error("La carpeta de tarjetas debe permanecer dentro de .secrets/.");
  }
  const mode = await stat(actual);
  if ((mode.mode & 0o077) !== 0) throw new Error("La carpeta de tarjetas debe tener permisos 700.");
  return actual;
}

async function latestCardFile(directory) {
  const names = (await readdir(directory)).filter((name) => /^edition-v1-cards-.*\.txt$/.test(name)).sort();
  if (!names.length) throw new Error("No hay un lote privado edition-v1-cards-*.txt.");
  return resolve(directory, names[names.length - 1]);
}

export async function renderLatestPrivateBatch() {
  const directory = await ensureCardsDirectory();
  const source = await latestCardFile(directory);
  const sourceInfo = await lstat(source);
  if (sourceInfo.isSymbolicLink() || !sourceInfo.isFile() || (sourceInfo.mode & 0o077) !== 0) {
    throw new Error("El lote privado tiene que ser un archivo con permisos 600.");
  }
  const cards = parseCardFile(await readFile(source, "utf8"));
  const html = renderCardSheet(cards);
  const target = source.replace(/\.txt$/, ".html");
  if (!target.startsWith(directory + sep) || !target.endsWith(".html")) {
    throw new Error("La hoja imprimible no puede salir de la carpeta privada.");
  }
  const handle = await open(target, "w", 0o600);
  try {
    await handle.writeFile(html, "utf8");
  } finally {
    await handle.close();
  }
  await chmod(target, 0o600);
  return { count: cards.length, target };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  renderLatestPrivateBatch()
    .then((result) => {
      process.stdout.write("Hoja privada escrita. Cantidad: " + result.count + "\n");
      process.stdout.write(result.target + "\n");
    })
    .catch((error) => {
      process.stderr.write(error.message + "\n");
      process.exitCode = 1;
    });
}
