# Jogos no Zwo: a versão na app

**Estado:** aprovado a 24 de dezembro de 2026 · **Parte de:** `dev` em `d4c0611` · **Primeira entrega:** [o plano](../plans/2026-12-24-jogos-1-portas-e-tema.md)

O desenho está aprovado: [a folha](2026-12-24-jogos-na-app/mesa.webp), [a mesma mesa nos 20 temas](2026-12-24-jogos-na-app/temas.webp) e [o protótipo, que se joga no telemóvel](2026-12-24-jogos-na-app/prototipo.html). Este documento diz como ele passa para a app: o que muda para quem usa, o que se constrói, por que ordem, e o que fica de fora. Onde o texto e o protótipo não disserem o mesmo, vale o texto. Em inglês: [Games in Zwo](../../../superpowers/specs/2026-12-24-jogos-na-app-design.md).

A construção da primeira entrega corrigiu quatro pontos deste documento. Estão no seu lugar, marcados com "Corrigido ao construir".

**Mudou depois da primeira entrega, a 24 de dezembro de 2026: limpo, nas cores do tema.** Visto na app, um pano tecido e uma cor para cada jogo eram demais ao mesmo tempo. Onde este documento fala de panos com chão, franja e fio próprios, vale isto:

- A lista é uma página lisa com um quadro por jogo: as peças, o nome e uma linha. O quadro onde alguém espera leva um rebordo na cor do tema.
- O canto continua pendurado, puxa-se e abre a lista, numa só cor lisa, a do tema, rematada por uma linha fina de losangos em degraus. Essa linha é o único enfeite.
- O que é africano está nas peças, que agora estão também nas mesas e não só na lista: o soba e a palanca no Xadrez, as rolhas nas Damas, os botões de camisa no 4 em linha, e a flor, o sol, a folha e a lua no Maka.
- O tabuleiro é impresso na cor do tema. O anel de quem joga leva a mesma cor. O dourado fica para um só grito: Maka!

Para aprovar chegam "Em poucas linhas" e "O que ficou decidido aqui". O resto é para quem constrói, que tem ao lado [o código do protótipo](2026-12-24-jogos-na-app/codigo/): as regras com os seus testes (`regras/`), as contas de cor, os desenhos das cartas e das peças, os gestos (`jogo/`). É para ler e portar, não para copiar para a app.

## Em poucas linhas

- Nos grupos aparece um canto de pano que diz GAMES. Toca-se ou puxa-se, e a lista dos jogos desdobra-se sobre a conversa. Nas chamadas, o botão dos jogos passa a dizer GAMES e abre a mesma lista.
- As mesas que já existem na `dev` ganham o desenho aprovado e vestem o tema de cada pessoa.
- A mesa recolhe para o canto, e o jogo continua. Ninguém perde por voltar à conversa, atender uma chamada ou bloquear o telemóvel um instante.
- Entra a Sueca, inteira.
- Cada mesa escolhe as regras da casa antes de começar.
- O jogo de cartas passa a chamar-se Maka. "UNO" é uma marca de terceiros e sai de todo o lado: textos, avisos, documentação e código.

São quatro entregas, cada uma com o seu ramo a partir da `dev`, o seu plano e o seu PR: portas e tema, mesas, Sueca, regras da casa.

## Porquê

Quem está num grupo ou numa chamada quer jogar ali mesmo, com aquelas pessoas. A `dev` já resolve a parte difícil: mesas com voz e vídeo, regras julgadas no servidor, jogos dentro de chamadas e de lives. Falta o resto:

- a porta é um ícone de comando no meio de outros, e quem não o conhece não o encontra;
- as mesas funcionam, mas ainda não têm a cara do Zwo;
- a Sueca não existe;
- há uma só versão das regras, e cada casa joga à sua maneira;
- o jogo de cartas tem o nome de uma marca que não é nossa.

As Damas têm uma razão a mais. Em Angola joga-se com tampas de garrafa, as rolhas, e a nossa mesa quer ser essa.

## O que conta como bom

1. Da conversa à primeira carta são três toques: GAMES, o jogo, Dar cartas.
2. A mesa é do Zwo em qualquer tema, claro, escuro, preto real ou Liquid, incluindo os temas feitos por pessoas.
3. O que se agarra segue o dedo. Ao largar, continua com a velocidade que levava.
4. Quem nunca jogou percebe o que pode fazer sem ler as regras.
5. Ninguém perde uma partida sem querer.

**Fica de fora:** som, adversários automáticos, classificações e prémios, jogar com o telemóvel deitado, peças em 3D. Dinheiro, fichas e apostas não entram.

**Seria um falhanço, mesmo a funcionar:** o canto tapar mensagens; um texto que não se lê num tema; a Sueca com ar de casino; ter de escolher entre ver as pessoas e ver o jogo; alguma coisa que pareça copiada de outra marca.

## O que já existe e fica

