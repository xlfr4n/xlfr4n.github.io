(() => {
  "use strict";

  const form = document.querySelector("[data-challenge-form]");
  if (!form) return;

  const input = form.querySelector('input[name="code"]');
  const submitButton = form.querySelector('button[type="submit"]');
  const feedback = document.getElementById("challenge-feedback");
  const expectedEndpoint = "https://xlfr4n-crypto-challenge.xlfr4n.workers.dev/api/verify";
  const allowedOrigin = "https://xlfr4n.github.io";

  if (!input || !submitButton || !feedback) return;

  const setClosed = (message) => {
    input.disabled = true;
    submitButton.disabled = true;
    feedback.textContent = message;
  };

  if (form.dataset.endpoint !== expectedEndpoint) {
    setClosed("La configuración del validador no coincide. La participación sigue cerrada.");
    return;
  }

  if (window.location.origin !== allowedOrigin) {
    setClosed("El validador solo está disponible desde la web oficial.");
    return;
  }

  // This gate stays false until the physical challenge is finalized.
  if (form.dataset.enabled !== "true") {
    setClosed("La participación se abrirá junto con el enunciado y las reglas oficiales.");
    return;
  }

  const validatorSection = form.closest(".challenge-validator");
  if (validatorSection) validatorSection.hidden = false;

  input.disabled = false;
  submitButton.disabled = false;
  submitButton.textContent = "Comprobar tarjeta";

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const code = input.value.trim();

    if (!code || code.length > 160) {
      feedback.textContent = "Introduce un código de tarjeta válido.";
      input.focus();
      return;
    }

    const participantToken = sessionStorage.getItem("xlfr4n.challenge.participant-token");
    if (!participantToken) {
      feedback.textContent = "Primero debes registrar tu participación en esta pestaña.";
      return;
    }

    input.disabled = true;
    submitButton.disabled = true;
    feedback.textContent = "Comprobando el código…";

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(expectedEndpoint, {
        method: "POST",
        mode: "cors",
        cache: "no-store",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, participantToken }),
        signal: controller.signal
      });
      const payload = await response.json().catch(() => null);

      if (response.status === 429) {
        feedback.textContent = "Has alcanzado el límite temporal de intentos. Espera antes de volver a probar.";
      } else if (response.status === 503) {
        feedback.textContent = "El servicio de validación no está disponible temporalmente.";
      } else if (response.ok && payload && payload.ok === true) {
        feedback.textContent = payload.message || "Tarjeta aceptada.";
        input.value = "";
      } else {
        feedback.textContent = (payload && payload.message) || "No se ha podido validar la tarjeta.";
      }
    } catch (error) {
      feedback.textContent = error && error.name === "AbortError"
        ? "La comprobación ha tardado demasiado. Inténtalo más tarde."
        : "No se pudo contactar con el servicio de validación.";
    } finally {
      window.clearTimeout(timeoutId);
      input.disabled = false;
      submitButton.disabled = false;
    }
  });
})();
