# Bowling no Zwo

**Estado:** em revisão · **Data:** 24 de dezembro de 2026 · **PR:** 722 · Em inglês: [Bowling in Zwo](../../../superpowers/specs/2026-12-24-bowling-design.md)

## O que é

Uma pista a três dimensões dentro de uma conversa, para 2 a 6 pessoas à vez, e um treino para uma. Cada vez jogada é uma mensagem cifrada; não há nada no servidor.

## O aspeto

**Limpo, nas cores do tema de cada um.** O fundo, a pista, as luzes e o painel vêm do tema em vigor, em claro e em escuro. O toque africano é um só: a faixa da bola, que pode ser samakaka, kente ou bogolan. Paredes, pista e pinos ficam lisos.

Foram desenhadas antes três salas com cenário: cinema, néon e rua. A do cinema foi escolhida e depois abandonada: tinha demasiada coisa à volta do jogo e não mudava com o tema. Não voltar a pôr cenário à volta da pista.

O que se vê, por ordem de importância:

1. a bola e os pinos, que são o único sítio com brilho e reflexo;
2. o painel atrás dos pinos, com dez pontos que dizem quais ainda estão em pé;
3. quem joga, em cima, e o placar, em baixo. Antes da primeira bola, no lugar do placar, está como se lança.

## Como se joga

- **Apontar e lançar:** arrastar a bola para o lado, deslizar para cima, curvar o dedo para dar efeito.
- **Difícil de propósito.** A pista tem óleo, que muda de partida para partida e ao longo das jogadas: a bola escorrega primeiro e só agarra no fim. Uma bola mandada exatamente a direito, pelo meio, dá strike menos de uma vez em dez nas nossas simulações; com um pequeno erro de mão, mais vezes. Em jogadores simulados, com erros de mão que nós supusemos, saem strikes em cerca de 12% das primeiras bolas a um novato, 19% a um médio, 36% a um bom e 42% a um perito. Falta ver com pessoas.
- **A câmara** vai atrás da bola, abranda no embate e um strike, ou nove pinos de uma vez, repete-se em câmara lenta. Um toque salta.
- **Menos movimento:** com essa opção do telemóvel ligada, a câmara fica quieta e não há abanões nem repetição.

## O que está por baixo

| Peça | Onde |
|---|---|
| Física a 600 passos por segundo, dos quais se guardam 120 quadros. A última casa decimal pode variar entre telemóveis, por isso os pinos caídos vão na mensagem | `mobile/data/bowling/physics.ts` |
| O filme: abrandar, dizer o que caiu, repetir | `mobile/data/bowling/playback.ts` |
| A câmara e o que o shader recebe | `mobile/data/bowling/scene.ts` |
| O desenho, um só shader | `mobile/data/bowling/lane-sksl.ts` |
| As cores, tiradas do tema | `mobile/data/bowling/paint.ts` |
| Os sons, sintetizados a partir dos embates da física. No iPhone seguem o botão de silêncio; no Android tocam no volume multimédia, como os jogos lá fazem | `mobile/data/bowling/sounds.ts` |

O telemóvel desenha a pista com 2 píxeis por ponto e desce para 1,5 ou 1,1 se os quadros demorarem mais de 24 ms. A conta de um lançamento é feita aos bocados, para o ecrã não parar.

## O que fica de fora

- Jogar por cima de uma chamada ou de um direto: a lista GAMES só o mostra nas conversas.
- O browser, onde aparece um aviso.
- Marcas, nomes ou cenários de outros jogos.

## Por provar

Fluidez num Android fraco, os sons ouvidos por alguém num telemóvel, a sensibilidade do gesto, a dificuldade com pessoas a sério e uma partida entre dois aparelhos.
