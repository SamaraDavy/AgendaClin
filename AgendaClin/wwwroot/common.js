"use strict";

const icons = {
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  'eye-off': '<path d="m3 3 18 18M10.5 10.5a2 2 0 0 0 3 3M6 6.5C3.5 8.3 2 12 2 12s3.5 6 10 6a11 11 0 0 0 4-1M10 6a12 12 0 0 1 12 6s-.8 1.4-2 2.7"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  'panel-left': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m5-11-3 3 3 3"/>',
  'panel-right': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m3-11 3 3-3 3"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  moon: '<path d="M20.9 13.4A9 9 0 0 1 10.6 3.1a9 9 0 1 0 10.3 10.3Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  users: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 4a4 4 0 0 1 0 7m2 3q4 1 4 7"/>',
  brand: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-8 2.7v5.6m-2.8-2.8h5.6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18m-13 5h2m4 0h2"/>',
  patients: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m4 9v-2a4 4 0 0 0-3-3.9"/>',
  stethoscope: '<path d="M5 3v1m6-1v1M3 4v5a5 5 0 0 0 10 0V4M8 14v2a5 5 0 0 0 10 0v-1"/><circle cx="18" cy="12" r="3"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6m-6 4h6"/>',
  shield: '<path d="M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Z"/><path d="m9 12 2 2 4-4"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m9-8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  'calendar-small': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'x-circle': '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 10v10m4-10v10"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  x: '<path d="m6 6 12 12m0-12L6 18"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>'
};
const $ = (id) => document.getElementById(id);
function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}
document.querySelectorAll("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon); });

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

async function api(path, method = "GET", body) {
  const options = { method, cache: "no-store" };
  if (method !== "GET") {
    options.headers = { "X-Agenda-Request": "1" };
    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
  }
  let response;
  try {
    response = await fetch("/api/" + path, options);
  } catch {
    throw new Error("Não foi possível conectar ao servidor. Tente novamente.");
  }
  if (response.status === 401 && $("app")) location.replace("/");
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (response.ok) return data;
  const error = new Error(data?.detail || Object.values(data?.errors ?? {}).flat()[0] ||
    ({ 401: "Sessão encerrada. Entre novamente.", 403: "Sua conta não tem acesso a esta ação.", 429: "Muitas tentativas. Aguarde um minuto." })[response.status] ||
    "Não foi possível concluir a operação.");
  error.status = response.status;
  throw error;
}

function showError(el, message) {
  el.textContent = message ?? "";
  el.hidden = !message;
}

async function perform(form, action) {
  const buttons = [...form.querySelectorAll("button:not([data-close])")];
  const submit = form.querySelector('button[type="submit"]');
  const previous = submit?.innerHTML;
  if (submit) { submit.innerHTML = '<span class="spinner" aria-hidden="true"></span> Aguarde…'; }
  form.setAttribute("aria-busy", "true");
  buttons.forEach((button) => { button.disabled = true; });
  showError(form.querySelector(".form-error"));
  try {
    await action();
  } catch (error) {
    showError(form.querySelector(".form-error"), error.message);
  } finally {
    if (submit) submit.innerHTML = previous;
    form.removeAttribute("aria-busy");
    buttons.forEach((button) => { button.disabled = false; });
  }
}
