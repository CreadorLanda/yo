# Jogos 1: portas e tema. Plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Num grupo puxa-se o canto GAMES, numa chamada toca-se no botão GAMES, e a lista dos jogos desdobra-se nas cores do tema de cada pessoa. A mesa aberta numa conversa passa a ser só dessa conversa, e "UNO" sai de todo o lado.

> **Depois do plano:** a mudança do id `uno` para `maka` (tarefa 2, migração 0105) foi desfeita antes de o ramo entrar na `dev`. Os jogos já tinham chegado à `main` com `uno`, e as apps lançadas não aceitam outro id. O nome que as pessoas leem continua a ser Maka. O porquê está no desenho, na parte dos nomes.

**Architecture:** As contas (cores, forma do pano, dobras, quando o canto aparece) são funções puras em `mobile/data/`, com testes que correm sem ecrã. Os componentes em `mobile/components/play/` só as desenham, com o mesmo código no telemóvel e na web, e as conversas, chamadas e lives só lhes dizem quem lá está. No servidor muda apenas o módulo `play`: o id `maka`, uma migração, e a regra de quem é da mesa.

**Tech Stack:** Expo 54, React Native 0.81, Reanimated 4.1, Gesture Handler 2.28, react-native-svg 15.12, `@expo-google-fonts/ojuju` 0.4.1 (única dependência nova). Go 1.26, pgx, Postgres 16.

**Spec:** [`docs/pt/superpowers/specs/2026-12-24-jogos-na-app-design.md`](../specs/2026-12-24-jogos-na-app-design.md), entrega 1. Os desenhos, as contas e os gestos aprovados estão em [`codigo/jogo/`](../specs/2026-12-24-jogos-na-app/codigo/jogo/), abaixo citado como `codigo/`. É para portar, não para importar.

## Global Constraints

- `bun`, nunca npm. Nenhum script novo em `mobile/package.json`. A impressão nativa fica em `b718f2f7c1e4d83cf7b6cb4c442ea6c36a5e17a5`, para as atualizações chegarem às apps já instaladas.
- Uma mesa só recebe cores por `useTable()`; o resto da app por `useTheme()`. Valores crus só em `constants/theme.ts`.
- Contraste mínimo: texto 4,5:1 sobre o chão, as pastilhas e as folhas; letra sobre `primary` 4,5:1; franja 1,9:1 sobre o chão; linha cosida 3:1 sobre a barra; verso das cartas 3,2:1 sobre o papel; texto do pano 4,6:1. A cor do tema só muda de luminosidade, nunca de tom, e só o necessário.
- Dourado `#FFB90F` com letra `#1B1026`. Nunca é cor de letra num fundo claro.
- Nomes: `maka` Maka/Maka, `chess` Xadrez/Chess, `checkers` Damas/Checkers, `connect4` 4 em linha/4 in a row. GAMES escreve-se assim nas duas línguas. Todos os textos novos entram em `pt.ts` e em `en.ts`.
- A letra Ojuju 800 entra só nos nomes dos jogos, nos gritos e nos marcadores.
- Tudo o que se puxa também se faz com um toque, com o teclado na web e com o leitor de ecrã. Áreas de toque de 44 pontos. Nas listas, folhas e cartões a letra do sistema cresce sem limite. Com "reduzir movimento", aparece e desaparece em 120 ms.
- A Sueca não se mostra nem se anuncia nesta entrega.
- No servidor, um módulo não importa o serviço nem o repositório de outro; `context.Context` primeiro; SQL à mão; erros embrulhados com `%w`.
- `docs/` e `docs/pt/` mudam a par.
- Commits convencionais com âmbito, a terminar em `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Fica um commit local por tarefa. `push` e PR só quando forem pedidos.

## Review Focus

1. Dois toques seguidos na mesma dobra, com a rede lenta: uma mesa e um cartão, nunca dois. Testes nas tarefas 5 e 9.
2. Um tema feito à mão com cores que se anulam (`#abc`, `rgba()` quase transparente, texto igual ao fundo, `onPrimary` igual a `primary`): lê-se tudo e nada rebenta. Teste na tarefa 4.
3. A mesa fecha ou enche entre ver a lista e tocar: a pessoa senta-se noutra ou abre uma nova, sem ver um erro. Teste na tarefa 5.
4. Quem pode ligar mas não pode escrever no grupo: a mesa abre, não se manda cartão e não aparece erro. Teste na tarefa 9.
5. A janela muda de tamanho com a lista aberta (ecrã dividido, computador, teclado): o pano continua a cobrir tudo e a faixa que fecha continua à vista. Teste na tarefa 6.

---

## Onde o plano se afasta do documento

Cinco pontos, para se contestarem antes de começar.

1. **O pano desenha-se em SVG também no telemóvel, e não em Skia.** Assim há um só ficheiro para o telemóvel e a web, e a borda mexe-se no mesmo quadro que as dobras; uma tela do Skia tem superfície própria no Android e pode atrasar-se um quadro num puxão rápido. O SVG só cobre uma faixa junto à bainha, porque no Android cada quadro a volta a pintar. Fica isolado em `hem.tsx`: se num Android verdadeiro o puxão não aguentar os quadros, troca-se só esse ficheiro por Skia, com os mesmos caminhos. Em cima o aprovado, em baixo as contas deste plano:

   ![O pano aprovado e o pano da app, em quatro momentos](2026-12-24-jogos-1-portas-e-tema/pano.webp)

2. **O canto tem mais duas formas.** Além de inteiro e encolhido, recolhe-se para trás do cabeçalho quando até o encolhido deixaria sem espaço alguma coisa em que se toca. É a maneira de cumprir "a 320 pontos o canto não tapa nada em que se toque".
3. **Nas chamadas e nas lives, a mesa segue o tema claro ou escuro de cada pessoa**, no telemóvel e na web. O documento dizia "lado escuro", porque era o que a app fazia. Entretanto a `dev` mudou, e hoje as chamadas já seguem o tema.
4. **A segunda linha da Verdade ou mentira clareia um pouco.** O tom aprovado (`#BDEBD3`) dava 4,1:1 sobre o seu pano.
5. **Os tabuleiros e as cartas em jogo ficam como estão até à entrega 2**, como a tabela das entregas já dizia. Nesta mudam o chão, as caras, os botões, os nomes e tudo o que leva à mesa.

## Antes da primeira tarefa

- [ ] Criar o ramo a partir da `dev` atualizada. A pasta `docs/pt/superpowers/`, ainda sem commit, vem atrás:

```bash
git fetch origin && git switch --no-track -c backend/games-doors origin/dev && git add docs/pt/superpowers && git commit -m "docs(play): games in the app, design and first plan"
```

- [ ] Montar o banco de ensaio do servidor. Nesta máquina não há Go, e os testes de integração do módulo saltam sem `TEST_POSTGRES_URL`. Descarregam-se do Docker Hub `golang:1.26-alpine` (72 MB) e `migrate/migrate:v4.18.3` (cerca de 20 MB), e os módulos do `go.sum`. A base é descartável, sem portas abertas para fora:

```bash
docker network create --subnet 10.213.77.0/24 zwo-jogos
docker run -d --rm --name zwo-jogos-pg --network zwo-jogos -e POSTGRES_USER=zwo -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine
export TEST_POSTGRES_URL='postgres://zwo@zwo-jogos-pg:5432/zwo?sslmode=disable'
migra() { docker run --rm --network zwo-jogos -v "$PWD/server/migrations:/migrations:ro" migrate/migrate:v4.18.3 -path=/migrations -database "$TEST_POSTGRES_URL" "$@"; }
emgo()  { docker run --rm --network zwo-jogos -u "$(id -u):$(id -g)" -e TEST_POSTGRES_URL -e HOME=/tmp -e GOCACHE=/go/cache -v zwo-jogos-go:/go -v "$PWD/server:/src" -w /src golang:1.26-alpine "$@"; }
sql()   { docker exec -i zwo-jogos-pg psql -U zwo -v ON_ERROR_STOP=1 "$@"; }
migra up && emgo go test ./internal/modules/play/... -count=1
```

Esperado: tudo passa, sem `SKIP`. `-race` precisa de uma imagem maior e fica para o CI, que já o corre.

- [ ] Guardar o ponto de partida da app: `cd mobile && bun install --frozen-lockfile && bunx tsc --noEmit && bun scripts/test.mjs`. Esperado: tudo passa.

## Mapa dos ficheiros

| Ficheiro | Responde por | Tarefa |
|---|---|---|
| `mobile/data/theme-packs.ts` (novo) | Os 20 temas da app, só dados | 1 |
| `server/migrations/0105_play_maka.{up,down}.sql` (novos) | `uno` passa a `maka` no que está guardado | 2 |
| `server/…/play/engine/maka.go` (era `uno.go`) | As regras, com o nome novo | 2 |
| `mobile/data/play-model.ts` | Ids, nomes, quantas pessoas; ler ids antigos e desconhecidos | 3 |
| `mobile/__tests__/names.test.ts` (novo) | Nenhuma marca de terceiros em lado nenhum | 3 |
| `mobile/data/color-math.ts` (novo) | Contas de cor, que nunca lançam erro | 4 |
| `mobile/data/play-theme.ts` | Os papéis de uma mesa a partir do tema | 4 |
| `server/…/play/{service,places,repository,model,controller}.go` | De quem é uma mesa, quem é avisado | 5 |
| `mobile/data/cloth-shape.ts` (novo) | A forma do pano e quando abre ou fecha | 6 |
| `mobile/components/play/{cloth,hem}.tsx` (novos) | O pano que se puxa; a sua borda | 6 |
| `mobile/components/play/drawings/` (nova) | Cartas, peças, rolhas, barra tecida | 7 |
| `mobile/components/play/{game-name,cloth-ground}.tsx` (novos) | O nome em Ojuju; o pano de fundo de uma dobra | 7 |
| `mobile/data/play-list.ts` (novo) | Que dobras há, quem espera, quantos faltam, que altura têm | 8 |
| `mobile/components/play/games-list.tsx` (novo) | A lista | 8 |
| `mobile/app/dev/games.tsx` (novo) | Galeria de desenvolvimento, para ver e medir sem servidor | 8 |
| `mobile/data/games-door.ts` (novo) | Onde há porta, que forma tem o canto, quando se manda cartão | 9 |
| `mobile/components/chat/chat-games.tsx` (novo) | Canto ou ícone, e a lista por cima da conversa | 9 |
| `mobile/components/play/games-button.tsx` (novo) | O botão GAMES das chamadas e lives, com a sua lista | 10 |

