// 1 Dec (owner asked): Fix Daam shop ledger (dukan.html): speak or type a line, the tool understands
// sale / expense / credit given / money paid back, and keeps each customer's khata separately.
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, acceptDownloads: true });
  await ctx.clock.install({ time: new Date('2026-12-01T10:00:00+05:00') });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; let answer = true;
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => answer ? d.accept() : d.dismiss());
  await p.goto(BASE + '/dukan.html'); await p.waitForTimeout(400);
  const parse = t => p.evaluate(t => window.FD.parse(t), t);

  let r = await parse('جوتا 500 کا تھا 600 کا سیل ہوا');
  ok('D1 sale: cost 500, sold 600', r.t === 'sale' && r.item === 'جوتا' && r.cost === 500 && r.price === 600, JSON.stringify(r));
  r = await parse('جوتا پانچ سو کا تھا ساڑھے چھ سو میں بیچا');
  ok('D2 Urdu number words (پانچ سو / ساڑھے چھ سو)', r.t === 'sale' && r.cost === 500 && r.price === 650, JSON.stringify(r));
  r = await parse('چپل 900 میں بیچی جو 700 میں لی تھی');
  ok('D3 sale said price first: markers decide', r.t === 'sale' && r.price === 900 && r.cost === 700, JSON.stringify(r));
  r = await parse('نعیم کے کھاتے میں بوٹ 600 کریم 150 صابن 80 لکھ دو');
  ok('D4 credit, three items, "لکھ دو" is not the number 2', r.t === 'debt' && r.name === 'نعیم' && r.rows.length === 3 && r.rows[1].item === 'کریم' && r.rows[2].amt === 80, JSON.stringify(r));
  r = await parse('عون نے ڈیڑھ ہزار قرض لیا');
  ok('D5 cash loan: عون 1500', r.t === 'debt' && r.name === 'عون' && r.rows[0].amt === 1500 && r.rows[0].item === 'نقد قرض', JSON.stringify(r));
  r = await parse('نعیم نے 500 واپس کیے');
  ok('D6 money paid back', r.t === 'pay' && r.name === 'نعیم' && r.amt === 500, JSON.stringify(r));
  r = await parse('بجلی کا بل 2000 خرچہ');
  ok('D7 expense', r.t === 'exp' && r.amt === 2000 && /بجلی/.test(r.note), JSON.stringify(r));
  r = await parse('۳ صابن 80 کے 120 میں بیچے');
  ok('D8 quantity + Urdu digits', r.t === 'sale' && r.qty === 3 && r.cost === 80 && r.price === 120, JSON.stringify(r));

  const say = async t => { await p.fill('#said', t); await p.click('#go'); await p.waitForTimeout(150); };
  await say('جوتا 500 کا تھا 600 کا سیل ہوا'); await p.click('#save'); await p.waitForTimeout(200);
  const txt = async s => (await p.locator(s).innerText());
  ok('D9 saved sale shows today: profit 100', /100/.test(await txt('#todayTiles')) && /جوتا/.test(await txt('#todayList')));
  await say('جوتا 650 میں بیچا'); 
  ok('D10 rate remembered: only sale price spoken, cost 500 filled in', (await p.inputValue('#form input[data-k="cost"]')) === '500');
  await p.click('#cancel');
  await say('نعیم کے کھاتے میں بوٹ 600 کریم 150 لکھ دو'); await p.click('#save'); await p.waitForTimeout(200);
  await say('نعیم بھائی کے کھاتے میں صابن 80'); 
  ok('D11 "نعیم بھائی" goes to the same khata', (await p.locator('#form select[data-k="acc"] option:checked').innerText()) === 'نعیم');
  await p.click('#save'); await p.waitForTimeout(200);
  await say('نعیم نے 500 واپس کیے'); await p.click('#save'); await p.waitForTimeout(200);
  const d = await p.evaluate(() => { const D = window.FD.data(); const id = Object.keys(D.accounts)[0]; return { n: Object.keys(D.accounts).length, bal: window.FD.balance(id), id }; });
  ok('D12 one khata, balance 600+150+80-500 = 330', d.n === 1 && d.bal === 330, JSON.stringify(d));
  await p.click('nav button[data-v="khata"]'); await p.waitForTimeout(150);
  await p.locator('#accs .acc').first().click(); await p.waitForTimeout(150);
  const kv = await txt('#accView');
  ok('D13 khata page lists items with dates and running balance', /بوٹ/.test(kv) && /کریم/.test(kv) && /صابن/.test(kv) && /وصول/.test(kv) && /1 دسمبر 2026/.test(kv) && /330/.test(kv));
  await p.fill('#accView input[type="tel"]', '0300 1234567'); await p.locator('#accView input[type="tel"]').dispatchEvent('change');
  const href = await p.evaluate(() => { const a = [...document.querySelectorAll('#accView a')].find(x => /wa\.me/.test(x.href)); a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return a.href; });
  ok('D14 WhatsApp link: 03.. becomes 923.., text has the balance', /^https:\/\/wa\.me\/923001234567\?text=/.test(href) && decodeURIComponent(href).includes('330'), href.slice(0, 60));
  await p.click('text=گاہک کو دکھائیں'); await p.waitForTimeout(100);
  ok('D15 customer view opens big with total', await p.locator('#show.on').count() === 1 && /330/.test(await txt('#show')));
  await p.click('#show button');

  await say('بوٹ 600 دکھاؤ'); await p.click('#cancel');
  await say('<img src=x onerror="window.__x=1"> نے 100 قرض لیا'); await p.click('#save'); await p.waitForTimeout(200);
  await p.click('nav button[data-v="khata"]'); await p.waitForTimeout(150);
  ok('D16 a name with HTML stays text, nothing runs', !(await p.evaluate(() => window.__x)) && (await p.locator('#accs img').count()) === 0);

  await say('بجلی کا بل 200 خرچہ'); await p.click('#save'); await p.waitForTimeout(150);
  await p.click('nav button[data-v="today"]');
  ok('D17 today net = sale profit 100 + credit items w/o cost 0 - expense 200 = -100', /-100/.test(await txt('#todayTiles')));
  answer = true; await p.locator('#todayList .it').filter({ hasText: 'بجلی' }).locator('button').click(); await p.waitForTimeout(150);
  ok('D18 delete an entry, net back to 100', !/بجلی/.test(await txt('#todayList')));
  await p.click('#toastUndo'); await p.waitForTimeout(150);
  ok('D19 undo brings it back', /بجلی/.test(await txt('#todayList')));

  await p.click('nav button[data-v="more"]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exp')]);
  const fs = require('fs'); const file = await dl.path(); const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok('D20 backup file has all entries', json.entries.length === await p.evaluate(() => window.FD.data().entries.length));
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  await p.click('nav button[data-v="more"]');
  await p.setInputFiles('#imp', file); await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ n: window.FD.data().entries.length, acc: Object.keys(window.FD.data().accounts).length }));
  ok('D21 restore from the backup file', after.n === json.entries.length && after.acc === 2, JSON.stringify(after));
  await p.setInputFiles('#imp', file); await p.waitForTimeout(400);
  ok('D22 restoring twice adds no copies', (await p.evaluate(() => window.FD.data().entries.length)) === json.entries.length);
  await p.evaluate(() => localStorage.setItem('fd_data', '{"entries":[{"t":"debt","d":"bad"},{"t":"evil","d":"2026-12-01"}],"accounts":{"x":{"name":"<b>"}}}'));
  await p.reload(); await p.waitForTimeout(300);
  ok('D23 damaged saved data is dropped, page still works', (await p.evaluate(() => window.FD.data().entries.length)) === 0 && !errs.length, errs.join('|'));
  ok('D24 no page errors', !errs.length, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
