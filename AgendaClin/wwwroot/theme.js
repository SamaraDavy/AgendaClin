"use strict";

(() => {
  const key = "agendaclin.theme";
  const root = document.documentElement;
  let theme = "light";
  try {
    if (localStorage.getItem(key) === "dark") theme = "dark";
  } catch {
    // O tema continua funcional quando o navegador bloqueia o armazenamento.
  }

  function apply(value, persist = false) {
    theme = value === "dark" ? "dark" : "light";
    root.dataset.theme = theme;
    if (persist) {
      try { localStorage.setItem(key, theme); } catch { /* Preferência válida nesta página. */ }
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#172c2b" : "#0e766e");
    const toggle = document.getElementById("theme-toggle");
    if (!toggle) return;
    const dark = theme === "dark";
    const label = dark ? "Modo claro" : "Modo escuro";
    toggle.querySelector(".theme-label").textContent = label;
    toggle.setAttribute("aria-label", "Ativar " + label.toLocaleLowerCase("pt-BR"));
    toggle.title = toggle.getAttribute("aria-label");
    if (typeof icon === "function") toggle.querySelector(".theme-icon").innerHTML = icon(dark ? "sun" : "moon");
  }

  // Aplica antes da folha de estilos para evitar uma tela clara ao recarregar.
  apply(theme);
  document.addEventListener("DOMContentLoaded", () => {
    apply(theme);
    document.getElementById("theme-toggle")?.addEventListener("click", () => {
      apply(theme === "dark" ? "light" : "dark", true);
    });
  });
  window.addEventListener("storage", (event) => {
    if (event.key === key) apply(event.newValue);
  });
})();