Desaparecem `components/play/pick-game.tsx` (10), `uno-card.tsx` e `uno-table.tsx` (3, mudam de nome).

---

### Task 1: Os temas num ficheiro só de dados

O teste de cores precisa dos 20 temas, e `theme-store.ts` abre a base de dados e não se deixa importar num teste.

**Files:**
- Create: `mobile/data/theme-packs.ts`
- Modify: `mobile/data/theme-store.ts:103-1524`, `mobile/__tests__/bubble-colors.test.ts:31`
- Test: `mobile/__tests__/theme-packs.test.ts`

**Interfaces:**
- Consumes: `ThemePack`, `ThemeTokens`, `ThemeMode`, `DEFAULT_LAYOUT`, `LIQUID_THEME_LAYOUT_DEFAULTS`, `amoledizeTokens` (`data/theme-model.ts`); `Colors` (`constants/theme.ts`).
- Produces:

```ts
export const baseLight: ThemeTokens;
export const baseDark: ThemeTokens;
export function pack(partial: Omit<ThemePack, 'swatches'> & { swatches?: string[] }): ThemePack;
export const THEME_PACKS: readonly ThemePack[];
/** As cores de um tema, sem os ajustes pessoais. No escuro, `trueBlack` vale o que o tema traz se não for dito. */
export function packTokens(p: ThemePack, scheme: ThemeMode, trueBlack?: boolean): ThemeTokens;
```

- [ ] **1. Escrever o teste**, com o `mock.module('react-native', …)` que `play-theme.test.ts` já usa:

```ts
test('os 20 temas da app, pela ordem da loja', () => {
  expect(THEME_PACKS).toHaveLength(20);
  expect(THEME_PACKS.slice(0, 2).map((p) => p.id)).toEqual(['official-default', 'official-liquid']);
  expect(new Set(THEME_PACKS.map((p) => p.id)).size).toBe(20);
});
test('cada lado de cada tema tem as cores que uma mesa pede', () => {
  for (const p of THEME_PACKS) for (const s of ['light', 'dark'] as const)
    for (const k of ['primary', 'onPrimary', 'info', 'background', 'surface', 'text', 'textSecondary', 'danger'] as const)
      expect(packTokens(p, s)[k], `${p.id} ${s} ${k}`).toMatch(/^(#|rgb)/);
});
test('preto real só no escuro', () => {
  expect(packTokens(THEME_PACKS[0], 'dark', true).background).toBe('#000000');
  expect(packTokens(THEME_PACKS[0], 'light', true)).toEqual(packTokens(THEME_PACKS[0], 'light', false));
});
```

- [ ] **2. Ver falhar:** `cd mobile && bun scripts/test.mjs theme-packs`. Esperado: "Cannot find module '../data/theme-packs'".
- [ ] **3. Mudar de sítio** `baseLight`, `baseDark`, `pack` e o vetor `MARKETPLACE` (que passa a `THEME_PACKS`), linha por linha. `theme-store.ts` importa-os. `packTokens` faz a conta de `packColors` + `getResolvedColors` (`theme-store.ts:1754` e `1821`) sem CSS pessoal. O ficheiro novo só pode importar `constants/theme` e `theme-model`.
- [ ] **4. `bubble-colors.test.ts`** lê o texto dos temas de `theme-packs.ts` e o de `LIQUID_SMOKE` de `theme-store.ts`.
- [ ] **5. Provar que nenhum valor mudou:**

```bash
diff <(git show HEAD:mobile/data/theme-store.ts | sed -n '137,1524p') <(sed -n '/^export const THEME_PACKS/,/^\];/p' mobile/data/theme-packs.ts)
```

Esperado: só a linha da declaração é diferente.

- [ ] **6. Ver passar:** `bun scripts/test.mjs theme bubble && bunx tsc --noEmit`.
- [ ] **7. Commit:** `refactor(themes): the app's packs in a data-only file`

---

### Task 2: `maka` no servidor

**Files:**
- Create: `server/migrations/0105_play_maka.up.sql`, `server/migrations/0105_play_maka.down.sql`
- Rename: `server/internal/modules/play/engine/uno.go` → `maka.go`
- Modify: `engine/engine.go:80`, `engine/engine_test.go`, `push_text.go:40-41`, `play_test.go`, `places_test.go`, `server/internal/server/server.go:446`
- Test: `engine/engine_test.go`, `server/internal/modules/play/push_text_test.go` (novo)

**Interfaces:**
- Produces: `engine.GameMaka = "maka"`. A jogada de dizer que só falta uma carta passa de `{"type":"uno"}` a `{"type":"maka"}`, e o acontecimento de `kind: "uno"` a `kind: "maka"`. `engine.Get("uno")` dá `ErrUnknownGame`: não fica nome antigo no servidor.

- [ ] **1. Escrever os testes:**

```go
func TestGamesByName(t *testing.T) {
	for _, id := range []string{"maka", "chess", "checkers", "connect4"} {
		if r, err := Get(id); err != nil || r.ID() != id {
			t.Errorf("%s: %v", id, err)
		}
	}
	if _, err := Get("uno"); !errors.Is(err, ErrUnknownGame) {
		t.Errorf("the old name still opens a table: %v", err)
	}
}

func TestGameNamesAreOurs(t *testing.T) { // push_text_test.go
	want := map[string][4]string{"en": {"Maka", "Chess", "Checkers", "4 in a row"}, "pt": {"Maka", "Xadrez", "Damas", "4 em linha"}}
	for lang, names := range want {
		for i, id := range []string{engine.GameMaka, engine.GameChess, engine.GameCheckers, engine.GameConnect4} {
			if got := gameNames[lang][id]; got != names[i] {
				t.Errorf("%s %s: %q", lang, id, got)
			}
		}
	}
}
```

- [ ] **2. Ver falhar:** `emgo go test ./internal/modules/play/... -run 'TestGamesByName|TestGameNamesAreOurs'`. Esperado: `undefined: engine.GameMaka`.
- [ ] **3. Trocar os nomes** com `git mv`: `makaRules`, `makaState`, `makaCard`, `makaEvent`, `makaSeat`, `makaView`, a constante, a jogada, o acontecimento, os nomes dos avisos e os comentários.
- [ ] **4. Escrever a migração.** A de descer é igual, com `maka` e `uno` trocados:

```sql
-- The card game gets a name of its own. Only tables on dev ever had the old one.
ALTER TABLE play_tables    DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_queue     DROP CONSTRAINT IF EXISTS play_queue_game_check;

UPDATE play_tables SET game = 'maka',
    state = CASE WHEN state #>> '{event,kind}' = 'uno' THEN jsonb_set(state, '{event,kind}', '"maka"') ELSE state END
WHERE game = 'uno';
UPDATE play_favorites SET game = 'maka' WHERE game = 'uno';
UPDATE play_queue     SET game = 'maka' WHERE game = 'uno';

ALTER TABLE play_tables    ADD CONSTRAINT play_tables_game_check    CHECK (game IN ('maka', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check CHECK (game IN ('maka', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_queue     ADD CONSTRAINT play_queue_game_check     CHECK (game IN ('maka', 'chess', 'checkers', 'connect4'));
```

- [ ] **5. Provar com linhas a sério.** Com a base em 104, pôr uma pessoa, uma mesa a meio, um favorito e um lugar na fila, todos `uno`; subir, ver, descer, ver, e voltar a subir:

```bash
migra goto 104
sql <<'SQL'
WITH u AS (INSERT INTO users (phone_hash, username, display_name) VALUES (gen_random_bytes(32), 'mig', 'mig') RETURNING id),
     f AS (INSERT INTO play_favorites (user_id, game) SELECT id, 'uno' FROM u),
     q AS (INSERT INTO play_queue (user_id, game) SELECT id, 'uno' FROM u)
INSERT INTO play_tables (host_id, game, access, origin, status, state) SELECT id, 'uno', 'friends', 'table', 'playing', '{"event":{"seq":1,"kind":"uno"}}' FROM u;
SQL
VER="SELECT game, state #>> '{event,kind}' FROM play_tables UNION ALL SELECT game, 'fav' FROM play_favorites UNION ALL SELECT game, 'fila' FROM play_queue"
migra up 1 && sql -Atc "$VER" && migra down 1 && sql -Atc "$VER" && migra up 1 && sql -c "DELETE FROM users WHERE username = 'mig'"
```

Esperado: `maka|maka`, `maka|fav`, `maka|fila`; depois os três com `uno`; depois sobe sem erro. O SQL já foi ensaiado assim, numa base com as 102 migrações anteriores.