- `server/internal/modules/play` guarda o jogo, julga cada jogada e manda a cada pessoa só o que ela pode ver. A app desenha e oferece as jogadas que a vista traz. Isto não muda.
- Mesas de até 6 pessoas (jogam 2 a 4, as outras veem), com acesso para amigos, por pedido ou aberto; convites, favoritos, denúncias e a fila de desconhecidos, com idade e consentimento.
- Um jogo por chamada ou por live, com a voz e o vídeo de lá (`places.go`).
- Quem deixa de dar sinal durante 45 segundos levanta-se da mesa, também nas chamadas e nas lives. A meio de uma partida isto muda, como se diz em "Recolher, sair, atender uma chamada".
- A página `/play`, o cartão de jogo que se manda pelos anexos e a Verdade ou mentira.
- A voz e o vídeo de uma mesa própria não são encriptados de ponta a ponta, tal como nas chamadas de grupo e ao contrário das chamadas a dois. O aviso continua na folha das pessoas.

## Três maneiras de construir

| | Como | Ganha-se | Perde-se |
|---|---|---|---|
| **A. Componentes da app** | Cartas, peças e caras são componentes React Native com `react-native-svg`. Mexem-se com Reanimated e `gesture-handler`, fora da thread do JavaScript. O pano (trama, franja, tinta a alastrar) desenha-se em SVG, no telemóvel e na web. | Vídeo dentro das caras; leitor de ecrã e teclado sem trabalho a dobrar; a web sai do mesmo código; aproveitam-se as mesas que existem | Há mais peças soltas para afinar em telemóveis fracos |
| **B. A mesa toda em Skia** | Um só desenho, como num jogo | O movimento mais fluido | O vídeo fica fora do desenho; o leitor de ecrã precisa de uma segunda mesa, invisível; a web teria de carregar o motor do Skia, que hoje não carrega |
| **C. O protótipo dentro da app** | Uma página web numa janela | O mais rápido a ficar igual | Arrasta-se em telemóveis fracos, não recebe o vídeo da chamada, e o tema entra à força |

**Vai a A.** As caras com vídeo são metade da mesa, e só ela as trata como parte do desenho. O movimento que falta ganhar em relação a B está quase todo no pano. (Corrigido ao construir: o pano ia em Skia no telemóvel. Vai em SVG nos dois lados, para a borda se mexer no mesmo quadro que as dobras; no Android uma tela do Skia tem superfície própria e pode atrasar-se um quadro num puxão rápido. Está isolado em `components/play/hem.tsx`: se num Android verdadeiro o puxão não aguentar os quadros, troca-se só esse ficheiro.)

## O desenho

### A regra

> O chão, as caras, o texto e os botões são do tema. O pano, as cartas e as peças são do jogo. O fio do tema remata o pano. O dourado é o jogo a chamar por ti.

### O tema, papel a papel

| Na mesa | Vem de | Contraste mínimo |
|---|---|---|
| Chão | `background`; preto real com o interruptor AMOLED; a corrente do Liquid, quando o tema a tem | texto 4,5:1 |
| Caras, botões redondos, pastilhas | `surface`; vidro no Liquid | texto 4,5:1 |
| Folhas e menus | `surface` opaca, também no Liquid | texto 4,5:1 |
| Texto | `text`, `textSecondary` e a letra escolhida no tema | 4,5:1 |
| Botão principal, canto GAMES, botão GAMES das chamadas, faixa que fecha a lista | `primary`, com `onPrimary` por cima | 4,5:1 |
| Franja do pano | `primary` | 1,9:1 sobre o chão |
| Linha cosida e cantos do pano | `primary` | 3:1 sobre a barra |
| Verso das cartas | `primary` | 3,2:1 sobre o papel |
| Pano | a cor do jogo; no Maka, a cor da carta em jogo | texto do pano 4,6:1 |
| Cartas, peças e casas do tabuleiro | do jogo, iguais em todos os temas | números 4,5:1 |
| Dourado `#FFB90F` com letra `#1B1026` | do jogo: relógio da vez, botão de ação, última carta, pontos do teu par, último lance, vencedor. Nunca é cor de letra num fundo claro | letra 10,6:1 |

As contas:

- A cor do tema só muda de luminosidade, nunca de tom, e só o necessário para chegar ao mínimo. É preciso: medidos hoje, 11 dos 40 lados claros e escuros dos temas da app têm o texto do botão principal abaixo de 4,5:1.
- Num tema sem cor, o pano perde um pouco de força (fica com 82 % do croma), para não gritar.
- No Liquid o pano é tecido fino. Deixa passar 14 % da corrente, ou 5 % nos panos de letra escura, e a sua luminosidade ajusta-se à pior cor que a corrente lá possa pôr. A borda é opaca.
- As contas correm uma vez por tema, na altura. Um tema feito por uma pessoa tem as mesmas garantias dos da app.
- Nas chamadas e nas lives, no telemóvel e na web, a mesa segue o tema claro ou escuro de cada pessoa, como o resto do ecrã. (Corrigido ao construir: o texto dizia o lado escuro, que era o que a app fazia; a `dev` mudou entretanto.)

