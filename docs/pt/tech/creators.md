# Criadores: pacotes, galeria, salas, mods e filtros

Como pessoas de fora da equipa fazem coisas para o Zwo, e como essas coisas chegam
a um telemóvel. É a referência de #753 e #754. Porque é assim está na
[decisão 0003](../../decisions/0003-code-by-creators.md); como se faz alguma coisa está
no portal de programadores (`developers/`).

A tudo o que um criador faz chama-se **criação**. Há quatro tipos:

| Tipo | Manifesto | Corre em | Faz-se com |
|---|---|---|---|
| `game` | `zwo-game.json`, formato `zwo.game` | uma página web fechada | qualquer motor que exporte para a web |
| `mod` | `zwo-mod.json`, formato `zwo.mod` | um QuickJS selado, desenhado pela app | TypeScript e JSX, `@zwosocial/mod` |
| `theme` | `zwo-mod.json`, `kind: "theme"` | nada corre | um ficheiro `yo.design` e imagens |
| `filter` | `zwo-mod.json`, `kind: "filter"` | a placa gráfica | `filter.json`, SkSL, imagens |

Três regras valem para todas:

1. **Nada por defeito.** Uma criação não tem rede, nem ficheiros, nem mensagens, nem
   contactos, nem conta. O que pode fazer é uma permissão, dita em palavras simples
   a quem a instala.
2. **O que foi revisto é o que corre.** Cada versão vai selada com uma assinatura que
   o telemóvel verifica, e pode ser desligada em todo o lado.
3. **A app fica com as margens.** O que está aberto, quem o fez e como se sai são
   sempre ditos pela app, nunca pela criação.

---

## 1. O pacote

Um pacote é uma pasta de ficheiros com um manifesto na raiz. Envia-se ficheiro a
ficheiro, por hash, por isso uma segunda versão só envia o que mudou.

### 1.1 Nomes

- **Id:** domínio ao contrário, como `ao.exemplo.corrida`: 2 a 5 partes de `a-z`, `0-9`
  e `-`, 5 a 64 caracteres. É do primeiro criador que o usar. Os ids que
  começam por `zwo.`, `com.zwo`, `app.zwo`, `app.yo.` ou `com.zwosocial` são da
  equipa. Os jogos da casa mantêm os seus ids curtos (`papagaio`, `trumuno`), que
  não têm ponto.
- **Versão:** `major.minor.patch`, cada parte até 9999. Uma que vai à revisão
  tem de ser mais alta do que todas as que estiveram na galeria. Um teste pode repetir uma.
- **Caminhos:** até 8 pastas e 200 caracteres; cada parte começa por uma
  letra, um algarismo ou `_` e só tem letras, algarismos, `.`, `_` e `-`. Não pode haver dois
  caminhos que só difiram nas maiúsculas.

### 1.2 Campos que todos os manifestos têm

| Campo | |
|---|---|
| `format`, `version` | `"zwo.game"` ou `"zwo.mod"`, e `1` |
| `id`, `release` | ver acima |
| `name` | até 40 caracteres, igual em todas as línguas |
| `about` | `{ "pt", "en" }`, até 80 caracteres cada: o que há para fazer |
| `description` | `{ "pt", "en" }`, até 2000 cada. Opcional |
| `news` | `{ "pt", "en" }`, até 500 cada: o que mudou nesta versão. Opcional |
| `category` | uma da lista do seu tipo (1.5) |
| `tags` | até 8 palavras, para a pesquisa. Opcional |
| `icon` | um quadrado em PNG ou WebP, de 256 a 1024 píxeis |
| `screens` | até 6 imagens para a página dela. Opcional |
| `permissions` | ver a secção 2 |
| `network` | até 10 nomes de sites. Só com a permissão `network` |
| `age_rating` | `4+`, `9+`, `13+` ou `16+`. A galeria não aceita nada acima disso |
| `min_app_version` | a primeira app que conhece o que ela pede. Opcional |
| `locales` | `["pt", "en"]` |

### 1.3 `zwo-game.json`

```json
{
  "format": "zwo.game", "version": 1,
  "id": "ao.exemplo.corrida", "release": "1.0.0",
  "name": "Corrida de Luanda",
  "about": { "pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal." },
  "category": "racing",
  "icon": "icon.png",
  "entry": "index.html", "engine": "godot", "orientation": "landscape",
  "cover": "cover.webp",
  "players": { "min": 1, "max": 8 },
  "leaderboards": [{ "id": "best", "name": { "pt": "Melhor tempo", "en": "Best time" }, "order": "asc", "unit": "ms", "min": 10000, "max": 600000 }],
  "permissions": ["profile.basic", "rooms", "leaderboard", "storage", "share"],
  "network": [], "age_rating": "9+", "locales": ["pt", "en"]
}
```

- `engine`: `web`, `phaser`, `pixi`, `three`, `babylon`, `playcanvas`, `godot`,
  `unity`, `other`. Só diz às pessoas com que foi feito.
- `orientation`: `portrait`, `landscape` ou `any`.
- `cover`: uma imagem ao alto (9 por 19,5, com 540 de largura pelo menos), ou um padrão com
  `{hue}` e `{scheme}` para uma por tema, como têm os jogos da casa.
- `line`: a linha que a app desenha por cima da capa, 2 a 64 pontos em milésimos.
  Opcional: sem ela a app desenha a sua.
- `players.max`: até 8. Com `rooms` é quantos se sentam; os outros veem.
- `leaderboards`: até 8, com ids de `a-z0-9-` até 32 caracteres. `order` é
  `asc` (menos é melhor) ou `desc`. `min` e `max` dizem o que é possível, e são ambos
  precisos: um telemóvel pode dizer qualquer coisa.

### 1.4 `zwo-mod.json`

```json
{
  "format": "zwo.mod", "version": 1,
  "id": "ao.exemplo.abanar", "kind": "mod", "release": "1.0.0",
  "name": "Abanar",
  "about": { "pt": "Abana a conversa toda.", "en": "Shakes the whole chat." },
  "category": "messages",
  "icon": "icon.png",
  "script": { "entry": "main.js" },
  "resources": "resources/",
  "dependencies": [
    { "module": "@zwosocial/mod/chat", "version": "1.0.0" },
    { "module": "@zwosocial/mod/ui", "version": "1.0.0" }
  ],
  "permissions": ["message.send", "chat.effects"],
  "network": [], "age_rating": "4+", "locales": ["pt", "en"], "bot": null
}
```

- `kind`: `mod` (o de defeito), `theme` ou `filter`. Um tema tem
  `"theme": "resources/theme.yo.json"` e nenhum script. Um filtro tem
  `"filter": "filter.json"` e nenhum script.
- `dependencies`: os módulos que usa e a versão de cada um para que foi feito.
  Quem os escreve é a CLI. Uma app que não tenha um módulo nessa versão maior
  não instala o mod, e diz que a app tem de ser atualizada.
- Um módulo na versão maior 0 é experimental: pode mudar de uma versão da app para
  a seguinte. Um mod que use um pode ir para testadores e para o próprio telemóvel, com o
  aviso `module.experimental`, e não para a galeria, onde é um erro.
- O que está em 1 fica pelo menos duas versões da app depois de dizermos que vai sair.
- `bot`: o nome de utilizador de um bot da mesma pessoa com que o mod trabalha. O
  servidor recusa um que seja de outra pessoa.
- Um mod tem um script. Um tema e um filtro não têm nenhum.

### 1.5 Categorias

| Tipo | Categorias |
|---|---|
| `game` | `action`, `racing`, `puzzle`, `sports`, `cards`, `words`, `party`, `adventure`, `other` |
| `mod` | `messages`, `group`, `games`, `tools`, `fun`, `other` |
| `theme` | `minimal`, `colorful`, `dark`, `africa`, `seasonal`, `other` |
| `filter` | `color`, `retro`, `beauty`, `fun`, `background`, `seasonal`, `other` |

### 1.6 Limites

| | game | mod | theme | filter |
|---|---|---|---|---|
| Ficheiros | 2000 | 200 | 40 | 60 |
| Todos juntos | 120 MB | 12 MB | 12 MB | 16 MB |
| Um ficheiro | 80 MB | 5 MB | 5 MB | 8 MB |
| Script | – | 1 MB | – | – |

### 1.7 As verificações

Um só pacote de Go, `server/internal/platform/creations`, lê os manifestos, aplica os
limites e percorre os ficheiros. O servidor corre-o em tudo o que recebe.
A CLI leva o mesmo pacote compilado para WebAssembly, por isso o `zwo check` diz num
portátil exatamente o que o servidor vai dizer.

Cada achado é `{ "rule", "level", "path", "line", "message": {"pt","en"}, "fix": {"pt","en"} }`.
`level` é `error` (recusado), `warning` (quem revê vê-o) ou `hint`. `line` é 0
quando é sobre o ficheiro todo. No máximo 3 de uma regra em cada ficheiro, e 200 ao todo.

No pacote compilado (`server/cmd/creations-wasm`), `zwoCheck(kind | null, files,
{ team?, public? })` responde o JSON de `{ kind, manifest, hash, size, files, findings }`,
`zwoFormats()` as constantes desta secção, e `zwoPage(path, html | null, { dir,
apps, network, probe, more })` os cabeçalhos e a página tal como o servidor os entrega
(5.1). Cada ficheiro é `{ path, size, sha256?, read() }`.

### 1.8 A que é obrigada enquanto corre

Nada é recusado por ser lento, mas a quem a faz, a quem a testa e a quem a
revê diz-se o mesmo, com os mesmos números (`mobile/data/creations/frames.ts`):

| | Sente-se | Custa a usar |
|---|---|---|
| Imagens por segundo de um jogo, três segundos seguidos | abaixo de 50 | abaixo de 30 |
| Até à primeira imagem | mais de 5 s | mais de 12 s |
| Memória de uma página, onde o browser a diz | mais de 256 MB | mais de 512 MB |
| Memória de um mod, dos seus 32 MB | mais de 22 MB | mais de 28 MB |
| Tempo que um mod trabalha, de todo o que há | mais de 35% | mais de 70% |

