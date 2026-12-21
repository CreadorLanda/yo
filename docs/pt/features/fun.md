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

Para enviar: a gaveta dos stickers → a aba das **piscadelas** (brilhos, a primeira à esquerda) → **Abanão**, ao lado do título. Não aparece onde um abanão não pode ir.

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

Para enviar: a gaveta dos stickers → a aba das **piscadelas** → tocar numa.
Também toca para quem envia.

## Emojis personalizados

Carregar uma imagem, dar-lhe um `:nome:` e usar no texto — feito, como parte
dos stickers (Stickers → emojis personalizados).

## Fotos de perfil

Feito.

## Jogos integrados

Duas verdades e uma mentira, jogado numa conversa. Ver a documentação dos jogos.

## Na rede

As duas são mensagens normais cifradas de ponta a ponta. O servidor só vê o
tipo da mensagem (`nudge` ou `wink`, migração 0098), de que precisa para as
regras acima. O corpo é `{"kind":"nudge"}` ou `{"kind":"wink","wink":"kiss"}`
e o servidor nunca o consegue ler.