- [ ] **6. Ver passar:** `emgo go test ./internal/modules/play/... -count=1 && emgo go vet ./... && test -z "$(emgo gofmt -l internal)"`.
- [ ] **7. Commit:** `feat(play): the card game is called Maka`

---

### Task 3: `maka` na app, nomes nossos e jogos que ainda não existem

**Files:**
- Rename: `mobile/components/play/uno-card.tsx` → `maka-card.tsx`, `uno-table.tsx` → `maka-table.tsx`
- Modify: `mobile/data/{api/play,play-model,play-theme,play-store,play-chat,play-place,message-map,story-composition}.ts`; `mobile/constants/theme.ts:148` (`PlayColors.uno` → `PlayColors.maka`, mesmos valores); `mobile/components/play/{game-art,table-view,connect4-board}.tsx`; `mobile/components/story/play-card.tsx:42`; `mobile/components/chat/attachment-bubbles.tsx:295`; `mobile/app/play/{index,[id],match}.tsx`; `mobile/app/call/[id].tsx:215`; `mobile/i18n/locales/{pt,en}.ts`; `CHANGELOG.md` ("Não lançado"); `docs/tech/api.md` §12 e `docs/pt/tech/api.md`; `docs/tech/design-system.md` §5.5
- Test: `mobile/__tests__/names.test.ts` (novo), `mobile/__tests__/play-model.test.ts`

**Interfaces:**
- Consumes: os ids da tarefa 2.
- Produces, em `data/play-model.ts`:

```ts
export type GameId = 'maka' | 'chess' | 'checkers' | 'connect4';             // em data/api/play.ts
export const GAME_IDS: readonly GameId[];                                    // maka, chess, checkers, connect4
/** Um id que chegou de fora: `uno`, dos cartões antigos, abre como Maka; o que esta app não conhece dá null. */
export function readGameId(v: unknown): GameId | null;
/** Tira da lista o que esta app não sabe jogar. */
export function knownGames<T extends { game: string }>(list: readonly T[]): (T & { game: GameId })[];
export const GAME_PLAYERS: Record<GameId, { min: number; max: number }>;     // maka 2–4, os outros 2–2
```

- `UnoView` passa a `MakaView`. Dizer que só falta uma carta manda `{ type: 'maka' }`, e o acontecimento chega com `kind: 'maka'`. O "UNO" escrito à mão na cara de quem o disse (`table-view.tsx:152`) passa a `play.call_maka`.

- Chaves de texto: `play.game_maka`, `about_maka`, `reason_win_maka`, `call_maka` ("Maka!"), `ev_maka` ("{{name}} disse Maka!" / "{{name}} said Maka!"); `game_connect4` em inglês "4 in a row"; `play_with_hint` "Maka, xadrez, damas e 4 em linha com vídeo" / "Maka, chess, checkers and 4 in a row with video"; `play.update_app` "Este jogo precisa de uma versão mais recente do Zwo." / "This game needs a newer version of Zwo."

- [ ] **1. Escrever os testes:**

```ts
test('um cartão antigo abre como Maka, e um jogo por conhecer não rebenta', () => {
  expect(['uno', 'maka', 'chess'].map(readGameId)).toEqual(['maka', 'maka', 'chess']);
  expect(['sueca', '', null, 7, { game: 'chess' }].map(readGameId)).toEqual([null, null, null, null, null]);
  expect(knownGames([{ game: 'sueca' }, { game: 'maka' }])).toEqual([{ game: 'maka' }]);
});
test('a app e o servidor contam as mesmas pessoas', () => {
  // lê `func (…Rules) Seats() (int, int) { return a, b }` de ../server/internal/modules/play/engine/*.go
  for (const id of GAME_IDS) expect(seatsInGo(id)).toEqual([GAME_PLAYERS[id].min, GAME_PLAYERS[id].max]);
});
```

`names.test.ts` percorre `mobile/{app,components,constants,data,i18n,__tests__}`, `server/{cmd,internal,migrations}`, `CHANGELOG.md`, `docs/tech` e `docs/pt/tech`:

```ts
const THIRD_PARTY = [/(^|[^A-Za-z])uno(?![a-z])/, /Uno(?![a-z])/, /\bUNO\b/, /Connect 4/i];
const MAY_KNOW = ['mobile/data/play-model.ts', 'mobile/__tests__/play-model.test.ts', 'mobile/__tests__/names.test.ts',
  'server/internal/modules/play/engine/engine_test.go', 'server/migrations/0100_play.', 'server/migrations/0105_play_maka.'];
test('nenhuma marca de terceiros', () => { expect(hits(THIRD_PARTY, MAY_KNOW)).toEqual([]); }); // "ficheiro:linha: texto"
```

- [ ] **2. Ver falhar:** `bun scripts/test.mjs names play-model`. Esperado: `readGameId` não existe, e `names` lista os sítios de hoje.
- [ ] **3. Mudar.** `readGameId` é a única função que conhece `uno`. Usam-na `message-map.ts`, `story-composition.ts`, `attachment-bubbles.tsx`, `story/play-card.tsx` e `app/play/match.tsx`; `knownGames` fica à entrada de tudo o que chega do servidor ou do socket com listas de mesas ou de jogos. Uma mesa de um jogo desconhecido mostra, em `app/play/[id].tsx`, `play.update_app` e um botão para voltar. Um cartão desconhecido numa conversa mostra o nome que trouxe e o mesmo aviso, sem botão de jogar.
- [ ] **4. Ver passar:** `bun scripts/test.mjs names play story message && bunx tsc --noEmit && bun run lint`.
- [ ] **5. Commit:** `feat(play): our own names for the games, old cards still open`

---

### Task 4: As contas de cor e os papéis novos

**Files:**
- Create: `mobile/data/color-math.ts`
- Modify: `mobile/constants/theme.ts:148`, `mobile/data/play-theme.ts`, `mobile/components/play/table-theme.tsx`, `mobile/components/play/bits.tsx` (`SheetBody`), `mobile/components/ui/screen-backdrop.tsx:19`
- Test: `mobile/__tests__/color-math.test.ts` (novo), `mobile/__tests__/play-theme.test.ts` (reescrito)

**Interfaces:**
- Consumes: `THEME_PACKS`, `packTokens` (1); `GameId`, `GAME_IDS` (3).
- Produces:

```ts
// color-math.ts: puro, e nunca lança. Uma cor que não se lê vale preto.
export function toRgba(color: string): readonly [number, number, number, number]; // #rgb #rgba #rrggbb #rrggbbaa rgb() rgba() transparent
export function over(top: string, under: string): string;                         // '#rrggbb'
export function contrast(ink: string, ground: string): number;                    // a tinta pode ser translúcida
export function worst(ink: string, grounds: readonly string[]): number;
export function mix(a: string, b: string, t: number): string;                     // em OKLab
export function shade(color: string, light: number, chroma: number): string;      // multiplica L e croma em OKLab
/** A cor, se chega ao alvo em todos os fundos. Senão, a mais próxima que chega: L em OKLab a passos de 0,01, para os dois lados. Senão, preto ou branco, o melhor. */
export function tune(color: string, grounds: readonly string[], target: number): string;

// play-theme.ts
export type ClothId = GameId | 'truths';
export type Cloth = { ground: string; tone: string; dark: string; ink: string; soft: string; a: string; b: string; c: string; stitch: string };
export type TableColors = /* o que já existe, mais: */ {
  veil: number; focus: string; error: string; fringe: string; thread: string; gold: string; goldInk: string;
  cloth: Record<ClothId, Cloth>;
};
export function tableColors(colors: ThemeTokens, layout: ThemeLayout, dark: boolean): TableColors;

// table-theme.tsx: a galeria e os testes de ecrã dão as cores de um tema que não está em uso
export const TablePreview: React.Context<TableColors | null>;   // useTable() olha primeiro para aqui
// screen-backdrop.tsx
export function ScreenBackdrop(p: { dark?: boolean; veil?: number }): JSX.Element | null; // sem `veil`, SCREEN_VEIL
```

`PlayColors` ganha `gold: '#FFB90F'`, `goldInk: '#1B1026'`, `cardPaper: '#FFFCF6'` e `cloth`:

| | ground | tone | dark | ink | soft | a | b | c |
|---|---|---|---|---|---|---|---|---|
| `maka` | `#FFB90F` | `#F0A000` | `#1B1026` | `#1B1026` | `#5A4300` | `#FF3D73` | `#0FAE62` | `#FFFCF6` |
| `chess` | `#A93F22` | `#B94D2E` | `#87290F` | `#FFFCF6` | `#FFD3BF` | `#FFB90F` | `#1B1026` | `#FFFCF6` |
| `checkers` | `#0B4F5C` | `#12707A` | `#083B45` | `#FFFCF6` | `#BFE3E0` | `#FFB90F` | `#FF7A59` | `#CDEBDD` |
| `connect4` | `#1B3FA8` | `#2950C4` | `#142F80` | `#FFFCF6` | `#C9D6FF` | `#FF6FA5` | `#FFB90F` | `#FFFCF6` |
| `truths` | `#067A44` | `#0E8B51` | `#045530` | `#FFFCF6` | `#BDEBD3` | `#FFB90F` | `#5FD69A` | `#FFFCF6` |

**A ordem das contas.** Já ensaiada. Nos 60 lados dos temas da app não mexe no véu, no texto, nas segundas linhas nem nas pastilhas. Em mais de 30 000 temas inventados, planos e Liquid, não houve uma falha:

