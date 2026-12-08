# Climb and Fold

A small card game you can play in the browser against bots or with friends.

**Play:** https://armin1800.github.io/climb-and-fold/

- Play the same number or one higher; the lama (L) goes on a 6, a 1 goes on the lama.
- Can't or won't play: draw a card, or fold. After anyone folds, nobody can draw.
- Empty your hand before anyone folds: the round ends and you give back a token.
- Points = each different card in hand once, lama = 10. Reaching 40 ends the game; lowest score wins.

**Bots:** pick each opponent in *Table setup*, from *Always play* (easiest) through two card counters to the *Champion* and the *ML bot*, a neural network that taught itself by playing millions of rounds against the other bots. See [ml/](ml/) for how it was trained.

**With friends:** press *Host a table*, then *Copy invite link* and send it. Friends open the link, type a name and press *Join*. No account needed. Players connect directly through [PeerJS](https://peerjs.com/).

**Pause:** in a game against bots, press *Pause* (or P) to stop the bots and the turn clock. Switching tabs pauses too.

**Report:** [docs/report.pdf](docs/report.pdf) covers the latest update: pause, the bug fixes, and how strong the ML bot is.

## Files

The game is a plain web page with no build step: open `index.html` (it also works straight from the disk).

| Path | What it holds |
|---|---|
| `index.html` | The page: the table, the setup boxes, and the list of files below. |
| `css/style.css` | All the styling. |
| `js/util.js` | Small helpers used everywhere. |
| `js/rules.js` | The rules of the cards (also loaded by the ML tools in Node). |
| `js/cards.js` | How a card looks. |
| `js/bots.js` | The bots (also loaded by the ML tools in Node). |
| `js/ml.js` | The ML bot's network and weights, written by `ml/install.js`. |
| `js/game.js` | The game: dealing, moves, turns, pause, the turn clock, scoring. |
| `js/anim.js` | Animations: tosses, draws, folds, and gliding things to their new places. |
| `js/table.js` | Drawing the table and fitting it to the screen. |
| `js/setup.js` | Table setup and the buttons and keys you play with. |
| `js/net.js` | Playing with friends over direct connections (PeerJS). |
| `js/lobby.js` | Hosting and joining a table. |
| `js/main.js` | Start-up, loaded last. |
| `ml/` | Training and testing the ML bot. |
| `tools/stamp.js` | Run `node tools/stamp.js` after changing a file in `css/` or `js/`: it updates the `?v=` on its link so browsers fetch the new copy. |
| `docs/` | Reports. |

The scripts are plain scripts loaded in order, sharing one scope, so a file can use what an earlier file defines.