`tableColors()` (`mobile/data/play-theme.ts`) ganha estes papéis e continua a ser uma função pura. `useTable()` continua a ser a única maneira de uma mesa ter uma cor. As fórmulas estão em `codigo/jogo/tema-cores.js` e `cor.js`, e o que têm de garantir em `codigo/regras/tema.test.js`. As cores próprias de cada jogo estão no fim deste documento. A secção "Game table colours" de `docs/tech/design-system.md` reescreve-se com esta tabela.

Isto muda uma decisão da `dev`: hoje as casas dos tabuleiros são impressas na cor principal do tema. Passam a ser do jogo, porque com rolhas, botões e palancas o tabuleiro faz parte do desenho, e o tema já está em tudo o que o rodeia.

### As portas

**Grupos.** Uma ponta de pano pendurada por baixo do cabeçalho, à direita, com a palavra GAMES.

- Aparece onde a pessoa pode ligar e o grupo aceita jogos. Não aparece em canais nem com bots. Nos grupos, o ícone de comando sai do cabeçalho: uma porta só.
- Fica por baixo dos avisos presos no topo. Encolhe quando se rola para mensagens antigas e quando o teclado abre. Esconde-se na pesquisa e ao selecionar mensagens. (Corrigido ao construir: tem mais uma forma. Quando até o canto encolhido tiraria espaço a alguma coisa em que se toca, recolhe-se para trás do cabeçalho.)
- Balança uma vez, na primeira vez que a pessoa abre um grupo depois da atualização, para dizer que se puxa. Depois não volta a mexer-se sozinha.
- Com uma mesa recolhida, a ponta veste o pano desse jogo e diz Mesa. Quando é a tua vez, fica dourada.
- Para quem está numa chamada dessa conversa, o canto abre os jogos da chamada: é lá que estão as pessoas.
- O toque faz tudo o que o puxão faz. No Android, o gesto de voltar nasce na mesma margem, por isso o canto só agarra puxões para baixo.

**A lista.** Uma dobra por jogo: o nome, o que é, para quantas pessoas, e as peças do próprio jogo. A ordem é Maka, Sueca, Xadrez, Damas e 4 em linha lado a lado. Verdade ou mentira fecha a lista onde já hoje se pode jogar.

- Se já há mesa aberta nesse grupo, a dobra diz quem espera e quantos faltam, e o toque senta.
- Um jogo para o qual falta gente (membros do grupo, ou pessoas na chamada) aparece apagado e diz quantas faltam. Numa conversa ou chamada a dois, a Sueca não aparece.
- Escolher um jogo abre a mesa e manda o convite para a conversa. É o cartão de jogo que já existe, com o desenho novo. Se já havia mesa aberta, senta-te nela e não manda nada.
- Quem recebe tem um aviso só, o da mensagem. Respeita quem silenciou a conversa e abre-a com o convite e o canto à vista. O aviso próprio dos jogos (`play.invite`), que hoje sai também, não olha ao silêncio e pára nas 30 pessoas, fica para os convites a uma pessoa.
- **Uma mesa aberta numa conversa é dessa conversa.** Hoje os amigos de quem a abriu também a veem, podem sentar-se e, se o jogo é dos seus favoritos, são avisados. Deixa de ser assim: gente de fora só entra por convite, ou se quem manda na mesa mudar o acesso no ⋮, onde a primeira escolha passa a dizer "Só esta conversa".
- A Sueca só entra na lista com a terceira entrega. Não se anuncia o que ainda não se pode jogar.
- Cabe sem rolar a partir de 640 pontos de altura. Abaixo disso, ou com a letra do sistema grande, rola.

**Chamadas e lives.** O botão de comando passa a dizer GAMES, na cor do tema, e a lista sobe dele. Escolher um jogo abre-o para todos os que lá estão, como hoje, sem cartão na conversa. Com um jogo aberto, o botão diz Mesa, e recolher volta à chamada com as caras grandes. Nas lives abre quem apresenta, como hoje. Vale para o telemóvel e para a web: `app/call/[id].tsx`, `app/call/[id].web.tsx`, `components/live/live-stage.tsx` e `app/live/[id].web.tsx`.

**Conversas a dois.** Fica o ícone no cabeçalho, e abre a mesma lista. Com uma mesa recolhida, o ícone veste a cor do jogo, e o dourado quando é a tua vez.

**A página `/play`.** Continua a ser a casa dos jogos fora das conversas, com favoritos, mesas de amigos e desconhecidos. Muda de roupa, não de função.

### A mesa

De cima para baixo:

1. A seta de recolher, o nome do jogo, de onde é a mesa (o grupo, ou o tempo da chamada) e o ⋮, com as regras, os convites, as pessoas e o acesso. Nos jogos a dois tem também desistir; no Xadrez e nas Damas, propor empate; no Xadrez, pedir para voltar atrás.
2. O pano, com as caras sentadas na borda.
3. A linha da vez: a tua cara, uma frase curta que diz o que podes fazer e, quando há, o botão dourado à direita.
4. A tua mão. Nos jogos a dois, as peças comidas, os relógios e, no Xadrez, os lances para rever.
5. Os comandos, ao alcance do polegar.

