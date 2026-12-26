# 📱 Stories (Estados)

> Documentação completa para Stories estilo Instagram com filtros e áudio.

---

## Visão Geral

| Recurso | Status | Descrição |
|---------|--------|-------------|
| Stories de Foto | ✅ | Foto com filtros |
| Stories de Vídeo | ✅ | Vídeos com auto-play |
| Stories de Áudio | 🎵 | Voz/nota como story |
| Animações | ✨ | Animações auto-play |
| "Ouvindo Agora" | 🎵 | Música tocando |
| Filtros | 🎨 | Filtros de imagem |

---

## 1. Tipos de Story

### 1.1 Stories de Foto

**Com Filtros:**
- Tirar foto → Aplicar filtro → Compartilhar

**Filtros Disponíveis:**

| Filtro | Efeito |
|--------|-------|
| Normal | Sem efeito |
| Clarendon | Pretos realçados |
| Gingham | Quente, brillante |
| Moon | Cinzento, frio |
| Lark | Pretos saturados |
| Reyes | Vintage, brilho |
| Juno | Sombras verdes |
| Slumber | Desaturado, quente |
| Crema | Vintage, quente |
| Ludwig | Vazamento de luz |
| Aden | Tons rosas |

### 1.2 Stories de Vídeo

- Auto-play com som
- Toque para pausar
- Deslizar para pular

### 1.3 Stories de Áudio/Voz

| Tipo | Descrição | Duração |
|------|-------------|----------|
| Nota de Voz | Gravar voz | 30s máx |
| Música | Música tocando | Música inteira |
| Arquivo | Importar áudio | 60s máx |

---

## 2. "Ouvindo Agora" (Estilo MSN)

### Status de Música

```json
{
  "story_type": "music",
  "media": {
    "song": "Título da Música",
    "artist": "Artista",
    "album": "Álbum",
    "album_art": "url",
    "duration": "3:45",
    "source": "spotify" | "apple" | "local"
  }
}
```

### Exibição

- Capa do álbum como fundo
- Info da música sobreposta
- Deslizar para próxima música

Fontes Suportadas: Spotify, Apple Music, Deezer, Arquivos Locais

---

## 3. Criação de Story

### Câmera Full Screen

```
📱 Câmera Full Screen
├── [Flash] [Inverter] [Timer] [Velocidade]
├──
├──    [    ] (visor)
├──
├── [Galeria] [Stickers] [Texto]
├──
└── [Capturar]
```

### Captura Rápida

- Toque: Tirar foto
- Segurar: Gravar vídeo
- Velocidade: 0.3x, 0.5x

### Efeitos

O botão das estrelas, na câmara dos stories e dos reels, abre os efeitos. Em cada um, uma linha de perguntas sobe ao lado da imagem e para numa de cada vez: a câmara aproxima-se, a imagem escurece e sai uma resposta à sorte. No fim, um cartão mostra-as todas juntas.

| Efeito | Perguntas |
|--------|-------------|
| A minha próxima vida | Género, idade, altura, peso, profissão, país, relação, inicial do nome |
| O meu ano | Mês da sorte, viagem, conquista, relação, dinheiro, palavra do ano |
| A minha identidade secreta | Poder, fraqueza, animal, elemento, época, missão |
| A minha alma gémea | Inicial do nome, idade, altura, profissão, signo, encontro, mês do encontro |

- Escolher um abre a câmara da frente, que se pode trocar. Um toque grava o tempo que o efeito dura, no máximo meio minuto, e termina sozinho. As respostas são novas de cada vez e não se veem antes de saírem.
- Nada sobre a pessoa é analisado: não há reconhecimento facial, e as respostas são só sorte.
- No editor, *Efeitos* tira-o e volta a pô-lo, e *Cortar* corta o efeito juntamente com o clipe. A disposição só aparece sem ele.
- Um filtro pode estar posto ao mesmo tempo, e pode mudar durante a gravação. Fica na imagem, e o efeito passa por cima dele. Num browser não há efeitos.

O telemóvel grava o que a lente vê com o seu filtro, e sem o efeito. Num telemóvel demasiado fraco para filmar através de um filtro, o filtro é posto no clipe ao enviar (`data/effect-render.ts`), e assim o efeito fica por cima dele nos dois casos. Uma gravação que acaba antes do fim, porque se saiu da app ou porque o telemóvel está cheio, é publicada com o efeito até aí. As palavras estão em `data/effect-words.ts`, o que cada efeito pergunta em `data/effect-decks.ts`, o movimento em simples números em `data/effect-motion.ts`, e as duas imagens transparentes que ele move são desenhadas por `data/effect-sheets.ts`. A câmara e o editor mostram-nas sobre o clipe (`components/camera/effect-stage.tsx`), pelo relógio do leitor que o mostrar (`hooks/use-clip-clock.ts`), e ao publicar o servidor desenha no vídeo as mesmas imagens com os mesmos números (`POST /media/compose`, ver `docs/pt/tech/api.md`). Um servidor que não o consiga fazer responde isso mesmo, e o botão não aparece.

