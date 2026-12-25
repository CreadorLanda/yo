# Official bots

The bots ZwoSocial runs itself. They are ordinary bots built on the published TypeScript SDK ([`@zwosocial/bot`](https://www.npmjs.com/package/@zwosocial/bot), source in `sdk/typescript`): they have their own keys, decrypt on the machine they run on, and get no shortcut the platform would not give any other bot.

| Bot | Run | Issue |
|---|---|---|
| Reminders and Scheduler | `bun run reminders` | #332 |
| Moderation | `bun run moderation` | #333 |
| Tasks and Standup | `bun run tasks` | #334 |
| GitHub | `bun run github` | #340 |
| Automations (webhooks) | `bun run automations` | #339 |

## Running

1. Create the bot account in the app (**Settings → Developer → My bots**) and copy its token.
2. Run the bot:

   ```sh
   bun install
   BOT_TOKEN=zsb_… API_URL=https://yo.alexandrelanda.com DATA_DIR=/var/lib/zwosocial/reminders bun run reminders
   ```

`DATA_DIR` holds the bot's keys and its database, so it must be on a persistent volume. Losing it means losing every session and every scheduled job. Back it up like any other secret.

| Variable | Default | |
|---|---|---|
| `BOT_TOKEN` | — | the bot's token |
| `API_URL` | `https://yo.alexandrelanda.com` | |
| `DATA_DIR` | `./data` | keys (`reminders-bot.json`) and jobs (`reminders.db`, SQLite) |
| `DEFAULT_TZ` | `UTC` | for people who have not set `/timezone` |
| `DEFAULT_LANG` | `en` | replies before someone's language is known (`en` or `pt`) |

With Docker, from the repository root:

```sh
docker build -f official-bots/Dockerfile -t zwosocial-reminders .
docker run -d -e BOT_TOKEN=zsb_… -v reminders-data:/data zwosocial-reminders              # reminders
docker run -d -e BOT_TOKEN=zsb_… -v moderation-data:/data zwosocial-reminders moderation   # moderation
docker run -d -e BOT_TOKEN=zsb_… -v tasks-data:/data zwosocial-reminders tasks             # tasks and standups
docker run -d -e BOT_TOKEN=zsb_… -e AI_API_KEY=gsk_… -v github-data:/data zwosocial-reminders github   # GitHub
docker run -d -e BOT_TOKEN=zsb_… -e PUBLIC_URL=https://hooks.zwosocial.com -e HOST=0.0.0.0 -p 127.0.0.1:8791:8791 \
  -v automations-data:/data zwosocial-reminders automations   # webhooks
```

Each bot has its own account, token and data volume.

To run them all on one host, put `docker-compose.yml` next to `reminders.env`, `moderation.env`, `tasks.env`, `github.env` and `automations.env` (mode `600`, each with `BOT_TOKEN`, `API_URL=http://127.0.0.1:8080` on the API's host, and optionally `DEFAULT_TZ` and `DEFAULT_LANG`) and run `docker compose up -d`. Production runs them this way from `/opt/yo-bots`.

## Reminders and Scheduler

| Command | |
|---|---|
| `/remind when what [who]` | Remind yourself, or someone in the chat, once or on repeat. Without the form: `/remind me amanhã às 9 regar as plantas`, `/remind @rui in 10 minutes call back`, `/remind here every monday 10:00 standup`. |
| `/schedule when message` | Post a message here later, once or on repeat, exactly as written. |
| `/reminders` | Privately, what is scheduled here (yours; group admins see everything), with a menu to cancel. |
| `/timezone zone` | Your time zone, e.g. `Africa/Luanda`. The option autocompletes. |
| `/quiet from to` | Quiet hours, such as `22:00`–`08:00`; `/quiet off` turns them off. |

"When" can be written in English or Portuguese:

- `amanhã às 9`, `tomorrow at 9am`
- `daqui a 10 minutos`, `in 2 hours`, `10m`
- `sexta às 18:00`, `next friday 6pm`
- `3 de dezembro às 14h`, `3/12 14:00`, `2026-12-24 20:00`
- `todas as segundas às 10:00`, `every weekday at 8:30`, `todo dia 1 às 10h`

The value can also be an instant from the app's date picker. A time the bot cannot read is answered privately and never guessed. While you type, autocomplete shows the time the bot understood.

Replies follow the language of the time you wrote, and the bot remembers it per person. Every reminder card has a **Cancel** button. It works for whoever set the reminder, the person it is for, and group admins.

### Policies

- **Privacy mode.** The bot only ever sees its own commands and clicks on its buttons. It needs no full read.
- **Restarts.** Jobs live in SQLite and survive restarts. On start, the bot delivers whatever came due while it was down.
- **Missed runs.**
  - A one-off reminder is always delivered once. If it is more than 5 minutes late it says so: "(late — it was due …)".
  - A recurring job whose run was missed by more than an hour skips that run and moves to its next time. Runs are never backfilled.
- **Quiet hours.** A reminder for a person waits until their quiet hours end, once per run. A message to the whole chat (`here`, `/schedule`) is not held back for anyone's quiet hours.
- **Time zones.** Times are read and repeated in the time zone of the person who set them, and daylight-saving changes keep the local hour. A rule for the 31st fires on the last day of shorter months.
- **Limits.** Each person can have at most 50 pending jobs across all chats.
- **Data.** Jobs hold only what is needed to send them. A `user.data_deletion` deletes everything set by or for that person, and removing the bot from a chat deletes that chat's jobs.

## Moderation

Group admins add it from **Group info → Bots**. What it can do depends on what they grant, and the app says so plainly:

| Granted | What works |
|---|---|
| nothing extra (privacy mode) | welcomes, `/rules`, and `/warn` |
| **Let it moderate members** (`members.manage`) | also `/mute`, `/kick`, `/ban` and `/unban`, and muting newcomers until they accept the rules |
| **Let it read every message** (`messages.read.all`) and moderate | also content filters: links, banned words, flood, repeated messages and slow mode |

Content filters never run without full read, because the bot cannot see the messages. `/mod` shows what is on and, in words, what is missing.

| Command (admins and moderators) | |
|---|---|
| `/mod` | Privately, the settings, with buttons to turn welcomes, rule acceptance, links, repeated messages, flood and the language on or off. |
| `/rules [text]` | Anyone can show the rules; admins set them with `text`. |
| `/warn who [reason]` | Warns someone. Warnings escalate. |
| `/mute who for [reason]` | `for` is `10m`, `2h` or `1d` (1 minute to 30 days). |
| `/unmute who` | |
| `/kick who [reason]` | Removes someone; they can be added back. |
| `/ban who [reason]` | Removes someone and keeps them out until a ban is lifted. |
| `/unban username` | Lifts a ban. |
| `/words add\|remove\|list [word]` | The banned words list. |
| `/slowmode seconds` | Seconds between one person's messages; `0` turns it off. |
| `/modlog [code]` | Sends the group's mod log to another chat. Running it in the group gives a code; running it with that code in the other chat links them. |

### Policies

- **Nobody outranks admins.** The server refuses to moderate admins or moderators, and their messages are never filtered.
- **Escalation.** Warnings in the last 24 hours escalate:
  1. a warning;
  2. a 10-minute mute;
  3. an hour's mute;
  4. removal.

  Slow mode deletes the message but does not count as a warning.
- **Welcomes.** New members get a welcome and, if rules are set, an "I accept the rules" button. With rule acceptance on, newcomers are muted (up to 7 days) until they tap it. Only the newcomer can accept their own welcome.
- **Seen by everyone.** Every mute, removal and ban is a notice in the group and an entry in the group's bot activity, and with a linked log it also appears in the mod log.
- **Data.** The bot never stores message contents. Recent messages are kept in memory only, for a minute, to catch floods and repeats. It stores settings, warnings (kept 30 days), and the people it banned (so `/unban` works by name). A `user.data_deletion` deletes that person's warnings and records.

## Tasks and Standup

It works in privacy mode, with no integration needed.

| Command | |
|---|---|
| `/task action:add text [due] [who]` | A task card with **Done** and **I'll take it** buttons. `due` is written like a reminder ("friday 18:00", "daqui a 3 dias"). When the due time comes, the bot announces it once, mentioning the assignee. |
| `/task action:list` | Open tasks, overdue ones first, with a menu to finish several at once. |
| `/task action:done number` / `action:assign number who` | The same, by task number (`#3`). The card updates. |
| `/standup when [zone] [window]` | `when` is a repeating time ("every weekday 9:30", "todos os dias úteis às 9h30"), `now` to run one at once, or `off`. `window` is the minutes allowed for answers (default 120). |
| `/digest on\|off` | On Mondays at 9:00: what was done that week, what is open, what is overdue. |

### Standups

Bots cannot start private chats, so the standup lives in the group:

1. At the set time the bot posts a card with a form of three questions: since last time, today, and blockers.
2. Each person answers in the app; the reply is private.
3. When the window closes, the bot posts a summary. It lists what each person plans today, any blockers, and who did not answer.

A standup missed by more than its window (the bot was down) is skipped, not run late.

### Data

- Answers are kept only until the summary is posted, then deleted.
- Tasks keep their title, assignee and dates.
- A `user.data_deletion` deletes that person's tasks and answers, and removes their name from tasks others created.

### Integrations

Exporting tasks to Notion, Trello or GitHub comes with the integration connectors (#337). The bot works fully without them.

## GitHub

| Command | |
|---|---|
| `/repo name` | The repository this chat uses: `owner/name`, or `off`. Also `who:everyone\|admins`, `ai:on\|off` and `lang:pt\|en`. In a group, admins only. Alone, it shows the settings. |
| `/issue text [title]` | A draft to check, edit, have written again, create or cancel. |
| `/pr from [to] [text] [title]` | The same for a pull request. `to` is the default branch unless you say otherwise. |
| `/gh action [number] [text]` | `issues`, `prs`, `show`, `close`, `reopen`, `comment`, `merge`. |

They can also be typed loosely: `/issue the send button disappears`, `/pr my-branch`, `/gh close 12`.

**Before it can run**

1. The server needs the connected-apps module, `COMPOSIO_API_KEY` and `COMPOSIO_AUTH_CONFIG_GITHUB` (an auth config that uses Composio-managed OAuth).
2. The bot's account must be **verified**: the server lets only verified bots use people's accounts.

It keeps no GitHub token. Each action goes to `POST /api/bot/v1/integrations/github/execute` with the person it is for, and the server runs it with that person's linked account if they let the bot in.

| Variable | Default | |
|---|---|---|
| `AI_API_KEY` | none | Without it the bot arranges the person's own words. |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` | Any OpenAI-compatible API. |
| `AI_MODEL` | `openai/gpt-oss-120b,openai/gpt-oss-20b` | Tried in order: when one is out of requests, the next. |
| `AI_DAILY_PER_PERSON` | `10` | AI requests one person gets per day. `0` turns the AI off. |
| `LINK_HOST` | `https://zwosocial.com` | Where the link to Connected apps points. |

Free AI plans count requests per organisation, so everyone who uses the bot shares them. Check your account's limits before opening it to many people, and lower `AI_DAILY_PER_PERSON` if they run out.

If another provider than Groq is used, name it in the privacy policy (`docs/security/privacy-policy.md` and its Portuguese twin).

**What to know when something goes wrong**

- A change is sent once. If the answer is lost, the job is marked `unsure` and is never sent again, not even after a restart.
- `github.db` holds the repository of each chat and the drafts of the last day. Texts are deleted once they are on GitHub.
- "Could not reach GitHub" for everyone usually means the bot is not verified or Composio is not set up: look for `bot_not_verified` or `integration_unavailable` in the API's answers.

## Automations

Incoming and outgoing webhooks for groups. How people use it, the payloads and the limits are in `developers/docs/guides/webhooks.md`.

It is the only official bot other services call, so it listens for HTTP:

| Variable | Default | |
|---|---|---|
| `PUBLIC_URL` | — | Required. The address it is reached at from outside, such as `https://hooks.zwosocial.com`. It is the start of every webhook's address, so the old one must keep working if it ever changes. |
| `HOST`, `PORT` | `127.0.0.1`, `8791` | Where it listens. |
| `ALLOW_PRIVATE_WEBHOOKS` | `false` | Lets it call private addresses and plain http. Development only: the bots share a host with the API. |

**Before it can run**, the bots must be on `@zwosocial/bot` 0.2.0 or later (0.1.0 cannot open what current apps send, so no command would be answered). Then point the DNS name at the host and add this to the Caddyfile:

```
hooks.zwosocial.com {
	reverse_proxy 127.0.0.1:8791
}
```

The secret is part of the address. Caddy does not write access logs unless told to: **do not turn them on for this host**, and do the same with any other proxy. `GET /healthz` answers `200` when it is up.

### Policies

- **What is posted is never stored or logged.** `automations.db` holds the webhooks (only the hash of an address's token), up to 100 log lines per webhook for 30 days (time, result, reason), and, while a webhook asks for them, who is in the group.
- **Events waiting to go out** are stored until they are delivered or given up on, about an hour and a quarter at most.
- **Limits.** 20 messages a minute per group and 100 in all. Both are below the API's own (30 writes per chat and 600 requests), because a bot that keeps hitting the per-chat one is suspended everywhere.
- **Members** are compared with the last list seen, so someone who joins and leaves while the bot is down is not reported.
- **Data.** Removing the bot from a group deletes its webhooks. A `user.data_deletion` drops waiting events about that person and their name; the webhooks they made belong to the group and stay.
