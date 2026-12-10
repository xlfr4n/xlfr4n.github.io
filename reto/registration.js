(() => {
  "use strict";

  const form = document.querySelector("[data-registration-form]");
  const statsInProgress = document.querySelector("[data-stat-in-progress]");
  const statsCompleted = document.querySelector("[data-stat-completed]");
  const statsStatus = document.querySelector("[data-stats-status]");
  const endpoint = "https://xlfr4n-crypto-challenge.xlfr4n.workers.dev";
  const allowedOrigin = "https://xlfr4n.github.io";
  const tokenStorageKey = "xlfr4n.challenge.participant-token";

  async function loadStats() {
    if (!statsInProgress || !statsCompleted || !statsStatus) return;
    if (window.location.origin !== allowedOrigin) {
      statsStatus.textContent = "Estadísticas disponibles solo en la web oficial.";
      return;
    }
    try {
      const response = await fetch(endpoint + "/api/stats", {
        method: "GET",
        mode: "cors",
        cache: "no-store",
        credentials: "omit",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000)
      });
      const result = await response.json();
      if (!response.ok || !Number.isInteger(result.inProgress) || !Number.isInteger(result.completed)) {
        throw new Error("Stats unavailable");
      }
      statsInProgress.textContent = String(result.inProgress);
      statsCompleted.textContent = String(result.completed);
      statsStatus.textContent = "Contadores globales · sin alias ni identidades públicas";
    } catch {
      statsStatus.textContent = "Estadísticas temporalmente no disponibles.";
    }
  }

  if (form) {
    const controls = Array.from(form.querySelectorAll("input, textarea, button"));
    const aliasInput = form.querySelector('[name="alias"]');
    const challengeIdInput = form.querySelector('[name="challengeId"]');
    const challengeOutput = form.querySelector("[data-registration-challenge]");
    const publicKeyInput = form.querySelector('[name="publicKey"]');
    const signatureInput = form.querySelector('[name="signature"]');
    const challengeButton = form.querySelector('[data-create-challenge]');
    const completeButton = form.querySelector('[data-complete-registration]');
    const feedback = form.querySelector("[data-registration-feedback]");
    const challengeStep = form.querySelector("[data-registration-step-two]");
    const registrationSection = form.closest("section");
    const enabled = form.dataset.enabled === "true" && window.location.origin === allowedOrigin;

    const setFeedback = (message) => {
      if (feedback) feedback.textContent = message;
    };

    if (!enabled) {
      for (const control of controls) control.disabled = true;
      setFeedback("El registro todavía no está abierto. No introduzcas claves ni firmas.");
    } else {
      if (registrationSection) registrationSection.hidden = false;
      for (const control of controls) control.disabled = false;

      form.addEventListener("submit", (event) => event.preventDefault());

      challengeButton?.addEventListener("click", async () => {
        const alias = aliasInput?.value.trim() || "";
        if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(alias)) {
          setFeedback("El alias debe tener entre 3 y 24 caracteres: letras, números, guion o guion bajo.");
          return;
        }
        challengeButton.disabled = true;
        setFeedback("Generando desafío de registro…");
        try {
          const response = await fetch(endpoint + "/api/register/challenge", {
            method: "POST",
            mode: "cors",
            cache: "no-store",
            credentials: "omit",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ alias }),
            signal: AbortSignal.timeout(10000)
          });
          const result = await response.json();
          if (!response.ok || result.ok !== true) throw new Error(result.message || "No se pudo crear el desafío.");
          challengeIdInput.value = result.challengeId;
          challengeOutput.value = result.challenge;
          challengeStep.hidden = false;
          setFeedback("Desafío creado. Tienes 10 minutos para firmar exactamente el texto mostrado.");
        } catch (error) {
          setFeedback(error.message || "No se pudo contactar con el servicio de registro.");
        } finally {
          challengeButton.disabled = false;
        }
      });

      completeButton?.addEventListener("click", async () => {
        const alias = aliasInput?.value.trim() || "";
        const challengeId = challengeIdInput?.value || "";
        const publicKey = publicKeyInput?.value.trim() || "";
        const signature = signatureInput?.value.trim() || "";
        if (!challengeId || !publicKey || !signature) {
          setFeedback("Completa el desafío, la clave pública y la firma separada.");
          return;
        }
        completeButton.disabled = true;
        setFeedback("Verificando la firma OpenPGP en el servidor…");
        try {
          const response = await fetch(endpoint + "/api/register/complete", {
            method: "POST",
            mode: "cors",
            cache: "no-store",
            credentials: "omit",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ alias, challengeId, publicKey, signature }),
            signal: AbortSignal.timeout(15000)
          });
          const result = await response.json();
          if (!response.ok || result.ok !== true || typeof result.participantToken !== "string") {
            throw new Error(result.message || "No se pudo completar el registro.");
          }
          sessionStorage.setItem(tokenStorageKey, result.participantToken);
          challengeStep.hidden = true;
          challengeOutput.value = "";
          publicKeyInput.value = "";
          signatureInput.value = "";
          challengeIdInput.value = "";
          setFeedback("Registro verificado. Tu credencial temporal está guardada en esta pestaña. Si la pierdes, podrás volver a demostrar que controlas la misma clave y alias.");
          await loadStats();
        } catch (error) {
          setFeedback(error.message || "No se pudo verificar la firma.");
        } finally {
          completeButton.disabled = false;
        }
      });

      form.querySelector("[data-copy-registration-challenge]")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(challengeOutput.value);
          setFeedback("Desafío copiado.");
        } catch {
          setFeedback("No se pudo copiar automáticamente. Selecciona y copia el texto del desafío.");
        }
      });
    }
  }

  loadStats();
})();
