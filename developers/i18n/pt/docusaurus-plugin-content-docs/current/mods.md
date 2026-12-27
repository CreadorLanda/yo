---
title: O seu primeiro mod
description: 'Crie um comando, execute-o em dois telemóveis simulados e teste-o no seu dispositivo.'
---

# O seu primeiro mod

Um mod funciona no telemóvel de cada pessoa que o instala. Pode acrescentar um comando, um tipo de mensagem ou um ecrã a uma conversa. Para criar um serviço que responda a mensagens a partir do seu servidor, [crie um bot](intro.md).

## Preparar a CLI

Se já tem o comando `zwo`, avance para o passo seguinte. Para compilar a CLI a partir do código-fonte, instale Git, [Bun](https://bun.sh), [Node.js](https://nodejs.org/) 22 e Go 1.26 ou superior. Execute estes comandos em Bash ou Zsh.

```sh
git clone --depth 1 https://github.com/CreadorLanda/yo.git
cd yo
for package in mobile sdk/mod sdk/games sdk/world sdk/cli; do
  (cd "$package" && bun install --frozen-lockfile) || break
done
(cd sdk/cli && node build.mjs)
ZWO_CLI="$PWD/sdk/cli/dist/zwo.mjs"
zwo() { node "$ZWO_CLI" "$@"; }
cd ..
```

A função `zwo` fica disponível neste terminal. Nos restantes guias, substitua `npx zwo` por `zwo` para usar esta versão local.

## Executar um comando no Studio

Com o Chrome ou o Edge instalado, execute o seguinte comando no mesmo terminal.

```sh
zwo new mod-command --name "Dice"
```

O Studio abre dois telemóveis simulados na mesma conversa. Escreva `/dado 2d6` num deles e confirme que ambos mostram o resultado. Abra `src/main.tsx` no seu projeto para ver como funciona o comando.

## Escolher o que criar

| Objetivo | Guia |
| --- | --- |
| Responder a um comando ou a um toque | [Comandos e ações](creations/mods/command.mdx) |
| Mostrar um convite na conversa | [Mensagens personalizadas](creations/mods/message.mdx) |
| Sincronizar votos entre telemóveis | [Estado partilhado](creations/mods/shared.mdx) |
| Abrir um ecrã com um formulário | [Ecrãs](creations/mods/page.mdx) e [componentes](creations/mods/components.mdx) |
| Desenhar com gestos | [Canvas](creations/mods/canvas.mdx) |

## Testar e partilhar

Execute os [testes](creations/mods/testing.mdx) na pasta do projeto, reveja as [permissões](creations/permissions.mdx) e [convide testadores](creations/testers.mdx) antes de [publicar](creations/publishing.mdx).

Consulte as funções disponíveis na [referência do SDK de mods](creations/reference/mod.md) e os comandos de terminal no [guia da CLI](creations/cli.mdx).
