// 23 Dec (bug, owner found): the bottom "واپس لیں" bar never went away: X did nothing and the 10-minute timer did nothing,
// because the bar's CSS display:flex beat the hidden attribute. The bar must really disappear (not just be marked hidden).
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await ctx.clock.install({ time: new Date('2026-12-23T10:00:00Z') });
  const at = new Date('2026-12-18T10:00:00Z').getTime();
  await ctx.addInitScript(f => { if (!localStorage.getItem('mp_follow')) localStorage.setItem('mp_follow', f); },
    JSON.stringify([{ id: 'z1', n: 'Al Zahri Workshop', c: 'SA', contact: '+966 59 210 0428', phone: '+966 59 210 0428', at, state: 'waiting' }]));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(500);
  const shown = () => p.isVisible('#undoBar');
  ok('U1 bar not shown when the app opens', !(await shown()));
  await p.evaluate(() => { document.getElementById('fuBox').open = true; });
  const copy = () => p.locator('#fuList .lead').filter({ hasText: 'Al Zahri' }).locator('[data-a="copy"]').click();
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('mp_follow')).find(f => f.id === 'z1').state);
  await copy(); await p.waitForTimeout(300);
  const marked = await state();
  ok('U2 bar shows after a step is marked', await shown());
  await p.click('#undoX'); await p.waitForTimeout(100);
  ok('U3 X really closes the bar', !(await shown()));
  ok('U4 closing with X keeps the step marked', marked !== 'waiting' && (await state()) === marked, marked);
  await copy(); await p.waitForTimeout(300);
  ok('U5 copying again (already marked today) does not crash', true);
  await p.evaluate(() => { localStorage.setItem('mp_follow', JSON.stringify(JSON.parse(localStorage.getItem('mp_follow')).map(f => Object.assign(f, { state: 'waiting', fat: undefined })))); });
  await p.reload(); await p.waitForTimeout(500);
  await p.evaluate(() => { document.getElementById('fuBox').open = true; });
  await copy(); await p.waitForTimeout(300);
  await p.click('#undoBtn'); await p.waitForTimeout(300);
  ok('U6 "واپس لیں" undoes and closes the bar', (await state()) === 'waiting' && !(await shown()));
  await copy(); await p.waitForTimeout(300);
  await ctx.clock.runFor(10 * 60 * 1000 + 1000); await p.waitForTimeout(100);
  ok('U7 bar closes by itself after 10 minutes', !(await shown()));
  ok('U8 no page errors', !errs.length, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
