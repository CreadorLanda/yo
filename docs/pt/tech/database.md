# 💾 Database

> Onde cada peça de dados vive, e porquê.

O ZwoSocial divide os dados por três stores com garantias diferentes:

| Store        | Onde         | O que guarda                                          | Encriptação        |
|--------------|--------------|--------------------------------------------------------|--------------------|
| PostgreSQL   | Servidor     | Metadados autoritativos, conteúdo público, envelopes pendentes | Em repouso (disco/KMS) |
| Redis        | Servidor     | Filas, cache, presença, pub/sub                        | Em repouso (disco) |
| SQLite       | Dispositivo  | Histórico completo, drafts, cache de contactos         | SQLCipher (por utilizador) |

Sem MongoDB — o Postgres trata dos dados estruturados; conteúdo com forma flexível vai como JSONB.

---

## PostgreSQL — servidor, autoritativo

Convenção: `snake_case`, PK UUIDv7, `created_at` / `updated_at` em todas as tabelas.

### Identidade

```sql
CREATE TABLE users (
  id              UUID PRIMARY KEY,
  phone_hash      BYTEA UNIQUE NOT NULL,         -- hash do telefone, nunca em claro
  username        VARCHAR(50) UNIQUE NOT NULL,
  username_public BOOLEAN NOT NULL DEFAULT TRUE,
  username_pending BOOLEAN NOT NULL DEFAULT FALSE, -- o nome foi feito pelo servidor; falta a pessoa escolher um
  display_name    VARCHAR(100) NOT NULL,
  bio             TEXT,
  avatar_uri      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE devices (
  id              UUID PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,                 -- "iPhone 15 Pro"
  platform        TEXT NOT NULL,                 -- ios | android | web | desktop
  push_token_enc  BYTEA,                         -- FCM/APNs, cifrado em repouso
  signal_identity BYTEA NOT NULL,                -- chave pública de identidade
  registered_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  id              UUID PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id       UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  token_hash      BYTEA UNIQUE NOT NULL,
  refresh_hash    BYTEA UNIQUE NOT NULL,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Bundles de pre-keys (Signal)

```sql
CREATE TABLE signed_pre_keys (
  device_id    UUID REFERENCES devices(id) ON DELETE CASCADE,
  key_id       INT  NOT NULL,
  public_key   BYTEA NOT NULL,
  signature    BYTEA NOT NULL,
  rotated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (device_id, key_id)
);