---

## 2. Permissões

| Permissão | Tipos | O que dá | Quando a pessoa é perguntada |
|---|---|---|---|
| `profile.basic` | game, mod | primeiro nome, foto e um id feito só para esta criação | na primeira abertura |
| `storage` / `storage.local` | game, mod | um espaço seu (secções 5.4, 7.6) | diz-se, não se pergunta |
| `share` | game | pedir para pôr um cartão na conversa; quem o envia é a pessoa | de cada vez |
| `rooms` | game | jogar com outros (secção 6) | quando entra pela primeira vez numa sala |
| `leaderboard` | game | enviar resultados para a tabela do grupo | na primeira abertura |
| `network` | game, mod | só os sites de `network`, por https | na primeira abertura, com a lista |
| `chat.context` | mod | nome da conversa aberta e os nomes dos membros | no primeiro uso em cada conversa |
| `message.send` | mod | enviar para a conversa aberta, marcado "via <mod>", e partilhar um estado com ela (7.4) | no primeiro uso em cada conversa |
| `message.selected` | mod | a única mensagem em que a pessoa tocou, quando escolhe nela a ação do mod | o toque é a resposta |
| `message.compose` | mod | as palavras da própria pessoa, antes de serem enviadas | ao instalar, com um aviso |
| `chat.effects` | mod | efeitos e sons por cima da conversa | ao instalar |
| `app.screens` | mod | ecrãs e um lugar na lista de mods | ao instalar |
| `media.camera`, `media.mic`, `location` | mod | uma foto, uma gravação, uma posição | todas as vezes, numa folha da app |

Ninguém pode pedir `chat.read` nesta versão: as verificações recusam-no. Ler uma
conversa vai precisar do que diz a secção 3.7 de #753, e nunca junto com `network`.

Uma versão nova que pede mais não corre enquanto a pessoa não tiver visto o que é
novo e dito que sim. Até lá continua a antiga.

---

## 3. O selo

Quando uma versão é aprovada, ou entra num teste, o servidor escreve um **selo** e
assina-o.

```json
{
  "format": "zwo.seal", "version": 1,
  "id": "ao.exemplo.corrida", "kind": "game", "release": "1.2.0", "build": "0b1f…uuid",
  "channel": "public", "creator": "exemplo",
  "hash": "<sha-256 da árvore, 64 hex>", "size": 5242880,
  "permissions": ["rooms"], "network": [], "age_rating": "9+",
  "files": { "index.html": ["<sha-256>", 812] },
  "sealed_at": "2026-12-25T20:00:00Z", "expires_at": null
}
```

- `channel` é `public`, `beta` ou `dev`. Um `beta` tem `expires_at`, daí a 90 dias.
- O **hash da árvore** é o SHA-256 de uma linha por cada ficheiro, pela ordem dos bytes do
  caminho: `path NUL size NUL sha256 LF`.
- O que viaja é o texto do selo tal como foi assinado. A assinatura é Ed25519
  sobre `"zwo.seal.v1\n"` seguido desse texto. `key` são os primeiros 8 algarismos hexadecimais do
  SHA-256 da chave pública.
- A app verifica a assinatura, que o hash da árvore é o de `files`, que o
  id é o que pediu, que `expires_at` não passou, e, de cada ficheiro
  que guarda, o hash. De um jogo verifica que o endereço da página tem dentro o
  hash do selo.
- **Chaves.** O servidor assina com `CREATIONS_SIGNING_KEY` (32 bytes, base64). As
  públicas estão dentro da app com `EXPO_PUBLIC_CREATION_KEYS` (uma ou
  mais, separadas por vírgulas), para que um servidor invadido não as possa
  mudar. Sem isso, só uma versão de desenvolvimento confia no que diz
  `GET /api/creations/keys`; uma versão da loja só corre então os jogos da casa.

  `GET /api/creations/keys` → `{ "keys": ["<base64>"] }`: a que assina, e
  as anteriores (`CREATIONS_OLD_KEYS`). O que essas assinaram é assinado outra vez com
  a nova: o texto fica, e `signature` e `key` mudam.

**Desligar.** `GET /api/creations/revoked` é público, pequeno e assinado da
mesma maneira (`"zwo.revoked.v1\n"`). Responde `{ "list", "signature", "key" }`, onde
`list` é o texto que foi assinado: `{ "seq", "at", "items": [{ "id", "build": "…" | "*", "reason" }] }`.
Também lá está um teste que o seu criador retirou, com a razão `withdrawn`, até ao
fim do selo: os últimos 50 de cada criador. A equipa não pode dar essa palavra como razão.
A app vai buscá-la quando abre e de 6 em 6 horas, guarda a última, nunca
volta a um `seq` mais baixo, e pára o que lá estiver. Não se envia nada sobre o que está
instalado. Uma app aberta sabe logo de uma mudança: o evento do socket
`creations.revoked` tem os mesmos três campos, ou nenhum quando a lista é longa, e
então a app pede-a num momento qualquer do minuto seguinte.

---

## 4. O servidor

Módulo `server/internal/modules/creators`. Os ficheiros guardam-se por hash em
`PACKAGES_DIR` (`server/internal/platform/packstore`), fora da média das
pessoas, com uma cópia comprimida ao lado de cada um que fica mais pequeno.

Quem chama: **P** uma pessoa (`Authorization: Bearer`), **C** um criador, como
pessoa ou pela linha de comandos (`Authorization: Creator zwc_…`), **S** a equipa,
**–** qualquer um.

O que correu mal é `{ "error": "<uma palavra>" }`, com o que é preciso saber para o corrigir
ao lado. O que é de outra pessoa responde `404 not_found`, como o que nunca existiu.
Sem chave para assinar, tudo isto responde `503 creations_off`, e só os jogos da casa
continuam.

### 4.1 Criadores

| | | |
|---|---|---|
| P | `GET /api/creators/me` | `{ "creator": Creator \| null, "open": bool, "terms": 1 }`. `open` é false enquanto só quem foi convidado pode ser criador |
| P | `POST /api/creators/me` | `{ handle, name, about?, site?, terms: 1 }` → 201. `handle`: 3 a 30 de `a-z0-9-` |
| P | `PATCH /api/creators/me` | `{ name?, about?, site?, avatar_media_id? }` |
| P | `GET /api/creators/by/:handle` | `{ creator, items: Item[] }`, com o que está publicado |
| P | `PUT`, `DELETE /api/creators/by/:handle/block` | esconde tudo o que é dele |

`Creator` é `{ handle, name, about, site, avatar, verified, created_at }`, e para aquele
de quem se fala também `strikes`, `closed` e `closed_reason?`. A mais ninguém se diz que
conta é: nem pela foto, que não pode ser a da conta, nem por um bot
que uma criação nomeie. `avatar` é um endereço das rotas de média. `GET …/by/:handle` diz
também `blocked`. O handle não muda: está em todos os selos. O handle e os
ids de quem se vai embora não voltam a ser de ninguém.

Erros: `403 creators_not_open`, `409 already_creator`, `400 invalid_handle`, `409
handle_taken`, `409 terms_changed`, `400 invalid_avatar`, `403 not_creator`, `403
creator_closed`.

### 4.2 Entrar a partir de um computador

| | | |
|---|---|---|
| – | `POST /api/creators/login` | `{ name }` → `{ code: "K7QD-93FM", secret, link, expires_in: 600, interval: 2 }` |
| – | `POST /api/creators/login/poll` | `{ secret }` → `202 {}` enquanto espera, `200 { token, creator }`, `403 denied`, `410 expired` |
| P | `GET /api/creators/login/:code` | `{ name, asked_at, same_network }`: o que está a pedir, e se o faz da rede em que está este telemóvel |
| P | `POST /api/creators/login/:code` | `{ allow }` → 204 |
| P | `GET /api/creators/computers`, `DELETE …/:id` | `{ items: [{ id, name, created_at, last_used_at }] }`, os que estão ligados |
| C | `GET`, `DELETE /api/creators/computers/this` | com que conta está ligado este computador, `{ creator, computer }`; desligá-lo |

O token é `zwc_` e 43 caracteres, só o hash fica guardado, e só abre
as rotas marcadas **C**. Um código morre com cinco tentativas erradas ou ao fim de dez minutos,
e um endereço pode pedir 20 nesse tempo. Até 20 computadores por criador.

### 4.3 Enviar uma versão

| | | |
|---|---|---|
| C | `POST /api/creators/uploads` | `{ channel: "public" \| "beta" \| "dev", files: [{ path, sha256, size }], notes?, session? }` → `201 { id, missing: [sha256], block: 8388608 }` |
| C | `PUT /api/creators/uploads/:id/files/:sha256?offset=N` | bytes em bruto, até um bloco. `200 { received, size }`; um offset errado é `409 { error: "offset", received }` |
| C | `POST /api/creators/uploads/:id/complete` | `200 { version: Version, findings: Finding[] }`, ou `422 { error: "refused", findings }` |

`missing` deixa de fora o que este criador já enviou e o que qualquer pessoa pode ir buscar. Os blocos
vão como `application/octet-stream` (`415 octet_stream` se não). Um ficheiro cujos bytes não são
o que diz o hash é `422 hash`: deitam-se fora e começa outra vez do 0. Mais do que
o que foi dito é `413 too_much`. `complete` antes de estar lá tudo é `409 { error:
"incomplete", missing }`, e ao mesmo tempo que outro `409 busy`. Pode ser tentado
outra vez até passar, durante um dia. Outras respostas: `409 { error: "release_too_low", last }`,
onde `last` é a última que esteve na galeria ou a que espera pela revisão,
`409 id_taken`, `409 kind_changed`, `409 switched_off`, `409 too_many` (30 versões por dia, 100
criações), `507 storage_full`. Um criador pode estar a
enviar 24 blocos ao mesmo tempo (`429 rate_limited`, com `Retry-After`). Até 5 envios de cada vez: um sexto toma o lugar do
mais antigo.