1. `ground` = `over(background, preto no escuro ou branco no claro)`. As outras cores do tema passam por `over(cor, ground)`.
2. Os fundos: num tema plano, `[ground]`. No Liquid, as seis cores extremas da corrente que `grounds()` de `play-theme.test.ts` já calcula, com o véu como parâmetro.
3. `text = tune(text, fundos, 4.5)`. Se no Liquid nada chega, `veil` sobe de 0,45 em passos de 0,05 até chegar; com 1 só fica o `ground`.
4. `pane` (branco a 0,10 no escuro e 0,46 no claro no Liquid; `surface` nos outros), `card` (`cardColor`) e `sheet` (`#1E1A2C` ou `#FFFFFF` no Liquid; `surface` nos outros, sempre opaca) cedem em passos de 1/20 até o texto chegar a 4,5 por cima deles: os translúcidos perdem opacidade, os opacos misturam-se com o fundo onde o texto melhor se lê.
5. `soft`: nos planos `tune(textSecondary, fundos + pastilhas + cartões + folha, 4.5)`; no Liquid o texto a 0,84 (escuro) ou 0,80 (claro). Se não chega, o texto com a opacidade a subir 0,02 de cada vez.
6. `main = tune(primary, [mainInk], 4.5)`, `focus = tune(primary, fundos, 3)`, `fringe = tune(primary, fundos, 1.9)`, `thread = tune(primary, [goldInk], 3.4)`, `error = tune(danger, [sheet], 4.5)`, `win = tune(gold, fundos, 4.5)`, `clockLow = tune(danger, fundos + pastilhas, 4.5)`.
7. `backFrom = mix(tune(primary, [paper], 9), goldInk, 0.45)`, `backTo = tune(primary, [paper], 3.2)`, `backInk = mix(primary, paper, 0.55)`.
8. Cada pano: `shade(ground, escuro ? 0.97 : 1, tema sem cor ? 0.82 : 1)`, em que "sem cor" é croma OKLab da `primary` abaixo de 0,035. Depois L anda 0,008 de cada vez, a escurecer com letra clara e a clarear com letra escura, até a letra ter 4,6. No Liquid mede-se com o pano a deixar passar 14 % da corrente, ou 5 % com letra escura. `tone` e `dark` levam a mesma mudança. `soft = tune(soft, [ground], 4.6)` e `stitch = tune(primary, [dark], 3)`.

- [ ] **1. Escrever `color-math.test.ts`:**

```ts
test('lê todas as formas que um tema pode trazer', () => {
  expect(toRgba('#abc')).toEqual([170, 187, 204, 1]);
  expect(toRgba('#11223380')[3]).toBeCloseTo(0.5, 2);
  expect(toRgba('rgba(1, 2, 3, 0.4)')).toEqual([1, 2, 3, 0.4]);
  for (const bad of ['', 'red', '#12', 'rgb(a)']) expect(toRgba(bad)).toEqual([0, 0, 0, 1]);
});
test('uma cor que já se lê fica como está', () => expect(tune('#5B3DF5', ['#FFFFFF'], 4.5)).toBe('#5B3DF5'));
test('há sempre uma tinta para um fundo só', () => {
  for (let v = 0; v < 256; v++) { const g = over(`rgb(${v},${v},${v})`, '#000'); expect(worst(tune(g, [g], 4.5), [g])).toBeGreaterThanOrEqual(4.5); }
});
```

- [ ] **2. Reescrever `play-theme.test.ts`.** Uma só função `check(name, colors, layout, dark)` com estes mínimos, medidos sobre os fundos com o véu que saiu:

```ts
const MIN = { text: 4.5, 'text on pane': 4.5, 'text on card': 4.5, 'text on sheet': 4.5, soft: 4.5, 'soft on pane': 4.5, 'soft on card': 4.5, 'soft on sheet': 4.5,
  button: 4.5, focus: 3, fringe: 1.9, thread: 3.4, back: 3.2, error: 4.5, win: 4.5, clockLow: 4.5, 'cloth ink': 4.6, 'cloth soft': 4.6, stitch: 3 };
```

Três blocos: os 20 temas em claro, escuro e escuro com preto real; os que se anulam; e 300 inventados com um gerador de semente fixa, metade Liquid. Os que se anulam são, cada um em plano e em Liquid, claro e escuro: texto igual ao fundo; `onPrimary` igual a `primary`; `primary` igual ao fundo; tudo `#808080`; tudo `#abc`; tudo `rgba(20, 200, 90, 0.05)`; superfície branca com fundo preto e texto branco; cores que não são cores. Dois testes a mais:

```ts
test('nos temas da app o texto e as pastilhas ficam como estavam', () => {
  // veil 0,45; text, pane, card e soft iguais aos de hoje; sheet é a superfície do tema, ou a cor fixa no Liquid
});
test('as folhas são opacas, também no Liquid', () => { for (const c of all) expect(toRgba(c.sheet)[3]).toBe(1); });
```

Ficam como estão as duas provas dos tabuleiros ("squares are told apart" e "a flat theme prints the board on paper"), agora com os temas a virem de `theme-packs.ts`. Saem `gameTint`, `GAME_WASH` e o teste deles; `GAME_FLAT` passa a `Record<GameId, string>` com os fundos dos panos, e o de Maka fica `#8A5A00`, para levar letra branca nas apps antigas.

- [ ] **3. Ver falhar:** `bun scripts/test.mjs color-math play-theme`.
- [ ] **4. Implementar.** As conversões de OKLab são as de `codigo/cor.js`. `useTable()` memoriza por tema, disposição e lado: as contas correm uma vez por tema. `SheetBody` pinta `c.sheet` numa `View`, sem `SheetGlass`. `PlaceGround` e o chão das mesas passam `c.veil` a `ScreenBackdrop`.
- [ ] **5. `GameGlass` (`table-theme.tsx`)** deixa de usar `gameTint` e pinta `cloth[game].ground`, com a mesma assinatura `{ game, over }`. A letra por cima passa a `cloth[game].ink` e `cloth[game].soft` em todos os sítios onde ele se usa: `app/play/index.tsx` (147, 212), `app/play/[id].tsx:178`, `app/chat/[id].tsx:5180` (os jogos nos anexos), `components/play/new-table-sheet.tsx:90`, `chat-game-card.tsx:61`, `pick-game.tsx:43` e `components/story/play-card.tsx:67`.
- [ ] **6. Ver passar:** `bun scripts/test.mjs color-math play theme && bunx tsc --noEmit && bun run lint`.
- [ ] **7. Commit:** `feat(play): table colours that read in every theme`

---

### Task 5: A mesa de uma conversa é dessa conversa

**Files:**
- Modify: `server/internal/modules/play/{model,repository,service,places,controller}.go`; `mobile/data/api/play.ts:184-217`; `mobile/components/play/table-sheets.tsx:235`; `docs/tech/api.md` §12 e `docs/pt/tech/api.md`
- Test: `places_test.go`, `play_test.go`

**Interfaces:**
- Produces, no servidor:

```go
// chatOnly: opened in a chat and never opened up. Only its members, and whoever was invited, are of it.
func (t Table) chatOnly() bool                                                          // t.ChatID != nil && t.Access == AccessFriends
func (s standing) known(t Table) bool                                                   // Invited || InChat || pedido aceite || (Friend && !t.chatOnly())
func (r *Repository) ChatPeople(ctx context.Context, chat uuid.UUID) ([]uuid.UUID, error)
func (s *Service) Invite(ctx context.Context, id, by uuid.UUID, users []uuid.UUID) error // sai a forma "a conversa toda"
func (s *Service) Meet(ctx context.Context, chat, user uuid.UUID, game string) (v TableView, opened bool, err error)
```

- `TableView` e `Card` ganham `ChatID *uuid.UUID` (`chat_id,omitempty`), só para quem é da conversa, e `FromChat bool` (`from_chat`), para todos. `POST /play/chats/:id` responde a mesa com `"opened": bool`.
- Na app: `PlayTable` e `PlayCard` ganham `chat_id?: string; from_chat: boolean`; `meetInChat(chatId, game): Promise<PlayTable & { opened?: boolean }>`; `inviteToTable(id: string, userIds: string[]): Promise<void>`.

**A regra.** Uma mesa com `chatOnly()` não aparece aos amigos em `OpenFor`, e eles recebem `friends_only` ao tentar sentar-se. Ao abrir e ao fechar, o `play.home` silencioso vai aos membros da conversa que estão ligados, e não aos amigos. Não sai `play.wanted`, porque ninguém avisa os favoritos, nem `play.invite`: o aviso é o da mensagem, que a app manda. Quando quem manda na mesa muda o acesso para `ask` ou `open`, ela volta a ser uma mesa como as outras.

- [ ] **1. Escrever `TestAChatsTableIsItsOwn`** em `places_test.go`:

```go
a, member, friend := e.user(), e.user(), e.user()
e.befriend(a, friend)
e.exec(`INSERT INTO play_favorites (user_id, game) VALUES ($1, 'chess')`, friend)
group := e.chat("group", a, member)
v, opened, err := e.svc.Meet(bg, group, a, engine.GameChess)
// opened; v.ChatID == group; v.FromChat
// member: got "play.home"; não got "play.invite"; InChat dá um cartão com Can == CanJoin e ChatID == group
// friend: não got "play.home" nem "play.wanted"; Home não a mostra; Look dá CanFriendsOnly, FromChat e ChatID nil; Join dá ErrFriendsOnly
// friend convidado por a: got "play.invite"; Join passa; a vista dele tem FromChat e ChatID nil
// com outra mesa igual e Patch(access: AccessAsk): o friend já a vê em Home, com CanJoin
```

- [ ] **2. Escrever `TestMeetingTwice`,** os dois toques e a mesa que já não serve:

