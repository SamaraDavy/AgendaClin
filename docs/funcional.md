# Documentação funcional

## Objetivo

Centralizar a agenda da clínica e permitir que a equipe acompanhe o atendimento desde o agendamento até seu desfecho.

## Funcionalidades

- Alternar entre modo claro e escuro no login e no painel. A escolha é mantida no navegador.
- Visualizar dia, semana ou mês em calendário ou lista e filtrar os horários por profissional.\n- Selecionar diretamente intervalos livres de 15 minutos na agenda diária ou semanal; a API confirma a duração e os conflitos ao salvar.\n- Recolher ou expandir o menu, visualizar/ocultar a senha e acessar os controles pelo celular ou tablet.
- Criar, consultar, alterar, confirmar e cancelar agendamentos. Registrar atendimento realizado ou falta.
- Agendar diretamente um novo paciente informando nome e telefone na agenda, ou selecionar um paciente cadastrado. O cadastro rápido é salvo junto com a consulta.
- Pesquisar pacientes por nome ou telefone, cadastrá-los e editar seus contatos. Consultar profissionais, serviços e convênios.
- Com o perfil de administrador, cadastrar e editar profissionais, serviços e convênios.
- Acompanhar o resumo de hoje: consultas não canceladas, confirmadas, faltas e intervalos futuros livres de 15 minutos por profissional. Os indicadores respeitam o filtro por profissional; serviços longos exigem intervalos consecutivos. Cada indicador abre o detalhamento dos registros que compõem seu total; nos horários livres, é possível selecionar um intervalo e iniciar o agendamento do profissional correspondente.
- Exibir a duração cadastrada junto ao nome de cada serviço no formulário de agendamento. A duração efetiva de uma consulta depende do serviço escolhido, e não do intervalo de 15 minutos entre horários de início.\n- Confirmar, reagendar e cancelar consultas por ações rápidas; as canceladas ficam na lista e na visão mensal para preservar o histórico.

## Regras de negócio

1. Toda consulta vincula um paciente, um profissional, um serviço e o usuário responsável por sua criação. O convênio é opcional e, quando ausente, a consulta é particular.
2. O expediente inicial é de segunda a sexta, das 8h às 18h, no fuso `America/Sao_Paulo`. A configuração permite ajustar as horas de abertura e fechamento e o fuso da clínica. A API recebe a hora local e persiste o intervalo em UTC.
3. O início deve estar no futuro e em uma marca de 15 minutos. O serviço define a duração, entre 15 e 480 minutos em múltiplos de 15. Toda a consulta deve caber no expediente. A duração gravada é preservada ao editar o cadastro do serviço ou alterar uma consulta mantendo o serviço e o início. Ao trocar o serviço ou o horário de início, aplica-se a duração atual do serviço escolhido.
4. Consultas não canceladas bloqueiam o horário tanto do profissional como do paciente. Consultas consecutivas podem ocupar intervalos contíguos. A API verifica conflitos dentro de uma transação, inclusive quando duas pessoas tentam reservar o mesmo intervalo simultaneamente.
5. A consulta começa como **Agendado**. A equipe pode confirmar, cancelar, registrar atendimento ou registrar falta. Uma consulta **Confirmada** pode ser cancelada, realizada ou marcada como falta. O registro de atendimento e de falta só é permitido a partir do horário de início.
6. A edição fica disponível para consultas agendadas ou confirmadas. **Cancelado**, **Realizado** e **Faltou** são estados finais. O cancelamento libera o intervalo e preserva o registro no histórico.
7. O login é obrigatório. O primeiro acesso é provisionado como administrador por configuração do ambiente.
8. Somente administradores acessam **Usuários**. Podem pesquisar recepcionistas por nome ou login, cadastrar contas e editar nome, login e senha. Podem desativar ou reativar recepcionistas pela coluna Status. A desativação impede o login e invalida as sessões anteriores, preservando o histórico de agendamentos; reativar exige novo login com a senha atual. A tela não permite alterar administradores nem promover contas.
9. Ao criar uma consulta, informe um paciente já cadastrado ou os dados de um paciente novo (nome e telefone), nunca ambos. O cadastro rápido e a consulta são persistidos na mesma transação; se a reserva falhar, o paciente não é criado. Um nome e telefone já existentes devem ser selecionados no cadastro, evitando duplicidade.
10. O login é único e não aceita espaços internos. A senha deve ter de 12 a 256 caracteres. Na edição, deixe o campo vazio para manter a senha atual. A troca invalida as sessões anteriores na próxima solicitação. A recuperação por autoatendimento permanece fora do escopo.