`public` põe a versão na fila da revisão. `beta` entrega-a logo aos
testadores. `dev` é para uma sessão (4.6).

### 4.4 O que um criador vê e faz

| | | |
|---|---|---|
| C | `GET /api/creators/creations` | `{ items: Mine[] }` |
| C | `GET /api/creators/creations/:id` | `Mine` com `versions`, `counts`, `testers`, `errors`, e os totais de `feedback` |
| C | `POST /api/creators/versions/:build/withdraw` | tira-a da fila |
| C | `POST /api/creators/versions/:build/publish` | para uma que foi aprovada: na hora, também para voltar a uma mais antiga. `410 files_gone` para uma de antes das últimas dez, uma semana depois de outra lhe tomar o lugar |
| C | `POST /api/creators/creations/:id/listed` | `{ listed: bool }`: fora da galeria, sem a desligar |
| C | `GET`, `POST /api/creators/answers` | o que um criador responde à equipa, quando alguma coisa foi recusada, desligada, ou a conta fechada. `POST` `{ creation?, build?, text }`, `text` de 10 a 1000 letras, → 204. `creation` tem de ser dele, mesmo desligada. `GET` → `{ items: [{ id, creation?, build?, name?, release?, text, created_at, closed_at, answer? }] }`, as mais novas primeiro, até 50. Só a partir da app, e é o único par de rotas daqui que uma conta fechada ainda tem. Até 3 à espera ao mesmo tempo (`409 too_many`) e 5 por dia (`429 rate_limited`). O que não é dele é `404`, e `build` precisa de `creation`. Guarda-se até um ano depois da resposta, ou até a conta desaparecer |
| C | `GET`, `POST /api/creators/creations/:id/testers`, `DELETE …/:user_id` | `POST { username }` convida. Até 100 testadores por criação |
| C | `POST /api/creators/creations/:id/invites`, `GET`, `DELETE …/:code` | `{ uses?, days? }` → `{ code, link, uses, expires_at }` |
| C | `GET /api/creators/creations/:id/errors`, `GET …/feedback`, `GET …/stats?days=30` | ver 4.7 |
| C | `GET …/feedback/:id/picture` | a imagem de um comentário |

`Mine` é `{ id, kind, name, listed, featured, off, off_reason?, item: Item | null, versions:
Version[], counts: { users, testers, invited, errors, feedback }, created_at }`. `Version` é
`{ build, creation, kind, channel, release, state, hash, size, permissions, network, age_rating,
notes?, reason?, findings, created_at, decided_at, published_at, expires_at, kept }`: `reason` é
o que disse quem reviu, e `kept` é false quando os ficheiros já não existem.

O estado de uma versão: `review` → `public`, ou `refused` ou `withdrawn`. Uma que
lá esteve antes é `replaced`. `testing` é uma que está com testadores, e depois `expired`.
`off` é uma que foi desligada. `approved` é uma que foi aprovada quando já havia uma mais recente na
galeria: o criador publica-a se quiser. O que é aprovado enquanto é a
última publica-se logo.

Uma primeira versão, e todas as que pedem mais permissões ou sites, são
vistas por uma pessoa. Também uma com outro nome ou outro bot, para outra idade do que
antes, ou com alguma coisa para ver que não estava lá (um `warning` novo); e todas as que
vêm depois de a equipa ter dito que não a esta criação, recusando uma versão ou desligando
uma, até voltar a dizer que sim. Nesse tempo o criador só volta a uma versão que uma
pessoa viu (`409 wrong_state` para outra). Uma versão que não pede nada de novo, de um
criador sem avisos e com uma versão aprovada, publica-se depois das verificações automáticas
e entra na lista de uma amostra que se revê depois. Mais é sempre mais do que uma pessoa viu, e mais do que aquilo a que
disse que sim quem a tem.

### 4.5 A galeria

| | | |
|---|---|---|
| P | `GET /api/creations/home` | `{ open, sections: [{ id, title: {pt,en}, kind?, items }] }` |
| P | `GET /api/creations?kind=&category=&q=&sort=used\|new&before=&limit=` | `{ items: Item[], next }` |
| P | `GET /api/creations/:id` | `Creation`: o item, com `description`, `news`, `tags`, `screens`, `permissions`, `network`, `bot?`, `engine?`, `players?`, `leaderboards?`, `min_app_version?`, `versions` (`[{ release, published_at, news }]`), `seal`, `signature`, `key`, `url`, `url_closed?`, e o que esta pessoa fez (`favorite`, `blocked`) |
| P | `GET /api/creations/:id?build=` | o mesmo de uma versão: uma que esteve na galeria, que esta pessoa testa, ou de uma sessão sua. É para uma mesa que começou com ela (6), e `404` assim que é desligada |
| P | `POST /api/creations/:id/installs` | 204. Diz-se uma vez, quando a pessoa diz que sim. Soma um a um número. Nenhuma tabela diz quem: para uma pessoa contar uma vez, recorda-se durante 30 dias um hash feito com uma chave do servidor, que não diz nem quem nem de quê |
| P | `PUT`, `DELETE /api/creations/:id/favorite`; `GET /api/creations/favorites` | |
| P | `PUT`, `DELETE /api/creations/:id/block`; `GET /api/creations/blocked` | |
| P | `POST /api/creations/:id/reports` | `{ reason: "privacy" \| "unsafe" \| "sexual" \| "hate" \| "spam" \| "copy" \| "broken" \| "other", note? }`. Dizer outra vez muda o que foi dito. De quem a testa, é sobre a versão que tem, mesmo que nunca tenha estado na galeria |
| P | `POST /api/creations/:id/errors` | `{ build, device, errors }` como em 4.7: só quando a pessoa toca em "Enviar a quem a fez", e não diz nada de quem é |
| – | `GET /api/creations/revoked`, `GET /api/creations/keys` | secção 3 |
| – | `GET /m/:id/:hash/*path` | um ficheiro de um mod, tema ou filtro: em cache para sempre |
| – | `GET /g/:id/:hash/*path` | um ficheiro de um jogo, com as regras da secção 5.1 |
| – | `GET /z`, `/z/:id`, `/z/@:handle`, `/z/index.json` | o índice e as páginas públicas, com links universais (Apple 4.7.4) |
| – | `GET /z/:id/picture` | a imagem de uma delas, para a página dela |
| – | `GET /z/login/:code`, `/z/dev/:session`, `/z/test/:code` | páginas que só abrem a app, e não procuram nada |

`Item` é `{ id, kind, name, about, category, release, age_rating, icon, cover?, design?, line?, creator: { handle, name, verified, avatar? }, users, size, updated_at, house? }`.
Os endereços podem começar por `/`: são então do servidor a quem se perguntou. `design` é o ficheiro de um
tema, para ele se mostrar. `cover` do que não é um jogo é a primeira das suas `screens`. `url` é a pasta dos ficheiros, e `url_closed` o mesmo jogo
sem caminho para os sites de `network`, para quem não o deixa falar com eles. Uma lista continua
em `next`, que volta como `before`.

Enquanto a galeria está fechada (`CREATIONS_OPEN=false`), `open` é false e a
galeria só responde a quem está no piloto: criadores, testadores e equipa.

### 4.6 Experimentá-la antes de a enviar

Uma **sessão** liga uma pasta de um computador ao telemóvel da mesma pessoa.

| | | |
|---|---|---|
| C | `POST /api/creators/dev` | `{ kind, name }` → `{ session, link, expires_at }`. Um dia, e 3 abertas no máximo |
| C | `GET /api/creators/dev` | `{ items: [{ session, kind, name, turn, created_at, expires_at }] }`, as abertas |
| C | um envio com `channel: "dev"`, `session` | cada `complete` é mais um `turn` da sessão; o telemóvel ouve-o como `creators.dev` `{ session, turn, kind, name }`, e `{ session, closed: true }` no fim |
| P | `GET /api/creators/dev/:session` | `{ session, kind, name, turn, expires_at, seal, signature, key, url, url_closed?, manifest, findings }`. Só para a conta que a abriu. `manifest` é null e não há selo antes do primeiro turno |
| P | `POST /api/creators/dev/:session/log` | `{ lines: [...] }`, até 200 linhas e 64 KB |
| C | `GET /api/creators/dev/:session/events` | eventos enviados pelo servidor: `log`, `turn`, `seen` (um telemóvel abriu-a), `closed`. `Last-Event-ID` continua dali, sobre os últimos 400 ou 512 KB. Até 8 podem ouvir a mesma (`409 too_many`) |
| C, P | `DELETE /api/creators/dev/:session` | |

Uma linha é o que diz a sonda (5.1): `{ type: "log", level, text, stack?, at? }`, onde `level` é
`debug`, `log`, `info`, `warn` ou `error`, ou `{ type: "frames", fps, worst, long, memory?, at? }`.
Tira-se dela o que mexe um cursor ou pinta um terminal. Passa adiante e não se guarda em lado nenhum.

Mais ninguém a pode abrir: um código que alguém te manda não corre nada no teu
telemóvel, e a mesa dela (6.6) não tem lá mais ninguém. Experimentar uma coisa não dá o id dela a ninguém, e um que é de outra pessoa é `409
id_taken` aqui também.

### 4.7 Testadores

