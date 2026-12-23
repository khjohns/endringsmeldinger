import { globalPlaywright, startNettleser } from '../.claude/skills/mockup-nettleser/nettleser.mjs';
import { mkdirSync } from 'node:fs';
const ut = process.argv[2]; mkdirSync(ut, { recursive: true });
const bare = process.argv[3];
const { chromium, start } = globalPlaywright();
const b = await startNettleser(chromium, start);
// [navn, forløp, side, spor, knapp]
async function utsnitt(p, path) {
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(150);
  const r = await p.locator('.kort[aria-label="Tidslinje"]').boundingBox();
  await p.screenshot({ path, fullPage: true, clip: { x: Math.max(0, r.x - 16), y: r.y - 8, width: r.width + 32, height: r.height + 24 } });
}
const SAKER = [
  ['korrigert-forhold-svar','BF-94','BH','forhold',/^Svar på/],
  ['kort-frist-svar','BF-90','BH','frist','Svar på kravet'],
  ['kort-vederlag-svar','BF-90','BH','vederlag','Svar på kravet'],
  ['lang-frist-svar','BF-91','BH','frist','Svar på kravet'],
  ['etter-frist-svar','BF-92','BH','frist','Svar på kravet'],
  ['te-lang-frist-krav','BF-91','TE','frist','Oppdater kravet'],
  ['te-kort-vederlag-krav','BF-90','TE','vederlag','Oppdater kravet'],
  ['te-lang-forhold-versjon','BF-91','TE','forhold','Oppdater påberopelse'],
  ['te-lang-innlegg','BF-91','TE','forhold','Send innlegg'],
  ['trukket-frist-svar','BF-93','BH','frist','Svar på kravet'],
];
await Promise.all(SAKER.filter(([n]) => (bare ? n.includes(bare) : !n.startsWith('trukket'))).map(async ([navn, f, side, spor, knapp]) => {
  for (const w of [1440, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: w === 390 ? 844 : 1000 }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log(navn, 'FEIL', e.message));
    try {
      await p.goto(`${process.env.URL_ ?? 'http://localhost:5199'}/demo/${f}?punkt=${side === 'TE' ? 'te' : 'alt'}&brukertest`);
      await p.getByText({ vederlag: /^(Vederlagsjustering|Vederlaget)$/, frist: /^(Fristforlengelse|Fristen)$/, forhold: /^Forholdet$/ }[spor]).filter({ visible: true }).first().click({ timeout: 25000 });
      await p.getByRole('button', { name: knapp }).first().click({ timeout: 25000 });
      await p.locator('.kort[aria-label="Tidslinje"]').waitFor({ timeout: 20000 });
      await p.waitForTimeout(600);
      const d = p.locator('.kort[aria-label="Tidslinje"] details'); if ((await d.getAttribute('open')) === null) await d.locator('summary').click();
      await p.screenshot({ path: `${ut}/${navn}-${w}.png`, fullPage: true });
      await utsnitt(p, `${ut}/${navn}-${w}-tidslinja.png`);
      if (w === 1440) {
        console.log('##', navn);
        console.log('TABELL', (await p.locator('.datorader .rad').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '));
        console.log('LINJE', (await p.locator('.kort[aria-label="Tidslinje"] .rad').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join('\n      '));
      }
      if (w === 390) console.log(navn, 'panelet', await p.locator('.kort[aria-label="Tidslinje"]').evaluate((e) => [...e.parentElement.children].map((c) => getComputedStyle(c).position)));
      const visAlle = p.getByRole('button', { name: /^Vis alle \d/ });
      if (await visAlle.count()) { await visAlle.click(); await utsnitt(p, `${ut}/${navn}-${w}-alle.png`); if (w === 1440) console.log('ALLE', (await p.locator('.kort[aria-label="Tidslinje"] .rad').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join('\n      ')); }
    } catch (e) { console.log(navn, w, e.message.slice(0, 400)); await p.screenshot({ path: `${ut}/${navn}-${w}-feil.png` }); }
    await p.close();
  }
}));
await b.close();
