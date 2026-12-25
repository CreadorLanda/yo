---
title: Webhooks sem bot
sidebar_position: 5
---

# Webhooks sem bot

O bot oficial **Automations** deixa um script, um sistema de CI, o Zapier ou o n8n falar com um grupo sem ser preciso escrever um bot. Um admin adiciona-o em **Dados do grupo → Bots**, e depois:

| Comando | |
|---|---|
| `/webhook action:create name:CI` | Um endereço que publica no grupo. `avatar:` recebe o endereço https de uma imagem JPEG, PNG ou WebP até 36 KB. |
| `/webhook action:subscribe name:n8n url:https://…` | Envia os eventos do grupo para esse endereço. `events:` é `all`, `members`, `mentions` ou `buttons`. |
| `/webhook action:list` | Os webhooks do grupo. |
| `/webhook action:log name:CI` | As últimas 15 entregas e porque falharam as que falharam. |
| `/webhook action:test name:CI` | Publica uma mensagem de teste, ou envia um evento de teste. |
| `/webhook action:regenerate name:CI` | Um endereço novo, ou um segredo de assinatura novo. O antigo deixa de funcionar de imediato. |
| `/webhook action:delete name:CI` | |

Um grupo pode ter 10 webhooks. O endereço e o segredo de assinatura aparecem uma só vez, e só ao admin que os pediu.

## Publicar num grupo

```sh
curl https://hooks.zwosocial.com/hooks/ID/TOKEN \
  -H 'Content-Type: application/json' \
  -d '{"text": "Build #128 failed"}'
```

Com um cartão e botões:

```sh
curl https://hooks.zwosocial.com/hooks/ID/TOKEN \
  -H 'Content-Type: application/json' \
  -d '{
    "text": "Build #128 failed",
    "card": {
      "title": "main",
      "description": "2 tests failed",
      "color": "danger",
      "fields": [{"name": "Branch", "value": "main", "inline": true}]
    },
    "buttons": [
      {"label": "Open", "url": "https://ci.example.com/128"},
      {"label": "Run again", "id": "retry", "style": "primary"}
    ]
  }'
```

| Campo | |
|---|---|
| `text` | Até 4000 caracteres. Obrigatório se não houver `card`. |
| `card.title`, `card.description` | Até 256 e 2000 caracteres. |
| `card.fields` | Até 10, cada um com `name` (80), `value` (1024) e, se quiseres, `inline`. |
| `card.color` | `primary`, `success`, `warning`, `danger` ou `info`. |
| `buttons` | Até 5. Cada um tem um `label` (80) e, ou um `url` https, ou um `id` (até 40 letras, algarismos, `_`, `.`, `-`) com um `style` opcional: `primary`, `secondary` ou `danger`. |

Um botão com `id` envia um evento `button.clicked` aos webhooks de saída do grupo. Cada mensagem mostra o nome do webhook e o bot Automations como autor.

### Respostas

| Estado | Significado |
|---|---|
| `200` | Publicada: `{"ok": true, "message_id": 123}` |
| `202` | Aceite, mas o envio está lento. Não a envies outra vez. |
| `400`, `415` | Não é JSON, ou não foi enviado como `application/json` |
| `404` | Endereço errado, substituído ou apagado |
| `410` | O bot já não pode escrever neste grupo |
| `413` | Maior do que 64 KB |
| `422` | Há um campo errado; `detail` diz qual |
| `429` | Demasiadas mensagens. Espera os segundos de `Retry-After`. Um grupo recebe 20 por minuto, somando todos os seus webhooks. |
| `502`, `503` | Não foi possível publicar agora. Tenta mais tarde. |

## Receber os eventos do grupo

Cada evento é um `POST` com este corpo:

```json
{"id": 42, "type": "button.clicked", "chat_id": "…", "data": {"button_id": "retry", "message_id": 123, "webhook": {"id": "…", "name": "CI"}, "from": {"id": "…", "username": "ana", "name": "Ana"}}, "created_at": "2026-12-25T12:00:00.000Z"}
```

| Tipo | Quando | `data` |
|---|---|---|
| `member.joined`, `member.left` | alguém entrou ou saiu | `user` |
| `mention` | alguém escreveu uma mensagem que menciona o bot | `text`, `message_id`, `from` |
| `button.clicked` | alguém carregou num botão publicado por um webhook deste grupo | `button_id`, `message_id`, `webhook`, `from` |
| `ping` | `/webhook action:test` | `message` |

O resto da conversa nunca é enviado.

Os pedidos são assinados exactamente como os [webhooks dos bots](./events.md#webhooks), com os mesmos cabeçalhos, por isso serve a mesma verificação. Numa shell:

```sh
# $TIMESTAMP e $SIGNATURE são os cabeçalhos X-ZwoSocial-Timestamp e X-ZwoSocial-Signature,
# e body.json é o corpo tal como chegou.
expected="sha256=$({ printf '%s.' "$TIMESTAMP"; cat body.json; } | openssl dgst -sha256 -hmac "$SECRET" -r | cut -d' ' -f1)"
[ "$expected" = "$SIGNATURE" ] && echo valid
```

Recusa uma hora a mais de 5 minutos do teu relógio. O endereço tem de ser `https` na internet pública, e os redirecionamentos não são seguidos. Qualquer `2xx` em 10 s conta como entregue. Uma falha repete-se ao fim de 10 s, 30 s, 2 min, 10 min e 1 h, com o mesmo `id`. Um webhook recebe 60 eventos por minuto; os restantes perdem-se e o registo di-lo.

## Privacidade

O que publicas é cifrado pelo bot antes de chegar ao servidor do ZwoSocial, que nunca o vê. O próprio bot lê-o, como qualquer bot lê o que trata, e não guarda nada: o registo tem só horas e resultados. Trata o endereço como uma palavra-passe, porque quem o tiver pode publicar.