CREATE TABLE one_time_pre_keys (
  device_id    UUID REFERENCES devices(id) ON DELETE CASCADE,
  key_id       INT  NOT NULL,
  public_key   BYTEA NOT NULL,
  consumed     BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (device_id, key_id)
);
```

Os clientes repõem one-time pre-keys em batches; o servidor avisa quando o stock baixa.

Quando um dispositivo publica uma identity key diferente, as signed e one-time pre-keys anteriores são apagadas na mesma transação: um iPhone reinstalado continua a ser o mesmo dispositivo, mas já não tem as metades privadas dessas chaves.

### Mensagens

O servidor só guarda **envelopes ciphertext pendentes de entrega** — nunca texto em claro, nunca a longo prazo.

```sql
CREATE TABLE message_envelopes (
  id              UUID PRIMARY KEY,
  recipient_id    UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  sender_id       UUID NOT NULL REFERENCES users(id),
  ciphertext      BYTEA NOT NULL,                -- ciphertext da sessão Signal
  envelope_type   SMALLINT NOT NULL,             -- pre-key vs normal
  inserted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL           -- TTL curto, e.g. 30 dias
);
CREATE INDEX ON message_envelopes (recipient_id, inserted_at);
```

Quando o destinatário faz ack, o envelope é apagado.

### Grupos

```sql
CREATE TABLE groups (
  id              UUID PRIMARY KEY,
  name            TEXT NOT NULL,
  description     TEXT,
  avatar_uri      TEXT,
  owner_id        UUID NOT NULL REFERENCES users(id),
  history_mode    TEXT NOT NULL DEFAULT 'off',   -- off | view-only | full
  history_limit   INT,                            -- null = todas
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE group_members (
  group_id        UUID REFERENCES groups(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'member', -- owner | admin | member
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);
```

### Canais (broadcast público)

```sql
CREATE TABLE channels (
  id              UUID PRIMARY KEY,
  handle          TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  bio             TEXT,
  avatar_uri      TEXT,
  owner_id        UUID NOT NULL REFERENCES users(id),
  verified        BOOLEAN NOT NULL DEFAULT FALSE,
  category        TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE channel_posts (
  id              UUID PRIMARY KEY,
  channel_id      UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  body            TEXT,
  media_uri       TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE channel_comments (
  id              UUID PRIMARY KEY,
  post_id         UUID NOT NULL REFERENCES channel_posts(id) ON DELETE CASCADE,
  parent_id       UUID REFERENCES channel_comments(id) ON DELETE CASCADE,
  author_id       UUID REFERENCES users(id),
  anonymous       BOOLEAN NOT NULL DEFAULT FALSE,
  body            TEXT NOT NULL,
  pending         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Stories

```sql
CREATE TABLE stories (
  id              UUID PRIMARY KEY,
  owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_uri       TEXT NOT NULL,
  visibility      TEXT NOT NULL,                 -- contacts | except | close | public
  expires_at      TIMESTAMPTZ NOT NULL,          -- 24h–72h
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Posts e reels

```sql
CREATE TABLE posts (
  id                       UUID PRIMARY KEY,
  author_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind                     TEXT NOT NULL,                 -- post | reel
  caption                  TEXT NOT NULL DEFAULT '',
  visibility               TEXT NOT NULL,                 -- public | contacts | close | custom
  allow_comments           BOOLEAN NOT NULL DEFAULT TRUE,
  allow_anonymous_replies  BOOLEAN NOT NULL DEFAULT FALSE,
  comments_private         BOOLEAN NOT NULL DEFAULT FALSE,
  allow_reactions          BOOLEAN NOT NULL DEFAULT TRUE,
  stories_until            TIMESTAMPTZ NOT NULL,          -- até então está também entre os stories
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE post_audience (                             -- as duas listas de um post
  post_id  UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rule     TEXT NOT NULL,                                -- allow | hide
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE post_comments (
  id            BIGSERIAL PRIMARY KEY,
  post_id       UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id     BIGINT REFERENCES post_comments(id) ON DELETE CASCADE,  -- um só nível de respostas
  body          TEXT NOT NULL,                           -- 1 a 500 caracteres
  is_anonymous  BOOLEAN NOT NULL DEFAULT FALSE,          -- author_id fica guardado e nunca é enviado
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

`post_reactions` e `post_comment_reactions` têm uma linha por pessoa e emoji.
Quem vê um post é uma só expressão SQL, `audience.Post` em
`internal/platform/audience`, usada pela grelha, pelo post, pelos comentários e
pelos ficheiros. Os slides estão em `post_media`.

### Badges

```sql
CREATE TABLE badges (
  id              UUID PRIMARY KEY,
  code            TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  icon            TEXT NOT NULL,
  criteria        JSONB NOT NULL
);

CREATE TABLE user_badges (
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  badge_id        UUID REFERENCES badges(id) ON DELETE CASCADE,
  granted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_id)
);
```

### O que os criadores fazem (#753, #754)

Migrações `0130` a `0137`. Os ficheiros estão no disco, pelo seu hash (`PACKAGES_DIR`, `internal/platform/packstore`); estas tabelas dizem o que são.

| Tabela | Guarda |
|---|---|
| `creators` | uma conta que faz coisas: um handle, um nome, faltas. À parte da conta, que nada de público de um criador diz qual é |
| `creators_invited` | quem pode tornar-se um enquanto isso não é para toda a gente |
| `creator_computers`, `creator_logins` | linhas de comandos com sessão (só o hash do token), e as que pedem para entrar, durante dez minutos |
| `creations` | cada criação: de quem é, que versão está na galeria, como se mostra, e quantas pessoas lhe disseram que sim. Uma linha sem criador é um jogo da equipa |
| `creation_versions`, `creation_files` | o que foi enviado: estado, manifesto, avisos, selo, e o hash de cada ficheiro. Sem referência a `creations`, porque o que só se experimenta ainda não é de ninguém. `state_at` é desde quando está nesse estado, por um trigger, e é daí que se conta o que se deita fora passado um tempo |
| `creation_uploads`, `creation_upload_files`, `creation_sessions` | o que vem a caminho, e as pastas abertas num telemóvel, durante um dia |
| `creation_off`, `creation_off_seq` | o que nenhum telemóvel corre mais, e o número dessa lista. Fica quando um criador sai |
| `creator_answers` | o que um criador escreveu à equipa, sobre uma criação, uma versão ou a conta, e a resposta. Desaparece um ano depois da resposta, ou com a conta |
| `creation_favorites`, `creation_blocks`, `creator_blocks`, `creation_reports` | o que alguém marcou, escondeu ou contou à equipa. Uma denúncia fica quando a criação se foi com a conta do criador |
| `creation_testers`, `creation_invites`, `creation_runs`, `creation_errors`, `creation_feedback` | testes: quem disse que sim a um, e como correu. Um erro de uma versão da galeria não diz nada de quem foi |
| `creation_scores` | o melhor resultado de uma pessoa num quadro, por conversa e no total |
| `creation_saves` | o progresso. A pessoa e o jogo são hashes com chave e os dados vão cifrados, com chaves feitas a partir de `MESSAGE_KEY` |
| `creator_names_gone` | hashes dos handles e ids de quem saiu, escritos por triggers quando uma linha se vai. Mais ninguém fica com eles |
| `chat_shared`, `chat_shared_last` | as entradas seladas que os mods de uma conversa partilham, e o último número dado em cada uma |

**Não há nenhuma tabela de quem tem o quê.** O número em `creations.users` sobe uma vez por pessoa em 30 dias, por um hash com chave que vive no Redis. O que nomeia uma pessoa é o que ela própria fez: um favorito, uma denúncia, um resultado num quadro, um sim a um teste.

Uma versão de uma criação é `public`, uma espera em `review` e uma está com quem testa, seguras por índices únicos parciais façam dois pedidos o que fizerem ao mesmo tempo. O que segura mais de uma coisa pega nelas por esta ordem: o criador, a criação, as versões, o número da lista do que está desligado.

O que o tempo leva (`creators.Sweeper`): pedidos de entrada, envios, sessões e convites que acabaram; testes ao fim de 90 dias; os ficheiros de uma versão que não é das últimas dez, e ao fim de 30 dias os do que foi recusado, retirado ou acabou (180 para o que foi desligado); como correu, ao fim de 90 dias, erros ao fim de 180, comentários e denúncias fechadas ao fim de um ano, progresso em que ninguém tocou em dois anos; e depois cada ficheiro no disco de que nenhuma linha fala. `chat_shared` sai ao fim de 180 dias (`retention`).

**À mesa** (`0138`, `0139`, `0151`). `play_tables.players` é quem foi escolhido para jogar, vazio quando os lugares são de quem chegar primeiro. Um jogo numa página joga-se nas mesas do módulo `play`, onde `play_tables.game` é
`web:<id>`. `web_build`, `web_name` e `web_seats` são aquilo com que a mesa começou: uma versão nova não muda nada a quem está a jogar, e os
ficheiros dessa versão ficam enquanto houver uma mesa aberta com ela. `web_channel` está vazio na galeria e nos jogos da equipa, é `beta` numa
versão em teste e `dev` numa que está num computador, e `web_by` é quem a faz. `play_people.watching` é quem veio só
ver, e a quem não se dá um lugar que fique livre.

---

## Redis — servidor, efémero / hot-path

### Chaves

| Padrão de chave          | Tipo     | TTL    | Função                                   |
|--------------------------|----------|--------|------------------------------------------|
| `session:{token_hash}`   | hash     | sessão | Cache de token de autenticação           |
| `presence:{user_id}`     | string   | 60 s   | Online / heartbeat                       |
| `typing:{chat_id}`       | set      | 5 s    | Utilizadores a escrever                  |
| `rl:{ip}:{action}`       | counter  | janela | Rate limit                               |
| `mark:yes:{hash}`        | string   | 30 dias | Alguém disse que sim a uma criação, para contar uma vez. O hash tem chave e não diz nem quem nem o quê |
| `count:{o quê}:{quem}`   | counter  | janela | O que criadores, quem testa e mods podem fazer num espaço de tempo |

### Streams (filas)

| Stream                  | Produtor              | Consumidores            |
|-------------------------|-----------------------|--------------------------|
| `q:messages.deliver`    | Controller messages   | Workers de tempo real    |
| `q:push.send`           | Notifications svc     | Workers de push (FCM/APNs) |
| `q:media.process`       | Controller media      | Workers de média         |

### Pub/sub

Fan-out de tempo real entre instâncias da API: canais `rt:user:{user_id}` transportam frames WS serializados.

---

## SQLite — no dispositivo, fonte da verdade para o utilizador

O cliente móvel mantém **todo o histórico** em `db.sqlite` cifrado por SQLCipher, com chave guardada na keychain do sistema. O servidor não pode reconstruir o histórico.

Tabelas (resumido):

```sql
chats (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar_uri TEXT,
  last_message_at INTEGER,
  unread_count INTEGER NOT NULL DEFAULT 0,
  pinned INTEGER NOT NULL DEFAULT 0,
);

messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  author_id TEXT,
  body TEXT,
  media_kind TEXT,                -- image | video | audio | document | location | contact | poll | event | game
  media_uri TEXT,
  status TEXT NOT NULL,           -- sent | delivered | read
  reply_to_id TEXT,
  created_at INTEGER NOT NULL,
  encrypted_blob BLOB
);

reactions (message_id TEXT, emoji TEXT, count INTEGER, mine INTEGER DEFAULT 0, PRIMARY KEY (message_id, emoji));

attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  data BLOB                       -- payloads pequenos inline (location, contact, poll, event)
);

signal_sessions (peer_id TEXT, device_id TEXT, state BLOB, PRIMARY KEY (peer_id, device_id));
signal_identity (peer_id TEXT PRIMARY KEY, key BLOB, trust INTEGER);

drafts (chat_id TEXT PRIMARY KEY, body TEXT, reply_to_id TEXT, updated_at INTEGER);
sync_cursors (kind TEXT PRIMARY KEY, value TEXT);
```

Schema completo e modelo de sincronização em [local-storage.md](./local-storage.md).

---

## Migrações

- Um ficheiro SQL por mudança, aplicado por ordem, em `server/migrations/`.
- Ferramenta: [golang-migrate](https://github.com/golang-migrate/migrate) no arranque e em CI.
- Apenas migrações rolling, retrocompatíveis. Nenhuma mudança destrutiva sem janela de deprecação.
