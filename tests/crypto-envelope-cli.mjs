import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, rmdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto } from "node:crypto";
import { openChallengeEnvelope } from "../reto/crypto-envelope.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const privateRoot = join(root, "cloudflare/crypto-challenge-worker/.secrets");
const script = join(root, "cloudflare/crypto-challenge-worker/scripts/seal-challenge-envelope.mjs");
const existedBefore = await realpath(privateRoot).then(() => true).catch(() => false);
await mkdir(privateRoot, { recursive: true, mode: 0o700 });
await chmod(privateRoot, 0o700);

const temporaryDirectory = await mkdtemp(join(privateRoot, "envelope-test-"));
const plaintext = "TEXTO FICTICIO DE PRUEBA — no contiene ninguna pista real.";
const passphrase = "cobalt lantern orbit velvet maple signal";

try {
  const inputFile = join(temporaryDirectory, "dummy-message.txt");
  const passphraseFile = join(temporaryDirectory, "dummy-passphrase.txt");
  await writeFile(inputFile, plaintext, { encoding: "utf8", mode: 0o600 });
  await writeFile(passphraseFile, passphrase + "\n", { encoding: "utf8", mode: 0o600 });

  const generated = spawnSync(
    process.execPath,
    [script, "--input-file", inputFile, "--passphrase-file", passphraseFile],
    { cwd: root, encoding: "utf8", timeout: 15_000, maxBuffer: 128 * 1024 }
  );
  assert.equal(generated.status, 0, generated.stderr || "local sealing utility failed");
  assert.ok(!generated.stdout.includes(plaintext), "plaintext must never be printed by the sealing utility");
  assert.ok(!generated.stdout.includes(passphrase), "passphrase must never be printed by the sealing utility");

  const envelope = JSON.parse(generated.stdout);
  assert.equal(await openChallengeEnvelope(envelope, passphrase, { cryptoProvider: webcrypto }), plaintext);

  const publicInput = join(root, "docs/CRYPTO-CHALLENGE-ENCRYPTION.md");
  const rejectedPublicInput = spawnSync(
    process.execPath,
    [script, "--input-file", publicInput, "--passphrase-file", passphraseFile],
    { cwd: root, encoding: "utf8", timeout: 5_000 }
  );
  assert.notEqual(rejectedPublicInput.status, 0, "the tool must refuse plaintext outside .secrets/");

  console.log("Challenge envelope CLI tests: PASS");
  console.log("Offline sealing, private input path restriction and no plaintext/passphrase output verified.");
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
  if (!existedBefore) {
    await rmdir(privateRoot).catch(() => {});
  }
}
