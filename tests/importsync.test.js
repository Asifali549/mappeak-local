// 26 Dec (bug, owner found): pasted cards showed for 1-2 seconds and then vanished. With Sync on and 300 saved leads,
// the merge keeps the last 300 and the pasted ones had been put at the front, so they were cut. New leads now go at the end.
const { chromium } = require('playwright');
const SYNC = 'https://script.google.com/macros/s/TEST/exec';
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const old = []; for (let i = 0; i < 300; i++) old.push({ id: 'old' + i, name: 'Old Shop ' + i, country: 'US', issues: [], manual: {}, reviews: 3, no: i + 1, ut: 1, website: 'https://shop' + i + '-group.com' });   // shown last (big company), like his real list where new clinics sort first
  let cloud = {}, extra = 1, afterPost = false;
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.addInitScript(v => { if (!localStorage.getItem('mp_leads')) localStorage.setItem('mp_leads', v); }, JSON.stringify({ trade: 'plumber', leads: old, noMax: 300 }));
  await ctx.route(/^https?:\/\/(?!localhost)/, async r => {
    const u = r.request().url(), m = r.request().method(); const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (u.startsWith(SYNC)) {
      if (m === 'POST') { cloud = JSON.parse(r.request().postData()); afterPost = true; return j({ ok: 1 }); }
      if (afterPost) { afterPost = false; return j(cloud); }   /* the read-back after saving: exactly what was saved */
      const c = JSON.parse(JSON.stringify(cloud));
      if (c.mp_leads && c.mp_leads.v) { const a = JSON.parse(c.mp_leads.v); a.leads.push({ id: 'laptop' + (extra++), name: 'Laptop Shop', country: 'US', issues: [], manual: {}, reviews: 1 }); c.mp_leads = { v: JSON.stringify(a), t: (c.mp_leads.t || Date.now()) - 1000 }; /* older cloud copy: this device's list wins, the laptop lead goes at the end */ }
      return j(c);
    }
    return r.abort();
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(600);
  await p.evaluate(s => { document.getElementById('setBox').open = true; document.getElementById('apiKey').value = 'AIzaTEST'; document.getElementById('syncUrl').value = s; }, SYNC);
  await p.click('#saveSet'); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.getElementById('impBox').open = true; });
  const lines = []; for (let i = 1; i <= 9; i++) lines.push('Test Clinic ' + i + ' | Test Clinic ' + i + ' | 5.0(' + i + ') | Dental clinic · Main Road | Open · +92 300 77700' + (10 + i));
  await p.fill('#impTown', 'Jampur'); await p.fill('#impMaps', lines.join('\n')); await p.click('#impGo');
  await p.waitForTimeout(500);
  const before = await p.locator('#results .lead').count();
  await p.waitForTimeout(15000);   // the save is synced and the cloud copy (with one more laptop lead) comes back
  const after = await p.locator('#results .lead').count();
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_leads')).leads.filter(l => /^imp_/.test(l.id)).length);
  ok('S1 pasted cards are shown', before === 9, before);
  ok('S2 after the Sync they are still saved and still on screen', kept === 9 && after === 9, kept + ' saved, ' + after + ' shown');
  const kept2 = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('mp_leads')).leads; return { n: l.length, oldest: l.some(x => x.id === 'old0') }; });
  ok('S4 the list stays at 300: the oldest numbers go first', kept2.n === 300 && !kept2.oldest, JSON.stringify(kept2));
  ok('S3 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
