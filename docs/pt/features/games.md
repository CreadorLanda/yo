# 🃏 Jogos de mesa: as regras que o servidor segue

As rotas, os eventos e a mesa em si estão na [API](../tech/api.md#mesas-de-jogo). Esta página diz o que cada jogo faz. Os motores estão em `server/internal/modules/play/engine/`: não sabem nada de telemóveis, de rede nem de base de dados, e com o mesmo baralhar dão sempre o mesmo jogo.

## Burro

Cinquenta e duas cartas sem jokers, duas a seis pessoas. Da mais forte para a mais fraca: ás, rei, dama, valete, 10, 9, 8, 7, 6, 5, 4, 3, 2. Nenhuma carta tem poderes especiais.

1. Seis cartas a cada um. O anfitrião pode escolher de 3 a 8 antes do jogo (`options.hand`).
2. Alguém escolhido ao acaso abre a primeira vaza, com qualquer carta. O naipe dela é o que todos têm de seguir.
3. Cada pessoa ainda em jogo joga uma carta desse naipe. Quem não tem compra até sair uma. Outro naipe nunca é aceite.
4. A carta mais alta ganha a vaza e abre a seguinte. As cartas vão para o descarte.
5. Quando o monte acaba, as cartas das vazas anteriores são baralhadas num monte novo. Nunca as da vaza que está na mesa.
6. Quem fica sem cartas sai, e a ordem de saída é a classificação. O último com cartas é o **Burro**.
7. **Dê mão**: quem ganha uma vaza com a última carta diz quem abre a seguinte, o vizinho da esquerda ou o da direita. Quem já saiu é saltado. Só passa a iniciativa: o sentido do jogo fica o mesmo.

### Os estados de uma partida

| `phase` | Quem está na vez pode | Passa a |
|---|---|---|
| `lead` | Jogar qualquer carta | `follow`, `over` |
| `follow` | Jogar uma carta do naipe ou, sem nenhuma, comprar | `follow`, `lead`, `give`, `over`, `stuck` |
| `give` | Dar a mão à esquerda ou à direita | `lead` |
| `over` | Nada: só resta uma pessoa com cartas | |
| `stuck` | Nada: não resta nenhuma carta do naipe para comprar | |

Cada jogada diz para que vez é (`ply`). A mesma a chegar duas vezes conta uma e recebe a mesma resposta; outra, para uma vez que já passou, recebe `409 stale_move`. A linha da mesa fica trancada enquanto se decide uma jogada, por isso duas ao mesmo tempo decidem-se uma depois da outra.

Cada pessoa recebe a sua mão e, das outras, só quantas cartas têm. O monte e o descarte são dois números. O que alguém comprou nunca se diz.

### À espera de decisão

As regras não falam destes quatro casos. O que o servidor faz hoje é provisório, está num só sítio e está marcado no código.

**Nenhuma carta do naipe em lado nenhum.** As cartas jogadas voltam ao monte e quem compra fica com o que comprou, por isso todas as cartas de um naipe podem acabar nas mãos de quem já jogou, ou na própria vaza. Quem está na vez não tem o que jogar nem o que comprar. Não é raro: a jogar ao acaso, para 5% das partidas de duas pessoas, 29% das de três, 58% das de quatro, 83% das de cinco e 94% das de seis, e a quem joga com cuidado acontece ainda mais. Hoje a partida para ali (`phase` `stuck`, `reason` `no_card`), ninguém ganha e ninguém é o Burro.

Três saídas, com 600 partidas simuladas para cada número de pessoas:

| Regra | Todas as partidas acabam? |
|---|---|
| Passar a vez, e o monte só se volta a baralhar uma vez na partida | Sim, em cerca de 90 jogadas, quase sempre menos de 130 |
| Passar a vez, a baralhar sempre que o monte acaba | Não: 5% a 98% nunca acabam, mais com mais pessoas |
| Apanhar as cartas da mesa | Não: 3% a 78% nunca acabam |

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

## Kota

Duas a seis pessoas, cada uma com o seu carro, da infância ao fim da estrada (#728). O id é `life`. O dinheiro, os zimbos, é só do jogo.

1. Todos começam com 100 e escolhem estudar, que custa 150 e dá carreiras mais bem pagas, ou trabalhar já.
2. Na sua vez gira-se a roleta de 1 a 10, que o servidor sorteia, e o carro anda essas casas. Cada dia de pagamento por onde passa paga o salário.
3. Ninguém passa por cima das paragens: o fim dos estudos, o casamento, a divisão da estrada (família ou carreira) e a casa. Ali escolhe-se.
4. Quem não tem dinheiro que chegue recebe empréstimos de 50 do banco. Em cada dia de pagamento paga um décimo do que deve, e pode devolver 50 antes de girar.
5. Quem chega ao fim espera pelos outros, com um prémio de 50, 30 ou 10 para os três primeiros. Depois vende-se a casa, somam-se 40 por passageiro, tira-se a dívida, e ganha quem tiver mais.

**Tempo.** 30 segundos por vez. Depois o servidor gira e escolhe o mais seguro. À terceira vez seguida a pessoa sai.

**Sair.** O carro sai da estrada e os outros continuam. Se só ficar uma pessoa, ganha.
