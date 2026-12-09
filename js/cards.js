/* How a card looks. A card design gives the card faces, the ink of each number (also used for
   the small cards in the seats, the log and the score table) and the card backs.
   Built in: Classic and Bold. Designs made of pictures come from assets/cards/designs.js
   (see assets/cards/README.md for how to add your own). */
const INK={1:'#c98a00',2:'#e2611f',3:'#d22f3c',4:'#8a3fc4',5:'#2766d8',6:'#0f8f7e',7:'#1b2430'};
const DRAGON='<svg class="dragon" viewBox="-3 -1 107 114" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><path d="M45 56 L41 17 L57 4 Q54 17 63 22 Q52 29 57 41 Q48 45 49 58Z" fill="#2c8a7e" stroke="#14504c" stroke-width="1.3"/><path d="M41 17 L50 31 M57 4 L52 31 M63 22 L53 35" fill="none" stroke="#14504c" stroke-width="1"/><path d="M51 58 L68 21 L97 16 Q87 29 99 39 Q86 45 93 57 Q80 57 78 66 Q66 63 57 67Z" fill="#6cc0a4" stroke="#14504c" stroke-width="1.3"/><path d="M57 62 Q74 52 86 41 Q74 40 70 32Z" fill="#a9dcb5" opacity=".7"/><path d="M68 21 L97 16 M68 21 L99 39 M68 21 L93 57 M68 21 L78 66" fill="none" stroke="#14504c" stroke-width="1.2"/><path d="M97 16 l3 -3 M99 39 l3 0 M93 57 l2 3 M78 66 l0 3 M68 21 l-1 -4" stroke="#e2b88a" stroke-width="1.6"/><path d="M58 90 C52 101 38 104 28 98" fill="none" stroke="#14504c" stroke-width="9"/><path d="M28 98 C20 93 15 86 13 78" fill="none" stroke="#14504c" stroke-width="6"/><path d="M58 90 C52 101 38 104 28 98" fill="none" stroke="#258f86" stroke-width="7"/><path d="M28 98 C20 93 15 86 13 78" fill="none" stroke="#258f86" stroke-width="4"/><path d="M14 81 L5 63 L19 72Z" fill="#258f86" stroke="#14504c" stroke-width="1.2"/><path d="M27 38 C33 50 40 58 50 63 C60 68 63 80 58 90" fill="none" stroke="#14504c" stroke-width="14"/><path d="M27 38 C33 50 40 58 50 63 C60 68 63 80 58 90" fill="none" stroke="#2a9d93" stroke-width="12"/><path d="M24 41 C30 53 37 61 47 66 C56 71 59 81 55 90" fill="none" stroke="#e0b27a" stroke-width="4.5" stroke-dasharray="2.6 1.1" stroke-linecap="butt"/><path d="M30 35 C36 47 43 55 53 60 C63 65 66 78 61 89" fill="none" stroke="#1b6e68" stroke-width="1" stroke-dasharray="1 1.8"/><path d="M32 34 C38 45 45 53 55 58 C66 64 68 78 63 89" fill="none" stroke="#e8c9a0" stroke-width="2.6" stroke-dasharray=".1 4.2"/><path d="M40 62 Q33 67 35 74" fill="none" stroke="#14504c" stroke-width="5.5"/><path d="M40 62 Q33 67 35 74" fill="none" stroke="#2a9d93" stroke-width="3.8"/><path d="M35 74 l-3 2 M35 74 l0 3.5 M35 74 l3 2" stroke="#e2b88a" stroke-width="1.3"/><path d="M60 84 Q68 91 64 98" fill="none" stroke="#14504c" stroke-width="6.5"/><path d="M60 84 Q68 91 64 98" fill="none" stroke="#2a9d93" stroke-width="4.8"/><path d="M64 98 l-3 2 M64 98 l0 3.5 M64 98 l3 2" stroke="#e2b88a" stroke-width="1.3"/><path d="M30 26 Q36 12 45 5 Q39 18 34 28Z M26 26 Q27 14 32 7 Q30 18 29 27Z" fill="#f0dcb8" stroke="#8a6a44" stroke-width=".8"/><path d="M36 31 Q31 22 22 25 Q14 27 6 32 Q5 36 9 37 L18 38 Q25 43 33 40Z" fill="#2a9d93" stroke="#14504c" stroke-width="1.3"/><path d="M9 36 L21 37" stroke="#14504c" stroke-width="1"/><ellipse cx="22" cy="30" rx="2.2" ry="1.6" fill="#ffd24a"/><path d="M22 28.8 L22 31.2" stroke="#1b2430" stroke-width=".9"/><path d="M16 28 Q19 26 24 27" fill="none" stroke="#14504c" stroke-width="1"/></svg>';
const DESIGNS={
  classic:{name:'Classic',ink:INK},
  // the whole card in its colour, the number in white: easy to tell apart at a glance
  bold:{name:'Bold',ink:INK,look:'bold'},
};
// a design made of pictures: {id, name, folder, ext, corners, back, ink} (see assets/cards/README.md)
function addCardDesign(d){
  if(!d||!d.id||!d.folder||DESIGNS[d.id])return;
  DESIGNS[d.id]={name:String(d.name||d.id),ink:Object.assign({},INK,d.ink||{}),look:'pics',
    pics:String(d.folder).replace(/\/?$/,'/'),ext:String(d.ext||'png').replace(/^\./,''),corners:!!d.corners,back:d.back!==false};
}
(typeof MY_CARD_DESIGNS!=='undefined'&&Array.isArray(MY_CARD_DESIGNS)?MY_CARD_DESIGNS:[]).forEach(addCardDesign);
let DESIGN=DESIGNS.classic;
const cardFile=c=>c===L?'L':String(c);
function useDesign(id){
  DESIGN=DESIGNS[id]||DESIGNS.classic;
  const r=document.documentElement;r.dataset.look=DESIGN.look||'classic';r.classList.toggle('corners',!!DESIGN.corners);
  // picture backs replace the red stripes on the deck, the seats' cards and a card being drawn
  // (a full address: in a CSS variable a short one would count from the css/ folder)
  if(DESIGN.look==='pics'&&DESIGN.back){const u=`url("${new URL(DESIGN.pics+'back.'+DESIGN.ext,document.baseURI).href}") center/cover no-repeat`;r.style.setProperty('--back',u);r.style.setProperty('--back-sm',u)}
  else{r.style.removeProperty('--back');r.style.removeProperty('--back-sm')}
}
// the picture sits over the number, so a missing picture still leaves a readable card
const face=c=>DESIGN.look==='pics'?`<span class="num">${c===L?DRAGON:NAME[c]}</span><img class="face" src="${DESIGN.pics}${cardFile(c)}.${DESIGN.ext}" alt="" draggable="false" onerror="this.remove()">`:(c===L?DRAGON:NAME[c]);
const cardHTML=(c,cls,extra,st)=>`<button class="card ${cls||''}" data-n="${NAME[c]}" style="--c:${DESIGN.ink[c]};${st||''}" ${extra||''} aria-label="${c===L?'Lama card':NAME[c]}">${face(c)}</button>`;
const miniHTML=c=>`<span class="mini" style="--c:${DESIGN.ink[c]}">${NAME[c]}</span>`;
