# Sounds and music

The game plays a sound for each of these moments. Until you add a file for one, it plays a soft built-in sound instead. Music plays only from your own files.

| Name | When it plays |
|---|---|
| `play` | A card lands on the pile (anyone's) |
| `draw` | A card is drawn from the deck |
| `fold` | Someone folds |
| `turn` | Your turn starts |
| `tick` | The last 3 seconds of your turn clock, once a second |
| `nope` | You picked a card that doesn't fit (only with Help off) |
| `out` | Someone empties their hand |
| `round` | A round ends |
| `win` | You win the game |
| `lose` | The game ends and you didn't win |

## Adding your own

1. Put the effect files in `sfx/` and the music in `music/`. Any name works; `mp3` plays in every browser.
2. Open `sounds.js` (in this folder) and list them: remove the `//` in front of a line and fix the file name.
3. Run `node tools/stamp.js` (so browsers fetch the new `sounds.js`), commit and push.

Keep effects short (under a second) and quiet, so they don't tire anyone over a long game; the volume sliders in Settings scale everything from there. A music track loops back to the first one after the last.
