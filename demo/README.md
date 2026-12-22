# AgendaClin para apresentação

Acesse a [demonstração online](https://agendaclin-samara.onrender.com/painel.html#agenda).

Use apenas a branch demo/render-gratis. O arquivo render.yaml desta branch define um único serviço Docker Free, sem disco ou banco externo. No Render, selecione o Dockerfile.demo e a verificação /health. Confira se o plano exibido é Free antes de confirmar. Se houver pedido de cartão, interrompa o processo.

Defina dois segredos exclusivos de 12 a 256 caracteres em Environment. Admin__Password corresponde ao login admin e Demo__SenhaRecepcao ao login recepcao. Não use senhas pessoais. O banco MySQL 8.4 é iniciado no mesmo contêiner, escuta somente em 127.0.0.1 e usa uma senha interna aleatória. A aplicação abre a porta HTTP indicada por PORT e requer HTTPS no navegador.

Cada inicialização recria as contas, os pacientes, os profissionais, os serviços e os agendamentos da semana. Alterações são temporárias. Use somente dados fictícios. Abra o endereço alguns minutos antes da apresentação e aguarde a tela de login. Se o serviço estiver suspenso, pode levar algum tempo para iniciar.

Para apresentar, filtre a agenda por profissional, alterne entre calendário e lista, escolha a próxima semana e cadastre uma consulta. Entre como recepcao para demonstrar as restrições dos cadastros administrativos. A conta admin pode gerenciar usuários. Não divulgue a senha de administração.
