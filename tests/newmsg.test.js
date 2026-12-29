// 28 Dec (owner asked): the first message is SHORT: greeting (clinics: "Doctor Sahib / Management"), who he is, ONE real problem said softly,
// "shall I send a screenshot and the free steps to fix it?", opt-out. No praise, no rival, no ranking line, no QR gift, no "this is my work". (26 Dec version replaced.)
// Pakistan cards also get an English message button.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(500);
  await p.evaluate(() => { document.getElementById('impBox').open = true; const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const imp = async (c, lines, scan) => { await p.selectOption('#country', c); await p.fill('#impTown', 'Jampur'); await p.fill('#impMaps', lines.join('\n')); await p.fill('#impScan', scan || ''); await p.click('#impGo'); await p.waitForTimeout(400); };
  const card = n => p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: n }) }).first();
  const cp = async (n, a) => { await card(n).locator('[data-a="' + a + '"]').click(); await p.waitForTimeout(150); return p.evaluate(() => navigator.clipboard.readText()); };
  const scanClaim = n => JSON.stringify([{ labels: [], sets: [{ label: 'Profile Features', data: [{ x: 1, businessName: n, features: ['Has Phone Number', 'Allowed to Claim'] }] }] }]);
  await imp('PK', [
    'Kiran Dental Surgery | Kiran Dental Surgery | 5.0(4) | Dental clinic · Indus Highway | Closes soon · 10 PM · +92 300 5550105',
    'Sample Malik Dental | Sample Malik Dental | 5.0(3) | Dental clinic · Dajal Rd | Closed · Opens 9 AM · +92 300 5550101 | "The treatment was efficient and nearly painless."',
    'Hira Dental Clinic | Hira Dental Clinic | No reviews | Dental clinic · Dajal Rd | Closed · Opens 8 AM · +92 300 5550102',
    'Ali Hardware | Ali Hardware | 3.9(12) | Hardware store · Main Bazar | Open · +92 300 1110001',
    'Quote Dental | Quote Dental | 5.0(2) | Dental clinic · Rd | Open · +92 300 1110002 | "<script>alert(1)</script>"'
  ], scanClaim('Kiran Dental Surgery'));
  let u = await cp('Kiran Dental', 'urdu');
  ok('N1 clinic: greets Doctor Sahib / Management', /^السلام علیکم ڈاکٹر صاحب \/ انتظامیہ،/.test(u), u.slice(0, 80));
  ok('N2 short intro: his name, no job line', /میں (جام پور سے )?آصف ہوں۔/.test(u) && !/گوگل بزنس پروفائل کا کام کرتا ہوں/.test(u), u.split('\n')[1]);
  ok('N3 four lines at most, no praise', u.trim().split('\n').length <= 4 && !/ماشاءاللہ|ستارے دیے/.test(u), u.trim().split('\n').length);
  ok('N4 claim said softly: no rival, says what they cannot do', /کلیم نہیں ہوئی/.test(u) && /ریویو کا جواب/.test(u) && !/حریف|مخالف|ساکھ/.test(u), u);
  ok('N5 offer: a screenshot and the free steps to fix it; no ranking line', /آپ کی گوگل بزنس پروفائل کی رپورٹ اور اسے ٹھیک کرنے کا طریقہ مفت بھیج دوں؟/.test(u) && !/اوپر دکھانے کا امکان/.test(u));
  ok('N6 no QR gift or "this is my work" in the first message; opt-out kept', !/کیو آر|میرا یہی کام/.test(u) && /دوبارہ پیغام نہیں کروں گا/.test(u));
  ok('N7 clinics say patients, not customers', /مریضوں/.test(u) && !/گاہک/.test(u));
  u = await cp('Sample Malik', 'urdu');
  ok('N8 their review quote is not repeated in the short message', !/nearly painless/.test(u) && u.trim().split('\n').length <= 4, u.slice(0, 300));
  u = await cp('Hira Dental', 'urdu');
  ok('N9 no reviews: never "only 0", no stars', !/صرف 0/.test(u) && !/ستارے/.test(u), u);
  u = await cp('Ali Hardware', 'urdu');
  ok('N10 a shop (not a clinic): plain greeting, customers', /^السلام علیکم،/.test(u) && !/ڈاکٹر/.test(u) && !/مریض/.test(u), u);
  const e = await cp('Kiran Dental', 'pken');
  ok('N11 Pakistan English: short, Doctor Sahib / Management, free steps, opt-out, no Urdu, no rival', /^Assalamu Alaikum Doctor Sahib \/ Management,/.test(e) && /free of charge\?/.test(e) && /won't message again/.test(e) && !/[؀-ۿ]/.test(e) && !/rival/.test(e) && e.trim().split('\n').length <= 4, e);
  const qx = await cp('Quote Dental', 'urdu');
  ok('N14 a quote with tags never gets into the message', !/<script>/.test(qx), qx.slice(0, 80));
  await imp('AE', ['Golden Fork Bistro | Golden Fork Bistro | 4.8(30) | Restaurant · Al Nahda, Sharjah | Open · +971 50 111 2210']);
  const g = await cp('Golden Fork', 'urdu');
  ok('N12 Gulf English: short, from Pakistan, no Urdu line', /^Assalamu Alaikum,/.test(g) && /from Pakistan/.test(g) && !/[؀-ۿ]/.test(g) && g.trim().split('\n').length <= 4, g);
  await imp('SA', ['ورشة النخيل | ورشة النخيل | 4.6(25) | Auto repair shop · الرياض | Open · +966 55 000 1006'], scanClaim('ورشة النخيل'));
  const a = await cp('ورشة النخيل', 'urdu');
  ok('N13 Arabic: short, claim said softly, free steps, opt-out, no rival', /^السلام عليكم،/.test(a) && /أنا آصف من باكستان/.test(a) && /مو موثّق باسمكم/.test(a) && !/منافس/.test(a) && /مجاناً؟/.test(a) && /ما راح أراسلك/.test(a), a);
  await imp('PK', ['Faraz Dental Care | Faraz Dental Care | 5.0(42) | Dental clinic · Bank islami Street | Open 24 hours · +92 300 5550108'],
    JSON.stringify([{ labels: [], sets: [{ label: 'Number of Services', data: [{ x: 1, businessName: 'Faraz Dental Care', services: [] }] }, { label: 'Profile Features', data: [{ x: 1, businessName: 'Faraz Dental Care', features: ['Has Phone Number'] }] }] }]));
  const hs = await cp('Faraz Dental', 'urdu');
  ok('N16 the one problem is a real one (24 hours or no services), nothing else', /24 گھنٹے کھلا|سروسز/.test(hs) && hs.trim().split('\n').length <= 4, hs);
  ok('N15 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
