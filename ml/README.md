# ML bot

The *ML bot (neural network)* in the game is a small neural network that taught itself the game by playing against the other bots and against itself. It has two networks: the main one for 3 or 4 players (`model.json`), and since run 9 a 1v1 network for 2 players (`model_1v1.json`, see [The 1v1 network](#the-1v1-network-runs-8-and-9-9-december-stronger-one-on-one)). The *ML bot + look-ahead* uses the same networks and adds the Champion's play-outs with 3 or 4 players; it is the strongest bot (see [ML bot + look-ahead](#ml-bot--look-ahead-run-7-9-december-stronger-with-3-or-4-players)).

The rest of this introduction describes the main network.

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

It beats every bot at every table size except the Champion with 3 or 4 players. The Champion simulates 120 futures for each possible move, while the ML bot answers from memory in under a millisecond. (This is the main network. With 2 players the game now uses the 1v1 network, which does better: see [The 1v1 network](#the-1v1-network-runs-8-and-9-9-december-stronger-one-on-one).)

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

## ML bot + look-ahead (run 7, 9 December): stronger with 3 or 4 players

The ML bot answers from memory. The Champion thinks about the exact position in front of it: for each move, it deals the hidden cards at random 120 times and plays the round out with simple rules. The new bot, *ML bot + look-ahead* in the game, does both. It averages the network's guess for each move with the Champion's play-out result and picks the cheapest move (`mlPlus` in `policy.js`).

Three ways of adding a look-ahead were tried. Win rate against a full table of Champions (chance moves a cell by about ±1.5 points at 3,000 games, ±3 at 1,000):

| Version | 2 players | 3 players | 4 players |
|---|---|---|---|
| ML bot alone (6,000 games) | 58.4% | 33.8% | 24.4% |
| Look one move ahead, the network judges what comes next (2,000 games) | 45.3% | 33.8% | 24.3% |
| Play-outs where everyone plays like the network (1,000 games, too slow for 4) | 50.1% | 29.9% | |
| Average: 25% play-outs, 75% network (3,000 games) | 58.9% | 34.0% | 25.0% |
| Average: half and half | 58.0% | 34.8% | 27.6% |
| Average: 75% play-outs, 25% network | 54.8% | 34.2% | 26.4% |
| Play-outs only, like the Champion | 49.8% | 33.6% | 24.8% |
| Fair share | 50.7% | 34.3% | 26.1% |

The first two lost what the network is good at. It has learned what the table tells about the others' hands, and positions built from randomly dealt hands throw that away. The average keeps both: the network's reading of the table, and the play-outs' view of this exact position. Half and half was best with 3 or 4 players. With 2 players, the more weight on the play-outs, the weaker it got. Fresh games confirmed it (55.9% against the ML bot's 58.4%, 6,000 games), so with 2 players the new bot uses the network alone and plays exactly like the ML bot.

**Fresh games** (not used to choose the version), against a full table of each bot:

| Opponents | 3 players: ML bot / + look-ahead | 4 players: ML bot / + look-ahead |
|---|---|---|
| Champion (6,000 games) | 33.8% / 34.0% | 24.4% / 26.2% |
| Always play (2,000 games) | 66.5% / 69.5% | 47.6% / 53.5% |
| Threshold 8 | 49.1% / 53.5% | 37.6% / 39.8% |
| Watch the opponents | 50.5% / 49.5% | 39.6% / 41.8% |
| Card counter (own points) | 49.3% / 51.5% | 37.2% / 40.7% |
| Card counter (relative) | 50.1% / 49.7% | 37.0% / 40.1% |
| Fair share | 34% | 26% |

Against a full table of ML bots (4,000 games) it won 36.5% with 3 players and 27.8% with 4, against a fair share of 34.2% and 25.9%. With 4 players it now plays level with the Champion instead of below it. Against the Champion with 4 players it went over 40 in 32.5% of games, down from 36.9%. With 3 players it gains a little. In the spot near 40 (`danger.js`, 4,000 games) it went over 40 in 27.6% (3 players) and 30.4% (4 players), and won 6.4% and 1.7%, about the same as the ML bot and the Champion.

So it is the strongest bot: ahead of the Champion one-on-one (as the ML bot), level with it at 3 and 4 players, and ahead of every other bot. A move takes about 1 ms in Node and a few ms in the browser, like the Champion.

```bash
ME=mlplus node ml/eval.js ml/model.json 2000 champion 3,4
```

## The 1v1 network (runs 8 and 9, 9 December): stronger one-on-one

One-on-one, the ML bot won 58.4% of games against the Champion. Two changes, tested one at a time, each against a control run trained the same way without that change. Both started from the game's network, trained for 40 minutes (4.6 million rounds) against the five simpler bots and copies of itself. The Champion was kept out of training and used only for testing.

**Run 8: memory of the opponent's draws.** The network saw only the table as it is now. It didn't know that the opponent had just drawn a card instead of playing, which one-on-one is a strong clue: they probably had nothing that fit the top card. 27 new inputs (`mlFeatures` in `policy.js`): for each opponent, the top card when they last drew this round, whether their last move was that draw, and how many times they drew. The control run had these inputs blanked (`ML_MEM=0`).

**Run 9: play to win the game.** With 2 players the target was the round's points minus the opponent's. What decides a game is who reaches 40 first: well ahead, play safe; far behind, gamble. `winp.js` works out the chance of winning from every pair of scores, from 200,000 rounds of the network against itself. For example, at 30 points against 14 that chance is 12.5%, and at 35 against 30 it is 31%. With 2 players the network then learned the chance of winning after the round (`ML_WINP=winp.json`). This failed with 3 or 4 players (run 3) because near the end everyone's chances were close to zero. One-on-one they aren't. Run 9 and its control (trained on points as before) both started from run 8's network.

One-on-one, fresh games (2,000 per cell, 6,000 against the Champion, 4,000 against the game's network):

| Opponent | Game's network | Run 8 control | Run 8: memory | Run 9 control | Run 9: memory + win the game |
|---|---|---|---|---|---|
| Champion | 58.4% | 57.8% | 59.9% | 60.0% | **61.9%** |
| The game's network | 50% | 50.4% | 51.2% | 52.4% | **55.6%** |
| Always play | 86.2% | 85.5% | 87.6% | 90.0% | 89.8% |
| Threshold 8 | 80.0% | 78.2% | 80.1% | 81.3% | **82.5%** |
| Watch the opponents | 76.3% | 76.7% | 79.9% | 80.5% | **80.8%** |
| Card counter (own points) | 79.5% | 78.3% | 79.1% | 79.8% | **83.2%** |
| Card counter (relative) | 71.8% | 72.5% | 72.3% | 72.2% | **76.0%** |

Memory helped most against bots whose draws give their hand away (+2 points against the Champion over its control). Head to head against the game's network it was about level. Playing for the game added another 2 to 4 points almost everywhere, including against the game's network. The win rate was checked again on new games after choosing run 9: 63.1% against the Champion (8,000 games) and 55.0% against the game's network (6,000 games). The packed copy in the page: 62.5%.

With 3 or 4 players run 9 was no better (33.9% and 23.4% against the Champion, against 33.8% and 24.4%). So the game uses run 9's network only with 2 players (`mlNet` in `js/ml.js`), for both ML bots, and keeps the main network for 3 or 4.

```bash
ML_POOL='{"always":1,"t8":1.5,"watch":1.5,"counterOwn":1.5,"counterRel":1.5,"ml":2}' ML_EPS0=.06 node ml/train.js 40 ml/runs/mem1 ml/model.json
```

```bash
node ml/winp.js ml/model.json 100000 ml/winp.json
```

```bash
ML_WINP=ml/winp.json ML_POOL='{"always":1,"t8":1.5,"watch":1.5,"counterOwn":1.5,"counterRel":1.5,"ml":2}' ML_EPS0=.05 node ml/train.js 40 ml/runs/wp1 ml/runs/mem1/w_final.json
```

## Files

| File | What it does |
|---|---|
| `policy.js` | Features, network and move choice, and the look-ahead (`mlPlus`). The same code runs in the page. |
| `engine.js` | Plays rounds and games in Node, using the rules and bots from the game's own `../js/rules.js` and `../js/bots.js`. |
| `train.js` | Training: 3 threads play rounds, the main thread learns. |
| `eval.js` | Whole games against a full table of each bot, with win rate, fair share, and how often the ML bot went over 40. `ME=mlplus` tests the ML bot + look-ahead; opponent `net:<weights.json>` is a table of another network. |
| `danger.js` | The ML bot (or any bot, with `ME=champion`) starts close to 40 with the others far behind; how often it goes over 40 in that round, and how often it still wins. |
| `winp.js` | With 2 players, the chance of winning the game from each pair of scores (`winp.json`), for run 9's target. |
| `export.js` | Packs the weights and checks the packed network still picks the same moves. |
| `install.js` | Writes the code and both networks into `../js/ml.js`, and the ML bot's entry into `../js/bots.js`. |
| `model.json`, `model_1v1.json` | The main network (48 inputs) and the 1v1 network (75 inputs). |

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
node ml/export.js ml/model_1v1.json ml/runs/r1/snippet_1v1.js ml/runs/r1/wq_1v1.json
```

```bash
node ml/install.js ml/runs/r1/snippet.js "5 million" ml/runs/r1/snippet_1v1.js
```
