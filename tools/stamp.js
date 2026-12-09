/* Cache-busting: gives every css/, js/ and assets/ link in index.html a ?v= made from the
   file's contents, so a browser that kept an old copy fetches the new one after a
   change. Run it before committing a change to any of those files:
     node tools/stamp.js            (rewrites index.html)
     node tools/stamp.js --check    (exits 1 if a stamp is out of date) */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), page = path.join(root, 'index.html');
const html = fs.readFileSync(page, 'utf8');
const out = html.replace(/((?:href|src)=")((?:css|js|assets)\/[^"?]+)(?:\?v=[0-9a-f]*)?"/g, (m, a, f) => {
  const v = crypto.createHash('sha1').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 8);
  return `${a}${f}?v=${v}"`;
});
if (process.argv.includes('--check')) {
  if (out !== html) { console.error('index.html: stamps out of date, run node tools/stamp.js'); process.exit(1); }
  console.log('stamps up to date');
} else if (out !== html) { fs.writeFileSync(page, out); console.log('stamped index.html'); }
else console.log('stamps already up to date');
