// 1 Dec (owner asked): MapPeak Finder and Fix Daam Ledger must install as two separate phone apps.
// Before, finder's scope "./" covered dukan.html, so Chrome said "already installed" and only offered a Chrome shortcut.
const fs = require('fs'), path = require('path');
const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
const base = 'https://asifali549.github.io/mappeak-local/';
const f = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'finder.webmanifest'), 'utf8'));
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'dukan.webmanifest'), 'utf8'));
const abs = u => new URL(u, base).href.split(/[?#]/)[0];
const inScope = (url, scope) => new URL(url, base).href.startsWith(abs(scope));
ok('M1 each start page is inside its own scope', inScope(f.start_url, f.scope) && inScope(d.start_url, d.scope));
ok('M2 the ledger page is NOT inside the Finder scope', !inScope('dukan.html', f.scope), f.scope);
ok('M3 the Finder page is NOT inside the ledger scope', !inScope('finder.html', d.scope), d.scope);
ok('M4 different app ids and names', f.id !== d.id && f.name !== d.name);
console.log(res.join('\n'));
