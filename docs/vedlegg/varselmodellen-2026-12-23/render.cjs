// Lager PNG av hver SVG i mappa: `node render.cjs [starten på filnavnet]`. Sier fra når tekst går utenfor.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const d = __dirname;
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.svg') && (!process.argv[2] || x.startsWith(process.argv[2])))) {
    const svg = fs.readFileSync(d + '/' + f, 'utf8'); const [, h] = svg.match(/height="(\d+)"/);
    const p = await b.newPage({ viewport: { width: 720, height: +h }, deviceScaleFactor: 2 });
    await p.setContent(`<body style="margin:0">${svg}</body>`); await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll('text')].filter((t) => { const r = t.getBoundingClientRect(); return r.right > 696 || r.left < 8; }).map((t) => t.textContent));
    if (over.length) console.log(f, 'FOR BRED', over);
    await p.screenshot({ path: d + '/' + f.replace('.svg', '.png') }); await p.close(); console.log(f, h); }
  await b.close(); })();