**Os comandos** são microfone, câmara, gritos, mensagens e sair. Numa mesa sem conversa por trás, o lugar das mensagens é de convidar. Numa chamada, o lugar das mensagens é do altifalante, e sair do jogo não é vermelho, para não se confundir com desligar. Desligar fica na chamada, a um toque em recolher. O cadeado, ou o aviso de que a chamada não é encriptada, continua ao lado do tempo. Nas lives, os comandos da live ficam onde estão.

**As mensagens** recolhem a mesa e abrem o teclado da conversa. O protótipo deixa ler e escrever por cima da mesa; na app isso obrigaria a repetir o ecrã da conversa, com a encriptação dentro, e fica para depois.

**As caras** são o retrato ou a câmara, com o nome, o microfone e, nas cartas, quantas restam. O contorno é o relógio da vez: uma linha contínua que se gasta e que no último quinto passa a vermelho. Um toque na tua cara liga a câmara. Um toque noutra abre a folha das pessoas da mesa, como hoje; nas chamadas e nas lives não faz nada. Quem só está a ver aparece em caras pequenas ao lado do ⋮.

**Tamanhos.** Do mínimo de 320 × 640 pontos até ao tablet e ao computador, onde a mesa fica ao centro com 640 de largura no máximo. Só ao alto, como a app.

### Recolher, sair, atender uma chamada

- **Recolher** (a seta, puxar o topo, ou voltar atrás no telemóvel) guarda a cadeira, o relógio e a voz, e devolve a conversa. A mesa fica no canto. Fora dessa conversa, uma faixa no topo da app leva de volta, no sítio e na forma da faixa da chamada em curso. Uma mesa sem conversa só tem a faixa. Nunca há duas: durante uma chamada, a mesa está dentro dela. Com o microfone ligado, o canto e a faixa mostram-no.
- **Sair** é a única maneira de se levantar. A meio de uma partida, mesmo entre rondas, pergunta primeiro e diz o que acontece: num jogo a dois perdes a partida; no Maka os outros seguem sem ti; na Sueca o servidor acaba a mão por ti e a mesa fica à espera de alguém para o teu lugar.
- **Uma mesa de cada vez**, como hoje. Abrir ou entrar noutra a meio de uma partida é sair dessa, por isso pergunta primeiro, com as mesmas palavras.

**Deixar a app** (outra app, ecrã bloqueado, rede fraca) não é sair.

- A meio de uma partida, mesmo entre rondas, a cadeira fica guardada 3 minutos em vez de 45 segundos. A cara apaga-se e diz "Ausente". Quem volta a tempo retoma o seu lugar. Vale em todas as mesas, também nas chamadas e nas lives, onde desligar ou sair levanta logo, como hoje. Só na fila de desconhecidos ficam os 45 segundos.
- O relógio não pára. No Xadrez e nas Damas gasta-se o tempo de quem falta. Nos outros, falhar a vez já não faz perder: o servidor joga por essa pessoa. No Maka tira uma carta e passa, como hoje; no 4 em linha deixa cair um botão na coluna livre mais perto do meio; na Sueca joga a carta legal mais baixa.
- Quem está à mesa, com ligação, e falha três vezes seguidas sai, como hoje no Maka. Enquanto alguém está ausente, as falhas não contam.
- A voz e a câmara da mesa param quando a app sai do ecrã, para ninguém ficar com o microfone aberto no bolso, e voltam como estavam. Para falar com o telemóvel guardado há a chamada, que leva a mesa dentro.
- Se a app fechar e voltar a tempo, a faixa aparece logo: `GET /play/home` já diz em que mesa se está.

**Atender uma chamada** a meio de uma partida não a perde. A mesa recolhe para o botão GAMES da chamada, que passa a dizer Mesa, e abre-se por cima dela. Enquanto a chamada durar, a voz e o vídeo são os da chamada, e o microfone e a câmara da mesa ficam desligados. Os outros leem "Numa chamada" na cara dessa pessoa. Ao desligar, a mesa volta ao canto da conversa, com o microfone desligado. É igual para uma mesa aberta já durante uma chamada de outra conversa.

No servidor a mesa não muda de sítio nem de dono: muda só onde se vê e por onde passa a voz. Quem está na chamada e não está nessa mesa continua a poder abrir o jogo da chamada; quem trouxe a sua mesa só entra nele se sair dela.

Hoje, fechar o ecrã `app/play/[id].tsx` já é levantar-se. O sinal de presença e a voz passam a viver fora do ecrã. No telemóvel há onde aprender: é assim que já vivem os da chamada. Na web não há, porque lá a chamada pertence ao seu ecrã; a mesa também recolhe na web, enquanto a página estiver aberta, e as chamadas na web ficam como estão.

### Antes e depois do jogo

