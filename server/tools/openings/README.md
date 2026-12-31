# How Hélio begins

`internal/modules/play/helio.book` is made here, from games that were played and from every named opening.

It needs Python with `chess` and `numpy`, and Stockfish in `/usr/games/stockfish`. The five `.tsv` files of [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (public domain, CC0) go in the folder that it runs in. The games stay out of the repository: they have the names of other people.

```bash
export PGN=/path/to/games.pgn PLAYER=name-in-the-pgn
python3 choices.py          # each position with more than one good move, and which was chosen
python3 fit.py              # what the person prefers among them: style.json
python3 tree.py w 2200 1100 # side, positions, seconds
python3 tree.py b 2600 1100
python3 verify.py           # each move looked at again for longer
python3 prune.py            # out goes what leads to a bad position: helio.book
```

`fit.py` prints how much each preference weighs and how sure it is. Only the ones that are sure stay in `style.json`, and the rest go to 0 by hand. In the first 39 games that was: pawns in the centre and forward, captures, a threat to a larger piece, and the king on the side of the queen.

A move is in the book when it loses at most 0.45 of a pawn against the best one. One that he plays himself is chosen more often, unless it is a mistake: then it is not there.
