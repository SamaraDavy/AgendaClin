"use strict";

const statusNames = { Agendado: "Agendado", Confirmado: "Confirmado", Realizado: "Realizado", Cancelado: "Cancelado", Faltou: "Faltou" };
const dirs = {
  usuarios: { title: "Usuários", description: "Gerencie as contas de acesso da recepção.", singular: "recepcionista", field: "login", label: "Login" },
  clientes: { title: "Pacientes", description: "Gerencie os contatos dos pacientes da clínica.", singular: "paciente", field: "telefone", label: "Telefone" },
  profissionais: { title: "Profissionais", description: "Gerencie a equipe e suas especialidades.", singular: "profissional", field: "especialidade", label: "Especialidade" },
  servicos: { title: "Serviços", description: "Gerencie os tipos de consulta e suas durações.", singular: "serviço", field: "duracaoMinutos", label: "Duração" },
  convenios: { title: "Convênios", description: "Gerencie os convênios aceitos pela clínica.", singular: "convênio" }
};
const dialog = $("dialog");
const state = { page: "agenda", view: "calendar", period: "week", catalog: {}, items: [], todayItems: [], summaryReady: false, request: 0 };
let toastTimer;

async function start(session) {
  const config = await api("configuracao");
  state.config = config;
  state.session = session;
  $("users-link").hidden = session.perfil !== "Administrador";
  state.focus = config.hoje;
  if (matchMedia("(max-width: 580px)").matches) state.period = "day";
  document.querySelectorAll("#main-nav a").forEach(a => { a.title = a.querySelector(".nav-text").textContent; a.setAttribute("aria-label", a.title); });
  updateSidebar();
  state.catalog = {};
  $("app").hidden = false;
  const account = accountIdentity(session);
  $("user-name").textContent = account.name;
  $("user-role").textContent = account.caption;
  $("avatar").textContent = account.initials;
  $("today-label").textContent = formatDate(config.hoje, { weekday: "long", day: "numeric", month: "long" });
  await route();
}

function accountIdentity(session) {
  const role = session.perfil === "Administrador" ? "Administração" : "Recepção";
  const raw = String(session.nome ?? "").trim();
  const demoAccount = /^(recep[cç][aã]o|administra[cç][aã]o|administrador|admin) demo$/iu.test(raw);
  const name = demoAccount || !raw ? role : raw;
  return { name, caption: name === role ? "Sessão ativa" : role,
    initials: name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() };
}

function notify(message) {
  clearTimeout(toastTimer);
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, 3300);
}

function date(dateString) { return new Date(dateString + "T12:00:00Z"); }
function dateKey(value) { return value.toISOString().slice(0, 10); }
function plusDays(value, days) {
  const next = date(value);
  next.setUTCDate(next.getUTCDate() + days);
  return dateKey(next);
}
function monday(value) { return plusDays(value, -((date(value).getUTCDay() + 6) % 7)); }
function formatDate(value, options) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...options }).format(date(value));
}
function dateTimeLabel(value) {
  return formatDate(value.slice(0, 10), { day: "2-digit", month: "2-digit", year: "numeric" }) + " às " + value.slice(11);
}
function clinicNow() {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: state.config.fusoHorario, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date());
  const fields = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return fields.year + "-" + fields.month + "-" + fields.day + "T" + fields.hour + ":" + fields.minute;
}
function two(value) { return String(value).padStart(2, "0"); }

function refreshClinicDay() {
  if (!state.session || !state.config) return;
  const today = clinicNow().slice(0, 10);
  const previous = state.config.hoje;
  if (today === previous) {
    if (state.page === "agenda" && state.summaryReady) renderSummary();
    return;
  }
  state.config.hoje = today;
  $("today-label").textContent = formatDate(today, { weekday: "long", day: "numeric", month: "long" });
  if (state.focus === previous) state.focus = today;
  if (state.page === "agenda") void loadPage();
}

setInterval(refreshClinicDay, 60000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshClinicDay();
});

