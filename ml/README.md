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

## Files

| File | What it does |
|---|---|
| `policy.js` | Features, network and move choice. The same code runs in the page. |
| `engine.js` | Plays rounds and games in Node, using the rules and bots from the game's own `../js/rules.js` and `../js/bots.js`. |
| `train.js` | Training: 3 threads play rounds, the main thread learns. |
| `eval.js` | Whole games against a full table of each bot, with win rate and fair share. |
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
node ml/export.js ml/runs/r1/w_final.json ml/runs/r1/snippet.js ml/runs/r1/wq.json
```

```bash
node ml/install.js ml/runs/r1/snippet.js "5 million"
```
