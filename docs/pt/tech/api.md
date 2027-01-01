# 📡 API

## Autenticação

### Limites de pedidos e tamanho
Proteção contra abuso; as recusas respondem `429` (com `Retry-After`), salvo indicação:

- `POST /auth/start`: 5 códigos por minuto e 10 por hora por número, 40 por 10 minutos por endereço IP (uma operadora móvel põe muitas pessoas atrás do mesmo), e um orçamento global de `SMS_MAX_PER_HOUR` códigos (500 por omissão, `0` desliga) para um script que percorra muitos números não fazer subir a fatura de SMS.
- `POST /auth/verify`: 120 tentativas por 10 minutos por IP, além do limite de tentativas por número. Um `email` de outra conta responde `409 credential_unavailable` e deixa o código do telefone válido, para o mesmo código poder seguir sem ele. Se o código do email não puder ser enviado, a sessão é iniciada na mesma, com `email_verification.sent` a falso.
- Um limite por endereço IP responde `429 {error: "rate_limited", scope: "network", retry_after: <segundos>}`: `scope` distingue-o de um limite da pessoa.
- Escritas autenticadas (`POST`, `PUT`, `PATCH`, `DELETE`): 300 por minuto por conta. As leituras não têm limite, excepto `GET /users/by-username/:username/keys`: 30 por minuto por conta para pessoas com quem não se partilha uma conversa, 600 por minuto para as outras, e 10 por 10 minutos por par quem-pede→alvo. Acima do limite: `429 {error: "rate_limited"}` com `Retry-After`. Depois de 40 pacotes de uma mesma pessoa em 10 minutos, os seguintes vão sem `one_time_pre_key`, como quando já não há nenhuma: ninguém é recusado por causa do que outros pediram. Se o Redis falhar, os mesmos tectos ficam em memória no processo.
- `GET /users/by-username/:username/keys` e `/identity` respeitam `username_public` e os bloqueios (nos dois sentidos): quem pede pode consultar o próprio nome, um nome público, ou alguém com quem partilha uma conversa (pendente ou activa). Um bloqueio ganha. Um nome desconhecido, um nome privado que quem pede não pode ver, um bloqueio e um utilizador sem pacote publicado respondem o mesmo `404 {error: "not_found"}`.
- `POST /users/keys/identities` `{user_ids}` (até 500) → `{identities: [{user_id, identity_key}]}`: o `/identity` dos membros de um grupo num só pedido. Só pessoas que partilham uma conversa com quem pede, e nunca através de um bloqueio; as outras não vêm na resposta. 30 a cada 10 minutos por quem pede. `?identity=signed` como em `/identity`. Quando alguém publica outra identidade, as pessoas das suas conversas recebem `keys.changed` `{user_id}` pelo websocket.
- Os corpos JSON têm no máximo 1 MiB (`413 payload_too_large`); os uploads mantêm o seu limite.

Os limites por IP leem o endereço de `X-Forwarded-For`, em que o servidor só confia vindo de `TRUSTED_PROXIES`. Atrás do Caddy, define `TRUSTED_PROXIES=127.0.0.1,::1`, senão todos os clientes parecem o proxy e partilham um só limite. Em prod o processo recusa arrancar se `TRUSTED_PROXIES` não estiver definida; um valor explicitamente vazio é permitido e significa não confiar em nenhum proxy (ligação directa). Se a lista estiver vazia em prod, o servidor regista um erro no arranque porque os limites por IP não distinguem clientes atrás de um proxy.

### Publicar uma só vez
`POST /posts`, `POST /stories` e `POST /channels/:id/posts` aceitam um `client_id` opcional (até 64 caracteres), um nome que o telemóvel dá antes de ter o do servidor. O mesmo autor e o mesmo nome são a mesma coisa: um segundo pedido não publica nada, não volta a avisar ninguém, e responde com o que já lá está. Num canal, o nome é desse canal.

`GET /posts/sent/:client_id`, `/stories/sent/:client_id` e `/channels/:id/posts/sent/:client_id` dizem se chegou, a um telemóvel que não recebeu a resposta: a publicação, ou `404`. Um story que foi publicado e já expirou é `410 {error: "story_over"}`, aqui e num segundo `POST`.

### POST /auth/register
```json
{"phone": "+5511999999999", "password": "123", "display_name": "João"}
```

### POST /auth/login
```json
{"phone": "+5511999999999", "password": "123"}
```

## Usuários

### GET /users/search?q=username
Buscar usuários por username

### O boneco: `look`

`GET /users/me` traz `username_pending: true` enquanto a conta tiver o nome que o servidor lhe deu, e deixa de o trazer quando a pessoa escolhe um com `PATCH /users/me`. A app continua então o registo.

`GET /users/me` traz `look`, o boneco da pessoa nos jogos em 3D ([worlds.md](../../tech/worlds.md), 5.1), ou nada enquanto ela não fizer um. Só vem nas respostas sobre a própria pessoa: o perfil de outra nunca o tem. `PATCH /users/me` com `{"look": "…"}` muda-o, `""` tira-o, e o que não é um boneco dá `422 invalid_look`. `look_turn` sobe um a cada mudança, e o `PATCH` também o leva: mais um do que o último que o telemóvel conhece. Um turno que já foi usado dá `409 { "error": "older", "look", "look_turn" }` com o que fica, para que um telemóvel que esteve sem rede não desfaça o que outro fez entretanto. Sem `look_turn`, como o mandam as apps de antes, a mudança fica com o turno seguinte.

### Quem pode adicionar uma pessoa a um grupo

Cada pessoa define `group_add_policy` com `PATCH /users/me`: `everyone` (o valor de origem), `contacts` (quem partilha com ela uma conversa ou grupo activo, sem bloqueio de qualquer dos lados) ou `invite` (ninguém a adiciona). Outro valor dá `422 invalid_group_add_policy`. Só vem nas respostas sobre a própria pessoa. `POST /groups` e `POST /groups/:id/members` deixam de fora quem não permite que quem pede a adicione, fazem o resto e indicam essas contas em `not_added: [uuid]`. A entrada por link de convite não muda.

### PUT /users/me/username
Atualizar configurabilidade do username

## Posts e reels

Posts permanentes no perfil. Um `post` é um carrossel de 1 a 10 fotos ou vídeos; um `reel` é exatamente um vídeo. A media é enviada primeiro com `POST /media/upload` e o post refere-a pelo id.

#### Preparar vídeos (#535)

Com o `ffmpeg` instalado (`FFMPEG_PATH`, ou o PATH) o servidor, em segundo plano e um vídeo de cada vez, reescreve um MP4 ou QuickTime enviado com o índice à frente (`-c copy -movflags +faststart`: nada é recodificado, ficam só a imagem e o som, sem etiquetas como o sítio onde foi filmado, e o `size_bytes` é atualizado) e escreve uma capa, servida por `GET /media/:id/poster` a quem pode ler o vídeo (`404` até existir, ou para qualquer outra pessoa). Sem ffmpeg nada muda. Só se processa MP4/QuickTime, nunca os bytes opacos dos anexos cifrados dos chats. A entrada fica presa a um só demuxer MP4 local, com todos os protocolos de rede desligados e um limite de tempo, porque é um ficheiro enviado por um desconhecido. A capa e o ficheiro reescrito saem com o vídeo.

### Stories feitos de vários ficheiros

Um vídeo encolhido sobre fundo desfocado, ou até seis fotos e vídeos em quadrados ou espalhados, passam a um só vídeo no servidor. Os stories só com fotos são montados no telemóvel e nunca chegam aqui.

`GET /media/compose` responde `{available, effects, clips}`: `false` sem `ffmpeg`, e a app então não oferece disposições para vídeos nem efeitos na câmara. Um servidor anterior a eles não responde `effects` nem `clips`. Os ficheiros são enviados primeiro como uploads normais (`video/mp4`, `video/quicktime` ou `image/jpeg`, da própria pessoa). `POST /media/compose` diz depois onde fica cada um:

```json
{
  "width": 720, "height": 1560, "duration_ms": 8000,
  "blur": 0,
  "audio": 0,
  "items": [
    { "media_id": "…", "cx": 360, "cy": 780, "w": 720, "h": 405, "rotation": 0, "radius": 0,
      "crop": { "x": 0, "y": 0, "w": 1, "h": 1 } }
  ]
}
```

As medidas são píxeis da tela, `cx`/`cy` o meio do item, `rotation` graus no sentido dos ponteiros do relógio e `crop` a parte mostrada, em frações do ficheiro. Os itens são desenhados por ordem. `blur` é o item de que se faz o fundo; sem ele, `color` (`#RRGGBB`). `audio` é o vídeo que se ouve; sem ele o resultado fica mudo. Os clipes mais curtos do que `duration_ms` (no máximo cinco minutos) recomeçam.

`effect` é opcional e é desenhado sobre a imagem já montada, para os efeitos da câmara:

```json
"effect": {
  "sheets": ["…", "…"],
  "zoom": [[1800, 1], [2220, 1.45], [4580, 1.45], [5000, 1]],
  "focus": { "x": 0.16, "y": 0.42 },
  "dim": [[1800, 0], [2220, 0.45]],
  "layers": [
    { "sheet": 0, "x": 0.09, "w": 0.63, "h": 1.9, "y": [[700, 0.6], [1800, 0.35]],
      "crop": { "x": 0, "y": 0, "w": 1, "h": 1 }, "from_ms": 0, "fade_ms": 0 }
  ]
}
```

`sheets` são uma a quatro imagens `image/png` da própria pessoa, transparentes, com 24 megapíxeis no máximo cada uma. Uma camada é uma parte de uma delas (`crop`) e o seu lugar (`x`, `w`, `h` e `y`) em frações do quadro, visível a partir de `from_ms` e a aparecer durante `fade_ms`. `y`, `zoom` e `dim` mudam com o tempo: pares de milissegundos e valor, com passagem suave de um para o seguinte e parados antes do primeiro e depois do último. `zoom` (1 a 3) aproxima-se de `focus`, com as camadas incluídas, e `dim` (0 a 1) escurece a imagem por baixo delas. No máximo 24 camadas, 64 pares por valor e dois minutos de vídeo.

Um vídeo filmado por partes (um reel da câmara) pede-se com `clips` em vez da disposição. Passam um a seguir ao outro, cada um a encher o ecrã:

```json
{"width": 720, "height": 1280, "clips": [{"media_id": "…", "speed": 1}, {"media_id": "…", "speed": 3}]}
```

`speed` vai de 0.25 (câmara lenta) a 4, e as vozes mantêm o tom. Até 30 clipes (`video/mp4` ou `video/quicktime`) e três minutos já às suas velocidades. `items` e `effect` não podem ir com eles. Um clipe sem som fica em silêncio e o resto ouve-se na mesma.

A resposta é `202 {id, state}`, e `GET /media/compose/:id` diz como vai: `queued`, `working`, `done` com o objeto `media` pronto, ou `failed`. Faz-se um de cada vez. Os trabalhos são só de quem os pediu, ficam em memória até 30 minutos depois de acabarem e perdem-se num reinício (`404 media_compose_not_found`: pede-se outra vez). Outros erros: `400 media_compose_invalid`, `404 media_not_found` para um ficheiro que não é da pessoa, `429 media_compose_busy`, `501 media_compose_unavailable`. O resultado não leva metadados dos originais, como o sítio onde foram filmados, e tem uma só gama e matriz de cor (BT.709, limitada); os clipes filmados em HDR são convertidos.


#### Uploads retomáveis (#535)

O servidor dá dois minutos a cada pedido e a cada resposta. Um ficheiro tem mais, conforme o tamanho: um segundo por cada 24 KB, até duas horas, nos dois sentidos. Um envio que passa um minuto sem um byte é largado.

Um ficheiro grande vai em blocos que continuam depois de uma quebra. `POST /media/uploads` `{filename, content_type, size_bytes, width?, height?, duration_ms?}` abre uma sessão (recusada logo com `413` se o ficheiro nunca seria aceite, `429` com 6 sessões abertas; nesse limite, as que não recebem um byte há 10 minutos dão primeiro o lugar, para que uma app fechada a meio não bloqueie quem a usa) e responde `{id, offset: 0, size_bytes, chunk_bytes}` (8 MiB). `PUT /media/uploads/:id?offset=N` com o bloco em bruto no corpo acrescenta-o exatamente em `N`: `200 {offset}` se correu bem, `409 {offset}` se o servidor está noutro ponto (por isso um bloco cuja resposta se perdeu pode ser reenviado sem problema), `400 {offset}` se o bloco ficou a meio (o que chegou fica). `GET /media/uploads/:id` diz até onde chegou. `POST /media/uploads/:id/complete` entrega o ficheiro ao upload normal (mesma verificação de tipo, limite de tamanho, registo e expiração) e responde o objeto de media, `409` se faltarem bytes. `DELETE /media/uploads/:id` cancela. As sessões são só de quem as abriu (o id de outra pessoa dá `404`), duram 24 horas e são limpas com o resto da media.

Limites: `MEDIA_MAX_BYTES` (25 MiB) para tudo, `MEDIA_MAX_VIDEO_BYTES` (150 MiB) para ficheiros de vídeo. Os anexos cifrados dos chats são bytes opacos, por isso ficam no primeiro. A app usa blocos para ficheiros acima de 6 MiB e volta ao pedido único num servidor sem estas rotas.

### POST /posts
Corpo: `kind` (`post` ou `reel`), `caption` (até 2200 caracteres), `media_ids` (pela ordem dos slides; têm de ser imagens ou vídeos enviados por quem publica). Devolve `201` com o post e a sua `media`. Publicar retira a media do prazo de expiração dos uploads; apagar o último post que a mostra volta a libertá-la.

Quem o vê, tal como num story:

| Campo | Significado |
|-------|-------------|
| `visibility` | `contacts` (por omissão: pessoas com quem quem publica tem uma conversa a dois ativa), `public`, `close` (os amigos chegados, com a lista tal como está quando o post é lido) ou `custom` |
| `only_share_with` | Ids de utilizador. Obrigatório com `custom`, e só com ele |
| `hide_from` | Ids que nunca o veem, seja qual for a visibilidade. Quem estiver nas duas listas não o vê |

No máximo 1000 pessoas em cada lista; quem publica é retirado das duas. O público escolhe-se ao publicar e não muda depois. Um bloqueio em qualquer sentido esconde o post, digam as listas o que disserem. `400 invalid_post_audience` se `custom` vier sem ninguém, se `only_share_with` vier sem `custom` ou se uma lista passar do limite.

`stories_hours` é quanto tempo está também entre os stories: de 1 a 72, ajustado a esses limites, e 24 quando não vem. Depois disso continua no perfil. O post devolvido diz até quando em `stories_until`.

