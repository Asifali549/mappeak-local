// 2 Jan 2027 (owner asked): the review QR card works from any card, pasted ones too, with no name search.
// A pasted card's id is not a Google place id, so the QR button looks it up once (name + town; the phone must match),
// asks "is this the business?", keeps it (gid) on the lead and the client card, and the card's link is that place's review page.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const now = Date.now(), D = 864e5;
  const leads = [
    { id: 'imp_madeupqr1', no: 21, name: 'Made Up Smile Clinic', address: 'Bazar, Test Town', town: 'Test Town', phone: '0300 0000021', reviews: 0, issues: ['reviews10'], manual: {}, imp: 1, country: 'PK', sent: true },
    { id: 'imp_madeupqr2', no: 22, name: 'Made Up Nobody Clinic', address: 'Bazar, Test Town', town: 'Test Town', phone: '0300 0000022', reviews: 0, issues: ['reviews10'], manual: {}, imp: 1, country: 'PK' },
  ];
  const fol = [{ id: 'imp_madeupqr1', n: 'Made Up Smile Clinic', c: 'PK', phone: '0300 0000021', town: 'Test Town', at: now - 6 * D, la: now, next: now - 1000, state: 'replied' }];
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.addInitScript(([l, f]) => { if (!localStorage.getItem('mp_leads')) localStorage.setItem('mp_leads', l); if (!localStorage.getItem('mp_follow')) localStorage.setItem('mp_follow', f); localStorage.setItem('mp_apiKey', 'AIzaTESTKEY'); },
    [JSON.stringify({ trade: 'dentist', leads, noMax: 22 }), JSON.stringify(fol)]);
  let calls = 0, lastBody = null, lastMask = '';
  const reqs = []; ctx.on('request', r => reqs.push(r.url()));
  await ctx.route(/^https?:\/\/(?!localhost)/, async r => {
    const u = r.request().url();
    if (/places\.googleapis\.com\/v1\/places:searchText/.test(u)) {
      calls++; lastBody = JSON.parse(r.request().postData()); lastMask = r.request().headers()['x-goog-fieldmask'];
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ places: [
        { id: 'ChIJOtherClinic01', displayName: { text: 'Made Up Smile Clinic Two' }, formattedAddress: 'Other Road', nationalPhoneNumber: '0300 9999999' },
        { id: 'ChIJSmileClinic01', displayName: { text: 'Made Up Smile Clinic' }, formattedAddress: 'Bazar, Test Town', nationalPhoneNumber: '0300 0000021' } ] }) });
    }
    return r.abort();
  });
  const p = await ctx.newPage(); const errs = []; const dialogs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
  ctx.on('page', pg => { if (pg !== p) setTimeout(() => pg.close().catch(() => {}), 200); });
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(700);
  await p.evaluate(() => { document.getElementById('fuBox').open = true; document.getElementById('pipeBox').open = true; });
  const card = n => p.locator('#fuList .lead, #pipeList .lead').filter({ hasText: n }).first();
  await card('Made Up Smile Clinic').locator('[data-a="fqr"]').evaluate(e => e.click());
  await p.waitForSelector('.ov a[download]', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
  ok('Q1 a pasted client card makes a QR card with no name search', (await p.locator('.ov img').count()) >= 1);
  ok('Q2 the lookup asks "is this the business?" with the phone-matched one', dialogs.some(m => /کیا یہی کاروبار ہے/.test(m) && /Made Up Smile Clinic\n/.test(m) && /Bazar, Test Town/.test(m)), dialogs.join(' | '));
  ok('Q3 one cheap lookup: name + town, Pakistan, only id/name/address/phone', calls === 1 && lastBody.textQuery === 'Made Up Smile Clinic Test Town' && lastBody.regionCode === 'PK' && /^places\.id,/.test(lastMask) && !/reviews|photos|rating/.test(lastMask), lastMask);
  await p.locator('.ov [data-a="test"]').evaluate(e => e.click()).catch(() => {}); await p.waitForTimeout(400);
  ok('Q4 the card links to that place\'s own review page', reqs.some(u => u === 'https://search.google.com/local/writereview?placeid=ChIJSmileClinic01'), reqs.filter(u => /writereview/.test(u)).join(' '));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  const saved = await p.evaluate(() => ({ L: JSON.parse(localStorage.getItem('mp_leads')).leads.find(x => x.id === 'imp_madeupqr1').gid, f: JSON.parse(localStorage.getItem('mp_follow')).find(x => x.id === 'imp_madeupqr1').gid }));
  ok('Q5 the Google id is kept on the lead and the client card', saved.L === 'ChIJSmileClinic01' && saved.f === 'ChIJSmileClinic01', JSON.stringify(saved));
  await card('Made Up Smile Clinic').locator('[data-a="fqr"]').evaluate(e => e.click()); await p.waitForTimeout(800);
  ok('Q6 the second time: no new lookup, no question', calls === 1 && dialogs.length === 1);
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  const mh = await card('Made Up Smile Clinic').locator('[data-a="fmaps"]').getAttribute('href').catch(() => '');
  ok('Q7 after the lookup the Maps button opens the exact place', mh === 'https://www.google.com/maps/place/?q=place_id:ChIJSmileClinic01', mh);
  // Q8: no phone match -> nothing wrong is made
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  await p.selectOption('#country', 'PK'); await p.fill('#leadFind', '22'); await p.waitForTimeout(500);
  const dl0 = dialogs.length;
  await p.locator('#results .lead').filter({ hasText: 'Made Up Nobody Clinic' }).locator('[data-a="qr"]').evaluate(e => e.click()); await p.waitForTimeout(800);
  ok('Q8 a lookup whose phone does not match makes no card and asks nothing', (await p.locator('.ov img').count()) === 0 && dialogs.length === dl0 && /یہی کاروبار نہیں ملا/.test(await p.locator('body').innerText()));
  ok('Q9 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
