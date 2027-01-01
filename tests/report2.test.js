// 1 Jan 2027 (owner asked): the picture report speaks like the short message. Each problem shows the loss it causes
// ("نقصان: ..."), clinics say patients, 0 reviews says "not a single review", the unclaimed loss names photos too,
// pasted-lead signals (plus-code address, duplicate profile, 24 hours, no services) appear, at most 5 problems,
// no website upsell, a short next-step line. The first message's unclaimed line also names photos.
// And: a hand answer given on one device is not lost when Sync picks the other device's copy.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const clinic = { id: 'tst_1', no: 1, name: 'Made Up Dental Care', address: '38WM+FCQ, Test Town', reviews: 0, rating: null, cat: 'Dentist',
    issues: ['reviews10', 'noRating', 'noWebsite'], manual: { unclaimed: 'yes' }, imp: 1, country: 'PK' };
  const many = Object.assign({}, clinic, { id: 'tst_3', no: 3, name: 'Made Up Many Clinic', issues: ['reviews10', 'noRating', 'noWebsite', 'noHours', 'fewPhotos', 'noReplies', 'noPosts'], dupNames: ['Made Up Twin'], h24: true, svc: 0 });
  const hosp = { id: 'tst_4', no: 4, name: 'Made Up City Hospital', address: 'Main Road, Test Town', reviews: 1, rating: 5, cat: 'Hospital', phone: '0300 0000004', intl: '+92 300 0000004', h24: true,
    issues: ['reviews10', 'noWebsite', 'noPhone', 'noHours'], manual: { unclaimed: 'yes' }, imp: 1, country: 'PK' };
  const shop = { id: 'tst_2', no: 2, name: 'Made Up Shoe House', address: 'Main Bazar, Test Town', reviews: 4, rating: 4.2, cat: 'Shoe store', issues: ['reviews10', 'noHours'], manual: {}, country: 'PK' };
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.addInitScript(v => {
    if (!localStorage.getItem('mp_leads')) localStorage.setItem('mp_leads', v);
    const f = CanvasRenderingContext2D.prototype.fillText; window.__T = [];
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { window.__T.push(String(t)); return f.apply(this, arguments); };
  }, JSON.stringify({ trade: 'dentist', leads: [clinic, shop, many, hosp], noMax: 4 }));
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(600);
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  await p.selectOption('#country', 'PK'); await p.waitForTimeout(300);
  const more = p.locator('text=باقی بھی دکھائیں'); if (await more.count()) { await more.first().click(); await p.waitForTimeout(200); }
  const card = n => p.locator('#results .lead').filter({ has: p.locator('.name', { hasText: n }) }).first();
  const texts = async (n, lang) => {
    await p.evaluate(() => { document.querySelectorAll('.ov').forEach(o => o.remove()); });
    await card(n).locator('[data-a="img"]').evaluate(e => e.click()); await p.waitForTimeout(900);
    if (lang) { await p.evaluate(() => { window.__T = []; }); await p.locator('.ov [data-l="' + lang + '"]').click(); await p.waitForTimeout(700); }
    const t = await p.evaluate(() => { const x = window.__T.join(' '); window.__T = []; return x; });
    await p.waitForTimeout(300); await p.evaluate(() => { document.querySelectorAll('.ov').forEach(o => o.remove()); });
    return t;
  };
  await p.evaluate(() => { window.__T = []; });
  const ur = await texts('Made Up Dental Care');
  ok('R1 unclaimed first, with its loss naming photos', /پروفائل ابھی آپ کے نام پر کلیم نہیں ہوئی/.test(ur) && /نقصان: آپ نہ ریویو کا جواب دے سکتے ہیں، نہ اپنا نمبر یا اوقات ٹھیک کر سکتے ہیں، نہ اپنی طرف سے تصویریں لگا سکتے ہیں/.test(ur));
  ok('R2 zero reviews: "ایک بھی ریویو نہیں", not "دس سے کم"', /ایک بھی ریویو نہیں/.test(ur) && !/دس سے کم ریویو/.test(ur));
  ok('R3 clinic says patients, never customers', /مریض/.test(ur) && !/گاہک/.test(ur.replace(/مقابلے والے/g, '')));
  ok('R4 plus-code address shown as a problem', /پتے میں گلی یا سڑک کا نام نہیں، صرف ایک کوڈ ہے/.test(ur));
  ok('R5 no website upsell, short next step', !/ایک صفحے کی ویب سائٹ/.test(ur) && /اجازت ہو تو یہ سب میں آپ کے لیے گوگل کے اصولوں کے مطابق ٹھیک کر دوں/.test(ur));
  const mu = await texts('Made Up Many Clinic');
  const nums = mu.split(' ').filter(t => /^[1-9]$/.test(t));
  ok('R6 at most 5 problems listed, no "more in the full report" line (there is no full report)', nums.indexOf('5') >= 0 && !/مزید \d+ خامیاں|مکمل رپورٹ/.test(mu), nums.join(','));
  ok('R7 duplicate profile is in the top 5', /اسی نمبر سے گوگل پر ایک اور پروفائل بھی بنی ہے/.test(mu));
  const ar = await texts('Made Up Dental Care', 'ar');
  ok('R8 Arabic: unclaimed loss names photos, zero reviews, plus code', /الخسارة: ما تقدرون تردّون على التقييمات، ولا تعدّلون رقمكم أو أوقاتكم، ولا تضيفون صوركم بأنفسكم/.test(ar) && /ما فيه ولا تقييم واحد/.test(ar) && /العنوان فيه رمز فقط/.test(ar));
  const en = await texts('Made Up Dental Care', 'en');
  ok('R9 English: cost lines, patients, photos', /Cost: You can't reply to reviews, fix your number or hours, or add your own photos\./.test(en) && /Patients usually skip a business with no reviews/.test(en) && !/one-page website/.test(en));
  const sh = await texts('Made Up Shoe House');
  ok('R10 a shop: customers, "دس سے کم ریویو", hours loss', /دس سے کم ریویو/.test(sh) && /نقصان: گاہک کو پتہ نہیں چلتا کہ آپ کب ملیں گے/.test(sh) && !/مریض/.test(sh));
  const hs = await texts('Made Up City Hospital');
  ok('R14 a known phone never shows "no phone"; "open 24 hours" never shows "no hours" but the 24-hour check', !/فون نمبر نہیں/.test(hs) && !/اوقات درج نہیں/.test(hs) && /24 گھنٹے کھلا/.test(hs));
  await p.evaluate(() => { document.getElementById('impBox').open = true; });
  await p.fill('#impTown', 'Test Town'); await p.fill('#impMaps', 'Made Up Repaste Clinic | Made Up Repaste Clinic | 4.0(2) | Dental clinic · Main Road | +92 300 0000005'); await p.fill('#impScan', ''); await p.evaluate(() => document.getElementById('impGo').click()); await p.waitForTimeout(500);
  await p.fill('#impMaps', 'Made Up Repaste Clinic | Made Up Repaste Clinic | 4.5(7) | Dental clinic · Main Road | Open 24 hours · +92 300 0000005'); await p.evaluate(() => document.getElementById('impGo').click()); await p.waitForTimeout(500);
  const rp = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_leads')).leads.filter(l => l.name === 'Made Up Repaste Clinic'));
  ok('R15 pasting the same business again refreshes rating, hours and issues (one card)', rp.length === 1 && rp[0].reviews === 7 && rp[0].rating === 4.5 && rp[0].issues.indexOf('noHours') < 0, JSON.stringify(rp.map(l => [l.phone, l.reviews, l.issues])));
  { const mo = p.locator('text=باقی بھی دکھائیں'); if (await mo.count()) { await mo.first().evaluate(e => e.click()); await p.waitForTimeout(300); } }
  const cpy = async (n, a) => { await p.evaluate(() => { document.querySelectorAll('.ov').forEach(o => o.remove()); }); await card(n).locator('[data-a="' + a + '"]').evaluate(e => e.click()); await p.waitForTimeout(200); return p.evaluate(() => navigator.clipboard.readText()); };
  const mUr = await cpy('Made Up Dental Care', 'urdu'), mEn = await cpy('Made Up Dental Care', 'pken');
  ok('R11 first message unclaimed line names photos (Urdu, English)', /نہ اپنی طرف سے تصویریں لگا سکتے ہیں/.test(mUr) && /or add your own photos/.test(mEn), mUr.split('\n')[1]);
  // R12: Sync keeps a hand answer from this device when the cloud copy of the lead is newer
  const SYNC = 'https://script.google.com/macros/s/TEST/exec';
  const c2 = await b.newContext({ viewport: { width: 400, height: 900 } });
  await c2.addInitScript(v => { if (!localStorage.getItem('mp_leads')) localStorage.setItem('mp_leads', v); }, JSON.stringify({ trade: 'dentist', leads: [Object.assign({}, clinic, { manual: { unclaimed: 'yes' }, ut: 100 })], noMax: 1 }));
  let cloud = { mp_leads: { v: JSON.stringify({ trade: 'dentist', leads: [Object.assign({}, clinic, { manual: {}, ut: 200, sent: true })], noMax: 1 }), t: Date.now() + 60000 } };
  await c2.route(/^https?:\/\/(?!localhost)/, async r => {
    const u = r.request().url(), m = r.request().method(); const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (u.startsWith(SYNC)) { if (m === 'POST') { cloud = JSON.parse(r.request().postData()); return j({ ok: 1 }); } return j(cloud); }
    return r.abort();
  });
  const p2 = await c2.newPage(); p2.on('pageerror', e => errs.push(e.message)); p2.on('dialog', d => d.accept());
  await p2.goto(BASE + '/finder.html'); await p2.waitForTimeout(600);
  await p2.evaluate(s => { document.getElementById('setBox').open = true; document.getElementById('apiKey').value = 'AIzaTEST'; document.getElementById('syncUrl').value = s; }, SYNC);
  await p2.click('#saveSet'); await p2.waitForTimeout(6000);
  const got = await p2.evaluate(() => JSON.parse(localStorage.getItem('mp_leads')).leads.find(l => l.id === 'tst_1'));
  ok('R12 Sync keeps a claim answer given on the other device', got && got.manual && got.manual.unclaimed === 'yes' && got.sent === true, JSON.stringify(got && { m: got.manual, s: got.sent }));
  ok('R13 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
