// "Big company?" same-name check with Arabic shop words (22 Dec, owner found): "مركز ... لصيانة السيارات" names in one Madinah
// search were all flagged "same name as 16 other results". Common words no longer count; a real repeated brand still does.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  let n = 0;
  const P = (id, name) => ({ id, displayName: { text: name }, formattedAddress: 'Al Aziziyyah, Madinah 42375, Saudi Arabia', rating: 4.3, userRatingCount: 40,
    websiteUri: '', nationalPhoneNumber: '055 000 00' + (10 + (++n)), internationalPhoneNumber: '+966 55 000 00' + (10 + n), primaryType: 'car_repair',
    primaryTypeDisplayName: { text: 'Car repair and maintenance service' }, businessStatus: 'OPERATIONAL', regularOpeningHours: {}, reviews: [], photos: [] });
  const places = [
    P('a1', 'مركز الشيخ لصيانة السيارات'), P('a2', 'مركز نجوم المملكة'), P('a3', 'مركز بن شيهون لصيانة السيارات'),
    P('a4', 'ورشة القرن الذهبي لخدمات السيارات'), P('a5', 'ورشة لمسة فنان الصيانة السيارات'), P('a6', 'مركز الإبداع لصيانة السيارات'),
    P('b1', 'Full Speed - فرع الملك فهد'), P('b2', 'Full Speed - فرع العزيزية'),
    P('c1', 'بترومين اوتوكير العزيزية'), P('c2', 'بترومين اوتوكير قباء'),
  ];
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await ctx.route(/^https?:\/\/(?!localhost)/, async r => {
    const u = r.request().url(); const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (/places:searchText/.test(u)) return j({ places });
    if (/places\.googleapis\.com\/v1\/places\//.test(u)) return j({ id: 'x' });
    return r.abort();
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(500);
  await p.evaluate(() => { document.getElementById('setBox').open = true; document.getElementById('apiKey').value = 'AIzaTEST'; });
  await p.click('#saveSet'); await p.waitForTimeout(400);
  await p.selectOption('#country', 'SA'); await p.fill('#trade', 'car repair workshop'); await p.fill('#towns', 'Madinah'); await p.fill('#runLimit', '1');
  await p.evaluate(() => { const w = document.getElementById('needWeb'); if (w.checked) w.click(); });
  await p.click('#go'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u.checked) u.click(); });
  if (await p.$('#showAll')) { await p.click('#showAll'); await p.waitForTimeout(200); }
  const cards = await p.$$eval('#results .lead', ls => ls.map(l => ({ n: l.querySelector('.name').textContent.replace(/^#\d+/, ''), t: l.textContent })));
  const big = nm => /بڑی کمپنی؟/.test((cards.find(c => c.n.indexOf(nm) >= 0) || {}).t || '');
  ok('B1 "مركز ... لصيانة السيارات" shops: no big-company pill', !big('مركز الشيخ') && !big('مركز نجوم') && !big('شيهون') && !big('الإبداع'), cards.filter(c => /بڑی کمپنی/.test(c.t)).map(c => c.n).join(' / '));
  ok('B2 "ورشة ..." shops: no big-company pill', !big('القرن الذهبي') && !big('لمسة فنان'));
  ok('B3 real branches still flagged (Full Speed, بترومين)', big('Full Speed - فرع الملك') && big('Full Speed - فرع العزيزية') && big('بترومين اوتوكير العزيزية') && big('بترومين اوتوكير قباء'));
  ok('B4 all 10 cards shown', cards.length === 10, String(cards.length));
  ok('B5 no page errors', !errs.length, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
