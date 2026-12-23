"""Executar apenas em banco de testes. Cria uma conta fictícia de recepção."""
import os
import secrets
from playwright.sync_api import expect, sync_playwright
from smoke import BASE, LOGIN, PASSWORD

headers = {"X-Agenda-Request": "1"}
url = BASE + "/api/usuarios"
login = "teste" + secrets.token_hex(5)
password = secrets.token_urlsafe(20)
replacement = secrets.token_urlsafe(20)


def enter(page, username, secret):
    page.goto(BASE)
    page.fill('[name="login"]', username)
    page.fill('[name="senha"]', secret)
    page.click('#login-form button')
    expect(page.locator("#app")).to_be_visible()


def save(page):
    page.click("dialog button[type=submit]")
    expect(page.locator("dialog")).to_be_hidden()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    admin = browser.new_page()
    reception = browser.new_page()
    api = admin.context.request
    restricted = reception.context.request
    assert restricted.get(url).status == 401
    enter(admin, LOGIN, PASSWORD)
    admin.click("#users-link")
    admin.click("#main-action")
    admin.fill("dialog [name=nome]", "Conta de teste")
    admin.fill("dialog [name=login]", login.upper())
    admin.fill("dialog [name=senha]", password)
    save(admin)
    admin.fill("#directory-search", login)
    admin.click("[data-record]")
    expect(admin.locator("dialog [name=senha]")).to_have_value("")
    admin.fill("dialog [name=nome]", "Recepção teste")
    admin.fill("dialog [name=login]", login + "b")
    save(admin)
    updated = login + "b"
    users = api.get(url).json()
    assert all(set(u) == {"id", "nome", "login", "ativo"} for u in users)
    user = next(u for u in users if u["login"] == updated)
    assert user["nome"] == "Recepção teste" and user["ativo"] is True
    item = url + "/" + str(user["id"])
    data = dict(nome="Teste", login=updated.upper(), senha=password)
    assert api.post(url, headers=headers, data=data).status == 409
    assert api.post(url, headers=headers, data=dict(data, login=login, senha="curta")).status == 400
    enter(reception, updated, password)
    expect(reception.locator("#user-role")).to_have_text("Recepção")
    expect(reception.locator("#users-link")).to_be_hidden()
    reception.goto(BASE + "/#usuarios")
    expect(reception.locator("#agenda-view")).to_be_visible()
    reception.click("#main-action")
    expect(reception.locator("dialog [name=clienteId]")).to_be_visible()
    assert restricted.get(url).status == 403
    assert restricted.post(url, headers=headers, data=data).status == 403
    assert restricted.put(item, headers=headers, data=data).status == 403
    assert restricted.patch(item + "/status", headers=headers, data={"ativo": False}).status == 403
    assert api.patch(item + "/status", headers=headers, data={}).status == 400
    expect(admin.locator(".user-active")).to_have_text("Ativo")
    admin.click("[data-user-status]")
    expect(admin.locator("dialog")).to_contain_text("histórico serão preservados")
    save(admin)
    expect(admin.locator(".user-inactive")).to_have_text("Inativo")
    assert restricted.get(BASE + "/api/sessao").status == 401
    assert restricted.post(BASE + "/api/sessao/entrar", headers=headers,
                           data={"login": updated, "senha": password}).status == 401
    # Editar uma conta inativa não deve reativá-la.
    assert api.put(item, headers=headers, data={"nome": "Recepção teste", "login": updated}).json()["ativo"] is False
    admin.click("[data-user-status]")
    save(admin)
    expect(admin.locator(".user-active")).to_have_text("Ativo")
    assert restricted.get(BASE + "/api/sessao").status == 401
    enter(reception, updated, password)
    admin.click("[data-record]")
    admin.fill("dialog [name=senha]", replacement)
    save(admin)
    assert restricted.get(BASE + "/api/sessao").status == 401
    reception.reload()
    enter(reception, updated, replacement)
    expect(reception.locator("#user-role")).to_have_text("Recepção")
    browser.close()
    print("OK — cadastro, edição, validação, permissões, desativação, reativação, revogação de cookie e troca de senha.")
