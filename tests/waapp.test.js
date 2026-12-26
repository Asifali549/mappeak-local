// 26 Dec (owner asked): on Android the WhatsApp buttons open WhatsApp Business itself (intent link), not Chrome first;
// a "نمبر کاپی کریں" button copies the number. On a PC the old wa.me links stay (tests/watext.test.js).
const { chromium } = require('playwright');
(async () => {
  const BASE = process.env.BASE || 'http://localhost:8765';
  const b = await chromium.launch(); const res = []; const ok = (n, c, d = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' (' + d + ')' : ''));
  const recent = [{ publishTime: new Date(Date.now() - 20 * 864e5).toISOString(), rating: 5 }];
  const P = (id, name, intl, addr) => ({ id, displayName: { text: name }, formattedAddress: addr, rating: 3.9, userRatingCount: 12, websiteUri: '',
    nationalPhoneNumber: '0300 1234567', internationalPhoneNumber: intl, primaryType: 'dentist', primaryTypeDisplayName: { text: 'Dental clinic' }, businessStatus: 'OPERATIONAL', reviews: recent });
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await ctx.route(/^https?:\/\/(?!localhost)/, async r => {
    const u = r.request().url(); const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (/places:searchText/.test(u)) return j({ places: [P('pk1', 'Smile & Co "Dental" #1', '+92 300 1234567', 'Main Road, Jampur, Pakistan')] });
    if (/places\.googleapis\.com\/v1\/places\//.test(u)) return j({ id: 'x' });
    if (/pagespeedonline/.test(u)) return j({ lighthouseResult: { categories: { performance: { score: 0.5 } }, audits: { 'network-requests': { details: { items: [] } } } } });
    if (/dns\.google|cloudflare-dns|quad9/.test(u)) return j({ Answer: [] });
    if (/rdap|webrisk/.test(u)) return j({});
    return r.abort();
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/finder.html'); await p.waitForTimeout(500);
  await p.evaluate(() => { document.getElementById('setBox').open = true; document.getElementById('apiKey').value = 'AIzaTEST'; document.getElementById('myName').value = 'Asif'; });
  await p.click('#saveSet'); await p.waitForTimeout(400);
  await p.selectOption('#country', 'PK'); await p.fill('#trade', 'dentist'); await p.fill('#towns', 'Jampur'); await p.fill('#runLimit', '1');
  await p.click('#go'); await p.waitForTimeout(3000);
  await p.evaluate(() => { const u = document.getElementById('urgentOnly'); if (u && u.checked) u.click(); });
  const card = p.locator('#results .lead').first();
  const a = card.locator('[data-a="wa"]');
  const href = await a.getAttribute('href'), target = await a.getAttribute('target');
  ok('A1 Android: button is an intent link for WhatsApp Business', /^intent:\/\/send\/\?phone=923001234567&text=/.test(href) && /;package=com\.whatsapp\.w4b;/.test(href) && /#Intent;scheme=whatsapp;/.test(href) && /;end$/.test(href), href.slice(0, 60));
  const fb = decodeURIComponent((href.match(/S\.browser_fallback_url=([^;]*)/) || [])[1] || '');
  ok('A2 falls back to wa.me with the same number and text when the app is missing', /^https:\/\/wa\.me\/923001234567\?text=/.test(fb));
  const txt = decodeURIComponent((href.match(/&text=([^#]*)#/) || [])[1] || '');
  ok('A3 text is the card message, and symbols in the name stay inside it', /Smile & Co "Dental" #1/.test(txt) && (href.match(/#/g) || []).length === 1, txt.slice(0, 40));
  ok('A4 no new tab on Android (the app opens directly)', target === null);
  await card.locator('[data-a="num"]').click(); await p.waitForTimeout(200);
  ok('A5 "نمبر کاپی کریں" copies the international number', (await p.evaluate(() => navigator.clipboard.readText())) === '+923001234567');
  // the follow-up card that the "sent" button creates also opens WhatsApp Business
  await card.locator('[data-a="sent"]').click(); await p.waitForTimeout(500);
  const fu = await p.evaluate(() => [...document.querySelectorAll('a')].filter(x => /واٹس ایپ کھولیں/.test(x.textContent)).map(x => x.getAttribute('href')));
  ok('A6 every WhatsApp button on the page is an app link', fu.length > 0 && fu.every(h => /^intent:\/\/send\/\?phone=\d+/.test(h)), fu.length + ' ' + (fu[0] || '').slice(0, 40));
  ok('A7 no page errors', errs.length === 0, errs.join(' | '));
  console.log(res.join('\n')); await b.close();
})();
