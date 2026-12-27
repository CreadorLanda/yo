# SDK/API de design do Yo

O criador de temas usa um documento de design local e com versão. A implementação está
em `mobile/data/theme-sdk.ts`; não depende de rede nem de código nativo e pode ser
usada por ferramentas de importar e exportar, por testes e por futuros adaptadores de galerias.

## Formato

```json
{
  "format": "yo.design",
  "version": 1,
  "theme": {
    "id": "theme_example",
    "name": "Example",
    "tokens": { "light": {}, "dark": {} },
    "chat": { "light": {}, "dark": {} },
    "layout": {},
    "icons": {}
  },
  "capabilities": {
    "semanticTokens": true,
    "chatChrome": true,
    "icons": true,
    "layout": true,
    "effects": {
      "deterministicAnimations": true,
      "reducedMotion": "system",
      "maxConcurrentLayers": 3
    }
  }
}
```

`createThemeDesign(theme)` cria um documento em memória. `serializeThemeDesign`
valida-o e devolve JSON. `parseThemeDesign(json)` recusa JSON mal formado,
um formato ou versão desconhecidos, secções de design em falta e CSS inválido.
`previewThemeDesign(document)` só devolve metadados; não aplica nem escreve
nada. O `importThemeDesign` da store valida, cria um pacote novo da pessoa,
guarda-o e aplica-o. `exportThemeDesign` só lê.

`publishThemeToMarketplace(id)` valida o
mesmo contrato e marca o pacote da pessoa como publicado, só neste telemóvel: não envia nada ao
servidor, não carrega ficheiros nem torna o pacote visível para outras
contas. Quem envia para a galeria é o que está em [Publicar](#publicar).

## Editor de CSS

O editor só aceita propriedades de `:root` em `mobile/data/theme-css.ts`.
A lista do que é permitido cobre cores semânticas, as da conversa, números de forma com limites,
sim ou não, e valores de uma lista. As cores são só hex/rgb/rgba;
as imagens de fundo são só URIs locais `file://` ou `content://`. Propriedades
desconhecidas, seletores, URLs, funções de CSS, declarações mal formadas e valores
fora dos limites dão um diagnóstico e não se aplicam. Os valores
da pré-visualização ficam presos aos limites, e guardar ou publicar fica bloqueado até
o documento ser válido.

O editor tem um histórico limitado para desfazer e refazer, e uma ação para voltar ao modelo.

## Publicar

"Publicar" envia um tema do editor para a galeria ([creators.md](creators.md)), a partir
do telemóvel, para quem é criador. `data/creations/theme-package.ts` faz o pacote:
o manifesto, o design com as imagens por caminho, o ícone e duas imagens de uma conversa de
dia e de noite, desenhadas a partir do tema na própria página (`data/draw-view.ts`).
Nada do telemóvel vai lá dentro: nem o endereço de um ficheiro, nem de onde veio o tema,
e cada imagem é desenhada outra vez, o que deixa de fora onde e quando foi tirada.
`data/creations/send-package.ts` envia qualquer pacote, em blocos que continuam de onde uma rede
má os deixou, e diz numa palavra porque não foi aceite.

Um tema da galeria fica ao lado dos da pessoa, usa-se como é e nunca é dela para o
editar ou publicar (`ThemePack.gallery`).

## Fundos e efeitos

Os fundos de conversas e grupos são só do aparelho, com o id da conversa
por chave. As imagens escolhidas são copiadas para o armazenamento da app antes de se guardarem;
trocar ou tirar uma imagem que mais nada usa liberta-a. Um fundo de uma
conversa vai à frente do tema em vigor e continua lá depois de reabrir a app.

As animações são uma lista fixa (`none`, `aurora`, `drift`, `pulse`, `liquid`). Usam
vistas nativas com limites, nunca correm código de um documento de design, e respeitam
o menos movimento do sistema. `liquid` é um fundo composto,
e não um Lottie ou Skia qualquer; o formato não aceita código de animação
de quem não se conhece.
