"""Integração JWT em banco de testes, com as variáveis do smoke.py."""
import base64
import json
from datetime import date, timedelta
import secrets
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from smoke import BASE, LOGIN, PASSWORD


def request(path, expected, body=None, token=None, method=None):
    headers = {"Content-Type": "application/json", "X-Agenda-Request": "1"}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = json.dumps(body).encode() if body is not None else None
    try:
        response = urlopen(Request(BASE + path, data, headers, method=method), timeout=15)
    except HTTPError as error:
        response = error
    with response:
        assert response.status == expected, (path, response.status)
        if expected in (200, 201):
            return json.load(response)


def login(username, password):
    response = request("/api/auth/login", 200, {"login": username, "senha": password})
    return response["token"]


admin = login(LOGIN, PASSWORD)
assert request("/api/sessao", 200, token=admin)["perfil"] == "Administrador"
entry = {"nome": "Teste JWT", "login": "teste" + secrets.token_hex(6),
         "senha": secrets.token_urlsafe(20)}
request("/api/auth/registrar", 401, entry)
user = request("/api/auth/registrar", 200, entry, admin)
assert set(user) == {"nome", "login", "id", "ativo"} and user["ativo"] is True
reception = login(entry["login"], entry["senha"])
assert request("/api/sessao", 200, token=reception)["perfil"] == "Recepcao"
request("/api/agendamentos", 200, token=reception)
request("/api/usuarios", 403, token=reception)
request("/api/auth/registrar", 403, entry, reception)
item = "/api/usuarios/" + str(user["id"])
status = item + "/status"
request(status, 403, {"ativo": False}, reception, "PATCH")
request(status, 401, {"ativo": False}, method="PATCH")
request(status, 400, {}, admin, "PATCH")
request(status, 400, {"ativo": None}, admin, "PATCH")
claims = json.loads(base64.urlsafe_b64decode(admin.split(".")[1] + "==="))
admin_id = claims["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"]
request("/api/usuarios/" + admin_id + "/status", 404, {"ativo": False}, admin, "PATCH")

# A conta de recepção cria uma consulta vinculada ao seu ID.
config = request("/api/configuracao", 200, token=admin)
day = date.fromisoformat(config["hoje"]) + timedelta(days=1)
while day.weekday() > 4:
    day += timedelta(days=1)
professional = request("/api/profissionais", 200, {"nome": "Profissional " + entry["login"], "especialidade": "Clínica geral"}, admin)["id"]
service = request("/api/servicos", 200, {"nome": "Consulta " + entry["login"], "duracaoMinutos": 30}, admin)["id"]
appointment = request("/api/agendamentos", 201, {
    "novoPaciente": {"nome": "Paciente " + entry["login"], "telefone": "(00) 90000-0000"},
    "profissionalId": professional, "servicoId": service,
    "inicio": f"{day}T{config['inicioExpediente']:02}:00"
}, reception)
appointment_path = "/api/agendamentos/" + str(appointment["id"])
request(appointment_path + "/status", 200, {"status": "Cancelado"}, reception, "PATCH")

assert request(status, 200, {"ativo": False}, admin, "PATCH")["ativo"] is False
request("/api/sessao", 401, token=reception)
request("/api/auth/login", 401, {"login": entry["login"], "senha": entry["senha"]})
assert request(appointment_path, 200, token=admin)["status"] == "Cancelado"
assert request(status, 200, {"ativo": True}, admin, "PATCH")["ativo"] is True
request("/api/sessao", 401, token=reception)
reception = login(entry["login"], entry["senha"])
assert request("/api/sessao", 200, token=reception)["perfil"] == "Recepcao"
# Repetir o status atual não revoga uma sessão nova.
request(status, 200, {"ativo": True}, admin, "PATCH")
request("/api/sessao", 200, token=reception)
request(item, 200, dict(entry, senha=secrets.token_urlsafe(20)), admin, "PUT")
request("/api/sessao", 401, token=reception)
print("OK — JWT, permissões, desativação, reativação, histórico e revogação de sessões.")
