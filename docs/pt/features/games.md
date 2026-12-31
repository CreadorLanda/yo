# 🃏 Jogos de mesa: as regras que o servidor segue

As rotas, os eventos e a mesa em si estão na [API](../tech/api.md#mesas-de-jogo). Esta página diz o que cada jogo faz. Os motores estão em `server/internal/modules/play/engine/`: não sabem nada de telemóveis, de rede nem de base de dados, e com o mesmo baralhar dão sempre o mesmo jogo.

## Burro

Cinquenta e duas cartas sem jokers, duas a seis pessoas. Da mais forte para a mais fraca: ás, 7, rei, dama, valete, 10, 9, 8, 6, 5, 4, 3, 2. Só o ás ganha ao 7. Nenhuma carta tem poderes especiais.

1. Seis cartas a cada um. O anfitrião pode escolher de 3 a 8 antes do jogo (`options.hand`).
2. Alguém escolhido ao acaso abre a primeira vaza, com qualquer carta. O naipe dela é o que todos têm de seguir.
3. Cada pessoa ainda em jogo joga uma carta desse naipe. Outro naipe nunca é aceite. Quem não tem compra, uma carta de cada vez, até sair uma. Quem tem, ou já encontrou, também pode comprar mais antes de jogar: ninguém é obrigado. O tempo da vez não para enquanto se compra.
4. Quando o monte acaba, comprar é **apanhar a mesa**: a pessoa fica com todas as cartas da vaza, que acaba ali. Quem não tem o naipe não tem outra saída; quem tem pode escolher fazê-lo. Abre a seguinte quem tinha posto a carta mais alta.
5. A carta mais alta ganha a vaza e abre a seguinte. As cartas vão para o lixo.
6. O lixo nunca volta a ser monte: por isso o monte acaba.
7. Quem fica sem cartas sai, e a ordem de saída é a classificação. O último com cartas é o **Burro**.
8. **Dê mão**: quem fez a carta mais alta com a última que tinha diz quem abre a seguinte, o vizinho da esquerda ou o da direita. Quem já saiu é saltado. Só passa a iniciativa: o sentido do jogo fica o mesmo.

### Os estados de uma partida

| `phase` | Quem está na vez pode | Passa a |
|---|---|---|
| `lead` | Jogar qualquer carta | `follow`, `over` |
| `follow` | Jogar uma carta do naipe ou comprar | `follow`, `lead`, `give`, `over` |
| `give` | Dar a mão à esquerda ou à direita | `lead` |
| `over` | Nada: só resta uma pessoa com cartas | |

Cada jogada diz para que vez é (`ply`). A mesma a chegar duas vezes conta uma e recebe a mesma resposta; outra, para uma vez que já passou, recebe `409 stale_move`. A linha da mesa fica trancada enquanto se decide uma jogada, por isso duas ao mesmo tempo decidem-se uma depois da outra.

Cada pessoa recebe a sua mão e, das outras, só quantas cartas têm. O monte e o descarte são dois números. O que alguém comprou nunca se diz.

Apanhar a mesa é a mesma jogada que comprar (`draw`): é o que ela faz quando o monte acabou. O evento é então `take`, e `last_trick.taker` diz quem ficou com as cartas. A vista diz a quem está na vez o que pode: `can_draw` é não ter outra saída, `may_draw` é poder comprar tendo carta para jogar, `must_take` é só restar a mesa.

### À espera de decisão

As regras não falam destes casos. O que o servidor faz hoje é provisório, está num só sítio e está marcado no código.

**Depois de apanhar a mesa.** Que se apanha a mesa é regra; quem abre a seguir não está dito, e escolheu-se quem tinha a carta mais alta, como em qualquer outra vaza. Em 300 partidas simuladas de duas a seis pessoas, a jogar ao acaso, sempre a mais alta ou sempre a mais baixa, todas acabam.

**Tempo.** 25 segundos por vez. Depois o servidor joga pela pessoa: a carta mais baixa que puder, a comprar antes se for preciso, e no *dê mão* a mão vai para a direita. A terceira vez seguida assim tira a pessoa da partida.

**Sair.** 45 segundos sem sinal da app, ou sair da mesa, é sair da partida. As cartas vão para o descarte e a pessoa fica no fim da classificação. Se só ficar uma pessoa, a partida acaba e ninguém é o Burro.

**Sentido.** Joga-se para a direita.

## Sueca

Quatro pessoas em dois pares, cada uma em frente do seu par. Quarenta cartas, sem 8, 9 nem 10. Da mais forte para a mais fraca, com o que valem para quem as leva: ás 11, manilha (o 7) 10, rei 4, valete 3, dama 2, e 6, 5, 4, 3 e 2 sem valor. O baralho tem 120 pontos.

1. O primeiro a dar é escolhido ao acaso; depois dá sempre quem está à direita. Dez cartas a cada um, e a última, que é de quem dá, fica à vista: o naipe dela é o trunfo.
2. Abre quem está à direita de quem deu, e joga-se para a direita. Quem tem do naipe segue o naipe: o servidor não aceita outra carta, por isso não há renúncia para apanhar.
3. Ganha a vaza o trunfo mais alto ou, sem trunfos, a carta mais alta do naipe que abriu. Quem ganha abre a seguinte.
4. A mão vale um jogo de 61 a 90 pontos, dois de 91 a 120 e quatro a quem fizer as dez vazas. A 60 pontos não ganha ninguém, e a mão seguinte vale mais um jogo.
5. Ganha a partida o primeiro par a chegar a quatro jogos, ou a dois em **partida curta** (`options.short`). Os pontos vão-se vendo durante a mão, ou só no fim (`options.points`).
6. Quando quem abre só tem cartas que ninguém bate, a mão acaba ali: as cartas mostram-se e as vazas que faltavam são suas.

Quem se senta em frente de quem é a ordem dos lugares: o 1.º joga com o 3.º e o 2.º com o 4.º. Antes da partida, o anfitrião troca os pares com `PATCH /play/tables/:id {"seats"}`. No fim da partida cada pessoa fica onde jogou. Quem espera ocupa primeiro os lugares de quem saiu, e depois os de quem perdeu; se só espera uma pessoa, sai uma das duas, à sorte.

### Os estados de uma partida

| `phase` | O que se pode fazer | Passa a |
|---|---|---|
| `play` | Quem está na vez joga uma carta | `play`, `count`, `over` |
| `count` | Qualquer uma das quatro pessoas passa à mão seguinte; ao fim de 15 s passa sozinha | `play`, `wait` |
| `wait` | Falta alguém. A mesa volta à sala de espera com os jogos guardados | `play` |
| `over` | Nada: um par chegou aos jogos que eram precisos | |

### Quem falta

Sair da mesa, ou 45 segundos sem sinal da app, não perde a partida: a mesa joga por essa pessoa até ao fim da mão, com a carta que menos dá. Se voltar, retoma as suas cartas: enquanto a partida durar o lugar é dessa pessoa, mesmo numa mesa só de amigos. No fim da mão, se ainda faltar, a partida espera, e continua sozinha assim que houver quatro pessoas: com ela, ou com quem se sentar no lugar vago, que fica com os jogos desse par. Mudar de jogo ou de opções nessa altura deita fora a partida.

A Sueca não entra na procura de desconhecidos, que junta duas pessoas.

### À espera de decisão

**Tempo.** 30 segundos por carta. Depois a mesa joga a carta que menos dá. À terceira vez seguida, a mesa passa a jogar por essa pessoa, como se tivesse saído, até ela tocar em «Voltei» ou jogar uma carta.

## Ludo

Duas a quatro pessoas, quatro peças cada uma e um dado. Ganha quem levar primeiro todas as suas ao centro; as outras continuam a jogar pelos lugares, até restar uma.

1. Começa alguém escolhido ao acaso, e joga-se para a esquerda, à volta do tabuleiro. A duas pessoas, ficam em cantos opostos.
2. Uma peça só sai de casa com um 6, para a casa de saída da sua cor. Dá a volta inteira, 51 casas, entra na reta da sua cor, que mais ninguém pisa, e acaba no centro com o número exato.
3. Cair numa casa onde está uma peça de outra cor manda-a para casa. Nas oito casas com uma cubata, a de saída de cada cor e outra oito casas à frente, ninguém é mandado para casa e cabem todas as cores.
4. Um 6, mandar alguém para casa ou pôr uma peça no centro dá outro lançamento. O terceiro 6 seguido não se joga e perde a vez; outro número pelo meio recomeça a conta.
5. **Barreiras** (`options.blocks`, ligado): duas peças da mesma cor na mesma casa fecham-na às outras, que não passam nem param. As casas com cubata nunca fecham. Desligado, passa-se por cima, e quem lá cair manda as duas para casa.
6. **Partida curta** (`options.short`): duas peças para cada pessoa.

O dado é lançado no servidor: a app pede e recebe o que saiu. Se só uma peça pode mexer, anda logo; se nenhuma pode, passa a vez. Peças minhas na mesma casa contam como uma só escolha.

### Os estados de uma partida

| `phase` | Quem está na vez pode | Passa a |
|---|---|---|
| `roll` | Lançar o dado | `roll`, `move`, `over` |
| `move` | Escolher uma das peças que podem mexer (`movable`) | `roll`, `over` |
| `over` | Nada: só resta uma pessoa a jogar | |

A posição de uma peça são os passos desde a sua casa de saída: −1 em casa, 0 na saída, de 0 a 50 na volta, de 51 a 55 na reta e 56 no centro. A cor (`color`, de 0 a 3) diz o canto: uma casa da volta é `(color × 13 + passos) % 52`. O tabuleiro está todo à vista de toda a gente.

### À espera de decisão

O Ludo joga-se de muitas maneiras. Estas foram as escolhidas, e cada uma está num só sítio no código: só o 6 tira de casa, o terceiro 6 perde a vez, há oito casas seguras, chega-se ao centro com o número certo e as barreiras fecham o caminho.

**Tempo.** 20 segundos para lançar e 20 para escolher. Depois a mesa faz as duas coisas pela pessoa: manda alguém para casa se puder, senão põe uma peça no centro, senão tira uma de casa, senão mexe a que vai mais à frente. A terceira vez seguida assim tira a pessoa da partida.

**Sair.** Sair da mesa, ou 45 segundos sem sinal da app, é sair da partida: as peças saem do tabuleiro e a pessoa fica no fim da classificação. Se só ficar uma a jogar, a partida acaba ali e ganha quem chegou primeiro ou, se ninguém chegou, essa pessoa.

## Não te irrites

Duas a quatro pessoas, três rolhas cada uma e dois dados, pelas regras de Angola. O id é `irrites`. Ganha quem levar primeiro as suas três à meta; as outras continuam pelos lugares, até restar uma. O tabuleiro tem a forma do do Ludo, com as mesmas oito casas seguras, e as regras são outras. O motor está em `engine/irrites.go`, com um teste para cada regra.

1. **Dados.** Cada dado joga-se por si: um por rolha, ou os dois na mesma. Um par lança outra vez os dois; um único 6 lança mais um. Não há limite.
2. **Saída.** Uma rolha sai com um 6 num dado; a soma não conta. O primeiro 6 de cada pessoa tira duas. Se uma rolha de outra pessoa já tiver chegado à casa de partida dela, ou passado por lá, em qualquer altura da partida, tira só uma. Quando o primeiro é um 6-6, saem duas e uma anda 6. Depois disso cada 6 tira uma, e um 6-6 pode tirar duas.
3. **Casa de partida.** Uma rolha de fora convive ali com uma da casa. Se a pessoa da casa tirar outra, a de fora volta à base, sem bónus.
4. **Matar.** Cair numa casa aberta onde estão rolhas de outra pessoa manda-as para a base e dá 20 casas por cada uma. Não há barreiras: duas juntas não fecham o caminho, e morrem as duas.
5. **Meta.** Só com o número certo, e dá 10 casas.
6. **Bónus.** Anda-se logo, antes dos dados que faltam, com uma só rolha à escolha, que não pode estar na base. Matar com ele dá outro. Se nenhuma rolha o puder andar inteiro, perde-se.
7. **Passar.** Quem tem jogada não a pode passar, e ninguém é obrigado a matar.

Quando só há uma jogada possível, faz-se sozinha. O mesmo acontece com dois dados e uma só rolha, se a ordem não mudar nada.

| `phase` | Quem está na vez pode | Passa a |
|---|---|---|
| `roll` | Lançar `throw` dados | `roll`, `move`, `over` |
| `move` | Escolher uma de `moves`: a rolha (`piece`) e o dado ou o bónus (`n`), com o sítio onde acaba e quem manda para a base | `roll`, `move`, `over` |
| `over` | Nada | |

`event` conta a jogada pela ordem em que aconteceu: os dados, cada passo (`steps`), os bónus perdidos (`lost`) e quantos dados se lançam a seguir (`again`).

O tempo e a saída da mesa são como no Ludo: 20 segundos para cada escolha, e depois a mesa joga a vez inteira pela pessoa.

A mesa é um pano, com as casas e os números riscados a carvão. A contagem vai de 1 a 13 e recomeça em cada casa de partida; o corredor de cada cor conta de 1 a 5. As rolhas têm uma faixa de triângulos inspirada no samakaka e um símbolo por cor: palanca negra, sol, batuque e embondeiro.

## Kota

Duas a seis pessoas, cada uma com o seu carro, da infância ao fim da estrada (#728). O id é `life`. O dinheiro, os zimbos, é só do jogo.

1. Todos começam com 100 e escolhem estudar, que custa 150 e dá carreiras mais bem pagas, ou trabalhar já.
2. Na sua vez gira-se a roleta de 1 a 10, que o servidor sorteia, e o carro anda essas casas. Cada dia de pagamento por onde passa paga o salário.
3. Ninguém passa por cima das paragens: o fim dos estudos, o casamento, a divisão da estrada (família ou carreira) e a casa. Ali escolhe-se.
4. Quem não tem dinheiro que chegue recebe empréstimos de 50 do banco. Em cada dia de pagamento paga um décimo do que deve, e pode devolver 50 antes de girar.
5. Quem chega ao fim espera pelos outros, com um prémio de 50, 30 ou 10 para os três primeiros. Depois vende-se a casa, somam-se 40 por passageiro, tira-se a dívida, e ganha quem tiver mais.

**Tempo.** 30 segundos por vez. Depois o servidor gira e escolhe o mais seguro. À terceira vez seguida a pessoa sai.

**Sair.** O carro sai da estrada e os outros continuam. Se só ficar uma pessoa, ganha.

## Hélio, no xadrez

Um dos fundadores do Zwo, jogado pelo Stockfish. Entra-se por *Jogar com um dos fundadores*, no topo de *Jogar* e ao escolher xadrez. O elo dele é "???", joga pela bandeira do Zwo e responde em cerca de um décimo de segundo.

- **O servidor** confirma a partida desde o início com as nossas regras e pede a jogada ao Stockfish, que é um programa à parte (GPL-3). Instala-se com `apt install stockfish`; a imagem Docker já o traz. Sem ele, o Hélio não aparece. `STOCKFISH_PATH` diz onde está, se não for no sítio do costume.
- **As aberturas** são as dele. `helio.book` tem cerca de 4800 posições, feitas a partir das partidas que jogou e das aberturas com nome, e escolhe entre os lances bons o que ele costuma preferir. Cada lance foi revisto pelo Stockfish e nenhum perde mais de 0,45 de peão. Fora do livro joga o Stockfish. Refaz-se com `server/tools/openings`.
- **O telemóvel** guarda a partida: quem sai a meio volta a ela. Não há relógio, não conta para o ranking e o Hélio não é uma conta.
- **O que ele diz** está em `play.helio_…` e escolhe-se em `data/helio.ts`: fala do que aconteceu (uma peça, um xeque, o fim) e, sem nada disso, de três em três jogadas. É a única voz da app que trata por tu, porque é uma personagem.

## Voz

As mesas têm voz e vídeo. Os jogos que correm nas mensagens de uma conversa, o bowling e o *Verdade ou mentira*, têm voz: quem abre o jogo ouve os outros, e fala quando liga o microfone. Numa chamada ou numa live usa-se a voz que já lá está.

No bowling, as outras pessoas veem cada bola no momento em que é lançada e, antes disso, onde está a ser segurada. Isto passa pela sala da voz, ou pela da chamada da mesma conversa, fechado com uma chave feita do nome da partida, que só viaja nas mensagens cifradas. É só para ver: o que conta é a mensagem enviada no fim da vez. Sem essa sala, como numa live, a vez vê-se quando a mensagem chega.