**Sala de espera.** As cadeiras vazias veem-se, e um toque numa delas convida. Quem abriu a mesa tem o botão Dar cartas (Começar, nos tabuleiros), que acende quando há gente que chegue. Os outros leem "O Nelo dá as cartas". A partir da terceira entrega, as regras da casa estão ali, à vista de todos, e só quem manda na mesa lhes mexe. Ficam guardadas no telemóvel dessa pessoa para a próxima mesa do mesmo jogo.

**Fim.** O retrato de quem ganhou vira carta de figura, com uma frase a dizer porquê. Primeiro Jogar outra vez; depois "Ou troquem de jogo", com os outros em fila. No Xadrez há também Rever.

**Mandar ao grupo.** Numa mesa aberta a partir de uma conversa, quem ganhou tem um botão que manda essa carta para lá. No protótipo ela ia sozinha. Na app é com um toque, porque a mensagem vai em nome de quem ganhou. Na Sueca, o botão aparece aos dois do par.

### Jogo a jogo

Em todos, tocar e arrastar fazem o mesmo.

- **Maka.** 108 cartas em quatro forças, cada uma com a sua cor e a sua forma: Flor, Sol, Folha e Lua. O pano tinge-se com a força em jogo a partir de onde a carta caiu. As setas à volta do monte crescem no sentido do jogo. As cartas que não servem escurecem. O número de cartas de cada um vê-se antes de se ler, no leque atrás da cara. O botão dourado muda com a ocasião: Maka!, Apanhar, Duvidar.
- **Xadrez.** Plano, com peças nossas: o rei é um Soba, o cavalo é uma palanca. Coordenadas, último lance, peças comidas com a diferença, lances para rever e escolha da promoção em cima do tabuleiro.
- **Damas.** Rolhas: um lado joga com elas de face, o outro com elas viradas. A dama leva uma coroa. Quando comer é obrigatório, as rolhas que podem comer ficam marcadas e a frase diz quantas se comem.
- **4 em linha.** Botões de camisa, rosa com quatro furos contra madrepérola com dois, que caem por trás do pano.
- **Sueca.** Cartas com figuras próprias. A borda do pano é o placar: os losangos acendem-se com os pontos dos dois pares. O trunfo está estampado no meio, e "Nós" e "Eles" dizem os pontos e os jogos.

### Movimento

| Mola | Rigidez | Amortecimento | Para |
|---|---|---|---|
| segue | 620 | 0,95 | o que está debaixo do dedo |
| voa | 300 | 0,84 | uma carta ou peça a caminho |
| pousa | 420 | 0,72 | chegar à mesa, botões |
| pano | 170 | 0,90 | desdobrar e recolher |

O amortecimento é a razão em relação ao crítico. Em `withSpring`, `damping = 2 × razão × √rigidez`, com massa 1. A tinta alastra em 420 ms. Uma jogada tua acontece logo no ecrã; se o servidor a recusar, a carta volta à mão.

Com "reduzir movimento" ligado, nada voa nem se desdobra: aparece e desaparece em 120 ms. A vibração é curta ao agarrar e ao pousar, e dupla quando chega a tua vez.

### Nomes

| Id | Português | Inglês |
|---|---|---|
| `uno` | Maka | Maka |
| `sueca` | Sueca | Sueca |
| `chess` | Xadrez | Chess |
| `checkers` | Damas | Checkers |
| `connect4` | 4 em linha | 4 in a row |

"UNO" sai dos textos da app, dos avisos do telemóvel (`push_text.go`), da documentação e do CHANGELOG, onde ainda está em "Não lançado". "Connect 4", nos textos em inglês, também é marca de terceiros e sai com ele.

O id continua a ser `uno`, e ninguém o vê. Ia mudar na primeira entrega, enquanto as mesas só existiam na `dev`, mas a 24 de dezembro chegaram à `main` com esse id. As apps lançadas a partir daí não conhecem outro: são recusadas quando o mandam a um servidor que chama outra coisa ao jogo, e falham ao desenhar uma mesa, ou um story que a mostre, com um id que não conhecem. Cada lado guarda-o numa só constante (`GameMaka` no servidor, `MAKA` na app), e os cartões já mandados continuam a abrir, como Maka. Na primeira entrega a app passa a ignorar jogos que não conhece, para a Sueca não estragar uma app por atualizar.

Um teste, `mobile/__tests__/names.test.ts`, procura os dois nomes na app, no servidor, no CHANGELOG e na documentação técnica, e falha se voltarem. Não olha para esta pasta: aqui os nomes ficam escritos uma vez, para se perceber porque saíram.

Os gritos passam a ser "Aiué!", "Boa!", "Eish!", "Calma" e "Já era"; em inglês, "Aiué!", "Nice!", "Eish!", "Easy" e "It's over". Vêm primeiro, depois os emojis, depois "Olá!", "Joga lá!", "Bom jogo" e "Outra?", que ficam. A lista fechada do servidor ganha os que faltam. Com desconhecidos continua a só se poder dizer o que está na lista.

GAMES escreve-se assim nas duas línguas. Todos os textos novos entram em `pt.ts` e em `en.ts`.

