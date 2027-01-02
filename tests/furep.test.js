// 2 Jan 2027 (owner asked): the picture report straight from a Reminder / Client Follow-up card (no new search),
// pasted ("imp_") cards get no broken QR (their id is not a Google place id: the link gave 404) and a Maps name search,
// and the Sync cut of 300 leads never drops a business that has an open client card.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const now = Date.now(), D = 864e5;
  const leads = [
    { id: 'ChIJMadeUpReal01', no: 11, name: 'Made Up Real Clinic', address: 'Main Road, Test Town', town: 'Test Town', reviews: 3, rating: 4.1, cat: 'Dentist', issues: ['reviews10'], manual: {}, country: 'PK', sent: true },
    { id: 'imp_madeup01', no: 12, name: 'Made Up Pasted Clinic', address: 'Bazar, Test Town', town: 'Test Town', reviews: 0, rating: null, cat: 'Dentist', issues: ['reviews10', 'noRating'], manual: { unclaimed: 'yes' }, imp: 1, country: 'PK', sent: true },
  ];
  const fol = [
    { id: 'ChIJMadeUpReal01', n: 'Made Up Real Clinic', c: 'PK', phone: '0300 0000011', town: 'Test Town', at: now - 6 * D, la: now, next: now - 1000, state: 'replied' },
    { id: 'imp_madeup01', n: 'Made Up Pasted Clinic', c: 'PK', phone: '0300 0000012', town: 'Test Town', at: now - 6 * D, la: now, next: now - 1000, state: 'replied' },
    { id: 'ChIJMadeUpGone01', n: 'Made Up Gone Clinic', c: 'PK', phone: '0300 0000013', town: 'Test Town', at: now - 6 * D, la: now, next: now - 1000, state: 'replied' },
    { id: 'm_1700000000009', n: 'Made Up Manual Card', c: 'PK', contact: '0300 0000014', manual: true, at: now - 9 * D, la: now, next: now - 1000, state: 'replied' },
  ];
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.addInitScript(([l, f]) => { if (!localStorage.getItem('mp_leads')) localStorage.setItem('mp_leads', l); if (!localStorage.getItem('mp_follow')) localStorage.setItem('mp_follow', f); },
    [JSON.stringify({ trade: 'dentist', leads, noMax: 12 }), JSON.stringify(fol)]);
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(700);
  await p.evaluate(() => { document.getElementById('fuBox').open = true; document.getElementById('pipeBox').open = true; });
  const card = n => p.locator('#fuList .lead, #pipeList .lead').filter({ hasText: n }).first();
  ok('F1 client cards get "تصویری رپورٹ"; a manual card does not', (await card('Made Up Real Clinic').locator('[data-a="frep"]').count()) === 1 && (await card('Made Up Pasted Clinic').locator('[data-a="frep"]').count()) === 1 && (await card('Made Up Manual Card').locator('[data-a="frep"]').count()) === 0);
  await card('Made Up Real Clinic').locator('[data-a="frep"]').evaluate(e => e.click()); await p.waitForTimeout(1200);
  const dl = await p.locator('.ov a[download]').first().getAttribute('download').catch(() => 'none');
  ok('F2 the report opens from the client card, ready to share (Urdu for Pakistan)', (await p.locator('.ov img').count()) >= 1 && /Made_Up_Real_Clinic_UR\.png$/.test(dl), dl);
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  await card('Made Up Pasted Clinic').locator('[data-a="frep"]').evaluate(e => e.click()); await p.waitForTimeout(1200);
  ok('F3 a pasted card makes its report too', (await p.locator('.ov img').count()) >= 1);
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  await card('Made Up Gone Clinic').locator('[data-a="frep"]').evaluate(e => e.click()); await p.waitForTimeout(500);
  ok('F4 a business no longer in the saved list: a clear message, no broken report', (await p.locator('.ov img').count()) === 0 && /سیو کی ہوئی لسٹ میں نہیں ملا/.test(await p.locator('body').innerText()));
  const mh = await card('Made Up Pasted Clinic').locator('[data-a="fmaps"]').getAttribute('href').catch(() => '');
  ok('F5 a pasted card: no QR button (no Google place id), Maps opens a name search', (await card('Made Up Pasted Clinic').locator('[data-a="fqr"]').count()) === 0 && mh === 'https://www.google.com/maps/search/?api=1&query=Made%20Up%20Pasted%20Clinic%20Test%20Town', mh);
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  await p.selectOption('#country', 'PK'); await p.fill('#leadFind', '12'); await p.waitForTimeout(500);
  ok('F6 the pasted lead card has no QR button either', (await p.locator('#results .lead').filter({ hasText: 'Made Up Pasted Clinic' }).count()) === 1 && (await p.locator('#results .lead').filter({ hasText: 'Made Up Pasted Clinic' }).locator('[data-a="qr"]').count()) === 0);
  // F7: the Sync cut keeps a lead with an open client card even when 300 newer leads arrive
  const SYNC = 'https://script.google.com/macros/s/TEST/exec';
  const many = []; for (let i = 0; i < 305; i++) many.push({ id: 'ChIJMadeUpMany' + String(i).padStart(3, '0'), no: 100 + i, name: 'Made Up Many ' + i, address: 'X', reviews: 1, rating: 4, issues: [], manual: {}, country: 'PK' });
  let cloud = { mp_leads: { v: JSON.stringify({ trade: 'dentist', leads: many, noMax: 404 }), t: now + 60000 } };
  const c2 = await b.newContext({ viewport: { width: 400, height: 900 } });
  await c2.addInitScript(([l, f]) => { if (!localStorage.getItem('mp_leads')) localStorage.setItem('mp_leads', l); if (!localStorage.getItem('mp_follow')) localStorage.setItem('mp_follow', f); },
    [JSON.stringify({ trade: 'dentist', leads, noMax: 12 }), JSON.stringify(fol.slice(0, 1))]);
  await c2.route(/^https?:\/\/(?!localhost)/, async r => {
    const u = r.request().url(), m = r.request().method(); const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (u.startsWith(SYNC)) { if (m === 'POST') { cloud = JSON.parse(r.request().postData()); return j({ ok: 1 }); } return j(cloud); }
    return r.abort();
  });
  const p2 = await c2.newPage(); p2.on('pageerror', e => errs.push(e.message)); p2.on('dialog', d => d.accept());
  await p2.goto(BASE + '/finder.html'); await p2.waitForTimeout(600);
  await p2.evaluate(s => { document.getElementById('setBox').open = true; document.getElementById('apiKey').value = 'AIzaTEST'; document.getElementById('syncUrl').value = s; }, SYNC);
  await p2.click('#saveSet'); await p2.waitForTimeout(7000);
  const kept = await p2.evaluate(() => { const L = JSON.parse(localStorage.getItem('mp_leads')).leads; return { real: L.some(x => x.id === 'ChIJMadeUpReal01'), pasted: L.some(x => x.id === 'imp_madeup01'), n: L.length }; });
  ok('F7 Sync keeps the lead with a client card, drops an old one without', kept.real && !kept.pasted, JSON.stringify(kept));
  ok('F8 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