Um efeito novo é mais uma entrada em `effect-decks.ts`, com as suas palavras nas duas línguas.

### Edição

| Recurso | Descrição |
|--------|-------------|
| Texto | Adicionar texto |
| Stickers | Adicionar stickers |
| Desenhar | Desenhar no story |
| Filtros | Aplicar filtros |
| Cortar | Redimensionar |
| Aparar | Aparar vídeo |
| Disposição | Uma encolhida sobre o próprio desfoque, ou até seis fotos e vídeos (no máximo três vídeos) em quadrados ou espalhados |

Todas as ferramentas estão numa só fila por cima da barra de partilha. Ao abrir uma, as opções aparecem nesse mesmo sítio, com *Concluído* para voltar; a imagem fica com o resto do ecrã.

**Disposição.** O que vem da galeria e não tem a forma do ecrã entra inteiro, sobre o próprio desfoque; o que a câmara tirou enche o ecrã. Arrasta-se, aproxima-se e roda-se diretamente no story, ou escolhe-se *Inteira* / *Preencher o ecrã*. Em quadrados, os dedos escolhem a parte de cada foto que aparece. O fundo é o primeiro item desfocado, ou uma cor.

Os lugares são só números (`data/story-layout.ts`), partilhados pelo editor, pela imagem que o telemóvel escreve (`data/bake-layout.ts`, só fotos) e pelo vídeo que o servidor faz (`POST /media/compose`, ver `docs/pt/tech/api.md`), por isso publica-se o que está no ecrã. Onde o servidor não tem `ffmpeg`, os vídeos só enchem o ecrã.

---

## 4. Stories de Animação

### Auto-Play de Animações

| Tipo | Descrição |
|------|-------------|
| Auto | Animação toca automaticamente |
| Loop | Loop contínuo |

---

## 5. Recursos do Story

### Visualização

- Deslizar: Próximo/Anterior
- Toque Esquerda: Anterior
- Toque Direita: Próximo
- Segurar: Pausar
- Toque Duplo: Like/Reagir
- Segurar Longo: Mensagem privada

### Stories colaborativas

Uma story a que várias pessoas acrescentam. Cria uma em *Stories → ícone de
pessoas*, escolhe até nove contactos e acrescenta a tua foto, vídeo ou texto.

- **Um só público.** É o do dono: Todos, Contactos ou Amigos chegados,
  escolhido ao criar. Cada parte chega ao público do dono e aos outros
  colaboradores, não aos contactos de quem a acrescentou. Termina com a story
  colaborativa (1 a 72 horas, por omissão 24), e só se acrescenta enquanto
  estiver ativa. O cartão diz quanto falta ("Termina daqui a 5h") e, quando
  termina, sai logo da página Stories colaborativas e do badge de convites, sem
  ser preciso atualizar.
- **Quem aparece.** O avatar e o nome de cada contribuidor surgem por baixo do
  cabeçalho enquanto passa; a parte que está no ecrã tem um anel. Quem
  bloqueaste, ou quem te bloqueou, não aparece na lista que vês.
- **Os convites esperam por um sim.** Quem é convidado vê o convite no ecrã
  das stories colaborativas e aceita ou recusa. Até aceitar não pode
  acrescentar, não vê a story como colaborador, e só o dono o vê na lista,
  marcado como pendente.
- **Vista por ordem.** As partes passam juntas, da mais antiga para a mais
  recente.
- **Os colaboradores** são escolhidos entre os contactos do dono (conversa
  direta ativa, sem bloqueio) e recebem uma notificação. O dono pode convidar
  mais pessoas, até dez ao todo contando os convites pendentes, e remover
  qualquer uma; convidar quem já lá está não muda nada. Remover alguém também
  remove o que acrescentou. Os outros podem sair, e o que acrescentaram fica. O dono termina
  a story inteira, o que remove todas as partes.
- **O que não se aplica.** As partes não podem ser anónimas, guardadas nos
  Momentos nem limitadas com *Partilhar só com* / *Esconder de*: o passo de
  partilha é saltado.
