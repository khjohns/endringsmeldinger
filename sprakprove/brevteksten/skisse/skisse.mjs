// Skissen i #3486: dagens svarskjema og brev i demoruta ved siden av forslaget. Forslaget tegnes i den
// samme siden med tekstene fra `forslaget.ts`. Prøvekode, se README i mappa over.
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  globalPlaywright,
  startNettleser,
  startVite,
  stopp,
} from '../../../.claude/skills/mockup-nettleser/nettleser.mjs';
import { brevet, skjemaet, vilkaaret } from '../forslaget.ts';

const TILSTANDER = [
  ['BF-90', '1-fylt-ut', 'Avslaget og innsigelsen står i brev 4'],
  ['BF-93', '2-svart-paa-nytt', 'Byggherren har svart på forholdet på nytt i brev 5'],
  ['BF-92', '3-ikke-besvart', 'Forholdet er ikke besvart'],
  ['BF-91', '4-funn-3', 'Funn 3: Svaret av 7. oktober er lagt til før svaret av 3. oktober'],
];
const ut = process.argv[2] ?? new URL('./bilder', import.meta.url).pathname;
const tmp = join(tmpdir(), 'skisse-3486');
mkdirSync(ut, { recursive: true });
mkdirSync(tmp, { recursive: true });
const { forlop } = JSON.parse(readFileSync(new URL('./saker.json', import.meta.url), 'utf8'));
const url = 'http://localhost:5173';
const { chromium, start } = globalPlaywright();
const vite = await startVite(`${url}/demo`);
const nettleser = await startNettleser(chromium, start);

