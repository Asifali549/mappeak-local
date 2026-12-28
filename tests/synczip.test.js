// 28 Dec (owner found): a search on the PC never reached the phone ("Sync ادھوری رہی"). The lead list had grown past what
// the Google sheet keeps in one cell, so the script cut it. Now values are gzipped before sealing ("enc2:") and long ones are
// stored in parts ("enc2p:<n>" + "<key>~1".."<key>~n"). This fake script cuts every value longer than LIMIT, like a sheet cell.
const { chromium } = require('playwright');
const SYNC = 'https://script.google.com/macros/s/TEST/exec';
const PASS = 'test-pass-1234', LIMIT = 50000;
const words = 'clinic road chowk near bank plaza main city block market hospital street opposite school colony town garden'.split(' ');
let seed = 7; const rnd = n => { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * n); };
const phrase = n => { let s = []; for (let i = 0; i < n; i++) s.push(words[rnd(words.length)] + rnd(999)); return s.join(' '); };
function richLeads(n){ const a = []; for (let i = 0; i < n; i++) a.push({ id: 'pc' + i, name: 'Made Up Hospital ' + phrase(2), country: 'PK', address: phrase(8), phone: '+92 300 0' + String(100000 + i),
  issues: [{ k: 'reviews10', w: 10 }, { k: 'noWebsite', w: 5 }], manual: {}, reviews: rnd(40), rating: 4, no: i + 1, ut: 1, quote: phrase(14), cats: ['Hospital', 'Clinic ' + rnd(99)],
  bad: [{ r: 1, t: 1790000000 + i, x: phrase(25), a: 'Someone ' + rnd(99), u: '' }] }); return a; }
async function legacySeal(k, plain){   // what the old app version (enc1, no gzip) wrote, made with the same key rules
  const c = globalThis.crypto.subtle, enc = new TextEncoder();
  const base = await c.importKey('raw', enc.encode(PASS), 'PBKDF2', false, ['deriveKey']);
  const key = await c.deriveKey({ name: 'PBKDF2', salt: enc.encode('mappeak-sync|' + SYNC), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await c.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(k) }, key, enc.encode(plain)));
  return 'enc1:' + Buffer.from(iv).toString('base64') + ':' + Buffer.from(ct).toString('base64');
}
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const errs = [];
  async function device(cloudRef, limit, seedLeads, pass){
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
    if (seedLeads) await ctx.addInitScript(v => { if (!localStorage.getItem('mp_leads')) localStorage.setItem('mp_leads', v); }, JSON.stringify({ trade: 'hospital', leads: seedLeads, noMax: seedLeads.length }));
    await ctx.route(/^https?:\/\/(?!localhost)/, async r => {
      const u = r.request().url(), m = r.request().method(); const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
      if (u.startsWith(SYNC)) {
        if (m === 'POST') { const body = JSON.parse(r.request().postData()); const kept = {}; for (const k in body) kept[k] = { v: String(body[k].v).slice(0, limit), t: body[k].t }; cloudRef.c = kept; return j({ ok: 1 }); }
        return j(cloudRef.c);
      }
      return r.abort();
    });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(BASE + '/finder.html'); await p.waitForTimeout(600);
    await p.evaluate(a => { document.getElementById('setBox').open = true; document.getElementById('apiKey').value = 'AIzaTEST'; document.getElementById('syncUrl').value = a[0]; document.getElementById('syncPass').value = a[1]; }, [SYNC, pass]);
    await p.click('#saveSet'); await p.waitForTimeout(9000);
    return p;
  }
  const state = p => p.evaluate(() => document.getElementById('syncState').textContent);
  const leadIds = p => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('mp_leads')).leads.map(l => l.id); } catch (e) { return []; } });

  const cloud = { c: { mp_hideNames: { v: await legacySeal('mp_hideNames', JSON.stringify(['Legacy Shop'])), t: Date.now() - 60000 } } };
  const leads = richLeads(300);
  const rawSize = JSON.stringify({ trade: 'hospital', leads }).length;
  const pc = await device(cloud, LIMIT, leads, PASS);
  const s1 = await state(pc);
  ok('Z1 PC: the big list syncs fully (no "ادھوری")', /Sync ہو گیا/.test(s1) && !/ادھوری/.test(s1), s1.slice(0, 80) + ' | raw list ' + rawSize + ' chars');
  const vals = Object.keys(cloud.c).map(k => [k, String(cloud.c[k].v)]);
  const lv = String((cloud.c.mp_leads || {}).v || '');
  ok('Z2 cloud: every value fits the cell, lead list is gzipped and in parts', vals.every(x => x[1].length <= 8000) && /^enc2p?:/.test(lv) && vals.filter(x => !/~\d+$/.test(x[0])).every(x => /^enc[12]p?:/.test(x[1])), lv.slice(0, 9) + ', ' + vals.length + ' cells, biggest ' + Math.max(...vals.map(x => x[1].length)));
  const hid = await pc.evaluate(() => localStorage.getItem('mp_hideNames'));
  ok('Z3 a value written by the old version (enc1) is still read', /Legacy Shop/.test(hid || ''), hid);

  const phone = await device(cloud, LIMIT, null, PASS);
  const ids = await leadIds(phone);
  ok('Z4 phone: the PC search arrives (300 leads)', ids.length === 300 && ids.includes('pc0') && ids.includes('pc299'), ids.length);
  await phone.evaluate(() => { document.getElementById('impBox').open = true; });
  const lines = []; for (let i = 1; i <= 5; i++) lines.push('Phone Clinic ' + i + ' | Phone Clinic ' + i + ' | 5.0(' + i + ') | Hospital · Main Road | Open · +92 300 88800' + (10 + i));
  await phone.fill('#impTown', 'Test Town'); await phone.fill('#impMaps', lines.join('\n')); await phone.click('#impGo');
  await phone.waitForTimeout(12000);
  await pc.click('#syncNow'); await pc.waitForTimeout(9000);
  const pcIds = await leadIds(pc);
  ok('Z5 PC: the phone search arrives back', pcIds.filter(x => /^imp_/.test(x)).length === 5, pcIds.filter(x => /^imp_/.test(x)).length + ' pasted leads on PC');
  ok('Z6 phone sync message is clean', /Sync ہو گیا/.test(await state(phone)), (await state(phone)).slice(0, 60));

  const before = JSON.stringify(cloud.c);
  const wrong = await device(cloud, LIMIT, richLeads(3), 'wrong-pass-999');
  ok('Z7 a wrong password never overwrites the cloud', JSON.stringify(cloud.c) === before && /پاس ورڈ/.test(await state(wrong)), (await state(wrong)).slice(0, 60));

  const cloud2 = { c: {} };
  const small = await device(cloud2, 3000, richLeads(300), PASS);   // a script that keeps even less: the message must say which part
  const s8 = await state(small);
  ok('Z8 if a part is still cut, the message names it', /ادھوری/.test(s8) && /لیڈ کی لسٹ/.test(s8), s8.slice(0, 120));
  ok('Z9 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
