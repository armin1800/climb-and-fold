# Climb and Fold

A small card game you can play in the browser against bots or with friends.

**Play:** https://armin1800.github.io/climb-and-fold/

- Play the same number or one higher; the lama (L) goes on a 6, a 1 goes on the lama.
- Can't or won't play: draw a card, or fold. After anyone folds, nobody can draw.
- Empty your hand before anyone folds: the round ends and you give back a token.
- Points = each different card in hand once, lama = 10. Reaching 40 ends the game; lowest score wins.

**Bots:** pick each opponent in *Table setup*, from *Always play* (easiest) through two card counters to the *Champion*, the *ML bot*, a neural network that taught itself by playing millions of rounds against the other bots, and the strongest, the *ML bot + look-ahead*: the same network combined with the Champion's play-outs. One-on-one, both ML bots use a second network that remembers your draws and plays to win the game; it beats the Champion in about 62% of games. See [ml/](ml/) for how they were trained and tested.

**With friends:** press *Host a table*, then *Copy invite link* and send it. Friends open the link, type a name and press *Join*. No account needed. Players connect directly through [PeerJS](https://peerjs.com/).

**Pause:** in a game against bots, press *Pause* (or P) to stop the bots and the turn clock. Switching tabs pauses too.

**Settings** (the gear at the top right, or the comma key):
- *Help:* outline the cards you can play (on by default; off, you pick and a card that doesn't fit bounces back), a card tracker (how many of each card you haven't seen this round), and a Hint button that asks the Champion bot.
- *Sound:* on or off, with separate volumes for effects and music. Soft built-in effects play until you add your own files (see [assets/audio](assets/audio/README.md)).
- *Look:* dark, light, or following your device; the card design (Classic, Bold, or a design made of your own pictures, see [assets/cards](assets/cards/README.md)); full or reduced animations.
- *Your stats* and the keyboard keys: 1–6 and L play a card, D draws, F folds, H asks for a hint, N goes on to the next round.

**Leaving an online game:** if someone closes the page or loses the connection, their seat says *Left* and the Champion bot plays it for the rest of the game.

**Reports:** [docs/report-2.pdf](docs/report-2.pdf) (9 December: Settings, your own cards and sounds, leaving an online game, the ML bot near 40, bug fixes) and [docs/report.pdf](docs/report.pdf) (8 December: pause, bug fixes, how strong the ML bot is).

## Files

The game is a plain web page with no build step: open `index.html` (it also works straight from the disk).

| Path | What it holds |
|---|---|
| `index.html` | The page: the table, the setup boxes, and the list of files below. |
| `css/style.css` | All the styling. |
| `js/util.js` | Small helpers used everywhere. |
| `js/settings.js` | Settings (saved in the browser), the Settings dialog and your stats. |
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
| `js/audio.js` | Sound effects and music. |
| `js/main.js` | Start-up, loaded last. |
| `assets/audio/` | Your sounds and music, listed in `sounds.js`. |
| `assets/cards/` | Card designs made of pictures, listed in `designs.js`; `mountain/` is an example. |
| `ml/` | Training and testing the ML bot. |
| `tools/stamp.js` | Run `node tools/stamp.js` after changing a file in `css/`, `js/` or `assets/`: it updates the `?v=` on its link so browsers fetch the new copy. |
| `docs/` | Reports. |

The scripts are plain scripts loaded in order, sharing one scope, so a file can use what an earlier file defines.