```go
first, opened, _ := e.svc.Meet(bg, chat, a, engine.GameChess)   // opened
again, opened, _ := e.svc.Meet(bg, chat, a, engine.GameChess)   // !opened, again.ID == first.ID
_, opened, _ = e.svc.Meet(bg, chat, b, engine.GameChess)        // !opened, senta-se
e.ok(e.svc.Leave(bg, first.ID, a)); e.ok(e.svc.Leave(bg, first.ID, b))
third, opened, _ := e.svc.Meet(bg, chat, b, engine.GameChess)   // opened, third.ID != first.ID
```

Num grupo com sete pessoas, a sétima a tocar abre uma segunda mesa (`opened`, id diferente), porque a primeira tem seis.

- [ ] **3. Mudar os dois testes que fixavam o contrário.** Em `TestGameCardInAChat`, os dois toques ao mesmo tempo dão exatamente um `opened`, e `a` **não** recebe `play.invite`. Em `TestInvitesAndHome`, o membro do grupo entra por convite com o seu id, e sai a chamada com a conversa inteira.
- [ ] **4. Ver falhar:** `emgo go test ./internal/modules/play/ -run 'Chats|Meeting|GameCard|InvitesAndHome'`. Esperado: não compila.
- [ ] **5. Implementar.** `known` e o SQL de `OpenFor` (`repository.go:395`) têm de dizer o mesmo. `viewOf` preenche `ChatID` com `InChat`; `draw` preenche `FromChat`. O controlador recusa `chat_id` em `/invite` com 400.
- [ ] **6. Ver passar:** `emgo go test ./internal/modules/play/... -count=1 && emgo go vet ./...`, e na app `bunx tsc --noEmit && bun scripts/test.mjs play`.
- [ ] **7. Escrever nas duas páginas da API** `chat_id`, `from_chat`, `opened`, e que os convites são a pessoas.
- [ ] **8. Commit:** `feat(play): a table opened in a chat belongs to that chat`

---

### Task 6: O pano vivo

**Files:**
- Create: `mobile/data/cloth-shape.ts`, `mobile/components/play/cloth.tsx`, `mobile/components/play/hem.tsx`
- Test: `mobile/__tests__/cloth-shape.test.ts`

**Interfaces:**
- Consumes: `TableColors` (4).
- Produces:

```ts
// cloth-shape.ts: tudo 'worklet', sem importar nada
/** O bico do pano (ax, ay) e quanto a bainha sobe por ponto para cada lado. */
export type Hem = { ax: number; ay: number; m: number };
export const SPRINGS: { follow: [620, .95]; fly: [300, .84]; land: [420, .72]; cloth: [170, .9]; pull: [260, 1]; open: [150, .94]; close: [190, .86]; swing: [300, .5]; press: [520, .62] };
export function spring(k: number, ratio: number, velocity?: number): { mass: 1; stiffness: number; damping: number; velocity: number };
/** Os caminhos SVG da bainha e do pano. Com `flip`, o pano sobe de uma borda de baixo a essa altura. */
export function hemPath(w: number, hem: Hem, flip?: number): { line: string; area: string };
export function rise(w: number, hem: Hem): number;                         // quanto as dobras se cortam acima da bainha
export function boxes(w: number, h: number, hem: Hem): { r: number; x: number; y: number; turn: number };
export function pulled(rest: Hem, w: number, dx: number, dy: number, closing?: boolean): Hem;
export function opened(w: number, h: number): Hem;
export function opensOnRelease(r: { dy: number; vy: number; h: number }): boolean;
export function closesOnRelease(r: { dy: number; vy: number; h: number }): boolean;

// cloth.tsx
export function useCloth(o: { w: number; h: number; rest: Hem; up?: boolean; onOpen(): void; onClose(): void }): ClothControls;
export type ClothControls = { hem: SharedValue<Hem>; open: boolean; corner: ComposedGesture; strip: ComposedGesture; show(): void; hide(): void; swing(): void };
export function PulledCloth(p: { cloth: ClothControls; w: number; h: number; up?: boolean; children: ReactNode }): JSX.Element;
```

**As contas** são as de `codigo/pano-vivo.js` (`borda`) e, para puxar e largar, as de `codigo/lista.js`, com quatro acrescentos:

- `rise = 9 + 0.036 × hypot(d, m × d)`, com `d` a maior distância de `ax` a um lado: meia barra tecida mais a barriga da curva.
- As dobras cortam-se com duas caixas de `2r × r`, uma dentro da outra, ambas com a origem a meio da borda de baixo. A de fora: `translate(ax − r, y − r) rotate(−f)`. A de dentro: `rotate(2f)`. O conteúdo: `rotate(−f)`, posto em `(r − ax, r − y)`. Aqui `y = ay − rise`, `f = atan(max(0, m))` e `r = ceil(hypot(w, opened(w, h).ay))`. Qualquer ponto do ecrã está a `r` ou menos do bico, por isso as caixas chegam sempre.
- `opened` = `{ ax: w/2, ay: h + max(90, 0.169 × w + 19), m: 0.3 }`. Com os 90 do protótipo, num tablet os cantos ficavam destapados.
- `hem.tsx` desenha uma faixa de altura fixa, `max(260, 0.34 × w + 60)`, que acompanha o bico com `translateY`. Dentro dela o caminho muda com `useAnimatedProps`. De trás para a frente: sombra `#0E0A18` a 0,17 deslocada (−3, 9); franja de 17 com traços 2,4/3,2 em `fringe`; pano em `main`; barra tecida pelo lado de dentro, dourado 15, `goldInk` 15 com traços 5/5, `goldInk` 3. Acima da faixa, uma `View` em `main`.

- [ ] **1. Escrever o teste.** Os três caminhos são os do desenho aprovado. Estes testes, e os das tarefas 8 e 9, já passaram contra um rascunho descartável:

```ts
test('a bainha é a aprovada', () => {
  expect(hemPath(390, { ax: 327, ay: 66, m: 1.1 }).line).toBe('M267.0 0.0 Q291.7 22.0 316.4 54.4 Q327.0 69.5 337.6 54.4 Q362.3 22.0 387.0 0.0');
  expect(hemPath(390, { ax: 195, ay: 300, m: 0.34 }).line).toBe('M0.0 233.7 Q84.5 249.9 169.0 291.2 Q195.0 302.7 221.0 291.2 Q305.5 249.9 390.0 233.7');
  expect(hemPath(390, { ax: 195, ay: 300, m: 0.34 }, 844).line).toBe('M0.0 610.3 Q84.5 594.1 169.0 552.8 Q195.0 541.3 221.0 552.8 Q305.5 594.1 390.0 610.3');
});
test('aberto, cobre tudo em qualquer tamanho', () => {
  for (const w of [320, 390, 640, 1024, 1440]) for (const h of [420, 760, 980]) {
    const o = opened(w, h);
    expect(o.ay - rise(w, o) - (o.m * w) / 2, `${w}×${h}`).toBeGreaterThanOrEqual(h);
  }
});
test('largar abre ou fecha', () => {
  const h = 700;
  expect([[10, 421], [211, 0], [211, -301], [100, 0]].map(([dy, vy]) => opensOnRelease({ dy, vy, h }))).toEqual([true, true, false, false]);
  expect([[-10, -351], [-169, 0], [-100, 0]].map(([dy, vy]) => closesOnRelease({ dy, vy, h }))).toEqual([true, true, false]);
});
test('as molas', () => expect(spring(170, 0.9).damping).toBeCloseTo(23.47, 2));
```

E dois com muitos pontos, sobre larguras 320 a 1440, alturas 420 a 980, `ax` em cinco sítios, e `m` de −0,22 a 1,1: `'as dobras nunca saem do pano'` (em cada `x`, o corte `ay − rise − max(0, m)·|x − ax|` fica 7,5 ou mais acima da curva de `hemPath`); e `'as duas caixas mostram só o que está acima do corte'` (roda-se cada ponto para dentro de cada caixa e compara-se com a mesma linha).

- [ ] **2. Ver falhar:** `bun scripts/test.mjs cloth-shape`.
- [ ] **3. Implementar `cloth-shape.ts`** e ver passar.
- [ ] **4. Implementar `hem.tsx` e `cloth.tsx`.** O puxão agarra-se com `Gesture.Pan().activeOffsetY(8).failOffsetX([-24, 24])`, invertido quando `up`, junto com `Gesture.Tap()`. Enquanto o dedo está em baixo, o bico segue-o com `SPRINGS.pull`. Ao largar, `open` ou `close` com a velocidade do dedo, limitada a −400…4200 e −4200…400. O conteúdo anda `translateY = min(0, ay − h)`; quando `up`, `max(0, h − ay)`. Quando `rest` muda com o pano fechado, o bico vai para lá com `SPRINGS.land`. A vibração é curta ao agarrar e ao abrir (`expo-haptics`, como no resto da app). Quando `w` ou `h` muda com a lista aberta, o bico salta para `opened(w, h)` sem animação. Com movimento reduzido não há puxão: o toque abre e fecha com 120 ms de opacidade, e `swing()` não faz nada.
- [ ] **5. `bunx tsc --noEmit && bun run lint`.** O que se vê prova-se na tarefa 8, com a galeria.
- [ ] **6. Commit:** `feat(play): a cloth that can be pulled`

---

### Task 7: Os desenhos, os nomes e a letra

**Files:**
- Create: `mobile/components/play/drawings/{cards,pieces,weave}.ts`, `mobile/components/play/{game-name,cloth-ground}.tsx`, `mobile/data/play-font.ts`
- Modify: `mobile/package.json` e `mobile/bun.lock` (a letra), `mobile/components/play/game-art.tsx`
- Test: `mobile/__tests__/drawings.test.ts`