O que as pessoas podem fazer, cada um booleano:

| Campo | Por omissão | Significado |
|-------|-------------|-------------|
| `allow_comments` | `true` | Quem vê pode comentar |
| `allow_anonymous_replies` | `false` | Podem comentar sem nome |
| `comments_private` | `false` | Só o autor os lê todos; as outras pessoas veem as conversas que iniciaram |
| `allow_reactions` | `true` | Quem vê pode reagir |

O post devolvido traz estes quatro campos e ainda `comment_count` (os comentários que quem pede pode ler), `reactions` (`[{emoji, count}]`, do mais usado para o menos, vazio enquanto as reações estiverem desligadas) e `my_reactions`. O autor recebe também `only_count` e `hide_count`, quantas pessoas há em cada lista, quando há alguma; mais ninguém fica a saber que a lista existe.

### GET /posts?author=&kind=&before=&limit=
Uma página da grelha de um autor, do mais recente para o mais antigo. `author` é um id ou `me` (por omissão). Posts que quem pede não pode ver ficam de fora; um bloqueio em qualquer sentido esconde todos.

### GET /posts/feed?kind=&before=&limit=
O que o separador Stories mostra entre os stories: os posts e os reels de quem pede e das pessoas que conhece cujo `stories_until` ainda não passou, do mais recente para o mais antigo, com as mesmas páginas. Conhecer é ter uma conversa direta ativa; um post `close` ou `custom` que inclua quem pede também aparece. Um post `public` de outra pessoa está só no perfil dela. Um servidor anterior responde `400`.

### GET /posts/:id
Um post. `404 post_not_found` se não existir ou não puder ser visto.

### DELETE /posts/:id
Só o autor; `204`. Qualquer outra pessoa recebe `404`. Os comentários, as reações e as entradas na Atividade são apagados com ele.

### PATCH /posts/:id/settings
Só o autor (`404` para qualquer outra pessoa). Um ou mais de `allow_comments`, `allow_anonymous_replies`, `comments_private` e `allow_reactions`; devolve o post. `400 no_policy_change` se não vier nenhum. Desligar não apaga nada: o autor continua a ler os comentários e pode apagá-los, e as reações voltam quando forem permitidas outra vez.

### Reações num post

| Método | Caminho | Notas |
|---|---|---|
| `PUT` | `/posts/:id/reactions` | `{reactions: string[]}`: tudo o que quem pede deixa no post, no máximo 2, em vez do que lá estava; `[]` retira-as. Devolve o post. `400 invalid_emoji`, `too_many_reactions`; `403 reactions_disabled` |
| `GET` | `/posts/:id/reactions` | Só o autor (`403 not_post_author`): `[{user_id, username, display_name, avatar_uri, emojis}]`, de quem reagiu por último para o primeiro |

### Comentários num post

| Método | Caminho | Notas |
|---|---|---|
| `GET` | `/posts/:id/comments` | Do mais antigo para o mais recente, numa lista simples com `parent_id`. Só as conversas de quem pede quando os comentários são privados, e nenhum quando estão desligados; o autor lê todos |
| `POST` | `/posts/:id/comments` | `{body, parent_id?, is_anonymous?}` → `201` com o comentário. Até 500 caracteres; responder a uma resposta fica por baixo do mesmo primeiro comentário. `400 empty_comment`, `comment_too_long`; `403 comments_disabled`, `anonymous_not_allowed`; `404 comment_not_found` |
| `DELETE` | `/post-comments/:cid` | Quem o escreveu, ou o autor do post. As respostas são apagadas com ele. `204` |
| `PUT` | `/post-comments/:cid/reactions` | `{reactions: string[]}`, como num post. `204` |

Um comentário tem `id`, `post_id`, `parent_id`, `body`, `author_id`, `author_name`, `author_username`, `author_avatar`, `is_anonymous`, `is_mine`, `created_at`, `reactions` e `my_reactions`. Um comentário anónimo vem sem autor nenhum, também para o autor do post. Um post que quem pede não pode ver responde sempre `404 post_not_found`.

## Bots

Como os bots encaixam na cifra de ponta a ponta está decidido no [ADR 0002](../../decisions/0002-bots-and-e2ee.md): um bot é um participante com chaves próprias e o servidor nunca decifra por ele. Tudo o que um bot envia é um envelope `soc1.`/`soc1g.`, como o cliente de uma pessoa.

### Gerir bots (sessão de utilizador)
`POST /bots` cria um bot (`username` acaba em `bot`) e devolve o token uma única vez; `GET /bots` lista os teus; `PATCH`/`DELETE /bots/:id` só para o dono; `POST /bots/:id/tokens` roda o token (revoga os anteriores); `DELETE /bots/:id/tokens` revoga todos; `POST /bots/:id/dm` abre a conversa direta com o bot.

### Diretório e verificação (#327)
- `GET /bots/directory`: `q?`, `category?` (`productivity`, `moderation`, `fun`, `dev_tools`), `limit?` (30, no máximo 50), `offset?`. `{items: [bot + category, groups]}`: bots verificados e não suspensos, primeiro os que estão em mais grupos. `owner_id` vem a zeros para quem não é o dono, aqui e no perfil. `400 invalid_category`.
- `GET /bots/:idOrUsername/profile`: o bot, com `category`, `groups`, `developer_name`, `website`, `privacy_url`, `requested_scopes` e os `commands` globais. Serve para qualquer bot; sem o selo, os campos do programador vêm vazios.
- `GET /bots/:id/verification-request` (dono): `{request}`, o último pedido ou `null`.
- `POST /bots/:id/verification-request` (dono): `{category, developer_name, contact_email, privacy_url, website?, requested_scopes?, note?}`, com ligações `https`. `201 {request}`; `400 invalid_verification_request` com `field`; `409 verification_pending`; `403 bot_suspended`.
- `DELETE /bots/:id/verification-request` (dono): retira o pedido aberto. `204`, ou `404 verification_request_not_found`.

Um pedido está `pending`, `approved`, `rejected` (com `reason`) ou `withdrawn`. O que o perfil diz sobre o programador vem sempre de um pedido aprovado; um bot verificado envia outro pedido para o mudar. A resposta chega ao dono como atividade `bot_verified` ou `bot_rejected`. O lado da equipa está no [painel de administração](admin-panel.md).

Um bot sem selo não aparece no diretório. A app só o adiciona pela ligação (`/b/<username>`) e avisa antes; o servidor continua a aceitar qualquer bot em `POST /chats/:id/bots`, para as apps antigas não deixarem de funcionar.

### Bots numa conversa
`GET /chats/:id/bots` para qualquer membro; `POST`, `PATCH` e `DELETE /chats/:id/bots[/:botId]` só para admins do grupo. Adicionar, remover e ligar ou desligar a leitura total deixam uma mensagem de sistema no grupo. Por omissão um bot recebe `messages.read.commands`, `messages.send` e `members.read`.

Os membros de um grupo trazem `is_bot`, uma conversa direta com um bot traz `peer_is_bot` e as mensagens de um bot trazem `sender_is_bot`, para a app mostrar o distintivo BOT onde quer que o nome apareça. Adicionar, remover e dar ou retirar a leitura total deixam mensagens de sistema `bot:added|removed|read_all:<ator>:<bot>[:on|off]`, que a app mostra na língua de quem lê.

### Modo privado
Um membro entrega a um bot o que lhe é dirigido (comando, menção, resposta ou interação) com `POST /chats/:id/bots/:botId/updates`, num envelope `soc1.` cifrado só para o bot. O servidor descarta as chaves de grupo dirigidas a bots sem `messages.read.all`, e dar, retirar a leitura total ou remover um bot com ela avança a época das chaves.

### Bot API (`/api/bot/v1`, token de bot)
`Authorization: Bot zsb_…`. `GET /me`, publicar chaves, carregar media, `GET /chats/:id` (`{id, type}`, conversa directa ou grupo), `GET /chats/:id/members` (`members.read`), enviar, editar, apagar e reagir a mensagens (`messages.send`). Sem instalação na conversa: `404`; sem a permissão: `403 scope_missing`. `GET /updates?offset=` devolve os envelopes dirigidos ao bot e confirma os anteriores ao `offset` (expiram ao fim de 7 dias). Com leitura total: `GET /chats/:id/messages`. Chaves de grupo do bot: `POST`/`GET /groups/:id/sender-keys`. `GET /users/by-username/:username/keys` e `/identity` respeitam `username_public` e os bloqueios (nos dois sentidos): o próprio, um nome público, ou uma conversa partilhada (pendente ou activa) podem consultar; um bloqueio ganha. Nome desconhecido, privado, bloqueado e pacote em falta respondem o mesmo `404 {error: "not_found"}`. `/keys` tem o limite próprio das leituras de chaves e só gasta uma one-time pre-key depois da consulta ser permitida. Limites: 600 pedidos por minuto por bot e 30 escritas por minuto por bot em cada conversa (`429` com `retry_after`).

SDKs que tratam de tudo isto: [bots-sdk.md](bots-sdk.md).

### Comandos com /
Um bot regista os comandos a que responde com `PUT /api/bot/v1/commands` (globais, até 100) ou `PUT /api/bot/v1/chats/:id/commands` (só numa conversa onde está; substitui o global com o mesmo nome). Qualquer membro vê os comandos dos bots da conversa com `GET /chats/:id/commands`. Cada comando tem `name` (1–32 de `a-z0-9_-`), descrição (até 100 caracteres, com `description_pt` opcional) e até 10 opções (`string`, `number`, `user`, `datetime` em RFC 3339 ou `choice` com 1–25 escolhas; as obrigatórias primeiro). O autocomplete (`POST /chats/:id/bots/:botId/autocomplete`) leva o texto escrito num envelope `soc1.` para o bot, que recebe `command.autocomplete` e responde em 3 s com `POST /api/bot/v1/autocomplete/:request_id`. Um comando é enviado como texto (`/remind when:... what:"..."`, com `@bot` quando dois bots partilham o nome), e o bot em modo privado recebe as opções já separadas em `command.invoked`. O servidor vê o registo e as sugestões do bot, nunca o que a pessoa escreve.

### Moderação (#333)

Um bot cuja instalação tenha `members.manage` pode moderar. Os admins dão essa permissão com "Permitir moderar membros", e dar ou retirar a permissão publica `bot:moderate:<actor>:<bot>:on|off`. Admins e moderadores nunca podem ser alvo: um pedido desses dá `403 cannot_moderate_admin`.

Rotas, em `/api/bot/v1/chats/:id/moderation`:

- `POST /members/:uid/mute` com `{seconds, reason?}`, de 60 s a 30 dias. Até lá o membro não consegue enviar (`403 group_permission_denied`).
- `DELETE /members/:uid/mute` levanta o silêncio.
- `POST /members/:uid/kick` remove o membro e avança a época de chaves.
- `POST /members/:uid/ban` com `{reason?}` remove o membro e regista um ban; voltar a adicioná-lo dá `409 member_banned`.
- `DELETE /members/:uid/ban` levanta o ban.
- `DELETE /messages/:mid` apaga para todos uma mensagem de um membro. Nunca apaga avisos do sistema nem mensagens de admins ou moderadores (`404`).

Cada acção fica como aviso no grupo (`group:member_muted`, `member_unmuted`, `member_removed`, `member_banned`, `member_unbanned`) e na actividade de bots (`mod.*`). Os admins vêem os bans em `GET /groups/:id/bans` e levantam-nos com `DELETE /groups/:id/bans/:userId`. O `GET /api/bot/v1/chats/:id` passa a devolver também o `title` do grupo e as `scopes` do bot nesse grupo.

#### Links de convite de grupo (#565)

O código tem 16 caracteres aleatórios seguros para URL, nunca o nome do grupo. Um link funciona enquanto não for revogado, não tiver expirado e quem o criou ainda for admin; links desconhecidos, expirados ou revogados respondem todos `404 invite_not_found`. Quem entra fica como membro normal que lê a partir do momento em que entra; a época das chaves avança e fica o aviso `group:joined_via_link:<uid>`. Um utilizador banido recebe `409 member_banned`.

- `POST /groups/:id/invites` (admins): `{expires_in_seconds}` com `3600`, `86400`, `604800` ou `0` (não expira). Devolve `201 {code, group_id, created_by, created_at, expires_at, uses}`.
- `PATCH /groups/:id`: `{title?, description?, avatar_url?, history_enabled?, history_mode?, history_limit?, permissions?}`. O nome, a foto e a descrição (`avatar_url: ""` tira a foto) seguem `permissions.edit_info` (`admin` por omissão, ou `moderator` / `member`); o histórico e as `permissions` são só dos admins (`403 not_group_admin`). As `permissions` têm `text`, `stickers`, `audio`, `media`, `posting` e `edit_info`; um `edit_info` vazio ou em falta deixa-o como está. Cada alteração real deixa um aviso (`group:renamed`, `group:description_changed`, `group:photo_changed`, `group:permissions_changed`, com quem a fez) e envia `group.updated` a todos os membros.
- `POST /groups/:id/sender-keys/request` (membros): `{sender_ids: [uuid]}` (máx. 64). Pede a esses membros que selem outra vez a chave deles para quem pede, por uma mensagem que não consegue abrir. Quem não é membro, o próprio e repetidos são ignorados; o mesmo par só é aceite de 30 em 30 s. Envia `group.key_requested` `{group_id, requester_id}` a cada remetente e responde `{requested: n}`. Não guarda nada.
- `GET /groups/:id/invites` (admins): `{invites: [...]}`, os links que ainda funcionam.
- `DELETE /groups/:id/invites/:code` (admins): revoga o link. `204`.
- `GET /group-invites/:code` (qualquer pessoa com sessão): `{group_id, title, avatar_url, description, member_count, is_member, expires_at}`. Nunca a lista de membros. Pré-visualizar um código ativo regista que esta conta pode obter a foto do grupo (`/api/media/:id/file`); um convite ativo sozinho não abre o ficheiro a todas as contas. O pedido pode também levar `?invite=` ou `X-Group-Invite`.
- `POST /group-invites/:code/join`: `{group_id, joined}`; `joined` é falso para quem já está no grupo.

Os links são `https://<link host>/i/<code>` ou `zwosocial://i/<code>`.

### Eliminar mensagens

