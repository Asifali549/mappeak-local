// 26 Dec (owner asked): "پیسٹ سے لیڈ بنائیں" turns the pasted Google Maps list (console line 1) and the GMB Everywhere
// Local Scan data (console line 2) into lead cards, without any Google search.
const { chromium } = require('playwright');
const MAPS = [
  'Noor Dental Surgery | Noor Dental Surgery | 5.0(20) | Dentist · near Main Bazar Jampur | Closed · Opens 4 PM Thu · +92 300 5550107 |  | Directions |   | "Highly Recommended 👍 His treatment plan & technique reflects his experience." | GMB Cat.: Dentist Find more |  Basic | New |  Website AI Rank Review Post',
  'Rehmat Dental Care | Rehmat Dental Care | No reviews | Dental clinic ·  · JHVR+3QG, Circular Rd jampur | Open 24 hours · +92 300 5550106 |  | Directions | GMB Cat.: Dental clinic Find more |  Basic | New |  Website AI Rank Review Post',
  'Kiran Dental Surgery | Kiran Dental Surgery | 5.0(4) | Dental clinic · JHVR+4QF, Indus Highway | Closes soon · 10 PM · Opens 9 AM Thu · +92 300 5550105 |  | Directions | GMB Cat.: Dental clinic Find more',
  'Dr. Sample Malik | Dr. Sample Malik | 5.0(3) | Dental clinic · Dajal - Jampur Rd | Closed · Opens 9 AM Thu · +92 300 5550101 |  | Directions |   | "The treatment was efficient and nearly painless." | GMB Cat.: Dental clinic',
  'Tariq Dental Care | Tariq Dental Care | No reviews | Dental clinic · HCFG+GQV, Dajal Rd | +92 300 5550101 |  | Directions | GMB Cat.: Dental clinic',
  'Dentist (Bilal) | Dentist (Bilal) | No reviews | Medical clinic · Farook Town St |  | Directions | GMB Cat.: Medical clinic',
  '<img src=x onerror="window.__x=1"> | <img src=x onerror="window.__x=1"> | 4.0(2) | Dental clinic · Road | +92 300 1112223 | "<b>bold</b>"',
  'Some random line without parts',
  '  | GMB Cat.: Dental clinic Find more'
].join('\n');
const SCAN = JSON.stringify([
  { labels: [], sets: [{ label: 'Number of Categories', data: [
    { x: 1, y: 1, businessName: 'Noor Dental Surgery', categories: ['Dentist'] },
    { x: 2, y: 1, businessName: 'Rehmat Dental Care', categories: ['Dental clinic'] },
    { x: 3, y: 1, businessName: 'Kiran Dental Surgery', categories: ['Dental clinic'] },
    { x: 4, y: 1, businessName: 'Tariq Dental Care', categories: ['Dental clinic'] } ] }] },
  { labels: [], sets: [{ label: 'Profile Features', data: [
    { x: 1, businessName: 'Noor Dental Surgery', features: ['Has Phone Number', 'Has Full Address'] },
    { x: 2, businessName: 'Rehmat Dental Care', features: ['Has Phone Number', 'Has Full Address', 'Allowed to Claim'] },
    { x: 3, businessName: 'Kiran Dental Surgery', features: ['Has Phone Number', 'Has Full Address', 'Allowed to Claim'] },
    { x: 4, businessName: 'Tariq Dental Care', features: ['Has Phone Number', 'Allowed to Claim'] } ] }] },
  { labels: [1, 2, 3, 4], sets: [{ label: 'Hours on Today', data: [5, 24, 13, 0] }] },
  { labels: [], sets: [{ label: 'Number of Services', data: [
    { x: 1, businessName: 'Noor Dental Surgery', services: ['Root canal', 'Scaling'] },
    { x: 2, businessName: 'Rehmat Dental Care', services: [] } ] }] }
]);
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  let google = 0;
  await ctx.route(/^https?:\/\/(?!localhost)/, r => { if (/googleapis/.test(r.request().url()) && !/fonts\./.test(r.request().url())) { google++; } return r.abort(); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(500);
  await p.selectOption('#country', 'PK');
  await p.evaluate(() => { document.getElementById('impBox').open = true; const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  await p.click('#impCopy1'); await p.waitForTimeout(150);
  const l1 = await p.evaluate(() => navigator.clipboard.readText());
  ok('I1 first console line copies exactly', l1 === "copy([...document.querySelectorAll('[role=article]')].map(a=>a.innerText.replace(/\\n+/g,' | ')).join('\\n'))", l1);
  await p.click('#impCopy2'); await p.waitForTimeout(150);
  ok('I2 second console line copies', /Chart\.instances/.test(await p.evaluate(() => navigator.clipboard.readText())));
  await p.fill('#impTown', 'Jampur'); await p.fill('#impMaps', MAPS); await p.fill('#impScan', SCAN);
  await p.click('#impGo'); await p.waitForTimeout(500);
  const leads = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_leads')).leads);
  const by = n => leads.find(l => l.name === n);
  ok('I3 seven businesses made (junk lines skipped)', leads.length === 7, leads.length + ' ' + leads.map(l => l.name).join(','));
  ok('I4 no Google search used', google === 0, google);
  ok('I5 rating, reviews, category, phone read', by('Noor Dental Surgery').rating === 5 && by('Noor Dental Surgery').reviews === 20 && by('Noor Dental Surgery').cat === 'Dentist' && /923005550107/.test(by('Noor Dental Surgery').intl.replace(/\D/g, '')));
  ok('I6 claim from Local Scan: unclaimed yes / no', by('Kiran Dental Surgery').manual.unclaimed === 'yes' && by('Noor Dental Surgery').manual.unclaimed === 'no');
  ok('I7 review quote kept for praise', /efficient and nearly painless/.test(by('Dr. Sample Malik').quote || ''));
  ok('I8 "Open 24 hours" marked', by('Rehmat Dental Care').h24 === true && !by('Kiran Dental Surgery').h24);
  ok('I9 two profiles on one number found', (by('Tariq Dental Care').dupNames || [])[0] === 'Dr. Sample Malik' && (by('Dr. Sample Malik').dupNames || [])[0] === 'Tariq Dental Care');
  ok('I10 no hours: noHours issue (no hours text, or Local Scan shows 0 today)', by('Tariq Dental Care').issues.indexOf('noHours') >= 0 && by('Dentist (Bilal)').issues.indexOf('noHours') >= 0 && by('Kiran Dental Surgery').issues.indexOf('noHours') < 0);
  ok('I11 services count from Local Scan', by('Noor Dental Surgery').svc === 2 && by('Rehmat Dental Care').svc === 0);
  ok('I12 country Pakistan, numbered', leads.every(l => l.country === 'PK' && l.no > 0));
  const cards = await p.locator('#results .lead').count();
  ok('I13 cards shown on screen', cards >= 5, cards);
  ok('I14 page code in a pasted name never runs', (await p.evaluate(() => window.__x)) === undefined && (await p.locator('#results img[src="x"]').count()) === 0);
  // paste again: nothing doubled, newer Local Scan data still applied
  await p.fill('#impMaps', MAPS); await p.click('#impGo'); await p.waitForTimeout(400);
  const again = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_leads')).leads.length);
  ok('I15 the same paste twice makes no duplicates', again === 7, again);
  ok('I16 log says how many were new / already there', /7 پہلے سے تھے/.test(await p.textContent('#impLog')));
  await p.fill('#impMaps', MAPS); await p.fill('#impScan', '{not json'); await p.click('#impGo'); await p.waitForTimeout(300);
  ok('I17 broken Local Scan text: a clear message, nothing breaks', /پڑھا نہیں جا سکا/.test(await p.textContent('#impLog')));
  await p.fill('#impMaps', 'hello'); await p.click('#impGo'); await p.waitForTimeout(200);
  ok('I18 nothing usable: a clear message', /کوئی کاروبار نہیں ملا/.test(await p.textContent('#impLog')));
  // survives a reload
  await p.reload(); await p.waitForTimeout(600);
  const r2 = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_leads')).leads.find(l => l.name === 'Tariq Dental Care'));
  ok('I19 after reopening the app the pasted leads and their data are still there', r2 && r2.manual.unclaimed === 'yes' && (r2.dupNames || []).length === 1);
  // 26 Dec: danger signals on the card and in the message
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  const txt = async n => (await p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: n }) }).first().textContent()) || '';
  ok('I21 card pills: second profile on the same number, fake 24 hours, no services, pasted', /اسی نمبر پر دوسری پروفائل: Dr\. Sample Malik/.test(await txt('Tariq Dental')) && /24 گھنٹے کھلا/.test(await txt('Rehmat Dental')) && /کوئی سروس نہیں لکھی/.test(await txt('Rehmat Dental')) && /پیسٹ سے/.test(await txt('Kiran Dental')));
  ok('I22 pasted leads get no false "maybe unclaimed" or "abandoned" guesses', !/شاید کلیم نہیں/.test(await txt('Noor Dental')) && !/شاید بند/.test(await txt('Kiran Dental')));
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: 'Tariq Dental' }) }).first().locator('[data-a="urdu"]').click(); await p.waitForTimeout(150);
  const hm = await p.evaluate(() => navigator.clipboard.readText());
  ok('I23 message names the second profile and the claim risk; no photo guess', /ایک اور پروفائل بھی ہے \("Dr\. Sample Malik"\)/.test(hm) && /حریف/.test(hm) && !/تصویریں پانچ سے/.test(hm), hm.slice(0, 600));
  await p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: 'Rehmat Dental' }) }).first().locator('[data-a="urdu"]').click(); await p.waitForTimeout(150);
  const km = await p.evaluate(() => navigator.clipboard.readText());
  ok('I24 Rehmat Dental: claim, 24 hours and "not a single review" (never "only 0 reviews")', /24 گھنٹے کھلا/.test(km) && /ایک بھی ریویو نہیں/.test(km) && !/صرف 0/.test(km) && /کلیم/.test(km), km.slice(0, 700));
  // 26 Dec bug (owner found): pasted while USA was selected with "urgent only" on -> saved as US and hidden
  await p.evaluate(() => localStorage.removeItem('mp_leads')); await p.reload(); await p.waitForTimeout(600);
  await p.selectOption('#country', 'US'); await p.waitForTimeout(200);
  await p.evaluate(() => { document.getElementById('impBox').open = true; const u = document.getElementById('urgentOnly'); if (u && !u.checked) u.click(); });
  await p.fill('#impMaps', MAPS); await p.fill('#impScan', ''); await p.click('#impGo'); await p.waitForTimeout(600);
  const us = await p.evaluate(() => ({ c: document.getElementById('country').value, urgent: document.getElementById('urgentOnly').checked, cs: JSON.parse(localStorage.getItem('mp_leads')).leads.map(l => l.country), cards: document.querySelectorAll('#results .lead').length }));
  ok('I26 country comes from the +92 numbers, the country box switches to Pakistan, urgent-only is turned off, cards show', us.c === 'PK' && !us.urgent && us.cs.every(c => c === 'PK') && us.cards >= 5, JSON.stringify(us));
  // a lead already saved under the wrong country is fixed by pasting again
  await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('mp_leads')); o.leads.forEach(l => l.country = 'US'); localStorage.setItem('mp_leads', JSON.stringify(o)); });
  await p.reload(); await p.waitForTimeout(600); await p.evaluate(() => { document.getElementById('impBox').open = true; });
  await p.fill('#impMaps', MAPS); await p.click('#impGo'); await p.waitForTimeout(600);
  const fx = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_leads')).leads.map(l => l.country));
  ok('I27 pasting again moves wrongly saved leads back to Pakistan', fx.length === 7 && fx.every(c => c === 'PK'), fx.join(','));
  ok('I28 the message says the cards are below', /کارڈ نیچے نتیجوں میں ہیں/.test(await p.textContent('#impLog')));
  ok('I20 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
