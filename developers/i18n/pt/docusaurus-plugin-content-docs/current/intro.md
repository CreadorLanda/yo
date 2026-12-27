---
description: 'Crie um bot na aplicação, programe-o em TypeScript ou Go e envie a primeira mensagem.'
title: Início rápido
slug: /bots
sidebar_position: 1
---

# Criar um bot do ZwoSocial

As conversas com bots no ZwoSocial têm cifragem de ponta a ponta. Cada bot tem as suas próprias chaves e decifra as mensagens na máquina onde está a correr. Os SDKs de TypeScript e Go tratam da cifragem.

Para criar um comando que funcione no telemóvel sem precisar de um servidor, [crie um mod](mods.md).

## 1. Criar o bot

Na aplicação, abra **Definições → Programadores → Os meus bots → Criar um bot**. Escolha um nome e um nome de utilizador terminado em `bot`. Copie o token e guarde-o em segurança. Só será apresentado **uma vez**. Se o perder, gere um novo no mesmo ecrã.

## 2. Programar o bot

### TypeScript com Bun ou Node.js 22 ou superior

```sh
bun add @zwosocial/bot
```

```ts title="bot.ts"
import { Bot } from '@zwosocial/bot';

const bot = new Bot({ token: process.env.BOT_TOKEN!, apiUrl: 'https://api.zwosocial.com' });

await bot.setCommands([{ name: 'ping', description: 'Check the bot is alive', description_pt: 'Verificar se o bot está ativo', options: [] }]);
bot.command('ping', (ctx) => ctx.reply('pong 🏓'));
bot.onMessage((ctx) => ctx.reply(`A sua mensagem foi: ${ctx.text}`));

await bot.start();
```

### Go

```sh
go mod init example.com/pingbot
go get github.com/CreadorLanda/yo/sdk/go
```

```go title="main.go"
package main

import (
	"context"
	"log"
	"os"

	zwosocial "github.com/CreadorLanda/yo/sdk/go"
)

func main() {
	ctx := context.Background()
	bot := zwosocial.New(os.Getenv("BOT_TOKEN"), "https://api.zwosocial.com", nil)
	if err := bot.SetCommands(ctx, []zwosocial.Command{{
		Name: "ping", Description: "Check the bot is alive", Options: []zwosocial.CommandOption{},
	}}); err != nil {
		log.Fatal(err)
	}
	bot.Command("ping", func(c *zwosocial.Context) error {
		return c.Reply(zwosocial.Text("pong 🏓"))
	})
	bot.OnMessage(func(c *zwosocial.Context) error {
		return c.Reply(zwosocial.Text("A sua mensagem foi: " + c.Text))
	})
	log.Fatal(bot.Run(ctx))
}
```

## 3. Executar o bot e enviar uma mensagem

**TypeScript**

```sh
BOT_TOKEN=zsb_… bun bot.ts
```

**Go**

```sh
BOT_TOKEN=zsb_… go run .
```

Na aplicação, abra **Os meus bots → o seu bot → Abrir conversa com o bot** e envie `/ping`. O bot deve responder com `pong 🏓`.

Quem administra um grupo pode adicionar o bot através das informações do grupo. Por predefinição, o bot entra em [modo privado](concepts/privacy-mode.md) e só recebe os comandos, as menções e as respostas que lhe são dirigidos.

O primeiro arranque cria o ficheiro `.zwosocial-bot.json`, que contém as chaves e as sessões do bot. Guarde este ficheiro em segurança e exclua-o do controlo de versões.

## A seguir

- [Como funciona a cifra para um bot](concepts/encryption.md)
- [Comandos com /](guides/commands.md) e [botões, menus e formulários](guides/interactive-messages.md)
- [Eventos: gateway ou webhooks](guides/events.md)
- [Referência da API](api/reference.md)