- **Bloqueios.** Quem bloqueou um contribuidor não vê o que essa pessoa
  acrescentou, mesmo dentro de uma story que de outro modo veria. Um bloqueio
  entre o dono e um colaborador, em qualquer sentido, tira o lugar a esse
  colaborador: deixa de poder acrescentar e de ver as partes dos outros.

```http
POST   /api/story-collabs                 {"title", "visibility", "ttl_hours", "collaborator_ids": []}
GET    /api/story-collabs                 as ativas em que estás ou para que foste convidado ("invited": true)
GET    /api/story-collabs/:id
POST   /api/story-collabs/:id/members     {"user_ids": []}        só o dono
POST   /api/story-collabs/:id/accept                              aceitar um convite
DELETE /api/story-collabs/:id/members/:uid                         o dono remove; o teu id é sair ou recusar
DELETE /api/story-collabs/:id                                      só o dono
POST   /api/stories                       {..., "collab_id": "<id>"}
```

Cada parte é uma story normal com `collab_id` e a lista `collab`, por isso
reações, comentários, votações e visualizações funcionam como em qualquer story.

### Quem reagiu e comentou

Uma reação ou um comentário na tua story chega-te por notificação e fica no
separador Atividade, com o emoji usado. Muitas pessoas fazem uma só linha e uma
só notificação (*Ana e mais 30 pessoas reagiram à sua story*). Abre a story nas
visualizações, onde quem reagiu vem primeiro e se pode escolher um só emoji, ou
nos comentários. Quando as tuas stories acabam, uma entrada discreta diz como
correram. O botão na story de outra pessoa mostra o emoji que usaste: um toque
retira-o, um toque longo escolhe outro.

### Repartilhar uma menção (#655)

Quando uma story te nomeia, num autocolante de menção ou com um @utilizador
na legenda, o viewer di-lo por baixo do cabeçalho (*Mencionado/a em…*, que
abre quem te mencionou e onde; uma menção num comentário também aparece
aí). Se o autor o permitir, um botão **Adicionar ao estado** por cima da
caixa de resposta abre o editor com a mesma foto ou vídeo e a legenda pronta
a mudar. A story que publicas é tua, com o teu público, e começa sem os
comentários, reações e visualizações da original.

- **Quem decide é o autor.** *Permitir repartilha de menções* está no
  passo de partilha de cada story, e o valor por omissão em *Definições →
  Privacidade → Repartilha de menções*. Desligado, quem é mencionado continua
  a ver *Mencionado/a em…*, mas não o botão, e o servidor recusa a repartilha.
- **As proteções da original mantêm-se.** Uma repartilha nunca chega a quem o
  autor original bloqueou, o bloqueou ou de quem escondeu a original, mesmo
  depois de a original ser apagada. O autor original pode sempre vê-la.
- **O que não se repartilha.** Stories anónimas, de texto ou de voz, stories
  que já acabaram e as próprias repartilhas. Uma repartilha não pode ser
  anónima, ficar como Momento nem ser guardada como rascunho.
- **De onde veio.** O cabeçalho da repartilha diz *Repartilhado da menção*;
  tocar abre uma folha com o público e uma linha que abre a original enquanto
  ainda a puderes ver. O autor original recebe um item na Atividade
  (*adicionou a sua story ao estado*) e um push na categoria `stories`.

```http
POST   /api/stories     {..., "reshared_from_story_id": "<id>"}     403 reshare_not_allowed quando recusada
POST   /api/stories     {..., "allow_mention_reshare": false}       ausente: o valor da conta
PATCH  /api/users/me    {"story_mention_reshare": false}
```

Uma story lida traz `mentions_me` e `mention_kind` (`sticker`, `caption` ou
`comment`), `allow_mention_reshare`, `can_reshare` e, numa repartilha,
`reshared_from` (`author_id`, `author_name`, `author_username`,
`author_avatar`, e `story_id` só enquanto a original existir e a puderes
ver).

---

## 6. Momentos

Um momento é uma story que o autor guarda no perfil. Substitui a grelha de
Posts no perfil e fica lá depois de a story expirar.

- **Ligado por omissão.** O passo de partilha tem *Guardar nos Momentos*,
  ligado.
- **Nunca para mais gente do que a story.** Um momento só chega a quem pode ver
  a story, e o passo de partilha só oferece o que ela permite: uma story
  pública pode ficar para *Todos*, *Contactos* ou *Só eu*; uma para contactos,
  para *Contactos* ou *Só eu*; uma para amigos próximos ou pessoas escolhidas,
  para *Quem vê a story* ou *Só eu*. Começa na opção mais larga.
