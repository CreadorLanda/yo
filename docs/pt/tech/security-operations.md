# Operações de segurança

Como o servidor de produção e os seus segredos se mantêm seguros, e como os alterar sem ficares trancado de fora. O servidor é um único VPS; vê o [deployment](deployment.md) para saber como é construído.

## Auditar o servidor

Só de leitura, não altera nada:

```bash
ssh root@<vps> 'bash -s' < server/deploy/vps/audit.sh
```

Cada linha começa por `OK`, `WARN` ou `INFO`. Verifica o kernel e os módulos netfilter, o firewall, o que escuta num endereço público, as portas publicadas pelo Docker, a configuração efetiva do SSH, o fail2ban, as permissões dos ficheiros de segredos, se a API corre como root, as atualizações pendentes e algumas definições que enfraquecem o login sem darem nas vistas (`TRUSTED_PROXIES`, `AUTH_DEV_CODES`). Corre-o antes de mexer no firewall e outra vez depois.

## Segredos

Nada de secreto vive no repositório, e o CI procura chaves em todo o histórico (`.github/workflows/secret-scan.yml`). No servidor, os ficheiros de segredos têm `chmod 600`, ficam fora do repo e pertencem a quem corre o serviço.

| Segredo | Onde | Rodar |
|---|---|---|
| `JWT_SECRET` | `/opt/yo/.env` | Substituir e reiniciar. Todas as sessões deixam de valer e toda a gente entra de novo; faz fora de horas de ponta, e logo a seguir a qualquer fuga. |
| `OTP_PEPPER` | `/opt/yo/.env` | **Não rodar como está.** Também protege os hashes dos PINs das contas, por isso todos os PINs deixariam de coincidir. Precisa antes de uma migração com dois peppers. |
| `MESSAGE_KEY` | `/opt/yo/.env` | **Sem suporte a rotação**: mudá-la torna todas as mensagens guardadas ilegíveis, e o que os jogos guardam para as pessoas. Guarda uma cópia offline, porque perder o disco perde a chave. Precisa de versões de chave antes de poder ser rodada. |
| `CREATIONS_SIGNING_KEY` | `/opt/yo/.env`, um gestor de passwords | A mais perigosa de todas: quem a tiver pode assinar um programa que todos os telemóveis correm. Precisa primeiro da metade pública da nova na app, ver [deployment](deployment.md). |
| `LIVEKIT_API_KEY` / `SECRET` | `/opt/yo/.env`, config do LiveKit | Gerar de novo com `scripts/vps-livekit.sh`; as chamadas em curso caem. |
| Conta de serviço FCM | `FCM_CREDENTIALS_FILE` | Criar uma chave nova no IAM da Google Cloud, trocar o ficheiro, apagar a antiga. |
| `SMTP_PASS`, `SMS_WEBHOOK_TOKEN` | `/opt/yo/.env` | Rodar no fornecedor, atualizar, reiniciar. |
| `POSTGRES_URL`, `REDIS_URL` | `/opt/yo/.env` | Mudar a palavra-passe no painel do Supabase / Upstash, atualizar, reiniciar. |
| Tokens dos bots | `/opt/yo-bots/*.env` | Gerar de novo na app, atualizar, `docker compose up -d --force-recreate`. |
| `EXPO_TOKEN`, `NPM_TOKEN` | Segredos do GitHub Actions | O token do npm é granular e expira em 90 dias no máximo: põe a data no calendário. |
| `google-services.json` | repo | Não é secreto (config de cliente do Firebase), mas restringe a chave de API ao pacote da app e ao SHA-1 de assinatura na consola da Google Cloud. |

Roda perante qualquer suspeita, quando alguém com acesso sai, e pelo menos uma vez por ano. Depois de cada rotação, verifica `https://api.zwosocial.com/api/healthz` e entra uma vez na app.

## Firewall

O servidor corre `ufw` com 22, 80, 443 (tcp e udp), 7881/tcp e 50000-60000/udp abertos. Ativá-lo a 2026-12-05 aplicou as regras só em parte e cortou o SSH, porque aqui o kernel não carrega sozinho os módulos netfilter. Nunca mexas no firewall deste servidor sem tudo isto:

1. Corre a auditoria e lê as secções `host` e `firewall`.
2. Confirma que os módulos netfilter carregam: `/etc/modules-load.d/ufw.conf` existe e `lsmod | grep nft`.
3. **Arma primeiro um rollback**, e só depois altera: `nohup sh -c 'echo $$ > /run/fw-rollback.pid; sleep 120; ufw disable' >/dev/null 2>&1 &`
4. Abre uma **segunda** sessão SSH e confirma que liga.
5. Só então cancela: `kill $(cat /run/fw-rollback.pid)`.

