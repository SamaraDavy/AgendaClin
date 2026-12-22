"use strict";

function openPanel() {
  location.replace("/painel.html" + location.hash);
}

$("password-toggle").onclick = () => {
  const password = $("login-password");
  const visible = password.type === "password";
  password.type = visible ? "text" : "password";
  const label = visible ? "Ocultar senha" : "Mostrar senha";
  $("password-toggle").setAttribute("aria-label", label);
  $("password-toggle").title = label;
  $("password-toggle").innerHTML = icon(visible ? "eye-off" : "eye");
};

$("login-form").onsubmit = async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  await perform(form, async () => {
    await api("sessao/entrar", "POST", Object.fromEntries(new FormData(form)));
    form.reset();
    openPanel();
  });
};

api("sessao").then(openPanel).catch((error) => {
  $("login-view").hidden = false;
  if (error.status !== 401) showError($("login-form").querySelector(".form-error"), error.message);
});
