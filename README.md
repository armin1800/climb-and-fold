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