/** Tegner blokken «Forholdet» øverst i skjemaet og retter panelet «Punktene i brevet». */
const tegnSkjemaet = ({ rader, vilkaaret: v }) => {
  if (!rader.length) return;
  document.querySelector('.fast-punkt')?.remove();
  const plate = document.querySelector('dl.datorader');
  const klasse = [...plate.classList].find((c) => c.startsWith('svelte-'));
  const blokk = document.createElement('section');
  blokk.style.cssText =
    'padding:12px 0 24px;border-bottom:var(--rule);display:flex;flex-direction:column;gap:12px';
  const lenke =
    'font-size:14px;color:var(--ink-2);background:none;border:0;padding:0;cursor:pointer';
  blokk.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:16px">
      <h3 style="font-size:20px;font-weight:700;color:var(--ink);margin:0">Forholdet</h3>
      <button type="button" style="${lenke}">Send nytt svar på forholdet</button>
    </div>
    <div class="${klasse}" style="background:${getComputedStyle(plate).backgroundColor};border-radius:4px;padding:12px 16px;display:flex;flex-direction:column;gap:12px;font-size:14px">
      ${rader
        .map(
          (r) => `<div style="display:flex;flex-wrap:wrap;gap:2px 16px">
        <span style="flex:0 0 200px;color:var(--ink-3)">${r.dato} · <a style="text-decoration:underline;text-underline-offset:3px">${r.brev === 'byggherrens e-post' ? 'e-post' : r.brev}</a></span>
        <span style="flex:1 1 260px;color:var(--ink)">${r.tekst.replaceAll('. Du', '.<br>Du')}</span></div>`
        )
        .join('')}
    </div>
    ${v ? `<p style="margin:0;color:var(--ink)">${v}</p>` : ''}`;
  const foerste = document.querySelector('.seksjonene');
  foerste.before(blokk);
  document
    .querySelectorAll('.lag')
    .forEach((l) => (l.textContent = 'Hvis svaret på forholdet ikke fører frem'));
  const punktet = [...document.querySelectorAll('ol.punkter li')].find((l) =>
    l.textContent.trim().startsWith('Forholdet')
  );
  const mal = punktet.querySelector('.status');
  punktet.querySelectorAll('.status').forEach((s) => s.remove());
  for (const r of rader) {
    const s = mal.cloneNode(false);
    s.textContent = `Du har svart i ${r.brev === 'byggherrens e-post' ? 'e-post' : r.brev} av ${r.dato}`;
    punktet.querySelector('.innhold').append(s);
  }
};

/** Bytter ut setningene i brevet med dem fra `forslaget.ts`. */
const tegnBrevet = ({ linjer, v }) => {
  const [del1, del2] = document.querySelectorAll('[data-testid="laast-tekst"] .del');
  const ledeteksten = del1.querySelector('.svarrad .sporsmaal span');
  // Uten vilkår står det tidligere svaret i et felt med ledeteksten over, ikke i en svarrad.
  const p =
    del1.querySelector('.svarrad p:not(.sporsmaal)') ??
    del1.querySelector('.felt p:not(.ledetekst)');
  const til = linjer.indexOf('2 Fristforlengelse');
  if (p && linjer[1].startsWith('I ')) {
    if (ledeteksten) ledeteksten.textContent = 'Byggherrens svar';
    p.innerHTML = linjer
      .slice(1, til)
      .map((l) =>
        l.startsWith('I ')
          ? `<span style="display:block">${l}</span>`
          : `<b style="font-weight:700">${l}</b>`
      )
      .join('');
  }
  if (v === 'svaret') {
    del2.querySelector('.felt.betinget b').textContent = linjer[til + 1];
    del2.querySelector('.tallrad p').textContent = linjer.at(-1).split(':')[0];
  }
};

const sammen = async (navn, bredde, tittel, hoeyde, deler) => {
  const p = await nettleser.newPage({
    viewport: { width: 100, height: 100 },
    deviceScaleFactor: 1,
  });
  const img = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
  const b = { 1440: 1000, 700: 640, 390: 390 }[bredde];
  await p.setViewportSize({ width: b * 2 + 96, height: 400 });
  await p.setContent(`<body style="margin:0;padding:24px 32px;background:#fff;font:16px/1.4 'Liberation Sans',sans-serif;color:#111">
    <h1 style="font-size:20px;margin:0 0 16px">${tittel}</h1>
    <div style="display:flex;gap:32px;align-items:flex-start">${deler
      .map(
        ([t, f]) =>
          `<div style="width:${b}px"><b style="display:block;margin-bottom:8px">${t}</b><div style="border:1px solid #999;overflow:hidden;max-height:${hoeyde}px"><img src="${img(f)}" style="width:${b}px;display:block"></div></div>`
      )
      .join('')}</div></body>`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: join(ut, navn), fullPage: true, scale: 'device' });
  await p.close();
};

const kjoer = async ([bf, fil, tittel], bredde) => {
  const { journal } = forlop.find((f) => f.id === bf);
  const p = await nettleser.newPage({
    viewport: { width: bredde, height: 1000 },
    locale: 'nb-NO',
    deviceScaleFactor: 2,
  });
  p.setDefaultTimeout(15000);
  await p.goto(`${url}/demo/${bf}?punkt=svar&brukertest`, { waitUntil: 'networkidle' });
  await p
    .getByText(/^(Fristen|Fristforlengelse)$/)
    .locator('visible=true')
    .first()
    .click();
  await p
    .getByRole('button', { name: /^Svar på kravet/ })
    .first()
    .click();
  const ja = p.getByRole('radio', { name: 'Ja', exact: true });
  await ja.first().waitFor({ state: 'attached' });
  for (let i = 0; i < (await ja.count()); i++) await ja.nth(i).check({ force: true });
  await p.getByRole('radio', { name: 'Noen', exact: true }).check({ force: true });
  await p.getByRole('textbox', { name: 'Godkjente dager' }).fill('10');
  await p.evaluate(() => document.activeElement.blur());
  const bilde = async (navn, valg = {}) => {
    const path = join(tmp, `${fil}-${bredde}-${navn}.png`);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    await (valg.element ?? p).screenshot({ path, ...(valg.element ? {} : { fullPage: true }) });
    return path;
  };
  const skjemaetNaa = await bilde('skjema-dagens');
  await p.evaluate(tegnSkjemaet, skjemaet(journal));
  const skjemaetForslag = await bilde('skjema-forslag');
  await p.getByRole('button', { name: 'Se brevet før sending' }).first().click();
  const tekst = p.getByTestId('laast-tekst');
  await tekst.first().waitFor();
  // Sendeknappen er klebrig på smal skjerm og dekker brevet i bildet.
  await p.evaluate(() => {
    for (const e of document.querySelectorAll('body *'))
      if (['sticky', 'fixed'].includes(getComputedStyle(e).position)) e.style.visibility = 'hidden';
  });
  const brevetNaa = await bilde('brev-dagens', { element: tekst.first() });
  await p.evaluate(tegnBrevet, { linjer: brevet(journal, 10), v: vilkaaret(journal) });
  const brevetForslag = await bilde('brev-forslag', { element: tekst.first() });
  await p.close();
  await sammen(
    `${fil}-skjema-${bredde}.png`,
    bredde,
    `${tittel} – skjemaet`,
    bredde === 1440 ? 1180 : 1500,
    [
      ['I dag', skjemaetNaa],
      ['Forslag', skjemaetForslag],
    ]
  );
  await sammen(
    `${fil}-brev-${bredde}.png`,
    bredde === 1440 ? 700 : bredde,
    `${tittel} – brevet`,
    2000,
    [
      ['I dag', brevetNaa],
      ['Forslag', brevetForslag],
    ]
  );
};
try {
  for (const t of TILSTANDER) await Promise.all([1440, 390].map((b) => kjoer(t, b)));
} finally {
  await nettleser.close();
  stopp(vite);
}
