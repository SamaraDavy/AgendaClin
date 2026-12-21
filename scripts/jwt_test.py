"""Integração JWT em banco de testes, com as variáveis do smoke.py."""
import json
import secrets
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from smoke import BASE, LOGIN, PASSWORD


def request(path, expected, body=None, token=None, method=None):
    headers = {"Content-Type": "application/json", "X-Agenda-Request": "1"}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = json.dumps(body).encode() if body else None
    try:
        response = urlopen(Request(BASE + path, data, headers, method=method), timeout=15)
    except HTTPError as error:
        response = error
    with response:
        assert response.status == expected, (path, response.status)
        if expected == 200:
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
assert set(user) == {"nome", "login", "id"}
reception = login(entry["login"], entry["senha"])
assert request("/api/sessao", 200, token=reception)["perfil"] == "Recepcao"
request("/api/agendamentos", 200, token=reception)
request("/api/usuarios", 403, token=reception)
request("/api/auth/registrar", 403, entry, reception)
request("/api/usuarios/" + str(user["id"]), 200,
        dict(entry, senha=secrets.token_urlsafe(20)), admin, "PUT")
request("/api/sessao", 401, token=reception)
print("OK — JWT, perfis, registro restrito e invalidação após troca de senha.")