A letra Ojuju entra só nos nomes dos jogos, nos gritos e nos marcadores (`@expo-google-fonts/ojuju`, peso 800, licença OFL). O resto usa a letra do tema.

### Para todos

- Nada depende só da cor: cada força do Maka tem a sua forma, as rolhas distinguem-se pela face, os botões pelos furos.
- Tudo o que se arrasta também se faz com toques, com o teclado na web e com o leitor de ecrã. As cartas, as casas e as peças têm nome, e a vez e as jogadas dos outros são ditas.
- Áreas de toque de 44 pontos.
- Na mesa, a letra do sistema cresce até 130 %. Nas listas, folhas e cartões cresce sem limite.

## As regras

### Sueca

- Quatro pessoas em dois pares; o teu par está à tua frente. 40 cartas, da mais forte para a mais fraca: Ás, Manilha (7), Rei, Valete, Dama, 6, 5, 4, 3, 2. Valem 11, 10, 4, 3 e 2; as outras nada. São 120 pontos.
- Joga-se para a direita. O primeiro a dar sai à sorte e depois roda. A última carta do baralho é de quem dá e marca o trunfo. Abre quem está à direita de quem deu.
- É obrigatório assistir ao naipe. O servidor só aceita cartas legais, por isso não há renúncia.
- De 61 a 90 pontos vale um jogo, de 91 a 120 vale dois, todas as vazas valem quatro. Com 60 a 60 ninguém ganha, e a mão seguinte vale mais um.
- A partida vai até quatro jogos. A opção Partida curta acaba aos dois. A opção Pontos à vista, ligada de origem, mostra a contagem durante a mão; desligada, só no fim.
- Se quem abre a vaza só tem cartas que o outro par já não pode bater, mostram-se as cartas e a mão acaba ali.
- 30 segundos por carta.
- **Pares.** Com quatro pessoas só há três maneiras de fazer dois pares. Um botão na sala de espera, Trocar pares, passa por elas.
- **Quem falta.** Passados os 3 minutos, ou se a pessoa saiu, o servidor joga por ela sem esperar, até ao fim da mão; se voltar antes, retoma as suas cartas. No fim da mão a mesa volta à sala de espera com o resultado guardado, e continua quando os quatro lugares estiverem ocupados, por ela ou por outra pessoa. Assim, uma rede fraca não estraga a partida aos outros três.
- Com gente à espera, o par que perdeu a partida dá os lugares. Se só espera uma pessoa, sai um dos dois, à sorte.
- Não entra na fila de desconhecidos, que junta duas pessoas.

### Regras da casa

| Jogo | Opção | De origem | O que faz |
|---|---|---|---|
| Maka | Acumular | ligada | A um +2 responde-se com +2 ou +4; a um +4, só com +4. A conta passa ao seguinte, e quem não responde tira tudo. |
| Maka | Duvidar | ligada | O +4 pode ser bluff. Quem o recebe pode duvidar: se quem o jogou tinha a força em jogo, tira ele as quatro e segues tu; se não tinha, tiras tu as quatro e mais duas. Só se duvida do primeiro +4 de uma conta. Desligada, o +4 só se joga por quem não tem a força em jogo. |
| Maka | Fora da vez | ligada | Quem tem a carta igual, na força e no valor, pode jogá-la a qualquer momento, e o jogo segue dali. |
| Maka | Trocar mãos | desligada | Com o 7 trocas de mão com quem quiseres. Com o 0 rodam todas, no sentido do jogo. |
| Xadrez | Tempo | 10 min | 1 min; 3 min e 2 s por lance; 5 min; 10 min; 15 min e 10 s por lance; Livre, sem relógio. |
| Damas | Comer para trás | ligada | A rolha simples também come para trás. Desligada, só come para a frente, entre dois caminhos iguais ganha o que leva mais damas, e o tabuleiro fica com o canto escuro à direita. |
| Damas | Soprar | desligada | Quem podia comer e não comeu perde essa rolha, se o outro a soprar. |
| Damas | Melhor de três | desligada | Quem perde abre o jogo seguinte. |
| 4 em linha | Puxar | desligada | Em vez de deixar cair um botão, tiras um teu da fila de baixo, e a coluna desce. |
| 4 em linha | Melhor de três | ligada | Quem perde abre o jogo seguinte. |

Nos três jogos a dois, quem abre a mesa escolhe também o seu lado, ou deixa à sorte, que é o de origem.

Uma ronda é uma mão ou um jogo; uma partida é o que acaba com um vencedor, e pode ter várias rondas.

Sem opção, para todas as mesas:

- **Maka.** Quem acaba uma ronda soma o que ficou nas mãos dos outros: os números valem o que dizem, as cartas de ação 20, as pretas 50. A partida vai até 50 pontos por pessoa que a começou.
- **Xadrez.** Se o tempo acaba e o outro só tem o rei, é empate. Pode-se pedir para voltar atrás, e só acontece se o outro aceitar; os relógios não recuam.
- **Damas.** Também há empate à terceira vez na mesma posição, e num final que já não se ganha: cada lado com uma dama pelo menos e duas peças no máximo, um deles só com damas, e cinco lances de cada um sem comer. O empate às 40 jogadas calmas fica.
- Entre rondas, qualquer pessoa que esteja a jogar pode começar a seguinte. Quem manda na mesa pode trocar de jogo ou de regras; a partida acaba ali, sem vencedor, e a mesa diz isso antes.
- Na fila de desconhecidos valem as regras de origem, e não há voltar atrás. Numa mesa aberta a todos valem as de quem a abriu, à vista antes de sentar.

### O que o servidor passa a saber

1. **Opções.** Cada motor diz que opções tem, quais são as de origem, e recusa o que não conhece. `Start` recebe-as. A mesa guarda-as numa coluna nova e mostra-as a toda a gente, também a quem a vê de fora. Mudam-se com `PATCH /play/tables/:id`, por quem manda na mesa, entre partidas ou entre rondas, e nunca a meio de uma ronda.
2. **Partida.** Os pontos passam de ronda para ronda e vão na vista. São de cada pessoa; na Sueca são do par, por lugar. Durante a partida ninguém entra a jogar, menos na Sueca, onde quem ocupa um lugar vago herda os pontos do par. A partida acaba quando alguém a ganha; quando ficam menos pessoas do que o jogo pede, e ganha quem ficou (a Sueca, em vez disso, espera); ou quando quem manda na mesa troca de jogo ou de regras. As vitórias, e a troca de lugares com quem espera, contam-se no fim da partida.
3. **Vários vencedores.** O fim de um jogo traz a lista de quem ganhou, e cada um soma a vitória.
4. **Cadeiras.** Quem manda na mesa muda a ordem das cadeiras entre partidas. Serve para os pares da Sueca e para escolher quem joga a dois quando há mais gente à mesa.
5. **Sem prazo.** Uma vez sem relógio deixa de ser impossível.
6. **Uma migração**, a seguir à `0104`, na terceira entrega: a coluna das opções, e `sueca` nas listas de `play_tables` e `play_favorites`.
7. **Quem falha a vez e quem está ausente**, como se diz em "Deixar a app": muda o `Timeout` do 4 em linha e do Maka, e o tempo que uma cadeira se guarda.
8. **Pequenas coisas.** A vista diz de que conversa é a mesa, a quem é dessa conversa, para se poder mandar o resultado. `docs/tech/api.md` e a sua página em português acompanham cada mudança.

## As entregas

| | O que se vê | Está feita quando |
|---|---|---|
| **1. Portas e tema** | O canto, a lista, o botão GAMES, o cartão da conversa e os nomes novos. As mesas de uma conversa passam a ser só dela. As mesas de hoje, já com as cores novas do chão, das caras e dos botões. | O teste de cores passa nos 20 temas, em claro, escuro e preto real, e nas cores extremas do Liquid. Procurar "uno" ou "Connect 4" na app, no servidor, no CHANGELOG e na documentação técnica só dá o que lê os cartões antigos e as migrações. Abrir uma mesa num grupo dá um só aviso, respeita quem o silenciou e não avisa ninguém de fora. A 320 pontos o canto não tapa nada em que se toque. Na web faz-se tudo com o teclado. |
| **2. Mesas** | Maka, Xadrez, Damas e 4 em linha com o desenho aprovado, arrastar, sala de espera, fim, recolher, atender chamadas, ausências. As regras são as de hoje, menos o que acontece a quem falha a vez. | Um jogo sobrevive a recolher, a mudar de conversa, a uma chamada e a dois minutos com o ecrã bloqueado, e volta. Cada jogo se joga até ao fim com o leitor de ecrã e com movimento reduzido. Num Android de entrada (4 GB de memória ou menos, ecrã a 60 Hz), em modo de produção, 95 % dos quadros cabem em 16,7 ms e nenhum passa de 50 ms ao arrastar, ao jogar e ao desdobrar. |
| **3. Sueca** | A Sueca, os pares, as opções dela. | Centenas de mãos ao acaso somam sempre 120. Os casos de 61, 91, todas as vazas e 60 a 60 dão o que as regras dizem. Quem cai a meio volta à sua mão. Quatro pessoas acabam uma partida num grupo e outra numa chamada. |
| **4. Regras da casa** | As opções, a escolha de lado, as partidas, os empates novos e o voltar atrás dos outros quatro. | Os casos de regras de `codigo/regras/*.test.js` passam no servidor, incluindo a contagem de posições das Damas e do Xadrez. Ficam de fora os dos adversários automáticos, e os lances do Xadrez continuam escritos como o servidor já os escreve. Toda a gente vê as regras antes de começar. Com desconhecidos, as regras são as de origem. |

A Sueca vem antes das regras da casa porque foi pedida pelo nome e hoje não existe. É também ela que obriga o servidor a aprender opções, partidas e vários vencedores, e as outras usam-no depois.

