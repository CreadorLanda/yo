# 🎮 Recursos Divertidos (estilo MSN)

As duas coisas de que as pessoas ainda se lembram no MSN Messenger, mais as
que já existiam noutras partes da app. Seguido em
[#126](https://github.com/CreadorLanda/yo/issues/126).

## Abanões (nudges)

Um abanão faz tremer o ecrã da outra pessoa durante meio segundo, com uma
vibração e um som curto. É para ser um bocadinho atrevido, por isso são as
regras que o mantêm uma brincadeira entre duas pessoas:

- **Só a dois**, numa conversa que a outra pessoa já aceitou. Não em grupos,
  não num pedido de mensagem, não nas notas para ti.
- **Um a cada 15 segundos** por conversa e **no máximo 12 por hora**. O
  servidor garante as duas regras (`server/internal/modules/messages/nudge.go`);
  a app também põe o botão a descansar 15 segundos e diz quanto falta.
- **Pode ser desligado** em cada conversa, na privacidade avançada do chat,
  como qualquer outro tipo de mensagem.
- **Só treme o que acabou de chegar.** Um abanão que chega mais de um minuto
  depois de ser enviado (o telemóvel estava sem rede, por exemplo) aparece na
  conversa e não faz tremer.
- **Segue o telemóvel:** o som respeita o modo silêncio e, com "reduzir
  movimento" ligado, o ecrã não mexe (a vibração vem na mesma).

Na conversa, um abanão é uma linha ao centro, não uma bolha: "A Ana deu-te um
abanão!". Com a app fechada chega como notificação com o mesmo texto.

Para enviar: a carinha no campo da mensagem → **Figurinhas** → a aba das **piscadelas** (brilhos, a primeira à esquerda) → **Abanão**, ao lado do título. Não aparece onde um abanão não pode ir.

## Piscadelas (winks)

Uma piscadela é uma animação curta por cima da conversa: o emoji da
piscadela salta no meio sobre um brilho suave da sua cor e lança um anel de
emojis mais pequenos, depois desaparece, uns dois segundos. Nada por baixo
deixa de responder enquanto ela toca.

O conjunto é do ZwoSocial: beijinho, corações, gargalhada, festa, fogo e olá.
São desenhadas com emojis e as cores de destaque do design system, não
tiradas do MSN — as winks da Microsoft são arte dela e não vêm na app.

Uma piscadela toca **quando é lida**, não quando chega: assim que a linha dela
está no ecrã de quem a recebe com a app à frente, mesmo que seja horas depois.
Várias piscadelas por ler vistas de uma vez tocam como uma só, a mais recente.
Cada uma toca uma vez por aparelho. Em **Definições → Aparência → Tocar
piscadelas ao ler** isto desliga-se; as piscadelas ficam à espera na conversa.

Na conversa, uma piscadela é uma bolha com o seu quadrado, o nome e um botão
**Ver de novo**. Com "reduzir movimento" aparece e desaparece sem nada a voar.

Para enviar: a carinha no campo da mensagem → **Figurinhas** → a aba das **piscadelas** → tocar numa.
Também toca para quem envia.

### As tuas piscadelas

Qualquer pessoa pode fazer uma piscadela (#680) a partir de:

- **Uma foto**, enquadrada, rodada ou com texto no editor dos stickers. Fica
  uma WebP de 512 × 512 e entra a saltar como as piscadelas da app.
- **Um GIF ou uma WebP animada**, que vai tal como está: no máximo 6 segundos
  de movimento, 1024 px no lado maior e 3 MB. O telemóvel não tem codificador
  de imagens animadas, por isso um GIF acima disso é recusado com o motivo.
- **Um vídeo**, cortado num bocado de até 6 segundos e comprimido como o
  vídeo de uma story, até 3 MB.

A aba das piscadelas tem a linha **As minhas piscadelas** com o quadrado
**Criar**. Uma piscadela feita fica só neste telemóvel (até 30 por conta), não
sincroniza; tocar sem largar apaga-a. As que já foram enviadas não mudam.

Uma piscadela feita toca como as outras: quando é lida, com **Ver de novo**, e
desliga-se na mesma definição. Toca uma vez do princípio ao fim e nunca mais
de 6 segundos, diga o ficheiro o que disser. Com "reduzir movimento" fica
parada e só aparece e desaparece. Uma piscadela de vídeo só tem som quando se
sabe que o telemóvel não está em silêncio; caso contrário, ou quando o
telemóvel não consegue dizer, toca sem som.

**Limites.** O servidor deixa uma piscadela a cada 3 segundos e 30 por hora,
por conversa e por quem envia (da app ou feita), e recusa um ficheiro de
piscadela acima de 3 MiB. A app de quem recebe nunca guarda nem toca um
ficheiro acima do limite, nem um que não esteja no nosso servidor.

**Denunciar.** Uma piscadela feita que alguém enviou tem **Denunciar
piscadela** no menu. Abre o ecrã de denúncia com essa piscadela marcada como
prova; a cópia (onde está o ficheiro e a chave) só vai se quem denuncia
concordar, como qualquer outra prova.

## Emojis personalizados

Carregar uma imagem, dar-lhe um `:nome:` e usar no texto — feito, como parte
dos stickers (Stickers → emojis personalizados).

## Fotos de perfil

Feito.

## Jogos integrados

Duas verdades e uma mentira, jogado numa conversa. Por enquanto nada na app o oferece; os jogos que já estão numa conversa continuam legíveis. Ver a documentação dos jogos.

**Bowling 3D** (`/games/bowling`, aberto na lista GAMES, nos detalhes de uma
conversa ou no convite): 2 a 6 pessoas da conversa jogam à vez, dez jogadas cada
uma, numa pista limpa com as cores do tema de cada pessoa. A bola pode levar uma
faixa samakaka, kente ou bogolan. Arrastar para apontar, deslizar para cima para
lançar, curvar o gesto para dar efeito. Os outros veem cada lançamento em 3D, e
um strike repete-se em câmara lenta. A partida começa quando a mesa enche ou quando alguém sentado carrega em
Começar; quem joga pode sair, e quem fica parado dois minutos pode ser retirado.
Há também treino para uma pessoa, cuja pontuação pode ir para a conversa.

Não há estado no servidor. Cada vez é uma mensagem `game` cifrada ponta a ponta
(`game: "bowling"`, com a jogada em `match`) com as bolas, os pinos derrubados e
o quadro anterior, para que um telemóvel que não carregou o início consiga
seguir (`mobile/data/bowling/match.ts`). Na conversa só aparece o convite. A
pista é desenhada por um shader Skia: sem módulo nativo, e não corre no browser.
Os sons são nossos: calam-se numa chamada ou num direto, seguem o botão de
silêncio no iPhone e, no Android, tocam no volume multimédia. Porque tem este aspeto e joga assim:
[o desenho](../superpowers/specs/2026-12-24-bowling-design.md).

## Na rede

As duas são mensagens normais cifradas de ponta a ponta. O servidor só vê o
tipo da mensagem (`nudge` ou `wink`, migração 0098), de que precisa para as
regras acima. O corpo é `{"kind":"nudge"}` ou `{"kind":"wink","wink":"kiss"}`
e o servidor nunca o consegue ler.

O corpo de uma piscadela feita é `{"kind":"wink","custom":{"url","key",
"nonce","mime","w","h","ms","bytes","name"}}`. O ficheiro é cifrado com uma
chave própria, como uma foto, e enviado de novo a cada envio: o servidor
liberta um ficheiro quando todos o têm. A mensagem indica o ficheiro
(`media_ids`) para a outra pessoa o poder ir buscar.
