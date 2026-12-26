# 0003 — Code by creators: web games in a closed page, mods in QuickJS

**Decided:** 2026-12-25 · **Status:** proposed, accepted when #765 is merged · **Issues:** #753, #754

People outside the team will make themes, filters, mods and games, and anyone
will run them from the app. That is somebody else's program on the phone where
somebody's conversations are. The app has also said until now that it opens
nothing in a WebView (`mobile/data/browser.ts`): providers refuse OAuth in one,
and the app could read what is typed there.

This records where such code runs, what it can never reach, and what is still
not proven.

## Decision

### 1. Two ways in, one gallery

As #753 sets out: **web games**, made in any engine that exports to the web,
and **mods**, a script with native screens and no HTML. Same creator account,
same review, same signature, same gallery.

Web games come first. They ask the least of the app (a page and a line to it),
and the page is closed by the browser engine, which others attack every day.
Mods need an engine of our own to be closed.

| Block | What it brings |
|---|---|
| 1 | One game of ours in a closed page, opened from a chat |
| 2 | Rooms: friends, spectators, calls and lives |
| 3 | The tools: `@zwosocial/games`, the `zwo` command, developer mode |
| 4 | Gallery, review, signature, revocation |
| 5 | Mods |
| 6 | A pilot with invited testers |

### 2. The exception to "never a WebView" is for games, and only this wide

A game opens in a WebView (a frame, in a browser) because nothing else runs
what people make games with. The reasons against a WebView do not hold there:
nobody signs in to anything in it, and nothing typed in it is the app's to
protect. The exception holds while all of this does:

- **It opens our copies only.** The files are the ones the server hands out, at
  an address that carries their hash. Every other address is refused, and on
  Android an answer that comes late is a no
  (`mobile/patches/react-native-webview`: upstream lets it through after 250 ms).
- **It is nobody.** The page has no origin (`sandbox allow-scripts`): no
  storage, no cookies, nothing of the page around it.
- **It has no network.** A game reaches its own folder and nothing else.
- **It asks, and the app answers.** One line of messages, all of them in
  `mobile/data/web-games/bridge.ts`. A game never sees a token, a key, a
  message, or who is in the chat. It gets a first name, the colours of the
  theme, the language, what it kept itself and, opened from a card, what that
  card brought and the first name of whoever sent it. The app says so in the
  sheet behind "⋯".
- **The strip at the top is the app's.** What is open and how to leave it are
  never said by the game.
- **Only the person sends.** A game asks to put a card in the chat; the app
  shows it, and the person decides.

Links keep opening outside the app, as before.

### 3. The rules of the page are the server's, in files that are tested

`server/internal/modules/webgames/closed/` holds the content policy, the
features that are off, and a script that runs before the game. The rule that
#753 asks for, `connect-src` alone, does not close a page. Measured with a
hostile game in Chrome:

| Rules | Ways out |
|---|---|
| None | 20 or 21, and WebRTC |
| `connect-src 'none'` | 14, and WebRTC and DNS |
| `closed/` | no request at all |

`webrtc 'block'` does nothing in Chrome 155. What closes WebRTC is `guard.js`,
which takes the constructors away before the game's first line, in every page of
the package.

That is not enough by itself, as the review of #765 showed: a frame is a new
window, with all of it back, and `frame-src 'none'` still lets one hold a page
written in its place (`srcdoc`). So the guard lets no frame stay. It looks at
what a script put in the page when that script ends, which is before a frame can
load, and it shuts the ways to hide one from it. A frame written in the page
itself is refused by the server. Forbidding text as HTML (Trusted Types) would
also close it, and would break what Unity and others export.

`games/tests/closed.mjs` holds a hostile game to these very files, inside a page
like the app's and by itself, and with `--open` checks that without them it does
get out: in 20 ways, and by WebRTC from each window it tries to get.

A phone keeps a page for a year with the rules it came with, so the address of a
game follows the rules as well as the files: a rule that changes is another page.

### 4. A game that breaks does not take the app with it

A game says it is there once a second. After six seconds without a word the app
says that it stopped and offers to open it again. While it is paused, or the
app is away, nothing is counted.

A page that hangs holds its process, and a page opened in its place lands in
the same process and hangs too. Chrome gives the old one half a second to
leave, so the app waits one second between the two.

### 5. Mods run in QuickJS, not in Hermes

Both were measured natively on a computer.

- **Memory.** Hermes closes the whole app when a script goes past its limit
  (`GCBase::oom` ends in `hermes_fatal`, and the library that ships with React
  Native is built that way). `react-native-worklets` sets no limit at all.
  #753 asks that the app never closes because of a mod. In QuickJS a limit of
  16 MB is an error in the script, and the app goes on.
