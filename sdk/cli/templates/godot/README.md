# {{name}}

Uma corrida de pneus pelos montes. Sozinho corres contra o teu melhor, com amigos corre cada um no seu telemóvel.

Abre esta pasta no Godot (4.3 ou mais recente) e carrega em Play. Para a veres em telemóveis, carrega em **Abrir no Zwo Studio**, no painel Zwo à direita. Da primeira vez, o Godot pede os modelos de exportação: Editor, Gerir Modelos de Exportação.

**Mexe primeiro aqui**

- `WEIGHT` e `PRESSED` em `tyre.gd`: o mesmo pneu fica de pedra ou de papel.
- `at` em `hills.gd`: a forma dos montes, para todos os telemóveis ao mesmo tempo.
- `_draw_child` em `tyre.gd`: quem é que corre atrás.

**Os ficheiros**

- `main.gd`: a corrida, a sala com os amigos, e as palavras
- `hills.gd`: os montes, e o que se vê neles
- `tyre.gd`: o pneu, como rola e como se desenha
- `sounds.gd`: as notas, feitas aqui, sem ficheiros de som
- `zwo/`: o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é
- `addons/zwo/`: o que dá o `Zwo` aos teus scripts

Do terminal: `godot --headless --export-release Zwo build/index.html`, depois `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

A race of tyres over the hills. Alone you race against your best, and with friends each one is on their own phone.

Open this folder in Godot (4.3 or newer) and press Play. To see it on phones, press **Run in Zwo Studio**, in the Zwo dock on the right. The first time, Godot asks for its export templates: Editor, Manage Export Templates.

**Change this first**

- `WEIGHT` and `PRESSED` in `tyre.gd`: the same tyre is made of stone or of paper.
- `at` in `hills.gd`: the shape of the hills, on every phone at once.
- `_draw_child` in `tyre.gd`: who it is that runs behind.

**The files**

- `main.gd`: the race, the room with friends, and the words
- `hills.gd`: the hills, and what is seen on them
- `tyre.gd`: the tyre, how it rolls and how it is drawn
- `sounds.gd`: the notes, made here, with no sound files
- `zwo/`: the icon, the cover and `zwo-game.json`, which tells Zwo what the game is
- `addons/zwo/`: what gives `Zwo` to your scripts

From a terminal: `godot --headless --export-release Zwo build/index.html`, then `npx zwo check` says what is missing, and `npx zwo submit` sends it.
