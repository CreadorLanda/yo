# 💬 Detalhes de Mensagens

> Documentação completa para todos os recursos de mensagens e detalhes pequenos.

---

## 1. Filtros de Mensagens

| Filtro | Ícone | Descrição |
|--------|------|-------------|
| Todas | 💬 | Todas as mensagens |
| Não lidas | 🔵 | Mensagens não lidas |
| Favoritas | ⭐ | Mensagens favoritadas |
| Mídia | 🖼️ | Apenas mídia |
| Documentos | 📄 | Apenas documentos |
| Links | 🔗 | Apenas links |
| Áudio | 🎵 | Notas de voz, áudio |

---

## 2. Opções de Mensagens

### Menu ao Segurar

| Ação | Descrição |
|--------|-------------|
| Responder | Responder à mensagem específica |
| Copiar | Copiar texto |
| Encaminhar | Encaminhar para outro chat |
| Favoritar | Adicionar aos favoritos |
| Reagir | Adicionar reação |
| Excluir | Excluir mensagem |

As ações da mensagem aparecem ao manter a mensagem pressionada. Deslizar a mensagem para a direita responde a essa mensagem.

---

## 3. Envio de Mídia

### Tipos de Mídia

| Tipo | Tamanho Máx | Formatos |
|------|---------|--------|
| Imagem | 25MB | JPEG, PNG, WebP, GIF |
| Vídeo | 100MB | MP4, MOV, AVI |
| Áudio | 25MB | MP3, WAV, M4A |
| Documento | 100MB | PDF, DOC, ZIP |
| Nota de Voz | 25MB | M4A |

### Área de Mídia

```
📷 Câmera     → Tirar foto/vídeo
🖼️ Galeria   → Selecionar do dispositivo
🎤 Voz       → Nota de voz
📍 Localização  → Enviar localização
👤 Contato   → Enviar contato
📄 Documento  → Anexar arquivo
```

### Onde abrem

O "+" abre os anexos no lugar do teclado, com a mesma altura, por isso a conversa não salta. Por baixo fica a fila dos jogos, onde a conversa os pode ter. O mesmo botão devolve o teclado.

A carinha no campo da mensagem abre emojis e figurinhas num só toque. Está sempre lá, também com texto escrito:

- **Emojis**: primeiro os últimos usados, depois todos os grupos. Um toque escreve o emoji onde está o cursor, e manter o dedo numa mão ou numa pessoa mostra os tons de pele. A tecla de cima apaga um emoji inteiro, e continua a apagar enquanto se carrega.
- **Figurinhas**: abre nas últimas usadas, ou no primeiro pacote que tenha alguma. O painel fica aberto depois de enviar uma.
- O painel lembra-se de qual dos dois estava aberto. Puxado para cima, mostra mais; puxado para baixo, fecha-se.

A app não mostra aqui as últimas fotos. Não pede acesso à galeria, e "Fotos e vídeos" abre o seletor do próprio telemóvel.

---

## 4. Suporte a Stickers

### Compatibilidade WhatsApp

**Importar do WhatsApp:**
- ✅ Importar arquivos .wasticker
- ✅ Importar da mídia do WhatsApp
- ✅ Usar sem conversão

**Exportar:**
- ✅ Exportar como .wasticker
- ✅ Exportar como PNG pack
- ✅ Compartilhar com outros apps

---

## 5.Entrada de Mensagem

### Menu de Entrada (Segurar)

```
📷 Mídia
🎤 Voz
📍 Localização
👤 Contato
📄 Documento
🎭 Sticker
```

---

## 6. Bolhas de Mensagem

### Estilos de Bolhas

| Estilo | Descrição |
|-------|-------------|
| Padrão | Estilo WhatsApp padrão |
| Compacto | Menos espaçamento |
| Bolha | Cantos arredondados |
| Quadrado | Cantos retos |
| Mínimo | Apenas texto |

---

## 7. Pré-visualização de Links

### Como funciona

