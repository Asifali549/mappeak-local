// 26 Dec (owner asked): first messages open with true praise (their own review or stars), clinics get a "please pass this
// to Doctor Sahib" line, the claim point names a rival, and every message says why it matters (chance of showing higher).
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
  ok('N1 clinic: greets Doctor Sahib and asks staff to pass it on', /^السلام علیکم ڈاکٹر صاحب،/.test(u) && /ڈاکٹر صاحب تک پہنچا دیں/.test(u), u.slice(0, 80));
  ok('N2 short intro line', /میں گوگل بزنس پروفائل کا کام کرتا ہوں۔/.test(u) && !/کاروباروں کے گوگل/.test(u));
  ok('N3 praise from their stars, then "not as high as your work deserves"', /پورے پانچ ستارے دیے ہیں/.test(u) && /جتنا آپ کے کام کا حق ہے/.test(u));
  ok('N4 claim point names a rival who could damage the reputation', /مخالف یا حریف اسے اپنے نام کلیم کر کے/.test(u) && /ساکھ خراب/.test(u), u);
  ok('N5 says why: chance of showing higher (never a promise)', /اوپر دکھانے کا امکان کہیں بڑھ جاتا ہے/.test(u) && !/اوپر آ جائے گا|ضرور اوپر/.test(u));
  ok('N6 "this is my work" closing, QR gift, opt-out kept', /میرا یہی کام ہے، گوگل بزنس پروفائل کو پورا سیٹ کرنا/.test(u) && /کیو آر کارڈ/.test(u) && /دوبارہ پیغام نہیں کروں گا/.test(u));
  ok('N7 clinics say patients and clinic, not customers and shop', /مریض/.test(u) && /آپ کی کلینک/.test(u) && !/آپ کی دکان/.test(u));
  u = await cp('Sample Malik', 'urdu');
  ok('N8 their own review quote is the praise', /نے لکھا ہے: "The treatment was efficient and nearly painless\."، ماشاءاللہ/.test(u), u.slice(0, 300));
  u = await cp('Hira Dental', 'urdu');
  ok('N9 no reviews: an honest welcome line, no fake stars', /اچھے کلینک کی ضرورت ہے/.test(u) && !/ستارے/.test(u));
  u = await cp('Ali Hardware', 'urdu');
  ok('N10 a shop (not a clinic): no doctor lines, no praise under 4.5 stars', !/ڈاکٹر/.test(u) && !/ماشاءاللہ/.test(u) && /آپ کی دکان/.test(u));
  const e = await cp('Kiran Dental', 'pken');
  ok('N11 Pakistan English: Doctor Sahib, pass-on line, rival, ranking chance, no Urdu line', /^Assalamu Alaikum Doctor Sahib,/.test(e) && /pass this message to Doctor Sahib/.test(e) && /a rival could try to claim it/.test(e) && /chance of Google showing you higher/.test(e) && !/[؀-ۿ]/.test(e), e.slice(0, 120));
  const qx = await cp('Quote Dental', 'urdu');
  ok('N14 a quote is only text inside the message', /<script>alert\(1\)<\/script>/.test(qx));
  await imp('AE', ['Golden Fork Bistro | Golden Fork Bistro | 4.8(30) | Restaurant · Al Nahda, Sharjah | Open · +971 50 111 2210']);
  const g = await cp('Golden Fork', 'urdu');
  ok('N12 Gulf English keeps the Urdu line and gets the stars praise', /اگر آپ اردو میں بات کرنا چاہیں/.test(g) && /4\.8 stars across 30 reviews/.test(g), g.slice(0, 200));
  await imp('SA', ['ورشة النخيل | ورشة النخيل | 4.6(25) | Auto repair shop · الرياض | Open · +966 55 000 1006'], scanClaim('ورشة النخيل'));
  const a = await cp('ورشة النخيل', 'urdu');
  ok('N13 Arabic: praise, rival claim and ranking chance', /ما شاء الله/.test(a) && /منافس يطالب بها باسمه/.test(a) && /تزيد فرصة إن قوقل يطلّعكم فوق/.test(a), a.slice(0, 200));
  await imp('PK', ['Faraz Dental Care | Faraz Dental Care | 5.0(42) | Dental clinic · Bank islami Street | Open 24 hours · +92 300 5550108'],
    JSON.stringify([{ labels: [], sets: [{ label: 'Number of Services', data: [{ x: 1, businessName: 'Faraz Dental Care', services: [] }] }, { label: 'Profile Features', data: [{ x: 1, businessName: 'Faraz Dental Care', features: ['Has Phone Number'] }] }] }]));
  const hs = await cp('Faraz Dental', 'urdu');
  ok('N16 no services: named with dental examples; 42 reviews praised', /آپ کی سروسز \(روٹ کینال، دانت نکالنا، صفائی، فلنگ\) نظر نہیں آتیں/.test(hs) && /اور 42 ریویو ہیں/.test(hs), hs.slice(0, 600));
  ok('N15 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
