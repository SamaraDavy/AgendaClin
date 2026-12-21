# AgendaClin

Sistema interno de agendamento médico. A recepção pode cadastrar pacientes, consultar a agenda da clínica e acompanhar o status dos atendimentos. A equipe administrativa também mantém os cadastros de profissionais, serviços e convênios.

- [Documentação funcional](docs/funcional.md)
- [Implantação e validação em produção](docs/implantacao.md)

## Tecnologias e estrutura

ASP.NET Core 10, Entity Framework Core 9 com Pomelo, MySQL 8.4, Swagger UI e interface em HTML, CSS e JavaScript. A API e a página web usam a mesma origem.

```text
AgendaClin/
├── Controllers/    Requisições e respostas HTTP
├── Services/       Autenticação, horários e regras de negócio
├── Repositories/   Consultas e gravações no banco
├── Models/         Agendamentos, pacientes, profissionais, serviços, convênios e usuários
├── DTOs/           Contratos de entrada e saída
├── Data/           AppDbContext, inicialização e migrações
├── wwwroot/        Interface de trabalho
├── appsettings.json
└── Program.cs
```

## Executar localmente

1. Tenha Docker com Compose disponível. Na raiz do repositório, copie `.env.example` para `.env`.
2. Preencha `MYSQL_PASSWORD` com uma senha hexadecimal aleatória e `ADMIN_PASSWORD` com uma senha de pelo menos 12 caracteres. Para uso local em HTTP, defina `APP_ENVIRONMENT=Development` e `SWAGGER_ENABLED=true`.
3. Execute `docker compose up --build -d`. O banco tem um volume próprio e a API aplica as migrações ao iniciar.
4. Abra `http://localhost:8080` e entre com `ADMIN_LOGIN` e `ADMIN_PASSWORD`. Acesse `/swagger` para testar a API e `/health` para verificar a conexão com o banco.

Para popular um banco de demonstração vazio em desenvolvimento, configure `DEMO_SEED=true` antes da primeira execução. Os registros de exemplo são fictícios e se referem à semana em que o banco é populado.

Com o SDK .NET 10, também é possível rodar diretamente contra MySQL 8.4. Nas variáveis de ambiente, configure `ASPNETCORE_ENVIRONMENT=Development`, `ConnectionStrings__DefaultConnection`, `Database__MigrateOnStartup=true`, `Admin__Login` e `Admin__Password`. Execute `dotnet run --project AgendaClin --launch-profile http` e abra `http://localhost:5062`. O endereço e as credenciais do banco devem corresponder à instância usada.

## Contas da recepção

Entre como administrador e abra **Usuários → Adicionar recepcionista**. Preencha nome, login único sem espaços e senha de 12 a 256 caracteres. Para atualizar uma conta, pesquise pelo nome ou login e clique em **Editar**. Deixe a senha vazia para preservar a atual. Se definir uma nova senha, o recepcionista precisará entrar novamente.

A tabela de usuários existente é reutilizada. Após a atualização, sessões antigas de recepcionistas exigem novo login.

## Endpoints

| Método | Rota | Operação |
| --- | --- | --- |
| GET | `/health` | Retorna 200 com o banco pronto ou 503 se indisponível |
| GET | `/swagger` | Interface Swagger, quando habilitada |
| GET | `/swagger/v1/swagger.json` | Documento OpenAPI, quando habilitado |
| POST | `/api/sessao/entrar` | Valida login e senha e emite cookie |
| GET | `/api/sessao` | Consulta o usuário autenticado |
| POST | `/api/sessao/sair` | Encerra a sessão no navegador |
| GET, POST | `/api/usuarios` | Lista ou cria recepcionistas (administrador) |
| PUT | `/api/usuarios/{id}` | Edita nome, login e senha opcional de recepcionista (administrador) |
| GET | `/api/configuracao` | Retorna fuso, expediente e data atual da clínica |
| GET, POST | `/api/clientes` | Lista ou cadastra pacientes |
| PUT | `/api/clientes/{id}` | Edita um paciente |
| GET, POST | `/api/profissionais` | Lista ou cadastra profissionais |
| PUT | `/api/profissionais/{id}` | Edita um profissional |
| GET, POST | `/api/servicos` | Lista ou cadastra serviços |
| PUT | `/api/servicos/{id}` | Edita um serviço |
| GET, POST | `/api/convenios` | Lista ou cadastra convênios |
| PUT | `/api/convenios/{id}` | Edita um convênio |
| GET, POST | `/api/agendamentos` | Lista ou cria agendamentos |
| GET, PUT | `/api/agendamentos/{id}` | Consulta ou edita um agendamento |
| PATCH | `/api/agendamentos/{id}/status` | Altera o status de um agendamento |

A listagem de agendamentos aceita `de` e `ate` em `AAAA-MM-DD`, com ambas as datas inclusivas, além de `profissionalId` e `status`. Sem datas, retorna os agendamentos do dia da clínica. O período máximo é de 31 dias. O corpo de criação e edição contém `clienteId`, `profissionalId`, `servicoId`, `convenioId` (nulo para particular) e `inicio` em `AAAA-MM-DDTHH:mm`, no fuso da clínica. Exemplo de alteração de status:

```json
{"status":"Confirmado"}
```

Envie o cookie emitido no login nos endpoints protegidos e o cabeçalho `X-Agenda-Request: 1` nas requisições de escrita. O Swagger UI inclui o cabeçalho e o navegador reutiliza o cookie após testar o login. Horários sobrepostos e transições incompatíveis retornam 409. Dados inválidos retornam 400 e cadastros ou agendamentos inexistentes na rota de detalhe ou edição retornam 404.

## Validação

- `dotnet build -c Release` compila a solução.
- `dotnet tool restore` disponibiliza a versão de `dotnet-ef` do projeto.
- O roteiro de [implantação](docs/implantacao.md) inclui os testes no Swagger e um teste automatizado contra o banco de homologação.

### Testes de regressão

Use um banco de testes com Swagger habilitado e defina AGENDA_LOGIN e AGENDA_PASSWORD para um administrador. AGENDA_URL tem valor padrão http://localhost:8080.

- `python scripts/smoke.py` cria dados fictícios e verifica a API, incluindo a troca de convênio após alterar a duração do serviço.
- `python scripts/calendar_test.py` simula a virada de domingo para segunda-feira no navegador. Instale as dependências com `python -m pip install playwright` e `python -m playwright install chromium` ou indique o executável já instalado em CHROMIUM_PATH após instalar Playwright.
- `python scripts/users_test.py` usa o mesmo ambiente Playwright e cria uma conta fictícia para testar permissões, edição e troca de senha. Execute apenas em banco de testes.
