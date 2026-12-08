/* The rules of the cards. No page code here: ml/engine.js loads this file
   in Node to train and test the ML bot. */
const L=7, VAL={1:1,2:2,3:3,4:4,5:5,6:6,7:10}, NAME={1:'1',2:'2',3:'3',4:'4',5:'5',6:'6',7:'L'};
const nextCard=c=>c===L?1:c+1;
const hv=h=>[...new Set(h)].reduce((a,c)=>a+VAL[c],0);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const fullDeck=()=>{const d=[];for(let c=1;c<=7;c++)for(let k=0;k<8;k++)d.push(c);return d};
const tokenBack=s=>s>=10?10:s>0?1:0;
