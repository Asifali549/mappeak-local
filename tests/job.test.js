// 26 Dec (owner asked): a job checklist inside quoted / paid client cards, saved per card and across reopening,
// and a before/after picture made from what he writes (download name safe, text never becomes page code).
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const now = Date.now();
  const follows = [
    { id: 'j', n: 'النجمة لصيانة السيارات', c: 'SA', phone: '+966500001111', at: now - 3e8, state: 'quoted', next: now + 864e5, la: now - 1000 },
    { id: 'w', n: 'Sample Yanbu <img src=x onerror=alert(1)>', c: 'SA', phone: '+966500000001', at: now - 3e8, state: 'won', la: now - 1000, wat: now - 1000, amt: '99 SAR' },
    { id: 'r', n: 'Just Replied', c: 'PK', phone: '+923000000001', at: now - 3e8, state: 'replied', next: now, la: now - 1000 }
  ];
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, acceptDownloads: true });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await ctx.addInitScript(f => { if (!localStorage.getItem('mp_follow')) localStorage.setItem('mp_follow', f); }, JSON.stringify(follows));
  const p = await ctx.newPage(); const errs = []; let alerted = false;
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { if (d.type() === 'alert') alerted = true; d.accept(); });
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(600);
  await p.evaluate(() => { document.getElementById('pipeBox').open = true; });
  const card = name => p.locator('#pipeList .lead').filter({ has: p.locator('.name', { hasText: name }) }).first();
  ok('J1 checklist on quoted and paid cards, not on a fresh reply', (await card('النجمة').locator('[data-a="job"]').count()) === 1 && (await card('Sample Yanbu').locator('[data-a="job"]').count()) === 1 && (await card('Just Replied').locator('[data-a="job"]').count()) === 0);
  await card('النجمة').locator('[data-a="job"] summary').click();
  ok('J2 fourteen steps, none ticked', (await card('النجمة').locator('input[data-j]').count()) === 14 && /0\/14/.test(await card('النجمة').locator('summary').first().textContent()));
  await card('النجمة').locator('input[data-j="before"]').check(); await p.waitForTimeout(200);
  await card('النجمة').locator('input[data-j="mgr"]').check(); await p.waitForTimeout(200);
  let j = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_follow')).find(f => f.id === 'j'));
  ok('J3 ticks are saved with their time, the box stays open', j.chk && j.chk.before > 0 && j.chk.mgr > 0 && /2\/14/.test(await card('النجمة').locator('[data-a="job"] summary').textContent()) && await card('النجمة').locator('[data-a="job"]').evaluate(e => e.open));
  await card('النجمة').locator('input[data-j="mgr"]').uncheck(); await p.waitForTimeout(200);
  j = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_follow')).find(f => f.id === 'j'));
  ok('J4 untick removes it', j.chk && !j.chk.mgr && j.chk.before > 0);
  await card('النجمة').locator('textarea[data-a="bef"]').fill('Category: only Auto repair shop\nلا يوجد وصف\nNot in top 60 for "كهرباء سيارات جدة"');
  await card('النجمة').locator('textarea[data-a="aft"]').fill('Categories: Auto electrical + Auto AC repair\nوصف كامل');
  await card('النجمة').locator('[data-a="ba"]').click(); await p.waitForTimeout(800); 
  await p.waitForSelector('.ov img', { timeout: 8000 }).catch(() => {}); const img = await p.locator('.ov img').count();
  const dl = p.waitForEvent('download'); await p.locator('.ov a[download]').click(); const d = await dl;
  ok('J5 before/after picture made, with a safe file name', img === 1 && d.suggestedFilename() === 'Before_After_client.png', img + ' ' + d.suggestedFilename());
  j = await p.evaluate(() => JSON.parse(localStorage.getItem('mp_follow')).find(f => f.id === 'j'));
  ok('J6 the before/after text is saved on the card', /only Auto repair shop/.test(j.bef) && /Auto AC repair/.test(j.aft));
  await p.click('.ov [data-a="close"]');
  await card('Sample Yanbu').locator('[data-a="job"] summary').click(); await card('Sample Yanbu').locator('[data-a="ba"]').click(); await p.waitForTimeout(300);
  ok('J7 nothing written: a clear message, no picture', (await p.locator('.ov').count()) === 0);
  await p.reload(); await p.waitForTimeout(600); await p.evaluate(() => { document.getElementById('pipeBox').open = true; });
  ok('J8 after reopening: ticks and text still there', /1\/14/.test(await card('النجمة').locator('[data-a="job"] summary').textContent()) && /only Auto repair shop/.test(await card('النجمة').locator('textarea[data-a="bef"]').inputValue()));
  ok('J9 a name with page code stays text', !alerted && (await p.locator('#pipeList img[src="x"]').count()) === 0);
  ok('J10 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