- Enquanto a mensagem é escrita, o dispositivo de quem envia lê a página do primeiro link e mostra um cartão por cima do compositor: miniatura, site, título e descrição. O **X** envia a mensagem sem ele.
- O cartão viaja **dentro da mensagem cifrada de ponta a ponta**, junto ao texto. O servidor nunca sabe qual é o link, e quem recebe nunca vai à página para desenhar o cartão. Quando o cartão é junto depois do envio, o servidor consegue saber que a mensagem tem um link, mas não qual.
- A miniatura é reduzida no dispositivo de quem envia para um JPEG pequeno (no máximo 32 KB) e enviada como data URI.
- O envio nunca espera pela página. Se o cartão ainda estiver a ser feito, a mensagem segue de imediato e di-lo, e todos veem um esqueleto no lugar do cartão. O dispositivo de quem envia acaba o cartão e coloca-o na mensagem; o esqueleto dá lugar ao cartão sem que ninguém seja notificado outra vez e sem que a mensagem apareça como editada.
- Quando a página não tem cartão, o dispositivo de quem envia também o diz e o esqueleto desaparece. Desaparece igualmente por si 20 segundos depois do envio. Um cartão que chegue mais tarde ainda aparece.
- Um cartão que não se conseguiu juntar (sem ligação, app fechada) é junto na vez seguinte em que quem enviou abre a conversa, até 24 horas depois da mensagem.
- Quem recebe mantém as palavras que já leu e aceita só o cartão, e só quando o cartão é do link que está nessas palavras. Mudar o que uma mensagem diz é editá-la, e aparece como tal.
- Não se cria cartão em conversas com **Confirmar antes de abrir links**, porque ler a página seria abri-la. Editar uma mensagem mantém o cartão enquanto o link continuar no texto.
- Tocar no cartão abre o link no browser da app (ver o browser da app, #348); no Android a página começa a carregar logo ao pressionar.

### Formato do corpo

Uma mensagem de texto sem cartão é o próprio texto. Com cartão, o texto claro selado no envelope é:

```json
{"zl1": {"text": "vê https://example.com", "preview": {
  "url": "https://example.com/",
  "title": "Título da página",
  "site": "Example",
  "description": "Opcional",
  "image": "data:image/jpeg;base64,…"
}}}
```

O dispositivo que recebe valida o cartão antes de o mostrar: só URLs `http(s)`, título obrigatório, comprimentos limitados e a imagem tem de ser um JPEG, PNG ou WebP pequeno e embutido. As notificações, a lista de conversas, as denúncias e os bots lêem só o `text`.

Uma mensagem cujo cartão vem a caminho leva `wait` em vez de `preview`:

```json
{"zl1": {"text": "vê https://example.com", "wait": 1}}
```

A mesma mensagem com o cartão é cifrada de novo e enviada para `PUT /chats/:id/messages/:message_id/card` (ver [`api.md`](../tech/api.md)). Uma app anterior a isto mostra primeiro o texto e o cartão quando chega.

### Nos canais

Os posts de canal não são cifrados de ponta a ponta, por isso o cartão fica guardado no post. Continua a ser feito pelo dispositivo de quem publica: nem o servidor nem os seguidores leem a página. A miniatura é enviada como as outras imagens do canal, e um cartão nunca aponta para uma imagem de outro site. Editar o link de um post faz um cartão novo, e um cartão só aparece enquanto o seu link for o do texto.

---

## 8. Indicadores de Status

### Por Mensagem

| Indicador | Ícone | Significado |
|-----------|------|---------|
| Enviando | ⏳ | Relógio |
| Enviado | ✅ | Check único |
| Recebido | ✅✅ | Check duplo |
| Lido | 🔵 | Check duplo azul |
| Falhou | ⚠️ | Retry |

---

## 9. Responder e Encaminhar

### Barra de Resposta

Ao responder, mostra:
- Pré-visualização da mensagem citada
- Nome do remetente original
- Resposta editável

### Responder a Várias Mensagens

Seleciona duas ou mais mensagens (até 10) e toca em responder. O compositor mostra
uma citação por mensagem, pela ordem da conversa; dá para tirar cada uma ou
cancelar todas. A mensagem enviada mostra todas as citações, e tocar numa leva à
mensagem original.

- Só para texto: uma foto, nota de voz ou anexo enviado entretanto segue sem
  citação, e as citações ficam no compositor à espera do texto.
- A primeira citação é o `reply_to_id`. As outras viajam como ids de mensagens
  dentro do corpo encriptado ponta a ponta, por isso o servidor não as conhece.
  Versões antigas da app mostram só a primeira citação.

### Encaminhar

Uma foto, um vídeo, uma nota de voz, uma figurinha ou um documento vai com o
ficheiro e a chave dele, cifrados outra vez para a nova conversa, e o ficheiro
volta a ter o tempo todo no servidor. Se o servidor já não o tiver, o telemóvel
envia a sua cópia, se a guardou. Uma mensagem que não possa ir não trava as
outras: a app diz quantas ficaram.

Não há *Reencaminhar* para o que chegaria vazio ou não era para sair:
mensagens com limite de visualizações (nem a legenda delas, que também não se copia), mensagens
apagadas, ficheiros que ainda estão a ser enviados, e localizações, contactos,
sondagens, eventos, jogos, abanões e piscadelas. Numa seleção, esses ficam e o
resto segue.

### Enviar a Partir de Outra App

*Enviar para… › ZwoSocial*, em qualquer outra app, abre uma lista como a de
*Reencaminhar*, com o que foi partilhado no topo e um campo para uma legenda ou
uma mensagem. É possível marcar até cinco conversas e o estado ao mesmo tempo.

- **Conversas:** fotografias, vídeos, documentos, texto e links, até 30
  ficheiros. Cada ficheiro é carregado uma só vez, seja qual for o número de
  conversas, e segue encriptado ponta a ponta como qualquer outro. O limite é o
  da conversa, 25 MB: um vídeo maior é reduzido primeiro; um documento maior não
  segue, e a app indica qual foi.
- **Estado:** abre o editor de estados com até 6 fotografias e vídeos, dos quais
  3 vídeos, ou com o texto. Nada é publicado antes de ser confirmado no editor.
- **Figurinhas:** quando todos os ficheiros podem ser figurinhas, a lista também
  permite usá-los como tal.
- **Uma conversa exportada do WhatsApp** abre a importação, em vez desta lista.
- Um pedido de contacto por aceitar e um grupo que não aceita esse tipo de
  mensagem aparecem na lista, mas não podem ser marcados.

Num iPhone, funciona para um ficheiro aberto com o ZwoSocial ou copiado para ele
no menu de partilha. Ver
[a documentação da app](../tech/mobile-rn.md#receber-de-outras-apps).

---

## 10. Busca de Mensagens

### Busca Global

```
Barra de busca → Buscar mensagens
           ↓
Resultados agrupados por chat
     ↓
Destacar correspondência
     ↓
Ir para mensagem
```

---

## 11. Ações Rápidas

| Ação | Gesto |
|--------|---------|
| Responder | Deslizar direita |
| Copiar | Tocar duas vezes |
| Encaminhar | Segurar → Encaminhar |
| Favoritar | Deslizar esquerda |
| Excluir | Segurar → Excluir |

---

## 12. Reactions

### Barra de Reação

```
❤️ 😂 😮 😢 😡 👍 👎 🔥 🎉 😍 👏 🙌 💪 🙏 😇
```

---

## 13. Mensagens de Voz

### Recursos de Voz

- Visualização de onda
- Velocidade de reprodução (0.5x, 1x, 1.5x, 2x)
- Pular 10s para frente/trás
- Reprodução em segundo plano

---

## 14. Emoji e GIF

### Seletor de Emoji

- Categorias
- Recentes
- Busca

### GIF (#751)

O painel tem uma aba GIF entre os emojis e as figurinhas.

- **Do telemóvel.** O ficheiro vai tal como é, a mexer, cifrado com a sua própria chave como uma foto, e com legenda se quiseres. O limite é 10 MB. Os últimos 24 que enviaste ficam em *Os seus GIF*, só neste telemóvel, para enviar outra vez; carrega e segura num para o tirar, e terminar sessão tira-os todos. Um GIF que te mandaram junta-se com *Guardar GIF*, no menu da mensagem.
- **Da procura.** Os que estão em alta e a procura por palavra, do [KLIPY](https://klipy.com). Só aparece quando o servidor tem uma chave (`KLIPY_API_KEY`, ver [a API](../tech/api.md)). O fornecedor não deixa fazer cópias nem pedir através do nosso servidor, por isso o telemóvel fala diretamente com ele e a mensagem leva a ligação, dentro do corpo cifrado.
- **Pergunta primeiro.** Antes da primeira procura, e antes de mostrar o primeiro GIF que alguém lá encontrou, a app diz o que o KLIPY recebe (as palavras procuradas e o endereço de rede) e pergunta. *Definições → GIF do KLIPY* volta atrás.
- **Ligações de outros sítios nunca se carregam.** Só os endereços de ficheiros do próprio fornecedor, por https. Uma ligação para outro lado diria ao dono dela o endereço de rede de quem lê, por isso fica como texto. O mesmo vale para fotos, vídeos, notas de voz, figurinhas e documentos: um ficheiro dentro de uma mensagem só se pede ao nosso servidor. Uma app anterior a isto também mostra a ligação como texto.
- **Reduzir movimento.** Com essa opção ligada, um GIF fica parado até se abrir.
- Um GIF da procura não se reencaminha para um story, que seria uma cópia.

---

## 15. Eventos nos grupos (#336)

"+" → Evento, num grupo. Um evento tem nome, dia e hora num fuso horário, duração, repetição (todos os dias, semanas ou meses), lembrete, local, descrição e uma chamada: a do próprio grupo, ou uma ligação.

- **O cartão** mostra quando é, na hora de quem lê, quantos disseram *Vou*, *Talvez* e *Não*, e a resposta de quem lê. Um segundo toque retira a resposta. Quem cria o evento vai.
- **Desde 5 minutos antes** do início até ao fim, o cartão di-lo e tem um botão para entrar na chamada.
- **Os lembretes** vão para quem disse *Vou* ou *Talvez*: um antes do início, se o evento o tiver, e outro quando começa. Ficam também no separador Atividade.
- **Sem rede**, um evento espera na fila de envio como um texto, e uma resposta aparece logo e segue depois, mesmo que a app se feche.
- **O seu calendário.** Tocar no cartão dá *Adicionar ao meu calendário* (o formulário do próprio telemóvel, já preenchido; a app não lê o calendário) e *Partilhar como ficheiro*, um `.ics` feito no telemóvel com tudo lá dentro.
- **Uma ligação para o calendário.** *Definições → Eventos no seu calendário* dá um endereço privado que o Google Calendar, o Calendário da Apple ou o Outlook podem seguir. Pode mudar-se ou desligar-se, e o antigo acaba.
- Apagar a mensagem para todos cancela o evento. Uma resposta vale para todas as vezes de um evento que se repete. Um evento reencaminhado é uma cópia: pode ir para um calendário, mas ninguém conta as respostas.

### O que o servidor sabe

O evento é uma mensagem como as outras, cifrada ponta a ponta: o servidor nunca consegue ler o nome, o local, a descrição nem a ligação. Ao lado da mensagem, a app envia às claras só o que os lembretes precisam: início, fim, fuso horário, repetição e quanto tempo antes lembrar. O servidor guarda também quem respondeu o quê, para contar e para lembrar.

É por isso que um lembrete diz "Um evento começa daqui a 30 min" com o nome do grupo, e uma entrada da ligação do calendário diz "Evento no ZwoSocial": o servidor não tem mais nada para dizer. O `.ics` feito no telemóvel leva o nome.

As outras pessoas do grupo recebem os números, e não quem respondeu o quê.
