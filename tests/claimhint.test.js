// "Maybe not claimed" hint (22 Dec, owner asked): Google does not say whether a listing is claimed, but only a claimed listing
// can have photos under the business's own name. No owner photos -> green pill "شاید کلیم نہیں، چیک کریں", listed first, and a
// "only these" checkbox; owner photos -> no pill and a line saying it is almost surely claimed. A hand answer always wins.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const DAY = 864e5, now = Date.now(), iso = t => new Date(t).toISOString();
  const rv = (d, r = 5) => ({ publishTime: iso(now - d * DAY), rating: r });
  const ph = (who, n) => Array.from({ length: n }, () => ({ name: 'x', authorAttributions: [{ displayName: who }] }));
  let n = 0;
  const P = (id, name, o) => Object.assign({ id, displayName: { text: name }, formattedAddress: 'Al Aziziyah, Makkah 24243, Saudi Arabia', rating: 4.3, userRatingCount: 40,
    websiteUri: '', nationalPhoneNumber: '055 000 00' + (10 + (++n)), internationalPhoneNumber: '+966 55 000 00' + (10 + n), primaryType: 'car_repair',
    primaryTypeDisplayName: { text: 'Car repair and maintenance service' }, businessStatus: 'OPERATIONAL', regularOpeningHours: {}, reviews: [rv(400)], photos: ph('Some Customer', 6) }, o);
  const places = [
    P('owned', 'Abu Fahad Auto Care', { photos: ph('Abu Fahad Auto Care', 3).concat(ph('A Customer', 3)) }),   // owner photos: claimed
    P('noown', 'Al Noor Car Electric', {}),                                                                      // no owner photos, no website
    P('noownweb', 'Saif Tyre Center', { websiteUri: 'https://saiftyre.example' }),                              // no owner photos, has a website
    P('dead', 'Old Workshop Makkah', { reviews: [rv(300), rv(320), rv(340), rv(360), rv(380)], userRatingCount: 5 }),                       // abandoned: no hint
    P('evil', '<img src=x onerror=alert(1)>', {}),
  ];
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await ctx.route(/^https?:\/\/(?!localhost)/, async r => {
    const u = r.request().url(); const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (/places:searchText/.test(u)) return j({ places });
    if (/places\.googleapis\.com\/v1\/places\//.test(u)) return j({ id: 'x' });
    if (/pagespeedonline/.test(u)) return j({ lighthouseResult: { categories: { performance: { score: 0.9 } }, audits: { 'network-requests': { details: { items: [] } } } } });
    if (/dns\.google|cloudflare-dns|quad9/.test(u)) return j({ Answer: [] });
    if (/rdap|webrisk/.test(u)) return j({});
    return r.abort();
  });
  const p = await ctx.newPage(); const errs = []; let alerted = false;
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { if (d.type() === 'alert') alerted = true; d.accept(); });
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(500);
  await p.evaluate(() => { document.getElementById('setBox').open = true; document.getElementById('apiKey').value = 'AIzaTEST'; });
  await p.click('#saveSet'); await p.waitForTimeout(400);
  await p.selectOption('#country', 'SA'); await p.fill('#trade', 'car repair workshop'); await p.fill('#towns', 'Makkah'); await p.fill('#runLimit', '1');
  await p.evaluate(() => { const w = document.getElementById('needWeb'); if (w.checked) w.click(); });
  await p.click('#go'); await p.waitForTimeout(3000);
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u.checked) u.click(); });
  if (await p.$('#showAll')) { await p.click('#showAll'); await p.waitForTimeout(200); }
  const cards = async () => p.$$eval('#results .lead', ls => ls.map(l => ({ n: l.querySelector('.name').textContent.replace(/^#\d+/, ''), t: l.textContent })));
  const card = (cs, nm) => (cs.find(c => c.n.indexOf(nm) >= 0) || {}).t || '';
  const PILL = /شاید کلیم نہیں، چیک کریں/, SURE = /تقریباً یقیناً کلیم شدہ/;
  let cs = await cards();
  ok('C1 no owner photos: green "maybe not claimed" pill', PILL.test(card(cs, 'Al Noor')) && PILL.test(card(cs, 'Saif Tyre')));
  ok('C2 owner photos: no pill, "almost surely claimed" line', !PILL.test(card(cs, 'Abu Fahad')) && SURE.test(card(cs, 'Abu Fahad')) && !SURE.test(card(cs, 'Al Noor')));
  ok('C3 abandoned listing: no pill', card(cs, 'Old Workshop') && !PILL.test(card(cs, 'Old Workshop')));
  const order = cs.map(c => c.n), pos = nm => order.findIndex(x => x.indexOf(nm) >= 0);
  ok('C4 order: maybe-unclaimed ones above the owned one', pos('Al Noor') >= 0 && pos('Al Noor') < pos('Abu Fahad') && pos('Saif Tyre') < pos('Abu Fahad'), order.join(' / '));
  await p.click('#copyAll'); await p.waitForTimeout(300);
  let t = await p.evaluate(() => navigator.clipboard.readText());
  const blk = nm => (t.split(/\n(?=#\d+ )/).find(x => x.indexOf(nm) >= 0) || '');
  ok('C5 copy for Claude: MAYBE UNCLAIMED with the reason', /MAYBE UNCLAIMED \(no photos from the owner, no website; check the claim button on Maps\)/.test(blk('Al Noor')) &&
    /MAYBE UNCLAIMED \(no photos from the owner; check/.test(blk('Saif Tyre')) && !/MAYBE UNCLAIMED/.test(blk('Abu Fahad')));
  // "only these" checkbox
  await p.check('#claimOnly'); await p.waitForTimeout(300);
  cs = await cards();
  ok('C6 only-maybe-unclaimed checkbox hides the owned and abandoned ones', !card(cs, 'Abu Fahad') && !card(cs, 'Old Workshop') && !!card(cs, 'Al Noor') && !!card(cs, 'Saif Tyre'));
  // a hand answer wins: "no" -> pill gone (and hidden by the checkbox); "yes" -> pill gone but still shown (confirmed unclaimed)
  const answer = async (nm, v) => p.evaluate(([nm, v]) => { const l = [...document.querySelectorAll('#results .lead')].find(x => x.querySelector('.name').textContent.indexOf(nm) >= 0);
    l.querySelector('.yn[data-k="unclaimed"] button[data-v="' + v + '"]').click(); }, [nm, v]);
  // nothing left to show with the box ticked: say so (not "no new leads")
  const saved = await p.evaluate(() => localStorage.getItem('mp_leads'));
  await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('mp_leads')); o.leads.forEach(L => { L.manual = Object.assign({}, L.manual, { unclaimed: 'no' }); }); localStorage.setItem('mp_leads', JSON.stringify(o)); });
  await p.reload(); await p.waitForTimeout(800);
  if ((await p.inputValue('#country')) !== 'SA') await p.selectOption('#country', 'SA');
  ok('C13 box ticked, none left: tells him to untick it', /شاید کلیم نہیں" والا نشان نہیں/.test(await p.textContent('#results')));
  await p.evaluate(s => localStorage.setItem('mp_leads', s), saved);
  await p.reload(); await p.waitForTimeout(800);
  if ((await p.inputValue('#country')) !== 'SA') await p.selectOption('#country', 'SA');
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u.checked) u.click(); });
  await answer('Saif Tyre', 'no'); await p.waitForTimeout(300);
  await answer('Al Noor', 'yes'); await p.waitForTimeout(300);
  cs = await cards();
  ok('C7 answered "no" by hand: pill gone, left out by the checkbox', !card(cs, 'Saif Tyre'));
  ok('C8 answered "yes" by hand: no "maybe" pill, still listed', !!card(cs, 'Al Noor') && !PILL.test(card(cs, 'Al Noor')));
  // the checkbox is remembered on this device only
  await p.reload(); await p.waitForTimeout(800);
  if ((await p.inputValue('#country')) !== 'SA') await p.selectOption('#country', 'SA');
  ok('C9 checkbox remembered after reopening (device-only key)', await p.isChecked('#claimOnly') &&
    await p.evaluate(() => localStorage.getItem('mp_claimOnly') === '1') &&
    !/var SYNC_KEYS = \[[^\]]*mp_claimOnly/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'finder.html'), 'utf8')));
  await p.uncheck('#claimOnly'); await p.waitForTimeout(200);
  // results saved before this change have no photo data: no hint, no error
  await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('mp_leads')); o.leads.forEach(L => { delete L.oph; delete L.ph; delete L.lr; L.manual = { replies: null, posts: null }; }); localStorage.setItem('mp_leads', JSON.stringify(o)); });
  await p.reload(); await p.waitForTimeout(800);
  if ((await p.inputValue('#country')) !== 'SA') await p.selectOption('#country', 'SA');
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u.checked) u.click(); const s = document.getElementById('showAll'); if (s) s.click(); });
  await p.waitForTimeout(300);
  const txt = await p.textContent('#results');
  ok('C10 old saved results: no pill, cards still shown', !PILL.test(txt) && (await p.$$('#results .lead')).length > 0);
  ok('C11 hostile names stay text', !alerted && !(await p.$('#results img')));
  ok('C12 no page errors', !errs.length, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
