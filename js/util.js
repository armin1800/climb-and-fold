/* Small helpers used everywhere: find an element, escape text for HTML,
   the reduced-motion setting, and saving to this browser. */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function localSave(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function localGet(k){try{return localStorage.getItem(k)||''}catch(e){return''}}
