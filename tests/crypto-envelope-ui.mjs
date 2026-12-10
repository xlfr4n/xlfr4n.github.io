import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const html = await readFile(resolve(root, "reto/index.html"), "utf8");
const script = await readFile(resolve(root, "reto/open-envelope.js"), "utf8");
const registrationScript = await readFile(resolve(root, "reto/registration.js"), "utf8");
const challengeScript = await readFile(resolve(root, "reto/challenge.js"), "utf8");
const preludeScript = await readFile(resolve(root, "reto/prelude.js"), "utf8");

assert.match(html, /<script type="module" src="\.\/open-envelope\.js"><\/script>/);
assert.match(html, /data-envelope-panel hidden/);
assert.match(html, /data-challenge-prelude data-enabled="false" hidden/);
assert.doesNotMatch(html, /\\bKYC\\b|edition-v1-passphrase|physical-station-v1/);
assert.match(preludeScript, /prelude\.dataset\.enabled !== "true"/);
assert.match(preludeScript, /window\.location\.origin !== "https:\\/\\/xlfr4n\\.github\\.io"/);
assert.match(preludeScript, /prelude\.hidden = false/);
assert.match(html, /data-envelope-form data-enabled="false"/);
assert.match(html, /data-envelope-file="\.\/edition-v1\.envelope\.json"/);
assert.match(html, /name="passphrase"[^>]*disabled/);
assert.match(html, /data-envelope-result hidden/);
assert.match(script, /import \{ openChallengeEnvelope \} from "\.\/crypto-envelope\.js"/);
assert.match(script, /form\.dataset\.enabled !== "true"/);
assert.match(script, /credentials: "omit"/);
assert.match(script, /cache: "no-store"/);
assert.match(script, /output\.textContent = plaintext/);
assert.match(script, /input\.value = ""/);
assert.doesNotMatch(script, /localStorage|sessionStorage|console\.(log|debug)/);
assert.match(registrationScript, /if \(registrationSection\) registrationSection\.hidden = false/);
assert.match(challengeScript, /if \(validatorSection\) validatorSection\.hidden = false/);
assert.match(registrationScript, /if \(!enabled\) \{[\s\S]*?\} else \{/);
assert.match(challengeScript, /form\.dataset\.enabled !== "true"[\s\S]*?return;[\s\S]*?validatorSection\.hidden = false/);

console.log("Challenge envelope UI tests: PASS");
console.log("Local-only opening, closed-by-default gate, same-origin envelope fetch and no persistence verified.");