- **Decidido ao abrir**, por isso vale também para os momentos guardados antes
  desta regra, e quem sai da lista de amigos próximos deixa de ver os momentos
  guardados para ela.
- **Não para stories anónimas**: um perfil diz de quem é, por isso o servidor
  recusa.
- **Onde aparece**: no teu perfil e, para a outra pessoa, na informação de uma
  conversa a dois, conforme o público. Quem não pode ver nenhum dos teus
  momentos não vê a secção Momentos.
- **Remover**: no visualizador, *Remover dos Momentos* tira-o do perfil e
  mantém a story até expirar; *Apagar* remove os dois.
- **Os ficheiros** de um momento ficam no servidor até o momento ser removido;
  os outros envios são apagados ao fim de `MEDIA_TTL`.

```http
GET /api/stories/moments?author=<id do utilizador|me>&before=<RFC 3339>&limit=30
PUT /api/stories/:id/moment   {"visibility": "public" | "contacts" | "private" | ""}
```

`POST /api/stories` aceita `moment_visibility` com os mesmos valores; vazio ou
ausente quer dizer que a story não fica guardada.

---

## 7. Música

Uma story de foto, vídeo ou texto pode levar uma música do próprio dispositivo
do autor. As stories de voz não podem: já têm som próprio.

- **Escolher**: *Música*, na barra lateral, abre o seletor de ficheiros do
  sistema, só com ficheiros de áudio, até 25 MB. O título é o nome do ficheiro
  sem a extensão.
- **A parte que toca** é uma janela com a duração da story: a do vídeo, ou 15 s
  numa story de foto ou texto (que passa a ficar 15 s no ecrã). A onda desliza
  por baixo da janela; o que lá estiver quando o dedo sai é o que toca, em
  repetição.
- **No compositor** a música toca enquanto a story é feita. Um chip no topo
  mostra-a e volta a abrir o editor, onde se pode trocar ou tirar.
- **No visualizador** a música é uma linha do cabeçalho, por baixo do nome do
  autor e da hora; tocar nela silencia-a, e a escolha passa para as stories seguintes. Os vídeos
  continuam sem som, por isso nada é misturado.
- **O ficheiro** é um envio próprio, ao lado da foto ou do vídeo, nunca
  misturado com eles. Quem pode ver a story pode descarregá-lo, e um momento
  guarda-o como guarda os outros ficheiros. O servidor recusa uma faixa que não
  seja um envio de áudio do próprio autor.

`POST /api/stories` aceita `music_url` (um envio de áudio do autor),
`music_title` (até 120 caracteres) e `music_start_ms`. Uma story com música
vem com `"music": {"url", "title", "start_ms"}`; uma sem música não tem o campo
`music`.

---

## 8. API

```http
POST /api/stories/photo
{
  "photo": "file",
  "filter": "clarendon"
}

POST /api/stories/video
{
  "video": "file"
}

POST /api/stories/music
{
  "media": "spotify_track_id"
}
```

---

## Música

Um story de foto, vídeo ou texto pode levar uma canção do próprio dispositivo. Os stories de voz não: já têm o seu som.

- **Escolher**: *Música*, na fila das ferramentas, pergunta de onde vem (`data/music-sources.ts`) e só mostra o que a versão instalada sabe fazer:
  - *Biblioteca do iPhone*: as canções da app Música cujo ficheiro está no telemóvel, compradas ou passadas do computador (`modules/music-library`). O que vem do Apple Music é protegido e não aparece. O título é a canção e o artista.
  - *Som de um vídeo*: qualquer vídeo da galeria; só fica o som, como *Som original*.
  - *Ficheiros*: o seletor do sistema, só ficheiros de áudio. O título é o nome do ficheiro sem a extensão.
- **Limites e privacidade**: até 25 MB. Um MP4 ou M4A vai sem as etiquetas (`data/mp4-tags.ts`): as de um vídeo dizem onde foi filmado, as de uma canção comprada dizem quem a comprou.
- **A parte que toca** é uma janela com a duração do story: a do vídeo, ou 15 s numa foto ou texto. A onda desliza por baixo da janela e o que lá fica toca em repetição.
- **O ficheiro** é um upload à parte, nunca misturado na foto ou no vídeo. Quem pode ver o story pode descarregá-lo.

---

## 9. Ações Rápidas

| Ação | Como |
|--------|-----|
| Like | Toque duplo |
| Responder | Deslizar para cima |
| Compartilhar | Enviar para chat |
| Salvar | Clicar bookmark |
