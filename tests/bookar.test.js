// 26 Dec (owner asked): reply book gets "video verification rejected" and "claim it yourself", and Arabic text for
// Arabic-named Gulf clients (the Manager steps too). Gulf clients see Arabic one tap away.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const now = Date.now();
  const follows = [
    { id: 'j', n: 'النجمة لصيانة السيارات', c: 'SA', phone: '+966500001111', at: now - 3e8, state: 'replied', next: now },
    { id: 'r', n: 'Al Nakheel Workshop', c: 'SA', phone: '+966500001006', at: now - 3e8, state: 'replied', next: now },
    { id: 'k', n: 'Kiran Dental Surgery', c: 'PK', phone: '+923005550105', at: now - 3e8, state: 'replied', next: now }
  ];
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await ctx.addInitScript(f => { if (!localStorage.getItem('mp_follow')) localStorage.setItem('mp_follow', f); }, JSON.stringify(follows));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(600);
  await p.evaluate(() => { document.getElementById('pipeBox').open = true; });
  const card = name => p.locator('#pipeList .lead').filter({ has: p.locator('.name', { hasText: name }) });
  const open = async (name, key) => { const c = card(name); if (!(await c.locator('[data-a="bookbox"] [data-k]').count())) await c.locator('[data-a="book"]').click(); await c.locator('[data-k="' + key + '"]').click(); return c; };
  let c = await open('النجمة', 'video'); let t = await c.locator('.bookpre').first().textContent();
  ok('K1 Arabic-named Saudi client: video-rejected text in Arabic first, with all three requirements', /فيديو التحقق ما انقبل/.test(t) && /لوحة الشارع/.test(t) && /اللوحة الثابتة/.test(t) && /افتح الباب أو الشتر/.test(t) && /بدون قص/.test(t), t.slice(0, 80));
  ok('K2 copy button says Arabic; Urdu and English one tap away', (await c.locator('button', { hasText: 'عربی کاپی کریں' }).count()) === 1 && (await c.locator('button', { hasText: 'اردو میں دیکھیں' }).count()) === 1 && (await c.locator('button', { hasText: 'English میں دیکھیں' }).count()) === 1);
  await c.locator('button', { hasText: 'عربی کاپی کریں' }).click(); await p.waitForTimeout(200);
  ok('K3 copied exactly', (await p.evaluate(() => navigator.clipboard.readText())) === t);
  c = await open('النجمة', 'start'); t = await c.locator('.bookpre').first().textContent();
  ok('K4 Manager steps in Arabic with the MapPeak Gmail and no password', /mappeak\.local@gmail\.com/.test(t) && /كلمة سر/.test(t) && /People and access/.test(t));
  c = await open('Al Nakheel', 'claimdiy'); t = await c.locator('.bookpre').first().textContent();
  ok('K5 English-named Saudi client: English first for "claim it yourself", Arabic one tap away', /^Hi/.test(t) && /Claim this business/.test(t) && /Manager/.test(t) && (await c.locator('button', { hasText: 'عربی میں دیکھیں' }).count()) === 1, t.slice(0, 60));
  c = await open('Kiran Dental', 'video'); t = await c.locator('.bookpre').first().textContent();
  ok('K6 Pakistan client: Urdu first, no Arabic option', /تصدیق والی ویڈیو قبول نہیں کی/.test(t) && (await c.locator('button', { hasText: 'عربی' }).count()) === 0);
  await p.evaluate(() => { document.getElementById('bookBox').open = true; }); await p.waitForTimeout(200);
  await p.click('#bookAll [data-k="video"]'); await p.waitForTimeout(200);
  ok('K7 general book shows Urdu, English and Arabic with placeholders', (await p.$$('#bookAll .bookpre')).length === 3 && /\[الاسم\]/.test(await p.locator('#bookAll .bookpre').nth(2).textContent()));
  ok('K8 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