| | | |
|---|---|---|
| P | `GET /api/testing` | `{ items: [{ creation: Item, version, build, expires_at, state: "invited" \| "in", notes? }] }`. `notes` é o que o criador pede a quem a experimenta: as notas do envio |
| P | `GET /api/testing/invites/:code` | `{ creation: Item, sees: ["name", "version", "runs", "errors"], in, expires_at, notes? }`: o que é, de quem, e o que o criador vai ver |
| P | `POST /api/testing/invites/:code`, `POST /api/testing/:id/accept` | → 204 |
| P | `DELETE /api/testing/:id` | sai. Os telemóveis de quem está fora de um teste, porque saiu, foi tirado ou o criador desapareceu, ouvem `testing.over` `{ creation }` no socket. Um que não estava aberto recebe `404 not_found` desse teste. A app tira-a então do telemóvel: o selo ainda vale |
| P | `GET /api/testing/:id` | como `GET /api/creations/:id`, com o selo da versão em teste, `build`, `state`, `expires_at` e `notes?`. Sem selo nem `url` antes de um sim |
| P | `POST /api/testing/:id/feedback` | multipart: `text` até 1000, `picture?` até 2 MB e 16 megapíxeis, `build`, `device` |
| P | `POST /api/testing/:id/reports` | `{ build, device: { model, os, app }, opened, seconds, fps?, errors: [{ message, stack, count }] }` |

A quem aceita diz-se, antes de dizer que sim, que o criador vai ver o seu nome,
a versão que tem, como correu e os seus erros. É o único sítio onde um
criador fica a saber quem usa alguma coisa. **De todos os outros, um criador vê um
número: quantas pessoas lhe disseram que sim.** Um erro numa versão pública só se
envia quando a pessoa toca em "Enviar a quem a fez".

O que o criador recebe: `testers` → `{ items: [{ user_id, username, name, avatar, state, release?,
opened, seconds, fps, device?, last_seen_at, created_at }] }`; `errors` → `{ items: [{ id, release,
build, channel, message, stack, device, count, first_at, last_at }], next }`, onde o mesmo erro de
uma versão é um só; `feedback` → `{ items: [{ id, user_id, username, name, release, build, text, picture?,
device, created_at }], next }`; `stats` → `{ users, testers, versions: [{ build, release, testers, opened,
seconds, fps, errors }], days: [{ day, testers, opened, seconds }] }`, tudo menos `users` só de testadores.
`username` está vazio para quem não mostra o seu a desconhecidos; `user_id` é o que
nomeia um testador. Quem sai de um teste leva consigo como ele correu. `device` no multipart é o JSON dos
mesmos três campos. Onde uma loja não quer testes, respondem `403 testing_off`
(`CREATIONS_BETA`), menos para sair de um.

### 4.8 A revisão

Em `/api/admin`, para a equipa (`RequireStaff`). Os moderadores leem; os administradores decidem.

| | |
|---|---|
| `GET /admin/creations/queue?state=review\|sample` | o que está à espera, o mais antigo primeiro: `{ items, total, next }`, onde cada um é uma `Version` com `item: Item`, `creator`, `first` e `why` (`first`, `more`, `strikes` ou `sample`) |
| `GET /admin/creations/versions/:build` | `{ version: Version, manifest, findings, creator, seal, signature, key, url, url_closed?, previous: Version \| null, changes: { files, permissions, network: { added, changed, removed }, fields: [{ field, before, after }] }, reports, featured }`: o selo é para um teste e vale um dia, `previous` é a última que esteve na galeria, e `fields` é o que as pessoas leem |
| `POST /admin/creations/versions/:build/decision` | `{ approve, reason, checklist: { … } }`. Recusar precisa de uma razão, que o criador lê |
| `POST /admin/creations/:id/off` | `{ build?, reason }`: vai para a lista da secção 3 |
| `POST /admin/creations/:id/featured` | `{ featured }` |
| `GET /admin/creations/reports?state=open\|closed` | `{ items: [{ id, creation, kind, name, build, release, off, gone, item: Item \| null, creator \| null, others, reporter, reason, note, outcome, answer, created_at, closed_at }], total, next }`. `others`: quantas mais há abertas sobre a mesma coisa |
| `POST /admin/creations/reports/:report/close` | `{ outcome: "nothing" \| "off" \| "strike", note }`. Desligá-la responde também às outras abertas |
| `GET /admin/creations/answers?state=open\|closed` | o que os criadores respondem, o mais antigo primeiro enquanto abertas: `{ items: [{ id, creation?, build?, kind?, name?, release?, off, item: Item \| null, creator, text, created_at, closed_at, answer? }], total, next }` |
| `POST /admin/creations/answers/:id/close` | `{ note }` até 500 letras, obrigatória, e que o criador lê. Recebe o aviso `creator.answered` com o id da criação, `creator_answered` na Atividade. `409 wrong_state` para uma já respondida |
| `POST /admin/creators/:id/strike`, `…/close`, `…/open` | o terceiro aviso fecha a conta e desliga o que ela fez |
| `POST /admin/creations/:id/on` | `{ build? }`: tira-a dessa lista. O que estava desligado por si continua, e o que já não tem ficheiros não volta à galeria |
| `GET /admin/creators?q=` | as contas, com os seus avisos |
| `GET`, `POST /admin/creators/guests`, `DELETE …/:user_id` | quem pode ser criador enquanto isso não é para todos |

Uma `sample` recusada já estava na galeria, por isso vai para a lista da secção 3. Ninguém
decide sobre o que é seu, a não ser um dono: `403 forbidden` em todas as rotas daqui que
mudam alguma coisa, e nas denúncias sobre isso `reporter` está vazio para eles. Cada mudança fica
no registo do painel. O que está desligado com toda a sua criação só volta com ela toda, e
o que se desligou com uma conta só com a conta: `409 wrong_state`. O que a equipa desliga
enquanto a conta está fechada continua desligado quando ela abre.
Quando um criador apaga a conta, os telemóveis ainda têm o que ele fez. A equipa pode desligá-lo
e ligá-lo pelo id (sem `build`), e as pessoas podem continuar a denunciá-lo: uma denúncia dessas tem
`gone: true`, sem `item` nem `creator`, e não se lhe pode responder com um aviso.
As listas continuam em `next`, como `before`, ou por `limit` e `offset`. Aqui `creator` tem também
`id`, `strikes`, `closed_at` e `closed_reason?`. `checklist` são até 40 nomes, cada um `true` ou
`false`, e guarda-se com a decisão.

---

## 5. Jogos web

### 5.1 A página fechada

O que a página de um jogo pode fazer vem com cada um dos seus ficheiros, de
`server/internal/modules/webgames/closed/` (decisão 0003, secção 3). Para uma
criação, os sites do seu `network` juntam-se a `connect-src`, como `https:` e
`wss:`. Os ficheiros que não são páginas, scripts, estilos nem dados para eles vão de maneira a que
abrir um sozinho não corra nada.

O endereço é `/g/<id>/<hash da árvore>-<regras>/`, onde `regras` muda quando muda uma
regra.

O que um criador fez abre dentro da app e em mais lado nenhum: a primeira coisa em cada uma
das suas páginas (`inside.js`) procura a app à volta, e num browser normal mostra uma linha
que o diz e não corre nada. Uma página em teste está no nosso endereço antes de alguém a ter
visto, e um link para ela não pode passar por um dos nossos.

Uma página não tem origem, por isso para um browser os seus próprios scripts são de outra pessoa, e um
erro num deles diz-se "Script error." e mais nada. Por isso cada
`<script src>` sai com `crossorigin`, que os nossos ficheiros permitem: o que então parte
tem palavras e uma linha, para a sonda, o SDK e quem está a testar.

Os scripts escritos numa página também correm, até 40, pelo hash na política: o que os
motores exportam tem-nos. Os ficheiros que os motores comprimem eles próprios (`.wasm.br`, `.data.gz`) saem
com o seu `Content-Encoding`.

Uma versão em teste recebe ainda `probe.js` antes da sua primeira linha: passa adiante o que o
jogo escreve na consola, os erros e quantas imagens desenha.

### 5.2 A linha

Um jogo e a app falam em JSON por uma linha: um `MessagePort` num browser,
`ReactNativeWebView.postMessage` e `window.zwoHear` num telemóvel. A ponta da app é
`mobile/data/web-games/bridge.ts`; a do jogo é `sdk/games`. A versão da
linha é 1, e só cresce: o que um lado não conhece deixa estar.

| Quem | Mensagem | |
|---|---|---|
| jogo | `{ zwo: "here", v: 1, sdk? }` | pronto a ouvir |
| app | `{ zwo: "hello", hello }` | tema, margens, nome, língua, calma, `letters`, `caps`, `store`, `start` |
| jogo | `{ type: "painted" }`, `{ type: "alive" }` | a primeira imagem está lá; ainda aqui, uma vez por segundo |
| jogo | `{ type: "progress", done }` | quanto já carregou, de 0 a 1 |
| jogo | `{ type: "haptic", kind }` | `light`, `firm`, `win` |
| jogo | `{ type: "store", key, value }` | guarda isto (5.4) |
| jogo | `{ type: "exit" }` | a pessoa pediu, dentro do jogo, para sair |
| jogo | `{ type: "error", message, stack }` | alguma coisa partiu |
| app | `{ say: "pause" \| "resume" }`, `{ say: "theme", hello }` | |
| app | `{ say: "look", look }` | a pessoa refez a sua personagem com o jogo aberto. Só para um jogo que pediu `player` com `look: true` |
| app | `{ say: "back" }` | só para o espelho (`games/espelho`): a pessoa voltou atrás, e há alguma coisa para desfazer |
| ambos | `{ id, type: "ask", what, … }` → `{ id, value }` ou `{ id, error }` | ver abaixo |
| app | `{ room: RoomEvent[] }` | secção 6 |

| `what` | Pede-se com | Responde-se com |
|---|---|---|
| `player` | `look?` | `{ id, name, avatar?, look? }` (5.3). Um jogo pede com `look: true` quando desenha pessoas |
| `share` | `card` | `true` quando foi enviado |
| `invite` | | `true` quando alguém foi convidado |
| `score` | `score`, `board?` | `{ best, rank? }` (5.5) |
| `scores` | `board?`, `scope?`, `limit?` | `[{ rank, name, score, me }]`, o melhor primeiro |
| `join` | | `true`, e antes ou depois `["here", …]` (6.2). `false` quando a pessoa disse que não |
| `leave` | | qualquer coisa. O jogo dá a sala por acabada quando pede |

