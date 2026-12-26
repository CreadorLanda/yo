# 🏗️ Arquitetura

> Como o ZwoSocial é desenhado: uma plataforma de mensagens focada em segurança, com armazenamento no dispositivo e um servidor fino.

---

## Objetivos

1. **Encriptação ponta-a-ponta por defeito.** O servidor não pode ler o conteúdo do utilizador.
2. **As mensagens vivem no dispositivo.** O servidor é apenas um relay de envelopes cifrados e metadados autoritativos.
4. **Monólito modular** em Go organizado como módulos MVC — fácil de dividir mais tarde, rápido de construir já.
5. **Operação simples.** Apenas PostgreSQL + Redis. Sem MongoDB.

---

## Forma geral

```
   Cliente móvel / web
   ├─ SQLite (SQLCipher, encriptado)   ← histórico completo, no dispositivo
   └─ TweetNaCl (X25519)               ← sessões E2E
            │
            │  HTTPS / WSS (TLS 1.3, pinning de certificado)
            ▼
┌─────────────────────────────────────────────────────────────┐
│                    API ZwoSocial (Go)                       │
│  ┌────────────┐  ┌────────────┐  ┌────────────────────────┐ │
│  │ Controllers│→ │ Services   │→ │ Repositories           │ │
│  │ (HTTP/WS)  │  │ (lógica)   │  │ (pgx → Postgres)       │ │
│  └────────────┘  └────────────┘  └────────────────────────┘ │
│         │                                                   │
│         ▼                                                   │
│   Hub realtime (WebSocket) ── Redis pub/sub fan-out         │
└──────┬──────────────────────────────────────────────────────┘
       │                  │                    │
       ▼                  ▼                    ▼
   PostgreSQL          Redis              Object Storage
   (autoritativo)      (filas, cache,     (blobs de média
                        presença, pub/sub) cifrados)

       ▲
       │ gRPC interno
       │
┌──────┴─────────────────┐
│  ligada                │
└────────────────────────┘
```

---

## Componentes

### Cliente móvel
- Mantém o histórico completo em **SQLite (SQLCipher)**.
- Usa **TweetNaCl (X25519)** numa construção própria; grupos usam chave de remetente por época. Não é o Signal Protocol — ver [security/encryption](../security/encryption.md).
- Fala com a API via HTTPS para pedido/resposta e WSS para tempo real.
- A chave da base de dados fica na **keychain do sistema** (iOS Keychain / Android Keystore); desbloqueio biométrico opcional na abertura.

### Servidor API (Go, monólito modular)
- Um processo, organizado como módulos MVC por funcionalidade (`auth`, `users`, `messages`, `groups`, `channels`, `stories`, `media`, `badges`, `notifications`, `ai`).
- HTTP via Gin/Echo, tempo real via hub WebSocket com fan-out por Redis pub/sub (escala horizontalmente).
- Autoritativo para **metadados** (utilizadores, dispositivos, grupos, canais, stories públicos, badges, push tokens, key bundles) — não para conteúdo de mensagens.

### PostgreSQL
- Utilizadores, dispositivos, key bundles (identity / signed pre-keys / one-time pre-keys), membros de grupos, conteúdo de canais, stories públicos, badges, audit logs.
- Mantém apenas **ciphertext** para envelopes pendentes de entrega (eliminados após entrega).

### Redis
- **Cache**: tokens de sessão, contadores de rate limit.
- **Presença**: `presence:{user_id}` com TTL curto.
- **A escrever**: `typing:{chat_id}` (TTL 5 s).
- **Pub/sub**: fan-out de tempo real entre instâncias.

### Object storage (compatível S3)
- Média cifrada (imagens, vídeo, voz, documentos).
- Cada ficheiro tem uma DEK (Data Encryption Key) embrulhada por uma KEK (Key Encryption Key) em KMS/Vault.
- O servidor nunca tem média em claro.

---

## Código de criadores

Há pessoas que fazem mods, jogos web, mundos 3D, temas e filtros, e outras que os correm. A regra que segura tudo o resto é que
nada disso corre com o que a app tem: cada tipo tem um lugar só dele, que só toca no que lhe dão
([decisão 0003](../../decisions/0003-code-by-creators.md), contrato em [creators.md](./creators.md)).

