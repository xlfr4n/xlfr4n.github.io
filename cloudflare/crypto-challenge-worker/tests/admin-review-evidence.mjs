import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hasVerifiedReview } from "../scripts/admin.mjs";

const privateRoot = await mkdtemp(join(tmpdir(), "xlfr4n-review-evidence-"));
const alias = "SOMBRA-027";
const fingerprint = "A".repeat(40);
const participant = { alias, fingerprint };
const report = [
  "xLFr4n CRYPTO CHALLENGE — FINAL SUBMISSION",
  "Protocol: 1",
  "Challenge-ID: XLFR4N-CRYPTO-001",
  "Alias: " + alias,
  "Fingerprint: " + fingerprint,
  "Final-answer: " + "A".repeat(24),
  "Reasoning: El procedimiento de lectura se ha seguido en las ocho filas."
].join("\n") + "\n";

try {
  await chmod(privateRoot, 0o700);
  assert.equal(await hasVerifiedReview(participant, privateRoot), false);

  const reviewDirectory = join(privateRoot, "review");
  await mkdir(reviewDirectory, { mode: 0o700 });
  await chmod(reviewDirectory, 0o700);

  const reportPath = join(reviewDirectory, alias + "-2026-12-10-verified.txt");
  await writeFile(reportPath, report, { mode: 0o600 });
  await chmod(reportPath, 0o600);
  assert.equal(await hasVerifiedReview(participant, privateRoot), true);

  assert.equal(await hasVerifiedReview({ alias, fingerprint: "B".repeat(40) }, privateRoot), false);
  assert.equal(await hasVerifiedReview({ alias: "OTRO-ALIAS", fingerprint }, privateRoot), false);

  await writeFile(reportPath, report.replace("A".repeat(24), "RESPUESTA-CORTA"), { mode: 0o600 });
  await chmod(reportPath, 0o600);
  assert.equal(await hasVerifiedReview(participant, privateRoot), false);

  const outsidePath = join(privateRoot, "outside.txt");
  await writeFile(outsidePath, report, { mode: 0o600 });
  await symlink(outsidePath, join(reviewDirectory, alias + "-linked-verified.txt"));
  assert.equal(await hasVerifiedReview(participant, privateRoot), false);

  console.log("Admin review evidence tests: PASS");
  console.log("Review evidence checks matching alias/fingerprint, exact 24-letter answer, reasoning and private non-symlink files.");
} finally {
  await rm(privateRoot, { recursive: true, force: true });
}
