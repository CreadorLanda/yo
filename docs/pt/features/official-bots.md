# Bots oficiais

O ZwoSocial corre alguns bots próprios. São bots normais sobre o SDK público, com chaves próprias e em modo privado, a menos que um grupo lhes dê mais. Por isso não recebem nada que um bot de terceiros não receberia. O código e a operação estão em `official-bots/README.md`.

## Tarefas e standup (#334)

- **`/task`** cria, lista, conclui e atribui tarefas. Cada uma tem um cartão com os botões **Feita** e **Fico eu**, e o bot avisa quando chega o prazo.
- **`/standup`** publica no grupo, à hora marcada ("dias úteis às 9h30"), um formulário de três perguntas. No fim da janela publica um resumo com os planos, os bloqueios e quem não respondeu. As respostas apagam-se depois do resumo.
- **`/digest`** envia um resumo semanal às segundas.

Funciona em modo privado e não precisa de integrações. Exportar tarefas chega com os conectores (#337).

## GitHub (#340)

- **`/repo`** escolhe o repositório que a conversa usa. Num grupo só os admins o podem fazer, e são eles que decidem quem pode mudar coisas (toda a gente, ou admins e moderadores) e se a IA escreve as descrições.
- **`/issue`** transforma o que alguém diz numa issue. **`/pr`** abre um pull request a partir de um ramo.
- **`/gh`** lista, mostra, fecha, reabre, comenta e junta.

O que o torna seguro:

- **Cada pessoa age como ela própria.** Liga a sua conta GitHub (Definições → Apps ligadas) e deixa o bot usá-la. É o GitHub que decide o que pode fazer, e retirar o bot aí pára-o de imediato. O bot nunca vê um token.
- **Nada muda sem um sim.** O texto da issue ou do pull request aparece primeiro, pode ser editado, e só quem o pediu o pode criar. Fechar, reabrir, juntar e comentar perguntam em privado.
- **Nada acontece duas vezes.** Um segundo toque encontra o primeiro. Se a resposta do GitHub se perder, o bot diz que pode ter acontecido e não volta a enviar. Juntar só abrange o commit que foi mostrado.
- **A IA é opcional e identificada.** Recebe o texto do comando, os títulos dos commits e os nomes dos ficheiros, nunca o código nem outras mensagens. Sem ela, acima do limite diário, ou quando falha, ficam as palavras da pessoa.
- **Guarda-se pouco.** O texto de uma issue é apagado do bot assim que está no GitHub ou é cancelado, e ao fim de um dia em qualquer caso.

## Automations (#339)

O `/webhook` liga um grupo a outros serviços, e só os admins o podem usar:

- **Entrada.** Um admin cria um webhook com nome e imagem e recebe um endereço secreto. O que lá for publicado (texto, um cartão, botões) aparece no grupo com esse nome.
- **Saída.** Um admin liga um endereço https aos eventos do grupo: entradas e saídas de membros, mensagens que mencionam o bot e cliques nos botões dos webhooks. Os pedidos são assinados como os do gateway dos bots.
- **Manutenção.** Endereço ou segredo novo a qualquer momento, um teste, e um registo das últimas entregas.

O que o torna seguro:

- **O servidor nunca vê o texto.** O serviço publica no bot, não na API. O bot cifra a mensagem para o grupo e não guarda nada dela.
- **O grupo é avisado** quando um webhook é criado ou apagado, e, antes de sair qualquer evento, para que servidor e que eventos.
- **Nada passa por uma pessoa.** Cada mensagem mostra o bot como autor e o nome do webhook.
- **Nada chega à rede interna.** Os pedidos de saída vão só para endereços públicos, verificados depois de resolver o nome, e nunca seguem um redirecionamento.
- **Um grupo não pára os outros.** Os limites ficam abaixo do que suspenderia o bot.

Como se usa, com exemplos de `curl`: `developers/i18n/pt/docusaurus-plugin-content-docs/current/guides/webhooks.md`.

## Moderação (#333)

- **Boas-vindas e regras.** Dá as boas-vindas aos novos membros e pode mantê-los silenciados até aceitarem as regras.
- **Comandos de admin.** `/warn`, `/mute`, `/kick` e `/ban`, com avisos que sobem de um aviso para silêncios e depois remoção.
- **Filtros de conteúdo.** Com leitura total, filtra links, palavras proibidas, flood, mensagens repetidas e modo lento.

Só faz o que os admins do grupo permitem, e cada permissão é anunciada:

- **"Deixar moderar membros"** deixa-o silenciar, remover, banir e apagar mensagens. Nunca age sobre admins nem moderadores, e é o servidor que o garante.
- **"Deixar ler todas as mensagens"** é precisa para os filtros de conteúdo. Sem ela os filtros nunca correm, e o `/mod` di-lo.

Cada acção fica como aviso no grupo e na actividade de bots do grupo, e pode também ir para um registo de moderação noutra conversa. O conteúdo das mensagens nunca é guardado.

## Lembretes e agendamentos (#332)

- `/remind` lembra-te a ti, a alguém da conversa ou à conversa inteira, uma vez ou a repetir. O "quando" escreve-se em português ou inglês, por exemplo "amanhã às 9", "in 10 minutes", "todas as segundas às 10:00" ou "dias úteis às 8h30", ou escolhe-se na app.
- `/schedule` publica uma mensagem mais tarde, uma vez ou a repetir.
- `/reminders` mostra em privado o que está agendado, com um menu para cancelar.
- `/timezone` e `/quiet` definem o fuso horário e as horas de silêncio de cada pessoa.

O comportamento que importa:

- **Modo privado.** Só vê os seus comandos e botões.
- **Reinícios.** Os trabalhos sobrevivem a reinícios.
- **Execuções perdidas.** Um lembrete único perdido é entregue na mesma, marcado como atrasado. Uma execução recorrente perdida é saltada e nunca recuperada.
- **Horas de silêncio.** Um lembrete para uma pessoa espera que as horas de silêncio dela acabem. Uma mensagem para a conversa inteira não espera.
- **Fusos horários.** As horas seguem o fuso de cada pessoa, e as mudanças da hora de verão mantêm a hora local.
