// Skissene av valget om rekkefølgen (#3462). Fargene og skriften er hentet fra src/lib/termino.css. Kjør: node lag-skissene.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const her = dirname(fileURLToPath(import.meta.url));
const rot = join(her, '../../../..');
const skrift = readFileSync(join(rot, 'src/lib/skrift/Geist-Variable.woff2')).toString('base64');
const css = `
@font-face{font-family:Geist;src:url(data:font/woff2;base64,${skrift}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:390px;background:#fff;color:#162925;font:14px/1.45 Geist,sans-serif}
.topp{padding:12px 16px 0;border-bottom:1px solid #d8e1dc}
.topp p{color:#314840;margin-bottom:8px}.topp b{display:block;font-size:16px;font-weight:600;margin-bottom:10px}
.faner{display:flex;margin:0 -16px}.faner span{flex:1;padding:10px 16px;font-weight:600}
.faner .paa{background:#eff6f2;box-shadow:inset 0 -3px #174d44}
main{padding:16px}
h1{font-size:20px;font-weight:700;margin-bottom:12px}
h2{font-size:14px;font-weight:600;margin:22px 0 10px}
.kort{border:1px solid #d8e1dc;border-radius:6px;padding:16px}
.rad{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid #e5ebe8}
.rad:first-child{border:0;padding-top:0}.rad:last-child{padding-bottom:0}
.rad span:first-child{color:#496057}.rad span:last-child{font-weight:600;text-align:right}
.status{border-radius:6px;padding:12px 14px;margin-bottom:12px}
.status b{display:block;font-size:16px;font-weight:600}
.status+.status{margin-top:-4px}
.enig{background:#e6f0ea;border-left:3px solid #386641}
.aapen{background:#fff1c8;border-left:3px solid #9e7f12}
.ikke{background:#f2f6f4;border-left:3px solid #83928c}
.liten{font-size:12px;color:#496057}
.brev{position:relative;padding:0 0 14px 22px}
.brev::before{content:'';position:absolute;left:1px;top:5px;width:9px;height:9px;border:2px solid #174d44;background:#fff}
.brev b{font-weight:600;display:block}
.motsatt{background:#e9efec;padding:16px;border-top:1px solid #b6c8c0}
.motsatt h2{margin:0 0 10px}.motsatt .status{margin-bottom:0}.motsatt .status+.status{margin-top:8px}
`;
const s = (slag, tittel, ...linjer) => `<div class="status ${slag}"><b>${tittel}</b>${linjer.map((l) => `<div>${l}</div>`).join('')}</div>`;
const enig = s('enig', 'Partene er enige om 80 000 kr', 'Fra 20. november 2026');
const vedSidenAv = s('ikke', 'Brevet av 2. november er lagt til senere', 'Der gjør byggherren gjeldende at varselet kom for sent.');
const ikkeEnige = s('ikke', 'Partene er ikke enige', 'Byggherren har gjort gjeldende at varselet kom for sent.');
const avklares = s('aapen', 'Partene må avklare hva som gjelder', 'Byggherren gjorde 2. november gjeldende at varselet kom for sent, og godtok 20. november 80 000 kr.');

const enigeHvis = s('aapen', 'Partene er enige om 80 000 kr hvis varselet kom i tide', 'Byggherren har gjort gjeldende at det kom for sent. Kravet er ikke avklart.');
const avklartFoer = s('enig', 'Avklart: 80 000 kr', 'Fra 12. november 2026');
const brev = (dag, tekst, liten) => `<div class="brev"><b>${dag}</b>${tekst}${liten ? `<div class="liten">${liten}</div>` : ''}</div>`;

const deTo = [['2. november 2026', 'Byggherren: Varselet kom for sent', 'Lagt til 5. desember 2026'], ['20. november 2026', 'Byggherren godtar 80 000 kr', 'Lagt til 23. november 2026']];
const modeller = {
  'a-den-staar': { foerst: enig + vedSidenAv, motsatt: ikkeEnige, avklart: ['80 000 kr', '0 kr'], brev: deTo },
  'b-regnes-paa-nytt': { foerst: ikkeEnige, motsatt: null, avklart: ['0 kr'], brev: deTo },
  'c-loesningen-velger-ikke': { foerst: avklares, motsatt: null, avklart: ['0 kr'], brev: deTo },
  'd-hver-for-seg': { foerst: enigeHvis, motsatt: null, avklart: ['0 kr'], brev: deTo },
  // Utkast 9: Totalentreprenøren har gitt opp 20 000 kr, og innsigelsen kommer etterpå (prinsipp 2 og 6).
  'e-gitt-opp-20000': {
    foerst: enigeHvis, avklart: ['0 kr'], krevd: '100 000 kr', kravdag: 'Totalentreprenøren krever 100 000 kr',
    brev: [['10. november 2026', 'Byggherren godtar 80 000 kr'], ['12. november 2026', 'Totalentreprenøren godtar 80 000 kr'], ['5. desember 2026', 'Byggherren: Varselet kom for sent', '34 dager etter varselet']],
    under: `<h2>Fram til 5. desember</h2>${avklartFoer}`,
  },
};
const fast = (t) => t.replace(/(\d) (?=\d{3}\b|kr\b)/g, '$1\u00a0');
const side = (m) => `<!doctype html><meta charset="utf-8"><style>${css}</style>
<div class="topp"><p>←&nbsp; Saker &nbsp;&nbsp; KOE-7</p><b>Leire under fundamentene i akse 4</b>
<div class="faner"><span>Forholdet</span><span class="paa">Vederlaget</span><span>Fristen</span></div></div>
<main><h1>Vederlagsjustering</h1>${m.foerst}
<div class="kort"><div class="rad"><span>Krevd</span><span>${m.krevd ?? '80 000 kr'}</span></div>
<div class="rad"><span>Godtatt av byggherren</span><span>80 000 kr</span></div>
<div class="rad"><span>Avklart</span><span>${m.avklart[0]}</span></div></div>
<h2>Brevene</h2>
${brev('1. november 2026', m.kravdag ?? 'Totalentreprenøren krever 80 000 kr')}${m.brev.map((x) => brev(...x)).join('')}</main>
<div class="motsatt">${m.under ?? `<h2>Når brevet av 2. november legges til først</h2>${m.motsatt ?? s('ikke', 'Det samme')}`}
${m.motsatt ? `<div class="kort" style="background:#fff;margin-top:8px"><div class="rad"><span>Avklart</span><span>${m.avklart[1]}</span></div></div>` : ''}</div>`;

const { chromium } = createRequire(import.meta.url)('playwright');
const nettleser = await chromium.launch();
const vindu = await nettleser.newPage({ viewport: { width: 390, height: 600 }, deviceScaleFactor: 2 });
for (const [navn, m] of Object.entries(modeller)) {
  await vindu.setContent(fast(side(m)));
  await vindu.evaluate(() => document.fonts.ready);
  await vindu.screenshot({ path: join(her, `${navn}.png`), fullPage: true });
}
await nettleser.close();