O que não se pode fazer responde-se com `{ id, error }`, onde `error` é uma palavra para
quem faz o jogo, como `offline`. `hello.caps` lista os `what` que esta app
conhece e que a este jogo foram permitidos. Uma app que não envia `caps` é de antes das
salas: só se lhe pede `{ id, type: "share", card }`.

`hello.letters` é o tamanho de letra de que a pessoa gosta, sendo 1 o normal. `hello.start` é
`{ from?, data?, room? }`: `room` é `true` quando o jogo foi aberto de uma mesa onde
já está gente, e então pede `join` sozinho, sem um botão antes.

Uma mensagem tem até 80 KB; um jogo pode enviar 120 de seguida e depois 40 por segundo
(as mensagens para uma sala contam-se à parte, 6.5).

O SDK faz sozinho aquilo de que um jogo se esqueceria: diz `alive` a partir de `ready()`,
e `painted` um segundo depois de `ready()` se o jogo nunca o disse. Um jogo que disse
`progress` abaixo de 1 ainda está a carregar, e esse segundo começa quando disser 1.

### 5.3 Quem joga

`player` responde `{ id, name, avatar }`. O id são os primeiros 20 caracteres de
base32(SHA-256(`"zwo.player\n" + id da criação + "\n" + id do utilizador`)): a mesma pessoa
tem sempre o mesmo e para todos na sala, outro em cada
jogo, e por si só não leva à conta. Quem tirasse o id de uma conta da
sua própria app (está lá o das pessoas com quem partilha uma conversa) podia verificar se é a
mesma; tornar isso impossível exigia perguntar ao servidor por cada pessoa, e dizer-lhe quem joga o quê.
A imagem é um JPEG pequeno na
própria mensagem, nunca um endereço. Sem `profile.basic` o nome é "Player" e
não há imagem. O base32 é em maiúsculas, `A` a `Z` e `2` a `7`.

`look` é a personagem da pessoa, a mesma nos jogos 3D: um texto curto que
[worlds.md](worlds.md), 5.1 descreve. Faz-se na app, em frente a um espelho, e
guarda-se na conta e no telemóvel. Quem não fez nenhuma é a que sai da
sua conta, e ao jogo não se diz qual das duas é. Vai com `profile.basic`, e só para um jogo que
pediu `player` com `look: true`: até lá nem a resposta nem as pessoas de uma sala a têm.
Nenhum jogo a pode mudar.

A folha da primeira vez di-lo, mostra a cara ao lado do nome e tem um interruptor para ela, como para a
imagem. Com o interruptor desligado, ou com um nome inventado para um jogo, esse jogo recebe um look que é só dele:
o mesmo de cada vez, outro no jogo seguinte, e tirado de uma coisa que o jogo não conhece, por isso não o distingue.
Quem disse que sim a um jogo antes de isto se perguntar fica como está com a imagem, e uma linha por cima do jogo
diz-lho uma vez, com a maneira de não a mostrar. Da primeira vez de todas que um jogo a pede, uma linha diz que ela
existe e onde se muda, e nunca mais.

O `@zwosocial/games` dá-a com `zwo.player({ look: true })` e como `look` de cada pessoa numa sala, e diz
`zwo.on('look')` quando é outra, e `person` numa sala quando um nome, uma imagem ou um look chegou tarde ou mudou.
O Godot tem `Zwo.player(true)`, `look_changed` e `person_changed`, e o Unity `PlayerAsync(true)`, `OnLookChanged` e
`OnPersonChanged`.

Numa sala cada telemóvel diz, selado como as jogadas, o nome da sua própria pessoa para este jogo,
o seu `look` e se a imagem pode ser mostrada, e nada de mais ninguém. Um look que não é nenhum
conta como não haver. Numa live quem vê pode ler o look, tal como o nome (6.1). A imagem é feita pelo
telemóvel que a mostra, a partir da que o servidor deixa ver à sua pessoa: quem mostra a sua só a
contactos não a mostra a mais ninguém através de um jogo. Enquanto um telemóvel não o disser, a pessoa
é "Player" para um jogo de um criador, e tem o primeiro nome num dos nossos. Di-lo outra vez quando
muda: um sim a meio de uma chamada, outro nome, ou outro look.

### 5.4 Progresso

`storage` guarda até 64 KB para cada jogo e conta. Vive no telemóvel e,
quando a pessoa tem rede, também no servidor, para outro telemóvel continuar
dali: `GET` e `PUT /api/creations/:id/save`, `{ data, turn }`. Ganha o `turn` mais
alto: um mais baixo, ou outro com o mesmo, é `409 { error: "older", data, turn }` com
o que fica. Sem nada guardado, `data` é null e `turn` 0. Um telemóvel lembra-se do `turn`
em que o servidor concordou por último e de que nomes mudaram nele desde então, e envia esse `turn` mais um,
por mais tempo que tenha estado sem rede e por mais que tenha escrito entretanto. Com `409` fica com o que lá está, põe
por cima só os nomes que mudaram neste telemóvel, e envia isso. Guarda-se cifrado em
disco, mas não é cifrado de ponta a ponta, e a documentação di-lo. De quem é e de que jogo está
escrito em hashes. Desaparece ao fim de dois anos sem abrir o jogo. Tirar um jogo de um telemóvel
apaga-o ali e em mais lado nenhum; "Esvaziar" apaga-o em todo o lado. Uma versão em teste guarda o seu
à parte, só naquele telemóvel: começa com uma cópia do que a pessoa tinha, e um teste que o estrague não estraga
mais nada. O que há de novo numa versão
em teste funciona para quem a testa, aqui e nas tabelas.

### 5.5 Tabelas

`POST /api/creations/:id/scores` `{ board, score, chat_id? }` e
`GET …/scores?board=&scope=chat|friends|all&chat_id=`. O manifesto diz o que é
melhor e o que é possível; o que fica de fora é recusado, e um resultado que está
fora para quem lê não está na tabela dele. A tabela de uma conversa é vista por quem está
nela, tenha escolhido o que tiver escolhido. Um resultado jogado dali é também o melhor dessa
pessoa em qualquer lado: com `friends`, vê-o quem tem com ela uma conversa a dois aceite, e um
grupo em comum não chega; com `all`, toda a gente, se ela o escolheu. "Quem me vê nas
classificações" é essa escolha: amigos, toda a gente ou ninguém.
Um telemóvel pode mentir, e a tabela diz "como cada telemóvel o contou".

A primeira responde `{ best, rank, new }`: o melhor desta pessoa, na conversa se houver
uma, e o lugar dela. A segunda, `{ board, scope, rows: [{ rank, user_id, name, username,
avatar, score, me, at }], me, shown }`, com `username` como em 4.7, até 100 linhas, a linha de quem pergunta mesmo quando
está mais abaixo, e a quem são mostradas (`friends`, `everyone` ou `nobody`, a escolha
dos jogos de mesa). `board` pode faltar onde há uma só, e só aí: com mais é recusado
com `no_board`, na app e no Studio. O que não pode ser é `422
impossible_score`, e um jogo que não pediu tabelas recebe `403 not_asked_for`.

---

## 6. Salas

Uma sala é uma mesa do módulo `play` cujo jogo é `web:<id>`. Lugares, convites,
quem pode entrar, quem vê, bloqueios e denúncias são os mesmos dos
jogos da casa. A mesa mantém a versão com que começou, para que uma versão nova não
mude a página debaixo de quem está a jogar.

### 6.1 Por onde vão as jogadas

Pelo LiveKit, no nosso próprio servidor, e nunca pela API:

- numa mesa só dela, uma sala de dados chamada `game:<id da mesa>`:
  `GET /api/play/tables/:id/wire` → `{ url, token, room, seat }`. Quem tem lugar
  pode enviar; quem vê só recebe, e é o LiveKit que o impõe, e o direito segue
  o lugar (`PUT /api/play/tables/:id/seat`);
- numa chamada ou numa live, a sala que já está aberta, no tópico `zwo.game`, e então
  `/wire` responde `{ place, seat }`.

Cada pacote vai selado com a chave da mesa (`nacl.secretbox`), que o
servidor nunca tem. Cada um sela com uma chave feita dela só para si, com um número
que só sobe, para que nada possa ser enviado outra vez nem passar por ser de outra pessoa. O
telemóvel que abre a mesa faz a chave. Quem a tem e está no lugar mais baixo envia-a a
cada um que chega, selada para ele com as mesmas sessões das mensagens
(`encryptForPeerOrFail`), no tópico `zwo.key`: `{ t: "key", box }` a um, e
`{ t: "gave", to, kid }` a todos. Um telemóvel com lugar que passado um instante não a tenha pede com
`{ t: "none" }`. Uma caixa que não vem selada não é de ninguém.

Uma chave diz para que versão da mesa foi feita: na caixa vão `key`, `gen` (a `version` da
mesa) e `has` (quem já a tem), e `kid` faz-se das duas primeiras. Quando alguém deixa a mesa
de vez, e não só a rede, quem está no lugar mais baixo faz uma nova, e o que se diz depois
não abre com a anterior. De várias chaves fica a de `gen` mais alto, e de duas com o
mesmo a de `kid` mais baixo, em todos os telemóveis e venham por que ordem vierem. Um `gen` a que a mesa
ainda não chegou espera até lá chegar. Um telemóvel tem até seis com que abrir, e uma melhor entra sempre.
Abre uma caixa de cada vez de cada pessoa, e depois de uma que não serviu demora mais a olhar para a seguinte.

Numa live as jogadas são tão públicas como a live, toda a gente tem a chave, e a mesa di-lo.

### 6.2 O que um jogo recebe

```ts
const room = await zwo.rooms.join();       // null quando a pessoa disse que não
room.me; room.players; room.watchers; room.host; room.isHost;
room.on('join' | 'leave' | 'away' | 'seat' | 'person' | 'host' | 'message' | 'state' | 'player' | 'turn' | 'back' | 'end', …);
room.send(data, { to?, fast? });           // fast: pode perder-se, nunca espera
room.set('round', 3); room.get('round');   // igual para todos
room.me.set('x', 12); player.get('x');     // de um jogador, visto por todos
room.smooth(player, 'x');                  // o mesmo, a ir de um valor ao seguinte
room.turns();                              // de quem é a vez, e next()
room.time();                               // o mesmo relógio para todos
room.random(name?);                        // os mesmos números para todos
```