```
 o computador deles                  servidor                            um telemóvel
 ┌──────────────┐ ficheiros por hash ┌───────────────────────────┐    ┌──────────────────────────────┐
 │ zwo (sdk/cli)│ ─────────────────▶ │ creators   envio, revisão, │    │ data/creations  o selo, as    │
 │  o Studio    │                    │            galeria, testes │    │   permissões, as versões      │
 │  zwo check ──┼─ mesmo código ───▶ │ platform/creations verifica│    │ data/mods      um motor       │
 └──────────────┘                    │ platform/packstore guarda  │──▶ │   QuickJS cada (modules/      │
                                     │ webgames   a página fechada│ selado│   zwo-engine)              │
                                     │ play       mesas de jogos  │    │ data/web-games uma página     │
                                     └───────────────────────────┘    │   fechada cada, salas LiveKit │
                                                                      │ modules/zwo-lens  filtros     │
                                                                      └──────────────────────────────┘
```

- **Uma versão é um selo**: uma lista de ficheiros com os seus hashes, assinada pelo servidor. Um telemóvel não corre nada cujos
  ficheiros, assinatura ou idade não sejam os que lhe mostraram, e pára o que está na lista assinada do que foi desligado.
- **A verificação é um só pacote de Go** (`internal/platform/creations`), que o servidor corre, e que o `zwo check` e o Studio
  correm em WebAssembly.
- **Os mods** correm em QuickJS, compilado para dentro da app, sem DOM. O que desenham é uma árvore, e quem a desenha é a app. **Os
  jogos web** correm numa página sem origem, com uma política que só deixa sair para os sites do manifesto. **Os filtros** são
  receitas e shaders para a placa gráfica. **Os temas** são dados.
- **O que as pessoas partilham vai selado.** As ações de um mod vão em entradas que o servidor põe por ordem (`chat_shared`), e as
  jogadas de um jogo pelo LiveKit, com uma chave que o servidor não tem.
- **Ninguém fica a saber quem usa o quê.** Um criador vê um número.
- A app e os kits têm o mesmo código onde têm de concordar: `sdk/games` e `sdk/mod` são a outra ponta de
  `mobile/data/web-games` e `mobile/data/mods`, e o Studio é feito dos ficheiros da própria app.

---

## Ciclo de vida de uma mensagem (texto, conversa nativa)

1. Cliente A compõe a mensagem, cifra para cada dispositivo do destinatário, produz N envelopes ciphertext.
2. Cliente A faz `POST /messages` com os envelopes + metadados de endereçamento.
3. Controller valida auth → Service guarda os envelopes em Postgres → enfileira entrega em `q:messages.deliver`.
4. Workers fazem fan-out: empurram frames WS aos destinatários online via Redis pub/sub, agendam push para os offline.
5. Cliente B recebe o envelope por WS, decifra com TweetNaCl, persiste no seu SQLite local, faz ack.
6. Servidor apaga o envelope (ou expira por TTL curto se sem ack).

O servidor nunca vê texto em claro.

---

## Porquê um monólito modular (e não microserviços já)

A versão antiga deste documento mostrava cinco serviços. Começamos com **um** binário Go pelos seguintes motivos:

- Toda a equipa / contribuidores correm um único processo localmente.
- Transações entre módulos (registar utilizador, conceder badge, etc.) mantêm-se simples.
- O fan-out em tempo real é mais simples num único processo.
- Mantemos os benefícios *organizacionais* dos serviços (limites claros, camadas MVC) sem o custo operacional de múltiplos deploys, service meshes e tracing distribuído.
- Dividir é refactor, não rewrite — cada módulo dono do seu package e tabelas. Quando um módulo precisar de escalar isolado, extrai-se.

---

## Estratégia de branches

- `backend/base` — branch base (este scaffold + docs).
- `backend/<feature>` — uma branch por issue de backend (ver [services-and-branches.md](./services-and-branches.md)).
- PRs vão para `backend/base`; `backend/base` integra em `main` quando o MVP estiver estável.

---

## Documentos relacionados

- [Criações](./creators.md): mods, jogos web, temas e filtros, o contrato entre todas as partes.
- [Mundos](./worlds.md): o kit para jogos 3D.
- [Database](./database.md) — schema Postgres + Redis, SQLite no dispositivo.
- [Backend (Go, MVC)](./backend-go.md) — layout do código e convenções.
- [Armazenamento local](./local-storage.md) — SQLite + SQLCipher no dispositivo.
- [Serviços & branches](./services-and-branches.md) — mapa funcionalidade → branch → issue.
- [Encriptação](../security/encryption.md) — Signal Protocol, em repouso, em trânsito.
