# 📝 Changelog

> Histórico de todas as versões do Socialize.

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Não lançado]

### ✨ Added (Adicionado)

- Armazenamento: nas Definições, um ecrã novo mostra quanto ocupam os ficheiros de cada conversa neste telemóvel e permite apagá-los. Antes de apagar, diz quanto se pode voltar a transferir e quanto se pode perder. As mensagens ficam
- Informação da conversa: *Gerir armazenamento* passa a mostrar e a apagar apenas os ficheiros dessa conversa, em vez dos de todas

### 🗑️ Removed (Removido)

- *Verdade ou mentira* deixa de ser oferecido nas conversas, nas chamadas e nos canais. Os jogos que já estão numa conversa continuam a poder ser lidos
- O botão *Criar* no fim da fila de filtros da câmara, por enquanto

### 🐛 Fixed (Corrigido)

- Conversas: quem tem selo passa a ver o seu ao lado da própria fotografia, no topo do ecrã. Um toque explica o que significa
- Chamadas: no Android, deixam de travar quando se sai da app ou se apaga o ecrã. No iPhone, os vídeos e os sons da app deixam de cortar a chamada
- Entrada: se o número não for o da conta que estava no telemóvel, a app pergunta antes de continuar, em vez de criar outra conta. Um Android com o fuso da África Ocidental e a região de Portugal, Brasil ou EUA começa em +244
- Sessão: já não termina sozinha quando o telemóvel fecha a app a meio de a renovar, como acontece com um jogo pesado aberto. Se terminar, a app abre a entrada com o número já escrito, para voltar à mesma conta
- Trumuno: volta a abrir numa rede lenta. Trazia um ficheiro grande sem dizer que estava a caminho, e a app desistia. O Leba também passa a dizer, e os jogos ocupam bastante menos na rede
- Leba: com o telemóvel deitado, tocar por engano na barra de cima já não fecha o jogo a meio da corrida. Sair pede um segundo toque
- Jogos: um telemóvel em poupança de energia ou quente já não fica preso na qualidade mínima. No Leba, os carros deixam de poder ficar pretos ao voltar à app
- Bateria e calor: o fundo do tema Liquid desenhava-se sem parar atrás de cada ecrã aberto, também por baixo dos jogos. Agora fica parado onde não se nota, e nas conversas só se move enquanto estão à vista. O papel de parede animado e o brilho do selo também param (#846)
- Jogos: deixam de usar tudo o que o telemóvel dá, que o aquecia e travava o resto. Cada um começa no nível que aguenta, com 60 imagens por segundo no máximo, e 30 certas nos mais fracos. No Tombo e no Kalandula, um telemóvel antigo passa a ter uma pintura mais leve. O nome de um botão comprido, como *Mergulhar*, deixa de aparecer cortado (#846)
- Boneco: num telemóvel lento, o ecrã já não desiste enquanto desenha as roupas
- Modo de programador: *Aprender a fazer* abre o portal, em docs.zwosocial.com, na língua da app
- Jogos a dois numa chamada ou num live: se a pessoa escolhida não vier, já é possível escolher outra
- Bowling: a jogada das outras pessoas vê-se em direto, com a mira e cada bola. Antes, só aparecia no fim da vez
- iPhone: o som de um jogo e o fim de uma mensagem de voz deixam de interferir com a chamada
- Jogos numa chamada: ir ao chat e voltar já não recomeça o jogo. No Trumuno, a jogada continua de onde estava
- Chamadas: quem passa a chamada para outro aparelho deixa de a terminar para toda a gente. Um aviso atrasado de uma chamada que já acabou também deixa de tocar com a app aberta
- Boneco: quem ainda não atualizou a app não é convidado a dizer o género, porque essa versão o entregaria aos jogos de outros criadores
- Stories: os comentários privados ficam privados desde a publicação, também quando a rede cai nesse momento, e *Tentar de novo* só aparece no aviso da story que falhou
- Registo: o último passo continua quando as notificações não se conseguem registar. Uma conta criada numa app antiga já não fica com as chamadas desligadas
- Sondagens: se o segundo voto falhar, volta-se ao primeiro, que foi o que o servidor guardou
- Conta: uma publicação a meio não sai na conta de quem entra a seguir no mesmo telemóvel, e a recuperação do PIN já não deixa saber que emails têm conta
- Publicações, reels, stories e posts de canais: se o telemóvel fechar a app durante o envio, ficam guardados e podem ser enviados de novo ou eliminados. Antes, desapareciam sem aviso. Atualizar a lista de stories também deixa de apagar os que falharam (#815)
- Publicações, stories e posts de canais: tentar de novo deixa de publicar em duplicado quando só a resposta se perdeu (#815)
- Chamadas: com auscultadores ou Bluetooth, o som sai por eles, também em chamadas de vídeo e de grupo. O botão do altifalante continua a poder tirá-lo de lá (#815)
- Sondagens: todos os votos são enviados, e os votos dos outros aparecem em direto. Antes, muitos ficavam só no ecrã de quem votou (#814)
- Mensagens: uma foto ou um áudio que já não se consegue ler deixa de prender a conversa. Fica como não enviado e o resto segue. Depois de instalar uma versão nova no iPhone, o que esperava por rede volta a ser encontrado (#814)
- Notificações: uma mensagem que o telemóvel não consegue abrir aparece como *Nova mensagem*, sem texto interno (#814)
- Lives: quem passa algum tempo noutra app volta ao live, em vez de ler que terminou (#814)
- Registo: quem fecha a app a meio continua no passo em que estava. Antes entrava direto, com uma conta sem nome. As contas que ficaram assim são convidadas a escolher o seu, e já podem receber a primeira mensagem (#813)
- Registo: o último passo vem com as duas opções ligadas. Quem seguia sem lhes tocar não aparecia na pesquisa nem recebia avisos de mensagens. A quem já tem conta e ficou com elas desligadas, a app pergunta uma vez se as quer ligar (#813)
- PIN da conta esquecido: é possível escolher um novo com um código enviado por email, também num telemóvel novo, antes de entrar (#813)
- Registo: cada erro diz a causa certa. Um email que já é de outra conta deixa de gastar o código, e várias pessoas na mesma rede deixam de se bloquear umas às outras (#813)
- Definições: a opção *Conta pública* pode ser mudada depois do registo. Quem já tem uma conversa com uma conta privada volta a ver o seu perfil (#813)
- Conversas: deixam de faltar mensagens a meio depois de muito tempo sem rede. Quem já tem buracos numa conversa recupera-os ao subir nela (#812)
- Mensagens: quem troca de telemóvel ou volta a instalar a app passa logo a ler e a ser lido nos grupos e nas conversas a dois. Antes, as mensagens podiam ficar fechadas até alguém entrar ou sair do grupo, ou abrir a conversa (#812)
- Grupos: uma mensagem deixa de ficar presa no relógio depois de alguém entrar ou sair (#814)
- Chamadas: uma falha de rede deixa de desligar a chamada. A app mostra *A ligar de novo…* e espera até 30 segundos. Quando alguém desliga, termina logo, como antes (#812)
- Chamadas: se um telemóvel cair a meio, a chamada seguinte toca, pode ser cancelada ou recusada, e deixa chamada perdida. Antes, podia ficar presa à anterior até quatro horas (#812)
- Canais: as fotos e os vídeos ficam guardados enquanto a publicação existir. Eram apagados ao fim de 30 dias (#812)
- Fotos, vídeos e outros ficheiros chegam numa rede lenta. O servidor cortava qualquer transferência aos dois minutos, e agora dá tempo conforme o tamanho (#812)
- Kalandula: cair à água deixa de ser um atalho. Volta-se à última tocha alcançada. Se o rio já a cobriu, segue-se para a próxima, mas cada troço que não se subiu soma 15 segundos ao tempo, e o jogo avisa (#807)
- Chamadas: tocam com a pessoa fora da app (#810). O último passo do registo desligava-as sem o dizer a quem não ativasse as notificações, e essas contas voltam a tê-las ligadas. A chamada passa a ir para todos os aparelhos da pessoa. Um iPhone toca mesmo sem permissão de notificações, e recebe um aviso com som quando o ecrã de chamada não pode abrir. Quem é puxado para uma chamada já a decorrer também passa a ouvir tocar na app
- Leba: o volante fica leve. Vira tudo com o que um polegar alcança, e o carro responde mais depressa
- Jogos: o Leba e o Tombo abrem no iPhone, tal como qualquer jogo de criador que vá buscar ficheiros seus
- No iPhone, com o bloqueio da app ligado, as capturas de ecrã deixam de sair pretas
- O separador Stories volta a mostrar um círculo por pessoa, sem grelha. Os stories de cada pessoa passam seguidos.
- Figurinhas: *Adicionar às favoritas* guarda a figurinha nas Favoritas, onde aparece logo, em vez de marcar só a mensagem. A mesma figurinha, enviada por outra pessoa, já não se repete lá
- Quem recebeu um selo depois de entrar na conta passa a vê-lo no seu próprio perfil e nas Definições
- iPhone: a fotografia escolhida para o fundo de uma conversa ou de um tema deixa de se perder quando se instala uma versão nova da app
- Bloqueio da app: tapa também os menus e as fotografias que estavam abertos, e os avisos de mensagens novas. Com *Imediatamente*, um iPhone podia voltar a bloquear logo a seguir a reconhecer a pessoa
- iPhone: o botão de fechar do ecrã do boneco volta a funcionar depois de se mudar alguma coisa. A pergunta que faz antes de sair aparecia por baixo do ecrã, sem se ver, e prendia todas as perguntas seguintes da app. O mesmo está corrigido na câmara, nas chamadas, na pesquisa, nas denúncias e ao criar um grupo, um canal ou um tema
- Galeria: a página de um jogo ou de um mod deixa de ter um segundo botão invisível no topo, que o leitor de ecrã encontrava
- Mundos 3D: num telemóvel muito fraco, que leva perto de meio segundo por imagem, o mundo passa também a baixar o detalhe para correr melhor. Antes, esses eram os únicos que não recebiam essa ajuda
- Conversas importadas do WhatsApp: já é possível responder às mensagens e guardar as figurinhas. A citação segue cifrada com a resposta, para que a outra pessoa também a veja, e indica que veio do WhatsApp
- Conversas importadas do WhatsApp: ao andar para trás, as mensagens deixam de se repetir ou de desaparecer enquanto as fotografias ainda estão a ser enviadas
- Eventos: o link do calendário mostra o endereço `api.zwosocial.com`. Os links criados antes continuam a funcionar
- Conversas: a cor ou a fotografia escolhida como papel de parede de uma conversa volta a aparecer nela. Estava a ver-se sempre a do tema
- Bowling no iPhone: a pista aparecia ampliada, com metade fora do ecrã. Volta a ocupar o ecrã inteiro
- Os posts e os reels publicados voltam a aparecer: a grelha tinha saído do perfil quando chegaram os Momentos, e só se chegava a eles por um link. Estão no perfil de quem publica e, para quem os pode ver, nos dados da conversa com essa pessoa
- A fotografia de quem publicou um post segue a escolha de privacidade dessa pessoa, como no resto da app
- Conversas: a pré-visualização de um link deixa de desaparecer do ecrã de quem envia assim que a mensagem chega ao servidor. O mesmo acontecia à citação de um story e às menções
- Eliminar a conta também apaga do servidor os ficheiros que ela carregou, e não só os registos.
- Segurança (#760): o ficheiro de uma mensagem view-once só se descarrega depois de a abrir, e fecha quando a visualização acaba; a foto de um grupo privado deixa de estar disponível a qualquer conta autenticada só porque existe um convite ativo; a capa de um direto segue a mesma regra de quem pode assistir; quem foi removido de um canal privado já não edita comentários antigos; um convite para chamada a dois respeita bloqueios e o período sem contacto; apagar ou substituir a cópia das chaves pede o PIN da conta, na app também; uma falha a cifrar com `MESSAGE_KEY` já não grava o texto em claro; e quem está em modo fantasma não recebe o toque de chamada
- Um PIN da conta ou um código errado conta só uma tentativa. A app renovava a sessão e repetia o pedido, e cada engano gastava duas

### ❌️ Added (Adicionado)

- Xadrez: o bot do Hélio começa com as aberturas dele. Um livro com cerca de 4800 posições, feito das partidas que jogou e verificado lance a lance
- Trumuno, Leba, Tombo e Kalandula: jogar com quem estiver à procura do mesmo jogo, em *Jogar com quem? → Qualquer pessoa*. Sem voz, só para maiores de 18, com denúncia e bloqueio
- Trumuno: um remate rasteiro ao canto, que seria golo, encontra uma vez em cada jogada quem defende a virar-se sobre as mãos e a tirar a bola com o pé. Não conta como tentativa, e nunca acontece num duelo
- Android: ao sair da app numa chamada de vídeo, a outra pessoa fica visível numa janela pequena
- Tombo: também se joga com o telemóvel na horizontal. Um botão vira o jogo, e a escolha fica guardada
- *Não te irrites*, pelas regras de Angola: 2 a 4 pessoas, três rolhas e dois dados, num pano com as casas riscadas a carvão
- iPhone: ao sair da app numa chamada de vídeo, a outra pessoa fica visível numa janela pequena
- Jogos a dois, nas chamadas, nos lives e nos grupos: quem abre escolhe com quem joga, em vez de ficar com quem chegar primeiro. As outras pessoas veem, e é possível trocar de adversário
- Chamadas de grupo cifradas de ponta a ponta. Se alguém tiver uma app antiga, a chamada segue sem cifra e o ecrã avisa
- Dicas nos ecrãs: na primeira vez em cada um, uma frase curta aponta para o botão certo. Nunca aparecem numa chamada, num live ou num jogo, cada uma aparece uma só vez por conta, e podem ser desligadas de imediato (#816)
- *Primeiros passos*, nas conversas de uma conta nova: fotografia, um amigo, a primeira mensagem, a cópia das chaves e um jogo. Cada linha leva ao sítio e fica marcada sozinha (#816)
- *Como funciona*, em Definições › Ajuda: os guias por tema, para ler quando for preciso, e o botão das dicas (#816)
- Reels gravados por partes: parar, virar a câmara e continuar, com cada parte à sua velocidade, de 0,3x a 3x, e a última pode ser apagada (#719)
- Jogo novo, Leba: um rali a descer a Serra da Leba verdadeira ao fim da tarde, só os ganchos (4 km) ou a serra toda, do planalto à planície (25 km). Joga-se com o telemóvel deitado, com volante ou setas, acelerador, travão e caixa P-R-N-D. A garagem tem dez veículos, cada um com a sua condução, da kupapata ao candongueiro. Corre-se a sós, em duelo ou com até quatro amigos na mesma sala. Os gráficos ajustam-se sozinhos a cada telemóvel, do mais modesto ao mais potente, e também podem ser escolhidos no menu. Quem bater de frente tem de recuar para sair
- Jogo novo, Tombo: uma corrida por cima dos telhados de um bairro, a sós ou com até sete amigos na mesma sala. Corre-se, salta-se, mergulha-se e cai-se. Passam os mais rápidos, e na final, sobre chapas soltas, ganha o último de pé. Cada pessoa é um kandengue, um boneco de pano feito a partir do boneco que já tem no Zwo, e os lugares vazios são ocupados por jogadores automáticos
- Criadores: `gather()` põe toda a gente mesmo no início, e esquece o último lugar que cada pessoa tinha alcançado
- Criadores: num mundo 3D, as pessoas podem mergulhar e cair aos trambolhões (`tumbles`), ser desenhadas pelo jogo (`cast`), e os bots podem entrar nas rondas (`plays`)
- O portal ZwoSocial Docs reúne os guias de mods e bots em português e inglês, com pesquisa, comandos para copiar e acesso direto às referências dos SDKs e da API.
- Burro: o 7 passa a ser a segunda carta mais forte, só abaixo do ás. Compra-se uma carta de cada vez, também quem já tem carta para jogar, sem o tempo parar. As cartas das vazas vão para o lixo e não voltam: quando o monte acaba, apanha-se a mesa
- Maka: quem tem cartas iguais de cores diferentes pode jogá-las juntas, se quiser. A última diz a cor e os efeitos somam-se
- Trumuno: quem está à baliza já não cai sempre nas curvas muito abertas. Corre com a bola até ao poste, apoia nele os dois pés e voa para o outro lado, em câmara lenta. Uma bola rasteira, uma curva mais suave ou uma que volte a entrar junto do mesmo poste ainda o batem
- Trumuno: quem remata passa a ser o boneco que cada pessoa fez no perfil, com a pele, o cabelo, a barba, os óculos, os brincos, o que tem na cabeça e o número da camisola. O equipamento continua nas cores da equipa. Num duelo, os dois telemóveis veem o boneco de quem está a rematar, e num golo enviado para a conversa vê-se quem o marcou
- Trumuno: colegas, adversários e público mudam de jogada para jogada. São 17 rostos, 20 penteados e 14 coisas para a cabeça
- O boneco começa por perguntar se é homem ou mulher, ou se a pessoa prefere não dizer. Pergunta uma só vez, e quem já tinha boneco conserva-o como estava. Todas as roupas e penteados continuam disponíveis para toda a gente, e a resposta pode mudar-se em *Corpo*
- Trumuno: personagens novas, com corpo inteiro, rosto, penteado e equipamento de pano que dobra a cada movimento. Quem está à baliza leva uma faixa de padrão africano em torno do peito. A dificuldade fica como estava
- Trumuno: o campo e o bairro foram refeitos, nos mesmos lugares. Terra batida, reboco lascado, chapas de zinco com ferrugem, roupa no estendal, um imbondeiro de tronco largo e um cabrito com pelo. À noite, os candeeiros iluminam o chão e há luz nas janelas
- Trumuno com mais 19 jogadas, 60 ao todo. Quem já tinha acabado as 41 continua logo na 42
- Trumuno com mais 21 jogadas, 41 ao todo, e com novidades: adversários que correm para a bola a cada toque, um pneu que passeia pela trave, defesas gigantes que só se contornam, miúdos por cima de quem se passa, quem corra a defender e jogadas de quatro toques. Quem já tinha acabado as primeiras 20 continua logo na 21
- Bloquear a app com Face ID, Touch ID ou impressão digital num só toque, em *Definições*, sem criar um código. O código do telemóvel também a abre, para quando a cara ou o dedo não são reconhecidos
- iPhone com iOS 26: a barra de baixo é a do próprio sistema. O vidro segue o dedo de um separador para outro, aumenta e dobra os ícones por onde passa, e assenta onde se larga
- Ludo com um tabuleiro novo: cores cheias, casas brancas com linhas firmes, moldura de madeira, estrelas e setas nas curvas. As peças são animais: galo, leão, elefante e sapo
- Ludo: o dado sai disparado, rola pelo ecrã inteiro a bater nas paredes, volta ao seu lugar e mostra o número
- Jogos mais difíceis. Papagaio: o vento é mais estreito, vira mais, já não leva o papagaio consigo e perdoa menos; o recorde de cada pessoa recomeça. Kalandula: o rio chega acima em 100 segundos, em vez de 150, e metade do caminho é dos troços mais difíceis. Bowling: a direção e o efeito do dedo contam mais. O Trumuno fica como estava
- Xadrez contra um dos founders: o Hélio, com elo "???", a bandeira do Zwo e muito para dizer. Por trás está o Stockfish, que responde em cerca de um décimo de segundo. O servidor precisa dele instalado (`apt install stockfish`); sem ele, a opção não aparece
- Voz no bowling e no *Verdade ou mentira*, os dois jogos que ainda não a tinham
- Criadores: `zwo check` lê também os tipos do projeto e diz a linha onde um nome está mal escrito, e o portal tem uma página para quem vem do Roblox
- Maka com efeitos na mesa inteira: um +2 ou um +4 cai com força, abala a mesa e voa até quem o leva; quem perde a vez vê o sinal chegar; uma cor nova enche a mesa, com as quatro forças a rodar à volta da carta; mudar o sentido mostra-se em grande; e *Maka!* aparece a toda a largura. Com *Reduzir movimento* fica só o carimbo
- Por baixo dos círculos de Stories, cada publicação aparece durante o tempo escolhido, de 1 a 72 horas, com 24 horas por predefinição. No perfil continua disponível. Deslize na horizontal para ver as imagens de um carrossel. Os reels têm vídeo e comentários.
- Ecrã *Jogar*: tem agora todos os jogos, também os que só se encontravam dentro de uma conversa (Kalandula, Papagaio, Trumuno e Bowling 3D). No Bowling treina-se a solo ou escolhe-se a conversa para uma partida
- Jogos 3D: enquanto o jogo abre, o ecrã diz "A abrir…" com o nome dele
- O anel nas cores do tema indica stories novos. Os círculos das pessoas cujos stories já foram vistos passam para o fim da fila.
- iOS 26: a barra de baixo e os botões de cima passam a ser do Liquid Glass do próprio sistema, no tema Liquid. Nos outros telemóveis ficam como estavam. Só numa build nova, porque traz código nativo
- Servidor: `AUTH_TEST_CODES_UNTIL` mantém os códigos de entrada na resposta até uma data, no máximo 14 dias à frente, para um servidor de testes que ainda não envia SMS. Acaba sozinho nessa data
- Diretório de bots (#327): em Descobrir há agora *Bots*, com os bots verificados por categoria e por pesquisa. A página de cada bot diz quem o faz, o que lê nos grupos, o que pede, os comandos e em quantos grupos está. Quem tem um bot pede a verificação em *Os teus bots*, e a resposta chega à Atividade, com o motivo se for recusada. Um bot sem selo só se adiciona pela ligação, com um aviso antes. A equipa aprova ou recusa em `/admin/bot-requests`, e cada decisão fica no registo.
- Pausar as notificações (#718): em *Definições → Notificações* pausa-se tudo durante 30 minutos, 1 hora, 8 horas, até às 8 da manhã ou 1 semana. A linha mostra até quando, e pode terminar-se a pausa antes. As notificações voltam sozinhas no fim, sem mandar de uma vez o que ficou para trás: isso está nas conversas e no separador Atividade. Com a app aberta, as chamadas continuam a tocar. Os avisos de segurança chegam sempre
- Eventos nos grupos (#336): no "+" de um grupo cria-se um evento com dia, hora, fuso horário, repetição, lembrete, local, descrição e chamada. O cartão mostra quem vai em números (*Vou*, *Talvez*, *Não*), e quando está a começar tem um botão para entrar na chamada. Quem vai recebe o lembrete e o aviso do início. Funciona sem rede. O evento vai para o calendário do telemóvel ou para um ficheiro `.ics`, e em *Definições → Eventos no seu calendário* há uma ligação privada para o Google Calendar, o da Apple ou o Outlook, que se pode mudar ou desligar. O nome e o resto vão cifrados: o servidor só sabe quando é e o que cada pessoa respondeu. *Adicionar ao meu calendário* precisa de uma versão nova da app; até lá, abre o ficheiro
- Posts e reels com as mesmas opções dos stories: *Os meus contactos*, *Os meus contactos exceto…*, *Partilhar só com…*, *Público* e *Amigos chegados*. Têm agora também comentários, com respostas e reações, e reações com qualquer emoji. Nos posts, quem publica pode configurar comentários anónimos, comentários privados e reações. Nos reels, pode ativar ou desativar os comentários. Precisa da migração 0122 no servidor antes da app
- Atividade: quem reagiu e quem comentou um post ou um reel, numa só linha por publicação, com o filtro *Posts e reels* e as suas próprias opções em Definições › Notificações
- Efeitos na câmara dos stories e dos reels: *A minha próxima vida*, *O meu ano*, *A minha identidade secreta* e *A minha alma gémea*. Uma linha de perguntas sobe ao lado da imagem, a câmara aproxima-se de cada uma e a resposta sai à sorte, com um cartão no fim que as junta. Um toque grava o efeito inteiro, com respostas novas de cada vez, e no editor pode ser retirado ou cortado. Pode ter um filtro ao mesmo tempo, também no vídeo publicado. Não há reconhecimento facial. O servidor tem de ser atualizado antes da app e precisa de `ffmpeg`; sem isso o botão não aparece
- **Criar para o Zwo** (#753, #754). Qualquer pessoa pode fazer jogos, mods, temas e filtros, experimentá-los no próprio telemóvel e pô-los na galeria. O que fazem corre fechado: não vê mensagens nem contactos, e pede licença para o resto. Só numa build nova, porque traz código nativo; o servidor precisa das migrações 0130 a 0141 e de uma chave de assinatura (`docs/pt/tech/deployment.md`, 4.6), e sem ela fica desligado
- Galeria: jogos, mods, filtros e temas feitos por outras pessoas, com pesquisa, categorias e favoritos. Antes de abrir seja o que for, vê-se o que vai saber e fazer, e isso muda-se em qualquer altura em *O que tenho*. Cada pessoa diz o ano em que nasceu, que fica só no telemóvel, e a galeria não mostra o que não é para a idade dela
- Mods: comandos, botões, mensagens de um tipo novo, páginas e jogos dentro da conversa, feitos por criadores. Pedem licença em cada conversa, dizem sempre "via" e o nome, e quem não tem o mod lê as palavras. Os três primeiros são nossos: Postais, Pares e Verdade ou Consequência
- Jogos com amigos: envia-se um convite, a outra pessoa toca em *Entrar* no cartão, e quem chega depois fica a ver. Se a rede cair, o lugar fica guardado, e quando volta o jogo continua de onde estava. As jogadas vão cifradas de um telemóvel para o outro. Também numa chamada e num direto
- Trumuno a dois: um duelo de cinco remates para cada um. Vê-se a linha a ser desenhada no telemóvel da outra pessoa e a bola a ir por ela
- Quadro da conversa: os jogos que têm resultados mostram quem fez melhor nesta conversa, entre amigos e entre todos. O que se faz num jogo fica também na conta e continua noutro telemóvel
- Modo programador, nas Definições: tornar-se criador, ligar um computador com um código, ver o caminho de cada versão, quem testa, os erros e os comentários. Ler o código do `zwo dev` abre no telemóvel o que está no computador e muda a cada gravação, com consola, fluidez, o que guarda e o que pode
- Em teste: convites para experimentar antes de sair, que dizem o que o criador vai saber, e comentários com imagem do ecrã, que só segue depois de vista e junta por quem escreve
- Uma versão em teste também se joga com amigos: abre-se uma mesa com ela, só entra quem está no teste, e aos outros a app diz a quem pedir. Quem cria tem a página *Sala*, que mostra quem está, o tempo de resposta e o que todos sabem, e deixa experimentar com a rede lenta ou sem rede
- Um criador fala com a equipa sobre uma recusa, algo que foi desligado, um aviso ou a conta fechada, e a resposta chega à Atividade
- Criar no computador: `npx zwo new` começa um jogo, um mod ou um tema a partir de algo que já funciona, e abre o Zwo Studio, com até oito telemóveis a jogar juntos no ecrã. A cada gravação, muda em todos, e ninguém sai da mesa. `zwo check` diz o que o servidor diria, `zwo test` joga os testes, e `zwo submit` leva à galeria
- Para fazer jogos: o pacote `@zwosocial/games` para qualquer jogo web, um addon para o Godot 4 e um pacote para o Unity, que ainda não foi aberto num editor. Sete jogos por onde começar, já acabados, em claro e em escuro
- Jogos 3D com amigos (`@zwosocial/world`): um ficheiro já é um jogo. Há 118 peças redondas, do embondeiro ao candongueiro, chão, água, céu e vento, e gente com cara, cabelo e roupa à escolha que corre, salta, trepa, nada, senta-se e conduz. Até oito amigos entram no mesmo mundo sem uma linha sobre rede, e quem quiser mais escreve as suas regras em poucas linhas
- O seu boneco: faz-se uma vez, em frente ao espelho, e é a sua figura em todos os jogos em 3D. Escolhem-se a pele, o corpo, a cara, o cabelo, a barba, os óculos, os brincos, a roupa e o que vai na cabeça, do chapéu ao hijab, no perfil, em *O que tenho* ou ao entrar pela primeira vez num jogo em 3D. Os seus amigos veem-no como foi feito, mesmo que mude a meio do jogo, e o boneco fica na sua conta. Em cada jogo escolhe-se se aparece: se não, ou com outro nome, o jogo vê um que é só dele
- **Kalandula**, um jogo 3D nosso: o rio sobe, e sobem-se as quedas com até sete amigos, por pedras, folhas que cedem, troncos que rodam, baloiços e rajadas, até ao sino junto ao arco-íris. O caminho nunca é igual e ninguém fica de fora. Quem joga sem companhia corre ao lado da sua melhor subida
- Nos jogos 3D com regras, quem abre a sós não deixa ninguém de fora: a ronda recomeça quando os amigos chegam, e quem chega a meio lê logo o que é preciso para ganhar, ou quando joga. A sós, o tempo pára enquanto se responde a uma mensagem
- Num telemóvel com o sistema desatualizado, os mundos 3D dizem o que é preciso atualizar
- Nos mundos 3D qualquer peça sente quem lhe toca, a atravessa ou a pisa, e o nome dos pontos lê-se em português e em inglês
- Os temas e os filtros do `zwo new` trazem testes que os leem e desenham. O `zwo check` abre os mods e os mundos 3D e recusa, com a linha, o que não chega a abrir. O comando `run` do projeto corre antes de verificar, construir ou enviar
- Mundos 3D feitos com as mãos, no Studio: `npx zwo new minha-ilha` cria uma ilha pronta a jogar, e no separador *Mundo* arrastam-se peças, levanta-se e pinta-se o chão e escolhe-se a luz. *Jogar* leva logo lá para dentro. O editor mostra até onde se salta, diz o que ninguém alcança e corrige com um toque. Um modelo `.glb` larga-se no mundo e fica na prateleira. Um agente de IA também constrói, com sete ferramentas novas
- Jogos 3D com regras sem escrever código: escolhe-se em frases quem ganha (quem chega primeiro, quem tem mais moedas, o último de pé, quem fica mais tempo sem cair, ou ninguém), as rondas, a contagem, as vidas, duas equipas e o pódio. E começa-se de um mundo vazio ou de um jogo já pronto: um percurso, moedas contra o relógio, uma corrida ou uma aldeia para estar com amigos
- Para quem revê, dentro da app: o que mudou, correr a versão, aprovar ou recusar com razão, denúncias e avisos. O que a equipa desligar pára em todos os telemóveis, com a razão
- Páginas públicas em `zwosocial.com/z` para cada criação e cada criador. Uma ligação dessas abre a app e aparece como cartão na conversa
- Um vídeo nunca se perde em silêncio: se a câmara se fecha, se a pessoa sai da app ou se o telemóvel fica sem espaço, o que já estava filmado fica guardado
- Filtros iguais em todo o lado: na câmara, nas fotos, nos vídeos, nas stories, nas chamadas e nas lives, e o que se vê é o que é enviado. Há vinte nossos, cada um com a sua força, já postos na foto antes da escolha. Também se criam no telemóvel, com dez controlos e uma curva, e enviam-se para a galeria. Um filtro da galeria abre a câmara já posto. Num telemóvel que não aguente, o filtro baixa a qualidade ou sai sozinho, e a câmara ou a chamada continua
- Filtros feitos no computador: três modelos no `zwo new`, um palco no Studio com a webcam ou fotos de exemplo, e a linha exata de cada erro
- Temas da galeria: experimentam-se antes de usar e volta-se ao anterior com um toque. *Publicar*, no editor, envia mesmo o tema para a galeria
- Pré-visualização de links depois do envio: a mensagem segue de imediato, com um esqueleto no lugar do cartão, e o cartão aparece quando fica pronto, para quem envia e para quem recebe. Funciona também nos posts dos canais. É sempre o telemóvel de quem escreve que lê a página, e nas conversas o cartão continua cifrado de ponta a ponta
- Enviar para o ZwoSocial a partir de outra app: ao partilhar fotografias, vídeos, documentos, texto ou um link e escolher o ZwoSocial, abre-se a lista de reencaminhar, com pré-visualização e legenda, para enviar para até cinco conversas e para o estado ao mesmo tempo. Cada ficheiro é carregado uma só vez, cifrado como qualquer outro. Num iPhone aparece como «Abrir com» ou «Copiar para o ZwoSocial» num ficheiro. Só numa build nova: muda o código nativo, não vai por OTA
- Termos de Utilização: antes do registo, e antes de qualquer outra coisa na app, é necessário ler e aceitar os termos e a Política de Privacidade. O pedido aparece também a quem já tem conta, uma vez, e de novo se os termos mudarem. O servidor guarda que versão cada conta aceitou e quando. Os termos completos ficam também em *Definições → Sobre*, ao lado da Política de Privacidade, que passa a abrir na língua da app.
- Importar do WhatsApp (#771), em Definições e nos dados de cada conversa: a app lê a exportação que o próprio WhatsApp cria, de uma conversa a dois ou de um grupo, e coloca as mensagens no seu lugar, com as datas originais, as fotografias, os áudios, as figurinhas e os documentos, marcadas como importadas e só visíveis para quem importa. Um guia explica como exportar no Android e no iPhone. No Android, o ZwoSocial aparece na lista de aplicações da exportação; no iPhone, o ficheiro abre-se com o ZwoSocial. O servidor guarda uma cópia cifrada no telemóvel, que volta num telemóvel novo com o PIN da cópia das chaves. `IMPORTS_MAX_BYTES` define o espaço de cada conta (1 GiB; 0 desliga a cópia).
- Pedido de confirmação de uma conversa importada (#771): antes de as mensagens aparecerem na conversa, a outra pessoa recebe um pedido cifrado com uma pré-visualização e confirma ou nega que a conversa é sua. Num grupo, um admin importa sem pedir, e os outros membros pedem a autorização de um admin. A resposta pode ser alterada, e sem confirmação a importação fica à parte, como arquivo.
- Notificações específicas (Definições › Notificações): em cada tipo de notificação, escolha se recebe todas, apenas as das pessoas, grupos, canais ou jogos que selecionar, ou nenhuma. *Receber apenas o que escolhi* desativa de uma vez as restantes. Os canais e os jogos passam também a ter o seu próprio interruptor. O que fica de fora continua nas conversas e na Atividade, e os avisos de segurança são sempre enviados. Num iPhone com as chamadas desativadas, uma chamada com a app aberta volta a tocar.
- Cartões de boas-vindas e de novidades: quem cria conta é recebido por cinco cartões que explicam o essencial (o que há na app, a privacidade, os stories, os jogos e o PIN da conta), e quem já cá estava vê uma só vez o que há de novo. Cada cartão tem um desenho próprio que se mexe com o dedo, no estilo das folhas dos selos e dos amigos chegados, e alguns levam diretamente ao que explicam. Não aparecem por cima do bloqueio, de uma chamada ou de um link que se abriu, ficam parados com "reduzir movimento", e voltam a abrir-se em Definições › Ajuda
- Segurança E2EE (#760): a signed pre-key passa a ser assinada com Ed25519 e o handshake recusa um bundle sem assinatura válida; o chat avisa quando a identidade do par muda; o número de segurança passa a ser igual nos dois telemóveis; quem ainda tem uma versão antiga da app é indicado como tal, e continua a conseguir escrever a quem já atualizou (o servidor tem de ser atualizado primeiro); envelopes repetidos (`soc1.` / `soc1g.`) são rejeitados; o logout explícito limpa os segredos e a chave SQLCipher; o SDK TypeScript recusa webhooks acima de 1 MiB
- Dois jogos nossos que se abrem de dentro da conversa (#753): Papagaio, para ficar no vento e subir, e Trumuno, futebol de rua em 3D em que se desenha o remate com o dedo. O jogo cresce da capa, veste as cores do teu tema e o que fizeste volta à conversa como um cartão, de onde a outra pessoa joga a seguir. Correm numa janela fechada: não veem mensagens nem contactos, e não chegam à internet. Só numa build nova, porque muda o código nativo
- GIF nas conversas (#751): o painel ganha uma aba entre os emojis e as figurinhas. Um GIF do telemóvel vai a mexer, cifrado como uma foto e com legenda, e os últimos ficam em *Os teus GIF* para enviar outra vez. Com a chave do KLIPY no servidor (`KLIPY_API_KEY`), há também os que estão em alta e a procura por palavra. Antes de falar com o KLIPY, a app diz o que ele recebe e pergunta, e desliga-se nas Definições. Com "reduzir movimento", um GIF fica parado até se abrir
- Ludo, para 2 a 4 pessoas: quatro peças cada uma, um dado lançado no servidor e o tabuleiro sempre visto do teu canto, com a cara de cada pessoa no seu. O dado cai, a peça anda casa a casa, e quem é apanhado volta para casa a deslizar. As peças têm forma além de cor, e as casas seguras têm uma cubata. O anfitrião escolhe partida curta, com duas peças, e se duas peças juntas fecham o caminho. Conta para o ranking. Precisa da migração 0109. Tal como o Burro, num servidor de produção só aparece com `PLAY_NEW_GAMES=true`.
- Kota, um jogo novo nas mesas, para 2 a 6 pessoas (#728): cada um leva o seu candongueiro da infância até ser kota. Gira-se a roleta de 1 a 10 e pelo caminho escolhe-se estudar ou trabalhar, a carreira, casar, a estrada da família ou a da carreira, e a casa; há filhos, dias de pagamento, imprevistos e empréstimos do banco com juros. No fim vende-se a casa, somam-se os zimbos (dinheiro só do jogo) e ganha quem tiver mais. A roleta e as contas são do servidor, e quem deixa passar o tempo tem a jogada feita pelo mais seguro. Conta para o ranking. Precisa da migração 0114. Tal como o Burro e a Sueca, num servidor de produção só aparece com `PLAY_NEW_GAMES=true`
- Sueca, a quatro e a pares: quarenta cartas, a manilha a valer 10, trunfo à vista e a contagem de cada mão, com o par sempre à tua frente. O anfitrião troca os pares e escolhe partida curta ou sem os pontos à vista. Se alguém sair, a mesa joga por essa pessoa até ao fim da mão; se voltar, retoma as suas cartas, e se não voltar a partida espera por quem ocupe o lugar, com os jogos guardados. Conta para o ranking das quatro pessoas. Precisa da migração 0108. Tal como o Burro, num servidor de produção só aparece com `PLAY_NEW_GAMES=true`.
- Ranking por jogo no Maka, Burro, xadrez, damas e 4 em linha: pontos, nível e vitórias seguidas, entre amigos ou entre todos os que escolherem aparecer. O teu lugar abre no editor do estado como um cartão, com as opções de qualquer outro estado (amigos chegados, duração, música, fundo), e quem é teu amigo desafia-te a partir daí. Escolhes quem te vê: amigos, todos ou ninguém
- Atividade: tudo o que chega por notificação e não é uma mensagem passa a ficar também neste separador. São as lives que começaram ou para que te convidaram, os jogos, as chamadas perdidas, os pedidos de conversa aceites, os convites para grupos anónimos e o que muda na segurança da tua conta. Cada linha tem um símbolo do tipo e abre no sítio certo. As menções em grupos recebidas com a app fechada, ou com as notificações desligadas, passam a ficar registadas ao abrir a app ou a conversa. Precisa da migração 0106 no servidor antes da app
- Quando alguém reage ou comenta uma story tua, recebes uma notificação e fica no separador Atividade, com o emoji que a pessoa usou. Tocar abre a story em quem reagiu, ou nos comentários. Precisa da migração 0116 no servidor antes da app
- Atividade agrupada: "Ana e mais 30 pessoas reagiram à tua story" é uma linha só, com as caras das últimas pessoas e a conta de cada emoji. Vale também para comentários, respostas, menções, publicações de canais e chamadas perdidas da mesma pessoa. As notificações também se juntam: a primeira chega logo, as seguintes vêm cada vez mais espaçadas e cada uma substitui a anterior
- Quem viu a tua story: quem reagiu aparece primeiro, com o seu emoji, e podes ver só quem deixou um deles. O emoji que a story mais recebeu aparece também por baixo dela
- Resumo das tuas stories quando acabam, no separador Atividade: visualizações, reações, comentários, os emojis mais usados e quem mais reagiu. Fica lá para quando o quiseres ver, sem notificação
- Filtros no separador Atividade: por ler, menções e respostas, stories, canais, chamadas, lives, jogos, apps ligadas, conversas e segurança. E os teus: *+* cria um com o nome e o que quiseres lá dentro, e tocar e segurar muda-o ou apaga-o
- Escolher o que recebo, na Atividade e em *Definições › Notificações*: cada tipo de aviso (reações, comentários, publicações de canais, jogos, lives, chamadas perdidas e o resto) chega por inteiro, só na Atividade ou não chega. Também se faz a partir de uma notificação, tocando e segurando. As entradas na tua conta e o que mexe na segurança avisam sempre. Precisa da migração 0117
- Burro, o jogo de cartas, para 2 a 6 pessoas: segue-se o naipe, quem não tem compra, quem já não encontra no monte apanha as cartas da mesa, e o último com cartas é o Burro. Quem ganha a vaza com a última carta dá a mão a quem está à esquerda ou à direita. As cartas são desenhadas por nós, com um rapaz, uma senhora e um soba no lugar das figuras, e o anfitrião escolhe quantas cartas leva cada um. Num servidor de produção só aparece com `PLAY_NEW_GAMES=true`, porque as apps já instaladas não o sabem desenhar: primeiro a app nova, depois a opção
- Bowling 3D nas conversas, para 2 a 6 jogadores: cada um joga à sua vez e os outros veem o lançamento em 3D. A pista é limpa e veste as cores do teu tema, em claro e em escuro; a bola pode levar uma faixa samakaka, kente ou bogolan. Arrasta-se para apontar, desliza-se para lançar e curva-se o dedo para dar efeito. Os pinos caem com física a sério, um strike dá trabalho e repete-se em câmara lenta, com sons nossos que se calam nas chamadas e, no iPhone, no modo silêncio. Abre-se na lista GAMES, nos detalhes da conversa ou no convite. As jogadas vão cifradas como mensagens da conversa, onde só aparece o convite. Há também treino para uma pessoa, com recorde guardado no telemóvel
- GAMES: nos grupos há um canto por baixo do cabeçalho, que se puxa ou se toca, e a lista dos jogos abre-se por cima da conversa, limpa e nas cores do teu tema. Cada jogo mostra as suas peças e diz quem já está à mesa e quantos faltam, e um toque senta-te ou abre a mesa. Nas chamadas e nas lives o botão dos jogos passa a dizer GAMES e abre a mesma lista. Faz-se tudo também com o teclado e com o leitor de ecrã.
- As mesas dos jogos têm peças nossas: no xadrez, o rei é um soba e o cavalo uma palanca; nas damas joga-se com rolhas, umas de metal para cima e outras de cortiça; no 4 em linha, com botões de camisa; e no Maka cada naipe tem a sua forma, flor, sol, folha ou lua. O tabuleiro e o anel de quem joga seguem a cor do teu tema
- Responder a várias mensagens de uma vez (#377): seleciona-as (até 10), toca em responder e a mensagem leva uma citação por cada uma, pela ordem da conversa. Antes de enviar tira-se uma citação ou cancela-se tudo, e tocar numa citação leva à mensagem original. Vale para texto; versões antigas da app mostram só a primeira citação
- Links com `www.zwosocial.com` e convites anónimos (`/a/…`) passam a abrir a app diretamente, como os outros links do nosso domínio (#703). Só numa build nova: muda o código nativo (o plugin e o `EXPO_PUBLIC_LINK_HOST` no `eas.json`), não vai por OTA
- Música dos stories de mais sítios: o som de um vídeo da galeria e, no iPhone, a biblioteca da app Música (canções compradas ou passadas do computador; as do Apple Music são protegidas e não aparecem). A biblioteca precisa de uma versão nova da app
- O som de um story vai sem os dados privados do ficheiro original, como o sítio onde o vídeo foi filmado ou o e-mail de quem comprou a canção
- Os vídeos dos stories, canais e winks deixam de levar o sítio onde foram filmados. O servidor tira-o também aos que chegam de versões antigas da app
- Stories: encolher uma foto ou um vídeo com o fundo desfocado, como no Instagram, em vez de encher o ecrã à força. O que vem da galeria e não tem a forma do ecrã entra já inteiro; com dois dedos aproxima-se, afasta-se, roda-se e arrasta-se
- Stories com até seis fotos e vídeos juntos (Disposição): em quadrados, em várias grelhas ou espalhados, com fundo desfocado ou de cor. As fotos juntam-se no telemóvel; com vídeos, o servidor faz um só vídeo (precisa de `ffmpeg` instalado, ver `docs/pt/tech/api.md`)
- Bot oficial do GitHub (#340): `/issue` e `/pr` escrevem uma issue ou um pull request para confirmar, editar ou cancelar antes de criar, e `/gh` lista, mostra, fecha, reabre, comenta e junta. Cada pessoa age com a sua própria conta, os admins escolhem o repositório e quem pode mudar coisas, e uma IA opcional escreve as descrições
- Apps ligadas (#337), nas Definições: Google Calendar, Gmail, Outlook, Calendly, Trello, Linear, Notion, Google Drive, GitHub e Slack. Cada uma tem o seu ecrã, onde se liga a conta, se escolhe o que ela avisa e que bots oficiais a podem usar, e se desliga quando quiseres. Precisa de `COMPOSIO_API_KEY` no servidor, que prepara o resto sozinho
- Avisos das apps ligadas, no telemóvel e no separador Atividade: um evento quase a começar (tocar abre a videochamada), um e-mail novo, uma reunião marcada ou cancelada, uma tarefa para ti, um comentário, uma mensagem no Slack, e nos repositórios ou quadros que escolheres os pull requests, issues, commits, estrelas e cartões novos. Os iguais juntam-se numa linha e numa notificação, e o que fazes tu não te avisa. Fica só uma linha de cada: o texto dos e-mails e das mensagens não é guardado. Precisa da migração 0116 e de `INTEGRATIONS_WEBHOOK_URL` no servidor
- Instagram e Facebook nas Apps ligadas (#337): uma story, um post, um reel ou o que publicas num canal teu pode ir também para lá, com os textos e stickers da story. Escolhe-se ao publicar, em *Também em*, ou deixa-se ligado para ir sempre. Precisa de uma conta Instagram Business ou Creator, e de uma Página no Facebook, que não aceita stories de vídeo. Quem tem o servidor precisa de `INTEGRATIONS_WEBHOOK_URL` e de `ffmpeg`
- Mensagens do Instagram e do Facebook na lista de chats, com a marca de onde vêm e a mesma conversa das do Zwo: fotos, citações e reações (as duas últimas só no Instagram), fixar, silenciar e arquivar. Podes escondê-las da lista, app a app. Cada mensagem da pessoa dá-te mais 24 horas para responder, e a conversa diz quanto falta: é uma regra da Meta, e sem mensagens dela durante esse tempo só na própria app. O servidor não guarda as mensagens; as primeiras palavras da última ficam fechadas com a chave do teu telemóvel, e só ele as lê. Não são encriptadas de ponta a ponta, porque a Meta e o serviço que faz a ligação as leem, e a conversa di-lo. Precisa da migração 0117
- Formulários de bots com campos já preenchidos e de várias linhas
- A live encolhe para uma janela pequena, como as chamadas: a seta, o gesto ou o botão de voltar deixam-na a tocar por cima da app enquanto lês e respondes a mensagens. Arrasta-se para onde quiseres e um toque volta à live
- Aviso quando alguém entra em direto: num grupo teu, um contacto nas Stories, ou quando te convidam para ver ou apresentar. Chega com a app fechada, respeita as conversas silenciadas e desliga-se em Definições › Notificações › Lives
- Na live vê-se quem está a ver (as fotos no topo) e quem acabou de entrar. Fora dos grupos, os nomes só aparecem a quem apresenta e modera
- Jogar sem sair de onde se está: um botão na chamada (também em grupo) ou no direto abre Maka, xadrez, damas ou 4 em linha por cima do vídeo que já existe, e o jogo muda-se ou fecha-se ali mesmo. No direto joga quem está em palco e quem assiste vê os jogadores e o tabuleiro, com comentários e corações; as cartas de Maka nunca lhes chegam. No menu de anexos da conversa envia-se um jogo: o cartão leva sempre à mesa que estiver aberta, ou abre uma. Precisa da migração 0101
- Mesas de jogo com voz e vídeo: Maka (2 a 4 pessoas), xadrez, damas e 4 em linha, com as caras de quem joga à volta do jogo e até 6 pessoas por mesa. Abre-se no separador Conversas ou dentro de uma conversa, só para amigos, com pedido ou aberta a todos. Uma mesa partilha-se num estado, e quem não é amigo pode pedir para entrar. *Jogar com alguém agora* encontra um desconhecido para jogar (18 anos, câmara e microfone desligados até os dois aceitarem, bloquear e denunciar à mão), e os jogos favoritos avisam quando alguém quer jogar. As mesas seguem o tema da app: no Liquid, as caras, os painéis e os tabuleiros são de vidro sobre a cor em movimento, em claro e em escuro
- O fundo em movimento do tema Liquid aparece também na versão web, que até agora mostrava só uma cor lisa
- Links partilhados no nosso domínio e páginas novas: perfis, convites de grupo (também os anónimos), canais, bots, diretos, publicações e stories partilham-se como `https://zwosocial.com/…` (os links antigos continuam a abrir). A página que um link abre sem a app tem o tema Liquid da app e o logo: fundo escuro com luz em movimento, cartão de vidro, botão "Abrir na app" e as lojas; num perfil, a inicial do nome, o selo e a bio. Fala português ou inglês conforme o browser e mostra uma imagem do Zwo na pré-visualização do WhatsApp e outras. Precisa que `zwosocial.com` encaminhe esses caminhos para o servidor (ver `docs/pt/tech/api.md`)
- Cópia das chaves com PIN (Definições › Privacidade): guarda as chaves de encriptação fechadas com um PIN de 6 dígitos que a Zwo não vê, para abrir as mensagens antigas num telemóvel novo. Três PINs errados não custam nada, depois cada tentativa espera mais (1 h até 7 dias) e a décima errada apaga a cópia. O aviso de mensagens que não abriram leva diretamente a recuperar. O servidor precisa de `KEY_BACKUP_SECRET` e da migração `0099_key_backups`
- Selos de verificação: tocar num selo abre uma folha com o selo em grande, o que significa, como é atribuído e "Saber mais", que leva ao artigo sobre selos no site da Zwo. O selo aparece também nos detalhes de um contacto
- Selos na app: pessoas, canais e bots mostram o selo que a equipa lhes deu, cada tipo com a sua forma e cor (verificado em gota azul, marca em losango dourado, instituição em hexágono verde, oficial Zwo em gota violeta com um Z). Aparece no perfil, no perfil de outra pessoa, no topo da conversa, na lista de conversas, na pesquisa, nos canais, no Explorar e nos bots; no perfil e no topo de um canal o selo tem um brilho que passa de vez em quando (parado com "reduzir movimento"), e tocar nele explica o que significa. O servidor passa a enviar o tipo (`verification` em utilizadores, canais e bots, `peer_verification` nas conversas). Os selos de pessoas só aparecem depois do deploy do servidor; canais e bots já verificados mostram o selo azul até lá
- Criar piscadelas a partir de fotos, GIFs e vídeos (#680). Na aba das piscadelas, ao lado dos stickers, "As minhas piscadelas" tem um quadrado para criar: uma foto passa pelo editor dos stickers (enquadrar, rodar, escrever), um GIF ou WebP animada vai tal como está e um vídeo é cortado em até 6 segundos e comprimido. Cada piscadela tem no máximo 6 segundos e 3 MB, fica só no telemóvel (até 30 por conta) e vai cifrada como uma foto. Toca como as outras (ao ler, "Ver de novo"), parada com "reduzir movimento" e sem som quando o telemóvel está em silêncio. O servidor passa a limitar todas as piscadelas a uma a cada 3 segundos e 30 por hora por conversa e remetente, e recusa ficheiros de piscadela acima de 3 MiB; quem recebe pode denunciar uma piscadela feita a partir do menu dela
- Abanões e piscadelas ao estilo do MSN (#126). Um abanão faz tremer o ecrã da outra pessoa, com vibração e um som curto (que respeita o modo silêncio); só em conversas a dois já aceites, um a cada 15 segundos e no máximo 12 por hora por conversa, garantido pelo servidor, e a app diz quanto falta. Na conversa aparece como uma linha ao centro ("A Ana deu-te um abanão!") e a notificação diz o mesmo. As piscadelas são seis animações próprias do ZwoSocial (beijinho, corações, gargalhada, festa, fogo, olá) que tocam por cima da conversa, para quem recebe e para quem envia, com "Ver de novo" na bolha. Só toca o que acabou de chegar (menos de um minuto), e com "reduzir movimento" o ecrã não treme e a piscadela só aparece e desaparece. Os dois estão em Anexos, num botão debaixo dos quadrados, e podem ser desligados em cada conversa na privacidade avançada. Precisa da migração 0098
- Verificação paga ao mês: preços por selo em kwanzas e dólares, referências Multicaixa pela ProxyPay que dão ou prolongam o selo quando são pagas (aviso da ProxyPay e verificação de 5 em 5 minutos), pagamentos registados à mão pela equipa, selos pagos que caducam 3 dias depois do fim do período e os números da receita no painel (este mês, mês passado, total, receita mensal recorrente, por selo, renovações). Precisa da migração 0097 e das variáveis `PROXYPAY_*` (ver `docs/pt/tech/admin-panel.md`)
- API do painel de administração da equipa (`/api/admin`): papéis da equipa (owner, admin, moderator), tipos de verificação para pessoas, canais e bots (verificado, marca, instituição, oficial), números gerais da plataforma, pesquisa e um registo de todas as mudanças. Só quem é da equipa vê estas rotas. Precisa da migração 0096 e de pôr o primeiro owner à mão (ver `docs/pt/tech/admin-panel.md`)
- Stories colaborativas avisam quem participa (#654): convite, convite aceite, nova parte (com push agrupado, "3 pessoas acrescentaram") e remoção chegam por push e ficam no separador Atividade; recusa, saída e fim da story aparecem só na Atividade. Quem aceitou e ainda não acrescentou recebe um aviso 2 horas antes de a story terminar, que abre a câmara. Tocar num aviso abre a story ou as Stories colaborativas com essa story em destaque (ou uma linha a dizer porque já não está lá). O ecrã e o novo badge de convites pendentes no separador Stories atualizam-se sozinhos. Os pushes do servidor (Atividade e stories colaborativas) passam a vir no idioma da app (português ou inglês)
- Banner de mensagem dentro da app e mini chat (#656): com a app aberta, uma mensagem de outra conversa aparece num banner do Zwo (foto, nome ou grupo e quem escreveu, uma linha da mensagem), em vez da notificação do sistema. Fecha sozinho ou ao deslizar para cima, e mais mensagens da mesma conversa atualizam o mesmo banner. Tocar ou puxar para baixo abre um mini chat por cima do ecrã atual, com as últimas mensagens (scroll para trás, miniaturas de fotos e vídeos), a caixa de resposta já com o teclado e "Abrir conversa". As respostas vão cifradas pelo mesmo caminho da resposta rápida, ler marca a conversa como lida e uma story por baixo fica em pausa. As regras de sempre mantêm-se: nada para a conversa aberta, para as próprias mensagens, para conversas bloqueadas não reveladas nem para conversas silenciadas, salvo menção
- Repartilhar uma menção (#655): quem é mencionado numa story (autocolante ou @ na legenda) vê "Mencionado/a em…" no cabeçalho, com quem o mencionou e onde, e um botão "Adicionar ao estado" que abre o editor com a mesma foto ou vídeo. A repartilha mostra "Repartilhado da menção" no cabeçalho e na folha do público, com ligação para a original enquanto ela existir. O autor original recebe um aviso na Atividade e um push, e a repartilha nunca chega a quem ele bloqueou ou escondeu a original, mesmo depois de a apagar. O autor pode desligar a repartilha em cada story ("Permitir que quem menciono repartilhe") e escolher o valor por omissão em Definições › Privacidade. Precisa da migração 0095

### ✏️ Changed (Alterado)

- Leba e Trumuno mais leves nos telemóveis antigos, com metade do desenho no Leba. O carro anda liso também a 30 imagens por segundo, onde antes tremia (#846)
- Lista de conversas mais leve: só se redesenha e só se grava o que mudou, e várias mensagens seguidas fazem um pedido em vez de um por cada (#846)
- Tombo: uma partida passa a ter quatro rondas, de oito a um. Quem é eliminado fica a assistir até haver vencedor
- A app ganha presença: cada separador abre com o seu nome em grande, que passa para a barra ao rolar; nas conversas, as caras e os nomes são maiores, a última mensagem ocupa duas linhas e a pesquisa está sempre à vista; a barra de baixo flutua sobre a lista e o fundo fica mais calmo, para sobressair o que está escrito. As cores continuam a ser as do tema escolhido
- Dados de uma pessoa ou de um grupo: há uma só linha *Jogo*, que abre a área de jogos. Saem as linhas *Verdade ou mentira* e *Bowling 3D*; os dois jogos continuam nos jogos de cada conversa
- Os registos do servidor deixam de dizer que jogo ou mod cada endereço abriu. Ninguém, nem o criador, sabe quem usa uma criação: vê só um número, e só aparecem os nomes de quem aceitou testar
- Textos mais formais em toda a aplicação: em português, a app passa a tratar as pessoas na terceira pessoa, sem gíria e sem supor o género; em inglês, sem contrações. Inclui as notificações, as páginas das ligações partilhadas, os bots oficiais, os jogos Papagaio e Trumuno, os ecrãs das apps ligadas e das notificações, e a Política de Privacidade.
- As notificações de chamadas passam a vir ligadas de origem, como as outras. Quem nunca mexeu nas suas notificações fica com elas ligadas (migração 0116); quem desligou mais alguma coisa fica como estava. Desligam-se em *Definições › Notificações*
- Canais: as publicações seguem o desenho das conversas, com o mesmo fundo, o mesmo menu ao segurar, as reações e os dias a separar, e ocupam a largura toda do ecrã. Quem publica escreve na mesma caixa das conversas e vê logo a publicação no seu sítio, a seguir caminho
- O indicativo do país deixa de se escrever à mão: escolhe-se numa lista com a bandeira, o nome e o código de todos os países, com pesquisa por nome ou por indicativo. Vale para entrar ou criar conta, para o número antigo ao restaurar e para mudar de número nas Definições, que passa a ter o seu próprio ecrã. Um número colado com o indicativo (`+351…`) escolhe o país sozinho
- As caras de quem não tem foto e as peças e cartas dos jogos passam a ser pintadas uma só vez e guardadas como imagem, em vez de desenhadas forma a forma sempre que aparecem. Era isso que prendia o ecrã ao abrir os Stories, uma conversa e o painel do "+"
- Na conversa, o "+" e os emojis abrem no lugar do teclado, com a mesma altura: a conversa não salta, e o mesmo botão devolve o teclado. Emojis e figurinhas ficam a um toque, na carinha do campo, sempre à vista; dá para escrever vários emojis seguidos, com tons de pele e os últimos usados primeiro, e enviar várias figurinhas sem voltar a abrir. O painel puxa-se para cima para ver mais e para baixo para fechar
- Todos os jogos se mexem com o dedo e sem esperar pela rede. No xadrez, nas damas e no 4 em linha arrasta-se a peça, e ela fica onde a pousas no mesmo instante; as dos outros deslizam de casa em casa, e as comidas desaparecem onde estavam. No Maka, no Burro e na Sueca a carta segue o dedo, atira-se para a mesa e voa sozinha até lá, e as dos outros saem da cara de quem as jogou. Tocar continua a servir. O Maka mostra o que cada carta faz a quem: o sentido que vira, as cartas que alguém leva, a vez que se perde. E quem ganha tem festa
- O servidor decide uma jogada com três idas à base de dados em vez de dez a catorze, e reconhece a mesma jogada mandada duas vezes: se a rede falhar a meio, a app volta a mandá-la sem a jogar outra vez
- A app inteira mexe-se com o dedo. Um estado sai do cartão onde tocaste e volta para ele, passa de pessoa para pessoa a rodar, e fecha-se a puxar para baixo; dentro do estado, o toque passa de um para o seguinte e deslizar passa à pessoa seguinte. Uma foto sai da sua bolha, atira-se para cima ou para baixo e volta à bolha da foto que está à vista. As folhas sobem com a página a escurecer atrás e puxam-se para fechar. Na conversa, o teclado leva as mensagens com ele, a mensagem que envias sobe da caixa de texto, e o menu de uma mensagem abre-se a partir dela
- Partilhar um estado, uma publicação ou um live, a lista de amigos chegados, e as folhas de visualizações, respostas, comentários, reações, menções e mensagens anónimas seguem o teu tema, claro ou escuro, em vez de serem sempre pretas
- Uma mesa aberta numa conversa é só dessa conversa: os amigos de quem a abriu deixam de a ver, de receber aviso e de se poder sentar, a não ser por convite ou se quem manda na mesa mudar o acesso. Pô-la no estado passa-a a aceitar pedidos, e só quem manda nela o pode fazer. E abrir uma mesa num grupo dá um só aviso, o da mensagem, que respeita quem silenciou o grupo
- Os jogos têm desenho próprio: cada um é um pano com a sua cor, a sua barra de losangos e as suas peças, que se ajusta ao tema para se ler sempre. Mudam a lista, o cartão na conversa e nos estados, as mesas, a página Jogar e os botões; o dourado quer dizer que o jogo está à tua espera
- Editor de stories arrumado: todas as ferramentas numa só fila em baixo, sempre à vista, e as opções de cada uma abrem nesse mesmo sítio com um "Concluído". O ecrã fica livre para a imagem
- As chamadas seguem o teu tema, como as lives: sem vídeo, o fundo, os botões e o texto são os do tema (Liquid ou liso, claro ou escuro), com a foto de cada pessoa em vez da letra, e o nome de quem estás a chamar enquanto toca. Vale também para o ecrã de chamada a tocar e para a versão web
- O banner de mensagem dentro da app desce com um movimento suave, sem o salto que tinha
- Os comentários da live ocupam menos espaço (cerca de quatro à vista) e arrastam-se para ler os anteriores. Quem está a ler não é puxado para baixo quando chegam novos: um botão diz quantos são e volta ao fim
- Lives com desenho novo, que segue o teu tema (Liquid ou liso, claro ou escuro): a foto de quem apresenta e os corações no topo, comentários com foto, e uma só barra em baixo para escrever, convidar, partilhar e mandar corações. A sala de voz tem anéis à volta de quem fala
- Mensagens redesenhadas: a hora fica na última linha do texto, por isso as mensagens curtas ocupam uma linha em vez de duas; mensagens seguidas da mesma pessoa juntam-se num grupo; as fotos mantêm a sua forma e a legenda ajusta-se a elas; um a três emojis sozinhos aparecem em grande, sem bolha; as reações ficam numa só cápsula. As notas de voz, sondagens, contactos, documentos, eventos e links seguem as cores da bolha em todos os temas, e no Liquid escuro as bolhas recebidas deixam ver o fundo em vez de serem pretas
- Num grupo, cada pessoa tem sempre a mesma cor no nome
- As respostas a fotos, notas de voz e anexos mostram o que citam, com a miniatura da foto; antes, ao reabrir a conversa, a citação ficava vazia
- Alertas redesenhados em toda a app: avisos e perguntas num cartão com botões a sério, listas de opções numa folha que sobe de baixo com a opção atual assinalada, e campos com moldura. Seguem o tema, também nos avisos rápidos e nos banners de mensagem e de direto. Eliminar mensagens e remover filtros usam agora o mesmo alerta
- Caixa de mensagem mais calma: o campo e os botões de anexar, câmara e enviar deixaram de balançar ao aparecer ou mudar de tamanho. Ao responder ou editar, o contorno com a citação vai até ao botão +
- Corrigido: num alerta com campo (código, PIN), o motivo da recusa só aparecia depois de o fechar; agora aparece por baixo do campo
- Corrigido: o botão Voltar do Android num alerta de um estado deixava o estado parado
- Corrigido: o painel de administração não conseguia mudar selos, papéis da equipa nem registar pagamentos (o registo de auditoria falhava ao gravar o JSON)
- Caixa de mensagem ao estilo do WhatsApp: anexar num círculo à esquerda, campo translúcido com stickers e câmara, microfone ou enviar à direita, sem barra por trás. A citação de resposta ou edição fica dentro do campo, a gaveta de stickers substitui o teclado e a animação de envio é mais suave
- Ecrãs de chamada redesenhados (voz, vídeo e grupo), com o nome ao centro, avatar maior e os controlos numa cápsula
- A câmara da app deixa de espelhar a lente da frente, na pré-visualização, na foto e no vídeo
- Corrigido: a app fechava no arranque em iPhone por causa de um `import()` de `react-native` no aviso de falta de ligação (#662)
- Piscadelas tocam quando são lidas (#126), não quando chegam: assim que a mensagem está no ecrã de quem a recebe com a app aberta, mesmo horas depois. Várias por ler vistas de uma vez tocam como uma (a mais recente) e cada uma toca uma só vez por aparelho. Novo interruptor em Definições › Aparência › "Tocar piscadelas ao ler" para as desligar (ficam na conversa com "Ver de novo")
- Piscadelas e abanão saem dos Anexos para uma aba própria na gaveta dos stickers (#126): a primeira aba, com as seis piscadelas em grelha e o botão Abanão ao lado do título, que só aparece em conversas a dois já aceites. Os Anexos voltam aos seis quadrados
- Caixa de mensagem do chat ao estilo do Instagram: uma só cápsula com a câmara num círculo à esquerda, o campo de texto e, à direita, stickers, anexar e o microfone. Ao escrever, os ícones dão lugar ao botão de enviar dentro da cápsula. A gravação de voz acontece dentro da mesma cápsula (deslizar para cancelar e para cima para bloquear como antes), e a cor da caixa segue a do tema
- Enviar uma mensagem tem animação: a bolha sobe da caixa de mensagem, cresce a partir do canto e a conversa desliza para cima, em vez de aparecer de repente. Vale para texto, stickers, fotos, vídeos, voz e os outros tipos, só para o que se acabou de enviar e uma vez (fazer scroll não a repete). Com "reduzir movimento" ligado no sistema, aparece sem animação

### 🐛 Fixed (Corrigido)

- Criar o PIN da conta: num telemóvel de tamanho normal, *Continuar* e *Agora não* ficavam fora do ecrã. Agora veem-se sempre, e o título já não aparece duas vezes
- Um tema novo ficava com as cores do exemplo de CSS em vez das escolhidas. Os que já foram guardados assim ficam como estão até se voltarem a guardar
- Na versão web, a chamada via-se através da lista de jogos
- Com a app já aberta, uma ligação curta nossa, como a de um canal ou de um bot, dava uma página em branco
- As chaves e a identidade de alguém com o nome de utilizador privado, ou com quem há um bloqueio, já não se pedem pelo nome: a resposta é a mesma de um nome que não existe, e um pedido recusado não gasta uma chave de uso único. Pedir o pacote de chaves tem um limite próprio, para uma rajada não esvaziar o stock, sem impedir ninguém de escrever a outra pessoa nem de mandar a primeira mensagem num grupo grande. Um admin de canal também já não encontra pelo nome quem o tem privado
- Endurecimento de segurança no servidor: `AUTH_DEV_CODES=true` fora de `APP_ENV=dev` impede o arranque e os códigos de verificação nunca saem na resposta em produção; um JWT de acesso deixa de ser aceite logo após terminar sessão ou revogar o aparelho; o handshake do WebSocket recusa a ligação se a consulta da sessão falhar; o CORS passa a permitir o cabeçalho `X-Account-Pin`; em prod `TRUSTED_PROXIES` tem de estar definida (vazia continua a significar não confiar em nenhum proxy); o Postgres do Docker local fica só em `127.0.0.1`
- Reencaminhar uma foto, um vídeo, uma nota de voz, uma figurinha ou um documento leva o ficheiro: até aqui chegava só a legenda, ou uma mensagem vazia. O ficheiro volta a ter o tempo todo no servidor e, se este já não o tiver, o telemóvel envia a sua cópia. Uma mensagem que não possa ir já não trava as outras
- Uma mensagem com limite de visualizações deixa de se poder reencaminhar: a legenda dela seguia como texto. Também não se copia. O mesmo para o que chegaria vazio, como uma localização ou uma foto ainda a ser enviada
- Um ficheiro dentro de uma mensagem só se pede ao nosso servidor. Uma app modificada podia pôr lá o endereço de outro sítio e ficar a saber o endereço de rede de quem lia
- Uma foto que o telemóvel não consegue preparar deixa de ser enviada tal como estava, com o lugar onde foi tirada dentro
- Um GIF escolhido na galeria deixa de chegar parado no Android
- A disposição de uma story vê-se sempre aplicada. O passo *Partilhar story* mostrava só a primeira foto ou o primeiro vídeo quando havia um vídeo na disposição; agora mostra-a inteira. Numa foto com a forma do ecrã, como uma captura, *Inteira* e a cor de fundo não mudavam nada: agora a foto encolhe um pouco e o fundo aparece, também quando se escolhe um fundo com a foto a encher o ecrã. Recortar a foto já não desfaz a disposição escolhida
- Uma votação ou uma pergunta numa story já não apaga o que lá estava. Passam a ser stickers por cima da foto, do vídeo, da disposição ou do áudio, como a menção, e o texto fica também. Antes a story virava um fundo de cor só com a votação. Uma foto com votação ou pergunta fica 8 segundos no ecrã, para haver tempo de responder
- O texto, os stickers e o desenho de uma story aparecem a quem a vê no sítio onde foram postos. Apareciam mais acima, pela altura da barra de estado do telemóvel, e por isso um círculo à volta de alguma coisa na foto ficava ao lado. As menções também ficam centradas no seu lugar
- Na versão web, um vídeo de story maior do que o ecrã aparecia ampliado e cortado
- Publicar uma story com vídeos e fotos numa disposição já não falha com `too_many_uploads`. Um envio que ficou a meio (rede em baixo, app fechada) continuava a contar durante 24 horas e, ao terceiro, a pessoa não conseguia enviar mais nenhum ficheiro grande. Agora a app cancela os que desiste, o servidor dá o lugar dos parados há 10 minutos, e as partes de um vídeo longo vão duas de cada vez
- O texto de uma story mexe-se livremente: arrasta-se logo, sem ter de o segurar primeiro, para qualquer lado do ecrã, e com dois dedos aumenta, diminui e roda mesmo quando ocupa a largura toda. Um toque volta a escrever. O que se publica fica exatamente onde foi posto, também perto do topo e do fundo
- Uma publicação de canal que não chegou a sair já não fica no ecrã como se estivesse publicada: diz que falhou, e um toque tenta outra vez ou apaga-a
- Ao começar uma partida, a mesa aparece de uma vez no lugar da sala. Antes o ecrã ficava vazio por um instante, e no Maka, no xadrez, nas damas e no 4 em linha o tabuleiro chegava depois das caras
- No fim de uma partida de xadrez, de damas ou de 4 em linha, o tabuleiro encolhe com as peças em cima, sem parar o ecrã. Antes, a app ficava parada enquanto as desenhava noutro tamanho, e as peças apareciam fora das casas
- No Android, a app fechava-se quando se saía da página Jogar, do ranking ou de um bot enquanto a página ainda entrava, com o botão de voltar ou com um toque num separador
- «Mais reações» abre logo: a lista desenhava os milhares de emojis de uma vez e demorava segundos. Na conversa, a folha fica por cima do teclado enquanto procuras
- Uma foto aumentada segue o dedo de imediato, em vez de esperar para ver se era um segundo toque
- As horas e a bateria no topo do ecrã seguem o tema da app, e não o do telemóvel, onde ficavam escuras sobre fundo escuro
- O «+» das reações de um estado abre a lista completa: fechava-se logo a seguir se ainda não tivesses escrito nada
- A caixa de mensagens anónimas mostra as palavras do estado, ou a pergunta, em vez de código, quando ele tem autocolantes
- Em telemóveis com barra de botões, a última linha de quem viu, das respostas e das mensagens anónimas já não fica por baixo dela
- O botão de reagir de uma story mostra o emoji que usaste, e não sempre um coração. Um toque retira-o e um toque longo deixa escolher outro
- Um aviso sobre uma story que já acabou diz isso mesmo, em vez de abrir a story de outra pessoa
- Uma mensagem recusada já não trava as que escreveste a seguir
- Stickers, localizações, contactos, sondagens e eventos esperam pela ligação como o texto, e tentar outra vez não os envia a dobrar
- Ler uma mensagem no mini chat marca a conversa como lida até à mais recente. Marcava a mais antiga da página, e as outras voltavam a aparecer por ler
- O número de mensagens por ler não volta a uma conversa que acabaste de ler, quando a lista se atualiza ao mesmo tempo
- Os vistos de uma mensagem acabada de enviar já não se perdem quando a outra pessoa a recebe antes de o teu telemóvel ter a confirmação do envio
- A lista de conversas traz todas as conversas, e não só as 50 primeiras, e não perde uma mensagem que chegue enquanto se atualiza
- Editar uma mensagem não lhe tira a estrela, os vistos nem as reações, e mensagens que abrem fora de ordem ficam no seu lugar
- Ler a última mensagem marca como lidas todas as anteriores, também no telemóvel de quem as enviou
- Mensagens temporárias que já expiraram saem logo da lista de conversas e da conta das não lidas
- Notificações que o serviço recusou por estar ocupado são tentadas outra vez, e uma pessoa com muitos avisos já não atrasa as dos outros
- Uma mensagem que já apareceu na notificação está na conversa assim que esta se abre. A app decifrava-a para a notificação e não a guardava, por isso só voltava a aparecer depois de ir ao servidor. Agora fica guardada quando a notificação chega (Android) ou quando a lista de conversas se atualiza (iPhone e Android), sem ser marcada como lida. Ao voltar à app com uma conversa aberta, o que falta é pedido logo, mesmo com a sessão por renovar, e um carregamento que falhe por falta de rede repete-se sozinho
- Uma mensagem guardada no servidor é sempre anunciada a quem a recebe, mesmo que quem a enviou perca a ligação nesse instante. Antes podia ficar guardada sem aviso nenhum
- Na câmara, os tipos de live voltam a caber numa linha em vez de ocuparem meio ecrã
- Sondagens, perguntas e outros autocolantes de um estado ficam onde os puseste: o editor mostrava-os meia altura abaixo do sítio onde apareciam depois de publicados
- Chamadas perdidas: o número no ícone do telefone desaparece quando as vês, na lista de chamadas ou na própria conversa, e já não volta ao reabrir a app. No telemóvel, as chamadas já vistas nunca chegavam a ficar guardadas
- No iPhone o teclado não se conseguia fechar em quase nenhum ecrã. Agora fecha ao tocar fora do campo ou ao arrastar a lista, em toda a app: conversas, stories, comentários, pesquisas e folhas
- As músicas dos stories não tocavam no iPhone: o ficheiro era guardado sem a extensão certa, e o iPhone recusava abri-lo
- Um vídeo de story podia parar a meio: a app trocava de ficheiro enquanto o vídeo já tocava
- Fotos HEIC do iPhone passam a sair como JPEG nos stories e nas publicações. Antes não abriam no navegador nem em alguns Android, e o filtro escolhido não ficava na foto
- No editor de stories, o texto voltava ao meio do ecrã ao fechar a ferramenta, embora fosse publicado no sítio certo
- Na live, o teclado do iPhone não se conseguia fechar: agora fecha ao tocar fora do campo ou ao enviar o comentário
- Na versão web, a imagem de quem apresenta uma live podia aparecer repetida
- Bots: a biblioteca `@zwosocial/bot` 0.2.0 lê a encriptação nova das conversas. A 0.1.0 não abre o que as apps atuais enviam, por isso os bots deixavam de responder; quem tem um bot feito com ela precisa de atualizar
- Bot das Tarefas: a reunião diária e o resumo semanal chegam também nas conversas a dois
- Mensagens de contactos novos que não abriam depois de reinstalar a app no iPhone: o servidor continuava a entregar chaves de antes da reinstalação, que o telemóvel já não tem. Agora são apagadas quando o telemóvel publica chaves novas
- Lives e chamadas: atender uma chamada durante uma live desliga o microfone, a câmara e a partilha de ecrã da live. Antes, o público ouvia o que dizias na chamada. No fim, és tu que voltas a ligar o microfone
- Uma live cujo anfitrião desaparece (app fechada, telemóvel sem bateria) termina ao fim de dois minutos; antes ficava no ar até seis horas, com a sala vazia. Fechar a tua live pergunta se a queres terminar, em vez de sair e a deixar no ar
- Voltar a uma live tua que já estava no ar e sair enquanto carregava terminava-a para toda a gente
- As chamadas a dois no telemóvel não eram encriptadas ponta-a-ponta, apesar de o ecrã o dizer: a chave nunca chegava a ser usada. Passam a ser, dos dois lados. Se um deles não a puder usar (versão antiga da app, app reinstalada), a chamada continua sem encriptação e os dois ecrãs dizem-no
- Recusar uma chamada avisa logo quem liga, que antes ficava a chamar até 45 segundos, e a conversa de quem recusou deixa de oferecer entrar numa chamada que já acabou. Uma chamada que ninguém atende deixa uma notificação de chamada perdida, e um Android com a app fechada para de tocar quando quem liga desiste. Se duas pessoas se ligarem ao mesmo tempo, o telemóvel já não toca por cima da própria chamada
- A app podia ficar com ar de sessão iniciada mas sem carregar mensagens nem canais, e sem enviar nada: bastava perder-se a resposta do servidor ao renovar a sessão. O servidor passa a aceitar que o telemóvel volte a pedir, e quando a sessão acaba mesmo a app di-lo e leva ao início de sessão, sem apagar as mensagens guardadas no telemóvel
- Chamadas no iPhone com a app fechada ou o telefone bloqueado (#402): atender no ecrã bloqueado não entrava na chamada, recusar não avisava o servidor, e a app ficava a parecer sem sessão e sem o bloqueio da app até ser fechada. Desligar no ecrã do sistema não saía da chamada, que continuava ligada com o microfone. O som passa a ser ligado quando o sistema o permite, e uma chamada não atendida deixa de poder voltar a tocar por um instante no fim. O desligar, o som e o fim do toque precisam de uma build nova
- Tocar numa notificação com a app fechada não abria nada além da lista de conversas, e tocar na de uma mensagem nunca abria a conversa. Vale para iPhone e Android
- "Eliminar para mim" numa mensagem própria apagava-a para toda a gente. Agora só a tira a quem a eliminou, e também nos outros aparelhos dessa pessoa
- Mensagens de outras pessoas eliminadas "para mim" voltavam ao reabrir a conversa, e "Limpar conversa" não limpava as mensagens da conversa aberta. Se o pedido falhar, a mensagem volta a aparecer com um aviso
- Uma mensagem eliminada antes de sair do telemóvel era enviada na mesma quando a ligação voltava
- O separador de dia dizia sempre "Hoje". Agora cada dia da conversa tem a sua data
- Nos grupos aparecia "A mostrar as últimas 0 mensagens de antes de entrares"
- A atualização OTA com os links em `zwosocial.com` não chegava a nenhum Android: o `eas.json` entra no fingerprint nativo e mudá-lo deslocou o runtime das builds instaladas. O `eas.json` volta ao que era e o host dos links vem do workflow das atualizações até à próxima build (#705)
- Notificações que deixavam de chegar depois de voltar a iniciar sessão: o servidor recusava (erro 500) o registo do telemóvel quando o mesmo aparelho entrava com uma sessão nova ou com outra conta, e o token de push ficava preso à sessão antiga. Em produção, 68 de 108 registos nos últimos 5 dias falharam assim. Agora o token passa para a sessão mais recente
- Banner de mensagem dentro da app: com as notificações de Mensagens ou de Grupos desligadas nas Definições, o banner que agora vem da ligação em tempo real continuava a aparecer para cada mensagem. Passa a seguir os mesmos interruptores que o push
- Cópia das chaves com PIN: o servidor recusava cópias acima de cerca de 750 KB (o limite geral de 1 MiB para pedidos JSON valia também aqui), por isso quem tem muitos grupos nunca conseguia guardar nem atualizar a cópia. A rota da cópia passa a ter só o seu limite de 4 MiB
- Uma conversa já não abre vazia quando uma única mensagem falha ao desencriptar: essa mensagem aparece como "🔒 Não foi possível abrir esta mensagem neste telemóvel" e as outras abrem normalmente. As mensagens que falharam uma vez voltam a ser tentadas em vez de ficarem presas para sempre, e um aviso no topo da conversa explica quantas não abriram e porquê.
- Mensagens que nunca ficavam lidas: quem tinha as confirmações de leitura desligadas ou o modo fantasma ligado lia a conversa e ela continuava com mensagens por ler, porque o servidor só avançava o marcador de leitura quando a confirmação era enviada. Agora avança sempre; o que se esconde é só a confirmação. Na app, a lista de conversas já não volta a mostrar o contador depois de abrir a conversa
- Banner de mensagem dentro da app no iPhone: dependia do push chegar, por isso, quando o push não chegava, também não aparecia nada com a app aberta. Agora vem também da ligação em tempo real, que não depende da Apple nem da Google, e cada mensagem aparece uma só vez
- Cifra das conversas diretas (#676): as duas pessoas de uma conversa cifravam com a mesma chave e o mesmo nonce para cada número de mensagem, o que deixava ver a combinação das duas mensagens a quem tivesse as duas cifras. As mensagens passam a sair como envelope `v: 2`, com uma chave por remetente e um nonce aleatório em cada mensagem (app, extensão de notificações do iPhone e os dois SDKs de bots). As mensagens antigas (`v: 1`) continuam a abrir. O servidor tem de ser atualizado antes da app, porque só aceitava `v: 1`; bots com o SDK 0.1.0 não abrem as mensagens novas até serem atualizados
- Segurança dos ficheiros enviados: um ficheiro que diz ser HTML, SVG, XML ou JavaScript passa a ser guardado e servido como documento opaco (descarrega, nunca abre), também os que já estavam guardados; todos os ficheiros saem com uma política de conteúdo sem scripts e em sandbox, e só imagens, vídeo, áudio, PDF e texto simples abrem no próprio sítio. A API passa a mandar HSTS quando chega por HTTPS
- Aviso "Sem ligação à internet" quando a internet não responde: aparecia só com os dados desligados. Agora também aparece com rede ou Wi-Fi ligados mas sem internet de facto (sinal fraco, Wi-Fi sem saída, página de login de rede): quando um pedido ou a ligação em tempo real fica sem resposta, a app verifica se a internet responde, e o servidor em baixo não conta. O aviso entra e sai a deslizar e empurra o ecrã para baixo em vez de tapar o cabeçalho
- Stories colaborativas expiram na app: uma que terminou continuava na página Stories colaborativas e no badge de convites até a lista ser recarregada. Agora sai na hora em que termina (e ao voltar à app), e cada cartão diz quanto falta ("Termina daqui a 5h")
- Escrever @ num comentário de uma story mostra a lista de pessoas para escolher, como no editor de stories (antes a menção funcionava, mas era preciso escrever o nome de utilizador todo)
- Ecrãs recentes alinhados com o resto da app (#653): Stories colaborativas, PIN da conta, Sessões ativas e Bloqueados deixam de mostrar o cabeçalho nativo com o nome da rota e duas setas de voltar; a barra de estado segue o tema; terminar sessões e remover o PIN passam a ser ações destrutivas (contorno vermelho). Nas Stories colaborativas os botões cabem em 375 pt (ação principal numa linha, Convidar e Terminar por baixo), uma story sem nome chama-se "Story de [dono]", "À espera de…" enquanto ninguém aceitou, o cartão de criar recolhe quando já há stories e o aviso de envio diz a que story a parte vai. O PIN da conta tem título conforme o passo, sem repetição, voltar dentro da página e "Esqueci o PIN?" como link só para quem tem PIN. As Sessões mostram o sistema e o modelo do aparelho (novos inícios de sessão enviam o modelo), "Este dispositivo" em destaque e o último acesso curto ("há 2 h"). A grelha de Momentos mostra três colunas na info do contacto, o nome aparece no topo ao fazer scroll, e o aviso do PIN na lista de chats é um cartão com o texto inteiro
- Um momento no perfil nunca é visto por mais gente do que a story: guardado de uma story para amigos chegados, pessoas escolhidas ou contactos, só essas pessoas o veem, também nos que já lá estavam. O passo de partilha só mostra as opções que a story permite

---

## [1.1.0] - 2026-12-19

### ❌️ Added (Adicionado)

#### Conta e segurança
- Ao terminar uma sessão noutro aparelho (ou ao repor o PIN, mudar de número ou sair), o aparelho revogado perde a ligação em tempo real logo, em vez de a manter até o token expirar, e não consegue voltar a ligar-se. O passo do PIN no login tem agora também um limite de tentativas por endereço (#590)
- Limpeza automática de dados que já não servem (LGPD, necessidade): sessões 30 dias depois de terminarem, códigos de verificação e de reposição um dia depois de expirarem, entradas de Atividade com mais de 90 dias e tokens de notificação sem uso há seis meses, de 6 em 6 horas. Não apaga conteúdo das pessoas (mensagens, stories, posts). A política de privacidade foi atualizada em EN e PT
- Proteção contra abuso no servidor: limite por IP no pedido e na verificação do código SMS, limite de 10 códigos por hora por número, orçamento global de SMS por hora (`SMS_MAX_PER_HOUR`, 500 por omissão) para um script não fazer subir a fatura, 300 escritas por minuto por conta, corpos JSON até 1 MiB e cabeçalhos de segurança nas respostas da API. Em prod, `TRUSTED_PROXIES` tem de estar definido atrás do Caddy
- Operações de segurança: script de auditoria só de leitura do servidor (`server/deploy/vps/audit.sh`), serviço da API em sandbox (sem capacidades, syscalls e famílias de endereços restritas), procura de segredos em todo o histórico no CI, `refs/` e chaves no `.gitignore`, e um guia de rotação de segredos e de alterações ao firewall com rollback (`docs/tech/security-operations.md`)
- Recuperação de conta sem depender só do SMS (#585): PIN da conta opcional (6+ dígitos, só hash Argon2id com pepper no servidor; nunca guardar no telemóvel), pedido depois do OTP num dispositivo novo (`pin_required` + token pendente de 5 min, `POST /auth/pin/verify`), criar/mudar/remover em Definições › Privacidade com reautenticação SMS, reset por email verificado (revoga todas as sessões), bloqueio progressivo após falhas até 24h; criar o PIN numa sessão cuja família começou há menos de 10 minutos dispensa o segundo SMS (refresh não rejuvenesce a sessão); aviso de novo início de sessão nos outros dispositivos ("Foste tu?" / "Não fui eu" exige o PIN da conta quando existe, só revoga sessões mais novas que a sua e bloqueia novos logins por 24h); sessões ativas em Definições › Privacidade com terminar sessão/todas as outras (exige PIN quando existe) e `last_used_at` por sessão; ecrã "Restaurar" próprio (telefone / "Perdi o meu número"); lembretes de PIN aos 3/14 dias; `PinPad` partilhado (PIN da conta + código de bloqueio, tokens semânticos, 60fps, acessível) #585

#### Mensagens
- Figurinhas com som: carregando longo numa figurinha tua, na gaveta de figurinhas, gravas até 6 segundos, ouves e só então guardas (ou tiras o som). Quem recebe vê um botão de som na figurinha e só ouve se tocar nele: nada toca sozinho, respeita o botão de silêncio, para ao tocar outra vez, ao tocar noutra figurinha, ao sair da conversa e ao ir para segundo plano. Guardar uma figurinha recebida guarda também o som; quem não está na conversa não consegue obter nem a imagem nem o som, e apps antigas veem a figurinha sem som. Corrige ainda a cópia de media para a biblioteca, que aceitava qualquer id (#462)
- Importar figurinhas de qualquer tamanho: um pacote ou ficheiros soltos (WebP, PNG ou JPEG) que não tenham 512×512 já entram, ajustados ao quadrado sem cortar nem deformar, e um pacote sem ícone ganha um feito da primeira figurinha. Podes juntar vários pacotes e ficheiros na mesma escolha. As recusadas dizem porquê (animada fora do tamanho, pesada demais, danificada). No iPhone, abrir um `.wastickers`, `.zip`, `.webp`, `.png` ou `.jpg` a partir de Ficheiros, Safari ou outra app (Abrir em / Partilhar) abre a importação do Zwo; o WhatsApp no iPhone não exporta pacotes, por isso o caminho é guardar os stickers como ficheiros ou usar uma app de stickers que exporte `.wastickers` (#586)
- Pré-visualizar uma conversa sem a abrir: carregando longo na conversa, na lista, aparece *Pré-visualizar* com as últimas 3 mensagens. Só lê: não marca como lida, não envia confirmação de leitura nem começa a contar o tempo das mensagens que desaparecem; uma conversa bloqueada não tem pré-visualização, e uma mensagem de ver uma vez nunca mostra o conteúdo (#500)
- Uma só contagem por pessoa: no cartão da conversa direta, o número soma mensagens por ler, stories por ver e chamadas perdidas dessa pessoa, e ao abrir uma delas só essa parte baixa. A pré-visualização mostra a lista do que está à espera (#503)
- Mensagens de voz de ouvir uma vez: ao gravar, com a gravação bloqueada, o botão do olho liga *Ouvir uma vez*. Quem recebe vê o cartão de ver uma vez, toca o áudio uma única vez e a mensagem fica fechada para sempre, também depois de reiniciar a app, e em grupos conta por pessoa. Passados 2 minutos da abertura o servidor deixa de dar o ficheiro a quem já o ouviu, e a cópia no telemóvel apaga-se ao fechar (#498)
- O aviso de novo início de sessão passa a dizer que as mensagens novas só se leem num aparelho, o usado por último, e que no outro aparecem como cifradas até voltares a usá-lo. Vários aparelhos a receber ao mesmo tempo continua por fazer (#616)
- Links da ZwoSocial (canal, bot, live, post e story, além de convites e perfis) abrem sempre o ecrã certo na app e nunca o navegador. Nos canais há *Copiar link* no menu. Fora da app, o servidor serve as páginas de «Abrir na app» e os ficheiros dos App Links do Android e Universal Links do iOS, e a app passa a responder a eles quando é compilada com o domínio dos links (#349)
- Abrir um link de canal mostra primeiro o canal (foto, nome, seguidores, descrição) e só segue se tocares em *Seguir*; canais privados, por aprovação ou por convite não deixam entrar nem revelam o que têm (#349)
- Abrir um link de bot mostra o bot (nome, descrição, verificado) e só abre a conversa ou o «adicionar a um grupo» se tocares; abrir um link de direto mostra quem transmite, há quanto tempo e quantos veem, e só entra no direto no botão. Quem não pode ver um direto recebe o mesmo que para um que não existe (#349)
- Capa (opcional) nos diretos: ao preparar um direto podes escolher uma imagem da galeria ou tirar uma foto no momento (com a câmara por trás), e a capa aparece enquanto o direto carrega, para quem entra e no preview do link (#349)
- Faixa «Sem ligação à internet» no topo da app, só quando o aparelho está mesmo sem internet (não aparece se for o servidor que está em baixo); nos diretos e nos previews de links, ficar sem rede diz isso mesmo e deixa tentar outra vez. Precisa de um build novo (módulo nativo de rede) (#349)

#### Notificações
- No iPhone, uma chamada a chegar toca com a app fechada e o telemóvel bloqueado, no ecrã de chamada do sistema (CallKit) com Atender e Recusar, através de um push VoIP enviado pelo servidor à Apple. Recusar avisa quem ligou, quem liga e desiste faz parar o toque, e uma chamada que ninguém atende acaba aos 45 s. Precisa das variáveis `APNS_*` no servidor e de um novo build de iOS; o código nativo ainda não foi compilado nem testado num iPhone (#402)
- No iPhone, as notificações de mensagens mostram o texto: uma extensão nativa abre a mensagem cifrada com uma cópia das chaves, guardada só no aparelho e legível depois do primeiro desbloqueio. Chats bloqueados e silenciados não mostram texto, e se não conseguir abrir fica «New message». Precisa de um build iOS novo (#477)
- Notificações no iPhone: as de mensagens e grupos passam a trazer as ações *Responder* e *Marcar como lida*, e uma mensagem cifrada mostra «New message» em vez de nada (o texto verdadeiro precisa de uma extensão nativa que ainda não existe). No servidor, os erros de entrega do Expo ficam registados com o código (recibos incluídos) e uma credencial mal configurada já não apaga os tokens dos aparelhos (#477, #478, #479)
- Chamadas a tocar com a app fechada no Android: toque de chamada que repete, ecrã completo por cima do bloqueio com *Atender* e *Recusar*, e o push expira ao fim de 45 s (antes chegava como uma notificação normal, sem tocar, e podia chegar horas depois). Se a app estiver em segundo plano com a ligação aberta, também toca
- Mensagens com a app fechada no Android: a tarefa que as mostra passou a registar-se no arranque da app, em vez de no layout, por isso a app já a encontra quando o Android a arranca só para receber o push
- Novo separador *Atividade*, com o que acontece à tua volta e não é uma mensagem de conversa: respostas aos teus comentários e menções em stories e canais, menções em stories, menções em grupos, e posts e lives novos nos canais que segues. Mais recente primeiro, com ponto de não lido, contador no separador e *Marcar tudo como lido*. Cada entrada chega também por push e o toque abre onde aconteceu (a story com os comentários, o post do canal com os comentários, a mensagem no grupo). As menções em grupos são encontradas no telemóvel e nunca vão para o servidor. Cada canal tem *Ativar/Desativar notificações* no menu (#547)

#### Lives
- Novo tipo de live *Ecrã* (Android): partilhas o ecrã do telemóvel — um jogo, uma app — e a tua câmara fica por cima numa janela pequena que quem vê pode arrastar ou esconder. Enquanto partilhas aparece sempre *A partilhar o ecrã · Parar*; os convidados ficam na coluna de lugares (#577)
- Novo tipo de live *Sala de voz*: só áudio, com uma grelha de lugares redondos — o apresentador primeiro e até 11 lugares, cada um com anel de quem está a falar, microfone desligado e corações. Sem câmara (o servidor só deixa publicar o microfone), gasta poucos dados e quem fala continua a ser ouvido com o ecrã desligado. Corrigido também: voltar a *Entrar em direto* depois de a app fechar a meio de uma live dos estados já volta para ela em vez de dizer que alguém já está em direto (#576)
- Ao entrar em direto escolhes o tipo de live: *Sozinho* ou *Convidados*, com o anfitrião no ecrã e uma coluna de até 8 lugares ao lado, como no TikTok. Cada lugar mostra a câmara ou a inicial, o microfone desligado e os corações recebidos; um lugar vazio mostra +. Escolhes também como se entra no palco — *Com pedido*, *Livre* ou *Só convite* — e quantos lugares há, e podes mudar a regra a meio nas ferramentas da live. Tocar num convidado envia-lhe corações ou, para moderadores, tira-o do lugar (#575)

#### Perfil
- A foto de perfil segue a mesma regra em todo o lado: com «só contactos», vê-a quem partilha contigo uma conversa ativa (direta ou de grupo) e não te bloqueou nem foi bloqueado. Antes havia foto num ecrã e não noutro, e desaparecia com a conversa pendente ou bloqueada. Vale para o perfil, a pesquisa, a lista de conversas, os membros do grupo, as mensagens, a atividade e o próprio ficheiro (#626)
- O cartão de partilha do perfil passa a ter um código QR do link, como no Instagram, com a foto ou a inicial no meio: quem estiver ao lado lê-o com a câmara e abre o perfil. Vai também na imagem exportada (#570)

#### Grupos
- Definições do grupo num só ecrã, aberto a partir das informações do grupo: mudar a foto (ou tirá-la), o nome e a descrição; o histórico para novos membros; e quem pode enviar cada tipo de mensagem. Há uma permissão nova, *Editar as informações do grupo*, que por omissão é só dos admins e se pode abrir a moderadores ou a todos. Quem não pode mudar uma definição vê-a sem a conseguir alterar. O chat mostra quem mudou o nome, a foto, a descrição ou as permissões, e os outros membros veem a mudança sem recarregar (#587)
- Um link de convite para um grupo numa conversa passa a aparecer como um cartão com a foto do grupo (se tiver), o nome, o número de membros e *Ver grupo*, ou *Abrir grupo* se já estás lá dentro; um link expirado ou revogado diz que já não funciona. Também nas mensagens antigas. A foto do grupo passa a ver-se no cartão e no ecrã do convite antes de entrares (#581)
- Links de convite para grupos: na info do grupo, os admins criam um link com código aleatório (nunca o nome do grupo) que expira em 1 hora, 1 dia, 7 dias ou nunca, e podem copiá-lo, partilhá-lo para fora, enviá-lo numa conversa, trocá-lo por um novo ou revogá-lo. Quem abre o link vê o grupo e entra com *Entrar no grupo*, sem ver mensagens de antes. Banidos ficam de fora, e o link deixa de funcionar se quem o criou deixar de ser admin. Links `zwosocial://` dentro das mensagens passam a abrir na app (#565)

#### Contactos
- Reencaminhar passa a poder ir para até 5 conversas de cada vez (escolhe-se e toca-se em Enviar). O rótulo *Reencaminhada* usa o estilo habitual: itálico cinzento, com seta dupla quando já foi reencaminhada muitas vezes. Reencaminhar para o meu story põe um sinal *Reencaminhado* no topo do story, à parte da legenda, para quem vê saber; antes de publicar dá para o tirar, e a legenda apaga-se sem o afetar (#602)
- Partilhar o contacto de qualquer pessoa: na info da conversa, *Enviar contacto numa conversa* manda o cartão dela para outra conversa (cifrado), e *Partilhar link do perfil* manda o link para fora (WhatsApp, copiar, imagem...). Tocar num cartão de contacto abre o perfil da pessoa, com o botão *Mensagem* que abre a conversa com ela. Bots ficam de fora (#563)

#### Stories
- Cortar um vídeo na story: no compositor há *Cortar*, com duas pegas para escolher a parte a partilhar (entre 1 segundo e 5 minutos), e o que se publica é um ficheiro mais curto, não o vídeo inteiro. Precisa de um build novo (módulo nativo) (#535)
- Stories de vídeo até 5 minutos; um vídeo mais longo, sem parte escolhida, é cortado automaticamente em partes de 5 minutos (10 min dão 5 + 5) e cada uma sai como a sua story, por ordem (#535)
- O servidor, se tiver `ffmpeg`, prepara os vídeos enviados em segundo plano: põe o índice do MP4 à frente (sem recodificar) e gera uma imagem de capa em `GET /media/:id/poster`. Ainda não é usado pela app, que descarrega o vídeo todo antes de o tocar (#535)
- As stories de vídeo tocam em streaming, sem esperar que o ficheiro todo seja descarregado: arrancam logo, com a capa gerada pelo servidor (quando existe) até ao primeiro fotograma, e o tempo da story só começa a contar aí. Se o streaming falhar volta a descarregar como antes. O que já estava na cache toca da cache (#535)
- Os vídeos de stories, posts e reels são comprimidos no telemóvel antes de subir (cerca de 2,8 Mbps; 5 minutos ficam por volta de 100 MB em vez de centenas), no mesmo passo do corte, e um vídeo já pequeno segue como está. O servidor aceita vídeos até 150 MB (`MEDIA_MAX_VIDEO_BYTES`); o resto dos ficheiros mantém os 25 MB (#535)
- O upload de vídeos grandes é feito em blocos e continua de onde ficou se a rede cair, em vez de recomeçar do zero; o servidor guarda o que já chegou durante 24 horas (#535)
- Comentários dos stories: o criador pode bloquear ou reabrir os comentários depois de publicar (menu do story) e torná-los privados, ao publicar ou depois: só o criador os lê, e cada pessoa vê apenas a sua conversa e as respostas do criador (#601)
- Ao ver um story com som que está silenciado, carregar no volume para cima liga o som, como noutras apps. Precisa de uma build nova da app (módulo nativo de volume); numa build antiga o botão de som continua a funcionar (#535)
- Pincel de desfocar no desenho das stories: no *Desenhar*, o botão de desfocar faz o pincel desfocar a foto onde se pinta em vez de desenhar uma cor — para esconder uma cara, um nome ou um número. O desfoque é escrito na foto antes de a enviar, por isso o que fica por baixo nunca sai do telemóvel. Só em fotos (#559)

#### Canais
- Editar os teus comentários num canal: os teus comentários e respostas mostram *Editar*, a caixa abre com o texto e gravar troca-o. Fica marcado como editado e a mudança chega em tempo real a quem tem os comentários abertos. Os comentários anónimos não guardam autor, por isso ficam como foram escritos (#555)

#### Grupos
- Mencionar o grupo todo com `@todos` (também `@everyone` e `@all`): aparece em primeiro nas sugestões do `@` num grupo e conta como menção para cada membro — notificação de menção mesmo com o grupo silenciado, o `@` na lista e o botão de saltar para a menção. Os bots não entram: só recebem o que é dirigido ao seu próprio nome (#549)

#### Conversas anónimas
- Grupos anónimos e mensagens anónimas: ao entrar, cada pessoa escolhe aparecer com o nome ou como Anónimo#N, e ninguém vê quem é um Anónimo, nem os admins. Texto, fotos, vídeos e áudio, que desaparecem ao fim de 1 a 24 h pelo relógio do servidor. Entra-se por link ou convite; dá para revelar o nome (sem volta), bloquear, denunciar, e os admins removem ou banem um Anónimo sem saber quem é. Não são cifradas ponta a ponta, e a app diz isso (#211, #513, #514)

#### Stories
- Recortar e rodar uma foto no editor de stories: botão Recortar com proporção livre, 9:16, 1:1 e 4:5, rodar e repor. O recorte é gravado no ficheiro que se publica, e pode recortar-se outra vez a partir do resultado (#538)
- Rail de ferramentas do editor recolhida num botão Ferramentas com chevron; texto, stickers, desenho, música e filtros aplicáveis continuam acessíveis ao expandir (#428)
- Uma resposta privada a um story aparece na conversa como resposta a esse story, com miniatura; tocar abre o story, ou avisa que já não está disponível. A referência ao story vai cifrada com a mensagem (#522)
- Música nos stories: o botão Música escolhe uma música do próprio telemóvel e abre um editor onde se arrasta a onda para escolher a parte que toca, com a duração do story (15 s numa foto ou texto). A música toca enquanto se faz o story, aparece num chip no topo e, no visualizador, numa linha do cabeçalho por baixo do nome, que a silencia ao tocar. O cartão vazio "Adicionar música" desapareceu (#119)
- Ferramentas de texto dos stories refeitas: o botão Aa abre e fecha o editor de texto, que sai do próprio botão com uma animação; tipo de letra, cor e fundo têm cada um o seu botão, e as opções abrem numa faixa por cima do teclado em vez de ficarem sempre abertas por cima do texto; os tipos de letra aparecem pelo nome, cada um na sua letra, e há mais cores. Um texto comprido passa a rolar dentro da sua caixa e já não fica por baixo da barra de publicar nem por cima das ferramentas (#523)
- Desenhar com o dedo nas stories: cor e espessura do pincel, desfazer, e o desenho é publicado com a story e visto por quem a abre. Apps antigas mostram a story sem as linhas (#427)
- Tipo de letra nas stories: clássica, serifada, monoespaçada, condensada e manuscrita, no editor e na story publicada. Usa as fontes do sistema, por isso não há nada a descarregar; apps antigas mostram a letra clássica (#427)

#### Figurinhas
- Editor de figurinhas entre escolher a imagem e guardá-la: enquadrar (arrastar e ampliar), girar, contorno (cor e espessura), texto (cor e posição) e pré-visualização ao tamanho da figurinha, desenhada pela mesma função que gera o ficheiro. Abre já com o ajuste automático, por isso guardar continua a ser um toque. A figurinha é feita no aparelho e guardada primeiro: sem ligação fica numa fila (por conta) e sobe sozinha quando houver; se o servidor a recusar, aparece como recusada e pode ser descartada (#276)
- Criar uma figurinha a partir de uma imagem da galeria: o + abre o seletor de fotos, uma imagem basta e a figurinha fica na biblioteca sem pacote nem mínimo de três. A app prepara tudo sozinha em WebP 512×512 até 100 KiB, com a imagem inteira dentro do quadrado (sem cortar), transparência preservada e compressão ajustada até caber; também em iPhone, onde antes saía PNG. Se falhar, a mensagem fala de figurinhas e o toque seguinte tenta de novo com a mesma imagem. Importar um pacote `.wastickers` passa a ter o seu próprio botão (#275)

#### Chamadas e notificações
- Numa chamada de vídeo, quem liga vê a sua própria câmara enquanto toca, e ela passa a imagem pequena quando a outra pessoa atende. Se a câmara não puder ligar (por exemplo sem permissão) diz porquê e a chamada continua só com áudio; a câmara larga-se quando a chamada é cancelada, recusada ou termina (#507)
- Chamadas perdidas mostram um contador por ler no ícone de chamadas; abrir o histórico marca as chamadas perdidas recebidas como vistas. As preferências de chamadas também são respeitadas quando a chamada chega por websocket, e as opções de notificações aguardam a leitura das preferências guardadas antes de aceitar alterações (#215)

#### Conversas
- Tocar na citação de uma resposta leva até à mensagem original e realça-a por instantes, como no Telegram (#521)
- Jogo "Verdade ou mentira" (duas verdades e uma mentira) substitui o Verdade ou Consequência, o único jogo que restava: a cada ronda alguém escreve três frases e marca a mentira, os outros votam, e quem acerta (ou engana) pontua; 5 rondas e placar final. A mentira vai comprometida por hash (SHA-256) e só é revelada no fim, verificada em todos os aparelhos; um cliente modificado ainda poderia fazer batota. Joga-se nos chats, grupos e canais e, em chamadas a dois, pelo botão de jogo no ecrã da chamada (o áudio continua; o jogo pausa se a outra pessoa sair). Mensagens e posts do jogo antigo continuam a carregar como cartão inativo; o servidor continua a aceitar o formato antigo para as apps ainda não atualizadas (#277)
- Formatação estilo WhatsApp nas conversas, grupos e canais: `*negrito*`, `_itálico_`, `~riscado~`, `inline code`, ` ```monospace``` `, `> citação`, listas `-`/`*` e `1.`, só em fronteiras de palavra (`2*3*4` intacto); renderiza em bubbles, respostas/citações, posts e comentários de canal; marcas removidas nas pré-visualizações da lista; long-press em texto selecionado no composer oferece Negrito/Itálico/Riscado/Monoespaço; plaintext cifrado E2EE inalterado; sem alteração no servidor; EN/PT (#434)

#### Stories
- Stickers interativos de story guardam escala e rotação junto da posição e são reproduzidos com a mesma transformação para quem visualiza (#429)
- Guardar stories no dispositivo para publicar mais tarde (#284): no passo de partilha, «Guardar no dispositivo» grava o story (e a mídia, já com o filtro) só neste telemóvel, por conta, sem enviar nada ao servidor. Os guardados aparecem no perfil, por baixo de Editar perfil e Partilhar perfil; «Publicar» envia-o e só o remove da lista depois de o servidor confirmar (se falhar, continua guardado) e «Apagar» pede confirmação. Limite de 50 guardados. Os ficheiros são cifrados (XSalsa20-Poly1305) com uma chave guardada no keystore só deste dispositivo, para que os backups do iCloud/Google contenham apenas dados ilegíveis


#### Bots
- Plataforma de bots no servidor (#321): contas de bot com dono, token secreto mostrado uma vez (guardado só como hash, prefixo `zsb_`), rotação e revogação, e a Bot API em `/api/bot/v1`. Um bot envia mensagens cifradas como qualquer cliente; texto simples é recusado
- Modo privado dos bots garantido pelo servidor e pela app (#322): um bot sem leitura total nunca recebe a chave do grupo; recebe só comandos, menções e respostas que lhe são dirigidos, num envelope cifrado só para ele, que vai buscar a `GET /api/bot/v1/updates`. Dar ou retirar a leitura total, ou remover um bot com ela, roda a chave do grupo
- Admins de grupo adicionam, re-configuram e removem bots, com permissões por conversa; adicionar, remover e ligar a leitura total ficam anunciados no grupo. Por omissão os bots ficam em modo privado (ADR 0002). Limites de pedidos por bot e por conversa
- Eventos para bots (#323): um gateway websocket (`/api/bot/v1/gateway`) com heartbeat, intents e retoma a partir do último evento, e webhooks assinados com HMAC-SHA256 e timestamp (protecção contra repetição), com novas tentativas, dead-letter ao fim de 6 e registo das últimas 100 entregas. O dono define o webhook, roda o segredo e envia um evento de teste. Os bots recebem `bot.installed`/`bot.removed`, comandos e interações, mudanças de membros e, com leitura total, as mensagens do grupo — sempre cifradas. Webhooks só para endereços públicos em `https`
- Criar e gerir bots na app (#328), em Definições → Programadores → Os meus bots: um onboarding em cinco passos explica o que é um bot e o modo privado, sugere o username a partir do nome, mostra o token uma única vez (copiar limpa o clipboard ao fim de 60 s) e ajuda a escolher entre webhook e gateway. Em cada bot: nome, descrição, modo privado, rodar ou revogar o token, webhook com tipos de evento e segredo, registo das últimas entregas, evento de teste, abrir a conversa com o bot e apagá-lo
- Adicionar um bot a um grupo (#326): na informação do grupo, os admins vêem a secção Bots, adicionam um bot (dos seus ou pelo username) ou partem do próprio bot e escolhem o grupo. Um ecrã de consentimento diz em palavras simples o que o bot vai poder fazer; ler todas as mensagens vem desligado e, se ligado, o grupo inteiro é avisado. Os admins podem depois mudar isso ou remover o bot. Os bots têm o distintivo BOT na lista de membros, no nome das mensagens e no cabeçalho da conversa, e as mensagens de sistema dizem quem adicionou, removeu ou deu leitura total a um bot
- Comandos dos bots com `/` (#324): os bots registam comandos com descrição em EN/PT e opções (texto, número, pessoa, data e hora, escolha). Ao escrever `/` numa conversa com bots aparece a lista, filtrada à medida que se escreve; os comandos com opções abrem um formulário com seletor de pessoa, de data e hora e de escolhas, e as opções que o bot completa pedem-lhe sugestões com o texto cifrado só para ele. Um `/comando` passa a ir só para os bots que o registaram, já com as opções separadas
- Mensagens interactivas dos bots (#325): cartões com cor, campos, miniatura e rodapé; botões (principal, secundário, perigo, link), menus de escolha simples ou múltipla, seletor de pessoas e formulários. Tudo vai cifrado dentro da mensagem e a app limpa e limita o que o bot envia antes de o mostrar. Um clique vai só para o bot, com estado de espera e aviso se falhar; os componentes ficam desativados quando expiram. Os bots podem responder só a uma pessoa ("Só tu vês isto"), em direto e sem guardar. Nas builds de desenvolvimento há uma galeria com todos os componentes
- Segurança dos bots (#343): um bot que excede repetidamente o limite de envio é suspenso sozinho e o dono é avisado (pode reactivá-lo em Os meus bots); os operadores podem suspender qualquer bot ou parar todos com `BOTS_DISABLED`. Os admins vêem a actividade dos bots no grupo (quem adicionou, removeu ou deu leitura total, suspensões e comandos usados por admins), guardada um ano. Qualquer pessoa pode pedir a um bot que apague os seus dados, e apagar a conta pede-o a todos os bots com quem partilhava conversas. Regras de dados para quem desenvolve bots em `docs/security/bots.md`
- Bot oficial de lembretes e agendamentos (#332): `/remind` para ti, para alguém ou para a conversa, com horas escritas em português ou inglês ("amanhã às 9", "daqui a 10 minutos", "todas as segundas às 10:00"), uma vez ou a repetir; `/schedule` para publicar mensagens mais tarde; `/reminders` para ver e cancelar; fuso horário e horas de silêncio por pessoa. Funciona em modo privado, os trabalhos sobrevivem a reinícios, e um lembrete perdido é entregue marcado como atrasado
- Bot oficial de moderação (#333):
  - boas-vindas aos novos membros, com a opção de os manter silenciados até aceitarem as regras;
  - comandos de admin `/warn`, `/mute`, `/kick` e `/ban`, com avisos que sobem até à remoção;
  - com leitura total, filtros de links, palavras proibidas, flood, mensagens repetidas e modo lento;
  - registo de moderação noutra conversa.

  Os admins decidem num novo interruptor, "Deixar moderar membros", anunciado ao grupo. Um bot nunca pode silenciar, remover, banir nem apagar mensagens de admins ou moderadores. O grupo vê cada acção, e os admins vêem e levantam os bans. O conteúdo das mensagens nunca é guardado
- Bot oficial de tarefas e standup (#334):
  - `/task` cria, lista, conclui e atribui tarefas, com cartões com botões e aviso quando chega o prazo;
  - `/standup` publica à hora marcada um formulário no grupo e, no fim, um resumo com os planos, os bloqueios e quem não respondeu;
  - `/digest` envia um resumo semanal.

  Funciona em modo privado e sem integrações, e as respostas do standup apagam-se depois do resumo
- SDKs de bots (#329): `@zwosocial/bot` (TypeScript) e `github.com/CreadorLanda/yo/sdk/go` tratam das chaves e da cifra, de comandos, botões e autocompletar, do gateway com retoma, dos webhooks assinados e dos limites de pedidos. Há exemplos de eco, lembretes, sondagens e notificações do GitHub. O CI corre os bots de exemplo contra um servidor real. Os bots passam também a receber as mensagens da sua conversa directa com uma pessoa
- Site para quem desenvolve bots (#330), em `developers/` (Docusaurus, EN e PT): início rápido, conceitos (cifra, modo privado), guias de comandos, componentes, eventos e integrações, os dois SDKs, regras de segurança e uma referência da API gerada a partir da especificação OpenAPI. Tem pesquisa, e o CI falha com links partidos ou páginas sem tradução
- Documentação para criar bots com um LLM (#331): o site publica `llms.txt`, `llms-full.txt` e cada página em Markdown, gerados a cada build. Há também um guia para agentes de programação (`sdk/BOTS.md`) com receita, restrições, modelos e erros comuns, e uma página com prompts prontos a copiar. O teste de ponta a ponta dos SDKs passa a aceitar qualquer bot, para verificar o código gerado

#### Câmara e posts
- Uma só câmara para tudo, com a disposição do Instagram: barra de modos em baixo (Post, Story, Reel, Direto), obturador grande, galeria à esquerda e troca de lente à direita. Tocar tira foto e manter grava vídeo; o Reel e as ferramentas de vídeo gravam ao toque, com o tempo a encher uma barra no topo
- Posts no perfil: um carrossel de até 10 fotos e vídeos, ou um reel, com legenda e público (contactos ou toda a gente). Publicam em segundo plano, aparecem numa grelha no perfil e abrem num visualizador próprio, onde também se apagam
- O Direto passou a ser um modo da câmara: o título e o público escolhem-se por cima da lente, sem ecrã à parte. As ferramentas da story (texto, boomerang, mãos-livres, voz) ficam numa coluna à esquerda
- Servidor: novo módulo `posts` (`POST/GET/DELETE /posts`), com a media dos posts protegida da limpeza automática enquanto algum post a mostrar

#### Localização
- Partilhar a localização a sério numa conversa ou grupo: a posição atual, ou em direto durante 15 minutos, 1 hora ou até ser desligada. A folha mostra um mapa da tua posição antes de enviares, a bolha mostra o mapa, e tocar abre a aplicação de mapas
- A localização em direto atualiza a mesma mensagem, para na hora marcada ou quando quiseres, a partir da própria bolha, e continua com a app em segundo plano através de uma notificação. A posição segue cifrada de ponta a ponta e o servidor nunca vê coordenadas
- O mapa vem do OpenStreetMap, que fica a saber que zona foi mostrada mas não quem a vê. A lista de locais próximos, que era inventada, foi retirada
- Uma edição recebida passa a ser decifrada ao chegar, em vez de aparecer como um cadeado até reabrir a conversa

#### Credenciais
- Registo aceita email opcional com verificação por código; definições permitem alterar/remover email e alterar telefone com reautenticação, OTP de destino, conflitos genéricos, limite de tentativas e revogação de sessões após troca do telefone
- Os desafios de email e telefone guardam apenas hashes dos códigos, expiram, são de uso único e enviam notificações de segurança após alterações concluídas

#### Perfil
- Abrir a foto de perfil de alguém a partir da informação da conversa volta a mostrar a foto em ecrã inteiro. Antes aparecia no topo o caminho da rota e a foto dizia estar oculta mesmo quando não estava (#529)
- Partilha do perfil (#285): o cartão de partilha passa a ter atalhos para WhatsApp, Messenger, Facebook, imagem + ligação (folha do sistema, que lista Instagram, TikTok e outras apps) e copiar ligação, e a ligação partilhada é o URL público `/u/<username>` (sem dados pessoais no URL). WhatsApp, Messenger e Facebook abrem o compositor com o texto e a ligação; o alvo imagem exporta o cartão a 1080 px e copia a ligação; se a app não estiver instalada usa-se a folha de partilha do sistema. O servidor serve a página pública `GET /u/<username>` (só nome, username e bio; 404 limpo para perfis inexistentes ou com username privado; botão para abrir na app e ligações às lojas via `PLAY_STORE_URL`/`APP_STORE_URL`). Falta: abertura direta por App Link/Universal Link. Abrir `/u/<username>` na app resolve o utilizador e mostra o perfil com um botão Mensagem, que só então abre a conversa (sem sessão só vai para o onboarding); a página pública tem limite de pedidos por IP
- A foto de um participante numa conversa directa abre em ecrã inteiro, carregada pelo endpoint público que respeita a visibilidade definida pelo dono; a partilha do perfil gera um cartão visual só com dados públicos e recorre à partilha de texto se a captura ou a folha do sistema não estiver disponível

#### Web
- As ferramentas das Lives também no browser: escolher o público, Live conjunta, palco, comentários em tempo real, moderação e estatísticas, com a mesma folha de ferramentas do telemóvel
- Lives no browser ao estilo TikTok: palco vertical, quem está a emitir e o número de espectadores no topo, comentários e corações em tempo real, e controlos de microfone, câmara e terminar para quem emite. Os comentários não ficam guardados nem são moderados
- O app corre no browser (`bun run web`): entrar, ver conversas e fazer ou atender chamadas de voz e vídeo, com a mesma cifragem de ponta a ponta das chamadas no telemóvel. Câmara e base de dados local ainda não existem na web; o tema Liquid mostra só a cor de fundo
- A API aceita pedidos de browsers só das origens listadas em `CORS_ALLOWED_ORIGINS`; vazio por omissão, as apps nativas não precisam dela

#### Stories
- Stories colaborativas (#280): uma story a que até dez pessoas acrescentam. O dono escolhe os colaboradores entre os seus contactos e o público (todos, contactos ou amigos chegados); cada colaborador acrescenta a sua foto, vídeo ou texto, e quem vê reconhece a story pelo avatar e pelo nome de todos os contribuidores, com as partes por ordem. O dono convida e remove (remover tira também o que a pessoa acrescentou), os outros podem sair, e terminar apaga a story inteira. Os convidados aceitam ou recusam antes de acrescentar, e até lá só o dono os vê na lista. Quem bloqueou um contribuidor não vê as partes dele nem o nome dele na lista, e um bloqueio entre o dono e um colaborador tira-lhe o lugar. Na app: Stories → ícone de pessoas. `POST /api/story-collabs` e `collab_id` em `POST /api/stories`; migração `0082`
- Reacções múltiplas: uma pessoa pode deixar vários emojis no mesmo story. Cada story passa a trazer as contagens por emoji (`reactions`) e as escolhas de quem lê (`my_reactions`), no feed e no story individual
- `GET /api/stories/reactions` publica o conjunto de emojis aceites, para o cliente não guardar a sua própria cópia e ficar a divergir da lista
- Stories aceitam votações com duas ou três opções, stickers de pergunta e menção que se podem posicionar, fundos de imagem para textos e comentários que expandem cinco de cada vez
- Escolher quem vê cada story (#426): *Partilhar só com…* entrega a story apenas às pessoas escolhidas, e *Esconder story de* tira-a a quem escolheres, também nos Momentos. O servidor aplica as duas listas ao feed, à story e aos ficheiros
- Vários stickers na mesma story (#430): até seis sondagens, perguntas e menções, cada um no seu lugar e com um × para o tirar; os votos contam por sondagem. Apps antigas continuam a ver o primeiro sticker
- Mencionar pessoas em qualquer story (#431): ao escrever `@` no texto, nas perguntas ou no sticker de menção aparecem sugestões; quem é mencionado e pode ver a story recebe uma notificação, e tocar na menção abre a conversa com essa pessoa
- Cor do texto nas stories (#447): ao escrever, uma fila de cores no topo muda a cor das letras. O texto e os stickers ficam no mesmo sítio e com o mesmo tamanho no editor e depois de publicados, também numa story de texto com imagem de fundo
- As stories já não passam todas de uma vez nem acabam num ecrã preto a pedir para adicionar uma story (#449): o visualizador segue a story pelo id, e só o fim da story que está no ecrã passa à seguinte
- No Android, os botões de cima das stories, da câmara e do ecrã de quem vê já não ficam por baixo da barra de estado (#450)
- As stories expiradas desaparecem do feed à hora em que acabam, em vez de ficarem como "No longer available" até atualizar (#451)
- Respostas às perguntas das stories (#455): ficam guardadas com a story, o autor vê-as todas em "Ver respostas" e pode partilhar uma na sua story, com uma foto de fundo; aparece a pergunta e a resposta, sem o nome de quem respondeu
- As stories com foto deixam de mostrar duas faixas escuras no topo e no fundo: a sombra agora entra em degradê (#457)
- Texto das stories com fundo (#459): o botão "A" ao lado das cores alterna entre sem fundo, uma pílula sólida na cor do texto e uma pílula escura translúcida
- Amigos chegados (#460): lista editável (pesquisa, selecionar todos), stories só para essa lista, anel numa cor própria (aleatória por defeito, escolhida pelo autor) e um nome e emoji opcionais que só a lista vê
- Tocar no selo de amigos chegados numa story (#464): na tua, explica com quem foi partilhada e leva à lista; na de outra pessoa, diz que ela te adicionou e deixa adicioná-la aos teus amigos chegados num toque

#### Denúncias
- Denunciar uma conversa tem agora o seu próprio ecrã: motivo, nota opcional e, se quiseres, as mensagens que servem de prova. Nada é enviado sem as escolheres e sem um acordo explícito, porque o servidor não lê as conversas; as provas ficam à parte, só a moderação as vê e são apagadas ao fim de 90 dias
- Uma denúncia numa conversa direta inicia 24 horas sem contacto nos dois sentidos (mensagens, novas conversas e chamadas). Desbloquear não o levanta e uma denúncia repetida não o prolonga
- As duas pessoas recebem o mesmo aviso neutro, "Conversa em pausa" com o tempo que falta, sem dizer quem denunciou nem porquê. A caixa de texto volta sozinha quando o período acaba

#### Reacções
- Teclado de emojis e figurinhas com separadores de recentes, favoritos e emojis personalizados. Podes adicionar imagens WebP/PNG de 512×512 até 100 KB à tua coleção privada, pré-visualizar, dar um nome e remover; os ficheiros só ficam disponíveis para ti até serem enviados numa conversa
- Catálogo Unicode pesquisável para mensagens, stories, posts e comentários, com tons de pele e sequências actuais
- Limite uniforme de duas reacções por pessoa e item, aplicado no servidor e no cliente; formatos antigos de uma reacção continuam válidos
- Reacções persistentes adicionadas a comentários de stories e canais

#### Canais
- Respostas públicas a comentários ficam guardadas no servidor; respostas privadas a comentários identificados seguem por conversa cifrada e não aparecem no thread público
#### Privacidade das conversas
- Controlos de privacidade avançada por conversa: bloquear reencaminhamento, proteger capturas de ecrã quando a plataforma suporta, confirmar abertura de links, restringir mensagens/chamadas a administradores em grupos e limitar tipos de mensagem. As regras são persistidas e aplicadas no servidor; a proteção de captura é explicitamente best-effort no Android e não é prometida no iOS/web.
#### Privacidade
- O Modo Ghost passa a ser uma sessão controlada pelo servidor: dura duas horas, pode ser ativado uma vez por dia UTC e expira de forma consistente em todos os dispositivos.
- A escolha de descoberta por contactos feita no registo é guardada, pode ser alterada nas Definições e é aplicada à pesquisa de pessoas.
- O bloqueio da app pode usar o código do dispositivo através do pedido de autenticação do sistema; se o pedido for cancelado ou não estiver disponível, o código interno continua no ecrã como alternativa.
- Conversas trancadas podem ser encontradas pelo nome ou nome de utilizador sem mostrar prévias; abrir o histórico, notificações e respostas rápidas exige desbloqueio no dispositivo.

#### Temas
- Novas instalações usam o tema oficial **ZwoSocial Liquid**, com AMOLED preto no modo escuro; temas e preferências já guardados continuam intactos
- Novo tema oficial **ZwoSocial Liquid**: fundo de cor líquida animado na GPU (Skia) por trás do ecrã inicial e das conversas, cabeçalho transparente com ações numa cápsula de vidro, barra inferior de vidro flutuante cujo indicador estica ao passar de um separador para outro, e bolhas translúcidas. Claro e escuro. Pára quando o ecrã fica tapado e respeita o "reduzir movimento"
- "Líquido" passa a ser uma opção de movimento do fundo no criador de temas

#### Lives
- Live conjunta: iniciada num chat a dois, as duas pessoas são anfitriãs e moderadoras. A outra pessoa é convidada como numa chamada e, se recusar, pode entrar mais tarde
- Quem inicia escolhe o público: membros do chat, grupo ou canal, contactos, pessoas escolhidas, ou pública. As Lives dos Stories não precisam de destino
- Moderação: banir (sai da sala na hora e não volta), apagar comentários, desligar comentários e nomear moderadores. Administradores de grupos e canais moderam as Lives desses sítios
- Palco: espectadores podem pedir para falar e os moderadores podem chamar alguém, que aceita ou recusa
- Comentários guardados e em tempo real, e estatísticas para quem anfitria: espectadores, pico, únicos, corações, comentários e duração
- Novo ecrã da Live ao estilo TikTok: vídeo em ecrã inteiro (dividido quando há duas ou mais pessoas a falar), comentários em baixo à esquerda, corações com duplo toque, e as ferramentas de moderação num único botão. Ao terminar, quem anfitria vê o resumo da Live
- Antes de entrar em direto escolhe-se o título e o público, a partir dos Stories, de um chat, de um grupo ou de um canal

#### Hangout
- Salas de hangout no servidor (#261): cada conversa ou grupo pode ter uma sala aberta onde as pessoas entram e saem sem tocar a ninguém, com voz e vídeo para todos, até 8 pessoas. Quem está lá dentro tranca e destranca a sala; quem a abriu e os admins do grupo expulsam, e quem foi expulso não volta. Cada pessoa está numa sala de cada vez, quem fecha a app sem sair é tirado ao fim de 45 s, e a sala acaba quando sai o último. A app recebe em tempo real quem entra e sai (o ecrã da sala e a presença chegam na #262 e na #263)

#### Momentos
- Momentos no perfil (#414): as stories que guardas ficam no perfil depois de expirarem, no lugar da grelha de Posts. Ao publicar, *Guardar nos Momentos* vem ligado, com público próprio: Todos (por omissão), Contactos ou Só eu. Os outros veem os teus momentos na informação da conversa, conforme esse público. No visualizador, *Remover dos Momentos* tira-o do perfil sem apagar a story
- Publicar uma story tem agora dois passos, como no WhatsApp (#414): o editor fica limpo, com um resumo de quem vê e o botão seguinte, e um ecrã *Partilhar story* organiza quem vê, Momentos, duração e mais opções

#### Menções
- Escrever `@` em grupos, conversas directas e canais (posts e comentários) abre a lista de pessoas que se podem mencionar, filtrada à medida que se escreve; escolher uma insere o `@username` (#374)
- As menções aparecem destacadas e, ao tocar, abrem uma folha com a foto, o nome, o `@username`, o papel e o distintivo de bot, com o botão **Mensagem**. Os admins do grupo ou canal têm lá também as acções sobre essa pessoa: mudar o papel e remover. Nos canais só a equipa e quem comentou são mencionáveis; os seguidores continuam privados
- Saber quando te mencionam (#385): a notificação diz "Ana mencionou-te" (ou "… em Grupo"), a lista de conversas mostra um `@` ao lado das não lidas, e dentro da conversa um botão `@` salta para a menção por ler. Uma menção notifica mesmo numa conversa silenciada, como no WhatsApp. É o telemóvel que deteta a menção depois de decifrar; o servidor continua sem saber quem foi mencionado

### ✏️ Changed (Alterado)

#### Conversas
- O menu de anexos fica só com fotos, câmara, documento, localização, figurinha e sondagem, em duas linhas de três sem células vazias. Saem o envio de áudio de ficheiro, contacto, evento e a folha de jogos de fachada (Xadrez, Dados, Puzzle, Quiz, Bowling, Cartas, que só enviavam um cartão) (#277)

#### Figurinhas
- O editor de figurinhas do chat já não estica uma imagem que não é quadrada: usa a mesma preparação, que a ajusta ao quadrado sem a deformar (#275)

#### Stories
- Visualizador de stories mais limpo (#423): o cabeçalho fica numa linha com um menu ⋯ para visibilidade, validade e acções do autor; em baixo, a resposta, o coração e os comentários numa só barra. Tocar no ❤️ reage; segurá-lo abre mais emojis

#### Privacidade
- Política de privacidade reescrita para a Play Store (#410): responsável e contacto, que dados se recolhem e porquê, quem mais os recebe (FCM, OpenStreetMap, bots), quanto tempo ficam guardados e como apagar a conta

#### Servidor
- `AUTH_DEV_CODES=true` mostra o código de verificação na app num servidor `prod`, enquanto o envio por SMS ou email não está pago (#406); os builds de teste e de produção passam a usar o novo servidor. Tem de estar desligado antes de haver utilizadores reais

#### Android
- Atualizações OTA seguras (#413): só chegam às apps com o mesmo código nativo e saem pelo CI com o endereço do servidor certo, em vez do `.env` local
- A app deixa de pedir permissões que não usa (#403): desenhar sobre outras apps, reprodução de áudio em segundo plano e acesso às imagens para detetar capturas de ecrã. As builds de release só falam com o servidor por https/wss
- A app de Android fica mais pequena (#419): as builds de teste e de produção passam pelo R8 e removem recursos não usados, já não levam o cliente de desenvolvimento, e só entram as fontes dos ícones que a app usa
- Ao ligar o telemóvel, a app já não tenta retomar a partilha de localização em direto, que o Android 15 não permite a partir do arranque (#420). A partilha termina quando o telemóvel reinicia

#### Live
- Ecrãs `live/setup` e `live/[id]` sem header: título de rota removido (ex. `live/[id]`, back "(tabs)"); header escondido; controlo de fechar/fim acessível no próprio ecrã; as outras páginas inalteradas (#286)

#### Conversas
- Removidos o chat local da Dandara, o atalho `@Dandara` e o gerador heurístico de temas enquanto as funcionalidades de IA estão adiadas; conversas e temas personalizados continuam disponíveis (#212; IA futura em #18 e #125)
- Limpeza do "hangout" (#265): remove-se a rota morta `hangout/[id]` e todas as strings da antiga sala simulada (chaves i18n por usar); a entrada "Abrir hangout" nas informações da conversa passa a "Chamada de voz", sem subtítulo a prometer vídeo ou jogos; as chaves de Live e de jogo movem-se para os seus namespaces (`live.*`, `game.*`, `call.*`)
- Eventos de entrada, saída e remoção em grupos mostram os nomes corretos e atualizam a conversa em tempo real; o aviso de membros bloqueados só aparece quando há alguém bloqueado
- O cabeçalho da conversa, o de pesquisa e o de seleção deixam de ficar por baixo da barra de estado, e ficam à mesma altura do título das outras páginas
- Conversas e grupos sem foto passam a mostrar uma cara gerada em vez de um círculo vazio, na lista, no cabeçalho, no Chat info, nos membros, nos arquivados, no reencaminhar e nos bloqueados. A cara gerada não aparecia no Android
- A lista de conversas e as mensagens abrem de imediato a partir do telemóvel, mesmo sem ligação, e a rede só acrescenta o que mudou. Abrir uma conversa deixa de voltar a decifrar e a pintar tudo: só as mensagens novas ou editadas são decifradas
- As mensagens recebidas ficam guardadas assim que chegam, com reações e estrelas, e o que foi apagado ou expirou enquanto a conversa estava fechada já não volta a aparecer
- Uma mensagem enviada sem ligação mantém-se visível ao reabrir a conversa e não desaparece quando a rede responde
- A conversa abre já com as mensagens e diretamente na mais recente, sem ecrã vazio nem scroll
- O microfone só é pedido quando se vai gravar, e não ao abrir uma conversa. O primeiro toque pede a permissão e a gravação começa no toque seguinte
- Todos os links (conversas, multimédia, definições) abrem num só browser dentro da app: Custom Tabs no Android e Safari View Controller no iOS, com título, partilha e "abrir no browser", e voltam à conversa com o gesto de voltar. Os links `www.` também passam a ser clicáveis, e esquemas perigosos (`javascript:`, `file:`, `intent:`) são recusados. Sem Custom Tabs no telemóvel, abre o browser do sistema
- Os links nas mensagens mostram um cartão com miniatura, site, título e descrição. O cartão é feito no telemóvel de quem envia e segue cifrado dentro da mensagem: o servidor não sabe que havia um link e quem recebe não visita a página. Aparece por cima do compositor enquanto se escreve e o X envia sem ele; não é criado em conversas que pedem confirmação antes de abrir links. No Android a página começa a carregar logo ao tocar no link

#### Chamadas
- Voltar atrás ou sair da app já não termina a chamada: ela continua em segundo plano e uma barra verde no topo, acima do nome e da foto da conversa, mostra a pessoa e o tempo. Um toque volta à chamada e o botão vermelho termina-a. O ecrã da chamada ganhou um botão para minimizar
- Numa videochamada a câmara desliga-se ao sair do ecrã ou da app e volta ao regressar
- Novo ecrã de chamada de grupo ao estilo do Discord: um cartão por pessoa com vídeo ou avatar colorido, anel verde em quem está a falar, microfone desligado à vista e toque num cartão para o pôr em grande. Uma chamada a dois passa a este ecrã quando entra uma terceira pessoa
- Os grupos têm botão de chamada no cabeçalho
- A linha da chamada na conversa mostra a hora e a duração certas assim que a chamada termina
- Novo ecrã de chamada de vídeo no estilo do WhatsApp: a outra pessoa em ecrã inteiro, a tua câmara numa janela pequena que se arrasta para qualquer canto e troca com um toque, e um painel de controlos (altifalante, câmara, microfone, virar câmara e desligar) que desaparece ao fim de uns segundos e volta com um toque. O nome e o estado ficam no topo, com a linha de cifragem que mostra a impressão digital ao tocar. O aviso de chamada não cifrada mantém-se. Também no browser

#### Marca
- Yo passa a chamar-se ZwoSocial: nome da app, textos em inglês e português, documentação e notificações
- Novo logo — um Z num balão de conversa — no ícone, no splash, no ícone temático do Android e nos ícones alternativos (Sunset, Phosphor, Sakura, Void)
- A cor da marca passa de índigo a violeta (`brand.600` `#5B3DF5`, `brand.400` `#9680FF`); o tema por omissão chama-se agora ZwoSocial Violet
- O esquema de links passa a `zwosocial://`. O identificador da app continua `app.yo.messenger`: está ligado ao Firebase, ao App ID da Apple e às instalações existentes, por isso o ZwoSocial chega como actualização da app actual

#### Visual
- Navegação passa para uma barra inferior com rótulos, e o cabeçalho do ecrã inicial deixa de ser violeta: fundo neutro, logótipo em texto e ícones de 44 px. Temas que querem o estilo antigo continuam a poder pedir a barra violeta e as abas no topo
- Nova escala tipográfica (corpo a 16 px, níveis `callout` e `label` novos) e neutros com um toque de violeta, para a cor da marca deixar de parecer colada por cima
- Lista de conversas mais arrumada: linhas de 76 px, nome a 16 px, pré-visualização a 15 px, separadores finos alinhados ao texto, chips de filtro sem borda e o tamanho de avatar do tema finalmente respeitado
- Botões, campos de texto e botões flutuantes sem sombras coloridas, com alturas e cantos iguais em todo o lado; definições com divisores alinhados aos rótulos
- Texto das mensagens a 16 px e bolhas com cantos de 18 px

#### Chamadas
- Chamadas sem E2EE agora mostram um aviso de que o servidor pode aceder ao áudio e vídeo; chamadas de grupo também estão listadas como não protegidas na documentação de segurança

#### Definições
- A opção de FAQ abre a documentação; a opção de contacto sem canal de suporte foi removida
- O botão redundante e sem ação para adicionar membros foi removido; administradores continuam a usar a opção funcional na secção de membros

#### Mensagens
- Dá para recuar no histórico da conversa (primeiro o que está no telemóvel, depois o servidor) e, ao reconectar, o que chegou enquanto estavas offline é sincronizado por inteiro, mesmo com mais de 50 mensagens (#613)
- O chat deixa de ficar "vivo" sem receber nada: o servidor fecha a ligação de quem perdeu um evento (para a app reconectar e sincronizar) e a app deteta um socket morto em cerca de 35 s, por exemplo ao trocar de Wi-Fi para dados móveis (#614)
- Os dois ticks aparecem quando a mensagem chega ao telemóvel, mesmo com a lista aberta, por push ou com a app fechada, e não só ao abrir a conversa. Nos grupos os ticks só ficam azuis quando todos leram (#611)
- A conversa mostra "online" ou "visto hoje às HH:MM" de verdade, respeitando "Visto por último e online" e o modo fantasma (quem esconde não vê o dos outros); quando não há nada para mostrar, a linha desaparece em vez de dizer sempre "visto há pouco" (#615)
- Mensagens de texto sem rede deixam de falhar ao fim de 20 s: continuam a tentar com intervalo de 2 s até 60 s e saem quando o socket volta a ligar; só um erro definitivo do servidor as marca como falhadas. O sticker mostra o relógio e, se falhar, fica com a opção de reenviar (#609)
- Fotos, vídeos, mensagens de voz e documentos entram na mesma fila: o ficheiro fica guardado na app, sobe uma só vez e sai sozinho quando há rede, mesmo depois de sair da conversa ou fechar a app (#609)
- Nomes pessoais por conversa ficam apenas no dispositivo; o outro participante vê só um aviso no chat, sem o nome escolhido (#199)
- A pesquisa dentro da conversa permite filtrar por não lidas, favoritas, multimédia, documentos, links e áudio, além de combinar cada filtro com texto de pesquisa
- Mensagens podem ser adicionadas/removidas das favoritas no menu de pressão longa; esta escolha é privada por utilizador e sincronizada entre dispositivos
- Self-chat de mensagens guardadas: cada conta pode abrir uma conversa activa e idempotente consigo própria, sem pedidos de amizade ou limite de mensagens pendentes

#### iOS
- Push notifications usam tokens Expo encaminhados pelo APNs, em vez de enviarem tokens APNs diretamente ao FCM
- Perfis EAS de desenvolvimento, preview e produção agora incluem builds iOS

#### Stories
- `POST /api/stories/:id/react` aceita `{"reactions": [...]}` e responde com o story e as contagens novas. A forma antiga `{"emoji": "..."}` continua a funcionar e substitui o conjunto, como sempre fez
- `GET /api/stories/:id/viewers` traz `emojis` por espectador; `emoji` fica a ser o primeiro deles, para clientes que não conhecem a lista

### 🐛 Fixed (Corrigido)

#### Perfil e grupos
- Em grupos, um membro novo que ficava com mensagens cifradas que não conseguia abrir (porque quem as enviou não lhe conseguiu entregar a chave na altura) passa a pedir a chave ao remetente, que a entrega logo, em vez de esperar pelo próximo envio dele. Se o remetente estiver sem rede, entrega-a ao abrir o grupo (#584)
- As fotos de grupos e de canais (foto e capa) deixam de ser apagadas ao fim de 30 dias, e as que ainda não tinham sido apagadas ficam guardadas. Se um download da foto falhar por falta de rede, volta a tentar quando a app regressa ou a ligação volta, em vez de ficar a cara gerada (#593)

#### Mensagens
- Reenviar uma mensagem depois de uma resposta perdida já não a duplica: cada envio leva o id do aparelho e o servidor devolve a mensagem que já guardou (#610)
- Com a conversa aberta e a app em segundo plano, as mensagens já não ficam lidas sem ninguém as ver e a notificação volta a aparecer; ao regressar, a conversa marca como lida a mais recente (#612)

#### Segurança
- O limite de tamanho dos pedidos passa a aplicar-se a qualquer corpo que não seja upload, seja qual for o `Content-Type` (#606)
- O limite por IP agrupa IPv6 por /64 e, com a tabela cheia, deixa de recusar IPs novos: descarta o mais antigo (#607)
- O orçamento de SMS avisa a 80% e ao esgotar (uma vez por hora) e guarda uma quinta parte para números que já têm conta (#608)

#### Android
- Vídeos deixam de crashar a app no Android (editor e visualizador de stories, vídeos nas conversas): o `expo-video` passa a ser compilado a partir do código, para a correção dele chegar à app (#539)

#### Conversas
- Quem entra num grupo sem o histórico já não vê, na lista de conversas, a última mensagem anterior à entrada (aparecia cifrada) nem as não lidas de antes de entrar: a pré-visualização e o contador passam a começar onde a conversa começa para essa pessoa, como já acontecia dentro do grupo
- As mensagens temporárias voltam a desaparecer: a limpeza falhava sempre que a mensagem expirada era a última lida de alguém (o que é quase sempre, porque é ao ler que o relógio começa), tinha uma resposta ou servia de prova a uma conquista — e uma falha travava a limpeza toda. A posição de leitura e os não lidos ficam iguais, a resposta perde só a citação (#561)

#### Stories
- Vídeo numa story já não aparece preto no editor: o clip toca em loop por trás do texto, dos stickers e do desenho, e o passo de partilha mostra um frame dele (#536)
- Stories em vídeo tocam com som, com um botão para silenciar que se mantém de uma story para a seguinte, e no iPhone tocam mesmo com o modo silencioso (#537)
- O teclado já não tapa a caixa de comentários de uma story: com os comentários abertos, a folha sobe e a caixa fica logo acima do teclado (#557)

#### Canais
- As visualizações dos posts de um canal contam: cada pessoa conta uma vez, quando o post fica à vista, e o número muda em tempo real para quem tem o canal aberto. O número de comentários já aparece antes de abrir os comentários e também muda em tempo real, e um comentário novo aparece logo na folha aberta. As respostas a comentários são guardadas e ficam por baixo do comentário a que respondem — antes ficavam só no telemóvel de quem respondeu. Um post publicado já não aparece duas vezes (#553)
- A foto e a capa de um canal já se mudam depois de o criar: as definições do canal mostram a capa com a foto por cima, como na criação, e tocar em cada uma escolhe outra imagem, que só é enviada ao gravar (#551)

#### Conversas
- Mensagens longas voltam a gerar notificação: o push levava a mensagem cifrada e passava do limite de 4 KB do FCM/APNs/Expo, que o recusava. Quando não cabe, o push leva só os identificadores e o telemóvel vai buscar a mensagem e decifra-a antes de notificar (#480)
- No iOS, a caixa de mensagem volta a comportar-se como um campo de texto normal: colar, substituir uma palavra pela sugestão do corretor e segurar para mover o cursor ou selecionar voltam a funcionar. A formatação (negrito, itálico, riscado, mono) aparece em botões dentro da caixa enquanto há texto selecionado, em vez de um menu ao segurar. No editor de stories, o texto e os campos dos stickers deixam de se mexer enquanto se escreve neles (#543)
- As mensagens dos grupos voltam a chegar em tempo real, sem sair e voltar a entrar na conversa. A ligação em tempo real de cada conversa já não se fecha quando o grupo se atualiza, volta a ligar-se sozinha quando cai (rede, ou a app em segundo plano no iOS) e, ao voltar, vai buscar o que chegou entretanto. O mesmo vale para a lista de conversas, canais e conversas anónimas (#544)
- Mensagens temporárias passam a desaparecer: o relógio só começava na última mensagem lida, por isso quase todas ficavam para sempre, e com os recibos de leitura desligados nenhuma desaparecia. Ler um chat arranca o relógio de todas as mensagens temporárias até ali; cada mensagem guarda o temporizador com que foi enviada (as escritas antes de o ligar não desaparecem); os dois lados veem a contagem e a mensagem sai do ecrã e do telemóvel na hora, sem reabrir a conversa (#540)

#### Live
- O host já não pode gostar do próprio live: botão de coração escondido + `heart()` no-op; servidor rejeita `Hearts` quando `userID == live.HostID` com `ErrForbidden`, antes de incrementar `hearts`; teste `TestHeartsRejectsHost` (host rejeitado, viewer conta, só +1); stats só somam hearts novos; copy "Broadcast to the room TikTok-style"→"Broadcast to the room", "Emite para a sala estilo TikTok"→"Emite para a sala"; EN+PT; sem schema (#508)

#### Chamadas
- ...(#506)
- A gaveta de adicionar pessoas a uma chamada deixa de ficar por baixo da barra de estado: mede o próprio ecrã e respeita as margens de todas as bordas, incluindo o notch em horizontal e a barra de gestos (#505)
- A informação do perfil de uma pessoa e o cabeçalho da conversa mostram uma única ação de voz e uma de vídeo, com ícones corretos; as etiquetas nas ações do perfil podem quebrar linha em vez de truncar (#502)

#### Grupos
- Na info de um contacto, "Criar grupo com…" abre a criação de grupo com essa pessoa já escolhida, e "Adicionar a grupos" mostra os grupos onde és admin e de que ela ainda não faz parte. "Grupos em comum" passa a mostrar só os grupos que partilham (#512)

#### Descobrir
- Descobrir mantém as margens laterais quando o filtro não devolve canais: o título, a busca e os filtros deixam de ficar encostados às bordas e o ecrã vazio alinha como o ecrã com resultados (#474)

#### Stories
- O editor de stories já não mostra o botão Desenhar enquanto o desenho não existe: abria sem permitir desenhar (#427)

#### Stories
- O teclado já não tapa o botão de avançar ao escrever uma story de texto: a barra de partilha sobe com o teclado (#425)

#### Navegação
- Voltar na lista de conversas já não leva ao ecrã de boas-vindas: sai da app. Entrar e sair da conta limpam a pilha de ecrãs, por isso voltar também não regressa ao ecrã de onde se entrou nem à lista depois de sair (#300)

#### Canais
- Comentário com identidade (ex. Pedro) já não aparece como Anonymous: `POST /api/channel-posts/:id/comments` com `anonymous:false` guarda `anonymous=false` + `author_id`, e a resposta criada passa a incluir `author_name` (antes só `ListComments` o preenchia ao recarregar); Anonymous só quando escolhido; teste server `TestCommentAuthorNameOnCreate`; app `mapCommentDTO` renderiza `author_name`, em conversas/`MentionText`; sem alteração de schema (#466)

#### Conversas
- A primeira nota de voz já funciona num só gesto: o toque que pede o microfone passa a gravar em modo bloqueado, com enviar e cancelar à mão, em vez de só mostrar o pedido (#301)
- Uma resposta citada já não encolhe o balão: a citação mantém largura suficiente para se ler, em vez de partir o texto ao meio e cortar a resposta e a hora (#499)

- Recarregar a app no dev client (Fast Refresh ou Reload) já não a faz crashar com `audioRecordSamplesDispatcher is not initialized`: o LiveKit passa a ser iniciado no arranque nativo em Android. Precisa de nova build (#299)
- Abrir em ecrã inteiro uma foto recebida já não fecha a app, e os vídeos nas stories e nas conversas já não crasham no Android (precisa de nova build) (#471)
- Mensagens já não desaparecem, sobretudo nos grupos: fotos, áudios e anexos a enviar já não somem quando outra mensagem chega, um envio falhado fica marcado com opção de reenviar, recarregar a conversa já não perde mensagens antigas e quem entrou no grupo sem chave volta a recebê-la (#471)
- Ver uma vez abre num ecrã próprio e cada abertura gasta uma visualização; já não fica aberta na conversa nem aparece na galeria. Uma mensagem destas recebida com a conversa aberta já não aparece como foto normal. Enquanto está aberta as capturas ficam bloqueadas; se alguém tirar uma, fecha e explica porquê; ao sair da app fica tapada (#471)
- O teclado já não tapa a legenda ao enviar fotos e vídeos, nem os campos de criar grupo e canal, definições do canal, pesquisa de membros, temas, stickers, live, amigos próximos, reações das stories, sala de jogo e código de bloqueio (#471)

#### Stories
- Fotos de perfil (#467): escolher uma foto no registo ou no perfil já não dá erro, e ela aparece no topo, nas stories, no perfil e nas definições; quem não tem foto mostra a cara gerada em vez de um círculo vazio
- Votar numa story com sondagem volta a funcionar: o voto fica guardado e os resultados aparecem logo; um único voto diz "1 voto" (#432)
- Passar de uma story para a seguinte já não engasga: a próxima é preparada antes de chegar a vez dela (#433)

#### Temas
- O tema Liquid passa a aplicar-se a toda a app e não só às abas e às conversas: Definições, Perfil, Chamadas, informações da conversa e do canal, canais, bots, temas, autocolantes, arquivadas, bloqueados, denúncias e o registo mostram o fundo líquido, e o cabeçalho do canal fica transparente como nos outros ecrãs
- No tema Liquid, os cartões desses ecrãs (grupos das Definições, secções da informação da conversa e do canal, estatísticas e posts do canal, bots, temas, autocolantes, bloqueados) passam a vidro translúcido em vez de blocos opacos, seguindo a intensidade do vidro do tema; folhas, menus e diálogos continuam opacos (#389)
- Diálogos, folhas e menus seguem o tema (#393): no Liquid passam a vidro fosco com a borda de luz da barra de baixo, legíveis por cima de qualquer conteúdo — confirmações, folha de gerir conversa, novo filtro, menu e reações de uma mensagem, anexos, comentários e menus do canal, listas, notas, detalhes da mensagem e comandos de bots; os pickers de ecrã inteiro mostram o fundo do tema. A barra de reações deixa as cores fixas e passa a usar as do tema, e "Reactions"/"Search emoji" ficam traduzidos
- Todos os campos de texto usam a fonte do tema (#393)
- A folha de partilhar o perfil segue o tema, e o botão de partilhar deixa de ficar por baixo da barra de navegação do Android (#393)
- No Liquid, os ecrãs abertos por cima das abas (incluindo o login e o registo) ganham um véu da cor de fundo do tema sobre o fluxo, e o texto secundário do tema escuro fica mais claro: as dicas e textos de ajuda, que quase não se liam, passam a ter contraste; os campos de texto e as caixas do código passam a vidro (#393)

#### Conversas
- Apagar uma conversa a partir da lista pede confirmação; antes um toque bastava para a esconder e limpar o histórico (#391)
- As horas na lista de conversas deixam de mostrar segundos e passam a dizer "Ontem", o dia da semana ou uma data curta, como no WhatsApp; a folha de gerir a conversa ganha a pega das outras folhas e a de novo filtro mostra a cara de cada conversa (#391)

#### Chamadas
- O histórico de chamadas mostra a hora legível ("25 nov, 21:18") em vez da data crua do servidor, e agrupa outra vez por Hoje, Ontem e Antes (#391)
- Terminar uma chamada no mesmo momento em que o servidor pede renegociação já não produz uma rejeição de promise não tratada (`PeerConnection cannot create an answer in a state other than have-remote-offer or have-local-pranswer`); só o ruído conhecido da desmontagem é absorvido, os erros reais continuam a aparecer; `room.disconnect()` tratado também nos clientes web (#304)

#### Mensagens
- Uma mensagem que desistiu de enviar (a vermelho) já não prende as que se escrevem a seguir na mesma conversa: estas seguem, e a falhada fica à espera de um toque para reenviar (#364)
- Uma resposta que chega com a conversa aberta mostra logo a citação da mensagem a que responde; antes só aparecia ao reabrir a conversa (#367)

#### Sessão
- Abrir a app a frio volta a entrar na sessão guardada. Quando outra parte da app lia a sessão ao mesmo tempo que o arranque, o arranque recebia "sem sessão" antes de a leitura acabar e mandava a pessoa para o onboarding

#### Mensagens
- Editar uma mensagem de texto ou a legenda de uma foto chega mesmo ao servidor. A edição ia sem cifrar e o servidor recusava-a sem aviso, por isso o texto novo só aparecia no ecrã de quem editou e voltava atrás ao reabrir. Agora vai cifrada como uma mensagem nova e, se falhar, o texto original volta e a app avisa
- Ao pressionar uma mensagem, a conversa por trás passa a ficar mesmo desfocada, como no iPhone, com só um escurecimento leve por cima. No Android o desfoque nem estava ligado, e uma camada preta forte escondia o que restava

#### Lives
- Iniciar uma Live num chat ou canal onde já há uma a decorrer entra nessa Live em vez de dizer que alguém já está em direto. Quem a iniciou volta como emissor (útil quando a app fechou a meio), os outros entram como espectadores

#### Perfil
- A foto de perfil escolhida no registo e na edição de perfil é agora enviada para o servidor e guardada antes de reportar sucesso; o URL devolvido pelo servidor é o que aparece no perfil, na lista de conversas e nas contas, também após reiniciar a app. Erros de upload/API deixam de ser silenciosos e mantêm a seleção para nova tentativa

#### Câmara
- O botão de filtros do visor das Stories agora abre os filtros reais para fotos; os filtros ficam fora do vídeo porque a gravação ainda não incorpora a sobreposição do preview
- A primeira captura após conceder a permissão espera a montagem da câmara, e dispositivos sem câmara retornam uma falha explícita em vez de capturar silenciosamente
- Recusar a câmara num chat abre a galeria como fallback, mantendo o envio no caminho de multimédia cifrada
- Em dispositivos sem câmara (emulador, Waydroid) as chamadas de vídeo e as Lives começam com a câmara desligada e só a ligam quando a pessoa toca no botão, em vez de falhar à entrada; o botão de câmara do chat abre a galeria
- Abrir a câmara dos stories já não passa pelo pipeline de fotogramas (worklets + Skia), a causa provável do crash ao abrir: só é criado quando há um filtro escolhido. Uma falha na árvore da câmara passa a mostrar "sem câmara" (o obturador abre a galeria) em vez de derrubar o ecrã
- O pinch-to-zoom funciona: o zoom é convertido de 0–1 para o intervalo da lente (`minZoom`–`maxZoom`); antes a câmara abria em zoom 0 e cada gesto era rejeitado
- O limite de duração do boomerang e do mãos-livres volta a parar a gravação, e um temporizador antigo já não dispara na gravação seguinte
- A pré-visualização da câmara volta a aparecer no Android. A VisionCamera 5.2.2 trazia código gerado para o React Native 0.85 e, no 0.81, a vista rebentava ao ler as props (`Cannot cast dynamic to a jsi::Value`) antes de pedir a câmara ao sistema. Actualizada para a 5.2.3, com o Nitro 0.37
- Quando a câmara falha, o "sem câmara" mantém-se até mudares de lente ou de filtro; antes voltava atrás no instante seguinte e cada toque no obturador dava "a câmara não devolveu nada"

## [0.0.2-alpha] - 2026-05-21

### ✏️ Changed (Alterado)

#### Documentação
- Especificação de canais: reações anônimas por padrão, comentários opcionais (anônimos ou identificados) com aprovação de admin

## [0.0.1-alpha] - 2026-05-14

### ❌️ Added (Adicionado)

#### Documentação
- Readme expandido com visão, filosofia e quick start
- Estrutura de documentação completa
- Getting Started guide
- FAQ completo

#### Tech Stack Definida
- Backend: Go + Gin/Echo + gRPC
- Mobile: React Native + Expo + TypeScript
- Database: PostgreSQL + MongoDB + Redis
- AI: Dandara AI Integration
- WhatsApp: Evolution API

#### Features Planejadas
- 💬 Messaging core (chat, grupos, canais)
- 🔒 Privacidade (ghost mode, E2E, app lock)
- 🎨 Customização (temas dinâmicos, AMOLED, glassmorphism)
- 🤖 AI features (assistente, smart replies)
- 🎮 Recursos estilo MSN (nudges, winks, display pictures)
- 🌐 Comunidades
- 📱 Multi-plataforma

### 📋 Planned (Próximas Versões)

#### v0.1.0 - Alpha Release
- [ ] Autenticação básica (JWT)
- [ ] Chat em tempo real (WebSocket)
- [ ] Envio de mensagens de texto
- [ ] Interface mobile básica
- [ ] Estrutura de banco de dados

#### v0.2.0 - Beta 1
- [ ] Grupos e canais
- [ ] Compartilhamento de mídia
- [ ] Reações a mensagens
- [ ] Busca de conversas
- [ ] Perfil de usuário

#### v1.0.0 - First Release
- [ ] Criptografia E2E
- [ ] Aplicativo Android
- [ ] Aplicativo iOS
- [ ] Aplicativo Web
- [ ] Integração Dandara AI
- [ ] Sistema de temas
- [ ] Modo Ghost

#### v2.0.0 - Community Update
- [ ] Comunidades
- [ ] Chamadas de voz/vídeo
- [ ] Mini apps platform
- [ ] Loja de temas
- [ ] Sync na nuvem

#### v3.0.0 - Desktop Release
- [ ] Aplicativo desktop
- [ ] Plugins
- [ ] API pública
- [ ] Bot ecosystem

---

## 🔄 Como Contribuir para o Changelog

1. Certifique-se que o change está em `main`
2. Use convenção de commit convencional:
   - `feat:` para novas features
   - `fix:` para bug fixes
   - `docs:` para documentação
   - `style:` para formatação
   - `refactor:` para refatoração
   - `test:` para testes
   - `chore:` para manutenção
3. Adicione entry apropriada no changelog

---

## 🏷️ Convenções de Versão

| Tipo | Sigla | Descrição |
|------|------|-----------|
| Major | x.0.0 | Mudanças incompatíveis |
| Minor | x.x.0 | Novas features compatíveis |
| Patch | x.x.x | Bug fixes compatíveis |

### Prefixos de Release

- **alpha**: Versão de desenvolvimento
- **beta**: Versão de teste
- **rc**: Release candidate
- **stable**: Versão estável

---

## 📄 Formato de Entrada

```markdown
### Added
- Nova featurexyz (#123)

### Changed
- Atualização no componenteABC

### Fixed
- Bug no login(#456)

### RemovedFeature
- DeprecatedAPImethod
```

---

## 🙏 Agradecimentos

Obrigado a todos os contribuidores que tornaram este projeto possível!

---

## 📟 Formato de Data

Use ISO 8601: `YYYY-MM-DD`

Exemplo: `2026-05-14`

---

<p align="right">
  <em>Última atualização: 2026-05-14</em>
</p>