**Interfaces:**
- Consumes: `Cloth`, `ClothId`, `TableColors` (4).
- Produces:

```ts
// drawings/: funções puras que devolvem SVG em texto. `id` torna únicos os ids de dentro.
export type Force = 'r' | 'y' | 'g' | 'b';
export function makaCard(force: Force | null, value: string, id: string): string;     // de cartaMaka()
export function cardBack(c: Pick<TableColors, 'backFrom' | 'backTo' | 'backInk'>, id: string): string; // de verso()
export function chessPiece(kind: 'k' | 'q' | 'r' | 'b' | 'n' | 'p', white: boolean, id: string): string; // de peca()
export function bottleCap(white: boolean, king: boolean, id: string): string;          // de rolha()
export function button4(a: boolean, id: string): string;                               // de botaoPeca()
export function woven(cloth: Cloth, w: number, id: string): string;                    // de barra(): 13 de altura
// play-font.ts
export const GAME_FONT = 'Ojuju_800ExtraBold';
export function useGameFont(): boolean;      // carrega à primeira vez que alguém a pede; false até lá, e se falhar
// componentes
export function GameName(p: { id: ClothId; size: number; color: string }): JSX.Element;
export function ClothGround(p: { cloth: Cloth; id: string }): JSX.Element;             // preenche o pai: pano e barra tecida em cima
export function GameArt(p: { game: ClothId; size: number }): JSX.Element;              // mesma assinatura, mais 'truths'
export function GameMark(p: { game: ClothId; size: number }): JSX.Element;
```

- [ ] **1. Escrever o teste:** todos os desenhos, para todas as forças, valores e peças, com dois `id` diferentes:

```ts
test('são SVG que o telemóvel sabe desenhar', () => {
  for (const [name, svg] of ALL) {
    expect(svg, name).not.toMatch(/<(filter|mask|style|foreignObject)|class=|var\(|currentColor/);
    expect(tagsClose(svg), name).toBe(true);
    for (const f of svg.matchAll(/font-family="([^"]+)"/g)) expect(f[1], name).toBe(GAME_FONT);
    expect(svg, name).not.toContain('font-weight');
  }
});
test('duas cartas no mesmo ecrã não partilham ids', () => {
  expect(ids(makaCard('r', '7', 'a')).filter((i) => ids(makaCard('r', '7', 'b')).includes(i))).toEqual([]);
});
```

- [ ] **2. Ver falhar,** depois juntar a letra: `cd mobile && bun add @expo-google-fonts/ojuju@0.4.1`. `node node_modules/@expo/fingerprint/bin/cli.js .` tem de continuar a dar o hash das Global Constraints; se não der, parar e dizer.
- [ ] **3. Portar** `cartaMaka`, `verso`, `forma` de `codigo/cartas.js`, `peca`, `rolha`, `botaoPeca` de `codigo/pecas.js` e `barra` de `codigo/pano.js`, sem mudar formas nem cores.
- [ ] **4. `GameName`** escreve o nome traduzido em Ojuju. O V da Ojuju lê-se U: "Verdade ou mentira" desenha o seu com o caminho `LV` de `codigo/jogos.js:3`, e o leitor de ecrã recebe a palavra inteira. Até a letra chegar, usa o negrito do tema. As artes com números esperam por ela.
- [ ] **5. `GameArt` e `GameMark`** passam a compor estes desenhos com `SvgXml`, com as disposições de `arte()` em `codigo/jogos.js`. Tudo o que hoje os usa muda de roupa sem mudar de código.
- [ ] **6. Ver passar:** `bun scripts/test.mjs drawings && bunx tsc --noEmit && bun run lint`.
- [ ] **7. Commit:** `feat(play): the games' own drawings and lettering`

---

### Task 8: A lista e a galeria

**Files:**
- Create: `mobile/data/play-list.ts`, `mobile/components/play/games-list.tsx`, `mobile/app/dev/games.tsx`
- Modify: `mobile/app/_layout.tsx:150` e `:369`, `mobile/app/settings.tsx:1115`, `mobile/i18n/locales/{pt,en}.ts`
- Test: `mobile/__tests__/play-list.test.ts`

**Interfaces:**
- Consumes: `PlayCard`, `PlayPerson` (API); `GAME_PLAYERS` (3); `ClothId`, `TablePreview` (4); `PulledCloth`, `useCloth` (6); `GameName`, `ClothGround`, desenhos (7).
- Produces:

```ts
export type Fold = {
  id: ClothId;
  /** Pessoas que faltam nesta conversa ou chamada para se poder jogar. 0: pode-se. */
  lacks: number;
  /** `missing`: quantas faltam na mesa para começar, já contando contigo. */
  table?: { id: string; state: 'mine' | 'waiting' | 'playing'; people: PlayPerson[]; missing: number };
};
export function foldsFor(o: { people: number; tables: readonly PlayCard[]; me: string | undefined; truths: boolean }): Fold[];
export function foldHeights(o: { space: number; ids: readonly ClothId[]; fontScale: number }): { rows: number[]; scrolls: boolean };

export function GamesList(p: {
  folds: Fold[]; w: number; h: number; place: 'chat' | 'call' | 'live'; safeTop: number; safeBottom: number;
  busy: ClothId | null; onPick(id: ClothId): void; onClose(): void; strip: ComposedGesture;
}): JSX.Element;
```

- `GAME_PLAYERS` diz quantas pessoas pede cada jogo; a Verdade ou mentira pede 2.
- Ordem fixa: `maka`, `chess`, `checkers` e `connect4` lado a lado, `truths` no fim e só quando `truths` é verdade. Entre várias mesas do mesmo jogo escolhe-se a tua, depois a primeira que espera, depois a que joga.
- Alturas: `maka` e `chess` 1, o par 1,06, `truths` 0,56 (0,62 com menos de 570 de espaço). Mínimos 112, 118 e 72, multiplicados pela letra do sistema; se não couberem, `scrolls`.
- Medidas de texto e arte: as de `codigo/estilo.css` e `codigo/lista.js`, que o documento já aprovou. Acima de 640 de largura, o pano cobre tudo e o conteúdo fica ao centro em 640.

Textos novos, em `play`:

| Chave | Português | Inglês |
|---|---|---|
| `games` | GAMES | GAMES |
| `open_games` / `close_games` | Abrir os jogos / Fechar os jogos | Open games / Close games |
| `fold_maka` | Livra-te das cartas | Get rid of your cards |
| `fold_duel` | Um contra um | One on one |
| `fold_truths` | Duas verdades, uma mentira | Two truths, one lie |
| `people_range` / `people_min` | {{min}} a {{max}} pessoas / {{min}} ou mais pessoas | {{min}} to {{max}} people / {{min}} or more people |
| `ten_minutes` | 10 minutos cada um | 10 minutes each |
| `lacks_one` / `lacks_other` | Falta uma pessoa / Faltam {{count}} pessoas | One more person needed / {{count}} more people needed |
| `tap_to_sit` | Toca para te sentares | Tap to sit down |
| `only_chat` / `only_chat_hint` | Só esta conversa / Entra quem está na conversa, e quem convidares | This chat only / People in the chat, and anyone you invite |

O Maka diz `fold_maka` e `people_range`; o Xadrez `fold_duel` e `ten_minutes`; Damas e 4 em linha só `fold_duel`; Verdade ou mentira `fold_truths` e `people_min`. Com mesa à espera, a dobra mostra as caras, `waiting_you` e, se `missing` for 0, `tap_to_sit`; senão `need_more`. A jogar, `playing_now`. A tua, `resume`.

- [ ] **1. Escrever o teste:**

```ts
const ids = (f: Fold[]) => f.map((x) => x.id);
test('a ordem, e a Verdade ou mentira só onde se joga', () => {
  expect(ids(foldsFor({ people: 5, tables: [], me: 'a', truths: true }))).toEqual(['maka', 'chess', 'checkers', 'connect4', 'truths']);
  expect(ids(foldsFor({ people: 5, tables: [], me: 'a', truths: false }))).not.toContain('truths');
});
test('sozinho, falta uma pessoa para todos', () =>
  expect(foldsFor({ people: 1, tables: [], me: 'a', truths: true }).every((f) => f.lacks === 1)).toBe(true));
test('a mesa aberta diz quem espera', () => {
  const [maka, chess] = foldsFor({ people: 5, me: 'a', truths: false, tables: [card('maka', ['b']), card('chess', ['b', 'c'], 'playing'), card('chess', ['d'])] });
  expect(maka.table).toMatchObject({ state: 'waiting', missing: 0 });
  expect(chess.table).toMatchObject({ state: 'waiting' });              // a que espera, e não a que joga
});
test('a minha mesa ganha às outras', () =>
  expect(foldsFor({ people: 5, me: 'a', truths: false, tables: [card('maka', ['b']), card('maka', ['a'])] })[0].table?.state).toBe('mine'));
test('a 640 de altura cabe; com letra grande ou ecrã baixo, rola', () => {
  const ids = ['maka', 'chess', 'checkers', 'connect4', 'truths'] as const;
  expect(foldHeights({ space: 640 - 80 - 44, ids, fontScale: 1 }).scrolls).toBe(false);
  expect(foldHeights({ space: 640 - 80 - 44, ids, fontScale: 1.5 }).scrolls).toBe(true);
  expect(foldHeights({ space: 480 - 80 - 44, ids, fontScale: 1 }).scrolls).toBe(true);
});
```

