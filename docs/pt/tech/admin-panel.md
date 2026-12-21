# API do painel de administração

O painel de administração da equipa ([CreadorLanda/ZwoAdminPainel](https://github.com/CreadorLanda/ZwoAdminPainel)) é uma app web à parte. Entra como qualquer cliente (`/api/auth/start`, `/api/auth/verify` com `platform: "web"` e depois `/api/auth/pin/verify` se a conta tiver PIN) e chama `/api/admin/*`. Código: `server/internal/modules/admin`. Migração: `0096_admin_panel`.

## Quem pode usar

`users.staff_role` é `owner`, `admin`, `moderator` ou NULL. Cada rota de `/api/admin` lê o papel da base de dados em cada pedido, por isso uma mudança vale logo. Quem não é da equipa, e qualquer token de bot, recebe `404`.

| Papel | Pode |
|---|---|
| moderator | ver o resumo, as listas e o registo |
| admin | também mudar a verificação, exceto o selo oficial |
| owner | também dar ou tirar o selo oficial e escolher a equipa |

Um owner não muda o próprio papel, e a equipa fica sempre com pelo menos um owner (`409 last_owner`).

O primeiro owner é escolhido à mão, uma vez, na base de dados:

```sql
UPDATE users SET staff_role = 'owner' WHERE username = '<o teu username>';
```

A origem do painel tem de estar em `CORS_ALLOWED_ORIGINS`.

## Verificação

`users.verification`, `channels.verification` e `bots.verification` são um de `none`, `verified` (pessoa confirmada), `brand` (empresa, loja, media), `institution` (governo, escola, hospital, ONG) ou `official` (a própria ZwoSocial). A flag `verified` que canais e bots já tinham mantém-se, e o módulo mantém-na igual a `verification <> 'none'`, para a app atual continuar a mostrar o visto.

## Rotas

| Método e caminho | Corpo ou query | Resposta |
|---|---|---|
| `GET /admin/me` | | o membro: `id`, `username`, `display_name`, `role` |
| `GET /admin/stats` | | totais, pessoas novas em 24 h e 7 dias, ativas em 24 h, contagens de verificados, `signups` por dia nos últimos 14 dias (UTC) |
| `GET /admin/users` | `q`, `verification`, `staff=1`, `limit` (≤100), `offset` | `{items, total}`; `q` procura username, nome ou id |
| `GET /admin/channels` | `q`, `verification`, `limit`, `offset` | `{items, total}` com membros e dono |
| `GET /admin/bots` | `q`, `verification`, `limit`, `offset` | `{items, total}` com dono |
| `GET /admin/audit` | `limit`, `offset` | `{items, total}`, mais recentes primeiro |
| `PATCH /admin/{users,channels,bots}/:id/verification` | `{verification, note?}` | `204` |
| `PATCH /admin/users/:id/staff-role` | `{role}` (`""` tira da equipa) | `204` |

Cada mudança escreve uma linha em `admin_audit` na mesma transação: quem, o quê, em quê, de e para, e a nota.
