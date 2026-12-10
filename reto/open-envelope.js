import { openChallengeEnvelope } from "./crypto-envelope.js";

(() => {
  "use strict";

  const panel = document.querySelector("[data-envelope-panel]");
  const form = panel?.querySelector("[data-envelope-form]");
  if (!panel || !form) return;

  const input = form.querySelector('input[name="passphrase"]');
  const submitButton = form.querySelector('button[type="submit"]');
  const status = panel.querySelector("[data-envelope-status]");
  const result = panel.querySelector("[data-envelope-result]");
  const output = panel.querySelector("[data-envelope-output]");

  if (!input || !submitButton || !status || !result || !output) return;

  const envelopePath = "./edition-v1.envelope.json";

  const setClosed = (message) => {
    input.disabled = true;
    submitButton.disabled = true;
    status.textContent = message;
  };

  if (form.dataset.enabled !== "true") {
    setClosed("La apertura del sobre permanece cerrada mientras se prepara el reto.");
    return;
  }

  if (form.dataset.envelopeFile !== envelopePath || window.location.protocol !== "https:") {
    setClosed("La configuración del sobre no es válida. La participación sigue cerrada.");
    return;
  }

  const envelopeUrl = new URL(envelopePath, window.location.href);
  if (envelopeUrl.origin !== window.location.origin ||
      !/\/reto\/edition-v1\.envelope\.json$/.test(envelopeUrl.pathname)) {
    setClosed("El sobre solo puede abrirse desde la página oficial.");
    return;
  }

  panel.hidden = false;
  input.disabled = false;
  submitButton.disabled = false;
  status.textContent = "La frase se procesa en este dispositivo y nunca se envía al servidor.";

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const passphrase = input.value;

    if (!passphrase || passphrase.length > 512) {
      status.textContent = "Introduce la frase de apertura completa.";
      input.focus();
      return;
    }

    input.disabled = true;
    submitButton.disabled = true;
    result.hidden = true;
    output.textContent = "";
    status.textContent = "Abriendo el sobre en este dispositivo…";

    try {
      const response = await fetch(envelopeUrl.href, {
        method: "GET",
        mode: "same-origin",
        cache: "no-store",
        credentials: "omit",
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error("No se pudo cargar el sobre criptográfico.");
      }

      const contentType = response.headers.get("Content-Type") || "";
      if (!contentType.toLowerCase().includes("application/json")) {
        throw new Error("El archivo del sobre no tiene el formato esperado.");
      }

      const envelope = await response.json();
      const plaintext = await openChallengeEnvelope(envelope, passphrase);

      output.textContent = plaintext;
      result.hidden = false;
      status.textContent = "Sobre abierto correctamente. La frase no se ha enviado ni guardado.";
    } catch (error) {
      result.hidden = true;
      output.textContent = "";
      status.textContent = error instanceof TypeError
        ? error.message
        : (error?.message || "No se pudo abrir el sobre criptográfico.");
    } finally {
      input.value = "";
      input.disabled = false;
      submitButton.disabled = false;
    }
  });
})();
