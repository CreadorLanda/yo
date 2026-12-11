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

### Edição

| Recurso | Descrição |
|--------|-------------|
| Texto | Adicionar texto |
| Stickers | Adicionar stickers |
| Desenhar | Desenhar no story |
| Filtros | Aplicar filtros |
| Cortar | Redimensionar |
| Aparar | Aparar vídeo |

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

---

## 6. Momentos

Um momento é uma story que o autor guarda no perfil. Substitui a grelha de
Posts no perfil e fica lá depois de a story expirar.

- **Ligado por omissão.** O passo de partilha tem *Guardar nos Momentos*,
  ligado.
- **Público próprio**, escolhido no passo de partilha e separado do da story:
  *Todos* (por omissão), *Contactos* ou *Só eu*. Uma story para amigos
  próximos pode ser um momento que todos veem, e o contrário.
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

## 9. Ações Rápidas

| Ação | Como |
|--------|-----|
| Like | Toque duplo |
| Responder | Deslizar para cima |
| Compartilhar | Enviar para chat |
| Salvar | Clicar bookmark |