Entre a app e o jogo, tudo isto vai em lotes, no máximo um por
imagem. Da app, `{ room: [ … ] }`:

| | |
|---|---|
| `["here", { seat, me, people, host, state, mine, seed, clock }]` | tudo, ao entrar e depois de cair. `people`: `[{ id, name, avatar?, look?, seat }]`, onde `seat` é `null` para quem vê; `state`: `{ chave: valor }`; `mine`: `{ jogador: { chave: valor } }`; `clock`: as horas da sala agora, em ms |
| `["in", pessoa]`, `["out", id, fell?]`, `["seat", id, seat]`, `["host", id]` | quem está lá. `in` vem outra vez quando só mudou o nome, a imagem ou o look, e `host` é `null` enquanto não houver lá ninguém que jogue. `fell` é `true` quando é só a rede e o lugar está guardado (6.4): `in` quando voltam, ou `out` sem ele quando se foram |
| `["msg", id, data]` | alguém enviou isto |
| `["set", chave, valor, id]`, `["mine", id, chave, valor]` | sem valor, foi tirado |
| `["clock", time]` | as horas da sala agora: quando o relógio deste telemóvel se afastou delas, e umas vezes nos primeiros dez segundos depois de `here`, para um jogo que estava ocupado a abrir quando veio |
| `["back", { missed }]` | aqui outra vez (6.4) |
| `["slow"]` | deitou-se alguma coisa fora por ser de mais |
| `["end", why]` | `left`, `closed`, `removed` ou `lost` |

Do jogo, `{ type: "room", do: [ … ] }`:

| | |
|---|---|
| `["msg", data, { to?, fast? }]` | `to`: ids |
| `["set", chave, valor]`, `["mine", chave, valor]` | sem valor, tira-se |

Um jogo vê logo o que põe. Quando isso se cruzou no caminho com alguma coisa que
outra pessoa pôs com o mesmo nome, a app diz qual das duas fica: um `set`
com o id deste telemóvel se for a sua. `avatar` é sempre um endereço `data:`.
`room.turns()` guarda de quem é a vez no estado da sala, na chave `turn`.

`here` pode vir mais do que uma vez: sempre que o jogo pede `join`, depois de uma queda, e quando
alguma coisa que o jogo fez se perdeu no caminho para a app. É sempre tudo. Quem caiu também
está em `people`, e segue-se `["out", id, true]` por cada um.

### 6.3 Quem decide

O **anfitrião** é quem está no lugar mais baixo de entre os presentes. Não é um papel
em que o jogo tenha de pensar: `room.set` funciona para qualquer um, e vale o último que foi
escrito. Um jogo que precisa de um árbitro deixa `room.isHost` fazê-lo. Quando o anfitrião
sai, o lugar seguinte passa a sê-lo, todos ouvem `host`, e como cada
telemóvel tem o estado todo, o novo continua dali. `host` ouve-se com `null` enquanto não houver ninguém sentado.

### 6.4 Cair e voltar

Cada telemóvel guarda o estado da sala e as últimas 256 mensagens de cada jogador. Um
telemóvel que volta dentro dos 45 segundos em que um lugar está guardado diz o que tem,
o anfitrião envia o que falta por ordem, e o jogo ouve `back`. Se se perdeu
demasiado recebe só o estado, com `back({ missed: true })`. Entretanto os jogos dos
outros mantêm esse jogador, marcado `away`: um telemóvel pousado dez segundos não custa ao dono
nenhuma vez.

Um telemóvel que mostra outra coisa é o mesmo: uma chamada por cima do jogo, outra app à frente, ou outro separador.
Enquanto o jogo está em pausa não diz nada na sala e não ouve nada, em todas as plataformas. Ao fim de cinco
segundos está `away`, e se era o anfitrião decide o lugar seguinte. Quando o jogo se volta a ver,
volta como depois de uma queda. Uma folha da app por cima do jogo não o põe em pausa quando há outros à mesa.

Quem volta, ou só vê, tem do anfitrião o que perdeu. Por isso um anfitrião que não seja a
nossa app pode deixar de fora ou mudar o que alguém ausente disse por último, e o que se diz a quem vê.
Não o pode fazer a quem lá estava para o ouvir.

### 6.5 Limites

Oito lugares e 16 pessoas ao todo. Uma mensagem para uma sala tem até 16 KB; o estado de
uma sala até 64 KB. Cada telemóvel envia até 60 mensagens por segundo, juntas pela app
em 20 pacotes no máximo. O que passa deita-se fora e diz-se ao jogo uma vez; um telemóvel
que grita não é ouvido pelos outros, e não lhes atrasa a app. Só se conta
`msg`: do que é `set`, e do que é `mine`, um pacote leva o último valor de
cada chave, por isso um jogo pode dizer onde está em cada imagem.

O que um jogador põe de seu tem até 8 KB ao todo, nomes incluídos, e os SDKs dizem-no em vez de enviar mais. Um telemóvel envia até 64 KB por segundo ao todo.
`fast` é para até mil letras: mais do que isso vai na linha, como se não o fosse. Do
jogo para a app, as mensagens de uma sala são até 240 de seguida e 240 por segundo; depois disso não se
ouvem, e ao jogo diz-se `here` outra vez.

### 6.6 A mesa

As mesmas rotas dos jogos da casa, com estas para um jogo numa página. Uma app diz que as
conhece com `?web=1`; sem isso, estas mesas não estão em nenhuma lista e respondem 404, para que uma
app mais antiga nunca encontre um jogo que não sabe desenhar.

- `game` é `web:<id>`, e `web` é `{ id, build, name, seats }`. `POST /api/play/tables` e
  `/chats/:id` ficam com a versão que há agora; uma que já não existe é `409 old_build`.
- A mesa está sempre em `lobby`: nunca começa, não tem vez nem pontos. Quem tem `seat`
  abaixo de `web.seats` joga, e os outros veem, até 16 ao todo. Quem liberta um lugar deixa-o ao
  primeiro que vê e não disse que só quer isso (`watching`).
- `POST …/join { watch? }`; `PUT …/seat { play, to? }`: jogar, só ver, ou dar o lugar.
- Para quem está fora da mesa os eventos são `play.web.invite`, `play.web.answer` e
  `play.web.place`; à mesa são os de sempre.
- Uma jogada numa mensagem (`web`) pode levar `table`: o seu cartão é a entrada enquanto a mesa está aberta.

**Uma versão em teste** também tem mesas, abertas dos mesmos sítios. `POST /api/play/tables`,
`/chats/:id` e `/places/:kind/:id` recebem `build`, a versão que está no ecrã; sem isso, é a
da galeria ou, se nunca lá esteve, a que esta pessoa testa. `web` tem então
`channel` (`beta` ou `dev`) e `by`, o nome de quem a faz.
Só entra quem pode correr essa versão: num `beta`, os seus testadores e o criador. A mais
alguém à porta o cartão diz `can: "testing"`, e `join`, um convite e abrir uma são `403
test_only`; a app diz que está em teste e a quem pedir, ou mostra o convite que a pessoa
tem. Não está na página inicial de quem não pode entrar. A mesa mantém a versão até acabar,
venha o que vier para o teste depois, e quem é tirado do teste perde o lugar.

Duas versões não jogam juntas: uma mesa de um teste, uma de outro teste e uma da galeria são
três mesas, mesmo na mesma conversa. Por isso uma **sessão de um computador** (`dev`), que só abre numa
conta (4.6), tem uma mesa só dessa conta. Serve para o jogo estar numa sala e
para o criador ver o que ele lá faz, com uma rede que cai ou é lenta, e a app di-lo
logo: para jogar com amigos, vai para o teste. Num computador, o Studio tem os telemóveis de várias
pessoas. Cada vez que se guarda há uma mesa nova, com a versão nova.

---

## 7. Mods

### 7.1 O motor

QuickJS (quickjs-ng, numa versão fixa), compilado para WebAssembly e daí para C, que vai
dentro da app (`mobile/modules/zwo-engine`). Por isso o motor só toca nos seus
próprios 32 MB: uma falha nele, ou um script que encontre uma, acaba com o mod e não com a app.
O mesmo `engine.wasm` corre na versão do browser, no Studio e nos
testes, por isso um mod porta-se da mesma maneira em todos. `core/build.sh --check` faz o C
e o WebAssembly outra vez e compara-os com o que está no repositório.

- Cada mod tem um motor e um thread só seus.
- Cada ciclo do motor olha para uma bandeira, por isso tudo pode ser parado a qualquer
  momento: 1,5 s para carregar, 400 ms para um acontecimento, 120 ms para uma imagem, sempre tempo do
  processador. Pode trabalhar três quartos do tempo para sempre, e o tempo todo durante 6 s.
- Nada de `eval`, nem `Function`, nem `import` dinâmico, nem `WebAssembly`, nem
  `SharedArrayBuffer`. O script é compilado uma vez, e o compilador é tirado
  antes de correr a primeira linha.
- Começa quando há no ecrã alguma coisa para ele fazer, e é parado 30 s
  depois de não haver. O que oferece fica lembrado, por isso uma conversa abre sem começar nenhum.

### 7.2 O que entra e o que sai

Texto em JSON, nos dois sentidos, até 256 KB cada, e até 1 MB por segundo vindo do mod.
O que é maior vai em pedaços (`part`), até 1 MB. Um mod que diz mais, que diz alguma coisa que a
app não percebe, ou que custa à app mais de 0,3 s de cada segundo a ouvir, é parado.
Pode pedir 150 coisas de seguida e depois 50 por segundo: o que passa fica de fora, a consola
di-lo, e uma ação sobre o que se partilha é desfeita. As palavras de um canvas e o que se guarda não contam. A
ponta do mod é o runtime (`sdk/mod/src/runtime`), que a app carrega antes do
script; a da app é `mobile/data/mods/host.ts`, que não sabe nada de React
Native: o que a app faz por um mod é-lhe dado como portas (`Doors`).