- **Time.** Loops, regular expressions, recursion and promises stop within
  100 ms.
- **Cost.** It starts in 0.3 ms, holds 103 KB when idle and adds 1.1 MB for each
  architecture. 200 pieces with every collision take 2.4 ms a frame, against
  0.08 in V8: so collisions stay on the side of the app, and a frame is drawn in
  one batch.

It also has holes, which block 5 closes before anything else is built on it:
`join`, `reverse`, `splice` and `unshift` on an object with a huge `length`, and
the multiplication of `BigInt`, do not stop at the time limit. That takes a
thread of its own, a watchdog, a small patch that asks inside those loops, and
no `BigInt`. `eval` and `Function` come open, and a first script shuts them for
good. The WebAssembly build is not an option: its memory limit does not count
sizes, and a script held to "8 MB" took 2 GB.

### 6. The open questions of #753

| Question | Answer |
|---|---|
| Which engine for mods | QuickJS, as above |
| Where rooms run | LiveKit, on our own server. A table of the `play` module already has seats, spectators, invitations and a token for it |
| Who sees the moves | The app encrypts them. The server passes on what it cannot read |
| Who decides in a room | Whoever opened it. So rankings stay inside the group: a phone can lie |
| Licence of the SDK | MIT, as `sdk/typescript` is. The app stays AGPL-3.0 |
| Themes | `yo.design` v1 stays as it is, and becomes the type `theme` |
| Signature | Ed25519, which `tweetnacl` already checks on the phone |

## Threat model

| Threat | What limits it |
|---|---|
| A game that sends out what it knows | No network, no other address, no WebRTC. It knows a first name or two, and a theme |
| A game that imitates the app, to ask for a PIN | The strip on top is always the app's. Review, from block 4 on |
| A game that keeps asking to send, to cover the way out | Each no makes it wait twice as long before it is heard again |
| A game that hangs or eats the memory | It runs in the process of the page and not in the app's; the app hears that it went quiet and offers a way out |
| A card made by hand, sent as if a game had made it | Whatever comes in a message is read as somebody else's word: sizes, characters and shape are checked, and the name shown is the one in our list |
| A hole in the browser engine | Android and iOS update theirs. Nothing of ours is in the page to be taken |
| A package that turns bad after review | Signature and revocation, block 4. Until then only our own games are served |

## Still open

- **On phones.** The closed page was held to all of this in the web view of
  Android 11, 13 and 16 (Chrome 83, 101 and 133), in an emulator, and is again
  on every change (`games/tests/phone.mjs`). The app itself, with the page in
  it, was only seen in a browser. Nothing was seen on an iPhone, where it is also
  to be checked whether a frame can load before the guard has looked at it.
- **DNS.** A closed page can still make the phone ask for a name
  (`dns-prefetch`, `preconnect`), and a name can carry a few letters out. A dead
  proxy closes that: `ProxyController` on Android, `proxyConfigurations` from
  iOS 17 on. Neither is written.
- **The address of the app's page.** In a browser a game can read it
  (`ancestorOrigins`). On a phone there is no such page.
- **A domain of its own for the games.** `GAMES_ORIGIN` is ready for one. Until
  then they come from the same address as the API, shut out of it by the rules
  above.
- **Age.** Apple's rule 4.7.5 asks for a limit by age, and the app keeps nobody's
  age. #753 does not mention it. It has to be settled before block 4.
- **Testers.** Nothing was found in Apple's rules that lets invited testers run
  what was not reviewed. That decides the shape of block 6.
- **#721**, the filters, needs the same closed engine. One of the two builds it.

## Alternatives rejected

**Games as mods.** One engine and one set of rules. But nobody would bring a game
made in Godot, Unity or Phaser, which is the reason to have games at all.

**Links to games on the web, in the browser of the phone.** Nothing to close, and
nothing to build. There is no card, no theme, no friend's play to answer, and
whoever hosts the game sees who plays.

**Each creator hosts their own game.** What was reviewed would not be what runs.

## Consequences

- `react-native-webview` is native code: this reaches people only in a new build
  in the stores, and our patch has to be carried along at each update of the
  library.
- The server serves the games (`server/internal/modules/webgames`), and until
  block 4 it carries them inside its own binary.
- What a game may do changes in one place, `closed/`, and
  `.github/workflows/games.yml` checks it on every change.
- The comment in `mobile/data/browser.ts` points here.
