// 28 Dec (owner asked, after the Gemini / ChatGPT / Grok reviews): every first message is short. One problem, said softly,
// the offer "a screenshot and the free steps to fix it", the opt-out. Urdu (Pakistan, Urdu-speaking Gulf), English, Arabic.
// Unclaimed + low rating, and unclaimed + a second page on the same number, are said together in one line.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(500);
  await p.evaluate(() => { document.getElementById('setBox').open = true; document.getElementById('myAddr').value = 'Chah Farida, Jampur, Pakistan'; });
  await p.click('#saveSet'); await p.waitForTimeout(200);
  await p.evaluate(() => { document.getElementById('impBox').open = true; const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const imp = async (c, lines, scan) => { await p.selectOption('#country', c); await p.fill('#impTown', 'Test Town'); await p.fill('#impMaps', lines.join('\n')); await p.fill('#impScan', scan || ''); await p.click('#impGo'); await p.waitForTimeout(400); };
  const card = n => p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: n }) }).first();
  const cp = async (n, a) => { await card(n).locator('[data-a="' + a + '"]').click(); await p.waitForTimeout(150); return p.evaluate(() => navigator.clipboard.readText()); };
  const claim = names => JSON.stringify([{ labels: [], sets: [{ label: 'Profile Features', data: names.map((n, i) => ({ x: i + 1, businessName: n, features: ['Has Phone Number', 'Allowed to Claim'] })) }] }]);
  await imp('PK', [
    'Made Up Care Hospital | Made Up Care Hospital | 2.4(14) | Hospital · Main Rd | Open · +92 300 4440001',
    'Made Up Twin Hospital | Made Up Twin Hospital | 5.0(1) | Private hospital · Rd | Open · +92 300 4440002',
    'Made Up Twin Children Hospital | Made Up Twin Children Hospital | 3.0(1) | Private hospital · Rd | Open · +92 300 4440002',
    'Made Up Shoe House | Made Up Shoe House | 3.5(6) | Shoe store · Bazar | Open · +92 300 4440003'
  ], claim(['Made Up Care Hospital', 'Made Up Twin Hospital', 'Made Up Twin Children Hospital']));
  const h = await cp('Made Up Care Hospital', 'urdu');
  const L = h.trim().split('\n');
  ok('T1 Urdu: four lines, Doctor Sahib / Management, "from Jampur"', L.length === 4 && /^السلام علیکم ڈاکٹر صاحب \/ انتظامیہ،$/.test(L[0]) && /^میں جام پور سے آصف ہوں۔/.test(L[1]), L.slice(0, 2).join(' | '));
  ok('T2 unclaimed + low rating said together, softly', /ریٹنگ پانچ میں سے 2\.4 دکھ رہی ہے/.test(h) && /کلیم نہ ہونے کی وجہ سے آپ ان ریویو کا جواب بھی نہیں دے سکتے/.test(h) && !/حریف|مخالف|ساکھ/.test(h), L[1]);
  ok('T3 offer and opt-out lines exactly as agreed', L[2] === 'اجازت ہو تو آپ کی گوگل بزنس پروفائل کی رپورٹ اور اسے ٹھیک کرنے کا طریقہ مفت بھیج دوں؟' && L[3] === 'اگر ضرورت نہیں تو بتا دیں، دوبارہ پیغام نہیں کروں گا۔');
  const tw = await cp('Made Up Twin Hospital', 'urdu');
  ok('T4 unclaimed + second page on the same number: both in one line', /ایک اور پروفائل بھی بنی ہے \("Made Up Twin Children Hospital"\)/.test(tw) && /کلیم نہیں ہوئی/.test(tw), tw.split('\n')[1]);
  const sh = await cp('Made Up Shoe House', 'urdu');
  ok('T5 a shop: plain greeting, customers, the low rating line', /^السلام علیکم،\n/.test(sh) && /نیا گاہک فیصلہ انہی ریویو/.test(sh) && !/مریض|ڈاکٹر/.test(sh), sh.split('\n')[1]);
  const en = await cp('Made Up Care Hospital', 'pken');
  ok('T6 Pakistan English: short, "from Jampur", no Urdu', /^Assalamu Alaikum Doctor Sahib \/ Management,\nI'm Asif from Jampur\./.test(en) && en.trim().split('\n').length === 4 && !/[؀-ۿ]/.test(en), en.split('\n')[1]);
  await imp('SA', ['ورشة التجربة | ورشة التجربة | 3.2(9) | Auto repair shop · الرياض | Open · +966 55 000 9001', 'Made Up Garage | Made Up Garage | 4.6(20) | Auto repair shop · Riyadh | Open · +966 55 000 9002'], claim(['ورشة التجربة']));
  const ar = await cp('ورشة التجربة', 'urdu');
  ok('T7 Arabic: short, unclaimed + rating together, free steps, opt-out, no Latin words', ar.trim().split('\n').length === 4 && /أنا آصف من باكستان/.test(ar) && /3\.2 من 5/.test(ar) && /مو موثّق باسمكم/.test(ar) && /مجاناً؟/.test(ar) && !/[A-Za-z]{3,}/.test(ar), ar.split('\n')[1]);
  const ge = await cp('Made Up Garage', 'urdu');
  ok('T8 Gulf English: "from Pakistan", four lines, never "Jampur"', /I'm Asif from Pakistan\./.test(ge) && ge.trim().split('\n').length === 4 && !/Jampur/.test(ge), ge.split('\n')[1]);
  const wa = await card('Made Up Shoe House').locator('[data-a="wa"]').getAttribute('href').catch(() => '');
  ok('T9 the WhatsApp button carries the same short text', !wa || decodeURIComponent(wa).indexOf('دوبارہ پیغام نہیں کروں گا') >= 0, (wa || '').slice(0, 60));
  ok('T10 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