Um mod começa com `globalThis.__start`: quem, onde, tema, língua, o que foi permitido,
os seus ficheiros e o que guardou. Depois disso:

| Quem | Mensagem | |
|---|---|---|
| app | `look`, `grants`, `chat` | mudou o tema, uma permissão ou a conversa |
| app | `event` com `name` e `data` | `command`, `button`, `action`, `receive`, `compose` |
| app | `open`, `close`, `touch`, `canvas` | um lugar no ecrã, e o que um dedo lá fez |
| app | `shared`, `shared.lost` | ações pela sua ordem, e com `from` como as coisas estavam antes delas, o que toma o lugar do que lá havia; uma que não saiu é desfeita |
| app | `reply` | a um `call`, com `value` ou `error` (`code`, `message`) |
| app | `rest` | entrega o que só tu sabes, de todas as conversas: podes ser parado, ou alguém está a perguntar |
| mod | `ready` | o script foi lido até ao fim, e já disse tudo o que oferece |
| mod | `has` | o que oferece: um comando, um botão, uma ação, um tipo, um ecrã, palavras com um efeito |
| mod | `draw` | o que mudou numa árvore. A primeira mudança vai logo, e as seguintes juntas, a cada 16 ms |
| mod | `call`, `do` | pedir alguma coisa com resposta, e sem ela |
| mod | `part` | um pedaço do texto de uma mensagem grande de mais para uma só |
| mod | `log`, `words`, `broken` | a consola; as palavras que um canvas escreve por número; um componente partiu |

Tudo o que vem de um mod é lido para uma forma conhecida, e contado. Um mod só abre um ecrã
até 5 s depois de um toque em alguma coisa sua, um por toque (um dedo que continua a mexer-se é o mesmo), e só envia até
15 s depois. Vibra até 10 s depois. Um som sem toque nos últimos dois minutos é um som
por cima da conversa, e pede `chat.effects`. O que oferece sem a permissão para isso (uma
ação numa mensagem, um ecrã na lista de mods, mudar o que se escreve, palavras com
um efeito) fica de fora, e a consola di-lo.

### 7.3 Ecrãs

O script escreve JSX com componentes de função e hooks, como em React. Um pequeno
reconciliador dentro do motor envia só o que mudou, e a app desenha-o com os seus
próprios componentes e o tema em vigor. O que uma árvore pode ter é uma lista fechada
(`sdk/mod/src/ui.ts` de um lado, `mobile/data/mods/nodes.ts` do outro); o que não está
nela deita-se fora, e os números ficam dentro do que cabe. Até 2000 nós em cada
vista, 24 de fundo, cada um dentro de uma só coisa. A barra por cima de um ecrã e o título de uma folha são
da app, e dizem sempre o nome do mod. Nada de um mod se desenha fora do seu lugar.

Um mod conhece as pessoas por um id, e pelo nome só com `chat.context` (a sua própria pessoa, com
`profile.basic`). `<Name of={person} />` é escrito pela app, por isso um mod que não pode saber quem
alguém é pode mesmo assim desenhar o nome.

### 7.4 Mensagens

Uma mensagem de um mod é uma mensagem de texto cujo corpo selado diz também que mod, que
tipo e os seus dados:

```json
{ "zl1": { "text": "Yara abanou a conversa", "mod": { "id": "ao.exemplo.abanar", "v": "1.0.0", "n": "Abanar", "t": "abanar", "d": { }, "k": "mzxw6ytboi2dcnjs" } } }
```

`n` é o nome dele, para quem não o tem. `k` é aquilo por que o mod conhece a mensagem:
16 letras ao acaso, as mesmas em todos os telemóveis. Sem `t` são palavras simples que o
mod enviou. Por isso uma app que não sabe nada de mods mostra as palavras. Uma que sabe mostra o
desenho do próprio mod se estiver instalado, ou as palavras, e por baixo sempre "via" e
o nome, com "Instalar" quando não está lá. O nome é então só o que diz o outro
telemóvel, por isso tem o id ao lado. Nunca se procura sozinho: isso
diria ao servidor quem o recebeu.

O estado que uma conversa partilha não viaja como mensagens. É uma lista ordenada de entradas
seladas que não faz notificação, nem marca de não lido, nem linha na lista:

| | |
|---|---|
| `POST /api/chats/:id/shared` `{ "body" }` | `201 { "seq", "created_at" }`. `seq` sobe um em cada conversa |
| `GET /api/chats/:id/shared?after=41&limit=200` | `{ "entries": [{ "seq", "sender_id", "body", "created_at" }], "first" }`, a mais antiga primeiro. `first` é a mais baixa que esta pessoa pode ter. Quando há algumas e não pode ter nenhuma (eram de antes de ela chegar, ou foram deitadas fora), é o último número + 1, e 0 só onde nunca se partilhou nada |
| socket `chat.shared` | a mesma entrada, a todos na conversa e aos outros telemóveis de quem a enviou |

Até 64 KB cada, 160 por minuto por pessoa e conversa, guardadas 180 dias, e no máximo 2000
e 4 MB por conversa, no servidor e no telemóvel. Pede `message.send`. O servidor vê quem escreveu e quanto, e não de que mod é. Dentro:

| | |
|---|---|
| `{ "m": mod, "n", "a", "x", "k", "z" }` | uma ação: sobre o quê, qual, com quê, uma palavra só dela, e 16 letras ao acaso que a app acrescenta. O mesmo `z` da mesma pessoa num `seq` mais à frente é o servidor a dá-la outra vez, e não conta |
| `{ "m": mod, "ask": true }` | alguém chegou depois, não consegue abrir o que é de antes, e pergunta como estão as coisas |
| `{ "m": mod, "u": seq, "s": { } }` | como estavam as coisas depois de `seq`: responde um telemóvel, o primeiro que lá chegar |
| o mesmo com `"f": 1` | o melhor que alguém tinha, já que ninguém que tenha tudo respondeu |

Um telemóvel calcula sozinho como as coisas estão, desde a primeira ação, e guarda-o (`states`, depois de
`upto`). Guarda também a partir de onde viu todas as entradas, e qual foi a última ação de cada mod que deixou ir para
fazer espaço. Assim um mod que faz muito não tira nada a um que está calado. Falta-lhe alguma coisa quando o que
guardou acaba antes de uma ação que nunca teve, ou que já não tem. Então pergunta, e acredita na primeira resposta depois da
sua pergunta que diga como estavam as coisas nessa entrada ou mais à frente: por isso a quem chega pode mentir quem responder primeiro, e
mais ninguém. Procura a resposta no registo, por isso os dois não têm de lá estar ao mesmo tempo. Entretanto continua
com o que tem, e nem o guarda nem o diz a outros como se fosse tudo.

Ao fim de dez minutos sem resposta já não há ninguém que tenha tudo, ou não está. Então quem perguntou diz o melhor
que tem, marcado como tal, e todos a quem falta alguma coisa continuam dali, juntos. Quando volta alguém que
tem mesmo tudo, a sua resposta toma o lugar dessa.

Uma entrada que não abre guarda-se e tenta-se outra vez durante três dias, cada vez menos, porque a chave
de um grupo pode vir um instante depois dela. Quando abre, tudo o que foi calculado sem ela faz-se
de novo: o que está guardado diz quais faltavam, e um telemóvel a quem falta uma não diz que tem tudo. Uma
que chegou há menos de 10 minutos e ainda está fechada impede um telemóvel de responder. Tudo isto conta desde que
a entrada chegou a este telemóvel, e a hora de uma pergunta é a do servidor, por isso um relógio errado não muda nada.

Uma resposta vai numa só entrada, por isso um estado acima de 44 KB (em bytes, e um `ã` são dois) não se pode dizer a quem chegar depois. A consola
di-lo. Um estado passa por JSON depois de cada ação, por isso o que o JSON não sabe dizer (`Infinity`, um `Map`, uma
data) é igual em todos os telemóveis. Duas versões de um mod cujas ações fazem coisas diferentes dão
estados diferentes na mesma conversa: quem muda o que uma ação faz dá-lhe outro nome.

Um telemóvel que não é como devia pode escrever aqui qualquer coisa, por isso cada ação olha para quem
a faz (`by.id`) e para o que lhe dão. `by.random()` vem de `seq`, do momento que o servidor
escreveu e da palavra da ação, por isso ninguém o sabe antes de a ação ser feita. Uma ação não usa nada
que possa ser diferente de um telemóvel para outro.

### 7.5 Canvas

`onFrame` desenha num contexto cujas chamadas se escrevem como números num só buffer
(quem os lê é `mobile/data/mods/canvas.ts`). A app faz disso uma imagem de Skia, e um
browser desenha-o no seu canvas. O script nunca toca na placa gráfica. Pede-se uma imagem
a seguir à outra, nunca duas ao mesmo tempo. Tem até 131 072 números e 20 000 letras, e 60 ms
da app: o que sobrar não se desenha. Depois de uma que demorou, a app descansa outro tanto, por isso desenhar
nunca lhe leva mais de metade do tempo.

### 7.6 Guardar, rede e o telemóvel

`storage.local` é 1 MB para cada mod, com os nomes das chaves, na base de dados cifrada do telemóvel, e
desaparece quando o mod é tirado. Escreve-se lá no máximo de 0,4 em 0,4 s, e quando o mod pára. `network` passa pela app: https, só os sites
do manifesto e nunca para onde um deles a mande, sem cookies, nada da pessoa nos
cabeçalhos, 15 s, até 1 MB por resposta, 10 chamadas de seguida e 30 por minuto. Uma foto, uma gravação e uma posição
dão-se uma de cada vez, cada uma com uma folha da app, e nunca a própria câmara.

