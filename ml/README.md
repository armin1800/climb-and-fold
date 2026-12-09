# ML bot

The *ML bot (neural network)* in the game is a small neural network that taught itself the game by playing against the other bots and against itself.

**What it sees:** only what a human player sees. That is its own hand, the top card, the cards played this round, the deck size, and each player's status, hand size and score (48 numbers in all, see `mlFeatures` in `policy.js`).

**What it outputs:** for each move (play the same number, play the next one, draw, fold), a guess of the points it will end the round with. With 2 players that guess is its points minus the opponent's; with 3 or 4 players it is its own points. It picks the move with the best guess.

**How it learned (Deep Monte Carlo):**
- Millions of rounds were played. The network sat at a table with a random mix of the other bots (Always play, Threshold 8, Watch the opponents, both card counters, the Champion) and copies of itself.
- After each round, every move it made was compared with how the round really ended, and the network was nudged toward the true result.
- At first it sometimes tried random moves to explore; this was cut back as it improved.

**Training run:** 30 minutes on 4 CPU cores, 4.6 million rounds. `model.json` holds the trained weights.

**Size:** two hidden layers of 128 units, about 23,000 weights, packed into the page as 8-bit numbers (about 30 KB).

## How strong it is

Whole games (first to 40 points), the ML bot against a full table of one other bot, 2,000 games per cell, seats rotated. Each cell shows the ML bot's win rate / its fair share (what an equal bot would win; ties count for every tied bot). Unmarked cells are clearly above fair share.

| Opponents | 2 players | 3 players | 4 players |
|---|---|---|---|
| Always play | 85.5% / 50.2% | 66.8% / 34.0% | 49.6% / 25.6% |
| Threshold 8 | 79.0% / 50.3% | 49.8% / 34.2% | 37.5% / 25.9% |
| Watch the opponents | 76.7% / 50.5% | 50.5% / 34.5% | 37.0% / 26.1% |
| Card counter (own points) | 78.8% / 50.6% | 47.5% / 34.2% | 35.3% / 26.1% |
| Card counter (relative) | 70.4% / 50.7% | 52.1% / 34.4% | 39.8% / 26.4% |
| Champion | 59.4% / 50.8% | 34.1% / 34.4% (level) | 22.2% / 26.2% (below) |

It beats every bot at every table size except the Champion with 3 or 4 players. The Champion simulates 120 futures for each possible move, while the ML bot answers from memory in under a millisecond.

## Longer training (run 2): no gain

A second run tried to close the gap to the Champion at 3 and 4 players. It started from run 1's network and trained for 45 more minutes (2.1 million rounds), with the Champion in 3 seats of 10 instead of 1, more 3 and 4 player tables (20% / 40% / 40%), fewer random moves (6% falling to 2%) and a lower learning rate (0.0002).

Both final networks, packed as in the game, then played 4,000 games per table size against the Champion:

| Table | Run 1 wins | Run 2 wins | Fair share |
|---|---|---|---|
| 2 players | 59.5% | 57.8% | 50.5% |
| 3 players | 32.6% | 33.3% | 34.1% |
| 4 players | 23.1% | 22.8% | 26.1% |

All differences are within chance (about ±2 points), so the game keeps run 1. Checkpoints every 5 minutes of both runs show the same thing: the network is close to its final strength after 5 minutes, and later training only moves the results by chance. The full learning curve is in [../docs/report.pdf](../docs/report.pdf). Run 2 was started with environment variables that `train.js` reads:

```bash
ML_POOL='{"always":0.5,"t8":1,"watch":1,"counterOwn":1,"counterRel":1.5,"champion":3,"ml":2}' ML_NDIST='[0.2,0.4,0.4]' ML_EPS0=0.06 ML_EPS1=0.02 ML_LR=2e-4 node ml/train.js 45 ml/runs/r2 ml/model.json
```

## Playing for the game (runs 3 to 5, 9 December): no gain

The question: in one game the ML bot, at about 30 points while the others had about 14, folded first, went over 40 and lost. Its target is the points it ends each round with, so nothing in training says that 40 ends the game. Could it learn to stay under 40?

`danger.js` tests exactly that moment: it starts games with the ML bot at 26 to 36 points and two or three Champions at 5 to 20, and plays them out (4,000 games per table size):

| In that seat | 3 players: went over 40 in that round | won the game | 4 players: went over 40 | won the game |
|---|---|---|---|---|
| ML bot in the game | 28.6% | 5.5% | 30.9% | 1.8% |
| The Champion | 28.4% | 5.6% | 30.5% | 1.8% |
| Card counter (relative) | 41.4% | 2.1% | 41.0% | 0.8% |
| Run 3: judged by its chance of winning the game | 52.0% | 4.7% | 67.1% | 0.7% |
| Run 4: points + 20 for going over 40 | 24.8% | 5.7% | 29.6% | 1.8% |
| Run 5: points + 40 for going over 40 | 24.1% | 5.7% | 29.3% | 1.2% |

