"""Teste de integração com Playwright, Chromium e as mesmas variáveis do smoke.py."""
import os
from playwright.sync_api import sync_playwright, expect
from smoke import BASE, LOGIN, PASSWORD

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.install(time="2030-01-07T02:59:35Z")

    def sunday(route):
        response = route.fetch()
        config = response.json()
        config.update(hoje="2030-01-06", fusoHorario="America/Sao_Paulo")
        route.fulfill(response=response, json=config)

    page.route("**/api/configuracao", sunday)
    page.goto(BASE)
    page.fill('[name="login"]', LOGIN)
    page.fill('[name="senha"]', PASSWORD)
    page.click('#login-form button[type="submit"]')
    expect(page.locator("#today-label")).to_contain_text("domingo")
    page.clock.fast_forward(61000)
    expect(page.locator("#today-label")).to_contain_text("segunda")
    expect(page.locator("#calendar-head .active-date strong")).to_have_text("7")
    page.click("#prev-week")
    expect(page.locator("#calendar-head .active-date")).to_have_count(0)
    page.click("#current-week")
    expect(page.locator("#calendar-head .active-date strong")).to_have_text("7")
    page.click("#list-mode")
    expect(page.locator("#list-view")).to_be_visible()
    assert not errors, errors
    browser.close()
    print("OK — login, virada de semana, Hoje e lista.")
