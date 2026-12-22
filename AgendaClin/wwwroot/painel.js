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
const state = { page: "agenda", view: "calendar", catalog: {}, items: [], request: 0 };
let toastTimer;

async function start(session) {
  const config = await api("configuracao");
  state.config = config;
  state.session = session;
  $("users-link").hidden = session.perfil !== "Administrador";
  state.week = monday(config.hoje);
  state.catalog = {};
  $("app").hidden = false;
  $("user-name").textContent = session.nome;
  $("user-role").textContent = session.perfil === "Administrador" ? "Administração" : "Recepção";
  $("avatar").textContent = session.nome.split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
  $("today-label").textContent = formatDate(config.hoje, { weekday: "long", day: "numeric", month: "long" });
  await route();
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
  if (today === previous) return;
  state.config.hoje = today;
  $("today-label").textContent = formatDate(today, { weekday: "long", day: "numeric", month: "long" });
  if (state.week === monday(previous)) state.week = monday(today);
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
  $("directory-search").placeholder = state.page === "usuarios" ? "Pesquisar por nome ou login" : "Pesquisar por nome";
  $("directory-search").value = "";
  document.querySelectorAll("[data-page]").forEach((link) => {
    if (link.dataset.page === state.page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (dir) $("directory-table").innerHTML = '<p class="empty">Carregando cadastros…</p>';
  await loadPage();
}

async function loadPage() {
  const request = ++state.request;
  const current = () => request === state.request && state.session;
  const page = state.page;
  showError($("page-error"));
  try {
    if (page === "agenda") {
      const week = state.week;
      const [items, professionals] = await Promise.all([
        api("agendamentos?de=" + week + "&ate=" + plusDays(week, 4)),
        api("profissionais")
      ]);
      if (!current()) return;
      state.catalog.profissionais = professionals;
      state.items = items;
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
      state.items = [];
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

function renderAgenda() {
  const filtered = $("professional-filter").value;
  const items = state.items.filter((item) => !filtered || String(item.profissional.id) === filtered);
  $("metric-total").textContent = items.length;
  $("metric-confirmed").textContent = items.filter((item) => item.status === "Confirmado").length;
  $("metric-pending").textContent = items.filter((item) => item.status === "Agendado").length;
  $("metric-cancelled").textContent = items.filter((item) => item.status === "Cancelado").length;

  const days = Array.from({ length: 5 }, (_, index) => plusDays(state.week, index));
  const first = days[0];
  const last = days[4];
  const month = (input) => formatDate(input, { month: "long" });
  const firstYear = first.slice(0, 4) === last.slice(0, 4) ? "" : " de " + first.slice(0, 4);
  const firstLabel = first.slice(5, 7) === last.slice(5, 7) ? Number(first.slice(8)) : Number(first.slice(8)) + " de " + month(first) + firstYear;
  $("week-label").textContent = firstLabel + " – " + Number(last.slice(8)) + " de " + month(last) + " de " + last.slice(0, 4);
  const isCalendar = state.view === "calendar";
  $("calendar-scroll").hidden = !isCalendar;
  $("list-view").hidden = isCalendar;
  $("calendar-mode").setAttribute("aria-pressed", isCalendar);
  $("list-mode").setAttribute("aria-pressed", !isCalendar);
  if (!isCalendar) {
    renderList(items);
    return;
  }

  const hours = Array.from({ length: state.config.fimExpediente - state.config.inicioExpediente },
    (_, index) => state.config.inicioExpediente + index);
  const weekdays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"];
  const today = state.config.hoje;
  $("calendar-head").innerHTML = '<div>Horário</div>' + days.map((day, index) =>
    '<div' + (day === today ? ' class="active-date" aria-current="date"' : '') + '>' + weekdays[index] +
    '<strong>' + Number(day.slice(8)) + '</strong></div>').join("");
  let body = '<div class="calendar-column clock-column">' + hours.map((hour) =>
    '<span class="hour-label">' + two(hour) + ':00</span>').join("") + '</div>';
  const now = clinicNow();
  for (const day of days) {
    body += '<div class="calendar-column' + (day === today ? ' active-date' : '') + '">';
    body += hours.map((hour) => {
      const start = day + "T" + two(hour) + ":00";
      return start > now
        ? '<button class="slot" data-slot="' + start + '" aria-label="Agendar em ' + dateTimeLabel(start) + '">' + icon("plus") + '</button>'
        : '<div class="slot" aria-hidden="true"></div>';
    }).join("");
    body += layoutEvents(items.filter((item) => item.inicio.startsWith(day)));
    body += '</div>';
  }
  $("calendar-body").innerHTML = body;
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
        '</td><td><button class="button small outline" data-event="' + item.id + '">Detalhes</button></td></tr>').join("") + '</tbody></table>'
    : '<p class="empty">Nenhuma consulta nesta semana.</p>';
}

function canEdit(page) { return page === "clientes" || state.session?.perfil === "Administrador"; }

function renderDirectory() {
  const page = state.page;
  const dir = dirs[page];
  const term = $("directory-search").value.trim().toLocaleLowerCase("pt-BR");
  const records = (state.catalog[page] ?? []).filter((item) => item.nome.toLocaleLowerCase("pt-BR").includes(term) || item.login?.includes(term));
  $("directory-count").textContent = records.length === 1 ? "1 registro" : records.length + " registros";
  if (!records.length) {
    $("directory-table").innerHTML = '<p class="empty">Nenhum cadastro encontrado.</p>';
    return;
  }
  const edits = canEdit(page);
  $("directory-table").innerHTML = '<table><thead><tr><th scope="col">Nome</th>' +
    (dir.field ? '<th scope="col">' + dir.label + '</th>' : '') + '<th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>' +
    records.map((item) => '<tr><td>' + escapeHtml(item.nome) + '</td>' +
      (dir.field ? '<td>' + escapeHtml(item[dir.field]) + (dir.field === "duracaoMinutos" ? " min" : "") + '</td>' : '') +
      '<td>' + (edits ? '<button class="button small outline" data-record="' + item.id + '">Editar</button>' : '') +
      '</td></tr>').join("") + '</tbody></table>';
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

async function editEvent(item, slot) {
  const directories = ["clientes", "profissionais", "servicos", "convenios"];
  const records = await Promise.all(directories.map((dir) => api(dir)));
  directories.forEach((dir, index) => { state.catalog[dir] = records[index]; });
  const dateTime = item?.inicio ?? slot ?? nextStart();
  const select = (label, name, entries, placeholder, required) => '<label>' + label +
    '<select name="' + name + '" aria-label="' + label + '"' + (required ? ' required' : '') + '><option value="">' +
    placeholder + '</option>' + (name === "clienteId"
      ? entries.map((patient) => '<option value="' + patient.id + '">' + escapeHtml(patient.nome + " · " + patient.telefone) + '</option>').join("")
      : options(entries)) + '</select></label>';
  const patientSelect = select("Paciente cadastrado", "clienteId", records[0], "Selecione o paciente", true);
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
    '"></label></div><p class="form-note">' + (incomplete
      ? "É necessário ter ao menos um profissional e um serviço cadastrados."
      : "Os horários seguem o fuso da clínica (" + escapeHtml(state.config.fusoHorario) + ").") + '</p>',
    cancelButton + (incomplete ? "" : item ? saveButton : '<button type="submit" class="button primary">Agendar consulta</button>'), async (data) => {
      const novo = !item && data.tipoPaciente === "novo";
      const paciente = novo ? { novoPaciente: { nome: data.nomePaciente.trim(), telefone: data.telefonePaciente.trim() } }
        : { clienteId: Number(data.clienteId) };
      await api("agendamentos" + (item ? "/" + item.id : ""), item ? "PUT" : "POST", {
        ...paciente, profissionalId: Number(data.profissionalId),
        servicoId: Number(data.servicoId), convenioId: data.convenioId ? Number(data.convenioId) : null,
        inicio: data.data + "T" + data.hora
      });
      state.week = monday(data.data);
      dialog.close();
      notify(item ? "Agendamento atualizado." : "Consulta agendada.");
      await loadPage();
    });
  const { elements } = dialog.querySelector("form");
  elements.clienteId.value = item?.cliente.id ?? "";
  elements.profissionalId.value = item?.profissional.id ?? $("professional-filter").value;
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
  let day = state.week > today ? state.week : today;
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

function details(item) {
  const open = item.status === "Agendado" || item.status === "Confirmado";
  const started = item.inicio <= clinicNow();
  const values = [
    ["Paciente", escapeHtml(item.cliente.nome)], ["Telefone", escapeHtml(item.cliente.telefone)], ["Profissional", escapeHtml(item.profissional.nome)],
    ["Serviço", escapeHtml(item.servico.nome)], ["Convênio", escapeHtml(item.convenio?.nome ?? "Particular")],
    ["Horário", dateTimeLabel(item.inicio) + " – " + item.fim.slice(11)],
    ["Status", badge(item.status)]
  ];
  let body = '<dl class="details">' + values.map(([label, value]) => '<dt>' + label + '</dt><dd>' + value + '</dd>').join("") + '</dl>';
  if (open) {
    const statuses = [["Cancelado", "Cancelar consulta"]];
    if (item.status === "Agendado") statuses.unshift(["Confirmado", "Confirmar consulta"]);
    if (started) statuses.push(["Realizado", "Registrar atendimento"], ["Faltou", "Registrar falta"]);
    body += '<label>Alterar status<select name="status" aria-label="Alterar status" required><option value="">Selecione a ação</option>' +
      statuses.map(([status, label]) => '<option value="' + status + '">' + label + '</option>').join("") + '</select></label>';
  }
  dialogContent("Detalhes da consulta", body, cancelButton +
    (open ? '<button type="button" class="button outline" id="edit-event">Editar consulta</button>' +
      '<button type="submit" class="button primary">Atualizar status</button>' : ''), async ({ status }) => {
    await api("agendamentos/" + item.id + "/status", "PATCH", { status });
    dialog.close();
    notify("Status atualizado.");
    await loadPage();
  });
  const edit = $("edit-event");
  if (edit) edit.onclick = () => perform(dialog.querySelector("form"), () => editEvent(item));
}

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
$("prev-week").onclick = () => { state.week = plusDays(state.week, -7); void loadPage(); };
$("next-week").onclick = () => { state.week = plusDays(state.week, 7); void loadPage(); };
$("current-week").onclick = () => { state.week = monday(clinicNow().slice(0, 10)); void loadPage(); };
$("professional-filter").onchange = renderAgenda;
$("calendar-mode").onclick = () => { state.view = "calendar"; renderAgenda(); };
$("list-mode").onclick = () => { state.view = "list"; renderAgenda(); };
$("directory-search").oninput = renderDirectory;
$("directory-table").onclick = (event) => {
  const button = event.target.closest("[data-record]");
  if (button) {
    const item = state.catalog[state.page].find((record) => record.id === Number(button.dataset.record));
    if (item) editDirectory(item);
  }
};
$("agenda-view").onclick = async (event) => {
  const slot = event.target.closest("[data-slot]");
  const button = event.target.closest("[data-event]");
  try {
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
