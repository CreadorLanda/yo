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