O teste de cores precisa das cores dos temas da app, que hoje estão em `mobile/data/theme-store.ts`, um ficheiro que abre a base de dados e não se deixa importar num teste. A primeira entrega passa-as para um ficheiro só de dados, sem lhes mudar nada.

Os testes de integração do módulo só correm com `TEST_POSTGRES_URL`. Um `make test` verde sem ela não prova a parte do servidor de nenhuma entrega.

## O que ficou decidido aqui

Decisões minhas, tomadas ao escrever. Cada uma se pode contestar antes de aprovar.

**Muda em relação ao protótipo**

1. As mensagens recolhem a mesa, em vez de abrirem por cima dela.
2. O resultado vai para o grupo com um toque de quem ganhou, e não sozinho.
3. A Verdade ou mentira não aparece nas chamadas de grupo, onde hoje não se joga.

**O que as pessoas vão sentir**

4. Nos grupos, o canto substitui o ícone de comando. Nas conversas a dois, fica o ícone.
5. Uma mesa aberta numa conversa é dessa conversa. O aviso é o da mensagem e respeita quem silenciou.
6. Voltar atrás recolhe a mesa. Só Sair levanta, e a meio de uma partida perde-a, mesmo entre jogos à melhor de três.
7. Deixar a app a meio guarda a cadeira 3 minutos, em vez de 45 segundos, e o servidor joga por quem falta.
8. A voz de uma mesa pára quando a app sai do ecrã. A de uma chamada continua, como hoje.
9. Numa chamada, a mesa que se leva continua a ser a mesma; só a voz muda.
10. Na Sueca, quem cai não estraga a partida aos outros três.
11. Sem som nesta versão.

**Como se constrói**

12. Componentes da app, em vez de um motor de jogo ou de uma página web.
13. Quatro entregas, com a Sueca antes das regras da casa.
14. O tabuleiro é do jogo e deixa de mudar com o tema. O que está à volta muda.
15. "Connect 4" sai com "UNO". O id `uno` fica, fora da vista, porque as apps lançadas o usam.

## Por confirmar

- **Como se joga Damas com rolhas em Angola:** a rolha simples come para trás? De que lado fica o canto escuro? A opção Comer para trás cobre os dois casos; falta saber qual deve vir de origem. Até lá fica ligada, que é o que o servidor já faz.
- **Os nomes.** Maka, Soba e os outros não foram procurados nos registos de marcas. Convém fazê-lo antes de chegar à `main`.
- **Em telemóveis verdadeiros.** A fluidez, a vibração e o leitor de ecrã só foram vistos num computador.

## Fica para quem constrói

Como partir os ficheiros e os componentes; os nomes dos papéis de cor em `tableColors()`; como a mesa se desdobra por cima da conversa e como vive fora do ecrã; onde guardar o resultado da partida entre rondas; como o servidor distingue quem está ausente de quem deixou passar a vez; a forma exata dos pedidos novos. O código do protótipo pode sair do repositório quando a quarta entrega entrar. Vale o que está em `AGENTS.md`: cores só por papéis, módulos do servidor sem se importarem uns aos outros, `bun`, e as páginas de `docs/` e `docs/pt/` a par. Este documento e a sua versão inglesa mudam a par.

## As cores de cada jogo

São iguais em todos os temas, antes dos ajustes ditos em "O tema, papel a papel".

| Pano | Fundo | Tom | Escuro | Letra | Casas claras e escuras |
|---|---|---|---|---|---|
| Maka, no canto e na lista | `#FFB90F` | `#F0A000` | `#1B1026` | `#1B1026` | |
| Sueca | `#7A1238` | `#8B1A46` | `#5E0A29` | `#FFFCF6` | |
| Xadrez | `#A93F22` | `#B94D2E` | `#87290F` | `#FFFCF6` | `#FBCFA9` e `#DB6440` |
| Damas | `#0B4F5C` | `#12707A` | `#083B45` | `#FFFCF6` | `#CDEBDD` e `#12707A` |
| 4 em linha | `#1B3FA8` | `#2950C4` | `#142F80` | `#FFFCF6` | |
| Verdade ou mentira | `#067A44` | `#0E8B51` | `#045530` | `#FFFCF6` | |

Cada pano tem também uma segunda linha, mais clara do que ele e com 4,6:1 no mínimo. (Corrigido ao construir: a da Verdade ou mentira, `#BDEBD3`, dava 4,1:1 sobre o seu pano; as contas clareiam-na até chegar.)

No Maka, a carta e o pano que ela tinge são dois tons da mesma cor:

| Força | Carta | Pano | Letra | No servidor |
|---|---|---|---|---|
| Flor | `#FF3D73` | `#C4124A` | `#FFFCF6` | `r` |
| Sol | `#FFBE1A` | `#F0A000` | `#1B1026` | `y` |
| Folha | `#0FAE62` | `#067A44` | `#FFFCF6` | `g` |
| Lua | `#5B3DF5` | `#3B26A6` | `#FFFCF6` | `b` |

No código do protótipo, Folha chama-se `mata` e Lua chama-se `noite`.
