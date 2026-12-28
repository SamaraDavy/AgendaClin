# AgendaClin — Sistema de Agendamento Clínico

<p align="center">
  <img src="https://skillicons.dev/icons?i=cs,dotnet,mysql,html,css,javascript,docker" alt="Tecnologias utilizadas" />
</p>

**Projeto de portfólio | Desenvolvimento back-end e integração full stack**

[![Demonstração](https://img.shields.io/badge/Demonstração-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://agendaclin-samara.onrender.com/painel.html#agenda)

Sistema de gestão de consultas que conecta uma interface web, uma API REST em C# e um banco relacional. O acesso às funcionalidades protegidas exige autenticação; para explorar o sistema com dados fictícios, use a instalação local descrita abaixo.

## 1. Descrição do projeto

O AgendaClin é um sistema web interno destinado à gestão de agendamentos médicos. Permite à recepção cadastrar pacientes, organizar consultas, consultar horários e acompanhar o status dos atendimentos. Administradores também gerenciam profissionais, serviços, convênios e contas de recepcionistas.

Na opção **Novo agendamento**, a recepção informa nome e telefone do novo paciente e os dados da consulta na mesma tela. O paciente é cadastrado automaticamente junto com a reserva. Para retornos, basta escolher **Paciente já cadastrado**.

- [Demonstração online](https://agendaclin-samara.onrender.com/painel.html#agenda)
- [Repositório](https://github.com/SamaraDavy/AgendaClin)

Em **Usuários**, o administrador pode desativar e reativar recepcionistas. O status Ativo/Inativo é exibido na lista. Desativar impede novos logins, revoga as sessões anteriores (cookie e JWT) e preserva os agendamentos vinculados. Reativar permite um novo login com a senha atual. A API usa `PATCH /api/usuarios/{id}/status` com `{"ativo": false}` ou `{"ativo": true}`. Administradores não podem ser desativados por essa rota.

O sistema oferece modo claro e escuro no login e no painel; a preferência fica salva no navegador. A interface responsiva inclui menu recolhível, exibição diária, semanal e mensal em calendário ou lista, horários livres clicáveis, busca por telefone e ações rápidas para confirmar, reagendar e cancelar consultas. O resumo mostra as consultas, as confirmações, as faltas e os intervalos futuros livres de 15 minutos no dia, respeitando o filtro por profissional. Os quatro indicadores são clicáveis: abrem os registros correspondentes, e os intervalos livres permitem iniciar um agendamento com profissional e horário preenchidos. A duração de cada serviço aparece na lista de seleção.

## 2. Tecnologias utilizadas

- Linguagem: C# e JavaScript.
- Back-end: ASP.NET Core 10.
- Persistência: Entity Framework Core 9 com Pomelo e MySQL 8.4.
- Front-end: HTML, CSS e JavaScript.
- Segurança: cookie HttpOnly e autenticação JWT.
- Documentação da API: Swagger UI.
- Infraestrutura: Docker, Docker Compose e Render.

A arquitetura separa Controllers, Services, Repositories, Models, DTOs, Data e Migrations. A interface web está em `wwwroot`.

## Arquitetura da aplicação

```mermaid
flowchart TD
    UI[Interface web: HTML, CSS e JavaScript] -->|HTTP / JSON| C[Controllers: API REST]
    C --> S[Services: regras de negócio]
    S --> R[Repositories: persistência]
    R --> EF[Entity Framework Core / AppDbContext]
    EF --> DB[(MySQL)]
```

- **Controllers:** recebem as requisições HTTP e devolvem as respostas da API.
- **Services:** implementam regras como validação de horários, transições de status e controle de usuários.
- **Repositories e Data:** acessam o banco e organizam a persistência.
- **DTOs e Models:** representam contratos da API e entidades do domínio.
- **Migrations:** versionam a evolução do esquema do banco.

### Diferenciais técnicos

- Cadastro rápido e reserva confirmados na mesma transação.
- Validação de disponibilidade para impedir conflitos de horários de profissional e paciente.
- Cancelamento com liberação de horário e preservação do histórico.
- Sessões autenticadas, perfis de acesso e revogação de sessões de usuários desativados.
- Horários da clínica configuráveis, com persistência em UTC.
- Containerização e endpoint de saúde da aplicação.

## 3. Instruções de execução

Pré-requisitos: Git, Docker e Docker Compose.

```bash
git clone https://github.com/SamaraDavy/AgendaClin.git
cd AgendaClin
```

Copie `.env.example` para `.env`. Configure `MYSQL_PASSWORD` com uma senha hexadecimal aleatória, `ADMIN_LOGIN` e `ADMIN_PASSWORD` (mínimo de 12 caracteres). Para execução local, defina `APP_ENVIRONMENT=Development` e `SWAGGER_ENABLED=true`.

```bash
docker compose up --build -d
```

As migrações são aplicadas na inicialização. Acesse:

- Sistema: http://localhost:8080
- Swagger: http://localhost:8080/swagger
- Verificação de saúde: http://localhost:8080/health

Entre com as credenciais administrativas configuradas. Para dados fictícios em um banco vazio de desenvolvimento, configure `DEMO_SEED=true` antes da primeira execução. Não versione senhas ou segredos.

## 4. Endpoints da API

| Método | Rota | Operação |
|---|---|---|
| POST | `/api/auth/login` | Autenticar e emitir JWT |
| POST | `/api/auth/registrar` | Cadastrar recepcionista (administrador) |
| POST | `/api/sessao/entrar` | Iniciar sessão por cookie |
| GET | `/api/sessao` | Consultar usuário autenticado |
| POST | `/api/sessao/sair` | Encerrar sessão |
| GET, POST | `/api/usuarios` | Listar e cadastrar recepcionistas (administrador) |
| PUT | `/api/usuarios/{id}` | Editar recepcionista (administrador) |
| PATCH | `/api/usuarios/{id}/status` | Desativar ou reativar recepcionista (administrador) |
| GET | `/api/configuracao` | Consultar expediente, fuso e data da clínica |
| GET, POST | `/api/clientes` | Listar e cadastrar pacientes |
| PUT | `/api/clientes/{id}` | Editar paciente |
| GET, POST | `/api/profissionais` | Listar e cadastrar profissionais |
| PUT | `/api/profissionais/{id}` | Editar profissional |
| GET, POST | `/api/servicos` | Listar e cadastrar serviços |
| PUT | `/api/servicos/{id}` | Editar serviço |
| GET, POST | `/api/convenios` | Listar e cadastrar convênios |
| PUT | `/api/convenios/{id}` | Editar convênio |
| GET, POST | `/api/agendamentos` | Listar e criar consultas |
| GET, PUT | `/api/agendamentos/{id}` | Consultar e editar consulta |
| PATCH | `/api/agendamentos/{id}/status` | Alterar status da consulta |
| GET | `/health` | Verificar disponibilidade do banco |

Os endpoints protegidos exigem cookie de sessão ou token Bearer. As requisições de escrita exigem `X-Agenda-Request: 1`. O JWT expira em 15 minutos. O cadastro e a edição de profissionais, serviços e convênios são administrativos.

Para criar uma consulta em `POST /api/agendamentos`, envie `clienteId` (paciente cadastrado) ou `novoPaciente: { nome, telefone }` (cadastro rápido), além de `profissionalId`, `servicoId`, `convenioId` (nulo para particular) e `inicio` (`AAAA-MM-DDTHH:mm`). O cadastro rápido e a reserva são confirmados na mesma transação. Na edição, informe `clienteId`.

A agenda aceita filtros `de`, `ate`, `profissionalId` e `status`, com intervalo máximo de 31 dias. O cancelamento preserva o histórico. Conflitos de horário ou transições incompatíveis retornam HTTP 409; dados inválidos, 400; registros inexistentes, 404.

## 5. Validação

Execute `dotnet build -c Release` para compilar a solução. O repositório também disponibiliza scripts de regressão em `scripts/`, destinados a um ambiente de testes.

### Scripts de regressão disponíveis

- [`calendar_test.py`](scripts/calendar_test.py): cenários da agenda e calendário.
- [`jwt_test.py`](scripts/jwt_test.py): autenticação com JWT.
- [`users_test.py`](scripts/users_test.py): gerenciamento de usuários.
- [`smoke.py`](scripts/smoke.py): validações básicas da API.
- [`test-frontend.cjs`](scripts/test-frontend.cjs): validações do front-end.

Execute os testes apenas em um ambiente de desenvolvimento isolado, com dados fictícios. Consulte os requisitos e parâmetros de cada script antes da execução.

## Documentação complementar

- [Documentação funcional e regras de negócio](docs/funcional.md)
- [Implantação, configuração e validação](docs/implantacao.md)

## Autoria

Samara Davy · [GitHub](https://github.com/SamaraDavy) · [LinkedIn](https://www.linkedin.com/in/samaradavy)
