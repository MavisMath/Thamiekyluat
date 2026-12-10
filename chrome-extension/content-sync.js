// Thamie Kỷ Luật — Zero-Config Auto-Sync Bridge (content-sync.js)
(function () {
  // Signal immediately to the web app that the Shield extension is installed
  try {
    window.document.documentElement.dataset.thamieShieldInstalled = "true";
    window.__THAMIE_SHIELD_ACTIVE__ = true;
  } catch {
    // ignore
  }

  function pushConfigToBackground(overrideEmail, forceEnforce) {
    try {
      const raw =
        typeof overrideEmail === "string"
          ? overrideEmail
          : window.localStorage.getItem("thamie_shield_email") || "";
      const email = raw.trim().toLowerCase();
      const apiBaseUrl = window.location.origin;

      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage(
          {
            type: "SYNC_CONFIG",
            email,
            apiBaseUrl,
            forceEnforce: Boolean(forceEnforce),
          },
          () => {
            void chrome.runtime.lastError;
          }
        );
      }
    } catch {
      // ignore
    }
  }

  // Answer real-time presence pings from the web app
  window.addEventListener("thamie-shield-ping", () => {
    window.document.documentElement.dataset.thamieShieldInstalled = "true";
    window.dispatchEvent(new CustomEvent("thamie-shield-pong"));
    pushConfigToBackground(undefined, false);
  });

  // Sync immediately when user signs in or signs out
  window.addEventListener("thamie-shield-sync", (evt) => {
    const detailEmail =
      evt && evt.detail && typeof evt.detail.email === "string"
        ? evt.detail.email
        : undefined;
    pushConfigToBackground(detailEmail, true);
  });

  // Sync & sweep open tabs immediately whenever lock state / targets / reward changes on the web app
  window.addEventListener("thamie-shield-state-changed", (evt) => {
    const detailEmail =
      evt && evt.detail && typeof evt.detail.email === "string"
        ? evt.detail.email
        : undefined;
    pushConfigToBackground(detailEmail, true);
  });

  // Sync across tabs if localStorage changes
  window.addEventListener("storage", (evt) => {
    if (evt.key === "thamie_shield_email") {
      pushConfigToBackground(evt.newValue || "", true);
    }
  });

  // Initial sync on page load
  pushConfigToBackground(undefined, true);
  window.dispatchEvent(new CustomEvent("thamie-shield-pong"));
})();
