# {{name}}

Piões num ringue que encolhe: empurra os outros para fora e fica até ao fim. Sozinho jogas contra o computador, com amigos joga cada um no seu telemóvel.

Junta esta pasta no Unity Hub, abre-a (2021.3 ou mais recente) e carrega em Play. Não há nenhuma cena para abrir: o jogo faz-se todo a si próprio. Para o veres em telemóveis, abre **Window, Zwo** e carrega em **Abrir no Zwo Studio**. O Unity precisa do módulo Web, que se junta no Hub.

**Mexe primeiro aqui**

- `Push` e `Rub` em `Top.cs`: o mesmo pião fica de chumbo ou de gelo.
- `Smallest` e `Shrinks` em `Game.cs`: até onde o ringue encolhe, e em quanto tempo.
- `Think` em `Game.cs`: como joga o computador.

**Os ficheiros** (em `Assets/Game/`)

- `Game.cs`: a ronda, a sala com os amigos, e quem ganha
- `Top.cs`: um pião, como anda e como se vê
- `Words.cs`: as letras e os botões
- `Shapes.cs` e `Sounds.cs`: as imagens e as notas, feitas aqui, sem ficheiros
- `zwo/`: o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é
- `Packages/com.zwosocial.games/`: o que dá o `ZwoGames` ao teu código

Depois de construir, `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

Spinning tops in a ring that shrinks: push the others out and stay until the end. Alone you play against the computer, and with friends each one is on their own phone.

Add this folder in the Unity Hub, open it (2021.3 or newer) and press Play. There is no scene to open: the game makes all of itself. To see it on phones, open **Window, Zwo** and press **Run in Zwo Studio**. Unity needs its Web module, which the Hub adds.

**Change this first**

- `Push` and `Rub` in `Top.cs`: the same top is made of lead or of ice.
- `Smallest` and `Shrinks` in `Game.cs`: how small the ring gets, and in how long.
- `Think` in `Game.cs`: how the computer plays.

**The files** (in `Assets/Game/`)

- `Game.cs`: the round, the room with friends, and who wins
- `Top.cs`: one top, how it moves and how it looks
- `Words.cs`: the letters and the buttons
- `Shapes.cs` and `Sounds.cs`: the pictures and the notes, made here, with no files
- `zwo/`: the icon, the cover and `zwo-game.json`, which tells Zwo what the game is
- `Packages/com.zwosocial.games/`: what gives `ZwoGames` to your code

Once it is built, `npx zwo check` says what is missing, and `npx zwo submit` sends it.
