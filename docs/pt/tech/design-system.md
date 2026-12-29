# Sistema de design do ZwoSocial

A [referência completa em inglês](../../tech/design-system.md) descreve os componentes e os valores definidos em [theme.ts](../../../mobile/constants/theme.ts).

## Separador Stories

A fila horizontal de círculos em `StoryFaces` apresenta cada pessoa uma vez.
O anel largo indica que há stories por ver. Depois de vistos, o anel fica fino.
Os stories de amigos chegados conservam a cor da lista. Só os stories normais
avançam com o tempo.

Por baixo dos círculos, os posts e reels ficam visíveis durante 1 a 72 horas, com 24 horas por predefinição. Usam o mesmo
`PostCard` que o perfil. Deslize na vertical para mudar de publicação e na
horizontal para percorrer as imagens ou os vídeos de um post. Um contador
indica a posição no carrossel. Os reels apresentam controlos de reprodução
e comentários. Só um vídeo visível toca de cada vez.

## Animações que só enfeitam

O que se move sem fim corre apenas com o ecrã à vista e a app aberta, e não corre num telemóvel fraco (`phoneStrength()`, em `mobile/data/phone-strength.ts`). O fundo do tema Liquid é uma imagem parada, desenhada a um terço do tamanho. Só no papel de parede de uma conversa se move, 20 vezes por segundo. Não use o `useClock` do Skia para o animar: nunca para, e desenhava também os ecrãs tapados (#846).