- [ ] **2. Ver falhar,** implementar `play-list.ts`, ver passar.
- [ ] **3. `GamesList`.** Cada dobra é um botão com um só nome para o leitor de ecrã: jogo, o que é, quem espera ou quantos faltam. Uma dobra com `lacks` fica com a arte a 0,34 e `aria-disabled`. As artes entram e reagem ao toque com os tempos de `codigo/lista.js`. A faixa de baixo, em `main`, diz `close_games` e é também a pega para fechar.
- [ ] **4. A galeria** `/dev/games?scene=…&theme=…&scheme=…&black=1&w=320&h=640&lang=…`, com cenas `corner`, `list`, `waiting`, `lacking`, `call`, `button`, `card`, `names` e `themes` (as 60 combinações em pequeno). Veste-se com `TablePreview`, sem tocar no tema de quem a abre. Segue `app/dev/bot-components.tsx`: registo em `_layout.tsx`, linha nas Definições só em `__DEV__`. No arranque, e só em `__DEV__` na web, um endereço `/dev/…` fica onde está mesmo sem sessão, como já acontece com `/play`.
- [ ] **5. Ver e medir.** `bunx expo start --web --port 8099` em segundo plano; depois, com `K=~/.claude/skills/design-epico/kit/d.mjs`, `node $K confere --url "http://localhost:8099/dev/games?scene=list&w=320&h=640"`, e o mesmo a 360 × 640, 390 × 844 e 1280 × 800, em claro, escuro e Liquid. Esperado: 0 ERRO. Abrir as imagens ao lado de [`mesa.webp`](../specs/2026-12-24-jogos-na-app/mesa.webp) e do protótipo, e puxar o pano com o rato: segue o ponteiro, abre e fecha com a velocidade que levava, e as dobras nunca saem do pano.
- [ ] **6. Commit:** `feat(play): the games list, on cloth`

---

### Task 9: O canto nos grupos e o ícone nas conversas a dois

**Files:**
- Create: `mobile/data/games-door.ts`, `mobile/data/games-seen.ts`, `mobile/components/chat/chat-games.tsx`
- Modify: `mobile/app/chat/[id].tsx` (3225 `sendGameCard`, 3463 `handlePlayGame`, 3755–3965 cabeçalho, 3977–4156 conversa, 1873 visíveis), `mobile/components/chat/sealed-messages-banner.tsx`, `mobile/app/play/index.tsx` e `mobile/components/play/new-table-sheet.tsx` (sai `?chat=` e `chatId`)
- Test: `mobile/__tests__/games-door.test.ts`

**Interfaces:**
- Consumes: `Hem`, `useCloth`, `PulledCloth` (6); `foldsFor`, `GamesList` (8); `meetInChat` (5); `useChatTables` (`data/play-chat.ts`); `useActiveCall` (`data/active-call.ts`).
- Produces:

```ts
export type Door = 'corner' | 'icon' | null;
export function gamesDoor(o: { group: boolean; channel: boolean; self: boolean; bot: boolean; canCall: boolean; gameAllowed: boolean }): Door;
export type Rect = { x: number; y: number; w: number; h: number };   // y a contar do fundo do cabeçalho
export type CornerForm = 'full' | 'small' | 'tucked' | 'gone';
export function cornerForm(o: { w: number; searching: boolean; selecting: boolean; scrolled: number; keyboard: boolean; pill: boolean; assisted: boolean; targets: readonly Rect[] }): CornerForm;
export function cornerRest(form: CornerForm, w: number, ax?: number): Hem; // full {w−63, 66, 1.1} · small {w−38, 36, 1.15} · tucked e gone {ax ?? w−38, −46, 1.1}
/** Só quem abriu a mesa manda o cartão, e só onde pode escrever. Um servidor antigo não diz `opened`: não se manda. */
export function sendsCard(o: { opened?: boolean; canWrite: boolean; gameAllowed: boolean }): boolean;
/** Enquanto uma corre, as chamadas seguintes não fazem nada. */
export function oneAtATime<A extends unknown[]>(run: (...a: A) => Promise<void>): (...a: A) => Promise<void>;

// games-seen.ts, no molde de data/wink-prefs.ts, chave 'zwo.games.corner.v1'
export function takeFirstSwing(): Promise<boolean>;                   // true uma só vez por aparelho

export const ChatGames: ForwardRefExoticComponent<ChatGamesProps & RefAttributes<{ open(): void }>>;
export type ChatGamesProps = {
  chatId: string; door: Exclude<Door, null>; headerH: number; people: number; canWrite: boolean; gameAllowed: boolean;
  form: CornerForm; onCard(game: GameId): void; onTruths(): void; onOpenChange(open: boolean): void;
};
```

**A regra do canto.** As pegas são retângulos no canto de cima à direita: 126 × 70 inteiro, 76 × 44 encolhido. Um alvo está livre se, de um dos lados da pega, sobrar dele uma área de 44 × 44, ou a sua largura e altura inteiras quando é mais pequeno. Pesquisa ou seleção: `gone`. Rolou mais de 48, teclado aberto ou pastilha das mensagens seladas: no máximo `small`. Depois, a maior forma que deixa todos os alvos livres; se nenhuma deixa, `tucked`. Com um leitor de ecrã ligado, ou com o foco do teclado no canto (`assisted`), fica `small` em vez de `tucked`: aí nada se toca pela posição, e o canto não pode desaparecer.

- [ ] **1. Escrever o teste:**

```ts
const calm = { w: 320, searching: false, selecting: false, scrolled: 0, keyboard: false, pill: false, assisted: false, targets: [] as Rect[] };
const form = (o: Partial<typeof calm>) => cornerForm({ ...calm, ...o });
test('a forma do canto', () => {
  expect(form({})).toBe('full');
  expect([form({ searching: true }), form({ selecting: true })]).toEqual(['gone', 'gone']);
  expect([form({ scrolled: 49 }), form({ keyboard: true }), form({ pill: true })]).toEqual(['small', 'small', 'small']);
});
test('a 320 não tapa nada em que se toque', () => {
  expect(form({ targets: [{ x: 52, y: 20, w: 240, h: 60 }] })).toBe('full');    // sobram 142 à esquerda
  expect(form({ targets: [{ x: 200, y: 10, w: 108, h: 48 }] })).toBe('small');  // sobram 44
  expect(form({ targets: [{ x: 250, y: 10, w: 58, h: 36 }] })).toBe('tucked');  // não sobra nada
  expect(form({ assisted: true, targets: [{ x: 250, y: 10, w: 58, h: 36 }] })).toBe('small');
});
test('onde há porta', () => {
  const group = { group: true, channel: false, self: false, bot: false, canCall: true, gameAllowed: true };
  expect(gamesDoor(group)).toBe('corner');
  expect(gamesDoor({ ...group, group: false })).toBe('icon');
  for (const no of [{ channel: true }, { self: true }, { bot: true }, { canCall: false }, { gameAllowed: false }]) expect(gamesDoor({ ...group, ...no })).toBeNull();
});
test('quem não pode escrever abre a mesa e não manda cartão', () => {
  expect(sendsCard({ opened: true, canWrite: true, gameAllowed: true })).toBe(true);
  for (const no of [{ canWrite: false }, { gameAllowed: false }, { opened: false }, { opened: undefined }]) expect(sendsCard({ opened: true, canWrite: true, gameAllowed: true, ...no })).toBe(false);
});
test('dois toques, uma mesa', async () => {
  let runs = 0; const go = oneAtATime(async () => { runs++; await Bun.sleep(5); });
  await Promise.all([go(), go()]); expect(runs).toBe(1);
  await go(); expect(runs).toBe(2);
});
```

- [ ] **2. Ver falhar,** implementar `games-door.ts` e `games-seen.ts`, ver passar.
- [ ] **3. `ChatGames`** vive ao lado do cabeçalho, por baixo dele (zIndex 9), a partir de `headerH`. No canto, a palavra GAMES em 57 acima do bico, que desaparece na forma pequena. O canto tem o nome `open_games` e `aria-expanded`. Escolher um jogo: `oneAtATime(meetInChat)`, cartão se `sendsCard`, e a navegação de hoje para a mesa. `truths` chama `onTruths`, que é `handlePlayGame()`. Um erro mostra `playError`, como em `ChatGameCard`.
- [ ] **4. Com a lista aberta,** o voltar do Android e a tecla Escape fecham-na; o foco vai para a primeira dobra e, ao fechar, volta ao canto; a conversa por trás sai do leitor de ecrã (`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`) e, na web, fica `visibility: hidden` quando o pano a cobre. O cabeçalho continua a usar-se. Enquanto o pano desce, a conversa recua até 0,965 do tamanho e escurece até metade, como em `codigo/lista.js`.
- [ ] **5. `app/chat/[id].tsx`.** Nos grupos sai o ícone de comando; nas conversas a dois ele chama `open()`, e o pano desce do sítio do ícone (`cornerRest('tucked', w, ax)`, com `ax` no centro dele). As formas decidem-se quando a lista pára de rolar, quando chega uma mensagem e quando muda o tamanho: medem-se com `measureInWindow`, como em `[id].tsx:5773`, as bolhas visíveis que tocam nos 70 pontos por baixo do cabeçalho. A pastilha das mensagens seladas passa a ocupar o espaço à esquerda do canto (`left: Spacing.sm, right: 84`).
- [ ] **6. Balançar uma vez.** `takeFirstSwing()` 900 ms depois de abrir o primeiro grupo com canto: `swing()`.
- [ ] **7. Com uma chamada desta conversa em curso** (`useActiveCall()?.chatId === id`), o canto e o ícone abrem a chamada já com a lista: `` router.push(`/call/${id}?mode=${mode}&games=1`) ``.
- [ ] **8. Ver passar:** `bun scripts/test.mjs games-door chat && bunx tsc --noEmit && bun run lint`, e a cena `corner` da galeria a 320, 360 e 390, com `confere`.
- [ ] **9. Commit:** `feat(chat): a GAMES corner in groups`

