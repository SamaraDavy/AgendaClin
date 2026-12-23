# AgendaClin

Sistema interno de agendamento médico. A recepção pode cadastrar pacientes, consultar a agenda da clínica e acompanhar o status dos atendimentos. A equipe administrativa também mantém os cadastros de profissionais, serviços e convênios.

Em **Novo agendamento**, a recepção pode informar o nome e o telefone de um novo paciente na própria agenda, sem precisar abrir a tela de cadastro. O paciente e a consulta são salvos juntos. Para retornos, selecione **Paciente já cadastrado**.

O sistema oferece modo claro e escuro no login e no painel; a preferência fica salva no navegador. A interface responsiva inclui menu recolhível, exibição diária, semanal e mensal em calendário ou lista, horários livres clicáveis, busca por telefone e ações rápidas para confirmar, reagendar e cancelar consultas. O resumo mostra as consultas, as confirmações, as faltas e os intervalos futuros livres de 15 minutos no dia, respeitando o filtro por profissional. Os quatro indicadores são clicáveis: abrem os registros correspondentes, e os intervalos livres permitem iniciar um agendamento com profissional e horário preenchidos. A duração de cada serviço aparece na lista de seleção.

- [Demonstração online](https://agendaclin-samara.onrender.com/painel.html#agenda)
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
├── Data/           AppDbContext e inicialização
├── Migrations/     Histórico de migrações do EF Core
├── wwwroot/        Login e painel em páginas separadas
├── appsettings.json
└── Program.cs
```

## Arquitetura

A organização segue [TesteWEBAPI](https://github.com/JMarcelloDias/TesteWEBAPI/tree/3cafd11). Cada controller recebe uma interface de serviço. Os serviços aplicam regras e usam interfaces de repositório registradas por requisição em Program.cs. O contexto do EF Core é compartilhado na mesma requisição para manter a reserva e a verificação de conflitos em uma transação.

Exemplo de uma edição de paciente em `PUT /api/clientes/{id}`

1. ClientesController recebe ClienteEntrada.
2. IClienteService.Atualizar valida a operação e prepara o retorno ClienteDto.
3. IClienteRepository busca a entidade e persiste pelo AppDbContext no MySQL 8.4.

A interface usa index.html e login.js para entrar e painel.html e painel.js para trabalhar. O cookie HttpOnly mantém a sessão do navegador. A API aceita também JWT para clientes externos. O registro de recepcionistas continua restrito aos administradores. O cancelamento preserva o histórico das consultas.

## Windows sem cartão

Com Docker Desktop aberto, execute `Iniciar.cmd` e acesse http://127.0.0.1:18081. O pacote usa os volumes do projeto agendaclin-local. Se já utilizava o pacote Windows, faça backup, pare a versão antiga e preserve o arquivo .env da instalação. Veja [LEIA-ME.txt](LEIA-ME.txt). Nenhum serviço em nuvem é necessário.

## Executar localmente

1. Tenha Docker com Compose disponível. Na raiz do repositório, copie `.env.example` para `.env`.
2. Preencha `MYSQL_PASSWORD` com uma senha hexadecimal aleatória e `ADMIN_PASSWORD` com uma senha de pelo menos 12 caracteres. Para uso local em HTTP, defina `APP_ENVIRONMENT=Development` e `SWAGGER_ENABLED=true`.
3. Execute `docker compose up --build -d`. O banco tem um volume próprio e a API aplica as migrações ao iniciar.
4. Abra `http://localhost:8080` e entre com `ADMIN_LOGIN` e `ADMIN_PASSWORD`. Acesse `/swagger` para testar a API e `/health` para verificar a conexão com o banco.

Para popular um banco de demonstração vazio em desenvolvimento, configure `DEMO_SEED=true` antes da primeira execução. Os registros de exemplo são fictícios e se referem à semana em que o banco é populado.

Com o SDK .NET 10, também é possível rodar diretamente contra MySQL 8.4. Nas variáveis de ambiente, configure `ASPNETCORE_ENVIRONMENT=Development`, `ConnectionStrings__DefaultConnection`, `Database__MigrateOnStartup=true`, `Admin__Login` e `Admin__Password`. Execute `dotnet run --project AgendaClin --launch-profile http` e abra `http://localhost:5062`. O endereço e as credenciais do banco devem corresponder à instância usada.

## Contas da recepção

Entre como administrador e abra **Usuários → Adicionar recepcionista**. Preencha nome, login único sem espaços e senha de 12 a 256 caracteres. Para atualizar uma conta, pesquise pelo nome ou login e clique em **Editar**. Deixe a senha vazia para preservar a atual. Se definir uma nova senha, o recepcionista precisará entrar novamente.

Em **Usuários**, o administrador pode desativar e reativar recepcionistas. O status Ativo/Inativo é exibido na lista. Desativar impede novos logins, revoga as sessões anteriores (cookie e JWT) e preserva os agendamentos vinculados. Reativar permite um novo login com a senha atual. A API usa `PATCH /api/usuarios/{id}/status` com `{"ativo": false}` ou `{"ativo": true}`. Administradores não podem ser desativados por essa rota.

A tabela de usuários existente é reutilizada. Após a atualização, sessões antigas de recepcionistas exigem novo login.

## JWT e Swagger

Use `POST /api/auth/login` com login e senha e o cabeçalho `X-Agenda-Request: 1`. No Swagger, clique em Authorize e cole apenas o token. Nas chamadas diretas use `Authorization: Bearer <token>`. O cabeçalho de escrita também é exigido com JWT. Envie credenciais somente por HTTPS ou no localhost.

O token expira após 15 minutos. A troca de senha invalida os acessos anteriores. A saída da interface encerra o cookie e não revoga tokens Bearer separados. Sem configuração, a chave JWT é aleatória por processo e reiniciar invalida tokens. Para persistir a chave, configure JWT_KEY no .env do Compose ou Jwt__Key diretamente na API com pelo menos 32 bytes aleatórios em Base64. Não versione segredos.

## Endpoints

| Método | Rota | Operação |
| --- | --- | --- |
| GET | `/health` | Retorna 200 com o banco pronto ou 503 se indisponível |
| GET | `/swagger` | Interface Swagger, quando habilitada |
| GET | `/swagger/v1/swagger.json` | Documento OpenAPI, quando habilitado |
| POST | `/api/auth/login` | Emite JWT para clientes da API |
| POST | `/api/auth/registrar` | Cria recepcionista (somente administrador) |
| POST | `/api/sessao/entrar` | Valida login e senha e emite cookie |
| GET | `/api/sessao` | Consulta o usuário autenticado |
| POST | `/api/sessao/sair` | Encerra a sessão no navegador |
| GET, POST | `/api/usuarios` | Lista ou cria recepcionistas (administrador) |
| PUT | `/api/usuarios/{id}` | Edita nome, login e senha opcional de recepcionista (administrador) |
| PATCH | `/api/usuarios/{id}/status` | Desativar ou reativar recepcionista (administrador) |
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

A listagem de agendamentos aceita `de` e `ate` em `AAAA-MM-DD`, com ambas as datas inclusivas, além de `profissionalId` e `status`. Sem datas, retorna os agendamentos do dia da clínica. O período máximo é de 31 dias. Na criação, envie `clienteId` ou `novoPaciente: { nome, telefone }` para cadastrar o paciente e reservar a consulta na mesma transação. Na edição, informe `clienteId`. O corpo também contém `profissionalId`, `servicoId`, `convenioId` (nulo para particular) e `inicio` em `AAAA-MM-DDTHH:mm`, no fuso da clínica. Exemplo de alteração de status:

```json
{"status":"Confirmado"}
```

Envie o cookie de sessão ou o token Bearer nos endpoints protegidos e o cabeçalho `X-Agenda-Request: 1` nas requisições de escrita. O Swagger UI inclui o cabeçalho e o navegador reutiliza o cookie após testar o login. Horários sobrepostos e transições incompatíveis retornam 409. Dados inválidos retornam 400 e cadastros ou agendamentos inexistentes na rota de detalhe ou edição retornam 404.

## Validação

- `dotnet build -c Release` compila a solução.
- `dotnet tool restore` disponibiliza a versão de `dotnet-ef` do projeto.
- O roteiro de [implantação](docs/implantacao.md) inclui os testes no Swagger e um teste automatizado contra o banco de homologação.

### Testes de regressão

Use um banco de testes com Swagger habilitado e defina AGENDA_LOGIN e AGENDA_PASSWORD para um administrador. AGENDA_URL tem valor padrão http://localhost:8080.

- `python scripts/smoke.py` cria dados fictícios e verifica a API, incluindo a troca de convênio após alterar a duração do serviço.
- `python scripts/calendar_test.py` simula a virada de domingo para segunda-feira no navegador. Instale as dependências com `python -m pip install playwright` e `python -m playwright install chromium` ou indique o executável já instalado em CHROMIUM_PATH após instalar Playwright.
- `python scripts/users_test.py` usa o mesmo ambiente Playwright e cria uma conta fictícia para testar permissões, edição e troca de senha. Execute apenas em banco de testes.
- `python scripts/jwt_test.py` cria uma conta fictícia e verifica autorização JWT e invalidação após troca de senha.
