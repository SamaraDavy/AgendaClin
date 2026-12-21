"use strict";

function openPanel() {
  location.replace("/painel.html" + location.hash);
}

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