---

### Task 10: GAMES nas chamadas e nas lives

**Files:**
- Create: `mobile/components/play/games-button.tsx`
- Modify: `mobile/app/call/[id].tsx` (189, 417, 446, 470–471, 727), `mobile/app/call/[id].web.tsx` (365, 423, 457), `mobile/components/live/live-stage.tsx` (371–377, 434, 490), `mobile/app/live/[id].web.tsx` (520, 574, 626, 688), `mobile/components/play/{place-table,table-theme}.tsx`, `mobile/components/play/bits.tsx:115` (`PlaySheet` perde `dark`)
- Delete: `mobile/components/play/pick-game.tsx`
- Test: `mobile/__tests__/play-places.test.ts` (novo)

**Interfaces:**
- Consumes: `useCloth` com `up` (6); `GamesList` (8); `startPlace` (`data/play-place.ts`).
- Produces:

```ts
export function GamesButton(p: { size: number; onPress(): void; expanded: boolean; ref?: Ref<View> }): JSX.Element; // ícone, GAMES e a banda dourada
/** O pano que sobe do botão e cobre o ecrã. `from`: centro do botão, em pontos do ecrã. */
export function GamesFromBelow(p: { visible: boolean; from: { x: number; y: number }; people: number; truths: boolean; place: 'call' | 'live'; onPick(id: ClothId): void; onClose(): void }): JSX.Element;
export function PlaceGround(): JSX.Element;   // sem `dark`: segue o tema
```

- [ ] **1. Escrever o teste,** que lê os ficheiros como texto:

```ts
test('só o cartão das stories veste o escuro à força', () => {
  expect(filesWith(/<DarkTable\b|useTable\(true\)|<ScreenBackdrop dark \/>/)).toEqual(['components/story/play-card.tsx']);
});
test('as quatro portas são a mesma', () => {
  for (const f of ['app/call/[id].tsx', 'app/call/[id].web.tsx', 'components/live/live-stage.tsx', 'app/live/[id].web.tsx']) {
    expect(source(f), f).toContain('<GamesButton'); expect(source(f), f).toContain('<GamesFromBelow');
    expect(source(f), f).not.toContain('PickGameSheet');
  }
});
```

- [ ] **2. Ver falhar.** Implementar `games-button.tsx` com as medidas de `codigo/chamada.js` e `codigo/estilo.css`: 54 a 62 de largura, razão 62/58, canto 17, em `main`, banda de baixo de 7.
- [ ] **3. Trocar nos quatro ecrãs.** Quem pode abrir é quem hoje pode: nas lives, quem apresenta. `people` são as pessoas da chamada, ou as que estão em palco. `truths` só nas chamadas a dois, onde hoje se joga. Escolher um jogo chama `startPlace`, como hoje, e não manda cartão. Na web, o resto da chamada fica `inert` com a lista aberta. `?games=1` abre-a à chegada.
- [ ] **4. O tema de cada pessoa.** Saem `useTable(true)`, `dark={false}`, `DarkTable` de `place-table.tsx` e a barra de estado clara à força (`[id].tsx:470`). `gamePeer` e `gameTimer` passam de `CameraColors.onStage` para `c.text`: por trás deles está o chão da mesa, e não o vídeo.
- [ ] **5. Ver passar:** `bun scripts/test.mjs play-places call live && bunx tsc --noEmit && bun run lint`. As cenas `call` e `button` da galeria a 320 × 640 e 390 × 844, em claro e escuro.
- [ ] **6. Commit:** `feat(calls): GAMES opens the same list in calls and lives`

---

### Task 11: O cartão, as mesas e a página `/play` vestidos

**Files:**
- Modify: `mobile/components/play/{chat-game-card,new-table-sheet,table-sheets,table-view,face-tile,turn-ring,bits,consent}.tsx`, `mobile/components/story/play-card.tsx`, `mobile/app/play/{index,[id],match}.tsx`
- Test: `mobile/__tests__/play-model.test.ts`

**Interfaces:**
- Consumes: tudo o que está para trás.
- Produces, em `data/play-model.ts`: `accessKey(t: { access: TableAccess; from_chat?: boolean }): string`, que dá `play.only_chat` para uma mesa de conversa com acesso `friends`, e `play.access_${access}` nas outras.

- [ ] **1. Escrever o teste:**

```ts
test('a mesa de uma conversa diz que é só dela', () => {
  expect(accessKey({ access: 'friends', from_chat: true })).toBe('play.only_chat');
  expect(accessKey({ access: 'friends' })).toBe('play.access_friends');
  expect(accessKey({ access: 'ask', from_chat: true })).toBe('play.access_ask');
});
```

- [ ] **2. Ver falhar,** implementar, ver passar. Usam-na a folha de convites (com `only_chat_hint`), a porta de uma mesa e o texto de quem ficou de fora (`consent.tsx:56`).
- [ ] **3. O cartão da conversa** (`ChatGameCard`, mesma assinatura): largura até 236 e 62 % da conversa, pano com a barra tecida, nome em Ojuju, lugares de 38 com os vazios a tracejado, botão a toda a largura em `gold` e `goldInk`. Medidas de `codigo/cartao.js` e da classe `retalho`. O das stories segue o mesmo desenho.
- [ ] **4. As mesas de hoje:** chão, caras (`pane`), contorno da vez, botões (`main`, e `gold` no que está a chamar por ti), folhas (`sheet`) e o nome do jogo em Ojuju. Tabuleiros e cartas em jogo não mudam.
- [ ] **5. A página `/play`:** cada cartaz é uma dobra (`ClothGround`, `GameName`, arte); favoritos, mesas de amigos e desconhecidos ficam onde estão.
- [ ] **6. Ver passar:** `bun scripts/test.mjs play story && bunx tsc --noEmit && bun run lint`; cenas `card` e `themes` com `confere`: 0 ERRO.
- [ ] **7. Commit:** `feat(play): tables, cards and the games page in the new cloth`

---

### Task 12: Documentos e prova final

**Files:**
- Modify: `docs/tech/design-system.md` §5.5, `CHANGELOG.md`, `docs/pt/superpowers/specs/2026-12-24-jogos-na-app-design.md`
- Create: `docs/superpowers/specs/2026-12-24-jogos-na-app-design.md` (a versão inglesa, com as imagens da pasta portuguesa)

- [ ] **1. `design-system.md` §5.5** diz as regras de agora: a frase "O chão, as caras, o texto e os botões são do tema. O pano, as cartas e as peças são do jogo.", a tabela dos papéis com os mínimos, a ordem das contas, o que acontece a um tema feito à mão, e que as chamadas seguem o tema. Os tabuleiros descrevem-se como estão.
- [ ] **2. `CHANGELOG.md`:** uma entrada em "Não lançado", na voz das que lá estão: o canto, a lista, o botão das chamadas, a mesa que é só da conversa, um aviso em vez de dois, e que quem testa a `dev` tem de atualizar a app junto com o servidor, porque o id do jogo mudou nos dois.
- [ ] **3. Acertar o documento de desenho** com os cinco pontos de "Onde o plano se afasta do documento", e traduzi-lo. `names.test.ts` não olha para esta pasta: é aqui que se explica porque o nome saiu.
- [ ] **4. Tudo verde de uma vez:** na app, `bunx tsc --noEmit`, `bun run lint`, `bun scripts/test.mjs` e o hash da impressão nativa; no servidor, `migra down 1 && migra up`, `emgo go test ./... -count=1`, `emgo go vet ./...`, `emgo go build -o /tmp/api ./cmd/api`.
- [ ] **5. A galeria inteira:** `confere` em `corner`, `list`, `waiting`, `lacking`, `call`, `button` e `card`, a 320 × 640, 390 × 844 e 1280 × 800, em claro e escuro, português e inglês; `themes` vista com os olhos nas 60 combinações. Repetir `list` com movimento reduzido e com a letra do sistema a 200 %.
- [ ] **6. Um grupo a sério, no computador.** O servidor em Docker na mesma rede, só em `127.0.0.1:8080`, com `APP_ENV=dev` (que devolve os códigos de entrada), segredos inventados para o ensaio, `redis:7-alpine` e a base de ensaio; a app web em `localhost`; três contas de ensaio, duas num grupo e uma amiga de fora. Só com o teclado: abrir o canto, escolher Maka, ver um só cartão no grupo, sentar a segunda pessoa a partir da dobra, fechar com Escape. A de fora não vê a mesa. Um cartão com o id antigo abre como Maka.
- [ ] **7. Arrumar o que se montou:** `docker rm -f zwo-jogos-pg && docker network rm zwo-jogos && docker volume rm zwo-jogos-go`, e o Expo na porta 8099.
- [ ] **8. Commit:** `docs(play): games doors and table colours`

**O que não se prova aqui e precisa de um telemóvel:** a fluidez do puxão num Android de entrada (se passar de 16,7 ms por quadro, `hem.tsx` passa a Skia), a vibração, o TalkBack e o VoiceOver, e como o Android desenha a borda das caixas rodadas.

## Fora desta entrega

Recolher a mesa para o canto, o canto vestido do jogo e o botão que diz Mesa; o desenho novo das cartas em jogo e dos tabuleiros; arrastar; os gritos; a sala de espera e o fim (entrega 2). A Sueca (3). As regras da casa (4).
