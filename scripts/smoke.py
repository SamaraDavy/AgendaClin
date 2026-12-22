"""Valida a API contra um banco de testes com dados fictícios."""

import json
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

BASE = os.environ.get("AGENDA_URL", "http://localhost:8080").rstrip("/")
LOGIN = os.environ["AGENDA_LOGIN"]
PASSWORD = os.environ["AGENDA_PASSWORD"]
PREFIX = "Teste " + uuid.uuid4().hex[:10]


def call(client, path, expected, method="GET", body=None, header=True):
    headers = {"Content-Type": "application/json"}
    if header and method != "GET":
        headers["X-Agenda-Request"] = "1"
    data = json.dumps(body).encode() if body is not None else None
    request = Request(BASE + path, data=data, headers=headers, method=method)
    try:
        response = client.open(request, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        payload = response.read()
        if response.status not in expected:
            raise AssertionError(f"{method} {path}: esperava {expected}, recebeu {response.status}")
        return response.status, json.loads(payload) if payload.startswith((b"{", b"[")) else None


def sign_in(client):
    call(client, "/api/sessao/entrar", (200,), "POST", {"login": LOGIN, "senha": PASSWORD})


def fixture(client, resource, name, **fields):
    return call(client, "/api/" + resource, (200,), "POST", {"nome": PREFIX + " " + name, **fields})[1]["id"]


def main():
    client = build_opener(HTTPCookieProcessor(CookieJar()))
    second = build_opener(HTTPCookieProcessor(CookieJar()))
    call(client, "/health", (200,))
    _, spec = call(client, "/swagger/v1/swagger.json", (200,))
    assert "/api/agendamentos/{id}/status" in spec["paths"]
    call(client, "/api/agendamentos", (401,))
    call(client, "/api/sessao/entrar", (403,), "POST", {"login": LOGIN, "senha": PASSWORD}, header=False)
    sign_in(client)
    sign_in(second)
    call(client, "/api/sessao", (200,))
    _, config = call(client, "/api/configuracao", (200,))

    patient = fixture(client, "clientes", "Paciente A", telefone="(00) 90000-0000")
    other = fixture(client, "clientes", "Paciente B", telefone="(00) 90000-0001")
    clinician = fixture(client, "profissionais", "Profissional A", especialidade="Clínica geral")
    second_clinician = fixture(client, "profissionais", "Profissional B", especialidade="Clínica geral")
    service = fixture(client, "servicos", "Consulta", duracaoMinutos=30)
    plan = fixture(client, "convenios", "Convênio")
    call(client, f"/api/clientes/{patient}", (200,), "PUT",
         {"nome": PREFIX + " Paciente A", "telefone": "(00) 90000-1234"})

    day = date.fromisoformat(config["hoje"]) + timedelta(days=1)
    while day.weekday() > 4:
        day += timedelta(days=1)
    opening = config["inicioExpediente"]
    endpoint = "/api/agendamentos"
    base = {"clienteId": patient, "profissionalId": clinician, "servicoId": service,
            "convenioId": None, "inicio": f"{day}T{opening:02}:00"}
    overlapping = dict(base, clienteId=other, inicio=f"{day}T{opening:02}:15")
    other_clinician = dict(overlapping, clienteId=patient, profissionalId=second_clinician)
    ids = []
    try:
        call(client, endpoint, (400,), "POST", dict(base, inicio=f"{day}T{opening:02}:08"))
        with ThreadPoolExecutor(max_workers=2) as pool:
            first_task = pool.submit(call, client, endpoint, (201, 409), "POST", base)
            second_task = pool.submit(call, second, endpoint, (201, 409), "POST", base)
            results = [first_task.result(), second_task.result()]
        ids.extend(item["id"] for status, item in results if status == 201)
        assert sorted(status for status, _ in results) == [201, 409], "A reserva concorrente deve ter um único vencedor"
        item_url = f"{endpoint}/{ids[0]}"

        call(client, endpoint, (409,), "POST", overlapping)
        call(client, endpoint, (409,), "POST", other_clinician)
        _, adjacent = call(client, endpoint, (201,), "POST", dict(overlapping, inicio=f"{day}T{opening:02}:30"))
        ids.append(adjacent["id"])
        call(client, f"{endpoint}/{adjacent['id']}", (200,), "PUT",
             dict(overlapping, inicio=f"{day}T{opening:02}:45"))
        call(client, item_url, (200,))
        _, items = call(client, f"{endpoint}?de={day}&ate={day}&profissionalId={clinician}", (200,))
        assert {item["id"] for item in items}.issuperset(ids), "A agenda deve listar os dois horários"
        call(client, item_url + "/status", (400,), "PATCH", {"status": "Realizado"})
        call(client, item_url + "/status", (200,), "PATCH", {"status": "Confirmado"})
        call(client, item_url + "/status", (200,), "PATCH", {"status": "Cancelado"})
        call(client, item_url + "/status", (409,), "PATCH", {"status": "Confirmado"})
        _, freed = call(client, endpoint, (201,), "POST", base)
        ids.append(freed["id"])

        # Cadastro rápido e reserva atômicos.
        quick = dict(base, clienteId=None, novoPaciente={"nome": PREFIX + " Novo paciente", "telefone": "(00) 90000-9999"},
                     inicio=f"{day}T{opening:02}:00")
        def patient_exists(name):
            return any(c["nome"] == name for c in call(client, "/api/clientes", (200,))[1])

        call(client, endpoint, (409,), "POST", quick)
        assert not patient_exists(quick["novoPaciente"]["nome"]), "Reserva recusada não pode criar paciente"
        quick["inicio"] = f"{day}T{opening + 2:02}:00"
        call(client, endpoint, (400,), "POST", dict(quick, clienteId=patient))
        call(client, endpoint, (400,), "POST", dict(quick, novoPaciente={"nome": " ", "telefone": " "}))
        call(client, endpoint, (400,), "POST", dict(quick, novoPaciente=None))
        _, new_appointment = call(client, endpoint, (201,), "POST", quick)
        ids.append(new_appointment["id"])
        assert new_appointment["cliente"]["nome"] == quick["novoPaciente"]["nome"]
        assert new_appointment["cliente"]["telefone"] == quick["novoPaciente"]["telefone"]
        assert patient_exists(quick["novoPaciente"]["nome"])
        duplicate = dict(quick, novoPaciente={"nome": quick["novoPaciente"]["nome"].upper(), "telefone": "00900009999"},
                         inicio=f"{day}T{opening + 3:02}:00")
        call(client, endpoint, (409,), "POST", duplicate)
        call(client, f"{endpoint}/{new_appointment['id']}", (400,), "PUT", quick)
        _, returning = call(client, endpoint, (201,), "POST",
                            dict(quick, clienteId=new_appointment["cliente"]["id"], novoPaciente=None,
                                 inicio=f"{day}T{opening + 3:02}:00"))
        ids.append(returning["id"])

        # A alteração de convênio deve preservar a reserva mesmo após reajuste da duração.
        url = f"{endpoint}/{freed['id']}"
        call(client, f"/api/servicos/{service}", (200,), "PUT",
             {"nome": PREFIX + " Consulta", "duracaoMinutos": 60})
        _, updated = call(client, url, (200,), "PUT", dict(base, convenioId=plan))
        assert updated["fim"] == freed["fim"] and updated["convenio"]["id"] == plan
        _, private = call(client, url, (200,), "PUT", base)
        assert private["fim"] == freed["fim"] and private["convenio"] is None
        call(client, endpoint, (409,), "POST", overlapping)
    finally:
        for appointment in ids:
            call(client, f"{endpoint}/{appointment}/status", (200,), "PATCH", {"status": "Cancelado"})

    call(client, "/api/sessao/sair", (204,), "POST")
    call(client, endpoint, (401,))
    print("OK — Swagger/OpenAPI, sessão, cadastros, agenda, transições e conflito concorrente.")


if __name__ == "__main__":
    main()
