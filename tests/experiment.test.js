// 26 Dec (owner asked): which way each first message went (English / Urdu / text and voice / card first) is counted,
// and the Today card shows the last 7 days: messages, replies, prices told, payments.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const now = Date.now(), D = 864e5;
  const seed = [
    { id: 'a1', n: 'Bright Dental Clinic', c: 'PK', contact: '+923005550109', phone: '+923005550109', at: now - 2 * D, state: 'waiting', note: 'تجربہ: انگلش' },
    { id: 'a2', n: 'Green town dental care', c: 'PK', contact: '+923005550111', phone: '+923005550111', at: now - 2 * D, state: 'replied', la: now - D, rpt: now - D, note: 'تجربہ: انگلش' },
    { id: 'a3', n: 'Sana Aesthetic', c: 'PK', contact: '+923005550110', phone: '+923005550110', at: now - 2 * D, state: 'waiting', note: 'تجربہ: اردو' },
    { id: 'a4', n: 'Kiran Dental Surgery', c: 'PK', contact: '+923005550105', phone: '+923005550105', at: now - D, state: 'won', la: now - 1000, wat: now - 1000, amt: '5000 PKR', note: 'تجربہ: ٹیکسٹ اور آواز' },
    { id: 'a6', n: 'Star Dental Care', c: 'PK', contact: '+923005550112', phone: '+923005550112', at: now - 40 * D, fat: now - 3 * D, la: now - 3 * D, state: 'followed' },
    { id: 'a5', n: 'Old Lead', c: 'SA', contact: '+966500000000', phone: '+966500000000', at: now - 30 * D, state: 'waiting' }
  ];
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await ctx.addInitScript(f => { if (!localStorage.getItem('mp_follow')) localStorage.setItem('mp_follow', f); }, JSON.stringify(seed));
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(600);
  await p.evaluate(() => { document.getElementById('pipeBox').open = true; document.getElementById('expBox').open = true; document.getElementById('fuBox').open = true; });
  const tbl = await p.textContent('#expTable');
  ok('E1 counts per way from the notes: English 2 sent 1 reply (5 in 10), Urdu 1, voice 1 paid', /انگلش\s*2\s*1\s*5\s*0/.test(tbl) && /اردو\s*1\s*0\s*0\s*0/.test(tbl) && /ٹیکسٹ اور آواز\s*1\s*1\s*10\s*1/.test(tbl), tbl.replace(/\s+/g, ' '));
  ok('E2 a card without a way is not counted', !/کارڈ پہلے/.test(tbl));
  const today = await p.textContent('#todayList');
  ok('E3 Today card: last 7 days messages, replies, payments', /پچھلے سات دن:\s*4\s*پیغام،\s*1\s*جواب،\s*0\s*کو قیمت بتائی،\s*1\s*سے پیسے ملے/.test(today), today.replace(/\s+/g, ' ').slice(0, 300));
  // choose a way on a card
  const sel = p.locator('#fuList .lead').filter({ hasText: 'Old Lead' }).locator('select[data-a="exp"]');
  await sel.selectOption('card'); await p.waitForTimeout(300);
  const a5 = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_follow')).find(f => f.id === 'a5'));
  ok('E4 choosing "کارڈ پہلے" on a card saves it and counts it', a5.exp === 'card' && /کارڈ پہلے\s*1/.test(await p.textContent('#expTable')));
  ok('E5 the card shows the chosen way from the note too', (await p.locator('#fuList .lead').filter({ hasText: 'Sana Aesthetic' }).locator('select[data-a="exp"]').inputValue()) === 'ur');
  // a reply records its time (weekly numbers)
  await p.locator('#pipeList .lead').filter({ hasText: 'Star Dental' }).first().locator('[data-a="rep"]').click(); await p.waitForTimeout(300);
  const z = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_follow')).find(f => f.id === 'a6'));
  ok('E6 "جواب آ گیا" records the reply time, and the week count goes up', z.state === 'replied' && z.rpt > Date.now() - 60000 && /2\s*جواب/.test(await p.textContent('#todayList')), JSON.stringify(z));
  // pasted Pakistan lead sent with the English button -> English
  await p.evaluate(() => { document.getElementById('impBox').open = true; const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  await p.selectOption('#country', 'PK'); await p.fill('#impTown', 'Jampur');
  await p.fill('#impMaps', 'Asad Dental Clinic | Asad Dental Clinic | 3.0(2) | Dentist · Hospital Road | Closes soon · 10 PM · +92 300 5550103\nHome Dental Clinic | Home Dental Clinic | 5.0(1) | Hospital · Hospital Road | Open · +92 300 5550104');
  await p.click('#impGo'); await p.waitForTimeout(400);
  await p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: 'Asad Dental' }) }).first().locator('[data-a="pken"]').click(); await p.waitForTimeout(800);
  await p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: 'Home Dental' }) }).first().locator('[data-a="sent"]').click(); await p.waitForTimeout(500);
  const fs = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_follow')));
  ok('E7 English button -> the card is "انگلش"; a pasted Pakistan lead marked sent -> "اردو"', (fs.find(f => f.n === 'Asad Dental Clinic') || {}).exp === 'en' && (fs.find(f => f.n === 'Home Dental Clinic') || {}).exp === 'ur', JSON.stringify(fs.filter(f => /Asad Dental|Home Dental/.test(f.n)).map(f => f.exp)));
  ok('E8 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
