// 1 Dec (owner asked): ledger Sync between phone and PC through his own Apps Script (faked here), sealed with
// the Sync Password; deletes reach the other device but stay in its Recycle Bin; wrong password never
// overwrites the cloud; old daily copies can be opened and restored. Also checks the script's copy pruning.
const { chromium } = require('playwright');
const vm = require('vm'), fs = require('fs'), path = require('path');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const URL = 'https://script.google.com/macros/s/FAKE_TEST_ID_1234567/exec';
  const cloud = { current: '', copies: {}, today: '2026-12-01', posts: 0 };
  const errs = [];
  async function device(name, pass){
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
    await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await ctx.route(/script\.google\.com/, async r => {
      const u = new globalThis.URL(r.request().url());
      if(r.request().method() === 'POST'){ const body = r.request().postData() || ''; if(body.startsWith('fd1:')){ cloud.current = body; cloud.copies[cloud.today] = body; cloud.posts++; return r.fulfill({ body: 'ok' }); } return r.fulfill({ body: 'refused' }); }
      if(u.searchParams.get('list')) return r.fulfill({ body: JSON.stringify(Object.keys(cloud.copies).sort().reverse()) });
      if(u.searchParams.get('copy')) return r.fulfill({ body: cloud.copies[u.searchParams.get('copy')] || '' });
      return r.fulfill({ body: cloud.current });
    });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto(BASE + '/dukan.html'); await p.waitForTimeout(300);
    await p.click('nav button[data-v="more"]');
    await p.fill('#sUrl', URL); await p.fill('#sPass', pass); await p.fill('#sDev', name); await p.click('#sSave');
    await p.waitForTimeout(1500);
    return p;
  }
  const say = async (p, t) => { await p.click('nav button[data-v="today"]'); await p.fill('#said', t); await p.click('#go'); await p.waitForTimeout(100); await p.click('#save'); await p.waitForTimeout(2500); };
  const sync = async p => { await p.evaluate(() => window.FD.sync()); await p.waitForTimeout(1200); };
  const items = p => p.evaluate(() => window.FD.data().entries.filter(e => !e.del).map(e => e.item || e.note).sort().join(','));

  const phone = await device('Shop Phone', 'secret-pass-1');
  await say(phone, 'جوتا 500 کا تھا 600 میں بیچا');
  await say(phone, 'نعیم کے کھاتے میں بوٹ 600 کریم 150');
  ok('S1 phone sends a sealed copy to the cloud', cloud.current.startsWith('fd1:') && cloud.posts >= 1 && !cloud.current.includes('نعیم') && !Buffer.from(cloud.current.slice(4), 'base64').toString('utf8').includes('نعیم'));
  const pc = await device('PC', 'secret-pass-1');
  ok('S2 PC gets the phone\'s entries', (await items(pc)) === 'بوٹ,جوتا,کریم', await items(pc));
  await say(pc, 'نعیم نے 500 واپس کیے');
  await sync(phone);
  const bal = await phone.evaluate(() => { const D = window.FD.data(); return window.FD.balance(Object.keys(D.accounts)[0]); });
  ok('S3 payment typed on PC reaches the phone (balance 250)', bal === 250, String(bal));
  ok('S4 both devices use one customer account', (await phone.evaluate(() => Object.keys(window.FD.data().accounts).length)) === 1 && (await pc.evaluate(() => Object.keys(window.FD.data().accounts).length)) === 1);

  await phone.click('nav button[data-v="today"]');
  await phone.locator('#todayList .it').filter({ hasText: 'جوتا' }).locator('button').click(); await phone.waitForTimeout(2500);
  await sync(pc);
  ok('S5 delete on phone also hides it on PC', !(await items(pc)).includes('جوتا'));
  await pc.click('nav button[data-v="more"]'); await pc.waitForTimeout(100);
  ok('S6 PC Recycle Bin shows it, deleted on "Shop Phone"', /جوتا/.test(await pc.locator('#bin').innerText()) && /Shop Phone/.test(await pc.locator('#bin').innerText()));
  await pc.locator('#bin button').first().click(); await pc.waitForTimeout(2500);
  await sync(phone);
  ok('S7 restore on PC brings it back on the phone', (await items(phone)).includes('جوتا'));

  const before = cloud.current, postsBefore = cloud.posts;
  const thief = await device('Other', 'wrong-pass-9');
  await thief.waitForTimeout(500);
  ok('S8 wrong Sync Password: blocked, cloud not overwritten', (await thief.evaluate(() => window.FD.state())) === 'blocked' && cloud.current === before && cloud.posts === postsBefore);
  ok('S9 red banner tells why', /Sync Password does not match/.test(await thief.locator('#banners').innerText()));
  await say(thief, 'صابن 50 میں بیچا');
  ok('S10 blocked device still works offline but never uploads', cloud.current === before);

  cloud.today = '2026-12-02';
  await phone.click('nav button[data-v="today"]');
  await phone.locator('#todayList .it').filter({ hasText: 'کریم' }).locator('button').click(); await phone.waitForTimeout(2500);
  ok('S11 a new daily copy is kept, the old one stays', Object.keys(cloud.copies).length === 2 && cloud.copies['2026-12-01'] !== cloud.copies['2026-12-02']);
  await phone.click('nav button[data-v="more"]'); await phone.click('#oldList'); await phone.waitForTimeout(600);
  ok('S12 Old Copies list shows both days', /1 Dec 2026/.test(await phone.locator('#oldDates').innerText()) && /2 Dec 2026/.test(await phone.locator('#oldDates').innerText()));
  await phone.locator('#oldDates button[data-copy="2026-12-01"]').click(); await phone.waitForTimeout(800);
  const ov = await phone.locator('#old').innerText();
  ok('S13 old copy opens like the app, shows 1 missing entry', /Old Copy · 1 Dec 2026/.test(ov) && /Restore All Missing \(1\)/.test(ov) && /نعیم/.test(ov), ov.slice(0, 200));
  await phone.locator('#old button', { hasText: 'Restore All Missing' }).click(); await phone.waitForTimeout(2500);
  ok('S14 restored from the old copy', (await items(phone)).includes('کریم'));
  await sync(pc);
  ok('S15 ...and the PC gets it back too', (await items(pc)).includes('کریم'));

  // Apps Script pruning: keep last 60 days, older -> newest copy of each month only
  const code = fs.readFileSync(path.join(__dirname, '..', 'dukan-sync.gs'), 'utf8');
  const sb = {}; vm.createContext(sb); vm.runInContext(code, sb);
  const dates = ['2026-08-03', '2026-08-20', '2026-08-31', '2026-09-15', '2026-09-30', '2026-10-01', '2026-10-05', '2026-11-30'];
  const drop = vm.runInContext('pruneList_(' + JSON.stringify(dates) + ', "2026-12-01")', sb);
  ok('S16 script keeps every day for 60 days and one per month before that', JSON.stringify(drop) === JSON.stringify(['2026-08-03', '2026-08-20', '2026-09-15', '2026-10-01']), JSON.stringify(drop));
  ok('S17 no page errors', !errs.length, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