**O Docker contorna o ufw.** Um contentor que publica uma porta (`-p 5432:5432`) fica acessível da Internet seja o que for que o `ufw status` diga, porque o Docker escreve as suas próprias regras de iptables. Publica em loopback (`127.0.0.1:5432:5432`) ou usa rede do host, e deixa a secção Docker da auditoria confirmar.

## O serviço da API

O `server/deploy/vps/yo-api.service` está em sandbox (sem capacidades, syscalls e famílias de endereços restritas, sistema de ficheiros só de leitura exceto `/opt/yo/data`). Para aplicar:

```bash
sudo cp /etc/systemd/system/yo-api.service /etc/systemd/system/yo-api.service.bak
sudo cp yo-api.service /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl restart yo-api && sleep 3 && curl -fsS https://api.zwosocial.com/api/healthz
systemd-analyze security yo-api --no-pager | tail -3
```

Se falhar, `cp yo-api.service.bak yo-api.service`, `daemon-reload`, `restart`. A unit corre com o utilizador dedicado `yo`; a preparação única no servidor (criar o utilizador, `chgrp`/`chown` de `/opt/yo`, `/opt/yo/data` e do ficheiro de credenciais do FCM) está nos comentários da unit e tem de ser feita antes de a instalar. Em 2026-12-17 a exposição desceu de 8.7 para 3.1.

## Migrações

A base de dados só escuta em loopback e o servidor não tem o binário `migrate`, por isso o `make migrate-up` não a alcança. O `server/deploy/vps/migrate.sh` aplica as migrações pendentes através do contentor do Postgres: mostra primeiro um plano, recusa uma base de dados suja, faz um backup comprimido para `/opt/yo/backups` e corre cada ficheiro na sua própria transação, juntamente com a atualização do `schema_migrations`, por isso uma falha deixa a base de dados na última migração que funcionou.

```bash
scp -r server/migrations root@<vps>:/root/migrations-new
ssh root@<vps> 'bash -s -- /root/migrations-new' < server/deploy/vps/migrate.sh           # só o plano
ssh root@<vps> 'bash -s -- /root/migrations-new --apply' < server/deploy/vps/migrate.sh   # aplicar
```

Confere a versão antes e depois (`select * from schema_migrations`) e vê o `journalctl -u yo-api` à procura de erros de chave estrangeira ou colunas em falta: uma base de dados atrás do código aparece aí (a 2026-12-17 a limpeza das mensagens temporárias falhava de 5 em 5 minutos numa restrição que a migração 0077 remove).

## Uma coisa de um criador faz mal

1. **Desliga-a.** No painel, ou `POST /api/admin/creations/<id>/off` com `{"reason": "…"}`, e `build` para uma versão só. A partir daí o servidor não entrega nenhum ficheiro dela e ela está na lista assinada que os telemóveis pedem. Uma app aberta sabe-o logo, e qualquer outra quando arranca. O criador lê a razão. Funciona da mesma maneira depois de o criador apagar a conta, para tudo e não para uma versão só.
2. **Vê que está lá.** `curl -s https://api.zwosocial.com/api/creations/revoked` tem o id em `list`, e um `seq` mais alto do que antes.
3. **Se for o criador e não a coisa**, fecha a conta (`POST /api/admin/creators/<id>/close`): os computadores saem, e tudo o que fez é desligado de uma vez.
4. **Se a chave de assinar fugiu**, nada disto chega, porque quem a tem assina uma lista que diz o contrário. Tira a chave do `.env` e reinicia: o lado dos criadores responde 503 e a lista deixa de ser assinada. Depois, uma chave nova e uma build nova da app, como em [deployment](deployment.md).

A lista só anda para a frente: um telemóvel que viu o número 12 não aceita o 11. O número é pelo menos a hora em segundos, por isso uma base de dados que voltou de um backup continua acima do que os telemóveis têm. O que foi desligado depois desse backup tem de ser desligado outra vez: o `admin_audit` dos dias que faltam é a forma de o saber, por isso vê-o antes de restaurar, se ainda houver como.

## Kernel pendente

Está instalado um kernel mais novo do que o que corre. Reinicia numa hora calma: corta chamadas e WebSockets durante uns minutos. Depois corre a auditoria, verifica o `healthz` e confirma que o `ufw status` continua ativo.
