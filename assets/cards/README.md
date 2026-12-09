# Card designs

Pick a design in **Settings > Look**. Two are drawn by the game itself (*Classic* and *Bold*); the others are made of pictures, from a folder here.

## Making your own

1. Make a folder here, for example `assets/cards/mine/`.
2. Put one picture per card in it, named after the card:
   `1.png`, `2.png`, `3.png`, `4.png`, `5.png`, `6.png`, `L.png` (the lama), and `back.png` (the back of the cards: the deck, and the cards in other players' hands).
3. Open `designs.js` (in this folder) and add a line for it:
   ```js
   {id:'mine',name:'My cards',folder:'assets/cards/mine/',ext:'png'},
   ```
   `ext` is the file type of the pictures (`png`, `jpg`, `webp` or `svg`).
4. Run `node tools/stamp.js`, commit and push. The design is now in Settings.

**Size:** cards are 5 : 7 (for example 500 × 700 pixels). Each picture fills the whole card, so draw the corner numbers on it too. A picture with rounded corners or a border is fine; the game rounds the corners a little.

**Options** you can add to a design's line:
- `corners:true` keeps the game's small corner numbers on top of your pictures.
- `back:false` keeps the game's red card backs (no `back.png` needed).
- `ink:{1:'#c98a00',…,7:'#1b2430'}` colours for the small cards (in the seats, the log and the score table); `7` is the lama.

The `mountain` folder is a complete example, drawn as SVG files you can open in a browser or a drawing program.