async function route() {
  if (!state.session) return;
  const hash = location.hash.slice(1);
  state.page = Object.hasOwn(dirs, hash) && (hash !== "usuarios" || canEdit(hash)) ? hash : "agenda";
  const dir = dirs[state.page];
  $("agenda-view").hidden = !!dir;
  $("directory-view").hidden = !dir;
  $("crumb").textContent = dir?.title ?? "Agenda";
  $("page-title").textContent = dir?.title ?? "Agenda médica";
  $("page-description").textContent = dir?.description ?? "Organize e acompanhe as consultas da clínica.";
  $("action-label").textContent = dir ? "Adicionar " + dir.singular : "Novo agendamento";
  $("main-action").hidden = !!dir && !canEdit(state.page);
  $("directory-search").placeholder = state.page === "usuarios" ? "Pesquisar por nome ou login" : state.page === "clientes" ? "Pesquisar por nome ou telefone" : "Pesquisar por nome";
  $("directory-search").value = "";
  document.querySelectorAll("[data-page]").forEach((link) => {
    if (link.dataset.page === state.page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (dir) $("directory-table").innerHTML = '<p class="empty">Carregando cadastros…</p>';
  if (matchMedia("(max-width: 830px)").matches) { mobileOpen = false; updateSidebar(); }
  await loadPage();
}

async function loadPage() {
  const request = ++state.request;
  const current = () => request === state.request && state.session;
  const page = state.page;
  showError($("page-error"));
  try {
    if (page === "agenda") {
      state.summaryReady = false;
      renderSummary();
      const [first, last] = periodRange();
      const today = state.config.hoje;
      $("agenda-loading").hidden = false;
      $("calendar-scroll").hidden = $("month-view").hidden = $("list-view").hidden = true;
      $("calendar-legend").hidden = true;
      const periodRequest = api("agendamentos?de=" + first + "&ate=" + last);
      const [items, professionals, todayItems] = await Promise.all([
        periodRequest, api("profissionais"),
        today >= first && today <= last ? periodRequest.then(records => records.filter(item => item.inicio.startsWith(today))) :
          api("agendamentos?de=" + today + "&ate=" + today)
      ]);
      if (!current()) return;
      state.catalog.profissionais = professionals;
      state.items = items;
      state.todayItems = todayItems;
      state.summaryReady = true;
      $("agenda-loading").hidden = true;
      const select = $("professional-filter");
      const selected = select.value;
      select.innerHTML = '<option value="">Todos os profissionais</option>' + options(professionals);
      select.value = professionals.some((item) => String(item.id) === selected) ? selected : "";
      renderAgenda();
    } else {
      const records = await api(page);
      if (!current()) return;
      state.catalog[page] = records;
      renderDirectory();
    }
  } catch (error) {
    if (!current()) return;
    if (page === "agenda") {
      state.items = []; state.todayItems = []; state.summaryReady = false;
      $("agenda-loading").hidden = true;
      renderAgenda();
    } else {
      $("directory-table").replaceChildren();
    }
    showError($("page-error"), error.message);
  }
}

function options(records) {
  return records.map((item) => '<option value="' + item.id + '">' + escapeHtml(item.nome) + '</option>').join("");
}

function periodRange() {
  if (state.period === "day") return [state.focus, state.focus];
  if (state.period === "week") return [monday(state.focus), plusDays(monday(state.focus), 4)];
  const first = state.focus.slice(0, 7) + "-01";
  const next = date(first); next.setUTCMonth(next.getUTCMonth() + 1);
  return [first, plusDays(dateKey(next), -1)];
}
function availableAt(start, items, professionals, duration = 15, now = clinicNow()) {
  const startMinutes = Number(start.slice(11, 13)) * 60 + Number(start.slice(14, 16));
  const end = start.slice(0, 11) + two(Math.floor((startMinutes + duration) / 60)) + ":" + two((startMinutes + duration) % 60);
  if (start <= now || startMinutes + duration > state.config.fimExpediente * 60 || [0, 6].includes(date(start.slice(0, 10)).getUTCDay())) return false;
  return professionals.some(pro => !items.some(item => item.profissional.id === pro.id &&
    !["Cancelado"].includes(item.status) && item.inicio < end && item.fim > start));
}
function selectedProfessionals() {
  const chosen = $("professional-filter").value;
  return (state.catalog.profissionais ?? []).filter(pro => !chosen || String(pro.id) === chosen);
}
function freeSlotsToday(items, professionals, now = clinicNow()) {
  const slots = [];
  const day = state.config.hoje;
  for (const pro of professionals) {
    for (let min = state.config.inicioExpediente * 60; min < state.config.fimExpediente * 60; min += 15) {
      const start = day + "T" + two(Math.floor(min / 60)) + ":" + two(min % 60);
      if (availableAt(start, items, [pro], 15, now)) slots.push({ professional: pro, start });
    }
  }
  return slots;
}
function countFreeToday(items, professionals, now = clinicNow()) {
  return freeSlotsToday(items, professionals, now).length;
}
function metricSnapshot(now = clinicNow()) {
  const chosen = $("professional-filter").value;
  const todayItems = state.todayItems.filter(item => !chosen || String(item.profissional.id) === chosen)
    .sort((a,b) => a.inicio.localeCompare(b.inicio));
  const professionals = selectedProfessionals();
  return {
    total: todayItems.filter(item => item.status !== "Cancelado"),
    confirmed: todayItems.filter(item => item.status === "Confirmado"),
    absent: todayItems.filter(item => item.status === "Faltou"),
    free: freeSlotsToday(todayItems, professionals, now),
    professionals
  };
}
function renderSummary() {
  const buttons = document.querySelectorAll("[data-metric]");
  buttons.forEach(button => { button.disabled = !state.summaryReady; });
  if (!state.summaryReady) {
    ["total", "confirmed", "absent", "free"].forEach(key => { $("metric-" + key).textContent = "–"; });
    return null;
  }
  const snapshot = metricSnapshot();
  ["total", "confirmed", "absent", "free"].forEach(key => { $("metric-" + key).textContent = snapshot[key].length; });
  return snapshot;
}
function metricTitle(key) {
  return { total: "Consultas de hoje", confirmed: "Consultas confirmadas hoje", absent: "Faltas de hoje", free: "Horários livres hoje" }[key];
}
function appointmentDuration(item) {
  const minute = value => Number(value.slice(11,13)) * 60 + Number(value.slice(14,16));
  return minute(item.fim) - minute(item.inicio);
}
function metricDetails(key) {
  if (!state.summaryReady || !metricTitle(key)) return;
  const snap = renderSummary();
  const records = snap[key];
  const dateLabel = formatDate(state.config.hoje, { day: "numeric", month: "long", year: "numeric" });
  const filterLabel = $("professional-filter").value && snap.professionals[0] ? snap.professionals[0].nome : "Todos os profissionais";
  const subtitle = '<p class="summary-meta">' + escapeHtml(dateLabel + " · " + filterLabel) + '</p>';
  let body;
  if (key === "free") {
    const groups = snap.professionals.map(pro => ({ pro, slots: records.filter(slot => slot.professional.id === pro.id) })).filter(group => group.slots.length);
    body = subtitle + '<div class="summary-count"><strong>' + records.length + '</strong><span>' + (records.length === 1 ? "intervalo livre de 15 min" : "intervalos livres de 15 min") + '</span></div>' +
      '<p class="form-note">Escolha um horário para iniciar o agendamento. A duração depende do serviço e pode exigir vários intervalos consecutivos.</p>' +
      (groups.length ? groups.map(({pro, slots}) => '<section class="free-group"><h3>' + escapeHtml(pro.nome) + '<span>' + slots.length + (slots.length === 1 ? " intervalo" : " intervalos") + '</span></h3><div class="free-grid">' +
        slots.map(slot => '<button type="button" class="button outline free-time" data-summary-slot="' + slot.start + '" data-professional="' + pro.id + '" aria-label="Agendar com ' +
          escapeHtml(pro.nome) + ' às ' + slot.start.slice(11) + '">' + slot.start.slice(11) + '</button>').join("") + '</div></section>').join("") : '<p class="summary-empty">Nenhum intervalo livre para hoje.</p>');
  } else {
    body = subtitle + '<div class="summary-count"><strong>' + records.length + '</strong><span>' + (records.length === 1 ? "registro" : "registros") + '</span></div>' +
      (records.length ? '<div class="summary-list">' + records.map(item =>
        '<button type="button" class="summary-record" data-summary-event="' + item.id + '"><span class="summary-time"><strong>' + item.inicio.slice(11) + '</strong><small>até ' + item.fim.slice(11) + '</small></span>' +
        '<span class="summary-person"><strong>' + escapeHtml(item.cliente.nome) + '</strong><small>' + escapeHtml(item.profissional.nome) + ' · ' + escapeHtml(item.servico.nome) + ' · ' + appointmentDuration(item) + ' min</small>' + badge(item.status) + '</span>' +
        '<span class="summary-chevron">' + icon("right") + '</span></button>').join("") + '</div>' : '<p class="summary-empty">Nenhum registro para este indicador hoje.</p>');
  }
  dialogContent(metricTitle(key), body, cancelButton);
  dialog.querySelectorAll("[data-summary-event]").forEach(button => button.onclick = () => {
    const item = records.find(record => record.id === Number(button.dataset.summaryEvent));
    if (item) details(item, key);
  });
  dialog.querySelectorAll("[data-summary-slot]").forEach(button => button.onclick = () => {
    const slot = records.find(record => record.start === button.dataset.summarySlot && String(record.professional.id) === button.dataset.professional);
    if (slot) void perform(dialog.querySelector("form"), () => editEvent(null, slot.start, slot.professional.id));
  });
}
function renderAgenda() {
  const filtered = $("professional-filter").value;
  const items = state.items.filter(item => !filtered || String(item.profissional.id) === filtered);
  const professionals = selectedProfessionals();
  renderSummary();
  const [first, last] = periodRange();
  const days = state.period === "day" ? [first] : Array.from({ length: 5 }, (_, index) => plusDays(first, index));
  const month = input => formatDate(input, { month: "long" });
  const year = last.slice(0, 4);
  const firstLabel = first.slice(0, 7) === last.slice(0, 7) ? Number(first.slice(8)) : Number(first.slice(8)) + " de " + month(first);
  $("week-label").textContent = state.period === "day" ? formatDate(first, { weekday: "long", day: "numeric", month: "long" }) :
    state.period === "month" ? month(first) + " de " + year :
    firstLabel + " – " + Number(last.slice(8)) + " de " + month(last) + " de " + year;
  $("period-count").textContent = items.length + (items.length === 1 ? " consulta" : " consultas") + " no período";
  $("prev-week").setAttribute("aria-label", "Período anterior"); $("prev-week").title = "Período anterior";
  $("next-week").setAttribute("aria-label", "Próximo período"); $("next-week").title = "Próximo período";
  document.querySelectorAll("[data-period]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.period === state.period)));
  const isCalendar = state.view === "calendar";
  const isMonth = state.period === "month";
  $("calendar-scroll").hidden = !isCalendar || isMonth;
  $("month-view").hidden = !isCalendar || !isMonth;
  $("list-view").hidden = isCalendar;
  $("calendar-legend").hidden = !isCalendar;
  $("calendar-mode").setAttribute("aria-pressed", String(isCalendar));
  $("list-mode").setAttribute("aria-pressed", String(!isCalendar));
  if (!isCalendar) { renderList(items); return; }
  if (isMonth) { renderMonth(first, last, items); return; }
  $("calendar-scroll").classList.toggle("day-calendar", state.period === "day");
  const hours = Array.from({ length: state.config.fimExpediente - state.config.inicioExpediente },
    (_, index) => state.config.inicioExpediente + index);
  const today = state.config.hoje;
  $("calendar-head").innerHTML = '<div>Horário</div>' + days.map(day =>
    '<div' + (day === today ? ' class="active-date" aria-current="date"' : '') + '>' + formatDate(day, { weekday: "long" }) +
    '<strong>' + Number(day.slice(8)) + '</strong></div>').join("");
  let body = '<div class="calendar-column clock-column">' + hours.map(hour =>
    '<span class="hour-label">' + two(hour) + ':00</span>').join("") + '</div>';
  const now = clinicNow();
  for (const day of days) {
    body += '<div class="calendar-column' + (day === today ? ' active-date' : '') + '">';
    body += hours.flatMap(hour => [0, 15, 30, 45].map(min => {
      const start = day + "T" + two(hour) + ":" + two(min);
      return availableAt(start, items, professionals, 15, now)
        ? '<button type="button" class="slot available" data-slot="' + start + '" title="Agendar às ' + start.slice(11) + '" aria-label="Agendar em ' + dateTimeLabel(start) + '">' + icon("plus") + '</button>'
        : '<div class="slot unavailable" aria-hidden="true"></div>';
    })).join("");
    body += layoutEvents(items.filter(item => item.inicio.startsWith(day) && item.status !== "Cancelado").sort((a,b) => a.inicio.localeCompare(b.inicio)));
    body += '</div>';
  }
  $("calendar-body").innerHTML = body;
}
function renderMonth(first, last, items) {
  const labels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const offset = (date(first).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: offset }, () => '<div class="month-cell outside" aria-hidden="true"></div>');
  for (let day = first; day <= last; day = plusDays(day, 1)) {
    const records = items.filter(item => item.inicio.startsWith(day));
    const today = day === state.config.hoje;
    const weekday = date(day).getUTCDay();
    cells.push('<div class="month-cell' + (today ? ' is-today' : '') + ([0,6].includes(weekday) ? ' weekend' : '') + '">' +
      '<button class="month-day" data-day="' + day + '" aria-label="Ver agenda de ' + formatDate(day, { day: "numeric", month: "long" }) + '"' +
      (today ? ' aria-current="date"' : '') + '>' + Number(day.slice(8)) + '</button>' +
      records.slice(0, 3).map(item => '<button type="button" class="month-event ' + item.status.toLowerCase() + '" data-event="' + item.id +
      '" title="' + escapeHtml(item.cliente.nome + " · " + item.status) + '"><span>' + item.inicio.slice(11) + '</span> ' + escapeHtml(item.cliente.nome) + '</button>').join("") +
      (records.length > 3 ? '<button class="month-more" data-day="' + day + '">+' + (records.length - 3) + ' consultas</button>' : '') +
      '</div>');
  }
  while (cells.length % 7) cells.push('<div class="month-cell outside" aria-hidden="true"></div>');
  $("month-view").innerHTML = '<div class="month-grid">' + labels.map(label => '<div class="month-heading">' + label + '</div>').join("") + cells.join("") + '</div>';
}
function layoutEvents(items) {
  const minutes = (value) => Number(value.slice(11, 13)) * 60 + Number(value.slice(14, 16));
  const origin = state.config.inicioExpediente * 60;
  const total = (state.config.fimExpediente * 60) - origin;
  const groups = [];
  for (const item of items) {
    const start = Math.max(0, minutes(item.inicio) - origin);
    const end = Math.min(total, minutes(item.fim) - origin);
    if (end <= start) continue;
    const last = groups.at(-1);
    if (!last || last.end <= start) groups.push({ end, lanes: [], events: [] });
    const group = groups.at(-1);
    const available = group.lanes.findIndex((boundary) => boundary <= start);
    const lane = available < 0 ? group.lanes.length : available;
    group.lanes[lane] = end;
    group.events.push({ item, start, end, lane });
    group.end = Math.max(group.end, end);
  }
  return groups.map((group) => group.events.map(({ item, start, end, lane }) => {
    const width = 100 / group.lanes.length;
    const position = 'top:calc(' + (start / total * 100) + '% + 2px);height:calc(' +
      ((end - start) / total * 100) + '% - 3px);left:calc(' + (lane * width) +
      '% + 3px);width:calc(' + width + '% - 6px)';
    const title = item.cliente.nome + " · " + item.profissional.nome + " · " + item.status;
    return '<button class="event ' + item.status.toLowerCase() + (end - start < 45 ? ' compact' : '') + '" type="button" data-event="' + item.id +
      '" title="' + escapeHtml(title) + '" style="' + position + '"><span class="event-time">' +
      item.inicio.slice(11) + ' – ' + item.fim.slice(11) + '</span><strong>' +
      escapeHtml(item.cliente.nome) + '</strong><span class="event-professional">' + escapeHtml(item.profissional.nome) + '</span></button>';
  }).join("")).join("");
}

function badge(status) {
  return '<span class="status ' + status.toLowerCase() + '">' + statusNames[status] + '</span>';
}

function renderList(items) {
  $("list-view").innerHTML = items.length
    ? '<table><thead><tr><th scope="col">Data e horário</th><th scope="col">Paciente</th><th scope="col">Profissional</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>' +
      items.map((item) => '<tr><td>' + dateTimeLabel(item.inicio) + '</td><td>' + escapeHtml(item.cliente.nome) +
        '</td><td>' + escapeHtml(item.profissional.nome) + '</td><td>' + badge(item.status) +
        '</td><td><div class="row-actions">' + (item.status === "Agendado" ? '<button class="button small outline" data-quick-confirm="' + item.id + '">Confirmar</button>' : '') +
        (["Agendado","Confirmado"].includes(item.status) ? '<button class="button small outline" data-quick-edit="' + item.id + '">Reagendar</button><button class="button small danger-outline" data-quick-cancel="' + item.id + '">Cancelar</button>' : '') +
        '<button class="button small outline" data-event="' + item.id + '">Detalhes</button></div></td></tr>').join("") + '</tbody></table>'
    : '<p class="empty">Nenhuma consulta no período selecionado.</p>';
}

function canEdit(page) { return page === "clientes" || state.session?.perfil === "Administrador"; }

function renderDirectory() {
  const page = state.page;
  const dir = dirs[page];
  const term = $("directory-search").value.trim().toLocaleLowerCase("pt-BR");
  const phone = term.replace(/\D/g, "");
  const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const records = (state.catalog[page] ?? []).filter(item => normalize(item.nome).includes(normalize(term)) ||
    normalize(item.login).includes(normalize(term)) || (page === "clientes" && phone && String(item.telefone ?? "").replace(/\D/g, "").includes(phone)));
  $("directory-count").textContent = records.length === 1 ? "1 registro" : records.length + " registros";
  if (!records.length) {
    $("directory-table").innerHTML = '<p class="empty">Nenhum cadastro encontrado.</p>';
    return;
  }
  const edits = canEdit(page);
  const users = page === "usuarios";
  $("directory-table").innerHTML = '<table><thead><tr><th scope="col">Nome</th>' +
    (dir.field ? '<th scope="col">' + dir.label + '</th>' : '') + (users ? '<th scope="col">Status</th>' : '') +
    '<th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>' +
    records.map((item) => '<tr><td>' + escapeHtml(item.nome) + '</td>' +
      (dir.field ? '<td>' + escapeHtml(item[dir.field]) + (dir.field === "duracaoMinutos" ? " min" : "") + '</td>' : '') +
      (users ? '<td>' + userStatusBadge(item) + '</td>' : '') +
      '<td><div class="row-actions">' + (edits ? '<button type="button" class="button small outline" data-record="' + item.id + '">Editar</button>' : '') +
      (users && edits ? '<button type="button" class="button small ' + (item.ativo ? 'danger-outline' : 'outline') +
        '" data-user-status="' + item.id + '">' + (item.ativo ? 'Desativar' : 'Reativar') + '</button>' : '') +
      '</div></td></tr>').join("") + '</tbody></table>';
}

function userStatusBadge(item) {
  return '<span class="status ' + (item.ativo ? 'user-active' : 'user-inactive') + '">' +
    (item.ativo ? 'Ativo' : 'Inativo') + '</span>';
}

function promptUserStatus(item) {
  const ativo = !item.ativo;
  const action = ativo ? "Reativar" : "Desativar";
  dialogContent(action + " usuário?",
    '<p><strong>' + escapeHtml(item.nome) + '</strong> · ' + escapeHtml(item.login) + '</p><p>' +
    (ativo ? "A conta voltará a ter acesso ao sistema com a senha atual. Será necessário entrar novamente." :
      "A conta perderá o acesso ao sistema, inclusive às sessões abertas. Os agendamentos e o histórico serão preservados.") + '</p>',
    '<button type="button" class="button outline" data-close>Voltar</button><button type="submit" class="button ' +
    (ativo ? "primary" : "danger") + '">' + action + ' usuário</button>', async () => {
      await api("usuarios/" + item.id + "/status", "PATCH", { ativo });
      dialog.close();
      notify(ativo ? "Usuário reativado." : "Usuário desativado.");
      await loadPage();
    });
}

function dialogContent(title, body, footer, submit) {
  dialog.innerHTML = '<form><div class="dialog-head"><h2 id="dialog-title">' + title +
    '</h2><button type="button" class="icon-button" data-close aria-label="Fechar">' + icon("x") +
    '</button></div><div class="dialog-body">' + body + '<p class="form-error" role="alert" hidden></p></div>' +
    '<div class="dialog-foot">' + footer + '</div></form>';
  dialog.setAttribute("aria-labelledby", "dialog-title");
  dialog.querySelectorAll("[data-close]").forEach((el) => { el.onclick = () => dialog.close(); });
  const form = dialog.querySelector("form");
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!submit) return;
    await perform(form, () => submit(Object.fromEntries(new FormData(form))));
  };
  if (!dialog.open) dialog.showModal();
}

const cancelButton = '<button type="button" class="button outline" data-close>Fechar</button>';
const saveButton = '<button type="submit" class="button primary">Salvar</button>';

function editDirectory(item) {
  const page = state.page;
  const dir = dirs[page];
  const password = page === "usuarios" ? '<label>' + (item ? "Nova senha (opcional)" : "Senha") +
    '<input type="password" name="senha" autocomplete="new-password" minlength="12" maxlength="256"' +
    (item ? "" : " required") + '></label><p class="form-note">Use de 12 a 256 caracteres.' +
    (item ? " Deixe em branco para manter a senha atual. A troca encerra as sessões anteriores." : "") + '</p>' : "";
  const numeric = dir.field === "duracaoMinutos";
  const field = dir.field ? '<label>' + dir.label + '<input name="' + dir.field + '" required value="' +
    escapeHtml(item?.[dir.field] ?? (numeric ? 30 : "")) + '"' +
    (numeric ? ' type="number" min="15" max="480" step="15"' : dir.field === "telefone" ? ' type="tel" maxlength="32"' : dir.field === "login" ? ' maxlength="100" autocomplete="off"' : ' maxlength="120"') + '></label>' : "";
  dialogContent((item ? "Editar " : "Adicionar ") + dir.singular,
    '<label>Nome<input name="nome" required maxlength="120" value="' + escapeHtml(item?.nome) + '"></label>' + field + password,
    cancelButton + saveButton, async (data) => {
      if (numeric) data.duracaoMinutos = Number(data.duracaoMinutos);
      await api(page + (item ? "/" + item.id : ""), item ? "PUT" : "POST", data);
      dialog.close();
      notify("Cadastro salvo.");
      await loadPage();
    });
}

async function editEvent(item, slot, professionalId) {
  const directories = ["clientes", "profissionais", "servicos", "convenios"];
  const records = await Promise.all(directories.map((dir) => api(dir)));
  directories.forEach((dir, index) => { state.catalog[dir] = records[index]; });
  const dateTime = item?.inicio ?? slot ?? nextStart();
  const select = (label, name, entries, placeholder, required) => '<label>' + label +
    '<select name="' + name + '" aria-label="' + label + '"' + (required ? ' required' : '') + '><option value="">' +
    placeholder + '</option>' + (name === "clienteId"
      ? entries.map((patient) => '<option value="' + patient.id + '">' + escapeHtml(patient.nome + " · " + patient.telefone) + '</option>').join("")
      : name === "servicoId"
        ? entries.map(service => '<option value="' + service.id + '">' + escapeHtml(service.nome) + ' · ' + Number(service.duracaoMinutos) + ' min</option>').join("")
        : options(entries)) + '</select></label>';
  const patientSelect = '<label>Buscar paciente<input id="patient-search" type="search" placeholder="Nome ou telefone" autocomplete="off"></label>' +
    select("Paciente cadastrado", "clienteId", records[0], "Selecione o paciente", true);
  const patientFields = item ? patientSelect :
    '<label>Paciente<select name="tipoPaciente"><option value="novo">Novo paciente</option>' +
    '<option value="existente">Paciente já cadastrado</option></select></label>' +
    '<div id="new-patient-fields" class="patient-fields">' +
    '<label>Nome do paciente<input name="nomePaciente" required maxlength="120" autocomplete="off" placeholder="Nome completo"></label>' +
    '<label>Telefone<input name="telefonePaciente" type="tel" required maxlength="32" autocomplete="off" placeholder="(00) 00000-0000"></label>' +
    '<p class="form-note">O paciente será cadastrado automaticamente ao salvar a consulta.</p></div>' +
    '<div id="existing-patient-fields" hidden>' + patientSelect + '</div>';
  const incomplete = !records[1].length || !records[2].length;
  dialogContent(item ? "Editar agendamento" : "Novo agendamento",
    patientFields +
    select("Profissional", "profissionalId", records[1], "Selecione o profissional", true) +
    '<div class="fields">' + select("Serviço", "servicoId", records[2], "Selecione o serviço", true) +
    select("Convênio", "convenioId", records[3], "Particular", false) +
    '</div><div class="fields"><label>Data<input type="date" name="data" required value="' + dateTime.slice(0, 10) +
    '"></label><label>Horário<input type="time" name="hora" required step="900" value="' + dateTime.slice(11) +
    '"></label></div>' + (incomplete
      ? '<p class="form-note">É necessário ter ao menos um profissional e um serviço cadastrados.</p>'
      : ''),
    cancelButton + (incomplete ? "" : item ? saveButton : '<button type="submit" class="button primary">Agendar consulta</button>'), async (data) => {
      const novo = !item && data.tipoPaciente === "novo";
      const paciente = novo ? { novoPaciente: { nome: data.nomePaciente.trim(), telefone: data.telefonePaciente.trim() } }
        : { clienteId: Number(data.clienteId) };
      await api("agendamentos" + (item ? "/" + item.id : ""), item ? "PUT" : "POST", {
        ...paciente, profissionalId: Number(data.profissionalId),
        servicoId: Number(data.servicoId), convenioId: data.convenioId ? Number(data.convenioId) : null,
        inicio: data.data + "T" + data.hora
      });
      state.focus = data.data;
      dialog.close();
      notify(item ? "Agendamento atualizado." : "Consulta agendada.");
      await loadPage();
    });
  const { elements } = dialog.querySelector("form");
  elements.clienteId.value = item?.cliente.id ?? "";
  $("patient-search").oninput = event => {
    const term = event.target.value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    const digits = term.replace(/\D/g, "");
    const selected = elements.clienteId.value;
    const matches = records[0].filter(patient => patient.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").includes(term) ||
      (digits && patient.telefone.replace(/\D/g, "").includes(digits)));
    elements.clienteId.innerHTML = '<option value="">Selecione o paciente</option>' +
      matches.map(patient => '<option value="' + patient.id + '">' + escapeHtml(patient.nome + " · " + patient.telefone) + '</option>').join("");
    if (matches.some(patient => String(patient.id) === selected)) elements.clienteId.value = selected;
    else if (term && matches.length === 1) elements.clienteId.value = matches[0].id;
  };
  elements.profissionalId.value = item?.profissional.id ?? professionalId ?? $("professional-filter").value;
  elements.servicoId.value = item?.servico.id ?? "";
  elements.convenioId.value = item?.convenio?.id ?? "";
  if (!item) {
    const updatePatientMode = () => {
      const novo = elements.tipoPaciente.value === "novo";
      $("new-patient-fields").hidden = !novo;
      $("existing-patient-fields").hidden = novo;
      elements.clienteId.disabled = novo;
      elements.nomePaciente.disabled = !novo;
      elements.telefonePaciente.disabled = !novo;
      if (!novo && !elements.clienteId.value) {
        const normalizePhone = (phone) => phone.replace(/[^0-9]/g, "") || phone.trim();
        const name = elements.nomePaciente.value.trim().toLocaleLowerCase("pt-BR");
        const phone = normalizePhone(elements.telefonePaciente.value);
        const matches = records[0].filter((patient) => patient.nome.trim().toLocaleLowerCase("pt-BR") === name
          && normalizePhone(patient.telefone) === phone);
        if (matches.length === 1) elements.clienteId.value = matches[0].id;
      }
    };
    elements.tipoPaciente.addEventListener("change", updatePatientMode);
    updatePatientMode();
  }
}

function nextStart() {
  const now = clinicNow();
  const today = now.slice(0, 10);
  let day = state.focus > today ? state.focus : today;
  let minutes = state.config.inicioExpediente * 60;
  if (day === today) {
    minutes = Math.max(minutes, 15 * (Math.floor((Number(now.slice(11, 13)) * 60 + Number(now.slice(14))) / 15) + 1));
  }
  if (minutes >= state.config.fimExpediente * 60) {
    day = plusDays(day, 1);
    minutes = state.config.inicioExpediente * 60;
  }
  if (date(day).getUTCDay() === 6) {
    day = plusDays(day, 2);
    minutes = state.config.inicioExpediente * 60;
  } else if (date(day).getUTCDay() === 0) {
    day = plusDays(day, 1);
    minutes = state.config.inicioExpediente * 60;
  }
  return day + "T" + two(Math.floor(minutes / 60)) + ":" + two(minutes % 60);
}

function changeStatus(item, status) {
  const messages = { Confirmado: "Consulta confirmada.", Cancelado: "Consulta cancelada.", Realizado: "Atendimento registrado.", Faltou: "Falta registrada." };
  return api("agendamentos/" + item.id + "/status", "PATCH", { status }).then(async () => {
    dialog.close(); notify(messages[status]); await loadPage();
  });
}
function statusPrompt(item, status) {
  const cancel = status === "Cancelado";
  dialogContent(cancel ? "Cancelar consulta?" : "Confirmar consulta?",
    '<p>' + (cancel ? "A consulta permanecerá no histórico, mas o horário será liberado." : "Marcar esta consulta como confirmada?") + '</p><p class="form-note">' + escapeHtml(item.cliente.nome) + " · " + dateTimeLabel(item.inicio) + '</p>',
    '<button type="button" class="button outline" id="back-details">Voltar</button><button type="submit" class="button ' + (cancel ? "danger" : "primary") + '">' + (cancel ? "Cancelar consulta" : "Confirmar consulta") + '</button>',
    () => changeStatus(item, status));
  $("back-details").onclick = () => details(item);
}
function details(item, summaryKey) {
  const open = item.status === "Agendado" || item.status === "Confirmado";
  const started = item.inicio <= clinicNow();
  const values = [
    ["Paciente", escapeHtml(item.cliente.nome)], ["Telefone", escapeHtml(item.cliente.telefone)], ["Profissional", escapeHtml(item.profissional.nome)],
    ["Serviço", escapeHtml(item.servico.nome)], ["Convênio", escapeHtml(item.convenio?.nome ?? "Particular")],
    ["Horário", dateTimeLabel(item.inicio) + " – " + item.fim.slice(11)], ["Status", badge(item.status)]
  ];
  const body = '<dl class="details">' + values.map(([label, value]) => '<dt>' + label + '</dt><dd>' + value + '</dd>').join("") + '</dl>' +
    (open ? '<div class="quick-actions"><p>Ações da consulta</p>' +
      (item.status === "Agendado" ? '<button type="button" class="button primary" data-status="Confirmado">' + icon("check") + 'Confirmar</button>' : '') +
      '<button type="button" class="button outline" id="edit-event">Reagendar</button><button type="button" class="button danger-outline" data-status="Cancelado">Cancelar</button>' +
      (started ? '<button type="button" class="button outline" data-status="Realizado">Registrar atendimento</button><button type="button" class="button outline" data-status="Faltou">Registrar falta</button>' : '') + '</div>' : '');
  dialogContent("Detalhes da consulta", body, summaryKey
    ? '<button type="button" class="button outline" id="back-summary">Voltar ao resumo</button>' + cancelButton : cancelButton);
  const back = $("back-summary");
  if (back) back.onclick = () => metricDetails(summaryKey);
  const edit = $("edit-event");
  if (edit) edit.onclick = () => perform(dialog.querySelector("form"), () => editEvent(item));
  dialog.querySelectorAll("[data-status]").forEach(button => button.onclick = () => {
    const status = button.dataset.status;
    if (["Confirmado","Cancelado"].includes(status)) statusPrompt(item,status);
    else void perform(dialog.querySelector("form"), () => changeStatus(item, status));
  });
}

let desktopCollapsed = false;
try { desktopCollapsed = localStorage.getItem("agendaclin.sidebar") === "collapsed"; } catch {}
let mobileOpen = false;
const mobileLayout = matchMedia("(max-width: 830px)");
function updateSidebar() {
  const mobile = mobileLayout.matches;
  $("app").classList.toggle("sidebar-collapsed", !mobile && desktopCollapsed);
  $("app").classList.toggle("mobile-menu-open", mobile && mobileOpen);
  const expanded = mobile ? mobileOpen : !desktopCollapsed;
  const toggle = $("sidebar-toggle");
  toggle.setAttribute("aria-expanded", String(expanded));
  toggle.setAttribute("aria-label", expanded ? "Recolher menu" : "Expandir menu");
  toggle.title = toggle.getAttribute("aria-label");
  toggle.innerHTML = icon(mobile ? "menu" : expanded ? "panel-left" : "panel-right");
}
$("sidebar-toggle").onclick = () => {
  if (mobileLayout.matches) mobileOpen = !mobileOpen;
  else { desktopCollapsed = !desktopCollapsed; try { localStorage.setItem("agendaclin.sidebar", desktopCollapsed ? "collapsed" : "expanded"); } catch {} }
  updateSidebar();
};
mobileLayout.addEventListener("change", updateSidebar);
$("logout").onclick = async () => {
  try {
    await api("sessao/sair", "POST");
    location.replace("/");
  } catch (error) {
    showError($("page-error"), error.message);
  }
};
$("main-action").onclick = async () => {
  try {
    if (state.page === "agenda") await editEvent();
    else editDirectory();
  } catch (error) {
    showError($("page-error"), error.message);
  }
};
function movePeriod(direction) {
  if (state.period === "month") { const next = date(state.focus.slice(0,7) + "-01"); next.setUTCMonth(next.getUTCMonth() + direction); state.focus = dateKey(next); }
  else state.focus = plusDays(state.focus, direction * (state.period === "week" ? 7 : 1));
  void loadPage();
}
$("prev-week").onclick = () => movePeriod(-1);
$("next-week").onclick = () => movePeriod(1);
$("current-week").onclick = () => { state.focus = clinicNow().slice(0, 10); void loadPage(); };
document.querySelectorAll("[data-period]").forEach(button => button.onclick = () => {
  state.period = button.dataset.period;
  void loadPage();
});
$("professional-filter").onchange = renderAgenda;
$("calendar-mode").onclick = () => { state.view = "calendar"; renderAgenda(); };
$("list-mode").onclick = () => { state.view = "list"; renderAgenda(); };
$("directory-search").oninput = renderDirectory;
$("directory-table").onclick = (event) => {
  const statusButton = event.target.closest("[data-user-status]");
  if (statusButton && state.page === "usuarios" && canEdit("usuarios")) {
    const item = (state.catalog.usuarios ?? []).find(record => record.id === Number(statusButton.dataset.userStatus));
    if (item) promptUserStatus(item);
    return;
  }
  const button = event.target.closest("[data-record]");
  if (button) {
    const item = state.catalog[state.page].find((record) => record.id === Number(button.dataset.record));
    if (item) editDirectory(item);
  }
};
$("agenda-view").onclick = async (event) => {
  const metric = event.target.closest("[data-metric]");
  if (metric) { metricDetails(metric.dataset.metric); return; }
  const slot = event.target.closest("[data-slot]");
  const button = event.target.closest("[data-event]");
  const day = event.target.closest("[data-day]");
  const confirm = event.target.closest("[data-quick-confirm]");
  const edit = event.target.closest("[data-quick-edit]");
  const cancel = event.target.closest("[data-quick-cancel]");
  try {
    if (day) { state.focus = day.dataset.day; state.period = "day"; state.view = "calendar"; await loadPage(); return; }
    if (confirm || edit || cancel) {
      const item = state.items.find(record => record.id === Number(confirm?.dataset.quickConfirm ?? edit?.dataset.quickEdit ?? cancel?.dataset.quickCancel));
      if (item) { if (confirm || cancel) statusPrompt(item, confirm ? "Confirmado" : "Cancelado"); else await editEvent(item); }
      return;
    }
    if (slot) await editEvent(null, slot.dataset.slot);
    if (button) {
      const item = state.items.find((record) => record.id === Number(button.dataset.event));
      if (item) details(item);
    }
  } catch (error) {
    showError($("page-error"), error.message);
  }
};
window.addEventListener("hashchange", route);
window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});
api("sessao").then(start).catch((error) => {
  if (error.status !== 401) {
    $("startup-error").hidden = false;
    $("startup-error").textContent = error.message;
  }
});