- `DELETE /chats/:id/messages/:message_id` apaga uma mensagem própria para todos. Não leva corpo. Todos na conversa recebem o evento `message.deleted`.
- `POST /chats/:id/messages/hide` com `{message_ids: [184, 186]}` (1 a 500 ids desta conversa) apaga só para quem pede, sejam mensagens suas ou dos outros. Os outros continuam a tê-las e não são avisados. A mensagem sai da conversa, da pré-visualização na lista e da contagem de não lidas em todos os aparelhos da pessoa, e os que estão abertos recebem o evento `message.hidden` (payload `{message_ids}`). Devolve `204`, ou `404` quando nenhum dos ids é da conversa. É um endpoint próprio, e não uma opção do `DELETE`, porque um servidor que não conhecesse a opção apagava a mensagem para todos.
- `POST /chats/:id/clear` esvazia da mesma forma a cópia da conversa inteira de quem pede: as mensagens até esse momento deixam de lhe ser devolvidas.

### Juntar o cartão de um link

`PUT /chats/:id/messages/:message_id/card` com `{content: "soc1.…"}` coloca o cartão de um link numa mensagem própria que seguiu antes de o cartão estar pronto. O corpo é a mensagem inteira cifrada de novo, com o cartão lá dentro; o servidor não a consegue ler.

Devolve a mensagem, agora com `card_at`; o `edited_at` não muda. Todos na conversa recebem o evento `message.edited` com essa mensagem, e ninguém é notificado outra vez. `card_at` sem `edited_at` diz à app que só o cartão é novo: ela mantém as palavras que já tinha.

Uma mensagem aceita um cartão, até 24 horas depois do envio e enquanto ninguém a tiver editado: caso contrário responde `409 card_not_taken`, tal como para tudo o que não seja texto. `403` para uma mensagem de outra pessoa, `404` para uma apagada. O servidor fica a saber por este pedido que a mensagem tem um link, mas não qual.

### Ver uma vez e visualizações limitadas

Uma mensagem enviada com `view_limit: N` (foto, vídeo ou mensagem de voz; `1` é "ver uma vez") pode ser aberta N vezes por cada destinatário, contado por pessoa, também em grupos. Listar a conversa nunca gasta uma visualização: a app chama `POST /chats/:id/messages/:message_id/open` quando a pessoa a abre, e recebe `{view_limit, views_left}`, ou `410 views_exhausted` quando já não há. O ficheiro da mensagem (`GET /api/media/:id/file`) fica fechado ao destinatário até ele a abrir. Depois da última abertura permitida continua legível durante dois minutos (o tempo de a app ir buscar o que acabou de abrir) e depois fecha-se. Descarregar sem registar a abertura é recusado. Quem enviou mantém o acesso, e cada destinatário com visualizações por usar também.

Ligar um ficheiro a uma mensagem (`media_ids`) volta a dar-lhe o tempo todo no servidor (`MEDIA_TTL`, 30 dias por omissão), por isso um reencaminhado perto do fim dura na nova conversa tanto como um acabado de enviar. Quem envia tem de o poder ler: um ficheiro que já não existe ou que não pode ver responde `400 invalid_media_reference`.

### O cartão do link de um post de canal

`PUT /channel-posts/:postId/link-preview` coloca um cartão num post com um link. Pode fazê-lo quem pode editar o post, e um cartão novo toma o lugar do anterior. É o dispositivo de quem publica que lê a página e faz o cartão; o servidor nunca vai ao endereço.

```json
{ "url": "https://example.com/a", "title": "Título da página", "site": "Example", "description": "Opcional", "image": "/api/media/<id>/file" }
```

Devolve `204`. O `url` tem de ser `http(s)` e o `title` é obrigatório. A `image` é opcional e tem de ser uma imagem que quem pede enviou com `POST /media/upload`; fica guardada enquanto houver post e pode ser lida por quem vê o canal. Tudo o resto é `400 invalid_link_card`. Um objeto vazio `{}` diz que a página não tem cartão e retira o que houvesse.

O post passa a ter `link_preview` com os mesmos campos. Os seguidores recebem o evento `channel.post.card`, `{post_id, link_preview}`, em que `link_preview` é `null` quando não há cartão.

`POST /channels/:id/posts` aceita `card_pending: true` quando vem um cartão a seguir. Não fica guardado: só aparece nessa resposta e no evento `channel.post.new`, para as apps guardarem o lugar do cartão.

O ficheiro em `media_url`, quando foi enviado por quem publica, fica guardado enquanto houver post. Quando o post é apagado vai com ele, a não ser que outra coisa ainda o mostre.

### Pré-visualizar um link de canal (#349)

`GET /api/channels/:id/preview` devolve o canal sem os posts, com a descrição cortada aos 280 caracteres. Segue a mesma regra de visibilidade de `GET /api/channels/:id`: um canal privado onde quem pede não está dá `404`, igual a um que não existe. A app mostra-o em `/channel-link/:id` e só segue no botão; canais por aprovação ou por convite mostram uma nota em vez de um botão.

Um live pode ter uma capa opcional: `POST /lives` aceita `cover_media_id`, uma imagem que o anfitrião enviou com `POST /media/upload` (tem de ser dele e uma imagem, senão `400 invalid_request`). O `cover_url` aparece então no live, no preview e na resposta de entrada, e a app mostra-o enquanto o live carrega. A capa lê-se (`GET /media/:id/file`) por quem tem sessão e o id enquanto o live decorre e não está banido; o id só chega às pessoas por um preview ou resposta de entrada, que já verificaram que podem ver. Fecha quando o live termina.

`POST /api/lives/:id/heartbeat` a cada 15 s mantém um espectador contado. A quem perdeu o lugar por silêncio, devolve-o. `404 no_live` diz que o live terminou ou não pode ser visto, e `403 banned` que a pessoa foi retirada.

`GET /api/lives/:id/preview` responde a um link de live sem entrar: anfitrião, título, início, espectadores, modo e `ended_at`. Aplica as regras de `POST /lives/:id/join` e dá `404 no_live` a quem não pode ver (banido, fora da audiência), igual a um live que não existe. Os links de bot mostram o `GET /api/bots/:id` público em `/bot-link/:id`; `/bots/:id` continua a ser o ecrã de gestão do dono (o dono que abre o próprio link é enviado para lá). Os links de post abrem `/post/:id`, que só lê e já segue a visibilidade do post.

### Abrir os nossos links de fora da app (#349)

Servidos na raiz do host dos links, não em `/api`, por isso o proxy tem de mandar estes caminhos para o servidor:

- `/.well-known/assetlinks.json`: App Links do Android. Só existe com `ANDROID_CERT_SHA256` definido (o SHA-256 da chave de assinatura, separado por vírgulas); `ANDROID_PACKAGE` por omissão é `app.yo.messenger`.
- `/.well-known/apple-app-site-association`: Universal Links do iOS para `/a/*`, `/i/*`, `/c/*`, `/u/*`, `/b/*`, `/l/*`, `/p/*`, `/s/*` e `/z/*`. Só existe com `IOS_APP_ID` definido (`<team id>.<bundle id>`).
- `/_zwo/og.png`, `/_zwo/icon.png`: a imagem de pré-visualização (1200×630) que o WhatsApp e outros mostram ao lado de um link partilhado, e o ícone.
- `/a/:token`, `/i/:code`, `/c/:id`, `/b/:id`, `/l/:id`, `/p/:id`, `/s/:id`: uma página pequena para quem não tem a app, com *Abrir na app* (`zwosocial://…`) e as lojas (`PLAY_STORE_URL`, `APP_STORE_URL`, só https). Não consulta nada: a mesma página serve qualquer código bem formado e não revela o que há por trás. Códigos fora de `[A-Za-z0-9_-]{2,64}` dão `404`. Os perfis (`/u/:username`) têm a página deles.
- `/z`, `/z/index.json`, `/z/:id`, `/z/@:handle`: o que os criadores fizeram, para qualquer pessoa e para os motores de busca. Ver [Criadores](#criadores-753-754).

As páginas (`internal/platform/linkpage`) usam o aspeto Liquid da app: o fundo escuro com a luz colorida que se move devagar (parada com "reduzir movimento"), um cartão de vidro, o logo e, num perfil, a primeira letra do nome com o selo da pessoa, nunca a foto. Falam português ou inglês conforme o `Accept-Language`, têm etiquetas Open Graph (não numa página de não encontrado) e não têm script: a CSP só deixa o estilo da própria página e imagens dela.

Do lado da app, liga-se compilando com `EXPO_PUBLIC_LINK_HOST` definido: o plugin `with-link-host` acrescenta o filtro de intents do Android (`autoVerify`) e os domínios associados do iOS, para o host e a forma com `www.` e para todos os caminhos de link, incluindo os convites anónimos (`/a/`). Os dois hosts têm de servir os dois ficheiros `.well-known`. Sem isso a app fica só com o esquema `zwosocial://`. Os perfis de lançamento do `eas.json` definem-no (#703); o `eas-update.yml` só dá o mesmo host a um perfil que não o tenha. O `eas.json` entra no fingerprint nativo, por isso uma mudança nele só chega aos telemóveis com uma build nova das lojas (#705). As builds de lançamento e as suas atualizações usam `zwosocial.com`, por isso os links partilhados ficam `https://zwosocial.com/u/ana` e `https://zwosocial.com/i/<código>`. A app continua a reconhecer links em `www.zwosocial.com` e no host da API, para os links já partilhados continuarem a abrir.

**O domínio dos links.** `zwosocial.com` tem de mandar `/.well-known/assetlinks.json`, `/.well-known/apple-app-site-association`, `/_zwo/*`, `/z` e `/a/*`, `/i/*`, `/c/*`, `/u/*`, `/b/*`, `/l/*`, `/p/*`, `/s/*`, `/z/*` para o servidor da API, sem mudar o caminho e sem redirecionar (o Android e o iOS recusam um ficheiro `.well-known` redirecionado). O resto do site fica onde está. Na Vercel (o `vercel.json` do site) é um rewrite por caminho para `https://api.zwosocial.com/<mesmo caminho>`, com `zwosocial.com` a servir o site em vez de redirecionar para www e um redirect no `vercel.json` que manda todos os outros caminhos dele para `www.zwosocial.com`; a API vê então o endereço da Vercel e não o do visitante, por isso o limite por IP das páginas é partilhado por quem passa pelo mesmo ponto da Vercel; com o Caddy na VPS, um site `zwosocial.com` com um `handle` para esses caminhos que faz `reverse_proxy 127.0.0.1:8080`. Enquanto isto não estiver feito, um link partilhado abre o site em vez da página; a app reconhece o link na mesma. Uma app instalada só abre links de `zwosocial.com` diretamente numa build feita com `EXPO_PUBLIC_LINK_HOST`; uma build anterior vê a página, cujo botão abre a app.

### Segurança
`GET /chats/:id/bots/audit` (admins) devolve a actividade dos bots do grupo; `POST /bots/:id/reactivate` (dono) levanta uma suspensão automática; `POST /bots/:id/forget-me` pede ao bot que apague os dados de quem pede. Um bot suspenso recebe `403 bot_suspended` e `BOTS_DISABLED=true` faz a Bot API responder `503 bots_disabled`. Detalhes e regras para quem desenvolve bots: [Bots: abuso, limites e dados](../security/bots.md).

### Mensagens interactivas
Os cartões, botões, menus e formulários de um bot vão dentro da mensagem cifrada, num corpo `{"zi1": {text, card, components, expires_at}}`. Como o servidor não os vê, é a app que os valida: estilos de botão `primary`, `secondary`, `danger` e `link` (só https, aberto segundo as regras de links da conversa), cores de cartão dos tokens do tema, campos de formulário `text`, `number`, `date` e `choice`, até 5 linhas, 5 botões por linha, 25 opções, 5 campos de formulário e 10 campos de cartão; o resto é descartado e o texto é sempre simples. Depois de `expires_at`, ou com `disabled`, os componentes aparecem desativados. Um clique é uma actualização `interaction` (também numa conversa direta com o bot) com `{v, kind, message_id, component_id, values}`, que o bot recebe como `interaction.created`. `POST /api/bot/v1/chats/:id/ephemeral` (`{user_id, content}`) envia uma resposta que só essa pessoa vê, em direto como `bot.ephemeral`, sem a guardar.

### Eventos: gateway e webhooks
Um bot recebe eventos de duas formas, como no Discord: um websocket que mantém aberto, ou um webhook para onde o servidor faz `POST`. Cada evento fica registado uma vez com um `id` crescente e os dois canais levam o mesmo JSON: `{id, type, chat_id, data, created_at}`.

Tipos (intents): `message.created`, `message.updated`, `message.deleted`, `message.reaction` (só bots com leitura total), `command.invoked`, `interaction.created` (vindos dos envelopes de `/updates`; menções e respostas chegam como `message.created`), `members.changed` (`members.read`), `bot.installed`, `bot.removed` e `ping` (o evento de teste do dono, sempre entregue). Os payloads levam só cifrado e ids. Os eventos guardam-se 7 dias e podem repetir-se (retoma, novas tentativas): o bot descarta duplicados pelo `id`.

**Gateway** — `GET /api/bot/v1/gateway` (websocket, token de bot, sem `Origin`; até 5 ligações por bot). O servidor manda `hello` com `heartbeat_interval`; o bot responde em 10 s com `identify` (`intents`, vazio = todos, e `resume_from` para receber o que perdeu, até 1000); seguem-se os eventos repetidos e `ready`. Cada evento chega como `{"op":"dispatch","t":<tipo>,"s":<id>,"d":<evento>}`; o bot manda `heartbeat` a cada intervalo e recebe `heartbeat_ack`. Códigos de fecho: `4000` op desconhecida, `4001` sem identify, `4002` intents inválidos, `4003` heartbeat em falta, `4008` ligações a mais, `4009` demasiado lento (retomar a partir do último `s`).

**Webhooks** (sessão do dono): `GET`/`PUT`/`DELETE /bots/:id/webhook` (`{url, intents?}`; só `https` para um anfitrião público, recusando endereços privados, loopback e de metadados também depois do DNS; a primeira resposta traz o `secret`, mostrado uma vez), `POST /bots/:id/webhook/secret` roda o segredo, `GET /bots/:id/deliveries` mostra as últimas 100 tentativas e `POST /bots/:id/test-event` envia um `ping`.

Cada entrega é um `POST` com `X-ZwoSocial-Event`, `X-ZwoSocial-Delivery`, `X-ZwoSocial-Timestamp` (segundos unix) e `X-ZwoSocial-Signature: sha256=<hex HMAC-SHA256(segredo, timestamp + "." + corpo)>`. Quem recebe valida a assinatura e recusa timestamps a mais de 5 minutos do seu relógio — é a proteção contra repetição (`bots.VerifySignature` em Go faz as duas coisas). Qualquer `2xx` em 10 s conta como entregue; redirecionamentos não são seguidos. Falhas repetem-se após 10 s, 30 s, 2 min, 10 min e 1 h; ao fim de 6 tentativas a entrega fica morta.

## Salas de hangout

Uma sala é um lugar numa conversa que fica aberto enquanto houver alguém lá dentro. As pessoas entram e saem sem tocar a ninguém, e toda a gente lá dentro envia áudio e vídeo. Pertence a uma conversa direta ou a um grupo, por isso "podes estar nela" é "estás na conversa" (mais a definição *quem pode ligar* da conversa e, numa conversa direta, nenhum bloqueio em qualquer sentido). O áudio e o vídeo são cifrados de ponta a ponta com uma chave que os telemóveis derivam dessa conversa, como nas chamadas.

- `POST /rooms` (`{chat_id}`) entra na sala da conversa e abre-a se não houver nenhuma; uma sala aberta por conversa.
- `GET /rooms` lista as salas abertas onde podes entrar, com `members` (quem está em cada uma, por ordem de chegada). Ficam de fora as salas de onde foste expulso e as conversas diretas com bloqueio.
- `POST /rooms/:id/join` entra numa sala pelo id; já lá estar conta como sucesso e não muda nada.
- `POST /rooms/:id/leave` sai (`204`); a sala acaba quando sai a última pessoa.
- `POST /rooms/:id/heartbeat` a cada 15 s com a sala no ecrã; `409 not_in_room` quando o servidor já te tirou, e a app deve sair do SFU.
- `POST /rooms/:id/lock` e `/unlock`: qualquer pessoa na sala. Uma sala trancada mantém quem já lá está e recusa quem chega.
- `DELETE /rooms/:id/members/:uid` expulsa alguém: quem abriu a sala, ou um admin ou moderador do grupo, estando lá dentro. Só um admin expulsa quem abriu. A pessoa sai do SFU e não pode voltar a essa sala.

As entradas devolvem `{room, url, sfu_room, token, identity, expires_at}`. `sfu_room` é `hangout-<id da sala>`, nunca a sala de uma chamada; o token vale 5 minutos, envia e recebe e nunca administra. Uma sala leva 8 pessoas.

Cada pessoa está numa sala de cada vez: entrar noutra tira-a da primeira. Quem passa 45 s sem heartbeat é tirado, uma sala sem ninguém acaba, e nenhuma fica aberta mais de 12 horas.

Erros: `404 no_room` (não existe, ou não podes entrar: a mesma resposta, para não confirmar nada), `409 room_locked`, `409 room_full`, `403 kicked`, `403 forbidden`, `409 not_in_room`, `503 rooms_disabled` (sem SFU configurado).

Os membros da conversa recebem por websocket `room.opened`, `room.joined`, `room.left` (com `user_id`, e `kicked: true` numa expulsão), `room.updated` (trancar) e `room.ended` (`room_id`). Todos trazem `chat_id`, e todos menos `room.ended` trazem a `room` como está agora, para a app substituir o que tem. Abrir uma sala não envia push.

## Conversas anónimas (#211, #513)

Conversas diretas e de grupo em que cada participante escolhe, ao entrar, aparecer com o nome ou como `Anónimo#N`. **Não são cifradas ponta a ponta** (`e2ee: false`): na cifra de grupo a chave de quem escreve está ligada à identidade, e uma app modificada desmascarava o alias. O servidor guarda quem é quem e nunca o envia para um alias, nem aos admins. As denúncias guardam o remetente real.

| Método | Caminho | Notas |
|---|---|---|
| `GET` | `/anon/conversations` | As conversas e convites de quem pede. Uma DM bloqueada por quem pede não aparece. |
| `POST` | `/anon/groups` | `{title, ttl_seconds?, anonymous}`. Quem cria é admin e recebe `invite_token`. |
| `POST` | `/anon/dms` | `{user_id, ttl_seconds?, anonymous}`. Qualquer pessoa pode começar uma; começar de novo devolve a mesma. 10 por hora. Quem recebe aparece com o nome: foi escolhido por quem começou. |
| `POST` | `/anon/join` | `{token, anonymous}`, o link de convite. `403 banned`. |
| `GET` | `/anon/conversations/:id` | Uma conversa. Um convite não mostra participantes. |
| `PATCH` | `/anon/conversations/:id` | `{title?, ttl_seconds?}`. Grupos: admins. DMs: qualquer lado, só a expiração. Vale para mensagens novas. |
| `POST` | `…/:id/invite-link` | Admins: link novo; o antigo deixa de funcionar. |
| `POST` | `…/:id/invite` | Admins: `{user_ids}`. Cada convidado escolhe nome ou alias no `accept`. |
| `POST` | `…/:id/accept` · `…/:id/decline` | `{anonymous}` no accept. |
| `POST` | `…/:id/leave` | Voltar depois é um lugar novo, nunca o alias antigo. |
| `POST` | `…/:id/reveal` | Só num sentido: quem pede passa a ser conhecido. Numa DM, quando os dois se revelam, devolve `{chat_id}` da conversa normal. |
| `POST` | `…/:id/block` | Só DMs. Em silêncio: o outro lado continua a enviar sem erro e nada chega. |
| `POST` | `…/:id/report` | `{reason, participant_id?, message_ids?}`. Guarda cópia das mensagens com o remetente real. |
| `POST` | `…/:id/participants/:pid/remove` | Admins: `{ban?}`. Não outros admins. |
| `GET` | `…/:id/messages?after=` | Da mais antiga, 200 por página. |
| `POST` | `…/:id/messages` | `{body?, media_id?}`. A mídia é imagem, vídeo ou áudio carregado por quem envia. 30 por minuto (`429`). |
| `POST` | `…/:id/read` | `{message_id}`. |
| `GET` | `/anon/messages/:mid/media` | Os bytes do anexo, sem dono e sem nome de ficheiro. |

Uma mensagem expira `ttl_seconds` (5 min a 24 h, 24 h por defeito) depois de enviada, pelo relógio do servidor. As leituras escondem-na logo e uma limpeza apaga-a a cada minuto; o ficheiro tem o mesmo prazo. Os participantes trazem `id`, `alias_no` e `anonymous`; `user_id`, `username`, `display_name` e `avatar_uri` só aparecem para quem é conhecido. As mensagens trazem `participant_id`, nunca um id de utilizador.

Websocket: `anon.message` (a mensagem), `anon.roster` (recarregar participantes), `anon.invited`, `anon.removed`, `anon.graduated` (`{conversation_id, chat_id}`). O push diz "New anonymous message", sem nome e sem texto.

## Atividade (#547)

Tudo o que chega por push e não é uma mensagem de conversa: respostas e menções, novidades dos canais que segue, lives, mesas de jogo, chamadas perdidas e o que acontece à conta. As respostas, as menções, os canais e as stories colaborativas chegam por push com `data.type = "activity"` e os ids abaixo, para o toque abrir onde aconteceu. Os tipos da tabela mantêm o `type` de push que sempre tiveram, porque as apps lançadas dependem dele, e levam o `activity_id` da entrada, para que abrir o push a marque como lida. A entrada fica registada mesmo com a categoria de push desligada; uma conversa silenciada não deixa nenhuma. As mensagens de conversa continuam só por push. As menções em grupos são encontradas pelo aparelho no texto decifrado e ficam nele: o servidor não as consegue ler.

| Método | Caminho | Notas |
|---|---|---|
| `GET` | `/activity?cursor=&limit=&kinds=&unread=` | Da mais recente, 30 por página (máx. 50). `cursor` é `0` na primeira página e depois o `next` da página anterior. Devolve `{items, unread, next}`. As apps já lançadas usam `before=<último id>` e nunca recebem `story_recap`. `kinds=a,b` (até 64) e `unread=1` filtram a lista, página a página; o `unread` da resposta continua a contar tudo. |
| `GET` | `/activity/unread` | `{unread}`. |
| `POST` | `/activity/read` | `{ids?: number[], all?: bool, kind?, chat_id?, story_id?, post_id?}`. `kind` marca todas as entradas desse tipo, numa só conversa com `chat_id`, sobre uma só story com `story_id` ou sobre um só post com `post_id`: a app envia `call_missed` quando as chamadas perdidas são vistas na lista de chamadas ou na conversa, e `story_reaction`, `story_comment`, `post_reaction` ou `post_comment` quando se abre quem reagiu ou os comentários. Só as entradas de quem pede. `204`. |
| `GET` | `/activity/rules` | `{rules: {<kind>: "quiet" \| "off"}}`: o que a pessoa escolheu receber menos. `quiet` fica na lista sem push, `off` nem é registado. Um tipo que não está lá chega por inteiro. |
| `PUT` | `/activity/rules` | `{kinds: string[], level: "all" \| "quiet" \| "off"}`, 64 tipos no máximo → o mesmo que o `GET`. Conta a partir daí. `new_login`, `credential_changed`, `app_expired` e `chat_no_contact` não se podem baixar: `400 invalid_rule`, e nada muda. Os interruptores de `/notifications/prefs` continuam a valer para o push. |
| `PUT` | `/channels/:id/notifications` | `{enabled}`. Se os posts e lives do canal chegam a quem pede. Ligado ao seguir; `409 not_following` caso contrário. Devolve o canal, com o campo `notifications` para quem segue. |

Uma entrada tem `id`, `kind` (`story_mention`, `story_reshared`, `story_reaction`, `story_comment`, `story_recap`, `story_comment_reply`, `story_comment_mention`, `post_reaction`, `post_comment`, `post_comment_reply`, `post_comment_mention`, `channel_comment_reply`, `channel_comment_mention`, `channel_post`, `channel_live` e, para as stories colaborativas, `story_collab_invite`, `story_collab_accepted`, `story_collab_declined`, `story_collab_contribution`, `story_collab_left`, `story_collab_removed`, `story_collab_ended`), `created_at`, `read`, `actor` (`{id, name, username, avatar_url}`, ou `null` quando é anónimo ou foi o próprio canal a publicar), `preview` (até 140 caracteres; o nome da story nos tipos colaborativos) e os que se aplicam de `story_id`, `story_comment_id`, `channel_id`, `channel_title`, `channel_avatar`, `post_id` (um post de um canal ou, nos tipos `post_`, um do perfil), `post_comment_id`, `channel_comment_id`, `live_id`, `collab_id`, `chat_id`, `chat_title` (o nome do grupo, só enquanto quem pede estiver nele), `conversation_id`, `table_id`, `detail`. Ninguém recebe entradas do que fez, e quem recebeu a resposta não é avisado outra vez da menção no mesmo comentário.

| `kind` | `type` do push | Traz |
|---|---|---|
| `live_started`, `live_invite`, `live_cohost_invite` | `live.started`, `live.invite`, `live.cohost_invite` | `live_id`, `chat_id` num grupo; `preview` é o título da live |
| `game_invite`, `game_request`, `game_accepted`, `game_wanted`, `game_wanted_anyone` | `play.invite`, `play.request`, `play.accepted`, `play.wanted`, `play.wanted_anyone` | `table_id` quando há mesa; `detail` é o jogo. `game_wanted_anyone` não tem `actor`: um desconhecido nunca é nomeado |
| `call_missed` | `call.missed` | `chat_id`; `detail` é `voice` ou `video` |
| `chat_accepted` | `chat.accepted` | `chat_id`. Sem push para quem está ligado |
| `chat_no_contact` | `chat.no_contact` | `chat_id`, sem `actor` |
| `anon_invite` | `anon.invite` | `conversation_id`; `preview` é o nome do grupo. Sem `actor`: nunca diz quem convidou |
| `story_collab_expiring` | `story.collab_expiring` | `collab_id` |
| `app_event`, `app_expired` | `activity` | Sem `actor`. `detail` é JSON, `{app, name, event?, where?, url?}`, e `preview` o que aconteceu. Ver [Apps ligadas](#apps-ligadas-337) |
| `new_login` | `new_login` | `preview` é o aparelho |
| `credential_changed` | `credential_changed` | `detail`: `pin_set`, `pin_changed`, `pin_removed`, `pin_reset`, `email_verified`, `email_removed`, `phone_changed`, `session_revoked`, `sessions_revoked`, `new_login_rejected` |

**Uma entrada para muitas pessoas.** `story_reaction` e `story_comment` são uma entrada por story, e `post_reaction` e `post_comment` uma por post, reajam ou comentem quantas pessoas for, para a app dizer "Ana e mais 30 pessoas reagiram à tua story". Além dos campos acima trazem:

- `people`: quantas pessoas estão nela (`1` em qualquer outro tipo). Quem reage duas vezes, ou comenta cinco, conta uma. Quem comenta como anónimo conta e nunca é nomeado: não está em `actors`, e `actor` é `null` quando foi o último.
- `actors`: até três dessas pessoas, da mais recente para a mais antiga. `actor` é a mais recente.
- `emojis`: `[{emoji, count}]`, do mais usado para o menos, em `story_reaction` e `post_reaction`. `detail` tem o que `actor` deixou.
- `preview`: o comentário mais recente, em `story_comment` e `post_comment`.
- `seq`: o lugar da entrada na lista; uma novidade leva-a ao topo. Uma novidade depois de lida volta a pô-la por ler. Trocar de emoji não é novidade, nem retirar a reação ou apagar um comentário: isso só corrige a entrada, que desaparece com a última pessoa.

Os pushes (`data.type = "activity"`) também vão agrupados. O primeiro sai logo; depois a story, ou o post, fica em silêncio 3 minutos, a seguir 10, 30 e 60, e um só push no fim conta tudo o que chegou entretanto, a não ser que a entrada já tenha sido lida. Cada um substitui o anterior no telemóvel (`collapse_key` e `tag` no Android, `apns-collapse-id` no iPhone), por isso há uma notificação por story ou post e por tipo, e não uma por pessoa.

`story_recap` é como correram as stories de quem pede, quando todas acabaram (ou uma vez por dia para quem tem sempre alguma no ar). Chega já lida e nunca gera push. `detail` é JSON, `{stories, views, reactions, comments, emojis}`, e `actor` é quem mais reagiu. Stories com menos de 3 visualizações e mais nada não deixam nenhuma.

Stories colaborativas (#654): o convite vai para cada convidado, a aceitação para o dono, a recusa ou a saída para o dono, uma parte nova para o dono e para quem aceitou (nunca para quem a publicou), a remoção para quem foi removido, o fim para quem aceitou. Recusas, saídas e fins não geram push. Os pushes de partes novas da mesma story são agrupados: no máximo um por pessoa a cada 3 minutos, com "N pessoas acrescentaram" quando foi mais do que uma. Quem aceitou e ainda não acrescentou recebe um push (`type: story.collab_expiring`, `collab_id`, `collab_title`) 2 horas antes de a story terminar. Os pushes são escritos no idioma que a app enviou com o token (`locale` em `PUT /notifications/devices`), em inglês quando não enviou nenhum.

Websocket: `activity.new` com `{item}`, para quem a recebe; uma entrada partilhada volta a chegar com o mesmo `id` quando entra mais alguém. `activity.changed` com `{item}` corrige uma entrada sem trazer novidade, e `people: 0` quer dizer que desapareceu. `story.collab` com `{collab_id, event}` (`invited`, `accepted`, `removed`, `contribution`, `ended`) para todos na story, convites incluídos, e para quem acabou de ser removido.

## Modos de live e lugares (#575)

`POST /lives` aceita `mode`, `seats` e `seat_policy`, todos opcionais; cada live devolve-os.

- `mode`: `solo` (padrão; o anfitrião com até 3 convidados a partilhar o ecrã), `guests` (o anfitrião no ecrã e uma coluna de até 8 lugares) `voice` (#576: só áudio, até 11 lugares redondos) ou `screen` (#577: o anfitrião partilha o ecrã com a câmara por cima, até 3 lugares de convidados; na app só em Android).
- `seats`: pessoas no palco além dos anfitriões, de `1` ao máximo do modo; por omissão o máximo (8 para `voice`).

Numa live `voice`, cada token de quem publica e cada permissão de palco só deixa publicar o microfone (`canPublishSources: ["microphone"]`), por isso é o próprio SFU que recusa uma câmara ou um ecrã partilhado.
- `seat_policy`: `request` (padrão — `POST /lives/:id/stage/request` pede e um moderador aceita com `POST /lives/:id/stage/:uid`), `free` (o pedido ocupa logo um lugar livre) ou `invite` (`403 forbidden`; só os moderadores chamam pessoas). Os moderadores mudam-na a meio com `PATCH /lives/:id/settings {"seat_policy"}`, anunciado como `live.settings`.

Quem sobe ao palco fica com o lugar livre mais baixo até sair, para a disposição não mudar; os membros trazem `seat` e `hearts`, e os eventos `live.stage` trazem `seat`. Sem lugares é `409 seats_full` e o pedido fica como estava. `POST /lives/:id/hearts {"n", "to"?}` com `to` igual a um convidado sentado conta os corações para a live e para esse convidado, e a sala recebe `live.seat_hearts {user_id, hearts}`.

### Quando os anfitriões desaparecem

Uma live termina quando um anfitrião a termina, ou dois minutos depois de o último sair da sala. O telemóvel não é consultado: um que foi abaixo ou foi fechado não pode responder. A cada 15 segundos o servidor pergunta ao SFU quem está na sala (`RoomService/ListParticipants`), por isso funciona com todas as versões da app. Voltar dentro dos dois minutos mantém a live; um SFU que não responde não conta como ausência. Quem viu a live começar recebe `live.ended`, anfitrião incluído. O varrimento ao fim de seis horas fica para um servidor sem SFU.

### Quem está a ver

As lives e as respostas de entrada trazem `host_avatar`, as pessoas no palco e os comentários trazem `avatar_url`, e a resposta de entrada traz `watchers`: até 3 `{user_id, name, avatar_url}`, as caras no topo do ecrã. Quando alguém entra, a sala recebe `live.joined {viewer, first}` (`first` é falso para quem está a voltar) e, quando sai, `live.left {user_id}`. Numa live de grupo todos ficam a saber. Em qualquer outra quem assiste não se conhece, por isso só os anfitriões e moderadores recebem nomes; os restantes veem o número. A foto segue a privacidade escolhida pela pessoa.

### Avisar que há uma live

Um push da categoria `lives`, um interruptor em `GET`/`PATCH /notifications/prefs` (`lives`), ligado por omissão. Os dados são `{type, live_id, host_name}` e tocar nele abre a live.

| `type` | Enviado a |
|---|---|
| `live.started` | O grupo, ou os contactos do anfitrião numa live em Stories. Não se repete quando o mesmo anfitrião recomeça no mesmo sítio em menos de 10 minutos |
| `live.cohost_invite` | A pessoa convidada a apresentá-la em conjunto |
| `live.invite` | As pessoas que um anfitrião convida, uma vez por live, e só contactos seus ou membros do grupo da live |

Quem silenciou a conversa, ou está bloqueado num dos sentidos, fica de fora. As lives de um canal chegam aos seguidores pela atividade (`PUT /channels/:id/notifications`), com o mesmo interruptor.

## Mesas de jogo

Até 6 pessoas numa mesa com voz e vídeo, a jogar `uno` (Maka, 2 a 4; o id é mais antigo do que o nome e as apps lançadas dependem dele), `burro` (2 a 6), `sueca` (4), `ludo` (2 a 4), `irrites` (Não te irrites, 2 a 4), `life` (Kota, 2 a 6), `chess`, `checkers` ou `connect4` (jogam duas, as outras veem). [Como se joga cada um](../features/games.md). Tudo fica em `/play` e precisa de sessão. O servidor guarda o jogo inteiro e decide cada jogada: cada pessoa recebe só o que pode ver (`match.view`), por isso as cartas dos outros nunca chegam a um telemóvel.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/play/games` | `{games}`: os ids que este servidor oferece. A app mostra só os que conhece. `burro`, `sueca`, `ludo`, `irrites` e `life` ficam de fora enquanto `PLAY_NEW_GAMES` estiver desligado, porque as apps lançadas antes deles não os sabem desenhar |
| GET | `/play/home` | Jogos com quantos jogam e esperam, mesas abertas, definições, e `current` quando há um lugar a que voltar |
| PATCH | `/play/settings` | `notify_friends`, `notify_anyone`, `strangers_ok`, `ranking` (quem me vê nos rankings: `friends`, `everyone` ou `nobody`) |
| GET | `/play/ranking/:game?scope=friends\|everyone` | `{game, scope, people, me?, total, shown}`, do melhor para o pior, até 100. Ver Ranking abaixo |
| PUT, DELETE | `/play/favorites/:game` | Ser avisado quando alguém quer este jogo |
| POST | `/play/match` `{game}` | Procurar um desconhecido: `{table_id?, waiting}`. Repete-se de poucos em poucos segundos; uma procura com 20 s cai. Um jogo numa página (`web:<id>`, com `build` opcional) responde logo com uma mesa: ver Desconhecidos |
| DELETE | `/play/match` | Parar de procurar |
| POST | `/play/tables` `{game, access, chat_id?}` | Abrir uma mesa. A que se abre numa conversa é da conversa: ver abaixo |
| GET, PATCH | `/play/tables/:id` | A mesa; o anfitrião muda `game`, `access`, `options` ou `seats` entre jogos. `options` é do jogo: `{"hand": 3 a 8}` no `burro`, as cartas dadas a cada um, `{"short", "points"}` na `sueca` e `{"short", "blocks"}` no `ludo`. `seats` são os ids de toda a gente à mesa, pela ordem em que se sentam |
| GET | `/play/tables/:id/card` | A mesa vista de fora (um estado, um link). `can` é `in`, `join`, `ask`, `pending`, `declined`, `full`, `friends_only` ou `closed` |
| POST | `/play/tables/:id/join` | `{table}` quando se senta, `{requested: true}` quando o anfitrião tem de responder |
| POST | `/play/tables/:id/requests/:uid` `{accept}` | A resposta do anfitrião |
| POST | `/play/tables/:id/invite` `{user_ids}` | Até 30 amigos. Os convites são a pessoas: um `chat_id` responde `400 invalid_request` |
| GET | `/play/tables/:id/wire` | De um jogo que corre numa página: por onde vão as jogadas, LiveKit `{url, token, room, seat}`, ou `{place, seat}` numa chamada ou num direto |
| PUT | `/play/tables/:id/seat` `{play, to?}` | Do mesmo: jogar, só ver, ou dar o lugar a alguém |
| PUT | `/play/tables/:id/players` `{players}` | Quem joga a partir de agora, de entre quem está à mesa: tantas pessoas quantas o jogo leva. Vazio, quem chegar primeiro. Só quem manda na mesa, e não a meio de uma partida |
| POST | `/play/tables/:id/start`, `/move`, `/react`, `/leave` | Sair a meio de um jogo é perdê-lo, menos na Sueca, em que a mesa acaba a mão por quem saiu |
| POST | `/play/tables/:id/heartbeat` | De 15 em 15 s, responde `{version}`; 45 s de silêncio perdem o lugar |
| GET | `/play/tables/:id/media` | LiveKit `{url, token, publish}` |
| PUT | `/play/tables/:id/people/:uid/media` `{on}` | Deixar alguém ser visto e ouvido, ou parar |
| DELETE | `/play/tables/:id/people/:uid` | O anfitrião tira alguém, que não pode voltar |
| POST | `/play/tables/:id/report` `{user_id, reason, note?}` | `nudity`, `abuse`, `minor`, `cheating`, `spam` ou `other` |
| GET, POST | `/play/places/:kind/:id` `{game, players?}` | O jogo de uma chamada (`kind` `call`, `id` a conversa) ou de um direto (`live`): `{kind, id, can_run, can_sit, table}`. O POST abre um, ou responde com o que já está aberto. Com `players` só essas pessoas têm lugar, e quem o pede tem de ser uma delas; as outras veem |
| DELETE | `/play/tables/:id` | Fechar para todos o jogo de uma chamada ou de um direto |
| GET, POST | `/play/chats/:id` `{game, players?}` | As mesas abertas numa conversa, `{tables}`. O POST senta na mesa desse jogo, ou abre uma, e responde a mesa com `opened`: true quando a abriu agora, que é quando a app manda uma mensagem `game` à conversa |
| GET | `/play/chats/:id/voice` | `{url, token, publish}` da voz de um jogo que corre nas mensagens de uma conversa (bowling, Verdade ou mentira), para quem está nela. Só som, cifrado até ao servidor e não de ponta a ponta. `404` com um bloqueio numa conversa direta, `503 media_disabled` sem LiveKit |
| POST | `/play/founders/helio` `{white, moves}` | Uma partida de xadrez contra o Hélio. `moves` é a partida toda, em `e2e4`. Responde `{moves, match, thought_ms}`, já com a jogada dele se era a vez dele. Nada fica guardado nem conta para o ranking. `400` se a partida não é possível, `503 founder_away` sem Stockfish. `founders` em `/play/home` diz se há |

`access` é `friends` (os contactos do anfitrião e quem for convidado), `ask` (qualquer pessoa pode pedir) ou `open` (qualquer pessoa se senta). Um estado leva uma mesa como autocolante `play`: `{"type": "play", "table_id", "game"}`.

**Ranking.** Cada jogo tem os seus pontos, a partir de 1000, que só mudam quando uma partida acaba no servidor e na mesma transação. São Elo, com 32 em jogo no máximo: quem ganha é comparado com cada um dos outros, e na Sueca cada pessoa do par que ganhou com cada uma do outro, por isso ganhar sempre à mesma pessoa mais fraca vale cada vez menos. Quem sai a meio perde, também no Maka quando os outros continuam. Uma partida que acaba antes de todos jogarem não conta. `people` e `me` levam `place`, `points`, `played`, `won`, `drawn`, `streak` e `best_streak`; `me` só existe depois da primeira partida que contou. Amigos são as pessoas com uma conversa direta aceite, e veem-se uns aos outros, salvo quem escolheu `nobody`; na lista de todos só está quem escolheu `everyone`. Um bloqueio esconde os dois lados. O bowling não tem ranking: joga-se em mensagens cifradas e o servidor nunca sabe a pontuação. Um estado leva o lugar de alguém como autocolante `rank`, com os números de quando foi partilhado: `{"type": "rank", "game", "look": "place"\|"points"\|"streak", "scope", "place", "points", "played", "won", "streak"}`.

**Numa chamada ou num direto.** A mesa pertence ao sítio: uma de cada vez, sem sala de media própria, porque as pessoas já se veem e ouvem ali. Ninguém é convidado para ela. Numa chamada qualquer pessoa presente escolhe, começa e fecha o jogo, e senta-se quando ele abre, até seis; as outras veem. Num direto só o anfitrião e os co-anfitriões o fazem (`can_run`), joga quem está em palco (`can_sit`), e quem assiste recebe a mesa vista de fora: sem mãos, sem jogadas possíveis e só com as fotos públicas. Desligar ou sair do palco perde o lugar no heartbeat seguinte. Toda a gente no sítio recebe `play.place {kind, place_id, table_id, table}`; `table` a null quer dizer que o jogo fechou. Nestas mesas, convidar e tirar pessoas responde `403 forbidden`, mudar o `access` responde `400 invalid_request` e `media` responde `503 media_disabled`.

**Numa conversa.** Um jogo enviado pelos anexos é uma mensagem `game`, cifrada como as outras: `{"kind": "game", "game", "name", "tagline", "color", "icon"}`. É um convite e não uma mesa, por isso volta a funcionar na semana seguinte.

Uma mesa aberta numa conversa com `access` `friends` é dessa conversa. Os membros sentam-se sem pedir; quem é de fora tem de ser convidado, incluindo os amigos do anfitrião, que recebem `friends_only` e não a veem no início. Os membros que estão ligados recebem `play.home` quando ela abre e quando fecha, sem `play.invite` e sem push: o aviso é a mensagem. Quando o anfitrião muda `access` para `ask` ou `open`, passa a ser uma mesa como as outras. As mesas e os cartões levam `from_chat`, para todos, e `chat_id`, só para os membros dessa conversa.

**Jogos que correm numa página (#770).** O `game` é `web:<id>` e as mesas trazem `web` `{id, build, name, seats}`: jogam até 8, estão até 16 à mesa, ela nunca sai do `lobby`, e nada do que se passa no jogo vem aqui. Com `?web=1` em `home`, `chats/:id`, `places/:kind/:id`, `tables/:id` e `card` uma app diz que os sabe desenhar; sem isso ficam de fora, ou respondem `404`. O `join` aceita `{watch}`. Quem está fora da mesa recebe `play.web.invite`, `play.web.answer` e `play.web.place` em vez dos nomes de baixo. `409 old_build` é uma mesa que começou com uma versão que já não há. `build` no `POST` é uma versão em teste: `web` traz então `channel` e `by`, `can` é `testing` para quem não está no teste, e essa pessoa recebe `403 test_only`. [Como vão as jogadas](../../tech/creators.md#6-rooms).

**Desconhecidos.** `POST /play/match` responde `403 consent_required` até `strangers_ok` estar ligado, o que a app só envia depois de a pessoa dizer que tem 18 anos e aceitar as regras. Dois desconhecidos começam com câmara e microfone desligados, e nada é publicado sem os dois concordarem. Os mesmos dois não voltam a ser juntos durante 30 minutos, e nunca se um bloqueou o outro. A voz e o vídeo da mesa não têm encriptação de ponta a ponta, e a app diz isso.

Num jogo que corre numa página não há fila. A primeira pessoa fica sozinha a uma mesa com `origin: "match"`, com o jogo aberto, e as seguintes vão para lá enquanto houver lugar, na mesma versão do jogo. Mais ninguém entra, nem com o endereço da mesa, e ninguém convida. Não há voz. Quem se levanta não volta a ser junto às mesmas pessoas durante 2 minutos. Um jogo a sós ou em teste responde `400 invalid_request`.

**Jogadas.** `{"type": "play", "card", "color"?, "more"?}`, `draw`, `pass`, `uno` (dizer Maka) e `catch` no Maka, em que `more` são os ids das cartas iguais a `card` que vão com ela, por ordem: a primeira tem de servir, a última diz a cor, e o que fazem soma-se (`sets` na vista diz que o servidor o aceita, e `event.cards` quais foram); `{"type": "move", "from", "to", "promo"?}` no xadrez, `{"type": "move", "path"}` nas damas e `{"type": "drop", "col"}` no 4 em linha. Estes quatro podem também dizer a vez a que dizem respeito: `ply` é `plies` na vista dos jogos a dois e `event.seq` na do Maka. Com ela, uma jogada repetida conta uma vez e recebe a mesma resposta, e a de uma vez que já passou recebe `stale_move`; sem ela, como a mandam as versões antigas da app, nada muda. O Burro aceita `{"type": "play", "card", "ply"}`, `{"type": "draw", "ply"}` e `{"type": "give", "to": "left" ou "right", "ply"}`, em que `ply` é a vez a que a jogada diz respeito, como vem na vista: repetida, conta uma vez. A Sueca aceita `{"type": "play", "card", "ply"}`, `{"type": "next", "ply"}` para passar à mão seguinte e `{"type": "back"}` para retomar as cartas que a mesa joga por alguém. O Ludo aceita `{"type": "roll", "ply"}` e `{"type": "move", "piece", "ply"}`. O `irrites` aceita `{"type": "roll", "ply"}` e `{"type": "move", "piece", "n", "ply"}`, uma de `match.view.moves`. O `life` aceita `{"type": "spin"}`, cujo número o servidor sorteia, `{"type": "choose", "option"}` com uma de `match.view.options`, e `{"type": "repay"}`, 50 de volta ao banco antes de girar; ali uma vez dura 30 s, e depois o servidor joga pelo mais seguro. Os jogos a dois aceitam também `resign`, e o xadrez e as damas `draw_offer`, `draw_accept` e `draw_decline`. Uma vez dura 25 s no Maka (depois o servidor tira uma carta e passa) e no Burro (depois joga a carta mais baixa), 20 s no Ludo e no `irrites` (depois lança e mexe a melhor peça) e 30 s na Sueca (depois joga a carta que menos dá) e no 4 em linha; o xadrez dá 10 minutos a cada lado e as damas 8.

**Partidas a pares.** `match.winner` é uma das pessoas que ganharam e `match.winners` são todas. Uma partida de Sueca a que falta alguém espera: a mesa volta a `lobby` com `match` presente e sem `over`, `start` responde `409 not_enough_players` e a partida continua sozinha quando houver quatro pessoas. `POST /play/match` responde `400 invalid_request` a um jogo que precise de mais de duas.

**Eventos.** `play.table {table}` depois de cada mudança (uma `version` mais baixa do que a do ecrã é antiga), `play.reaction`, `play.invite`, `play.answer`, `play.closed`, `play.matched`, `play.home` e `play.wanted`. Os tipos de push são `play.invite`, `play.request`, `play.accepted`, `play.wanted` e `play.wanted_anyone`; o último nunca diz o nome do desconhecido. Os favoritos avisam cada pessoa no máximo uma vez por hora, e uma mesa avisa no máximo 30.

Erros: `404 no_table`, `not_at_table`; `400 invalid_request`, `unknown_game`; `403 forbidden`, `friends_only`, `declined`, `consent_required`; `409 table_full`, `not_enough_players`, `game_running`, `no_game_running`, `not_your_turn`, `game_over`, `stale_move` (para uma vez que já passou); `422 illegal_move`; `503 media_disabled`.

## Escolher o que notifica

`GET /notifications/prefs` responde com um interruptor por categoria (`messages`, `groups`, `calls`, `stories`, `lives`, `channels`, `games`) e, em `only`, as que foram limitadas a algumas pessoas, grupos, canais ou jogos. Uma categoria que não está em `only` notifica de toda a gente. O `PATCH` aceita qualquer dos interruptores e deixa as listas como estão, por isso uma app mais antiga que desligue e volte a ligar não perde nada.

`PUT /notifications/only/:category` `{chosen: [{kind, id}]}` substitui uma lista e responde com as preferências. Uma lista com alguma coisa liga a categoria; uma lista vazia volta a toda a gente e não mexe no interruptor.

| Categoria | `kind` que aceita |
|---|---|
| `messages`, `stories` | `person` |
| `groups` | `group` |
| `calls` | `person`, `group` |
| `lives` | `person` (um anfitrião, ou quem convida), `group`, `channel` |
| `channels` | `channel` |
| `games` | `game`, pelos ids de `/play/games` |

No máximo 200 por lista. Os erros são `400 invalid_category`, `invalid_source` e `too_many_chosen`. Na resposta, cada um traz também `name`, `username` e `avatar`, com a mesma regra da foto que vale em todo o lado; faltam quando já não existe, ou quando é um grupo de que a pessoa saiu. Continua na lista na mesma: se desaparecesse com o grupo, a categoria passava a notificar de toda a gente.

De onde vem um push segue com ele desde o módulo que o envia até ao das notificações (`internal/platform/pushfrom`), que o retira antes de o push entrar na fila, por isso nem a Google nem a Apple o veem. Um push que não diz de quem vem, como uma mensagem anónima, não sai numa categoria limitada: não é de ninguém que tenha sido escolhido, e dizê-lo revelaria quem foi. Os avisos de segurança (`security`) e um período sem contacto saem sempre.

Só a notificação fica retida. A mensagem, a chamada com a app aberta e a entrada na Atividade chegam como antes. A app aplica as mesmas escolhas ao que anuncia por si: o aviso de mensagem, e os convites para uma mesa ou para uma live. O `live.invite` traz `by_id` para isso.

## Entrega de push nos iPhones (#477, #478, #479)

Todos os tokens de iPhone passam pelo serviço de push do Expo. O que o servidor faz:

- **Ações (#478).** Os pushes de mensagens e grupos levam `categoryId: "yo.message"`, a categoria que a app regista no arranque, e por isso a notificação oferece Responder e Marcar como lida. Levam também `mutableContent`, que deixa uma extensão de serviço de notificações reescrever a notificação (ainda não existe nenhuma).
- **Texto (#477).** Uma mensagem cifrada chega ao servidor sem texto. Um iPhone não tem tarefa em segundo plano que o preencha, por isso, nos dispositivos registados como `ios`, o servidor envia a linha genérica `New message` em vez de nada; o Android mantém o alerta vazio porque é a app que escreve o verdadeiro. Um chat silenciado, com push silencioso, não recebe a linha. O texto decifrado vem de uma extensão de serviço de notificações (`mobile/targets/notification-service/`, em Swift): abre o texto cifrado com uma cópia das chaves que a app guarda num grupo do keychain partilhado com ela (`mobile/data/push-keys.ts`), legível depois do primeiro desbloqueio e que nunca sai do aparelho, porque a extensão corre com o telemóvel bloqueado. Os chats bloqueados têm uma marca em vez do texto, os silenciados ficam como estão e o que não conseguir abrir fica com a linha genérica. Terminar a sessão apaga a cópia. As duas partilham um grupo de keychain, `app.yo.messenger.push` (`keychain-access-groups` no `app.json` e na configuração da extensão), e não um app group: um grupo de keychain não precisa de nada no portal da Apple, enquanto um app group só o titular de uma conta Apple individual o pode criar. Em execução o nome começa pelo id da equipa, por isso `PUSH_ACCESS_GROUP` e o código Swift mudam com `ios.appleTeamId`. O grupo da própria app fica em primeiro na lista dela, porque os itens novos do keychain vão para o primeiro. Se um build falhar na assinatura da extensão, compile com `IOS_NOTIFICATION_EXTENSION=0` (`mobile/app.config.js`): sem extensão e sem grupo partilhado, e os iPhones mostram a linha genérica.
- **Tickets e recibos (#479).** Um ticket só diz que o Expo aceitou o push. O servidor guarda cada ticket aceite e, 15 minutos ou mais depois, pede os recibos a `getReceipts` em lotes de 300 (de 5 em 5 minutos, em memória, por isso um reinício esquece o que estava pendente). Os erros ficam no `journalctl -u yo-api` com o código. Só `DeviceNotRegistered` remove um token. `InvalidCredentials` quer dizer que as credenciais APNs/FCM na EAS estão erradas, não que o telemóvel desapareceu, por isso regista-se como erro e o token fica.

## Renovar a sessão

`POST /auth/refresh` `{refresh_token}` devolve um par novo, e cada refresh token serve uma vez. Se a resposta se perder pelo caminho, o telemóvel fica com o antigo e volta a enviá-lo: enquanto nada tiver sido feito com a sessão pela qual foi trocado, o servidor dá tokens novos. Se essa sessão foi usada, há outra pessoa com uma cópia, e a sessão inteira é revogada. `401 invalid_refresh` quer dizer que a sessão acabou de vez, e é a única resposta que a app entende assim: termina a sessão, di-lo à pessoa e mantém as mensagens guardadas no telemóvel.

## Sessões revogadas e o socket em tempo real (#590)

Revogar uma sessão (`DELETE /auth/sessions/:id`, terminar as outras, «não fui eu», repor o PIN, mudar de número ou sair) mata a família de refresh e o token de acesso do aparelho é recusado de imediato: cada pedido HTTP autenticado consulta a sessão activa, e uma sessão em falta responde `401 session_revoked`. O hub regista o aparelho de cada WebSocket: depois de uma revogação o servidor vê que aparelhos ainda têm sessão e fecha os sockets dos restantes com o código `4001` (`session_revoked`), e `GET /ws` recusa um aparelho sem sessão (`401 session_revoked`). Se a consulta da sessão falhar, HTTP e o handshake do WebSocket recusam o pedido (`503 session_unavailable`).

`POST /auth/pin/verify` tem um limite por endereço de 20 pedidos em 10 minutos, à frente do bloqueio por conta, contra tentativas repartidas por várias contas.

## Quem pode ver uma foto de perfil (#626)

Uma só regra para todos os sítios onde se devolve uma foto (`internal/platform/contacts`): `everyone` é visível a qualquer pessoa, `nobody` só a si, e `contacts` a quem partilha consigo uma conversa **ativa**, direta ou de grupo, sem bloqueio em nenhum dos sentidos. Uma conversa pendente ou bloqueada não conta. Aplica-se ao perfil público e à pesquisa, à lista de conversas, aos membros do grupo, ao remetente das mensagens, à atividade e ao ficheiro de media (`CanRead`), por isso a foto nunca aparece num ecrã e falta noutro. Um evento em direto enviado a várias pessoas (mensagem nova) leva só as fotos `everyone`. Ainda por cobrir: gestores de canais, posts e stories, que continuam a devolver a foto sem a regra.

## Chamadas no iPhone com a app fechada (#402)

`PUT /notifications/voip-token` `{token}` guarda o token PushKit do aparelho que chama (`400 invalid_token` para algo que não é um token). Não precisa de um token de push antes: um iPhone cujo dono recusou as notificações toca na mesma (#810). A última sessão iniciada num telemóvel tira o token a qualquer outra. Numa chamada a tocar o servidor envia um push VoIP à APNs por cada iPhone que tenha um (variáveis `APNS_*` em `server/.env.example`), com `type`, `chat_id`, `caller_id`, `caller_name` e `mode`; quando quem liga desiste segue um push `call.ended`. Esses iPhones não recebem banner da chamada, e o `call.incoming` do websocket leva `voip: "1"`, só quando o servidor tem a chave da Apple.

Estar ligado não dispensa ninguém do push (#810): um socket aberto não diz quem está do outro lado, por isso todos os aparelhos recebem a chamada. Um iPhone que o CallKit não conseguiu tocar (sem chave, Apple em baixo depois de duas tentativas, token morto) recebe um banner com som, e com a app aberta toca lá dentro. O toque e a chamada perdida têm a mesma chave de colapso, `call-<chat_id>`, por isso um toma o lugar do outro.

## Chamadas recusadas, perdidas e terminadas

Pelo websocket, todos com `{type, chat_id}`:

- `call.declined` vai para quem liga quando todos os que chamou disseram que não (`POST /chats/:id/call/decline`), para o telemóvel parar logo de chamar. Não é enviado enquanto alguém ainda está a ser chamado, nem quando já há duas pessoas a falar.
- `call.ended` vai para os telemóveis ainda a tocar quando a chamada acaba, e para quem a recusou ou saiu antes, cuja conversa ainda oferece entrar. Um Android com a app fechada recebe-o num push silencioso só com dados, com a chave de colapso do toque, para substituir um toque que ainda não tenha sido entregue.
- `call.left` `{chat_id, user_id}` vai para quem continua quando alguém desliga, ou está fora da sala há 45 segundos. O SFU só diz que a pessoa não está lá, e isso é também o que se vê quando a ligação cai: sem este evento, a app espera 30 segundos por ela. A resposta do token traz `tells_left: true` quando o servidor o envia.

Quando uma chamada acaba sem ninguém ter atendido, quem ainda estava a ser chamado recebe um push: o nome de quem ligou, "Chamada perdida" ou "Videochamada perdida" na sua língua, categoria `calls`, dados `type: "call.missed"` e `chat_id`. Tocar nele abre a conversa.

## Cópia das chaves com PIN

Tudo em `/api`, com sessão iniciada. Valores binários em base64url. Ver
[encriptação](../security/encryption.md#cópia-das-chaves-com-pin). Sem
`KEY_BACKUP_SECRET` todas as rotas respondem `503 backup_unavailable`.

| Método | Caminho | Corpo | Resposta |
|---|---|---|---|
| GET | `/keybackup` | | `{exists, has_blob, salt, kdf, attempts_left, locked_until?, updated_at?}` |
| POST | `/keybackup` | `{salt, kdf, auth_key, write_token}` | `{server_key}`; o primeiro setup é permitido; substituir uma cópia existente pede `X-Account-Pin` quando a conta tem PIN |
| PUT | `/keybackup/blob` | `{write_token, blob}` | `204`; `403 bad_token` com outro token |
| POST | `/keybackup/unlock` | `{auth_key}` | `{server_key, blob}`; `403 wrong_pin` / `429 locked` com `{attempts_left, locked_until?}`; `410 backup_wiped` depois da última; 60 por hora por IP |
| DELETE | `/keybackup` | | `204`; pede `X-Account-Pin` quando a conta tem PIN |

## Conversas importadas do WhatsApp (#771)

Tudo em `/api`, com sessão iniciada, e sempre só sobre as importações da própria
conta. O telemóvel sela tudo antes de enviar; ver
[encriptação](../security/encryption.md#conversas-importadas-do-whatsapp).
`IMPORTS_MAX_BYTES` é o espaço de cada conta, texto e ficheiros juntos (1 GiB por
omissão). Com `0`, as rotas que guardam respondem `503 imports_unavailable` e as
importações ficam no telemóvel.

| Método | Caminho | Corpo | Resposta |
|---|---|---|---|
| GET | `/imports` | | `{imports: [{id, meta, parts, files, bytes, complete, created_at, updated_at}], used_bytes, max_bytes}` |
| PUT | `/imports/:id` | `{meta, complete}` | `204`; `:id` é um UUID escolhido pelo telemóvel, `meta` é base64url, até 128 KiB. Cria a importação ou troca-lhe o cabeçalho. `409 too_many_imports` a partir de 200 |
| GET | `/imports/:id/parts/:seq` | | `{data}` |
| PUT | `/imports/:id/parts/:seq` | `{data}` | `204`; base64url, até 700 KiB, até 5000 partes. A mesma parte outra vez substitui a anterior. `413 imports_full` |
| POST | `/imports/:id/files` | `{media_ids}` | `204`; liga à importação ficheiros já carregados por esta conta, para durarem tanto como ela. `413 imports_full` |
| DELETE | `/imports/:id` | | `204`; as partes e os ficheiros também são apagados |

Uma importação de outra pessoa, tal como uma que não existe, é `404 import_not_found`.

**Perguntar às outras pessoas.** O pedido é uma mensagem do tipo `import_request`,
enviada com `POST /chats/:id/messages` e cifrada como as outras. Um a cada 3
segundos e 20 por hora (`429`); `403` na conversa consigo próprio ou numa ainda não
aceite. No histórico traz `import_answers: {ours, not_ours, mine?}`. Numa conversa a
dois responde a outra pessoa. Num grupo respondem apenas os admins (os moderadores
não), e basta um sim; um admin que importa não envia pedido.

| Método | Caminho | Corpo | Resposta |
|---|---|---|---|
| PUT | `/chats/:id/messages/:message_id/import-answer` | `{ours: true \| false}` | `{ours, not_ours, mine}`; responder outra vez substitui a resposta. `403 own_import_request` para quem pediu, `403 import_answer_admins_only` num grupo para quem não é admin |
| GET | `/import-requests` | | `{requests: [{chat_id, message_id, ours, not_ours}]}`: os próprios pedidos e o estado de cada um |

Todos na conversa recebem o evento WebSocket `import.answered`
`{message_id, user_id, is_ours, ours, not_ours}`; quem pediu recebe uma notificação
quando não está ligado.

## Termos de Utilização

`POST /terms/accept` `{version}` regista na conta que aceitou uma versão dos [Termos de Utilização](../security/terms-of-use.md): `204`. A versão é a data em que entrou em vigor (`2026-12-26`). Uma que nunca foi publicada dá `400 unknown_version`. Aceitar a mesma outra vez mantém a primeira data. O registo desaparece com a conta.

A app pede-o antes do registo, por isso envia isto quando já há sessão, e volta a tentar no arranque seguinte se falhar. Nenhuma outra rota recusa alguém por não ter aceitado: o pedido é feito pela app.

**Alterar os termos:** edite `mobile/data/terms/{pt,en}.ts`, ponha a nova data em `TERMS_VERSION` (`mobile/data/terms/model.ts`) e acrescente-a a `versions` em `server/internal/modules/terms/model.go`, corra `bun scripts/terms.mjs` em `mobile/` para escrever as páginas em `docs/`, e publique o servidor antes da app. A app volta a pedir a todas as pessoas no arranque seguinte. Numa correção que não muda nada para ninguém, deixe a data como está.

## Sons de figurinhas (#462)

Uma figurinha pode ter um som curto. Envia-se como media normal (`audio/*`, até 300 KB, `duration_ms` até 6000) e liga-se:

- `PUT /stickers/:id/audio` `{media_id}` liga um som teu a uma figurinha tua; `DELETE /stickers/:id/audio` tira-o. Ambos devolvem o pack. Uma figurinha que não é tua dá `404 pack_not_found`, um ficheiro que não é teu `400 sticker_media_not_found`, e um ficheiro que não seja um áudio curto e leve (ou um custom emoji) `422 invalid_sticker_audio`.
- A figurinha traz `audio_media_id`, `audio_url` e `audio_duration_ms` quando tem som. Os packs aceitam `audio_media_id` por figurinha, e `POST /stickers/favorites` aceita `audio_media_id` para guardar o som de uma figurinha que te enviaram (é copiado, como a imagem).
- Para a enviar, liga os dois ficheiros à mensagem (`media_ids: [imagem, som]`) e põe o endereço do som no corpo ao lado do da imagem (`{"url": ..., "caption": "", "audio": ...}`). Só quem está na conversa pode obter qualquer um dos ficheiros, e ambos fecham com a mensagem (apagada ou expirada). Uma app que não conheça `audio` mostra a figurinha como antes.
- Copiar um ficheiro para a tua biblioteca (`Duplicate`) passa a exigir que já o possas ler; antes qualquer id de media podia ser copiado.
## Procura de GIF (#751)

`GET /gifs/provider` → `{provider: {name, key}}`, ou `{provider: null}` quando `KLIPY_API_KEY` está vazia. Só com sessão iniciada, e nada pelo caminho guarda a resposta.

É a app que fala com o fornecedor, com essa chave. As regras dele não deixam passar pelo nosso servidor nem guardar cópias dos ficheiros, por isso nada de uma procura nos chega e o servidor não tem lista do que se enviou. `name` é `klipy`; uma app que não conheça o nome não mostra a procura. A chave acaba em todos os telemóveis, por isso não é um segredo: limita-a no painel do fornecedor, e desliga lá os anúncios.

Um GIF da procura viaja como uma mensagem de texto normal, dentro do corpo cifrado, como uma ligação com o seu tamanho. Um GIF do telemóvel é uma foto (`image`) cujo corpo cifrado diz também `gif: true`.

## Jogos web (#753)

`GET /webgames` → `{games: [{id, release, name, about: {pt, en}, url, entry, cover, line, orientation, players: {min, max}, permissions, age_rating, size}], pages: […]}`. `pages` são páginas da casa que não são jogos, como o espelho onde se faz o boneco (`"unlisted": true` no manifesto): os mesmos campos sem capa, e nunca aparecem numa lista. Só com sessão iniciada. `url` é a pasta do jogo, `/g/<id>/<hash>/`; `entry` e `cover` são ficheiros dentro dela, e em `cover` a app troca `{hue}` e `{scheme}` pelo tema de cada pessoa. `line` é a linha que a app desenha por cima da capa.

`GET /g/:id/:hash/:file`, na raiz do servidor e para qualquer pessoa: a página de um jogo não tem com que iniciar sessão. O hash é o do conteúdo e o das regras com que sai, por isso cada ficheiro guarda-se por um ano. Vão com as regras de `internal/modules/webgames/closed/`: sem origem, sem armazenamento, sem câmara nem localização, e só chegam à própria pasta. 6000 pedidos por minuto por endereço. Os jogos de criadores saem do mesmo sítio, com pastas (`/g/:id/:hash/*file`), e só abrem dentro da app (ver abaixo).

`GAMES_ORIGIN` (`https://games.example`) põe os jogos noutro domínio que aponte para este mesmo servidor. Vazio, saem deste. Se não for um endereço destes, sem barra no fim, o servidor não arranca.

Uma jogada enviada viaja como uma mensagem `game` normal, dentro do corpo cifrado, com `game: "web"`. O servidor não sabe que jogo é nem o que se fez nele.

## Apps ligadas (#337)

Uma pessoa liga uma conta noutro serviço, é avisada do que lá acontece e pode deixar bots **verificados** agir com ela. A ligação passa pelo fornecedor de conectores (Composio, com as suas próprias apps OAuth): o servidor guarda só o id da conta no fornecedor, o nome dela lá e do que a pessoa quer ser avisada, nunca um token.

Os serviços são o Google Calendar, o Gmail, o Outlook, o Calendly, o Trello, o Linear, o Notion, o Google Drive, o GitHub, o Slack, o Instagram e o Facebook, no catálogo de `server/internal/modules/integrations/toolkits.go`. Juntar outro para o qual o Composio tenha uma app OAuth é mais uma entrada ali, e o logótipo e os textos na app (`mobile/data/connected-apps.ts`).

**Pôr a funcionar.** `COMPOSIO_API_KEY` chega para ligar contas: ao arrancar, o servidor procura no Composio a configuração de cada serviço e cria as que faltam. `COMPOSIO_AUTH_CONFIG_<TOOLKIT>` escolhe outra. Para haver avisos, põe em `INTEGRATIONS_WEBHOOK_URL` o endereço público deste servidor, `https://…/api/integrations/webhook`: o servidor regista-o no Composio quando o projeto ainda não tem webhook, e vai lá buscar o segredo. Um projeto tem um só webhook, por isso um que aponte para outro sítio fica como está; se esse chegar a este servidor, põe o segredo dele em `COMPOSIO_WEBHOOK_SECRET`. Um serviço sem nada para oferecer (sem webhook não há avisos, e não tem ações para bots) aparece com `available: false`.

| Método | Caminho | Notas |
|---|---|---|
| `GET` | `/integrations` | `{toolkits: [{slug, name, group, available, events, connection?}]}`. `group` é `calendar`, `mail`, `tasks`, `files`, `code`, `chat` ou `social`. `connection` é `{status, account, connected_at, last_used_at, bots: [{id, username, display_name}]}`, com `status` `active`, ou `expired` quando é preciso ligar outra vez. `events` é `[{key, on, target?, targets?}]`: `target` é `repo` ou `board` num aviso sobre um deles, e `targets` (`[{id, name}]`) os escolhidos. O Instagram e o Facebook têm também `social`, mais abaixo. |
| `POST` | `/integrations/:toolkit/link` | `{callback_url?}` → `{url}`, o ecrã de consentimento do fornecedor. O callback tem de ser um dos esquemas da app (`zwosocial://`, `exp+yo://`); senão usa-se o configurado. `409 already_connected`. |
| `POST` | `/integrations/:toolkit/confirm` | Depois do redirecionamento: o servidor pergunta ao fornecedor se a conta está ativa. `409 connection_pending`, `400 connection_failed`. Devolve o serviço. |
| `DELETE` | `/integrations/:toolkit` | Revoga no fornecedor e esquece a conta e as permissões. `204`. |
| `PUT` | `/integrations/:toolkit/bots/:bot` | `{allowed}`; `:bot` é um id ou username. Só bots verificados: `403 bot_not_verified`. |
| `GET` | `/integrations/:toolkit/targets` | `{targets: [{id, name}]}`: os repositórios ou quadros da conta sobre os quais pode haver avisos, 200 no máximo. |
| `PUT` | `/integrations/:toolkit/events/:event` | `{on, target?: {id, name}}`, com `target` nos avisos que o têm, um por pedido. `400 target_needed`, `409 too_many_targets` (20 por aviso), `422 action_failed` quando o serviço recusa, por exemplo um repositório que a pessoa não administra. Devolve o serviço. |
| `POST` | `/integrations/webhook` | Para o Composio, não para a app. `401 bad_signature`. |

#### Instagram e Facebook

As stories, os posts, os reels e o que um canal publica podem ir também para o Instagram e o Facebook da pessoa, e as mensagens que lá lhe escrevem leem-se e respondem-se aqui. O Instagram só o permite a contas Business e Creator, e o Facebook só a Páginas, por isso quem tem mais do que uma escolhe qual.

Publicar precisa de `INTEGRATIONS_WEBHOOK_URL`, porque o Instagram e o Facebook vêm buscar os ficheiros a este servidor, e de `ffmpeg`. Sem isso, `can_share` é `false`.

| Método | Caminho | Notas |
|---|---|---|
| `PUT` | `/integrations/:toolkit/settings` | `{page?: {id, name}, auto_stories?, auto_posts?, auto_channels?, inbox?, in_chats?}`, só o que muda. As páginas estão em `/integrations/facebook/targets`. Devolve o serviço, com `social` a ser `{needs_page, page?, auto_stories, auto_posts, auto_channels, inbox, in_chats, inbox_refused, can_share}`. Os `auto_*` começam desligados; são o que a app já traz ligado quando a pessoa vai publicar, e o servidor nunca publica por si. `inbox` começa ligado, e `in_chats` também: diz se as conversas de lá ficam na lista de chats. `400 page_needed`. |
| `POST` | `/integrations/shares` | `{id, apps, kind, caption?, media_ids?, overlay_id?}` → `202 {shares}`, um por app. `kind` é `story`, `post` ou `reel`. O `id` é feito pela app: pedir duas vezes com o mesmo publica uma. `media_ids` são até 10 ficheiros enviados pela própria pessoa, e `overlay_id` um PNG transparente com os textos e stickers de uma story, posto aqui por cima da foto ou do vídeo. `400 invalid_share`, `429 too_many_shares` (30 a caminho). |
| `GET` | `/integrations/shares` | `{shares: [{id, app, kind, status, reason?, created_at}]}`: `status` é `queued`, `done` ou `failed`. |
| `GET` | `/integrations/shared/:token/:file` | Público: onde o Instagram e o Facebook vêm buscar um ficheiro. O token é feito para uma partilha e acaba com ela. |
| `GET` | `/integrations/inbox` | `{threads: [{id, app, name, last_at, mine, sealed?, kind?, unread, reply_until?, pinned_at?, muted, archived}], unread, apps: [{app, account, refused, in_chats}]}`. `reply_until` é quando acabam as 24 horas para responder: cada mensagem da outra pessoa recomeça-as, e depois de acabarem não vem. `sealed` são as primeiras palavras da última mensagem, fechadas para os telemóveis da pessoa (ver abaixo), e `kind` o que veio com ela, como em `attachment`. |
| `POST` | `/integrations/inbox/look` | Procura já mensagens novas, e devolve o mesmo. |
| `GET` | `/integrations/inbox/:thread?older=` | `{thread, messages: [{id, mine, text, at, attachment?, url?, preview?, width?, height?, reply_to?, reactions?}], open, next?, max_bytes, can}`, da mais antiga, pedidas ao serviço de cada vez. `older` pede a página anterior, com o `next` desta. `can` diz o que mais se pode fazer lá:  Marca a conversa como lida aqui, não lá. |
| `PUT` | `/integrations/inbox/:thread` | `{pinned?, muted?, archived?}`, só o que muda. Devolve a conversa. Uma silenciada continua a contar como por ler, sem push. |
| `POST` | `/integrations/inbox/:thread/messages` | `{text, media_id?, reply_to?}`, em que `media_id` é uma foto carregada só para isto e `reply_to` uma mensagem de uma conversa do Instagram → `201 {message, thread}`. `409 window_closed` depois das 24 horas, `400 invalid_text`, `422 action_failed`, `502 reply_unknown` quando o serviço não disse se foi enviada: convém ver antes de enviar outra vez. |
| `POST` | `/integrations/inbox/:thread/reactions` | `{message_id, emoji}`, só no Instagram; com `emoji` vazio, tira-a. `204`. |

- **O que não vai.** `reason` diz porque falhou uma partilha: `needs_photo` (o Instagram não tem posts só de texto), `video_story` (o Facebook não aceita uma pelo Composio), `mixed` (um post do Facebook com fotos e vídeos juntos), `long_video`, `needs_page`, `format`, `gone`, `refused`, `expired` (6 horas sem lá chegar), `disconnected`, e `unknown`, quando o serviço não disse se foi publicado. Um vídeo com mais de 60 segundos passa a várias stories do Instagram. O fim de uma partilha é uma entrada `app_event` na Atividade.
- **As 24 horas.** Os dois só deixam uma conta responder nas 24 horas a seguir à última mensagem da outra pessoa, e não se começa uma conversa a partir daqui. O servidor confirma antes de pedir, e acredita no serviço quando este recusa.
- **Mensagens novas.** Nenhum dos dois avisa o Composio, por isso o servidor procura: a cada `INTEGRATIONS_INBOX_EVERY` (5 minutos, se não disseres outra coisa), cinco vezes mais quando alguém está a escrever e um terço quando está tudo calmo. Cada procura é um pedido ao Composio. As novidades chegam por push (`inbox.message`) com a app, a pessoa e `sealed`, nunca o texto à vista, por `inbox.message` com a `thread` no websocket, e por `inbox.changed` quando mudou outra coisa na lista.
- **O que fica guardado.** Com quem, quando, quantas estão por ler, se está fixada, silenciada ou arquivada, e `sealed`, até 30 dias depois da última mensagem ou até se desligar `inbox`. Mais nada do que foi dito é guardado. Uma foto enviada para lá pode ser pedida durante 15 minutos, com um token só dela, e é apagada uma hora depois.
- **`sealed`.** O servidor fecha as palavras com as chaves públicas de identidade dos aparelhos da pessoa mal chegam e esquece com que as fechou, por isso nem a base de dados nem quem transporta o push as consegue ler; a app abre-as com a sua chave privada (`server/internal/crypto/seal.go`, `mobile/data/crypto/seal.ts`). Uma conta sem chaves de aparelho não recebe `sealed`. Isto protege o que fica guardado aqui e **não** é encriptação de ponta a ponta: a Meta tem estas conversas, o Composio transporta-as, e elas passam pela memória deste servidor quando ele procura, abre e responde.
- **No Composio.** Guarda registos dos pedidos que faz, com o que entrou e saiu, a não ser que o projeto tenha Zero Data Retention ligado. Liga-o, onde o plano o tiver, antes de oferecer estas conversas às pessoas.

**Avisos.** Ligar uma conta liga os avisos que são sobre a pessoa; os que são sobre um repositório ou um quadro esperam que se escolha um, e os de um espaço de trabalho inteiro ficam desligados.

| Serviço | Ligados à partida | Para ligar |
|---|---|---|
| Google Calendar | `starting_soon` (10 minutos antes), `event_created` | |
| Gmail, Outlook | `new_message` | |
| Calendly | `meeting_booked`, `meeting_canceled` (precisa de um plano pago do Calendly) | |
| Trello | | `assigned`, `new_card`, `comment`, por quadro |
| Linear | | `issue`, `comment`, das equipas públicas |
| Notion, Google Drive | `comment` | |
| GitHub | `assigned` | `pull_request`, `issue`, `commit`, `star`, por repositório |
| Slack | `direct_message` | |

Cada um fica como `app_event` na atividade da pessoa e gera um push, nunca pelo que ela própria fez. Os que estão por ler, do mesmo tipo e no mesmo sítio, são uma só entrada: `people` conta-os, `preview` é o mais recente, e os pushes seguem o ritmo dos das stories, acima. Um evento do calendário quase a começar fica sempre sozinho. O `url` em `detail` abre-o, só com `https` e num dos domínios do próprio serviço.

Guarda-se uma linha: um título, quem foi, o começo de um comentário do Drive. O corpo de um e-mail e o texto de uma mensagem do Slack passam pelo servidor e são deitados fora, e nunca vão para os registos. Cada entrega é confirmada pela assinatura (HMAC-SHA256, 5 minutos) e contada uma só vez, por muitas que chegue.

`app_expired` diz à pessoa para ligar a conta outra vez ou, com `event`, que só esse aviso parou.

API de bots (`/api/bot/v1`), só para bots verificados:

| Método | Caminho | Notas |
|---|---|---|
| `GET` | `/integrations/:toolkit/users/:userId` | `{connected, granted, account?}`; `account` só com permissão. |
| `POST` | `/integrations/:toolkit/execute` | `{user_id, action, arguments}` → `{data}`. A ação tem de estar na lista permitida do serviço (`403 action_not_allowed`) e a pessoa tem de ter dado permissão ao bot (`403 not_granted`). Uma recusa é `422 action_failed`, com a resposta do serviço em `detail`: lá, nada mudou. Um `5xx` quer dizer que não houve resposta, por isso a mudança pode ter acontecido e não deve ser repetida às cegas. Uma conta que já não existe no fornecedor é esquecida: `404 not_connected`. |

No GitHub, a lista permitida (`toolkits.go`) inclui ler repositórios, ramos, etiquetas, issues, pull requests e comparações, e criar ou atualizar issues, comentar, abrir e juntar pull requests. Não tem nenhuma ação que apague, escreva código, ou mexa em definições, segredos ou acessos.

Um bot leva as pessoas a ligar uma conta com `https://<domínio dos links>/b/<username do bot>?connect=<serviço>`: dentro da app abre as Apps ligadas, onde se pode ligar a conta e deixar esse bot usá-la. Abrir o link, só por si, não autoriza nada.

Apagar a conta revoga primeiro todas as contas ligadas.

## Pausar as notificações (#718)

`PATCH /notifications/prefs` com `pause_seconds` (de 1 a 2592000, 30 dias) retém todos os push desde agora até lá, e `0` acaba com a pausa: qualquer outro valor dá `400 invalid_pause`. `GET` e `PATCH` devolvem `paused_until`, ou `null` quando nada está em pausa. Os interruptores mantêm os seus valores. O que foi retido não é enviado depois: as mensagens esperam nas conversas e o resto no separador Atividade. Os avisos de segurança (`new_login`, `credential_changed`) são enviados na mesma. A pausa é da conta, por isso vale em todos os seus dispositivos.

## Eventos nos grupos (#336)

Um evento é uma mensagem do tipo `event`, cujo corpo cifrado diz de que se trata. `POST /chats/:id/messages` recebe ao lado as horas, só num grupo (`400 invalid_event` fora dele, ou quando não fazem sentido):

```json
{ "message_type": "event", "content": "soc1g.…",
  "event": { "starts_at": "2027-03-23T18:00:00Z", "ends_at": "2027-03-23T19:00:00Z",
             "time_zone": "Europe/Lisbon", "repeat": "weekly", "reminder_minutes": 30 } }
```

`repeat` é `none`, `daily`, `weekly` ou `monthly`, sempre à mesma hora em `time_zone` quando os relógios mudam; um mês sem esse dia é saltado. `reminder_minutes` é opcional, de 1 a 10080, e mais curto do que a repetição: menos de 1440 em `daily` e menos de 10080 em `weekly`. Uma mensagem `event` sem `event` continua a ser aceite, como as apps antigas a enviam: não tem lembretes nem respostas.

| Método | Caminho | Corpo / notas |
|---|---|---|
| `PUT` | `/chats/:id/messages/:mid/rsvp` | `{answer}`: `going`, `maybe`, `no`, ou `""` para retirar. Devolve `{counts: {going, maybe, no}, mine}` |
| `GET` | `/calendar/feed` | `{feed}`: a ligação de quem pede, como `{path, created_at}`, ou `null` |
| `POST` | `/calendar/feed` | Uma ligação nova. A anterior deixa de funcionar |
| `DELETE` | `/calendar/feed` | Acaba com a ligação |
| `GET` | `/calendar/feed/:token.ics` | Sem sessão: para apps de calendário. `text/calendar` com os eventos a que a pessoa respondeu `going` ou `maybe`, de há 30 dias até daqui a um ano. `404` para uma ligação errada ou terminada. 60 pedidos por minuto por endereço |

As mensagens deste tipo trazem `event_rsvp` (`{counts, mine}`) no histórico e em `message.new`. Websocket: `event.rsvp` com `{message_id, counts}` para o grupo; quem respondeu recebe também `mine`.

Os avisos são entradas da Atividade, `event_reminder` e `event_starting` (push `event.reminder` e `event.starting`), com `chat_id`; `detail` é a mensagem que tem o evento (`event_id` no push).

O token da ligação é um id aleatório assinado com uma chave derivada de `JWT_SECRET`: só o id fica guardado, e mudar o segredo acaba com todas as ligações. O servidor não escreve estes pedidos no registo de acessos, e um proxy à frente dele deve fazer o mesmo com `/api/calendar/feed/`.

## Criadores (#753, #754)

O que fazem pessoas de fora da equipa: jogos, mods, temas e filtros. Os formatos, o selo, cada rota e cada forma estão na referência, [creators.md](../../tech/creators.md) (em inglês); aqui fica onde está cada grupo e quem o pode chamar. Código: `server/internal/modules/creators`, as verificações em `internal/platform/creations`, os ficheiros em `internal/platform/packstore`. Em produção, sem `CREATIONS_SIGNING_KEY`, tudo isto responde `503 creations_off` e os jogos da equipa continuam.

| Rotas | Quem | O quê |
|---|---|---|
| `POST /creators/login`, `/creators/login/poll` | qualquer pessoa, por endereço (20 em 10 minutos para pedir, 240 por minuto para perguntar) | uma linha de comandos pede para entrar, e recebe o token quando alguém diz que sim |
| `GET /creations/revoked`, `/creations/keys` | qualquer pessoa | a lista assinada do que nenhum telemóvel corre mais, e as chaves públicas |
| `/creators/me`, `/creators/by/:handle`, `/creators/login/:code`, `/creators/computers` | com sessão iniciada | a conta de um criador, e deixar um computador entrar ou sair |
| `GET`, `POST /creators/answers` | um criador, com sessão na app, também com a conta fechada | o que responde à equipa, e o que ela lhe respondeu. 3 à espera de cada vez e 5 por dia |
| `/creators/uploads`, `/creators/creations`, `/creators/versions`, `/creators/dev`, `/creators/computers/this` | um criador, com sessão ou com `Authorization: Creator zwc_…` | enviar e acompanhar o que é seu. É tudo o que o token de um computador abre (`RegisterCreators` em `routes.go`), e há um teste que experimenta todas as outras rotas com um |
| `/creations`, `/creations/:id/…` | com sessão iniciada | a galeria, favoritos, bloqueios, denúncias, progresso e quadros |
| `/creators/dev/:session`, `/creators/dev/:session/log` | a conta que abriu a sessão | um telemóvel experimenta o que ainda está num computador |
| `/testing` | com sessão iniciada | o que alguém foi convidado a testar |
| `/admin/creations`, `/admin/creators` | a equipa | a revisão: ver [painel de administração](admin-panel.md) |

Na raiz do servidor, para qualquer pessoa: `/g/:id/:hash/*file` (jogos), `/m/:id/:hash/*path` (o resto) e as páginas em `/z`. O endereço de um ficheiro tem o hash do pacote inteiro, por isso guarda-se por um ano. Os de `/m` são dados: abertos num browser, nenhum é uma página nem corre nada. A página de um jogo de um criador abre dentro da app e em nenhum browser.

**Os envios** vão ficheiro a ficheiro, por hash, em blocos de 8 MB como `application/octet-stream`. Não contam nas 300 escritas por minuto de uma conta, e têm 6000 suas.

**As páginas.** `/z` lista tudo o que está na galeria com um link para cada coisa, que a Apple pede (4.7.4), e `/z/index.json` é o mesmo para máquinas. `/z/:id` é a página de uma: imagem, quem a fez, idade, e o que pode fazer em palavras. `/z/@:handle` é a de um criador. `/z/login/:code`, `/z/dev/:session` e `/z/test/:code` só abrem a app e não procuram nada. Enquanto a galeria não está aberta, mostram só os jogos da equipa.

**O que se conta.** Um número por criação: quantas pessoas lhe disseram que sim. Cada pessoa conta uma vez em 30 dias, por um hash com chave no Redis de que nada mais se lembra. Nenhuma tabela diz quem tem o quê, e um criador não vê mais nenhum número da galeria.

### O que os mods de uma conversa partilham

`POST /chats/:id/shared` `{body}` → `201 {seq, created_at}` e `GET /chats/:id/shared?after=&limit=` → `{entries: [{seq, sender_id, body, created_at}], first}`, do mais antigo para o mais novo, até 200. `body` é um envelope `soc1.` ou `soc1g.` como o das mensagens, até 64 KB. `seq` sobe um por cada entrada dessa conversa, por isso uma falha é algo que se perdeu; `first` é o mais baixo que ainda há para quem pergunta, o número a seguir ao último quando não há nenhum para essa pessoa, e 0 só onde nunca se partilhou nada. O evento `chat.shared` do socket leva a entrada a toda a gente da conversa, com `chat_id` na moldura. Não faz notificação, nem marca de não lido, nem linha na lista de conversas.

Quem pode escrever decide-se com as regras de uma mensagem: `404 not_found` fora da conversa, `403 cannot_write` (silenciado, bloqueado, só os admins escrevem, ainda não aceite), `400 not_sealed`, `413 too_big`, `429 rate_limited` acima de 160 por minuto por pessoa e conversa. Uma conversa guarda as últimas 2000, até 4 MB delas, durante 180 dias. Quem entrou num grupo que não mostra o passado vê o que veio depois de si.
