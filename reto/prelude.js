(() => {
  "use strict";

  const prelude = document.querySelector("[data-challenge-prelude]");
  if (!prelude || prelude.dataset.enabled !== "true") return;
  if (window.location.protocol !== "https:" ||
      window.location.origin !== "https://xlfr4n.github.io") return;

  prelude.hidden = false;
})();
