# Implantação e validação

O Dockerfile empacota a API e a interface para serviços de contêiner. O `compose.yaml` também permite hospedar a solução em uma VM privada com MySQL separado da API. O contêiner do banco usa um volume persistente e o Compose publica somente a API, ligada a loopback por padrão.

## Banco de dados externo

1. Provisione MySQL 8.4 e crie uma base dedicada, com codificação `utf8mb4`.
2. Crie uma conta da aplicação com acesso à base. Quando possível, aplique migrações com outra conta e conceda à aplicação os privilégios de leitura e gravação necessários. O MySQL exige permissão de atualização em pelo menos uma coluna da tabela para executar o bloqueio `FOR UPDATE`.
3. Use rede privada ou permita apenas a saída da plataforma da API. Para um banco gerenciado, configure TLS com validação de identidade, conforme a CA do provedor. Exemplo de formato:

```text
Server=<host-do-mysql>;Port=3306;Database=agenda_clinica;User=<usuario>;Password=<segredo>;DateTimeKind=Utc;SslMode=VerifyFull
```

Aplique a migração inicial à base vazia. Para uma base preexistente, faça backup, confira o esquema e planeje a migração antes de executar a aplicação.

## Configuração da API

| Variável | Uso |
| --- | --- |
| `ASPNETCORE_ENVIRONMENT` | Use `Production` em produção |
| `ASPNETCORE_HTTP_PORTS` | Porta interna do contêiner. O Dockerfile usa 8080 |
| `ConnectionStrings__DefaultConnection` | String MySQL, guardada no gerenciador de segredos |
| `Database__MigrateOnStartup` | `true` para a migração em uma instância inicial. Use `false` quando houver uma etapa separada de migração |
| `Admin__Login`, `Admin__Name`, `Admin__Password` | Conta administrativa inicial. A aplicação cria a conta quando o login ainda não existe |
| `DataProtection__KeyPath` | Diretório persistente e protegido para as chaves do cookie. A imagem prepara `/keys` para um volume |
| `Swagger__Enabled` | Ative na homologação ou para uma validação controlada |
| `Agenda__FusoHorario`, `Agenda__InicioExpediente`, `Agenda__FimExpediente` | Fuso IANA e horas locais para o expediente |

A configuração inicial do administrador nunca substitui automaticamente uma senha existente. Depois da criação, retire `Admin__Password` do ambiente quando o provedor permitir. O Compose de instalação usa essa variável para exigir a senha de bootstrap, portanto remova essa exigência da configuração operacional após inicializar, mantendo o banco e as chaves persistentes.

Para executar migrações em uma etapa separada, use o SDK .NET 10 na raiz do repositório, atribua a string com as credenciais de migração ao ambiente dessa etapa e execute:

```sh
dotnet tool restore
dotnet ef database update --project AgendaClin
```

## Publicação

1. Conecte o repositório GitHub ao projeto de hospedagem, selecione a revisão aprovada e configure o build pelo `Dockerfile`.
2. Configure as variáveis da API, a porta 8080 e a rota de saúde `/health`. Monte o volume de chaves ou use um mecanismo persistente equivalente. Se houver réplicas, compartilhe as chaves entre elas e execute as migrações antes de iniciá-las.
3. Publique a aplicação atrás de HTTPS e restrinja o acesso à rede ou ao grupo de usuários interno da clínica. O cookie de produção exige HTTPS. Em uma VM com Compose, aponte o proxy reverso HTTPS para `127.0.0.1:8080`.
4. Configure backups do banco e teste a restauração. Para homologação com dados fictícios, use um banco separado.

## Render

O Blueprint `render.yaml` prepara um Web Service Docker com a rota `/health` e um disco de 1 GB para manter a sessão entre deploys. O plano Starter e o disco têm cobrança. Confira o custo apresentado pelo Render antes de criar os recursos. O MySQL permanece em um provedor separado e a API usa a porta interna 8080.

1. No workspace do Render, crie um Blueprint a partir do repositório e selecione a branch aprovada. O primeiro deploy pode começar assim que o Blueprint for aplicado, portanto a conexão MySQL precisa estar pronta.
2. Preencha os valores solicitados para `ConnectionStrings__DefaultConnection`, `Admin__Login` e `Admin__Password`. Se o MySQL usar uma lista de IPs, copie os endereços de saída do serviço no painel do Render e autorize os intervalos correspondentes no provedor do banco.
3. Use o domínio HTTPS gerado pelo Render para executar o teste de aceite. Em homologação, habilite `Swagger__Enabled=true` durante a validação.
4. Execute os deploys manualmente após revisar cada versão. O Blueprint deixa o deploy automático desabilitado.

## Teste de aceite com Swagger

Em um ambiente de homologação autorizado, abra `https://<dominio>/swagger`.

1. Execute `POST /api/sessao/entrar` com a conta de teste e confirme 200. Execute `GET /api/sessao` para validar o cookie.
2. Cadastre um paciente, um profissional e um serviço de 30 minutos. Use os IDs retornados para criar uma consulta futura, em dia útil e dentro do expediente, com `convenioId` nulo. Espere 201. Consulte o ID e confirme que a consulta aparece na listagem do período.
3. Tente criar outra consulta que sobreponha o horário para o mesmo paciente ou profissional. Espere 409. Confirme a primeira consulta e, em seguida, cancele-a usando o endpoint de status. Verifique que o intervalo volta a aceitar reservas.
4. Encerre a sessão e consulte a agenda novamente. Espere 401. Verifique também que `/health` retorna 200.
5. Execute o mesmo roteiro pela interface web. Depois da validação, mantenha o Swagger restrito ao grupo autorizado ou desabilite-o.

O teste automatizado reproduz esse fluxo e dispara duas reservas concorrentes. Ele cria cadastros com nomes fictícios e cancela as consultas que criou, por isso use um banco de teste:

```sh
export AGENDA_URL=http://localhost:8080
export AGENDA_LOGIN=admin
read -rs AGENDA_PASSWORD
export AGENDA_PASSWORD
python3 scripts/smoke.py
```
