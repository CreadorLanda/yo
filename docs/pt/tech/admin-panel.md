# API do painel de administração

O painel de administração da equipa ([CreadorLanda/ZwoAdminPainel](https://github.com/CreadorLanda/ZwoAdminPainel)) é uma app web à parte. Entra como qualquer cliente (`/api/auth/start`, `/api/auth/verify` com `platform: "web"` e depois `/api/auth/pin/verify` se a conta tiver PIN) e chama `/api/admin/*`. Código: `server/internal/modules/admin`. Migração: `0096_admin_panel`.

## Quem pode usar

`users.staff_role` é `owner`, `admin`, `moderator` ou NULL. Cada rota de `/api/admin` lê o papel da base de dados em cada pedido, por isso uma mudança vale logo. Quem não é da equipa, e qualquer token de bot, recebe `404`.

| Papel | Pode |
|---|---|
| moderator | ver o resumo, as listas, o registo e a revisão dos criadores |
| admin | também mudar a verificação, exceto o selo oficial, e decidir sobre o que os criadores enviam |
| owner | também dar ou tirar o selo oficial e escolher a equipa |

Um owner não muda o próprio papel, e a equipa fica sempre com pelo menos um owner (`409 last_owner`).

O primeiro owner é escolhido à mão, uma vez, na base de dados:

```sql
UPDATE users SET staff_role = 'owner' WHERE username = '<o teu username>';
```

A origem do painel tem de estar em `CORS_ALLOWED_ORIGINS`.

## Verificação

`users.verification`, `channels.verification` e `bots.verification` são um de `none`, `verified` (pessoa confirmada), `brand` (empresa, loja, media), `institution` (governo, escola, hospital, ONG) ou `official` (a própria ZwoSocial). A flag `verified` que canais e bots já tinham mantém-se, e o módulo mantém-na igual a `verification <> 'none'`, para a app atual continuar a mostrar o visto.

A app lê o tipo na API: `verification` num utilizador (`/users/me`, `/users/by-username`, `/users/search`), num canal e num bot, e `peer_verification` numa conversa direta (ausente quando a outra pessoa não tem selo; o de um bot vem da linha dele em bots). Desenha cada tipo com o seu selo. Tocar abre uma folha que explica o que significa, com "Saber mais" para o artigo do site (`badgeArticleUrl` em `mobile/data/verification.ts`: `/pt/artigos/verificados/` e `/articles/verified/`). O selo aparece também nos detalhes de um contacto. Uma app ligada a um servidor anterior a isto usa `verified` e mostra o selo azul simples.

## Rotas

| Método e caminho | Corpo ou query | Resposta |
|---|---|---|
| `GET /admin/me` | | o membro: `id`, `username`, `display_name`, `role` |
| `GET /admin/stats` | | totais, pessoas novas em 24 h e 7 dias, ativas em 24 h, contagens de verificados, `signups` por dia nos últimos 14 dias (UTC) |
| `GET /admin/users` | `q`, `verification`, `staff=1`, `limit` (≤100), `offset` | `{items, total}`; `q` procura username, nome ou id |
| `GET /admin/channels` | `q`, `verification`, `limit`, `offset` | `{items, total}` com membros e dono |
| `GET /admin/bots` | `q`, `verification`, `limit`, `offset` | `{items, total}` com dono |
| `GET /admin/audit` | `limit`, `offset` | `{items, total}`, mais recentes primeiro |
| `GET /admin/bot-requests` | `status` (`pending` por omissão, `approved`, `rejected`, `withdrawn`), `limit`, `offset` | `{items, total}`: bots que pedem o selo, primeiro os que esperam há mais tempo, com os dados do programador, contacto, permissões, comandos, grupos e recusas anteriores |
| `POST /admin/bot-requests/:id/decision` | `{approve, checklist, reason?, verification?}`; admins | `204`; `409 request_not_pending`, `400 checklist_incomplete`, `400 reason_required` |
| `PATCH /admin/{users,channels,bots}/:id/verification` | `{verification, note?}` | `204` |
| `PATCH /admin/users/:id/staff-role` | `{role}` (`""` tira da equipa) | `204` |
| `GET /admin/billing/prices` | | `{prices}` |
| `PUT /admin/billing/prices` | `{prices: [{verification, currency, monthly_minor}]}` (0 deixa de vender); owners | `{prices}` |
| `GET /admin/billing/revenue` | | por moeda: este mês, mês passado, total, MRR; 12 meses; por selo; selos pagos ativos; a caducar em 7 dias; referências por pagar; se a ProxyPay está ligada |
| `GET /admin/billing/payments` | `status`, `limit`, `offset` | `{items, total}`, mais recentes primeiro |
| `GET /admin/billing/renewals` | `days` (14) | `{items}`: selos pagos que acabam dentro de `days`, ou em tolerância |
| `POST /admin/billing/payments/:id/cancel` | | `204`; `409 not_pending` se já não estiver por pagar |
| `POST /admin/{users,channels,bots}/:id/payment-reference` | `{verification, months}` | `201 {payment, entity}`; `400 not_sold`, `503 payments_unavailable` |
| `POST /admin/{users,channels,bots}/:id/payments` | `{verification, months, amount_minor, currency, reference?, note?}` | `201` o pagamento |
| `POST /webhooks/proxypay` | pagamento da ProxyPay, assinado | `200`, `401` |
| `GET /admin/creations/queue` | `state` (`review`, `sample`), `limit`, `offset` or `before` | `{items, total, next}`, os mais antigos primeiro |
| `GET /admin/creations/versions/:build` | | manifesto, avisos, o que mudou, e um selo para a correr durante um dia |
| `POST /admin/creations/versions/:build/decision` | `{approve, reason, checklist?}` | `204`; `400 reason_needed`, `409 wrong_state` se alguém chegou primeiro |
| `POST /admin/creations/:id/off`, `…/on` | `{build?, reason}`, `{build?}` | `204` |
| `POST /admin/creations/:id/featured` | `{featured}` | `204` |
| `GET /admin/creations/reports` | `state` (`open`, `closed`), `limit`, `offset` or `before` | `{items, total, next}` |
| `POST /admin/creations/reports/:id/close` | `{outcome: "nothing" \| "off" \| "strike", note}` | `204` |
| `GET /admin/creations/answers` | `state` (`open`, `closed`), `limit`, `offset` or `before` | `{items, total, next}`: o que os criadores respondem |
| `POST /admin/creations/answers/:id/close` | `{note}`, que o criador lê | `204`; `400 reason_needed`, `409 wrong_state` se alguém chegou primeiro |
| `GET /admin/creators` | `q`, `limit`, `offset` | `{items, total}`, os que têm faltas primeiro |
| `POST /admin/creators/:id/strike`, `…/close`, `…/open` | `{reason}` | `204` |
| `GET`, `POST /admin/creators/guests`, `DELETE …/:user_id` | `{username}` | quem pode tornar-se criador enquanto `CREATORS_OPEN` é false |

Cada mudança escreve uma linha em `admin_audit` na mesma transação: quem, o quê, em quê, de e para, e a nota.

## O que os criadores enviam (#753, #754)

Código: `server/internal/modules/creators` (`review.go`). As regras da revisão estão em [creators.md](../../tech/creators.md), secção 4.8 (em inglês).

- **A fila.** `review` tem o que espera por uma pessoa: cada primeira versão, e cada uma que pede mais, muda de nome ou tem alguma coisa para ver que não estava lá. `sample` tem o que saiu só com as verificações automáticas, para ver depois. Tirar uma versão de qualquer uma é uma decisão só, e a segunda pessoa a decidir recebe `409 wrong_state`.
- **Correr.** A resposta de uma versão traz um selo de teste, válido por um dia, e o endereço. A app de quem revê corre-a no mesmo isolamento que tudo o resto, com a consola e os fotogramas à mão.
- **Um não** precisa de uma razão, e o criador lê-a palavra por palavra. Um não a uma amostra tira essa versão de todos os telemóveis, porque já saiu.
- **Desligar** põe uma versão, ou tudo o que tem esse id, na lista assinada que os telemóveis pedem ao arrancar e de seis em seis horas. `on` volta atrás, e cada versão fica como estava. Os jogos da equipa não se desligam aqui: vêm com o servidor.
- **Faltas.** A terceira fecha a conta: os computadores saem e o que ela fez é desligado. Abri-la outra vez devolve o que se desligou com ela, e deixa-a a uma falta de fechar.
- **O que é do próprio.** Um admin não decide sobre o que ele mesmo fez. Um owner pode.

Cada mudança escreve `creation_*` ou `creator_*` no mesmo `admin_audit`, com `target_type` `creation` ou `creator`. Uma criação não tem UUID, por isso `target_id` é feito a partir do id dela e `target_label` é o próprio id.

## Verificação paga

Os selos `verified`, `brand` e `institution` podem ser vendidos ao mês (migração `0097_verification_billing`). O selo oficial nunca é vendido. Um selo que a equipa dá no diálogo de selo do painel sem pagamento é grátis e não caduca; mudar um selo à mão apaga qualquer data de fim paga.

- **Preços.** `verification_prices` guarda um preço mensal por selo e moeda (`AOA`, `USD`), em unidades menores (cêntimos). Só owners os mudam. Um selo sem preço numa moeda não se vende nela.
- **Referência Multicaixa (AOA).** Um admin pede uma referência para uma pessoa, canal ou bot e um número de meses (1 a 12). O servidor reserva um número de referência na ProxyPay, guarda um pagamento `pending` e devolve a entidade, a referência e o valor para enviar a quem paga. A referência pode ser paga durante `PROXYPAY_REFERENCE_DAYS` dias (7 por omissão).
- **Pagamento.** A ProxyPay envia cada pagamento para `POST /api/webhooks/proxypay`, assinado em `X-Signature` (HMAC-SHA256 do corpo em hex, com a chave da API); um corpo sem assinatura ou mal assinado recebe `401`. De 5 em 5 minutos o servidor também lê a lista de pagamentos que a ProxyPay ainda não viu confirmados, para apanhar um aviso que se tenha perdido. Um pagamento é ligado ao nosso pelo id do pagamento (enviado nos `custom_fields` da referência) ou pelo número de referência, aplicado uma vez só (pelo id de pagamento da ProxyPay) e depois confirmado. Um que não liga a nada, ou cujo valor não é o valor para que a referência foi feita, fica no registo do servidor e na lista da ProxyPay para alguém da equipa tratar; não dá selo nenhum.
- **Pagamento manual (AOA ou USD).** Um admin regista um pagamento recebido de outra forma (transferência, dólares) com o valor, a moeda e o comprovativo. Aplica-se logo.
- **Período.** Pagar o selo que o alvo já tem prolonga-o a partir de quando acaba; qualquer outro selo começa agora. O selo leva `verification_expires_at`. Três dias depois dessa data (o período de tolerância) o servidor tira-o e escreve `verification_expired` no registo. Referências por pagar passam a `expired` no dia a seguir ao último dia. Uma referência paga tarde conta na mesma.
- **Registo.** Cada pagamento escreve `verification_paid` (autor `proxypay`, ou o membro da equipa num manual) com o valor, a moeda, os meses e a nova data de fim.

Sem `PROXYPAY_API_KEY`, as referências respondem `503 payments_unavailable` e o webhook não é montado; os pagamentos manuais e os números continuam a funcionar.

| Variável | O quê |
|---|---|
| `PROXYPAY_API_KEY` | chave da API da ProxyPay; liga as referências e o webhook |
| `PROXYPAY_ENTITY` | número de entidade Multicaixa da conta, mostrado com cada referência |
| `PROXYPAY_SANDBOX` | `1` usa a sandbox da ProxyPay |
| `PROXYPAY_REFERENCE_DAYS` | dias em que uma referência pode ser paga (7 por omissão) |

No back office da ProxyPay, apontar o aviso de pagamento para `https://<servidor da API>/api/webhooks/proxypay`.

As chamadas à ProxyPay (`POST /reference_ids`, `PUT /references/{id}`, `DELETE /references/{id}`, `GET /payments`, `DELETE /payments/{id}`, o cabeçalho `Token` e o tipo `application/vnd.proxypay.v2+json`) seguem a API v2 da ProxyPay tal como as bibliotecas públicas a usam. Testar com uma conta sandbox antes de ir para produção.

## Rever bots (#327)

Aprovar exige todos os pontos da lista: `identity` (o programador é quem diz ser), `privacy_policy` (abre e é sobre este bot), `works` (o bot responde e faz o que diz), `scopes` (não pede mais do que precisa) e `no_confusion` (o nome e a foto não se fazem passar por outros). Recusar exige um `reason`, que o dono lê. O dono nunca sabe quem decidiu.

A aprovação dá `verified`, ou o selo indicado em `verification`; um bot que já tem selo fica com ele e com a data em que acaba. Só um owner da equipa dá ou muda `official`. Um admin não decide sobre um bot seu. Cada decisão é uma linha `bot_request_approved` ou `bot_request_rejected` no registo, com a lista e o motivo.