From there, the game is nearly lost whatever you do: the Champion, which plays out possible futures before each move, goes over 40 as often as the ML bot and wins just as rarely. Most of the time the hand decides it.

Runs 3 and 4 started from the game's network, run 5 from run 4's. All three added four inputs: the points left before 40 counting the hand, whether folding now would reach 40, the lead over the lowest opponent, and the highest opponent score.

- **Run 3** (45 minutes, 5.2 million rounds) learned the chance of winning the game from each score position: a second small network, fitted to 100,000 whole games, judged the scores after each round. Near the end of a game those chances are all close to zero, too small a difference to learn from, and it went over 40 more often, not less.
- **Runs 4 and 5** (15 minutes each, 2.9 million rounds) kept the points and added a penalty for going over 40 behind someone (`ML_BUST=20`, then `40`). They went over 40 less often, but won no more from there, and in whole games against the Champion (6,000 per table size) they won slightly less:

| Table | Game's network | Run 4 | Run 5 | Fair share |
|---|---|---|---|---|
| 2 players | 58.4% | 57.4% | 58.1% | 50.7% |
| 3 players | 33.8% | 33.2% | 33.3% | 34.3% |
| 4 players | 24.4% | 23.3% | 22.8% | 26.1% |

So the game keeps its network. `ML_BUST` stays in `train.js` for later experiments; the four extra inputs were not kept.

## Self-play from scratch (run 6, 9 December): close, but not stronger

The idea: never train against the hand-written bots, so the ML bot finds its own way to play, and use the Champion only to test it. A new network started from random weights. For 2 minutes it played against players that pick any allowed move at random, then for 38 minutes only against itself: the live network and its last 10 earlier versions, one saved every minute. 8.9 million rounds in all.

Win rate against a full table of Champions while it trained (1,000 games per cell, so about ±3 points by chance):

| Minutes | 2 players | 3 players | 4 players |
|---|---|---|---|
| 5 | 53.2% | 29.4% | 22.1% |
| 10 | 56.6% | 29.7% | 23.5% |
| 15 | 56.7% | 30.1% | 22.4% |
| 20 | 58.1% | 31.3% | 24.3% |
| 25 | 55.2% | 34.5% | 22.0% |
| 30 | 56.9% | 32.0% | 23.6% |
| 35 | 57.9% | 31.2% | 20.9% |
| 40 | 59.3% | 30.9% | 22.2% |

It learned fast, without ever meeting the Champion, and then levelled off after about 20 minutes. The final network against the game's network (current / self-play, 2,000 games per cell):

| Opponents | 2 players | 3 players | 4 players |
|---|---|---|---|
| Always play | 86.2% / 80.6% | 66.5% / 65.5% | 47.6% / 49.9% |
| Threshold 8 | 80.0% / 73.8% | 49.1% / 51.4% | 37.6% / 36.2% |
| Watch the opponents | 76.3% / 72.5% | 50.5% / 48.6% | 39.6% / 39.1% |
| Card counter (own) | 79.5% / 73.0% | 49.3% / 46.6% | 37.2% / 36.4% |
| Card counter (relative) | 71.8% / 67.2% | 50.1% / 49.1% | 37.0% / 37.0% |
| Champion (6,000 games) | 58.4% / 57.8% | 33.8% / 31.8% | 24.4% / 22.6% |
| Fair share | 51% | 34% | 26% |

Self-play came close, but it is weaker against these bots: by 4 to 6 points one-on-one against the simpler bots, and by about 2 points against the Champion with 3 or 4 players. It never met their habits, so it doesn't exploit them. In the spot near 40 (`danger.js`) it played the same as the game's network. The game keeps its network.

```bash
ML_POOL='{"ml":1,"past":1}' ML_WARM=2 ML_SNAP=1 node ml/train.js 40 ml/runs/sp1
```

## Files

| File | What it does |
|---|---|
| `policy.js` | Features, network and move choice. The same code runs in the page. |
| `engine.js` | Plays rounds and games in Node, using the rules and bots from the game's own `../js/rules.js` and `../js/bots.js`. |
| `train.js` | Training: 3 threads play rounds, the main thread learns. |
| `eval.js` | Whole games against a full table of each bot, with win rate, fair share, and how often the ML bot went over 40. |
| `danger.js` | The ML bot (or any bot, with `ME=champion`) starts close to 40 with the others far behind; how often it goes over 40 in that round, and how often it still wins. |
| `export.js` | Packs the weights and checks the packed network still picks the same moves. |
| `install.js` | Writes the network and weights into `../js/ml.js`, and the ML bot's entry into `../js/bots.js`. |

## Retrain (Node 18 or newer)

```bash
node ml/train.js 30 ml/runs/r1
```

```bash
node ml/eval.js ml/model.json 1000
```

```bash
node ml/danger.js ml/model.json 4000 champion 3,4
```

```bash
node ml/export.js ml/runs/r1/w_final.json ml/runs/r1/snippet.js ml/runs/r1/wq.json
```

```bash
node ml/install.js ml/runs/r1/snippet.js "5 million"
```