Os ids das pessoas, da conversa e de uma mensagem são feitos para cada mod (5.3), por isso dois mods
não podem juntar o que sabem.

### 7.7 Testes

`@zwosocial/mod/testing` (`sdk/mod/testing`) é um grupo de telemóveis para o Node: o motor,
o runtime e a ponta da app da linha, sem ecrã e com um tempo só seu.

---

## 8. Temas

Um documento `yo.design` v1 com as imagens ao lado, nomeadas pelo caminho no pacote.
Tudo o que ele pode dizer é uma coisa que a app desenha, tanto numa conversa como na lista e no Studio
(`mobile/data/chat-wears.ts`, preso por um teste), e o que está escrito por cima de uma cor dele afasta-se dela o que a
leitura precisar. `wallpaperPattern`, `chatHeaderCompact`, `enterSends` e `squircleCorners` já não estão
no formato: um ficheiro que os tenha abre, e as verificações dizem que não fazem nada (`theme.gone`).
Instalar põe-no ao lado dos que lá estavam; usá-lo é um toque, e voltar
ao de antes é outro. Os temas que as pessoas já têm não mudam.

Um feito e enviado do telemóvel ("Publicar", no editor) é `tema.<handle>.<nome>`,
com um número a seguir quando já está ocupado. As suas imagens são `screens/1.jpg` e `screens/2.jpg`,
uma conversa de dia e de noite.

## 9. Filtros

`filter.json`, formato `zwo.filter` versão 1:

```json
{
  "format": "zwo.filter", "version": 1,
  "steps": [
    { "matrix": [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0] },
    { "lut": "lut.png", "with": { "amount": "$strength" } },
    { "shader": "grain.sksl", "images": { "paper": "paper.webp" }, "with": { "much": 0.4 } },
    { "picture": "frame.webp", "fit": "cover", "blend": "over" }
  ],
  "controls": [{ "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }],
  "thumbnail": "thumb.webp"
}
```

Um só ficheiro para a foto, o vídeo, a live e a chamada. Os passos correm por ordem na
placa gráfica, com o Skia, cada um sobre o que o anterior deixou, por isso a mesma receita
dá a mesma imagem em todos os telemóveis, num browser e no Studio.

### 9.1 Os passos

| Passo | O que faz | O que pode dizer |
|---|---|---|
| `matrix` | 20 números, 4 linhas de 5: de quanto vermelho, verde, azul e alfa se faz cada cor, e o que se lhe soma, de 0 a 1. Nenhum acima de 255 | `with.amount` |
| `lut` | uma tabela de cores. 512 por 512, ou uma tira de N quadrados de N, com N de 16 a 45 (1024 por 32 é N = 32). O vermelho vai ao longo de um quadrado, o verde para baixo, e o azul de um quadrado para o seguinte. PNG ou WebP sem perdas: um JPEG perde cores | `with.amount` |
| `shader` | um programa em SkSL, num ficheiro só seu | `with`, `images`, `linear` |
| `picture` | uma imagem por cima | `fit`: `cover` (o de defeito), `contain`, `fill`. `blend`: `over` (o de defeito), `multiply`, `screen`, `overlay`, `darken`, `lighten`, `add`. `with.amount` |

`amount` é quanto do passo há por cima do que vinha antes, de 0 a 1. Um valor em
`with` é um número, uma lista de até 4, ou `"$id"`: onde a pessoa tiver esse controlo.

`thumbnail` é a imagem com que a galeria mostra o filtro. Sem ela é a primeira
das `screens`.

### 9.2 O que um shader recebe

`half4 main(float2 at)` dá a cor do ponto `at`. Um shader declara o que usa disto:

| | |
|---|---|
| `uniform shader image` | a imagem até ali. `image.eval(at)` |
| `uniform float2 size` | o tamanho da imagem, em pontos |
| `uniform float time` | segundos desde que começou, de volta a 0 depois de 3600. Numa foto é sempre 0 |
| `uniform float seed` | de 0 a 1, outro em cada foto e vídeo, e o mesmo do princípio ao fim |
| `uniform float2 touch` | onde está um dedo, de 0 a 1, e -1 enquanto não houver nenhum |
| `uniform shader <nome>` | cada imagem de `images`. Repete-se para todos os lados |
| `uniform float2 <nome>Size` | quantos pontos tem essa imagem |
| `uniform float`, `float2`, `float3`, `float4` | cada valor de `with`, pelo nome |

- **As coordenadas** são pontos da imagem, a partir do canto de cima à esquerda. Uma foto tem dez vezes os pontos
  do visor, por isso o que se mede mede-se em relação a `size`.
- **As cores** são sRGB, de 0 a 1, multiplicadas pelo seu alfa. Com `"linear": true` no
  passo, o shader recebe e dá a luz como ela é, e converte-se o que está à volta.
- As imagens de `images` leem-se como são, sem cópias mais pequenas: um shader que olhe
  para uma de longe vê-a a tremeluzir.
- Os nomes são letras, algarismos e `_`, sem dois `_` seguidos, e nenhum dos de cima.

### 9.3 Os limites

| | |
|---|---|
| Passos | 8 |
| Controlos | 8, com nome nas duas línguas |
| Imagens de um shader | 4, até 2048 pontos de lado |
| Texto de um shader | 16 KB |
| Valores em `with` | 16 |
| Olhares para uma imagem, por ponto | 64, em todos os passos juntos. Os ciclos contam as vezes que correm |
| Ciclos | `for`, com um fim que é um número |

O `zwo check` e o Studio compilam cada shader, e dizem o que está mal com a linha
(`filter.shader`), o que pede de mais (`filter.slow`, um erro acima de 4000 e um aviso acima de
1200, onde 1 é mais ou menos uma operação por ponto), e o que se dá e nunca se usa
(`filter.unused`). O servidor não tem placa gráfica: obriga à forma e aos tamanhos, e deixa
os shaders a quem revê. A app compila-os outra vez antes de desenhar um.

### 9.4 Quando um telemóvel não aguenta

A app mede quanto cada imagem demora na placa. Ao longo de 45 imagens acima de 16 ms (12 ms numa live
ou numa chamada), trabalha numa imagem mais pequena: três quartos, e depois metade. Se não chegar,
tira o filtro, di-lo, e a câmara, o vídeo ou a chamada continuam sem ele. Um telemóvel
que aquece passa sozinho à imagem mais pequena. O Studio faz e diz o mesmo.

Um filtro de outra pessoa que feche a app duas vezes não se tenta outra vez até à sua versão seguinte.

### 9.5 Feito no telemóvel

"Criar", na fila dos filtros: uma foto, dez controlos e uma curva. O que sai é um pacote como
outro qualquer: uma tabela de 1024 por 32 em `look.png`, e `edges.sksl` e `grain.sksl` (com `grain.png`)
quando foram usados. Envia-se como diz a secção 4.3, como `filtro.<handle>.<nome>`.

### 9.6 Quem o desenha

- **Telemóveis**: `mobile/modules/zwo-lens`. C++ sobre Skia (`cpp/`), em OpenGL ES 3 no Android e em
  Metal nos iPhones. As imagens vão da câmara ou do descodificador para a placa, e daí para o
  ecrã e para o codificador, e nunca passam pelo processador. No Android o núcleo é compilado para dentro de
  `librnskia.so`, com um patch do React Native Skia: essa biblioteca esconde os símbolos do Skia que tem,
  e um segundo Skia pesaria 3 a 5 MB por tipo de processador. O nosso junta cerca de 0,1 MB, comprimido.
- **Browsers e o Studio**: `mobile/data/lens/run-web.ts`, sobre CanvasKit, que só vem quando
  se pede um filtro pela primeira vez (2,9 MB).
- **Imagens paradas em JavaScript**: `mobile/data/lens/painter.ts`, sobre React Native Skia. É também o que
  resta a um telemóvel onde o módulo não consegue começar: filtros em fotos, e nenhum no que se mexe.
- Os três desenham o mesmo programa, que `mobile/data/lens/program.ts` faz de uma receita.
  `mobile/modules/zwo-lens/tests/same.ts` desenha todos os nossos nos três e compara-os,
  ponto a ponto: nenhuma cor pode estar a mais de 2 em 255, a não ser 3 pontos em 10 000, em
  contornos duros, que podem estar a 4.

---

## 10. A linha de comandos e o Studio

O `zwo` (`sdk/cli`) faz, corre, verifica e envia. O `zwo dev` abre o **Studio** no
browser: até 8 telemóveis lado a lado a jogar juntos, com qualquer tema, tamanho,
língua, tamanho de letra e rede, cada um com a sua personagem, uma consola, a fluidez, o que está guardado, e um código
para abrir a mesma coisa num telemóvel a sério. É lá que se faz um mundo 3D com as mãos
([worlds.md](worlds.md), 8). O `zwo mcp` dá tudo isto a um agente de código.

| Comando | |
|---|---|
| `zwo new [modelo]`, `zwo mod new`, `zwo game new` | começa por uma coisa que já corre. Um nome que não é de nenhum modelo faz um mundo 3D com esse nome |
| `zwo dev`, `zwo mod dev`, `zwo game dev [pasta]` | o Studio, e o código para o telemóvel |
| `zwo check [--fix]` | o que o servidor diria; `--fix` faz o ícone quadrado e fotografa um jogo que não tem capa |
| `zwo test` | `tests/*.test.ts`: um jogo joga-se num browser com tantos jogadores quantos pedir, e um mod nos telemóveis de `@zwosocial/mod/testing`. Um teste que importa `@zwosocial/world/testing` também não precisa de browser |
| `zwo build` | escreve o pacote |
| `zwo login`, `zwo logout`, `zwo whoami` | |
| `zwo beta`, `zwo submit`, `zwo withdraw` | para os testadores; para a revisão; para fora da revisão |
| `zwo status`, `zwo testers`, `zwo errors`, `zwo feedback`, `zwo stats`, `zwo publish` | o que aconteceu depois |
| `zwo mcp` | para agentes |
