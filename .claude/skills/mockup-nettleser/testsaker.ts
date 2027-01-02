/**
 * Testsakene for `saksrute.ts --testsak <navn>` (#2349): en tilstand saksruta skal vise når
 * ingen brukerforløp når den. Stegene er handlingene i `kjerne/tester/klient.ts`, som i
 * forløpene, og saksruta sender dem som TE og BH gjennom kommandoruta til TS-serveren.
 *
 * En testsak er testoppsett, ikke en brukerhistorie. Den står ikke i
 * `docs/domenetabell/brukerforlop/` og teller ikke i dekningen. Viser den seg å være en
 * brukerhistorie, går den til designsløyfa og blir et forløp der.
 *
 * `testsaker.test.ts` kjører stegene i minnet, så en testsak kjernen avviser, feiler i
 * testene og ikke først i nettleseren.
 */

import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import type { Forloep, Kjoering } from '../../../kjerne/tester/kjoerer.ts';
import type { Handling } from '../../../kjerne/tester/klient.ts';
import type { Sakspakke } from '../../../server/godkjenner.ts';
import { FORLOEPENE } from './forloepene.ts';
import { aapneFraKoen, bildene, sendBrevet } from './godkjenningside.ts';

/** Siden for én part i nettleseren, med det testsakene bruker av Playwright. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Side = any;

export type Nettleseren = {
  te: Side;
  bh: Side;
  godkjenner: Side;
  saksrute: string;
  ut: string;
  /** Legger fram svaret i brevkontrollen til byggherren (`leggFramBrevet`). */
  leggFram: (kommentar?: string) => Promise<void>;
  /** Logger inn en til på byggherrens side: en i et annet team, eller en som er med i to. */
  loggInn: (navn: 'kollega' | 'iToTeam') => Promise<Side>;
  /** Sender handlingen gjennom serveren, som stegene i testsaken. */
  send: (handling: Handling) => Promise<void>;
  /** Legger fram svaret, lar godkjenneren sende det og åpner saken på nytt for byggherren. */
  sendSvaret: () => Promise<void>;
  /** Et kall til serveren som parten: `POST` med `kropp`, ellers `GET`. */
  kall: (part: 'TE' | 'BH', sti: string, kropp?: unknown) => Promise<{ status: number; kropp: unknown }>;
  /** Kjøringen for en sak som er opprettet i nettleseren, uten navnene på brevene i den. */
  iSaken: (sak: string) => Promise<Kjoering>;
  /** Retter datoen for overtakelsesfristen i kontrakten, som i driften. */
  rettOvertakelsesfristen: (dato: string) => Promise<void>;
};

export type Testsak = {
  /** Saken i saksruta og sakslisten. */
  tittel: string;
  /** Issuet eller PR-en testsaken ble laget for, og hva den når. */
  formaal: string;
  steg: Handling[];
  /** Sporet skjermbildene av saksruta åpner, når `--spor` ikke er gitt. */
  spor?: string;
  /**
   * Det som drives i nettleseren etter skjermbildene av saksruta, som et skjema som ikke
   * sendes. Bildene legges i `ut`.
   */
  iNettleseren?: (n: Nettleseren) => Promise<void>;
};

/** Venter til brevet og framleggingen er klare i brevkontrollen. */
const tilFramleggingen = (bh: Side): Promise<void> =>
  bh.getByRole('button', { name: 'Legg fram til godkjenning', exact: true }).waitFor({ timeout: 30_000 });

/** Brevet på siden for godkjenningen er det samme som `lagtFram`, uten hensyn til mellomrom. */
const erLagtFram = (hvem: string, naa: string, lagtFram: string) => {
  if (naa === lagtFram) return;
  const plass = [...naa].findIndex((t, i) => t !== lagtFram[i]);
  throw new Error(`${hvem} ser et annet brev enn det som ble lagt fram, fra «${naa.slice(plass, plass + 80)}», ikke «${lagtFram.slice(plass, plass + 80)}»`);
};

/** Forholdet og et krav om `dager` forlengelse av overtakelsesfristen i samme sak. */
const FRISTKRAVET = (utdypning: string, dager: number): Handling[] => [
  { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1', utdypning },
  {
    handling: 'krav',
    spor: 'frist',
    frister: [{ frist_id: 1, dager }],
    navn: 'K-f1',
    utdypning: 'Arbeidet ligger på kritisk linje.',
  },
];

/** Versjon `nr` av fristkravet, og byggherrens svar på den. */
const fristkravet = (nr: number, dager: number): Handling => ({
  handling: 'krav',
  spor: 'frist',
  frister: [{ frist_id: 1, dager }],
  navn: `K-f${nr}`,
  utdypning: 'Arbeidet ligger på kritisk linje.',
});
const fristsvaret = (nr: number, dager: number, medForholdet = false): Handling => ({
  handling: 'brev',
  navn: `D${nr}`,
  svar: [
    ...(medForholdet
      ? [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true }]
      : []),
    {
      spor: 'frist',
      navn: `S-f${nr}`,
      varsel_i_tide: true,
      spesifisering_i_tide: true,
      hindring: true,
      frister: [{ dager }],
      utdypning: 'Deler av arbeidet kan utføres uten at fristen flyttes.',
    },
  ],
});

/** Avslutter saken fra siden for forholdet og viser den for begge parter (VS-U146 punkt 20). */
async function avslutter({ te, bh, saksrute, ut }: Nettleseren, knappen: string | RegExp): Promise<void> {
  const vent = { timeout: 30_000 };
  await te.goto(saksrute);
  await te.getByRole('button', { name: knappen }).click(vent);
  await te.getByText('Skal forholdet tas opp igjen, må totalentreprenøren gjøre det i en ny sak.', { exact: false }).first().waitFor(vent);
  await te.screenshot({ path: `${ut}/avsluttet-kontroll-te.png`, fullPage: true });
  const kontrollert = te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
  if (await kontrollert.count()) await kontrollert.check();
  await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
  await te.getByRole('button', { name: 'Tilbake til saken' }).click(vent);
  for (const [navn, side] of [['te', te], ['bh', bh]] as const)
    for (const spor of ['forhold', 'vederlag']) {
      await side.goto(saksrute.replace(/spor=\w+/, `spor=${spor}`));
      await side.getByRole('note').first().waitFor(vent);
      await side.screenshot({ path: `${ut}/avsluttet-${spor}-${navn}.png`, fullPage: true });
    }
}

/** To nye saker fra den samme gamle, før og etter at påberopelsen i den er trukket (#3671). */
async function nySakFraEnAnnen(n: Nettleseren): Promise<void> {
  const { te, bh, saksrute, ut } = n;
  const vent = { timeout: 30_000 };
  const gammel = saksrute.split('?')[0]!;
  const prosjektet = gammel.slice(0, gammel.lastIndexOf('/'));

  const opprett = async (tittel: string, bilde: string | null) => {
    await te.goto(`${prosjektet}/ny`);
    const velgeren = te.getByLabel('Saken den nye kommer fra');
    await velgeren.waitFor(vent);
    if ((await velgeren.inputValue()) !== '') throw new Error('En sak er valgt på forhånd');
    await te.getByRole('button', { name: /^Endringer, jf/ }).click();
    await te.getByRole('radio', { name: /^Irregulær endring/ }).click();
    await te.getByLabel('Tittel på saken').fill(tittel);
    await te.getByLabel('Beskrivelse av pålegget').fill('Byggherren påla borede peler i stedet for rammede.');
    await te.getByLabel('Når mottok totalentreprenøren pålegget?').fill('2026-08-15');
    if (bilde) await visTilBildene(te, `${ut}/${bilde}-uten-valg`, 'skjemaet uten valgt sak');
    // Med tastaturet: fokus fra tittelen til velgeren, og et valg med pil ned.
    await te.getByLabel('Tittel på saken').focus();
    await te.keyboard.press('Tab');
    if (!(await velgeren.evaluate((e: unknown) => e === document.activeElement)))
      throw new Error('Tab fra tittelen gir ikke fokus til velgeren');
    await te.keyboard.press('ArrowDown');
    if ((await velgeren.inputValue()) === '') throw new Error('Pil ned velger ingen sak');
    await velgeren.selectOption(new URL(gammel).pathname.split('/').at(-1)!);
    await te.getByText(/^Det som er krevd, svart og godtatt i KOE-\d+, står som før\./).waitFor(vent);
    if (bilde) await visTilBildene(te, `${ut}/${bilde}-valgt`, 'skjemaet med valgt sak');
    await te.setViewportSize({ width: 320, height: 844 });
    const bredden = await te.evaluate(() => document.documentElement.scrollWidth);
    if (bredden > 320) throw new Error(`Skjemaet ruller vannrett på 320 px, målt ${bredden} px`);
    await te.setViewportSize({ width: 1440, height: 900 });
    await te.getByRole('button', { name: 'Se brevet før sending' }).click();
    const kontrollert = te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    await kontrollert.waitFor(vent);
    const virkningen = te.getByText(/^Den nye saken og KOE-\d+ viser til hverandre\.$/);
    const kode = /KOE-\d+/.exec(await virkningen.innerText())![0];
    if ((await te.getByTestId('laast-tekst').first().innerText()).includes(kode))
      throw new Error(`Brevet nevner ${kode}`);
    if (bilde) await visTilBildene(te, `${ut}/${bilde}-brevet`, 'brevkontrollen');
    await kontrollert.check();
    await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
    await te.waitForURL((u: URL) => /\/[0-9a-f-]{36}$/.test(u.pathname) && !u.href.startsWith(gammel), vent);
    await te.getByText('Påberopelsen er sendt.').waitFor(vent);
    return te.url().split('?')[0] as string;
  };
  /** Begge parter ser sakene i `ventet` under «Knyttet til», og lenkene fører til dem. */
  const ser = async (sak: string, navn: string, ventet: { lenke: string; tekst: RegExp }[]) => {
    for (const [part, side] of [['te', te], ['bh', bh]] as const) {
      await side.goto(sak);
      const lenkene = side.getByRole('region', { name: 'Knyttet til' }).getByRole('link');
      await lenkene.first().waitFor(vent);
      const funnet: string[] = await lenkene.allInnerTexts();
      console.log(`${part}  ${navn}: ${funnet.map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`);
      if (funnet.length !== ventet.length) throw new Error(`${navn}: ventet ${ventet.length} saker, fikk ${funnet.length}`);
      for (const [i, v] of ventet.entries()) {
        const tekst = funnet[i]!.replace(/\s+/g, ' ');
        if (!v.tekst.test(tekst)) throw new Error(`${navn}, ${part}: «${tekst}» er ikke ${v.tekst}`);
        const href = new URL(await lenkene.nth(i).getAttribute('href'), sak).href;
        if (href !== v.lenke) throw new Error(`${navn}, ${part}: lenken er ${href}, ikke ${v.lenke}`);
      }
      await visTilBildene(side, `${ut}/${navn}-${part}`, `${navn}, ${part}`);
    }
  };

  const ny = await opprett('Borede peler i akse 4', 'ny-sak-fra');
  await ser(ny, 'ny-foer-trekket', [{ lenke: gammel, tekst: /Denne saken ble opprettet fra KOE-\d+$/ }]);
  await avslutter(n, /^Trekk saken/);
  const neste = await opprett('Borede peler i akse 5', null);
  await ser(ny, 'ny-etter-trekket', [
    { lenke: gammel, tekst: /Denne saken ble opprettet fra KOE-\d+ Totalentreprenøren trakk påberopelsen \d+\. \S+ \d{4}$/ },
  ]);
  await ser(gammel, 'gammel-etter-trekket', [
    { lenke: ny, tekst: /Borede peler i akse 4 Opprettet fra denne saken$/ },
    { lenke: neste, tekst: /Borede peler i akse 5 Opprettet fra denne saken$/ },
  ]);
}

/** Dagen i Oslo, som løsningen regner med, `dager` fra i dag. */
const dagenIOslo = (dager = 0): string =>
  new Date(Date.now() + dager * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });

/** WCAG 2.1 A og AA med axe på siden slik den står, som `uu.mjs` gjør i demoruta. */
async function kontrollerAxe(side: Side, hva: string) {
  await side.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  const brudd: string[] = await side.evaluate(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = await (window as any).axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    return r.violations.map(
      (v: { id: string; nodes: { target: unknown[] }[] }) =>
        `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`
    );
  });
  if (brudd.length) throw new Error(`axe på ${hva}: ${brudd.join('; ')}`);
  console.log(`axe på ${hva}: ingen brudd`);
}

/** Bildene av et brev i brevtråden for sporet, som totalentreprenøren ser det. */
async function brevetITraaden(
  { te, saksrute, ut }: { te: Side; saksrute: string; ut: string },
  { knapp, tekst, fil }: { knapp: RegExp; tekst: RegExp; fil: string }
) {
  for (const [bredde, navn] of [
    [1440, `${fil}.png`],
    [390, `${fil}-390.png`],
  ] as const) {
    await te.setViewportSize({ width: bredde, height: bredde < 500 ? 844 : 900 });
    await te.goto(saksrute);
    const brevet = te.getByRole('list', { name: /^Brevene/ }).getByRole('button', { name: knapp }).first();
    await brevet.waitFor({ timeout: 30_000 });
    if ((await brevet.getAttribute('aria-expanded')) !== 'true') await brevet.click();
    await te.getByText(tekst).first().waitFor({ timeout: 30_000 });
    await te.screenshot({ path: `${ut}/${navn}`, fullPage: true });
  }
  await te.setViewportSize({ width: 1440, height: 900 });
}

/** Kontrollerer at datoradene ved spørsmålet om varselet har tekstene i `forventet`. */
async function datoradene(side: Side, forventet: string[]) {
  const radene = side.locator('.datorader').first();
  await radene.waitFor({ timeout: 30_000 });
  const teksten = (await radene.innerText()).replace(/\s+/g, ' ');
  console.log(`datoradene: ${teksten}`);
  for (const f of forventet)
    if (!teksten.includes(f)) throw new Error(`Datoradene mangler «${f}»: ${teksten}`);
}

/** Hele siden på 1440 og 390 px. */
async function bilderIToBredder(side: Side, sti: string) {
  for (const [width, height, slutt] of [
    [1440, 900, ''],
    [390, 844, '-390'],
  ] as const) {
    await side.setViewportSize({ width, height });
    // Markøren i knapperadene flytter seg med en animasjon når bredden endres.
    await side.waitForTimeout(500);
    await side.screenshot({ path: `${sti}${slutt}.png`, fullPage: true });
  }
  await side.setViewportSize({ width: 1440, height: 900 });
}

/** Tidslinja ved siden av skjemaet har tekstene i `forventet`. */
async function tidslinjaHar(side: Side, forventet: string[]) {
  const tidslinja = side.getByRole('region', { name: 'Tidslinje', exact: true }).first();
  await tidslinja.waitFor({ timeout: 30_000 });
  const listen = tidslinja.locator('details');
  if (!(await listen.evaluate((d: { open: boolean }) => d.open)))
    await tidslinja.locator('summary').click();
  const teksten = (await tidslinja.innerText()).replace(/\s+/g, ' ');
  console.log(`tidslinja: ${teksten}`);
  for (const f of forventet)
    if (!teksten.includes(f)) throw new Error(`Tidslinja mangler «${f}»: ${teksten}`);
}

/** Et svar fra byggherren fra løsningen. */
const svaret = (navn: string, svar: Record<string, unknown>): Handling => ({
  handling: 'brev',
  navn,
  svar: [svar],
});

/** Kalenderdagene fra `dato` til i dag, slik datoradene viser dem. */
const kalenderdagerSiden = (dato: string): string =>
  `${Math.round((Date.parse(dagenIOslo()) - Date.parse(dato)) / 86_400_000)} kalenderdager`;

/** Referatet fra et byggemøte, lagt til i sporet for fristforlengelsen. */
const referatLagtTil = (navn: string, sendt: string, nr: number): Handling => ({
  handling: 'registrert_brev',
  part: 'BH',
  sporene: ['frist'],
  sendt,
  korrespondansetype: 'moetereferat',
  beskrivelse: `Referat fra byggemøte ${nr}`,
  navn,
});

/** Kontrollerer hvilke vedlegg TEs team har ubundne i mellomlageret i saken. */
function mellomlageretFor(te: Side, saksrute: string) {
  return async (hva: string, forventet: string[]) => {
    const sti = new URL(saksrute).pathname.split('/').filter(Boolean);
    const svar = await te.evaluate(
      async ([prosjekt, sak]: string[]) => {
        const r = await fetch(`/api/kjerne/saker/${sak}/vedlegg`, {
          headers: { 'X-Project-ID': prosjekt },
        });
        return { status: r.status, kropp: await r.json() };
      },
      sti
    );
    const ubundne = (
      (svar.kropp.vedlegg ?? []) as { filnavn: string; bundet_av_event_id: string | null }[]
    )
      .filter((v) => !v.bundet_av_event_id)
      .map((v) => v.filnavn)
      .sort();
    console.log(`TE  ubundne vedlegg ${hva}: ${svar.status} ${JSON.stringify(ubundne)}`);
    if (svar.status !== 200 || JSON.stringify(ubundne) !== JSON.stringify(forventet))
      throw new Error(`Mellomlageret ${hva}: ventet ${JSON.stringify(forventet)}`);
  };
}

/** Venter til handlingen har slettet `antall` vedlegg fra mellomlageret. */
function slettingerFor(te: Side) {
  return async (antall: number, handling: () => Promise<void>) => {
    let slettet = 0;
    const ferdig = te.waitForResponse(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (r: any) => r.request().method() === 'DELETE' && r.status() === 200 && ++slettet === antall,
      { timeout: 30_000 }
    );
    await Promise.all([ferdig, handling()]);
  };
}

/**
 * Byggherrens tidligere svar etter punktet, i svarskjemaet (VS-U178 og VS-U180). Ingenting er valgt på
 * forhånd. Gir teksten i den første lista.
 */
async function tidligereSvar(bh: Side, punkt: string, forventet: string[]): Promise<string> {
  const navnet = new RegExp(`^Byggherrens tidligere svar etter punkt\\s${punkt.replaceAll('.', '\\.')}$`);
  const lista = bh.getByRole('list', { name: navnet }).first();
  await lista.waitFor({ timeout: 30_000 });
  const teksten = ((await lista.innerText()) as string).replace(/\s+/g, ' ');
  console.log(`BH  tidligere svar etter punkt ${punkt}: ${teksten}`);
  for (const f of forventet)
    if (!teksten.includes(f)) throw new Error(`Tidligere svar etter punkt ${punkt} mangler «${f}»: ${teksten}`);
  return teksten;
}

/**
 * Innsigelsen mot et varsel kravet ikke bygger på lenger. Den står i svarskjemaet med det den gjaldt,
 * og ikke som en egen linje i «Varsler og datoer» (#3655).
 */
const visInnsigelsen =
  (navn: string, forventet: string[] | null): NonNullable<Testsak['iNettleseren']> =>
  async ({ te, bh, saksrute, ut }) => {
    for (const [side, part] of [
      [te, 'te'],
      [bh, 'bh'],
    ] as const) {
      await side.goto(saksrute);
      await side.getByText('Varsler og datoer').first().click({ timeout: 30_000 });
      await side.screenshot({ path: `${ut}/${navn}-${part}.png`, fullPage: true });
      if (await side.getByText(/Byggherren gjorde gjeldende i/).count())
        throw new Error(`«Varsler og datoer» har linja om innsigelsen hos ${part}`);
    }
    await bh.getByRole('main').getByRole('button', { name: /^(Svar på kravet|Send nytt svar)/ }).first().click();
    await bh.getByRole('button', { name: 'Se brevet før sending' }).first().waitFor({ timeout: 30_000 });
    if (forventet) await tidligereSvar(bh, '34.4', ['brev', ...forventet]);
    else if (await bh.getByText(/^Byggherrens tidligere svar etter punkt\s34\.4/).count())
      throw new Error('Skjemaet viser svaret på et varsel ingen kravpost trenger');
    await bilderIToBredder(bh, `${ut}/${navn}-skjema-bh`);
    await kontrollerAxe(bh, 'svaret med den tidligere innsigelsen');
  };

/** Byggherren har ingen innsigelse denne gangen, i hvert spørsmål som står i skjemaet. */
const svarPaaNytt = async (bh: Side): Promise<void> => {
  const svarene = bh.getByRole('radio', { name: /^(Ingen innsigelse|Ja)$/ });
  for (const svaret of await svarene.all()) await svaret.check();
};

/**
 * Byggherrens innsigelse mot varslene for hele kravet, i svarskjemaet for hvert spor i `sporene` (#3454).
 * `etter` er det totalentreprenøren sender etter svaret, og `velg` er svaret som prøves i skjemaet.
 */
function innsigelsenISvaret(x: {
  tittel: string;
  formaal: string;
  kategori: { hovedkategori: string; underkategori: string };
  sporene: ('forhold' | 'frist' | 'vederlag')[];
  etter: (kravene: Handling[]) => Handling[];
  /** Punktene det første svaret hadde en innsigelse etter, per spor. */
  punktene: Partial<Record<'forhold' | 'frist' | 'vederlag', string[]>>;
  velg: (bh: Side) => Promise<void>;
}): Testsak {
  const kravene = (nr: number): Handling[] =>
    [
      {
        handling: 'krav',
        spor: 'forhold',
        ...x.kategori,
        utdypning: nr === 1 ? 'Fundamentet i akse D er flyttet.' : 'Fundamentet i akse D og E er flyttet.',
        navn: `K-g${nr}`,
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ beskrivelse: 'Peling', belop: 180000 }],
        produktivitet: 40000,
        navn: `K-v${nr}`,
      },
      { handling: 'krav', spor: 'frist', frister: [{ frist_id: 1, dager: 8 + 2 * nr }], navn: `K-f${nr}` },
    ].filter(({ spor }) => spor === 'forhold' || x.sporene.includes(spor as 'frist')) as Handling[];
  const svar = {
    forhold: { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: false },
    vederlag: {
      spor: 'vederlag',
      navn: 'S-v1',
      varslet_i_tide: false,
      kravposter: [{ post: 'P1', vurdering: 'godkjent' }],
      produktivitet: { vurdering: 'godkjent', varslet_i_tide: false, begrenset_belop: 10000 },
    },
    frist: {
      spor: 'frist',
      navn: 'S-f1',
      varsel_i_tide: false,
      spesifisering_i_tide: false,
      hindring: true,
      frister: [{ dager: 10, maatte_forstaa: 4 }],
    },
  };
  return {
    tittel: x.tittel,
    formaal: x.formaal,
    spor: x.sporene[0],
    steg: [
      ...kravene(1),
      { handling: 'brev', navn: 'D-svar', svar: x.sporene.map((spor) => svar[spor]) } as Handling,
      ...x.etter(kravene(2)),
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      for (const spor of x.sporene) {
        await bh.goto(saksrute.replace(/spor=\w+/, `spor=${spor}`));
        await bh
          .getByRole('main')
          .getByRole('button', { name: /^(Svar på|Send nytt svar)/ })
          .first()
          .click({ timeout: 30_000 });
        const ikkeValgt = async () => {
          if (await bh.getByRole('radio', { name: 'Varselet kom for sent', checked: true }).count())
            throw new Error(`Innsigelsen er valgt på forhånd i svaret på ${spor} (VS-U146 punkt 12)`);
        };
        for (const punkt of x.punktene[spor] ?? []) {
          if (punkt === '34.1.3') {
            // Svaret står ved den særskilte posten (VS-U184).
            await ikkeValgt();
            await bilderIToBredder(bh, `${ut}/innsigelsen-${spor}-foerste-post`);
            await kontrollerAxe(bh, `skjemaet for ${spor} ved den første posten`);
            await x.velg(bh);
            await bh.getByRole('button', { name: /^Svar på P\d/ }).click({ timeout: 30_000 });
          }
          await tidligereSvar(bh, punkt, ['For sent']);
        }
        await ikkeValgt();
        await bilderIToBredder(bh, `${ut}/innsigelsen-${spor}`);
        await kontrollerAxe(bh, `skjemaet for ${spor}`);
        await x.velg(bh);
        await bilderIToBredder(bh, `${ut}/innsigelsen-${spor}-valgt`);
        await kontrollerAxe(bh, `skjemaet for ${spor} med valget`);
      }
    },
  };
}

/** De fire svarene om varselet, frafallet og det nye svaret i skjemaet for forholdet (#3561, VS-U146 punkt 12). */
const innsigelsenIForholdet = (
  tittel: string,
  hovedkategori: string,
  underkategori: string,
  resultat: string
): Testsak => ({
  tittel,
  formaal:
    '#3561: spørsmålet om varselet i svaret på forholdet, tomt, med en innsigelse og i et nytt svar som ikke gjentar den.',
  spor: 'forhold',
  steg: [
    {
      handling: 'krav',
      spor: 'forhold',
      hovedkategori,
      underkategori,
      navn: 'K-g1',
      utdypning: 'Pelene under bygg B må forlenges.',
    },
  ],
  async iNettleseren({ bh, saksrute, ut, sendSvaret }) {
    const fil = (navn: string) => `${ut}/${underkategori}-${navn}`;
    const vis = async (navn: string) => {
      await bilderIToBredder(bh, fil(navn));
      await kontrollerAxe(bh, `${underkategori}: ${navn}`);
    };
    const svar = (navn: string) => bh.getByRole('radio', { name: navn, exact: true }).check();
    const aapne = async (knappen: string) => {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: knappen }).first().click({ timeout: 30_000 });
      await bh.getByText('Har du en innsigelse mot varselet?').waitFor({ timeout: 30_000 });
    };
    await aapne('Svar på påberopelsen');
    await vis('tomt');
    await svar('Varselet mangler, og kom uansett for sent');
    await svar(resultat);
    await vis('innsigelsen');
    await bh.getByRole('textbox', { name: /Varselet punkt\s32\.2/ }).fill('Vi har ikke mottatt noe varsel.');
    await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
    await tilFramleggingen(bh);
    await vis('brevet');
    await sendSvaret();
    await aapne('Send nytt svar');
    await vis('nytt-svar');
    await svar('Ingen innsigelse');
    await vis('nytt-svar-uten');
  },
});

const PAALEGGET_VIS_TIL: Handling = {
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
  utdypning: 'Byggherren har pålagt endringen i møte og på nye tegninger.',
};
/** En ny påberopelse som selv er varselet, så den bygger på et nyere varsel enn den forrige. */
const PAALEGGET_IGJEN: Handling = { ...PAALEGGET_VIS_TIL, navn: 'K-g2' };
const FRISTSVARET_VIS_TIL = { spor: 'frist', varsel_i_tide: true, spesifisering_i_tide: true, hindring: true, dager: 10 };

/** Siden uten vannrett rulling, i to bredder, med axe. */
async function visTilBildene(side: Side, sti: string, hva: string) {
  await bilderIToBredder(side, sti);
  await side.setViewportSize({ width: 390, height: 844 });
  const bredde = await side.evaluate(() => document.documentElement.scrollWidth);
  if (bredde > 390) throw new Error(`${hva} ruller vannrett på 390 px, målt ${bredde} px`);
  await kontrollerAxe(side, `${hva}, 390 px`);
  await side.setViewportSize({ width: 1440, height: 900 });
  await kontrollerAxe(side, hva);
}

/** «Vis til» i svarskjemaet, brevet med setningen og de tidligere svarene på saken for begge parter. */
async function visTilProeven(
  { te, bh, saksrute, ut }: Nettleseren,
  t: {
    fil: string;
    knapp: RegExp;
    gruppe: string;
    nei: string;
    setning: RegExp;
    resten?: (bh: Side) => Promise<void>;
  }
) {
  const vent = { timeout: 30_000 };
  for (const [navn, side] of [['te', te], ['bh', bh]] as const) {
    await side.goto(saksrute);
    const utfellingen = side.getByRole('button', { name: /tidligere svar/ }).first();
    await utfellingen.waitFor(vent);
    await visTilBildene(side, `${ut}/vis-til-${t.fil}-sak-lukket-${navn}`, `saken for ${navn}`);
    await utfellingen.click();
    await visTilBildene(side, `${ut}/vis-til-${t.fil}-sak-${navn}`, `de tidligere svarene for ${navn}`);
  }
  await bh.getByRole('main').getByRole('button', { name: t.knapp }).first().click(vent);
  const gruppen = bh.getByRole('group', { name: t.gruppe, exact: true });
  await gruppen.waitFor(vent);
  const knappene = bh.getByRole('button', { name: /^Vis til/ });
  // Et nytt svar på samme krav kan være fylt ut fra det forrige, og da står feltet alt.
  const besvart = (await gruppen.locator('input:checked').count()) > 0;
  if (!besvart && (await knappene.count())) throw new Error('«Vis til» står før spørsmålet er besvart');
  await bh.evaluate(() => window.scrollTo(0, 0));
  await visTilBildene(bh, `${ut}/vis-til-${t.fil}-skjema-ubesvart`, 'skjemaet før svaret');
  await gruppen.getByRole('radio', { name: t.nei }).check();
  await knappene.first().click();
  await knappene.first().click();
  const feltet = bh.locator('textarea:focus');
  const verdien = await feltet.inputValue();
  if (!t.setning.test(verdien)) throw new Error(`Feil setning i begrunnelsen: ${verdien}`);
  await t.resten?.(bh);
  await bh.evaluate(() => window.scrollTo(0, 0));
  await visTilBildene(bh, `${ut}/vis-til-${t.fil}-skjema`, 'skjemaet med setningen');
  if (!t.resten) return;
  await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
  await tilFramleggingen(bh);
  await bh.getByText(verdien).first().waitFor(vent);
  await visTilBildene(bh, `${ut}/vis-til-${t.fil}-brev`, 'brevet med setningen');
}

export const TESTSAKER: Record<string, Testsak> = {
  ...FORLOEPENE,
  'varsler-i-begge-spor': {
    tittel: 'Fjell i byggegropa',
    formaal:
      '#3644, KO-40: to varsler i ett brev i en eksisterende sak, med egne svar (VS-U127, VS-U146 punkt 8 og 16, VS-U163, #3092).',
    spor: 'vederlag',
    steg: [{
      handling: 'krav',
      spor: 'forhold',
      hovedkategori: 'svikt',
      underkategori: 'grunnforhold',
      navn: 'K-g1',
      utdypning: 'Det er fjell der grunnundersøkelsen viste løsmasser.',
    }],
    async iNettleseren({ te, bh, saksrute, ut, iSaken, sendSvaret }) {
      const vent = { timeout: 30_000 };
      const { origin, pathname } = new URL(saksrute);
      const sak = await iSaken(pathname.split('/').at(-1)!);
      const siden = (spor: string) => `${origin}${pathname}?spor=${spor}`;
      const trykk = (side: Side, name: string) => side.getByRole('button', { name, exact: true }).click(vent);
      const vederlag = 'vederlagsjustering';
      const frist = 'fristforlengelse';
      const leggTil = async (navn: string) => {
        await trykk(te, 'Legg til et varsel');
        await te.getByRole('radio', { name: new RegExp(`^Varsel om ${navn} `) }).check(vent);
        await trykk(te, 'Ferdig');
      };
      const les = async (side: Side, bare?: string) => {
        const name = new RegExp(`^Varsel om ${bare ?? `${vederlag} og ${frist}`} i sak `);
        const brev = side.getByRole('article', { name }).getByTestId('laast-tekst');
        const tekst = (await brev.innerText(vent)).replace(/\s+/g, ' ');
        const har = (hva: string) => tekst.includes(`Totalentreprenøren varsler krav om ${hva}.`);
        if (har('justering av vederlaget etter NS 8407 punkt 34.1.2') !== (bare !== frist) ||
            har('fristforlengelse etter NS 8407 punkt 33.4') !== (bare !== vederlag))
          throw new Error(`Feil varsler i brevet: ${tekst}`);
      };
      const seBrevet = async (bare?: string) => {
        await trykk(te, 'Se brevet før sending');
        await les(te, bare);
        const tap = te.getByText(/Varselet etter punkt\s33\.4 sendes i dag\..*Kravet kan tapes hvis varselet kommer for sent\./);
        await tap.waitFor({ ...vent, state: bare === vederlag ? 'hidden' : 'visible' });
      };

      for (const [foerst, sist, hjemler] of [
        [vederlag, frist, ['34.1.2', '33.4']],
        [frist, vederlag, ['33.4', '34.1.2']],
      ] as const) {
        await te.goto(siden('vederlag'));
        await trykk(te, 'Send varsel om vederlagsjustering');
        await leggTil(frist);
        await trykk(te, `Endre varsel om ${sist}`);
        await trykk(te, `Fjern varsel om ${sist}`);
        await seBrevet(foerst);
        await te.getByRole('link', { name: 'Tilbake til utkastet' }).click(vent);
        await leggTil(sist);
        if (foerst === frist) {
          for (const navn of [vederlag, frist])
            await te.getByText(`Varsel om ${navn} er gitt i brev 2.`, { exact: true }).waitFor(vent);
          const ja = te.getByRole('group', { name: /^Er årsaken til at fremdriften hindres/ })
            .getByRole('radio', { name: 'Ja', exact: true });
          await ja.check(vent);
          await te.getByRole('link', { name: /^Tilbake til vederlagsjusteringen/ }).click(vent);
          await trykk(te, 'Fortsett utkastet');
          if (!(await ja.isChecked(vent))) throw new Error('Utkastet mistet svaret om samme årsak');
        }
        await seBrevet();
        await te.screenshot({ path: `${ut}/ko-40-${foerst}-foerst.png`, fullPage: true });
        const foer = (await sak.bane.journal()).length;
        await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
        await trykk(te, 'Send til byggherren');
        await trykk(te, 'Tilbake til saken');
        const nye = (await sak.utledning()).journal.slice(foer);
        const [rad] = nye;
        if (nye.length !== 1 || rad.art !== 'dokument' || rad.type !== 'dokument_registrert')
          throw new Error(`Ventet én journalrad for varslene, fikk ${nye.map((r) => r.type)}`);
        const { utsagn } = rad.dokument;
        if (utsagn.length !== 2 || utsagn[0].id === utsagn[1].id ||
            utsagn.some((u, i) => u.art !== 'varsel' || u.hjemmel !== hjemler[i]))
          throw new Error(`Feil utsagn i varselbrevet: ${JSON.stringify(utsagn)}`);
        for (const [spor, navn] of [['vederlag', vederlag], ['frist', frist]] as const) {
          await bh.goto(siden(spor));
          const iTraaden = bh.locator(`[data-brev-id="${rad.id}"]`);
          await iTraaden.getByText('Varsel om vederlagsjustering og fristforlengelse', { exact: true }).click(vent);
          await bh.locator(`[data-brev-id="${rad.id}"][aria-current="true"]`).waitFor(vent);
          await les(bh);
          if (foerst === frist) continue;
          await trykk(bh, `Svar på varselet om ${navn}`);
          await bh.getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check(vent);
          await trykk(bh, 'Se brevet før sending');
          await sendSvaret();
          const svar = (await sak.utledning()).spor[spor].svarPaaVarsler;
          if (svar.length !== 1 || svar[0].gjelder !== utsagn[spor === 'vederlag' ? 0 : 1].id)
            throw new Error(`Svaret på varselet om ${navn} gjelder ikke riktig utsagn`);
        }
      }
    },
  },
  'dagene-ved-fristen': {
    tittel: 'Flytting av sjakt for heis B',
    formaal:
      '#3687 del 5: dagene i en annen sak ved fristen før og etter at endringsordren er sendt, og ny frist når endringsordren har svart på kravet (EO-U77 punkt 1 og 2, KA-U77).',
    spor: 'frist',
    steg: FRISTKRAVET('Byggherren har pålagt flytting av sjakten for heis B.', 10),
    async iNettleseren({ te, bh, saksrute, ut, kall, iSaken }) {
      const vent = { timeout: 30_000 };
      const { origin, pathname } = new URL(saksrute);
      const prosjektet = pathname.split('/').slice(0, -1).join('/');
      const fristsiden = `${origin}${pathname}?spor=frist`;
      // KOE-2 er godkjent. I KOE-3 er forholdet avslått, så sammenfallet om dagene er betinget.
      for (const [sakstittel, beskrivelse, dager, resultat] of [
        ['Ny trasé for overvann', 'Byggherren har pålagt ny trasé for overvannet.', 5, 'godkjent'],
        ['Ny plassering av sluk', 'Byggherren har pålagt ny plassering av slukene.', 4, 'avslaatt'],
      ] as const) {
        const opprettet = await kall('TE', '/api/kjerne/saker', {
          kommando_id: crypto.randomUUID(),
          kommando: { type: 'opprett_sak', sakstittel },
        });
        const annen = await iSaken((opprettet.kropp as { sak_id: string }).sak_id);
        for (const steg of [
          ...FRISTKRAVET(beskrivelse, dager),
          {
            handling: 'brev',
            navn: 'D1',
            svar: [
              { spor: 'forhold', navn: 'S-g1', resultat, varslet_i_tide: true },
              {
                spor: 'frist',
                navn: 'S-f1',
                varsel_i_tide: true,
                spesifisering_i_tide: true,
                hindring: true,
                frister: [{ dager }],
              },
            ],
          },
        ]) {
          const utfall = await annen.send(steg);
          if (!utfall?.godtatt)
            throw new Error(`${steg.handling} ble avvist: ${JSON.stringify(utfall)}`);
        }
      }
      const vis = async (navn: string, adressen: string, nyFrist: string | null, ...tekster: string[]) => {
        for (const [hvem, side] of [['te', te], ['bh', bh]] as const) {
          await side.goto(adressen);
          const kortet = side.getByRole('region', { name: /Overtakelse$/ }).first();
          await kortet.waitFor(vent);
          const tekst = (await kortet.innerText()).replace(/\s+/g, ' ');
          for (const t of tekster)
            if (!tekst.includes(t)) throw new Error(`Mangler «${t}» ved fristen for ${hvem}: ${tekst}`);
          const vist = tekst.match(/ny frist (\d+\. \w+ \d{4})/)?.[1] ?? null;
          if (vist !== nyFrist) throw new Error(`Ny frist for ${hvem} er ${vist}, ikke ${nyFrist}: ${tekst}`);
          await bildene(side, ut, navn)(hvem);
        }
      };
      const betinget =
        'Byggherren har bare godkjent 4 dager subsidiært i sak KOE-3, fordi forholdet ikke er godkjent.';
      const senere = 'Fristen flyttes først når dagene står i en endringsordre som er sendt.';
      await vis('avtalt', fristsiden, '26. august 2027', 'Byggherren har godkjent 5 dager i sak KOE-2.', betinget, senere);

      await te.goto(fristsiden);
      await te.getByRole('button', { name: /^Oppdater kravet/ }).first().click(vent);
      await te.getByText(/^(5 dager i sak KOE-2 og 4 dager subsidiært godkjent i sak KOE-3|4 dager subsidiært godkjent i sak KOE-3 og 5 dager i sak KOE-2) flytter ikke fristen ennå$/).waitFor(vent);
      await bildene(te, ut, 'skjemaet')('raden');
      await te.getByRole('button', { name: /^Endre .*Overtakelse/ }).click(vent);
      await te.getByText(/Byggherren har godkjent 5 dager i sak/).first().waitFor(vent);
      await bildene(te, ut, 'skjemaet')('posten');

      await bh.goto(`${origin}${prosjektet}/endringsordre`);
      const trykk = (navn: string | RegExp) => bh.getByRole('button', { name: navn }).first().click(vent);
      for (const kode of ['KOE-1', 'KOE-2']) {
        await trykk('Legg til sak');
        await trykk(new RegExp(kode));
      }
      await bh.getByLabel('Tittel').fill('Sjakten og overvannet');
      await bh.getByLabel(/^Beskrivelse|^Byggherrens beskrivelse/).first().fill('Sjakten flyttes, og overvannet får ny trasé.');
      // Posten for KOE-2 har de 5 dagene byggherren har godkjent.
      await trykk('Fyll ut F1');
      await bh.getByLabel(/^Antall dager fristen forlenges/).first().fill('10');
      await trykk('Ferdig');
      const eoSak = await sendEndringsordren(bh, `${ut}/endringsordren`);
      await vis(
        'endringsordren', fristsiden, null,
        'Fristen er 31. august 2027', 'Endringsordre EO-1 forlenget fristen med 15 dager.', betinget, senere
      );

      // Totalentreprenøren bestrider posten på 10 dager. Visningen har ikke handlingen.
      const bestrid = async (sakstittel: string, dager: number, foer: Awaited<ReturnType<typeof iSaken>>[] = []) => {
        const opprettet = await kall('TE', '/api/kjerne/saker', {
          kommando_id: crypto.randomUUID(),
          kommando: { type: 'opprett_sak', sakstittel },
        });
        const koe = (opprettet.kropp as { sak_id: string }).sak_id;
        const k = await iSaken(koe);
        for (const bane of (await iSaken(eoSak)).saker.values())
          k.saker.set('EO-1', { ...bane, skriv: async () => {} });
        // Kjernen leser også sakene som har bestridt posten før.
        for (const [i, f] of foer.entries()) k.saker.set(`før ${i}`, f.bane);
        const posten = (await k.saker.get('EO-1')!.journal())
          .flatMap((r) => (r.data.utsagn ?? []) as { id: string; frister?: { dager: number }[] }[])
          .find((p) => p.frister?.some((f) => f.dager === 10));
        k.navn.sett('F1', posten!.id);
        for (const handling of [
          {
            handling: 'krav',
            spor: 'forhold',
            underkategori: 'endringsordre',
            navn: 'K-g1',
            bestrider: { sak: 'EO-1', utsagn: ['F1'] },
          },
          { handling: 'krav', spor: 'frist', frister: [{ frist_id: 1, dager }], navn: 'K-f1' },
        ] as Handling[]) {
          const utfall = await k.send(handling);
          if (!utfall?.godtatt) throw new Error(`Bestridelsen ble avvist: ${JSON.stringify(utfall)}`);
        }
        return { koe, k };
      };
      const { koe, k } = await bestrid('Uenighet om dagene for sjakten', 14);
      // 16. august med de 5 dagene som står, og de 14 i kravet.
      await vis(
        'bestridt', `${origin}${prosjektet}/${koe}?spor=frist`, '4. september 2027',
        'Fristen er 31. august 2027',
        '10 av dagene er bestridt i denne saken, og kravet erstatter dem.'
      );

      // EO-U92 (#3325): kravet er trukket, og en annen sak bestrider posten. Et nytt krav stoppes her.
      const trekket = await k.send({ handling: 'trekk', spor: 'frist' });
      if (!trekket?.godtatt) throw new Error(`Trekket ble avvist: ${JSON.stringify(trekket)}`);
      const nyere = await bestrid('Ny uenighet om dagene for sjakten', 18, [k]);
      await te.goto(`${origin}${prosjektet}/${koe}?spor=frist`);
      const paaTe = (navn: string) => te.getByRole('button', { name: navn, exact: true }).click(vent);
      await paaTe('Send krav om fristforlengelse');
      await te.getByRole('radio', { name: /^2 Overtakelse/ }).check(vent);
      await te.getByLabel('Antall dager du krever').fill('16');
      await te.getByRole('textbox', { name: 'Begrunnelse' }).fill('Flyttingen av sjakten forsinker overtakelsen.');
      await paaTe('Ferdig');
      await paaTe('Se brevet før sending');
      await te
        .getByText(/er bestridt i sak KOE-5 \(«Ny uenighet om dagene for sjakten»\)/)
        .first()
        .waitFor(vent);
      await bildene(te, ut, 'posten-i-en-annen-sak')('te');

      // EO-U92: avslaget er godtatt, byggherren svarer så 12 dager, og en tredje sak bestrider posten.
      const [avslaget] = fristsvaret(1, 0).svar as Record<string, unknown>[];
      for (const handling of [
        fristsvaret(1, 0, true),
        { handling: 'aksept', spor: 'frist', svar: 'S-f1' },
        { handling: 'revisjon', ...avslaget, navn: 'S-f2', erstatter: 'S-f1', frister: [{ dager: 12 }] },
      ] as Handling[]) {
        const utfall = await nyere.k.send(handling);
        if (!utfall?.godtatt) throw new Error(`${handling.handling} ble avvist: ${JSON.stringify(utfall)}`);
      }
      await bestrid('Tredje uenighet om dagene for sjakten', 16, [k, nyere.k]);
      await te.goto(`${origin}${prosjektet}/${nyere.koe}?spor=frist`);
      await te.getByRole('button', { name: /^Godta svaret/ }).first().click(vent);
      await te
        .getByText(/er bestridt i sak KOE-6 \(«Tredje uenighet om dagene for sjakten»\)/)
        .first()
        .waitFor(vent);
      await bildene(te, ut, 'aksepten-av-posten-i-en-annen-sak')('te');
    },
  },
  'endringsordren-som-svar': endringsordrenSomSvar('endring'),
  'endringsordren-som-svar-etter-avslaget': endringsordrenSomSvar('avslag'),
  'endringsordren-som-svar-ved-svikt': endringsordrenSomSvar('svikt'),
  'endringsordren-som-svar-etter-svarene': endringsordrenSomSvar('svar'),
  'endringsordren-som-svar-etter-svarene-og-avslaget': endringsordrenSomSvar('svar-og-avslag'),
  'endringsordren-som-svar-etter-innsigelsen': endringsordrenSomSvar('svar-med-innsigelse'),
  'endringsordren-med-dagene-som-staar': {
    tittel: 'Omlegging av sjakt for heis C',
    formaal:
      '#3325: posten i en ny endringsordre har også fristen det ikke er krevd noe for, og en frist som er trukket, har ingen ny dato (EO-U73, EO-U84).',
    spor: 'frist',
    steg: [
      FRISTKRAVET('Byggherren har pålagt omlegging av sjakten for heis C.', 20)[0]!,
      {
        handling: 'krav',
        spor: 'frist',
        frister: [
          { frist_id: 1, dager: 20 },
          { frist_id: 2, dager: 5 },
        ],
        navn: 'K-f1',
        utdypning: 'Arbeidet ligger på kritisk linje.',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, kall, iSaken }) {
      const vent = { timeout: 30_000 };
      const { origin, pathname } = new URL(saksrute);
      const prosjektet = pathname.split('/').slice(0, -1).join('/');
      const trykk = (navn: string | RegExp) => bh.getByRole('button', { name: navn }).first().click(vent);
      const nyEndringsordre = async (kode: string, tittel: string) => {
        await bh.goto(`${origin}${prosjektet}/endringsordre`);
        await trykk('Legg til sak');
        await trykk(new RegExp(kode));
        await bh.getByLabel('Tittel').fill(tittel);
        await bh.getByLabel(/^Beskrivelse|^Byggherrens beskrivelse/).first().fill('Sjakten for heis C legges om.');
      };
      const feltene = () => bh.locator('input[inputmode="numeric"]');
      await nyEndringsordre('KOE-1', 'Sjakten for heis C');
      await trykk('Fyll ut F1');
      await feltene().nth(0).fill('20');
      await feltene().nth(1).fill('5');
      await trykk('Ferdig');
      const eoSak = await sendEndringsordren(bh, `${ut}/eo-1`);

      // Visningen har ikke handlingen for å bestride en post.
      const opprettet = await kall('TE', '/api/kjerne/saker', {
        kommando_id: crypto.randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: 'Uenighet om dagene for heis C' },
      });
      const koe = (opprettet.kropp as { sak_id: string }).sak_id;
      const k = await iSaken(koe);
      for (const bane of (await iSaken(eoSak)).saker.values())
        k.saker.set('EO-1', { ...bane, skriv: async () => {} });
      const posten = (await k.saker.get('EO-1')!.journal())
        .flatMap((r) => (r.data.utsagn ?? []) as { id: string; frister?: unknown[] }[])
        .find((x) => x.frister);
      k.navn.sett('F1', posten!.id);
      for (const handling of [
        {
          handling: 'krav',
          spor: 'forhold',
          underkategori: 'endringsordre',
          navn: 'K-g1',
          bestrider: { sak: 'EO-1', utsagn: ['F1'] },
        },
        { handling: 'krav', spor: 'frist', frister: [{ frist_id: 1, dager: 40 }], navn: 'K-f1' },
        {
          handling: 'brev',
          navn: 'D1',
          svar: [
            { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
            {
              spor: 'frist',
              navn: 'S-f1',
              varsel_i_tide: true,
              spesifisering_i_tide: true,
              hindring: true,
              frister: [{ dager: 30 }],
            },
          ],
        },
        { handling: 'aksept', spor: 'frist', svar: 'S-f1' },
      ] as Handling[]) {
        const utfall = await k.send(handling);
        if (!utfall?.godtatt) throw new Error(`${handling.handling} ble avvist: ${JSON.stringify(utfall)}`);
      }
      await te.goto(`${origin}${prosjektet}/${koe}?spor=frist`);
      await te.getByText('40 dager').first().waitFor(vent);
      await bildene(te, ut, 'kravet-og-svaret')('te');

      await nyEndringsordre('KOE-2', 'Nye dager for heis C');
      await bh.getByRole('button', { name: /^(Fyll ut|Endre|Rett) F1/ }).first().click(vent);
      const dagene = [await feltene().nth(0).inputValue(), await feltene().nth(1).inputValue()];
      if (dagene.join() !== '30,5') throw new Error(`Posten har ${dagene.join(' og ')} dager, ikke 30 og 5`);
      await bh.getByText('Totalentreprenøren krever ingen endring av dem.', { exact: false }).waitFor(vent);
      await bildene(bh, ut, 'posten')('bh');
      await trykk('Ferdig');
      await sendEndringsordren(bh, `${ut}/eo-2`);
    },
  },
  'veiledningen-ved-tre-krav': {
    tittel: 'Ny plassering av teknisk rom',
    formaal:
      '#3417: tre versjoner av fristkravet med svar. Veiledningen om punkt 33.7 og punkt 5 står bare i det åpne brevet, ved det siste ubesvarte kravet og det siste svaret.',
    spor: 'frist',
    steg: [
      ...FRISTKRAVET('Byggherren har pålagt ny plassering av teknisk rom.', 20),
      fristsvaret(1, 5, true),
      fristkravet(2, 18),
      fristsvaret(2, 8),
      fristkravet(3, 16),
    ],
    async iNettleseren({ te, bh, saksrute, ut, send }) {
      const vent = { timeout: 30_000 };
      const kravet = 'punkt 33.7';
      const svaret = 'punkt 5';
      /** Raden som er åpen, og hvor mange rader teksten står i. */
      const kontroller = async (navn: string, ventet: Record<'te' | 'bh', string | null>) => {
        for (const [hvem, side] of [['te', te], ['bh', bh]] as const) {
          await side.goto(saksrute);
          const rader = side.locator('li[data-brev-id]');
          await rader.first().waitFor(vent);
          const les = async () =>
            (await rader.allInnerTexts()).map((r: string) => r.replace(/\s+/g, ' ')).flatMap((r: string) =>
              [kravet, svaret].filter((v) => r.includes(`(${v})`))
            );
          const vist = await les();
          const forventet = ventet[hvem] ? [ventet[hvem]] : [];
          if (JSON.stringify(vist) !== JSON.stringify(forventet))
            throw new Error(`${navn}, ${hvem}: veiledningen er ${JSON.stringify(vist)}, ikke ${JSON.stringify(forventet)}`);
          await bildene(side, ut, `veiledningen-${navn}`)(hvem);
        }
      };
      await kontroller('ubesvart', { te: kravet, bh: kravet });
      await send(fristsvaret(3, 10));
      await kontroller('besvart', { te: svaret, bh: null });
    },
  },
  'foresporsel-i-epost': {
    tittel: 'Forsinkede tegninger til fasaden',
    formaal:
      '#3629, C5: byggherren viser i innsigelsen etter punkt 33.6.2 til en tidligere e-post. Begge ser de 14 dagene ved forespørselen og det uendrede kravet (VS-U163 punkt 4 og 5, OV-U150).',
    spor: 'frist',
    // SQL daterer brevene ved sending. De faste brevdatoene 20. og 25. oktober 2026 prøves i
    // foresporselomdagene.test.ts og ForesporselOmDagene.test.ts. Bare e-postdatoen angis her.
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'endringsordre', navn: 'K-g1' },
      {
        handling: 'krav',
        spor: 'frist',
        dager: 14,
        navn: 'K-f1',
        utdypning: 'Fasaden må vente i to uker på tegningene.',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret, kall }) {
      const vent = { timeout: 30_000 };
      const emne = 'Forespørsel om dagene for fasaden';
      const epost = /e-post.*\b5\. oktober 2026/i;
      const sak = new URL(saksrute).pathname.split('/').at(-1);
      const journal = async () => {
        const { status, kropp } = await kall('BH', `/api/kjerne/saker/${sak}`);
        if (status !== 200) throw new Error(`Lesing av saken ga ${status}`);
        return (kropp as { journal: { event_id: string; tidsstempel: string; data: unknown }[] }).journal;
      };
      const les = async (side: Side, navn: string, hasText: RegExp) => {
        const ark = side.getByTestId('laast-tekst').filter({ visible: true, hasText });
        await ark.waitFor(vent);
        const { width } = side.viewportSize();
        const bredde = await side.evaluate(() => document.documentElement.scrollWidth);
        if (bredde > width) throw new Error(`${navn} ruller vannrett på ${width} px, målt ${bredde} px`);
        await side.screenshot({ path: `${ut}/c5-${navn}-${width}.png`, fullPage: true });
        return (await ark.innerText()).replace(/\s+/g, ' ').trim();
      };
      const kravtekst = /Fasaden må vente i to uker på tegningene\./;
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.goto(saksrute);
      const krav = await les(bh, 'opprinnelig-krav', kravtekst);
      if (!krav.includes('14 dager') || /forespørsel|33\.6\.2|\b5\. oktober 2026/i.test(krav))
        throw new Error(`Feil utgangspunkt for C5 i brev 2: ${krav}`);
      const opprinnelig = (await journal()).at(-1)!;
      const kravdatoer = (['long', 'short'] as const).map((month) =>
        new Date(opprinnelig.tidsstempel).toLocaleDateString('nb-NO', {
          day: 'numeric', month, year: 'numeric', timeZone: 'Europe/Oslo',
        })
      );

      await bh.getByRole('button', { name: 'Legg til dokument' }).click(vent);
      await bh.getByRole('radio', { name: 'E-post', exact: true }).check();
      await bh.getByLabel('Datoen det ble sendt').fill('2026-10-05');
      await bh.locator('input[type=file]').setInputFiles({
        name: 'foresporsel.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
      });
      await bh.getByRole('button', { name: 'Fjern foresporsel.pdf', exact: true }).waitFor(vent);
      await bh.getByRole('radio', { name: 'Byggherren', exact: true }).check();
      await bh.getByRole('combobox', { name: 'Hva er det?' }).selectOption('foresporsel');
      await bh.getByRole('radio', { name: 'Fristforlengelse', exact: true }).check();
      await bh.getByRole('textbox', { name: /Kort beskrivelse/ }).fill(emne);
      await bh.getByRole('button', { name: 'Legg til', exact: true }).first().click();
      await bh.getByText('Dokumentet er lagt til.').waitFor(vent);

      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet', exact: true }).click(vent);
      const valg = bh.getByRole('checkbox', { name: epost });
      await valg.waitFor(vent);
      if (await valg.isChecked()) throw new Error('Dokumentet alene har valgt forespørselen for byggherren');
      await valg.check();
      await bh.getByRole('radio', { name: /Svarte for sent/ }).check();
      for (const name of [
        'Ble det varslet uten ugrunnet opphold?',
        'Er fremdriften hindret av forholdet?',
        'Ble kravet spesifisert uten ugrunnet opphold?',
      ]) {
        await bh.getByRole('group', { name }).getByRole('radio', { name: 'Ja', exact: true }).check();
      }
      await bh.getByLabel('Godkjente dager').fill('14');
      await bilderIToBredder(bh, `${ut}/c5-innsigelse`);
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      const svar = await les(bh, 'kontroll', /33\.6\.2/);
      if (!epost.test(svar) || !/for sent/i.test(svar) || !/tapt/i.test(svar))
        throw new Error(`Feil innsigelse mot svaret på e-posten: ${svar}`);
      await sendSvaret();
      const etter = await journal();
      const tidligere = etter.find((rad) => rad.event_id === opprinnelig.event_id);
      if (JSON.stringify(tidligere) !== JSON.stringify(opprinnelig))
        throw new Error('Journalraden for det opprinnelige kravet er endret etter innsigelsen');
      console.log(`C5: e-post 2026-10-05, krav ${opprinnelig.tidsstempel}, svar ${etter.at(-1)!.tidsstempel}`);

      for (const [part, side] of [['te', te], ['bh', bh]] as const) {
        for (const width of [1440, 390]) {
          await side.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          await side.goto(saksrute);
          const traad = side.getByRole('list', { name: /^Brevene/ });
          const rad = traad.getByRole('listitem').filter({ has: side.getByRole('button', { name: new RegExp(emne) }) });
          const tekst = (await rad.innerText(vent)).replace(/\s+/g, ' ');
          if (!/\b5\. (oktober|okt\.) 2026/.test(tekst) || !kravdatoer.some((d) => tekst.includes(d)) ||
              !/\b14 dager/.test(tekst) || /svaret mangler|ikke besvart|venter på svar/i.test(tekst))
            throw new Error(`${part} ser feil kobling ved forespørselen: ${tekst}`);
          const aapne = async (name: RegExp) => {
            const knapp = traad.getByRole('button', { name });
            await knapp.waitFor(vent);
            if ((await knapp.getAttribute('aria-expanded')) !== 'true') await knapp.click();
          };
          if (width === 390) await aapne(/Svar på krav om fristforlengelse/i);
          erLagtFram(part, await les(side, `svar-${part}`, /33\.6\.2/), svar);
          await aapne(/brev 2, Krav om fristforlengelse/i);
          erLagtFram(part, await les(side, `krav-${part}`, kravtekst), krav);
        }
      }
    },
  },
  'frist-etter-godtatt-innsigelse': {
    tittel: 'Borede peler ved østfløyen',
    formaal:
      '#3629 C1. De 14 betingede dagene faller bort når innsigelsen etter punkt 32.2 godtas. En senere godkjenning av forholdet gir dem ikke virkning igjen (VS-U169, GFK-U54).',
    spor: 'frist',
    // Brevene dateres av serveren. 10.–13. oktober 2026 prøves i server/tester/fristc1.test.ts.
    steg: [{
      handling: 'krav',
      spor: 'forhold',
      underkategori: 'irregulaer_endring',
      navn: 'K-g1',
      utdypning: 'Byggherren påla borede peler ved østfløyen.',
    }],
    async iNettleseren({ te, bh, godkjenner, saksrute, ut, kall, send, leggFram }) {
      const vent = { timeout: 30_000 };
      const { origin, pathname } = new URL(saksrute);
      const sti = `/api/kjerne/saker/${pathname.split('/').at(-1)}`;
      const siden = (spor: string) => `${origin}${pathname}?spor=${spor}`;
      const bredder = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
      const bilde = async (side: Side, navn: string) => {
        const { width } = side.viewportSize();
        const bredde = await side.evaluate(() => document.documentElement.scrollWidth);
        if (bredde > width) throw new Error(`${navn} ruller vannrett på ${width} px, målt ${bredde} px`);
        await side.screenshot({ path: `${ut}/c1-${navn}-${width}.png`, fullPage: true });
      };
      const tekst = async (felt: Side): Promise<string> =>
        (await felt.innerText(vent)).replace(/\s+/g, ' ').trim();
      const les = async (side: Side, ...krav: RegExp[]) => {
        const brev = side.getByTestId('laast-tekst').filter({ visible: true, hasText: krav[0] });
        const lest = await tekst(brev);
        for (const del of krav)
          if (!del.test(lest)) throw new Error(`C1 mangler ${del} i «${lest}»`);
        return lest;
      };
      const journal = async () => {
        const { status, kropp } = await kall('TE', sti);
        if (status !== 200) throw new Error(`C1 lesing av journal ga ${status}`);
        return (kropp as { journal: { event_id: string; data: unknown }[] }).journal;
      };
      const pakke = async (id: string) => {
        const { status, kropp } = await kall('BH', `${sti}/godkjenninger`);
        if (status !== 200) throw new Error(`C1 lesing av godkjenninger ga ${status}`);
        const pakker = (kropp as { godkjenninger: Sakspakke[] }).godkjenninger;
        const p = pakker.find((p) => p.handling?.event_id === id);
        if (p?.handling?.handling !== 'godkjent') throw new Error('C1 mangler godkjenning av brevet');
        return { verdi: p.verdi, fullmakt: p.handling.fullmakt };
      };
      const sendFraTe = async () => {
        await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
        const svar = te.waitForResponse((r: Side) =>
          r.request().method() === 'POST' && r.url().endsWith(`${sti}/kommandoer`));
        await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click(vent);
        if ((await svar).status() !== 201) throw new Error(`C1 sending ga ${(await svar).status()}`);
        await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor(vent);
      };

      await te.goto(siden('frist'));
      await te.getByRole('button', { name: 'Send krav om fristforlengelse' }).click(vent);
      await te.getByRole('radio', { name: /Overtakelse/ }).check(vent);
      await te.getByLabel('Antall dager du krever').fill('14');
      await te.getByRole('button', { name: 'Ferdig', exact: true }).click();
      await te.getByRole('textbox', { name: 'Begrunnelse' }).fill('Boringen forsinker overtakelsen med to uker.');
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await les(te, /Boringen forsinker/, /Overtakelse/, /14 dager/, /33\.4/);
      await bilde(te, 'krav');
      await sendFraTe();
      const kravbrev = (await journal()).at(-1)!;

      // Skjemaene for forhold og frist skriver hvert sitt brev. C1 krever begge svar i brev 3.
      // Saksruta legger det samlede brevet fram, og godkjenneren åpner og sender det i nettleseren.
      await send({
        handling: 'brev', navn: 'D3',
        svar: [
          { spor: 'forhold', navn: 'S-g1', resultat: 'paalegg_frafalt', varslet_i_tide: false,
            utdypning: 'Vi mener at pålegget ble varslet for sent.' },
          { spor: 'frist', navn: 'S-f1', varsel_i_tide: true, spesifisering_i_tide: true,
            hindring: true, dager: 14 },
        ],
      });
      const svarbrev = (await journal()).at(-1)!;
      const foer = await pakke(svarbrev.event_id);
      // Saksruta har overtakelse 16. august 2027 og 1 000 kr per hverdag, med to søndager i perioden.
      const [rad] = foer.verdi.frister;
      if (foer.verdi.frister.length !== 1 || rad?.fristId !== 1 || rad.dager !== 14 ||
          rad.hverdager !== 12 || rad.sats !== 1000 || rad.verdi !== 12000 ||
          foer.verdi.beloep !== 12000 || foer.fullmakt?.art !== 'beloep' || foer.fullmakt.beloep !== 12000)
        throw new Error(`C1 feil fullmakt for 14 dager: ${JSON.stringify(foer)}`);

      const lestFoer = new Map<number, string>();
      const begge = async (steg: 'betinget' | 'godtatt' | 'revidert') => {
        for (const [part, side] of [['te', te], ['bh', bh]] as const) {
          for (const bredde of bredder) {
            await side.setViewportSize(bredde);
            if (steg === 'revidert') {
              await side.goto(siden('forhold'));
              await side.getByText(/Byggherren er enig/).first().waitFor(vent);
              await side.getByText(/Totalentreprenøren godtok det i brev 4/).first().waitFor(vent);
              await bilde(side, `revidert-forhold-${part}`);
            }
            await side.goto(siden('frist'));
            const kort = side.getByRole('region', { name: 'Kravet og svaret', exact: true });
            const oversikt = await tekst(kort);
            if (!/Overtakelse/.test(oversikt) || !/14 dager/.test(oversikt) ||
                !/hvis|dersom|betinget|subsidiært/i.test(oversikt))
              throw new Error(`C1 ${steg}, ${part}: mangler de betingede dagene i oversikten: ${oversikt}`);
            const datoer = side.getByRole('region', { name: 'Varsler og datoer', exact: true });
            // OV-U144 og VS-U163. Også det bortfalte kravet viser kilden fra kravbrevet.
            await datoer.waitFor(vent);
            if (!(await datoer.locator('details[open]').count()))
              await datoer.locator('summary').click(vent);
            const varsel = await tekst(datoer.getByRole('listitem'));
            if (!/Varsel om fristforlengelse Gitt med kravet i brev 2$/i.test(varsel))
              throw new Error(`C1 ${steg}: ${part} ser feil varsel i tidslinjen: ${varsel}`);
            if (steg !== 'betinget') {
              await side.getByRole('note').filter({ hasText: /32\.2.*godtatt i brev 4.*falt bort/i }).first().waitFor(vent);
              if (await side.getByRole('button', { name: /^(Godta svaret|Velg forsering)/ }).count())
                throw new Error(`C1 ${steg}: ${part} kan fortsatt bruke det bortfalte kravet`);
            }
            await bilde(side, `${steg}-oversikt-${part}`);
            for (const [nr, brev, tegn] of [
              [2, kravbrev, [/Boringen forsinker/, /14 dager/, /Overtakelse/]],
              [3, svarbrev, [/frafaller pålegget/i, /32\.2.*kom for sent/i, /14 dager/]],
            ] as const) {
              const valg = side.locator(`[data-brev-id="${brev.event_id}"]`);
              await valg.waitFor(vent);
              if ((await valg.getAttribute('aria-current')) !== 'true')
                await valg.getByRole('heading', { level: 4 }).getByRole('button').click(vent);
              const lest = await les(side, ...tegn);
              if (nr === 3) {
                const vilkaar = /hvis varselet etter punkt 32\.2 kom i tide|del 2 gjelder bare dersom innsigelsen|forholdet gir grunnlag for kravet/gi;
                if (lest.match(vilkaar)?.length !== 1) throw new Error(`C1 ventet ett vilkår i brev 3: ${lest}`);
              }
              if (!lestFoer.has(nr)) lestFoer.set(nr, lest);
              erLagtFram(`C1 ${steg} brev ${nr} ${part}`, lest, lestFoer.get(nr)!);
              if (steg !== 'godtatt') await bilde(side, `${steg}-brev-${nr}-${part}`);
            }
          }
          await side.setViewportSize(bredder[0]);
        }
      };
      await begge('betinget');
      await te.goto(siden('forhold'));
      await te.getByRole('button', { name: /^Godta svaret/ }).first().click(vent);
      await les(te, /godtar/i, /godtar.*innsigelse etter punkt 32\.2/i, /kravet om fristforlengelse.*faller bort/i, /saken er fortsatt åpen/i);
      await bilde(te, 'godta-innsigelsen');
      await sendFraTe();
      await begge('godtatt');
      const godtatt = await journal();
      for (const brev of [kravbrev, svarbrev]) {
        if (JSON.stringify(godtatt.find(r => r.event_id === brev.event_id)) !== JSON.stringify(brev))
          throw new Error('C1 godtakelsen har endret et tidligere brev');
      }

      await bh.goto(siden('forhold'));
      await bh.getByRole('button', { name: /^Send nytt svar/ }).first().click(vent);
      await bh.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).check(vent);
      await bh.getByRole('radio', { name: /^Enig/ }).check(vent);
      await tidslinjaHar(bh, ['Svar på forholdet og kravet om fristforlengelse', 'Godtar svaret på forholdet', 'Svaret sendes']);
      await bilderIToBredder(bh, `${ut}/c1-tidslinje`);
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click(vent);
      await tilFramleggingen(bh);
      const revisjon = await les(bh, /Byggherren har ingen innsigelse mot varselet\./);
      if (/14 dager/.test(revisjon)) throw new Error('C1 revisjonen gjenoppliver de 14 dagene');
      await bh.getByText('Ubegrenset fullmakt', { exact: true }).first().waitFor(vent);
      await bilderIToBredder(bh, `${ut}/c1-framlegging`);
      await leggFram();
      await aapneFraKoen(godkjenner, origin);
      await godkjenner.getByRole('checkbox', { name: /Jeg har ubegrenset fullmakt/ }).waitFor(vent);
      await bilderIToBredder(godkjenner, `${ut}/c1-fullmakt`);
      await sendBrevet(godkjenner);
      const etter = await journal();
      if (etter.length !== godtatt.length + 1 || JSON.stringify(etter.slice(0, -1)) !== JSON.stringify(godtatt))
        throw new Error('C1 revisjonen har endret journalen for de tidligere brevene');
      const { verdi, fullmakt } = await pakke(etter.at(-1)!.event_id);
      const frist = verdi.deler.find(d => d.spor === 'frist');
      if (verdi.beloep !== null || verdi.frister.length || frist?.kilde !== 'kravet' ||
          frist.ukjent !== 'krav_ikke_sendt' || frist.beloep !== null || fullmakt?.art !== 'ubegrenset')
        throw new Error(`C1 feil fullmakt etter godtakelsen: ${JSON.stringify({ verdi, fullmakt })}`);
      await begge('revidert');
    },
  },
  'fristvarsel-i-epost': {
    tittel: 'Peling i akse D',
    formaal:
      '#3629, BF-20: krav om 20 dager med varsel etter punkt 33.4 i en e-post, fra valget til begge parters lesing (VS-U163 punkt 2, OV-U150 punkt 1 og 3).',
    spor: 'frist',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'endringsordre', navn: 'K-g1' },
      { handling: 'varsel', spor: 'frist', sendt: '2026-09-02', korrespondansetype: 'e_post', navn: 'E' },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const eposten = /e-post.*2\. september 2026/i;
      const bredder = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
      const bilde = async (side: Side, navn: string) => {
        const { width } = side.viewportSize();
        const bredde = await side.evaluate(() => document.documentElement.scrollWidth);
        if (bredde > width) throw new Error(`${navn} ruller vannrett på ${width} px, målt ${bredde} px`);
        await side.screenshot({ path: `${ut}/fristvarsel-${navn}-${width}.png`, fullPage: true });
      };
      const les = async (side: Side, navn: string) => {
        const ark = side.getByTestId('laast-tekst').filter({ visible: true, hasText: /20\s+dager/ });
        await ark.waitFor(vent);
        const tekst = (await ark.innerText()).replace(/\s+/g, ' ').trim();
        for (const innhold of [eposten, /33\.4/, /Overtakelse/, /20 dager/, /Pelingen forsinker overtakelsen\./]) {
          if (!innhold.test(tekst)) throw new Error(`${navn} mangler ${innhold} i «${tekst}»`);
        }
        if (/varsler krav om fristforlengelse/i.test(tekst))
          throw new Error(`${navn} varsler på nytt uten at totalentreprenøren valgte det`);
        await bilde(side, navn);
        return tekst;
      };

      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Send krav om fristforlengelse' }).click(vent);
      await te.getByRole('radio', { name: /Overtakelse/ }).check(vent);
      await te.getByLabel('Antall dager du krever').fill('20');
      await te.getByRole('button', { name: 'Ferdig', exact: true }).click();
      await te.getByRole('textbox', { name: 'Begrunnelse' }).fill('Pelingen forsinker overtakelsen.');
      const valg = te.getByLabel(eposten);
      await valg.check(vent);
      const dato = te.getByLabel('Datoen varselet ble sendt');
      if ((await dato.inputValue(vent)) !== '2026-09-02')
        throw new Error('Skjemaet viser feil dato for varselet i e-posten');
      for (const bredde of bredder) {
        await te.setViewportSize(bredde);
        await valg.scrollIntoViewIfNeeded();
        if (!(await valg.isChecked())) throw new Error('Skjemaet mistet valget av e-posten');
        await bilde(te, 'skjema');
      }
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      const kontrollert = te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
      await kontrollert.waitFor(vent);
      const foer = await les(te, 'forhaandsvisning');
      await te.setViewportSize(bredder[0]);
      erLagtFram('Forhåndsvisningen på stor skjerm', await les(te, 'forhaandsvisning'), foer);
      await kontrollert.check();
      const lagret = te.waitForResponse(
        (r: Side) => r.request().method() === 'POST' && r.url().endsWith('/kommandoer')
      );
      await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
      const svar = await lagret;
      if (svar.status() !== 201) throw new Error(`Sending av fristkravet ga ${svar.status()}: ${await svar.text()}`);
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor(vent);
      for (const bredde of bredder) {
        await te.setViewportSize(bredde);
        erLagtFram('Kvitteringen', await les(te, 'kvittering'), foer);
      }
      for (const [part, side] of [['te', te], ['bh', bh]] as const) {
        for (const bredde of bredder) {
          await side.setViewportSize(bredde);
          await side.goto(saksrute);
          // På smal skjerm åpnes brevet i selve raden.
          if (bredde.width === 390) {
            const rad = side.getByRole('button', { name: /^(Les|Lukk) brevet: brev 2,/i });
            await rad.waitFor(vent);
            if ((await rad.getAttribute('aria-expanded')) !== 'true') await rad.click(vent);
          }
          erLagtFram(part, await les(side, part), foer);
        }
      }
    },
  },
  'innsigelsen-ved-paalegg': innsigelsenIForholdet(
    'Pålegg om lengre peler',
    'endring',
    'irregulaer_endring',
    'Frafaller pålegget'
  ),
  'innsigelsen-ved-svikt': innsigelsenIForholdet(
    'Fjell høyere enn antatt',
    'svikt',
    'grunnforhold',
    'Enig'
  ),
  'blankett-forholdet': {
    tittel: 'Manglende rydding av østfløyen',
    formaal:
      '#3161: påberopelsen og svaret på forholdet i blankettform, med for sent varsel etter punkt 32.2, i brevkontrollen, kvitteringen, brevtråden og søket.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren ga pålegg om å rydde østfløyen før montasjen.',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på påberopelsen' }).first().click({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'Varselet kom for sent' }).check();
      await bh.getByRole('radio', { name: 'Avslår', exact: true }).check();
      const varselet = bh.getByRole('textbox', { name: /Varselet punkt\s32\.2/ });
      await varselet.fill('Varselet kom tre uker etter pålegget.');
      await bh.getByRole('textbox', { name: /Byggherrens svar/ }).fill('Ryddingen er en del av kontrakten.');
      await bh.screenshot({ path: `${ut}/blankett-skjema-bh.png`, fullPage: true });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.screenshot({ path: `${ut}/blankett-kontroll-bh.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/blankett-kontroll-bh-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await sendSvaret();
      await bh.screenshot({ path: `${ut}/blankett-sendt-bh.png`, fullPage: true });
      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Finn i brevene' }).click({ timeout: 30_000 });
      // Ordene står bare i begrunnelsen byggherren skrev.
      await te.getByRole('searchbox', { name: 'Finn i brevene' }).fill('tre uker etter');
      await te.getByText('1 av 1', { exact: true }).waitFor({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/blankett-soek-te.png` });
    },
  },
  dokumentene: {
    tittel: 'Omlegging av spunten i akse C',
    formaal:
      '#3561: skjemaet for et dokument med ett og flere punkter, lista over det som ikke er sendt som brev, det sidene sier i stedet for «ikke varslet» og «ikke besvart», og rettingen (OV-U150 punkt 2 og 4).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        dato: '2026-08-25',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ oppgjoersform: 'tilbud', belop: 60000 }],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const siden = (spor: string) => saksrute.replace(/spor=\w+/, `spor=${spor}`);
      const trykk = (side: Side, name: string | RegExp) =>
        side.getByRole('button', { name }).first().click(vent);
      const bilde = (side: Side, navn: string) => bildene(side, ut, 'dokument')(navn);
      const lista = (side: Side) => side.getByRole('region', { name: 'Ikke sendt som brev' });
      const sier = async (hva: string, faktisk: string, forventet: string) => {
        const t = faktisk.replace(/\s+/g, ' ');
        console.log(`    ${hva}: ${t.slice(0, 300)}`);
        if (!t.includes(forventet)) throw new Error(`${hva}: ventet «${forventet}»`);
      };
      const fyllUt = async (side: Side, type: string, fil: string, dato: string, tekst: string) => {
        await side.getByRole('radio', { name: type, exact: true }).check(vent);
        await side.getByLabel('Datoen det ble sendt').fill(dato);
        await side.locator('input[type=file]').setInputFiles({
          name: fil,
          mimeType: 'application/pdf',
          buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
        });
        await side.getByText(fil).waitFor(vent);
        await side.getByRole('textbox', { name: /Kort beskrivelse/ }).fill(tekst);
      };

      // Totalentreprenøren: ett punkt, først tomt med det som mangler.
      await te.goto(siden('frist'));
      await trykk(te, 'Legg til dokument');
      await bilde(te, 'skjema-te');
      await trykk(te, /^Legg til$/);
      await bilde(te, 'mangler-te');
      await fyllUt(te, 'E-post', 'varselet.pdf', '2026-09-03', 'E-post om forsinkelsen');
      await te.getByRole('radio', { name: 'Totalentreprenøren', exact: true }).check();
      await te.getByRole('combobox', { name: 'Hva er det?' }).selectOption('varsel');
      await te.getByRole('radio', { name: /^Varsel om fristforlengelse/ }).check();
      await bilde(te, 'varsel-te');
      await trykk(te, /^Legg til$/);
      await te.getByText('Dokumentet er lagt til.').waitFor(vent);

      // Byggherren: et referat der begge har sagt noe.
      await bh.goto(siden('vederlag'));
      await trykk(bh, 'Legg til dokument');
      await fyllUt(bh, 'Møtereferat', 'referat.pdf', '2026-09-10', 'Referat fra byggemøte 7');
      await bh.getByRole('radio', { name: 'Totalentreprenøren', exact: true }).check();
      await bh.getByRole('combobox', { name: 'Hva er det?' }).selectOption('krav');
      await trykk(bh, 'Legg til et punkt');
      const annet = bh.getByRole('group', { name: 'Punkt 2' });
      await annet.getByRole('radio', { name: 'Byggherren', exact: true }).check();
      await annet.getByRole('combobox', { name: 'Hva er det?' }).selectOption('svar');
      await annet.getByRole('combobox', { name: /Hva svarer det på/ }).selectOption({ index: 1 });
      await bilde(bh, 'punkter-bh');
      await trykk(bh, /^Legg til$/);
      await bh.getByText('Dokumentet er lagt til.').waitFor(vent);

      // Lista er lik for begge, og sidene sier at det finnes et dokument.
      for (const spor of ['forhold', 'vederlag', 'frist']) {
        const tekster: string[] = [];
        for (const [navn, side] of [['te', te], ['bh', bh]] as const) {
          await side.goto(siden(spor));
          await lista(side).waitFor(vent);
          tekster.push(await lista(side).innerText());
          await bilde(side, `${spor}-${navn}`);
        }
        await sier(`lista, ${spor}`, tekster[0]!, spor === 'frist' ? 'Varsel om fristforlengelse' : 'Svar');
        if (tekster[0] !== tekster[1]) throw new Error(`Lista er ulik for partene på siden for ${spor}`);
      }
      await te.goto(siden('vederlag'));
      await te.getByText('Det finnes et dokument med et svar fra byggherren.', { exact: false }).waitFor(vent);
      await te.goto(siden('frist'));
      await te.getByText('Det finnes et dokument med et varsel eller krav', { exact: false }).waitFor(vent);

      // Dokumentet åpnes fra lista, og byggherren retter det.
      await bh.goto(siden('vederlag'));
      await trykk(bh, 'Vis dokumentet: Referat fra byggemøte 7');
      await bilde(bh, 'aapent-bh');
      await trykk(bh, /^Rett registreringen/);
      await bh.getByLabel('Datoen det ble sendt').fill('2026-09-11');
      await bilde(bh, 'rettes-bh');
      await trykk(bh, /^Legg til$/);
      await bh.getByText('Dokumentet er lagt til.').waitFor(vent);
      await te.goto(siden('vederlag'));
      await lista(te).waitFor(vent);
      await sier('lista etter rettingen', await lista(te).innerText(), 'Møtereferat av 11. september 2026');
      await bilde(te, 'rettet-te');
    },
  },
  'varselet-i-paaberopelsen': {
    tittel: 'Pålagt endring av fundamenteringen',
    formaal:
      '#3561: ny sak der varselet alt er gitt i en e-post, en ny versjon av påberopelsen som velger varslene, og korrigeringen av hva datoen gjelder, med kontrollen av datoene (VS-U146 punkt 9, 10 og 17).',
    spor: 'forhold',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1', dato: '2026-08-25' },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const bilde = (side: Side, navn: string) => bildene(side, ut, 'varselvalg')(navn);
      const trykk = (name: string | RegExp) => te.getByRole('button', { name }).first().click(vent);
      const send = async (navn: string, knapp: string | RegExp, ventet: string[]) => {
        await trykk(/^Se brevet før sending/);
        await te.getByRole('region', { name: 'Sending' }).waitFor(vent);
        const brevet = (await te.getByTestId('laast-tekst').first().innerText()).replace(/\s+/g, ' ');
        console.log(`    ${navn}: ${brevet.slice(0, 500)}`);
        for (const v of ventet) if (!brevet.includes(v)) throw new Error(`${navn}: ventet «${v}»`);
        await bilde(te, `${navn}-brevet`);
        await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
        const svar = te.waitForResponse(
          (r: Side) => r.request().method() === 'POST' && r.url().includes('/api/kjerne/saker')
        );
        await trykk(knapp);
        const status = (await svar).status();
        console.log(`    ${navn}: ${status}`);
        if (status !== 201) throw new Error(`${navn} ble ikke lagret: ${await (await svar).text()}`);
      };
      /** Byggherren leser det siste brevet i saken. */
      const byggherrenLeser = async (navn: string) => {
        await bh.goto(te.url().replace(/\?.*$/, '') + '?spor=forhold');
        await bh.getByRole('heading', { name: 'Endret fundamentering i akse 4', level: 1 }).waitFor(vent);
        await bh.waitForLoadState('networkidle');
        await bilde(bh, `${navn}-bh`);
      };

      // Ny sak: varselet er gitt i en e-post, som sendes med saken.
      await te.goto(new URL(saksrute).origin + new URL(saksrute).pathname.replace(/\/[^/]+$/, '/ny'));
      await te.getByRole('heading', { name: 'Nytt krav om endringsordre', level: 1 }).waitFor(vent);
      await trykk(/^Endringer, jf/);
      await te.getByRole('radio', { name: /^Irregulær endring/ }).click();
      await te.getByLabel('Tittel på saken').fill('Endret fundamentering i akse 4');
      await te.getByLabel('Beskrivelse av pålegget').fill('Byggherren påla borede peler i stedet for rammede.');
      await te.getByLabel('Når mottok totalentreprenøren pålegget?').fill('2026-09-10');
      await bilde(te, 'ny-sak-i-brevet');
      await trykk('Varselet er gitt før');
      await trykk(/^Se brevet før sending/);
      await bilde(te, 'ny-sak-mangler');
      await te.getByRole('radio', { name: 'E-post', exact: true }).check(vent);
      await te.getByLabel('Datoen det ble sendt').fill('2026-09-08');
      await te.getByLabel('Dokumentet du varslet i').setInputFiles({
        name: 'varselet.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
      });
      await te.getByRole('button', { name: 'Fjern varselet.pdf' }).waitFor(vent);
      await te.getByLabel(/Kort beskrivelse/).fill('E-post til byggelederen om pelene');
      await te.getByText('Kontroller datoene').waitFor(vent);
      await bilde(te, 'ny-sak-gitt-foer');
      await send('ny-sak', 'Send til byggherren', [
        'Forholdet ble varslet i totalentreprenørens e-post av 8. september 2026',
      ]);
      await te.waitForURL(/\/[0-9a-f-]{36}$/, vent);
      await te.getByText('Påberopelsen er sendt.').waitFor(vent);
      const sak = te.url().replace(/\?.*$/, '');
      await byggherrenLeser('ny-sak');

      // Ny versjon: e-posten er valgt fra før, og brevet varsler også om noe nytt.
      const aapne = async (knapp: string | RegExp) => {
        await te.goto(`${sak}?spor=forhold`);
        await trykk(knapp);
      };
      await aapne('Oppdater påberopelse');
      await te.getByRole('textbox', { name: 'Begrunnelse' }).fill('Pålegget gjelder også pelene i akse 5.');
      if (!(await te.getByRole('checkbox', { name: /e-post av 8/ }).isChecked()))
        throw new Error('Det forrige varselet er ikke valgt på forhånd');
      await te.getByRole('checkbox', { name: /^Dette brevet/ }).check();
      await bilde(te, 'ny-versjon');
      await send('ny-versjon', 'Send til byggherren', [
        'Brevet er varsel etter NS 8407 punkt 32.2.',
        'e-post av 8. september 2026',
      ]);
      await te.getByText('Brevet er sendt til byggherren.').waitFor(vent);
      await byggherrenLeser('ny-versjon');

      // Korrigeringen: det var ikke noe pålegg.
      await te.goto(`${sak}?spor=forhold`);
      await te.getByRole('listitem').filter({ hasText: 'Brev 1' }).locator('button.tittel').first().click(vent);
      await trykk(/^Korriger når/);
      await te.getByLabel('Ny dato for når pålegget ble mottatt').fill('2026-09-09');
      await bilde(te, 'korrigering');
      await trykk('Totalentreprenøren har ikke mottatt et pålegg');
      await te.getByLabel('Ny dato for når totalentreprenøren ble klar over forholdet').fill('2026-09-07');
      await bilde(te, 'korrigering-uten-paalegg');
      await send('korrigering', 'Send korrigeringen til byggherren', [
        'oppgir nå at totalentreprenøren ble klar over forholdet 7. september 2026',
      ]);
      await te.getByText(/^Korrigeringen er sendt/).waitFor(vent);
      await byggherrenLeser('korrigering');
    },
  },
  'vedlegg-ny-versjon': {
    tittel: 'Pålagt flytting av heissjakten',
    formaal:
      '#1653: vedleggene til en ny versjon av påberopelsen: opplastingen, forhåndsvisningen, det sendte brevet, en neste versjon uten vedleggene (U-8 i BF-10), og at «Fjern» og «Forkast utkast» sletter de ubundne vedleggene fra mellomlageret.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren ga pålegg om å flytte heissjakten.',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const pdf = (name: string) => ({
        name,
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
      });
      const mellomlageret = mellomlageretFor(te, saksrute);
      const lastOpp = async (...navn: string[]) => {
        await te.locator('input[type=file]').setInputFiles(navn.map(pdf));
        for (const n of navn)
          await te.getByRole('button', { name: `Fjern ${n}` }).waitFor({ timeout: 30_000 });
      };
      const bilder = async (navn: string) => {
        await te.screenshot({ path: `${ut}/${navn}.png`, fullPage: true });
        await te.setViewportSize({ width: 390, height: 844 });
        await te.screenshot({ path: `${ut}/${navn}-390.png`, fullPage: true });
        await te.setViewportSize({ width: 1440, height: 900 });
      };
      const slettinger = slettingerFor(te);
      const oppdater = () =>
        te.getByRole('button', { name: 'Oppdater påberopelse' }).first().click({ timeout: 30_000 });

      await te.goto(saksrute);
      await oppdater();
      await te
        .getByRole('textbox', { name: 'Begrunnelse' })
        .fill('Pålegget i byggemøtet er vedlagt, sammen med tegningen som viser den nye plasseringen.');
      await bilder('vedlegg-skjema-tomt-te');
      await lastOpp('Pålegg om heissjakten.pdf', 'Tegning A-204.pdf');
      await mellomlageret('etter opplastingen', ['Pålegg om heissjakten.pdf', 'Tegning A-204.pdf']);
      await bilder('vedlegg-skjema-te');
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      const kontrollert = te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
      await kontrollert.waitFor({ timeout: 30_000 });
      await te.getByText('Tegning A-204.pdf').first().waitFor();
      await bilder('vedlegg-kontroll-te');
      await kontrollert.check();
      await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor({ timeout: 30_000 });
      await mellomlageret('etter sendingen', []);
      await te.getByRole('button', { name: 'Tilbake til saken' }).click();

      await oppdater();
      await te.getByText('De tidligere vedleggene står i brev 2.', { exact: false }).waitFor();
      await lastOpp('Bilde 1.pdf', 'Bilde 2.pdf', 'Bilde 3.pdf');
      await slettinger(1, () => te.getByRole('button', { name: 'Fjern Bilde 2.pdf' }).click());
      await mellomlageret('etter «Fjern»', ['Bilde 1.pdf', 'Bilde 3.pdf']);
      await bilder('vedlegg-neste-versjon-te');
      await te.getByRole('button', { name: 'Forkast utkast' }).first().click();
      const dialogen = te.getByRole('dialog');
      await dialogen.waitFor();
      await te.screenshot({ path: `${ut}/vedlegg-forkast-te.png` });
      await slettinger(2, () => dialogen.getByRole('button', { name: 'Forkast utkast' }).click());
      await mellomlageret('etter «Forkast utkast»', []);

      await bh.goto(saksrute);
      await bh.getByText('Tegning A-204.pdf').first().waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/vedlegg-sendt-bh.png`, fullPage: true });
    },
  },
  'varselet-i-svaret': {
    tittel: 'Leire i byggegropa',
    formaal:
      '#3284: datoene ved varselet i svaret på vederlagskravet og fristkravet når totalentreprenøren har lagt til et varsel etter punkt 34.1.2 og 33.4 sendt før kravene (VS-U86 punkt 7, 8 og 10).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        utdypning: 'Grunnen er leire der rapporten viste fjell.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        sendt: '2026-09-18',
        korrespondansetype: 'e_post',
        navn: 'V-v1',
      },
      {
        handling: 'varsel',
        spor: 'frist',
        sendt: '2026-09-18',
        korrespondansetype: 'e_post',
        navn: 'V-f1',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        viser_til: [{ varsel: 'V-v1#varsel', dokument: 'V-v1', dato: '2026-09-18' }],
        kravposter: [{ belop: 120000 }],
      },
      {
        handling: 'krav',
        spor: 'frist',
        navn: 'K-f1',
        frister: [{ frist_id: 1, dager: 10 }],
        viser_til: [{ varsel: 'V-f1#varsel', dokument: 'V-f1', dato: '2026-09-18' }],
      },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      for (const spor of ['vederlag', 'frist']) {
        await bh.goto(saksrute.replace('spor=vederlag', `spor=${spor}`));
        await bh.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
        await bh.getByText('Tid til varselet').first().waitFor({ timeout: 30_000 });
        await bilderIToBredder(bh, `${ut}/varselet-i-svaret-${spor}`);
        await kontrollerAxe(bh, `svaret på ${spor}`);
      }
    },
  },
  'varselet-kreves-ikke': {
    tittel: 'Endret fundamentering i akse 5',
    formaal:
      '#3298: kravet om vederlagsjustering i en sak om en endring, der punkt 34.1.2 ikke krever varsel (OV-U15): uten delen «Varslene», og med bare varselet for en kravpost på regning.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren ga pålegg om en annen fundamentering.',
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      const varslene = te.getByRole('region', { name: 'Varslene' });
      await te.goto(saksrute);
      await te
        .getByRole('button', { name: 'Send krav om vederlagsjustering' })
        .first()
        .click({ timeout: 30_000 });
      await te.getByLabel('Beskrivelse av posten').fill('Omlegging av rør');
      await te.getByRole('radio', { name: /^Regningsarbeid/ }).check();
      await varslene.waitFor({ timeout: 30_000 });
      await bilderIToBredder(te, `${ut}/varselet-kreves-ikke-regning`);
      await kontrollerAxe(te, 'kravet med regningsarbeid');
      await te.getByRole('radio', { name: /^Fast sum/ }).check();
      await te.getByLabel('Beløpet du krever').fill('210 000');
      await te.getByRole('button', { name: 'Ferdig' }).click();
      await varslene.waitFor({ state: 'detached', timeout: 30_000 });
      await bilderIToBredder(te, `${ut}/varselet-kreves-ikke-fast-sum`);
      await kontrollerAxe(te, 'kravet med fast sum');
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te
        .getByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
        .waitFor({ timeout: 30_000 });
      await bilderIToBredder(te, `${ut}/varselet-kreves-ikke-brevet`);
    },
  },
  'varsel-32-2-utenfor': {
    tittel: 'Endret fundamentering i akse 4 etter funn av kvikkleire ved nordre gavl',
    formaal:
      '#1600: svaret på forholdet når totalentreprenøren har lagt til et varsel etter punkt 32.2 sendt utenfor løsningen (VS-U86 punkt 6 og 10): datoene i skjemaet, og varselet i brevkontrollen og i det sendte svaret.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren ga pålegg om en annen fundamentering.',
      },
      {
        handling: 'varsel',
        spor: 'forhold',
        sendt: '2026-09-18',
        korrespondansetype: 'e_post',
        navn: 'V1',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      // Påberopelsen ble sendt før e-posten ble lagt til, så totalentreprenøren bytter varselet (VS-U146 punkt 11).
      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Bytt varselet om irregulær endring/ }).click({ timeout: 30_000 });
      await te.getByRole('checkbox', { name: /e-post av 18\.\s+september/ }).check({ timeout: 30_000 });
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check({ timeout: 30_000 });
      await te.getByRole('button', { name: 'Send byttet til byggherren', exact: true }).click();
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor({ timeout: 30_000 });
      const omVarselet = /varselet i totalentreprenørens e-post av 18\. september 2026 kom for sent/;
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på påberopelsen' }).first().click({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'Varselet kom for sent' }).check();
      await bh.getByRole('radio', { name: 'Avslår', exact: true }).check();
      await bh.getByRole('textbox', { name: /Varselet punkt\s32\.2/ }).fill('E-posten kom for sent.');
      await bh.getByRole('textbox', { name: /Byggherrens svar/ }).fill('Arbeidet er en del av kontrakten.');
      await bh.screenshot({ path: `${ut}/varsel-32-2-skjema-bh.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/varsel-32-2-skjema-bh-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.getByText(omVarselet).first().waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/varsel-32-2-kontroll-bh.png`, fullPage: true });
      await sendSvaret();
      await bh.getByRole('button', { name: /^Send nytt svar/ }).first().click({ timeout: 30_000 });
      await tidligereSvar(bh, '32.2', ['brev 3', 'For sent', 'Påberopelsen i brev 1']);
      await bh.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).check();
      await bh.getByRole('radio', { name: 'Avslår', exact: true }).check();
      await bh.getByRole('textbox', { name: /Byggherrens svar/ }).fill('Arbeidet er en del av kontrakten.');
      await bh.screenshot({ path: `${ut}/varsel-32-2-revisjon-skjema-bh.png`, fullPage: true });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.screenshot({ path: `${ut}/varsel-32-2-revisjon-kontroll-bh.png`, fullPage: true });
      await sendSvaret();
      await bh.getByRole('button', { name: /^Send nytt svar/ }).first().waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/varsel-32-2-revisjon-sendt-bh.png`, fullPage: true });
    },
  },
  'blankett-fristen': {
    tittel: 'Endret fundamentering i akse E',
    formaal:
      '#3163: kravet og svaret for to frister i blankettform, med for sent varsel etter punkt 33.4 og dagene byggherren måtte forstå etter punkt 33.6.1, i skjemaet, brevkontrollen, kvitteringen og brevtråden.',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt flere peler i akse E.',
      },
      {
        handling: 'krav',
        spor: 'frist',
        navn: 'K-f1',
        frister: [
          { frist_id: 1, dager: 10 },
          { frist_id: 2, dager: 20 },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
      const svar = (spoersmaal: string, navn: string | RegExp) =>
        bh.getByRole('group', { name: spoersmaal }).getByRole('radio', { name: navn }).check();
      await svar('Ble det varslet uten ugrunnet opphold?', /^Nei/);
      await svar('Er fremdriften hindret av forholdet?', 'Ja');
      await svar('Ble kravet spesifisert uten ugrunnet opphold?', /^Nei/);
      const fristen = async (maatteForstaa: string, godkjent: string, begrunnelse: string) => {
        await bh.getByLabel('Dagene du måtte forstå at totalentreprenøren hadde krav på').fill(maatteForstaa);
        await bh.getByLabel('Godkjente dager').fill(godkjent);
        if (begrunnelse) await bh.getByRole('textbox', { name: /Begrunnelse/ }).last().fill(begrunnelse);
        await bh.getByRole('button', { name: 'Ferdig', exact: true }).click();
      };
      await fristen('4', '6', '');
      await bh.getByText('Dagene for frist 3 Mekanisk ferdigstillelse').last().waitFor();
      await fristen('0', '12', 'Montasjen kunne gå uavhengig av pelene i åtte dager.');
      await bh.screenshot({ path: `${ut}/fristsvar-skjema-bh.png`, fullPage: true });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.screenshot({ path: `${ut}/fristsvar-kontroll-bh.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/fristsvar-kontroll-bh-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await sendSvaret();
      await te.goto(saksrute);
      await te.getByText('Montasjen kunne gå uavhengig', { exact: false }).first().waitFor({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/fristsvar-mottatt-te.png`, fullPage: true });
    },
  },
  'fullmakten-endret': {
    tittel: 'Endret fundamentering i akse G',
    formaal:
      '#3533, #3546: et fristsvar som venter på godkjenning mens datoen for overtakelsesfristen rettes, i køen, på brevet og på kortet på saken (U-27 i BF-56).',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt flere peler i akse G.',
      },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 10 }] },
    ],
    async iNettleseren({ te, bh, godkjenner, saksrute, ut, leggFram, rettOvertakelsesfristen }) {
      const vent = { timeout: 30_000 };
      const bilder = async (side: Side, navn: string) => {
        await bilderIToBredder(side, `${ut}/fullmakten-endret-${navn}`);
        await kontrollerAxe(side, `fullmakten er endret, ${navn}`);
      };
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet' }).first().click(vent);
      const svar = (spoersmaal: string, navn: string | RegExp) =>
        bh.getByRole('group', { name: spoersmaal }).getByRole('radio', { name: navn }).check();
      await svar('Ble det varslet uten ugrunnet opphold?', 'Ja');
      await svar('Er fremdriften hindret av forholdet?', 'Ja');
      await svar('Ble kravet spesifisert uten ugrunnet opphold?', 'Ja');
      await bh.getByLabel('Godkjente dager').fill('10');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await leggFram();
      await godkjenner.goto(new URL('/godkjenninger', saksrute).href);
      await godkjenner.getByRole('main').getByRole('listitem').getByRole('link').first().click(vent);
      await godkjenner.getByRole('checkbox').check(vent);

      // Fristforlengelsen får færre hverdager med dagmulkt mens godkjenneren leser, så serveren
      // avviser godkjenningen.
      await rettOvertakelsesfristen('2027-08-13');
      const godkjenn = godkjenner.getByRole('button', { name: 'Godkjenn og send til totalentreprenøren' });
      await godkjenn.click();
      await godkjenner.getByText(/^Brevet er ikke sendt\. Fullmakten ble endret mens du leste/).first().waitFor(vent);
      await bilder(godkjenner, 'avvist');
      await godkjenner.reload();
      await godkjenner.getByText('Fullmakten er endret siden svaret ble lagt fram. Brevet er ikke sendt.').waitFor(vent);
      await bilder(godkjenner, 'brevet');
      await godkjenner.goto(new URL('/godkjenninger', saksrute).href);
      await godkjenner.getByText('Endret', { exact: true }).filter({ visible: true }).first().waitFor(vent);
      await bilder(godkjenner, 'koe');
      await bh.goto(saksrute);
      await bh.getByText(/Brevet krever nå fullmakt til .+, før /).first().waitFor(vent);
      await bilder(bh, 'kortet');

      await godkjenner.getByRole('main').getByRole('listitem').getByRole('link').first().click();
      await godkjenner.getByRole('checkbox').check(vent);
      await godkjenn.click();
      await godkjenner.getByRole('heading', { name: /^Brevet er sendt til/ }).waitFor(vent);
      await te.goto(saksrute);
      await te.getByRole('button', { name: /Svar på krav/ }).first().waitFor(vent);
      console.log('GOD fullmakten ble endret mens brevet ventet, og brevet er sendt med den nye');
    },
  },
  'virkningene-ved-godkjenningen': {
    tittel: 'Omlegging av fundamenter, akse 4–7',
    formaal:
      '#3743 (KA-U87): svaret som er en endringsordre, og svaret som godkjenner hele kravet, hvert med et forbehold, hos saksbehandleren og godkjenneren.',
    spor: 'forhold',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1', utdypning: 'Byggherren ga pålegg om å flytte fundamentene.' },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ beskrivelse: 'Fundamenter', oppgjoersform: 'tilbud', belop: 300000 }] },
    ],
    async iNettleseren({ bh, godkjenner, saksrute, ut, leggFram }) {
      const vent = { timeout: 30_000 };
      const velg = (navn: string | RegExp) => bh.getByRole('radio', { name: navn }).check(vent);
      const viser = (side: Side) =>
        side.getByRole('heading', { name: 'Når brevet er sendt' }).waitFor(vent);
      for (const [spor, svar, valgene] of [
        ['vederlag', 'Svar på kravet', [/^Fast sum/, /^Hele/]],
        ['forhold', 'Svar på påberopelsen', ['Ingen innsigelse', 'Enig. Svaret er en endringsordre']],
      ] as const) {
        const bilde = (side: Side, navn: string) => bildene(side, ut, `virkningene-${spor}`)(navn);
        await bh.goto(saksrute.replace(/spor=\w+/, `spor=${spor}`));
        await bh.getByRole('button', { name: svar }).first().click(vent);
        for (const navn of valgene) await velg(navn);
        await bh.getByRole('button', { name: /^Forbehold/ }).click();
        await bh.getByRole('textbox', { name: /^Forbehold/ }).fill('Svaret forutsetter at tegningene for akse 4–7 leveres innen to uker.');
        await bilde(bh, 'skjemaet');
        await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        await tilFramleggingen(bh);
        await viser(bh);
        await bilde(bh, 'saksbehandleren');
        await leggFram('Se på forbeholdet.');
        await aapneFraKoen(godkjenner, new URL(saksrute).origin);
        await viser(godkjenner);
        await bilde(godkjenner, 'godkjenneren');
        await sendBrevet(godkjenner);
      }
      console.log('GOD virkningene står hos saksbehandleren og godkjenneren');
    },
  },
  'svaret-venter': {
    tittel: 'Omlegging av fundamenter, akse 4–7',
    formaal:
      '#3557: saken endres mens svaret venter på godkjenning. Vederlagskravet heves, kravet svaret gjelder, endres, byggherren svarer på forholdet i et annet brev, og svaret er sendt før det tas tilbake.',
    spor: 'forhold',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1', utdypning: 'Byggherren ga pålegg om å flytte fundamentene.' },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ beskrivelse: 'Fundamenter', oppgjoersform: 'tilbud', belop: 300000 }] },
      // 302 dager fra overtakelsen er 250 hverdager med 1 000 kr i dagmulkt.
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 302 }] },
    ],
    async iNettleseren({ bh, godkjenner, saksrute, ut, leggFram, loggInn, send }) {
      const vent = { timeout: 30_000 };
      const paaSporet = (spor: string) => saksrute.replace(/spor=\w+/, `spor=${spor}`);
      const bilde = (side: Side, navn: string) => bildene(side, ut, 'svaret-venter')(navn);
      const arket = async (side: Side): Promise<string> =>
        (await side.getByRole('main').getByRole('article').innerText()).replace(/\s+/g, ' ');
      const staar = (side: Side, tekst: string | RegExp) => side.getByText(tekst).first().waitFor(vent);
      const overskrift = (side: Side, navn: string | RegExp) => side.getByRole('heading', { name: navn }).first().waitFor(vent);
      const tilBrevet = async (side: Side, spor: string) => {
        await side.goto(paaSporet(spor));
        await side.getByRole('link', { name: 'Til brevet' }).click(vent);
        await side.getByRole('article').getByText('Til godkjenning · ikke sendt').waitFor(vent);
      };
      const fristsvaret = async (dager: string, kommentar?: string) => {
        await bh.goto(paaSporet('frist'));
        await bh.getByRole('button', { name: 'Svar på kravet' }).first().click(vent);
        const svar = (spoersmaal: string, navn: string) =>
          bh.getByRole('group', { name: spoersmaal }).getByRole('radio', { name: navn }).check();
        await svar('Ble det varslet uten ugrunnet opphold?', 'Ja');
        await svar('Er fremdriften hindret av forholdet?', 'Ja');
        await svar('Ble kravet spesifisert uten ugrunnet opphold?', 'Ja');
        await bh.getByLabel('Godkjente dager').fill(dager);
        const begrunnelsen = bh.getByRole('textbox', { name: /begrunnelse|Fristforlengelse/i });
        if (await begrunnelsen.count()) await begrunnelsen.first().fill('Arbeidet kan gå samtidig med grunnarbeidet.');
        await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        await tilFramleggingen(bh);
        await leggFram(kommentar);
      };
      const kollega = await loggInn('kollega');
      const iToTeam = await loggInn('iToTeam');

      // Svaret på fristkravet venter. Byggherren svarer på forholdet i et annet brev, så teksten blir en annen (bare et brev endrer utfallet, OV-U150 punkt 1).
      await fristsvaret('5', 'Se fremdriftsplanen.');
      await tilBrevet(kollega, 'frist');
      const fristbrevet = await arket(kollega);
      await send({
        handling: 'brev',
        navn: 'S-g1',
        svar: [{ spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true }],
      });
      await godkjenner.goto(new URL('/godkjenninger', saksrute).href);
      await godkjenner.getByRole('main').getByRole('listitem').getByRole('link').first().click(vent);
      await overskrift(godkjenner, 'Endret i brevet');
      await bilde(godkjenner, 'teksten-er-endret');
      await tilBrevet(kollega, 'frist');
      await overskrift(kollega, 'Endret i brevet');
      erLagtFram('Kollegaen', await arket(kollega), fristbrevet);
      await bilde(kollega, 'teksten-er-endret-kollega');
      await bh.goto(paaSporet('frist'));
      await staar(bh, /Teksten i brevet er derfor en annen nå/);
      await bilde(bh, 'teksten-er-endret-kortet');

      // Totalentreprenøren trekker fristkravet mens godkjenneren leser.
      await send({ handling: 'trekk', spor: 'frist' });
      await godkjenner.getByRole('checkbox').check();
      await godkjenner.getByRole('button', { name: 'Godkjenn og send til totalentreprenøren' }).click();
      await overskrift(godkjenner, 'Brevet kan ikke sendes slik det er');
      await staar(godkjenner, /Totalentreprenøren har trukket kravet om fristforlengelse/);
      erLagtFram('Godkjenneren', await arket(godkjenner), fristbrevet);
      await bilde(godkjenner, 'kravet-er-trukket');
      await tilBrevet(iToTeam, 'frist');
      await staar(iToTeam, /Ta brevet tilbake og se om noe/);
      await staar(iToTeam, 'Se fremdriftsplanen.');
      await bilde(iToTeam, 'kravet-er-trukket-i-to-team');
      await kollega.goto(paaSporet('frist'));
      await overskrift(kollega, /kan ikke sendes slik det er/);
      await bilde(kollega, 'kravet-er-trukket-kortet');
      await kollega.getByRole('button', { name: 'Ta brevet tilbake', exact: true }).click();
      await kollega.getByRole('heading', { name: /kan ikke sendes slik det er$/ }).waitFor({ state: 'detached', ...vent });
      await godkjenner.reload();
      await overskrift(godkjenner, 'Brevet er ikke lenger til godkjenning');
      await staar(godkjenner, /BH Kollega tok brevet tilbake/);
      await bilde(godkjenner, 'tatt-tilbake-av-kollega');
      console.log('GOD kollegaen tok svaret tilbake, og siden sier det');
    },
  },
  'svaret-venter-beloepet': {
    tittel: 'Omlegging av fundamenter, akse 4–7',
    formaal:
      '#3557: forløpet i issuet. Svaret på forholdet venter mens totalentreprenøren sender et innlegg og hever vederlagskravet, og svaret er sendt før saksbehandleren tar det tilbake.',
    spor: 'forhold',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1', utdypning: 'Byggherren ga pålegg om å flytte fundamentene.' },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ beskrivelse: 'Fundamenter', oppgjoersform: 'tilbud', belop: 300000 }] },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 302 }] },
    ],
    async iNettleseren({ te, bh, godkjenner, saksrute, ut, leggFram, loggInn, send }) {
      const vent = { timeout: 30_000 };
      const bilde = (side: Side, navn: string) => bildene(side, ut, 'beloepet')(navn);
      const arket = async (side: Side): Promise<string> =>
        (await side.getByRole('main').getByRole('article').innerText()).replace(/\s+/g, ' ');
      const staar = (side: Side, tekst: string | RegExp) =>
        side.getByText(tekst).filter({ visible: true }).first().waitFor(vent);
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på påberopelsen' }).first().click(vent);
      await bh.getByRole('radio', { name: 'Ingen innsigelse' }).check();
      await bh.getByRole('radio', { name: /^Enig/ }).check();
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await staar(bh, /^550\s000\skr$/);
      await leggFram('Pålegget er i referat 12.');
      const kollega = await loggInn('kollega');
      const kollegaLeser = async () => {
        await kollega.goto(saksrute);
        await kollega.getByRole('link', { name: 'Til brevet' }).click(vent);
        await kollega.getByRole('article').getByText('Til godkjenning · ikke sendt').waitFor(vent);
        return arket(kollega);
      };
      const lagtFram = await kollegaLeser();

      await send({ handling: 'innlegg', part: 'TE', gjelder: 'K-g1', navn: 'I1' });
      await send({ handling: 'krav', spor: 'vederlag', navn: 'K-v2', kravposter: [{ post: 'P1', beskrivelse: 'Fundamenter', oppgjoersform: 'tilbud', belop: 500000 }] });

      await godkjenner.goto(new URL('/godkjenninger', saksrute).href);
      await staar(godkjenner, /750\s000\skr/);
      await bilde(godkjenner, 'koe');
      await aapneFraKoen(godkjenner, new URL(saksrute).origin);
      await staar(godkjenner, /^750\s000\skr$/);
      await staar(godkjenner, /^Før 550\s000\skr$/);
      await staar(godkjenner, /^Et annet brev er sendt i saken\. Dette brevet får derfor nummer \d+\. Teksten er den samme\.$/);
      await staar(godkjenner, 'Pålegget er i referat 12.');
      await bilde(godkjenner, 'brevet');
      erLagtFram('Kollegaen', await kollegaLeser(), lagtFram);
      await bilde(kollega, 'kollega');

      // Kortet hos saksbehandleren er lest før godkjenneren sender brevet.
      await bh.goto(saksrute);
      await staar(bh, /Brevet krever nå fullmakt til/);
      await bilde(bh, 'kortet');
      await sendBrevet(godkjenner);
      await bilde(godkjenner, 'sendt');
      await bh.getByRole('button', { name: 'Ta brevet tilbake', exact: true }).click();
      await bh.getByRole('heading', { name: /er til godkjenning hos / }).waitFor({ state: 'detached', ...vent });
      await bilde(bh, 'sendt-foer-det-ble-tatt-tilbake');
      await te.goto(saksrute);
      await te.getByRole('button', { name: /Svar på forholdet/ }).first().waitFor(vent);
      console.log('GOD svaret er sendt med 750 000 kr, og saksbehandleren rakk ikke å ta det tilbake');
    },
  },
  'blankett-samlet-svar': {
    tittel: 'Omlegging av fundamenter, akse 4–7',
    formaal:
      '#3162, #3165: byggherrens samlede svar i blankettform som eksempel 5 i prototypen, med forholdet avslått, ett tilbud som ikke er akseptert og tallene i sammendraget, i brevkontrollen og brevtråden.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Tegningene viser fundamentene i feil høyde.',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ belop: 180000 }, { belop: 60000 }],
      },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 10 }] },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          { spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt' },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            utdypninger: { P1: '120 timer er tilstrekkelig.' },
            kravposter: [
              { post: 'P1', vurdering: 'delvis', godkjent_belop: 140000 },
              { post: 'P2', metode_akseptert: false, oensket_metode: 'enhetspriser' },
            ],
          },
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            spesifisering_i_tide: true,
            hindring: true,
            dager: 4,
          },
        ],
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      for (const [bredde, fil] of [
        [1440, 'samlet-svar-te.png'],
        [390, 'samlet-svar-te-390.png'],
      ] as const) {
        await te.setViewportSize({ width: bredde, height: bredde < 500 ? 844 : 900 });
        await te.goto(saksrute);
        await te.getByRole('button', { name: /^.*Svar på påberopelsen/ }).first().click({ timeout: 30_000 });
        const sammendraget = te.getByRole('heading', { name: 'Sammendrag' }).first();
        await sammendraget.waitFor({ timeout: 30_000 });
        await sammendraget.scrollIntoViewIfNeeded();
        await te.screenshot({ path: `${ut}/${fil}` });
      }
      await te.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'blankett-felles-innsigelser': {
    tittel: 'Omlegging av fundamenter, akse 4–7',
    formaal:
      '#3223: eksempel 3 i brevblanketten, svaret på vederlagskravet med avslått forhold, for sent varsel etter punkt 34.1.2 og 34.1.3 og ingen varsling før regningsarbeidet, i brevtråden.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Grunnundersøkelsen er revidert.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt' }],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { belop: 180000 },
          { oppgjoersform: 'regningsarbeid', varsel: 'kravet' },
          { belop: 60000 },
        ],
        produktivitet: 75000,
      },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: false,
            utdypninger: { P1: '120 timer er tilstrekkelig.' },
            kravposter: [
              { post: 'P1', vurdering: 'delvis', godkjent_belop: 140000 },
              { post: 'P2', varslet_i_tide: false },
              { post: 'P3', metode_akseptert: false, oensket_metode: 'enhetspriser' },
            ],
            produktivitet: {
              vurdering: 'delvis',
              godkjent_belop: 30000,
              varslet_i_tide: false,
              begrenset_belop: 0,
            },
          },
        ],
      },
    ],
    iNettleseren: (n) =>
      brevetITraaden(n, {
        knapp: /Svar på krav/,
        tekst: /Innsigelser mot hele kravet/,
        fil: 'felles-innsigelser-te',
      }),
  },
  'blankett-ny-versjon': {
    tittel: 'Omlegging av ventilasjonskanal',
    formaal:
      '#3223: eksempel 9 i brevblanketten, en ny versjon av vederlagskravet som svarer på byggherrens svar og erstatter kravet i brev 3, i brevtråden.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Ventilasjonskanalen må flyttes.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' }],
      },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 52000 }] },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            utdypninger: { P1: 'Fire av timene inngår i kontrakten.' },
            kravposter: [{ post: 'P1', vurdering: 'delvis', godkjent_belop: 48000 }],
          },
        ],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v2',
        kravposter: [{ post: 'P1', belop: 48000 }],
      },
    ],
    iNettleseren: (n) =>
      brevetITraaden(n, {
        knapp: /[Kk]rav om vederlagsjustering/,
        tekst: /Kravet erstatter/,
        fil: 'ny-versjon-te',
      }),
  },
  'blankett-tre-innsigelser': {
    tittel: 'Forsinket levering av takelementer',
    formaal:
      '#3223: eksempel 11 i brevblanketten, svaret på fristkravet med avslått forhold, for sent varsel etter punkt 33.4 og for sent krav etter punkt 33.6.1 for to frister, i brevtråden.',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Takelementene kom tre uker etter avtalt tid.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt' }],
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      {
        handling: 'krav',
        spor: 'frist',
        navn: 'K-f1',
        frister: [
          { frist_id: 1, dager: 10 },
          { frist_id: 2, dager: 6 },
        ],
      },
      {
        handling: 'brev',
        navn: 'D5',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: false,
            spesifisering_i_tide: false,
            hindring: true,
            frister: [
              { dager: 6, maatte_forstaa: 3 },
              { dager: 6, maatte_forstaa: 0 },
            ],
          },
        ],
      },
    ],
    iNettleseren: (n) =>
      brevetITraaden(n, {
        knapp: /Svar på krav/,
        tekst: /måtte forstå/,
        fil: 'tre-innsigelser-te',
      }),
  },
  // Forløpene F1, F2 og F6 fra #3659 (kommentaren 8254164799), med «Vis til» i svarskjemaet og de
  // tidligere svarene på saken (VS-U178 og VS-U180).
  'foresporselen-vis-til': {
    tittel: 'Forsinket grunnlag for fasaden',
    formaal:
      '#3667: byggherren ber om dagene etter innsigelser mot varselet om forholdet og varselet etter punkt 33.4, og påberopelsen bygger nå på et nyere varsel (VS-U181).',
    spor: 'frist',
    steg: [
      PAALEGGET_VIS_TIL,
      svaret('D2', { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: false }),
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      svaret('D4', { spor: 'frist', navn: 'S-f1', gjelder: 'V-f1#varsel', varslet_i_tide: false }),
      PAALEGGET_IGJEN,
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const bildet = (navn: string, hva: string) => visTilBildene(bh, `${ut}/foresporselen-${navn}`, hva);
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: /^Be om antall dager/ }).first().click(vent);
      const visTil = bh.getByRole('button', { name: /^Vis til/ });
      await visTil.first().waitFor(vent);
      if ((await visTil.count()) !== 2) throw new Error(`Ventet to svar, fikk ${await visTil.count()}`);
      const begrunnelsen = bh.getByRole('textbox', { name: /^Begrunnelse/ });
      if (await begrunnelsen.inputValue()) throw new Error('Begrunnelsen er fylt ut på forhånd');
      await bildet('skjema', 'skjemaet med de tidligere svarene');
      await bh.getByRole('textbox', { name: /Hva gjelder forespørselen/ }).fill('Forsinket levering av tegninger til fasaden.');
      await visTil.first().click();
      await visTil.nth(1).click();
      const satt = await begrunnelsen.inputValue();
      if (!/^Byggherren viser til innsigelsen etter punkt 32\.2 i brev 2 .+ Byggherren viser til innsigelsen etter punkt 33\.4 i brev 4 /.test(satt))
        throw new Error(`Feil setning i begrunnelsen: ${satt}`);
      await begrunnelsen.fill(`${satt} Dette har byggherren skrevet selv.`);
      await bildet('skjema-satt-inn', 'skjemaet etter «Vis til»');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByText(/Dette har byggherren skrevet selv\.$/).first().waitFor(vent);
      await bildet('brev', 'brevet med begrunnelsen');
      // Utkastet står etter en ny lasting, og er borte når brevet er sendt (#3688).
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Fortsett utkastet' }).waitFor(vent);
      await bildet('utkastet', 'fristforlengelsen med utkastet etter en ny lasting');
      await bh.getByRole('button', { name: 'Fortsett utkastet' }).click();
      if (!/Dette har byggherren skrevet selv\.$/.test(await begrunnelsen.inputValue()))
        throw new Error('Begrunnelsen står ikke etter en ny lasting');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
      await bh.getByRole('button', { name: 'Send til totalentreprenøren' }).click();
      await bh.getByText('Brevet er sendt til totalentreprenøren.').waitFor(vent);
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: /^Be om antall dager/ }).first().waitFor(vent);
      if (await bh.getByRole('button', { name: 'Fortsett utkastet' }).count())
        throw new Error('Utkastet står etter at brevet er sendt');
    },
  },
  'vis-til-f1': {
    tittel: 'Omprosjektert fundament i akse D',
    formaal: '#3661, F1: et nytt fristkrav hver gang, med innsigelsen etter punkt 33.6.1 mot det første.',
    spor: 'frist',
    steg: [
      PAALEGGET_VIS_TIL,
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 10 }] },
      svaret('D3', { ...FRISTSVARET_VIS_TIL, navn: 'S-f1', spesifisering_i_tide: false, maatte_forstaa: 4 }),
      { handling: 'krav', spor: 'frist', navn: 'K-f2', frister: [{ frist_id: 1, dager: 12 }] },
      svaret('D5', {
        ...FRISTSVARET_VIS_TIL,
        navn: 'S-f2',
        spesifisering_i_tide: true,
        utdypninger: { spesifisering: 'De to ekstra dagene følger av tegningene vi sendte etter det første kravet.' },
      }),
      { handling: 'krav', spor: 'frist', navn: 'K-f3', frister: [{ frist_id: 1, dager: 14 }] },
    ],
    iNettleseren: (n) =>
      visTilProeven(n, {
        fil: 'f1',
        knapp: /^Svar på kravet/,
        gruppe: 'Ble kravet spesifisert uten ugrunnet opphold?',
        nei: 'Nei, dagene begrenses',
        setning: /^Byggherren viser til innsigelsen i brev 3 av .+ mot kravet i brev 2\.$/,
        async resten(bh) {
          const svar = (navn: string) => bh.getByRole('group', { name: navn }).getByRole('radio', { name: 'Ja' }).check();
          await svar('Ble det varslet uten ugrunnet opphold?');
          await svar('Er fremdriften hindret av forholdet?');
          await bh.getByLabel('Godkjente dager').fill('10');
          await bh.getByLabel('Dagene du måtte forstå at totalentreprenøren hadde krav på').first().fill('4');
        },
      }),
  },
  'vis-til-f2': {
    tittel: 'Endret trasé for spillvannsledningen',
    formaal: '#3661, F2: flere svar på samme fristkrav, med innsigelsen etter punkt 33.4 i det første.',
    spor: 'frist',
    steg: [
      PAALEGGET_VIS_TIL,
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 10 }] },
      svaret('D4', { ...FRISTSVARET_VIS_TIL, navn: 'S-f1', varsel_i_tide: false }),
      { handling: 'revisjon', navn: 'S-f2', ...FRISTSVARET_VIS_TIL, varsel_i_tide: true },
    ],
    iNettleseren: (n) =>
      visTilProeven(n, {
        fil: 'f2',
        knapp: /^Send nytt svar/,
        gruppe: 'Ble det varslet uten ugrunnet opphold?',
        nei: 'Nei, kravet er tapt',
        setning: /^Byggherren viser til innsigelsen i brev 4 av .+ mot kravet i brev 3\.$/,
      }),
  },
  'vis-til-f6': {
    tittel: 'Sviktende grunnforhold ved akse A',
    formaal: '#3661, F6: to kravposter, der innsigelsen etter punkt 34.1.2 i det andre svaret bare gjaldt P2.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Tegningene for akse A kom tre uker etter avtalt tid.',
      },
      { handling: 'varsel', spor: 'vederlag', navn: 'V-v1' },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { beskrivelse: 'Fundament', belop: 100_000 },
          { beskrivelse: 'Tak', belop: 150_000 },
        ],
      },
      svaret('D4', {
        spor: 'vederlag',
        navn: 'S-v1',
        varslet_i_tide: false,
        kravposter: [
          { post: 'P1', vurdering: 'godkjent' },
          { post: 'P2', vurdering: 'delvis', godkjent_belop: 100_000 },
        ],
      }),
    ],
    async iNettleseren(n) {
      const { bh, saksrute } = n;
      const vent = { timeout: 30_000 };
      // Stegene kan ikke unnta en kravpost fra innsigelsen, så dette svaret skrives i skjemaet.
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: /^Send nytt svar/ }).first().click(vent);
      const hele = bh.getByRole('group', { name: 'Har du en innsigelse mot varselet?', exact: true });
      await hele.getByRole('radio', { name: 'Varselet kom for sent' }).check(vent);
      await bh.getByRole('button', { name: /^Svar.*P1/ }).first().click(vent).catch(() => {});
      await bh.getByRole('button', { name: 'Endre', exact: true }).first().click(vent);
      await bh.getByRole('checkbox', { name: 'Innsigelsen etter punkt 34.1.2 gjelder ikke kravposten' }).first().check(vent);
      await bh.locator('textarea[id$="-begrunnelse-34.1.2"]').fill('Arbeidet med taket var i gang da varselet kom.');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await n.sendSvaret();
      await n.send({
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v2',
        kravposter: [{ post: 'P2', beskrivelse: 'Tak', belop: 150_000 }],
        trekker: ['P1'],
      });
      await n.send(
        svaret('D7', {
          spor: 'vederlag',
          navn: 'S-v3',
          varslet_i_tide: false,
          kravposter: [{ post: 'P2', vurdering: 'delvis', godkjent_belop: 100_000 }],
        })
      );
      await n.send({
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v3',
        kravposter: [
          { post: 'P1', beskrivelse: 'Fundament', belop: 100_000 },
          { post: 'P2', beskrivelse: 'Tak', belop: 150_000 },
        ],
      });
      await visTilProeven(n, {
        fil: 'f6',
        knapp: /^Svar på kravet/,
        gruppe: 'Har du en innsigelse mot varselet?',
        nei: 'Varselet kom for sent',
        setning: /^Byggherren viser til innsigelsen i brev 4 av .+ mot kravet i brev 3 for P1 og P2\.$/,
      });
    },
  },
  'knappen-nederst': {
    tittel: 'Flytting av ventilasjonssjakten i plan 3',
    formaal:
      '#3065: knappen til brevkontrollen nederst i den nye påberopelsen, med påminnelsen etter MM-U34 punkt 2, og i korrigeringen av datoen, etter byggherrens svar.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren ga pålegg om å flytte ventilasjonssjakten i plan 3.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', varslet_i_tide: true }],
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      /** TE åpner skjemaet fra forholdet og ser knappen nederst. */
      async function skjemaet(knapp: string | RegExp, fil: string, brevet?: RegExp) {
        for (const bredde of [1440, 390]) {
          await te.setViewportSize({ width: bredde, height: bredde < 500 ? 844 : 900 });
          await te.goto(saksrute);
          if (brevet)
            await te.getByRole('list', { name: /^Brevene/ }).getByRole('button', { name: brevet }).first().click({ timeout: 30_000 });
          await te.getByRole('button', { name: knapp }).first().click({ timeout: 30_000 });
          const se = te.getByRole('button', { name: 'Se brevet før sending' });
          await se.waitFor({ timeout: 30_000 });
          await se.scrollIntoViewIfNeeded();
          await te.screenshot({ path: `${ut}/${fil}${bredde < 500 ? '-390' : ''}.png` });
        }
        await te.setViewportSize({ width: 1440, height: 900 });
      }
      await skjemaet('Oppdater påberopelse', 'ny-paaberopelse-te');
      await skjemaet('Korriger når pålegget ble mottatt', 'korrigering-te', /Påberopelse av irregulær endring$/);
    },
  },
  'varslene-gitt-foer': {
    tittel: 'Forsinkede tegninger for kabelbroen i plan 2',
    formaal:
      '#3224: totalentreprenøren velger i kravskjemaet at varslene etter punkt 34.1.2, 34.1.3 og 34.4 er gitt før, i dokumentene i saken, og sender kravet (OV-U150 punkt 2 og VS-U146 punkt 9 og 10).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for kabelbroen i plan 2 tre uker etter avtalt tid.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [{ hjemmel: '34.4', arbeid: 'Flytting av kabelbroen' }, { hjemmel: '34.1.3' }],
        sendt: '2026-09-18',
        korrespondansetype: 'moetereferat',
        beskrivelse: 'Referat fra byggemøte 7',
        navn: 'V-1',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [{ hjemmel: '34.1.2' }],
        sendt: '2026-09-17',
        korrespondansetype: 'e_post',
        beskrivelse: 'E-post om kabelbroen',
        navn: 'V-2',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const smalt = async (fil: string) => {
        await te.screenshot({ path: `${ut}/${fil}.png`, fullPage: true });
        await te.setViewportSize({ width: 390, height: 844 });
        await te.screenshot({ path: `${ut}/${fil}-390.png`, fullPage: true });
        await te.setViewportSize({ width: 1440, height: 900 });
      };
      const varslene = te.getByRole('region', { name: 'Varslene' });
      const raden = (navn: string) =>
        varslene.getByRole('listitem').filter({ has: te.getByRole('heading', { name: navn }) });
      const hoved = raden('Varsel om vederlagsjustering');
      const saerskilt = raden('Varsel om særskilt vederlagsjustering');
      const regning = raden('Varsel før regningsarbeidet settes i gang');
      const ferdig = (hvor: Side) => hvor.getByRole('button', { name: 'Ferdig' }).click();
      /** Varselet kravposten bygger på, valgt blant dokumentene i saken. */
      const velg = async (hvor: Side, dokumentet: RegExp) => {
        const gittFoer = hvor.getByRole('button', { name: /^Varselet er gitt/ });
        if (await gittFoer.count()) await gittFoer.first().click();
        for (const boks of await hvor.getByRole('checkbox').all()) await boks.setChecked(false);
        await hvor.getByRole('checkbox', { name: dokumentet }).check();
      };

      await te.goto(saksrute);
      await te
        .getByRole('button', { name: 'Send krav om vederlagsjustering' })
        .click({ timeout: 30_000 });
      await te.getByLabel('Beskrivelse av posten').fill('Flytting av kabelbroen');
      await te.getByRole('radio', { name: /^Regningsarbeid/ }).check();
      await te.getByRole('button', { name: 'Ferdig' }).first().click();
      await te.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' }).click();
      const posten = te
        .getByRole('listitem')
        .filter({ has: te.getByRole('heading', { name: /^P2/, level: 4 }) });
      await posten.getByRole('textbox', { name: 'Beskrivelse av posten' }).fill('Nedsatt produktivitet');
      await posten.getByRole('radio', { name: /^Fast sum/ }).check();
      await posten.getByRole('textbox', { name: 'Beløpet du krever' }).fill('40000');
      await ferdig(posten);

      await velg(regning, /møtereferat av 18\.\s+september.*Varsel før regningsarbeidet/);
      await smalt('varselet-aapent-te');
      await ferdig(regning);
      await velg(saerskilt, /møtereferat av 18\.\s+september.*Varsel om særskilt/);
      await ferdig(saerskilt);
      await velg(hoved, /e-post av 17\.\s+september.*Varsel om vederlagsjustering/);
      await ferdig(hoved);
      await smalt('varslene-ferdige-te');

      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      const kontrollert = te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
      await kontrollert.waitFor({ timeout: 30_000 });
      const brevet = ((await te.getByTestId('laast-tekst').first().innerText()) as string).replace(/\s+/g, ' ');
      for (const v of ['møtereferat av 18. september 2026', 'e-post av 17. september 2026'])
        if (!brevet.toLowerCase().includes(v)) throw new Error(`Brevet viser ikke til ${v}: ${brevet}`);
      await smalt('varslene-brevet-te');
      await kontrollert.check();
      await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor({ timeout: 30_000 });
      await smalt('varslene-sendt-te');
      await te.goto(saksrute);
      await te.getByRole('list', { name: /^Brevene/ }).waitFor({ timeout: 30_000 });
      await smalt('varslene-traaden-te');
      await bh.goto(saksrute);
      await bh.getByRole('list', { name: /^Brevene/ }).waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/varslene-traaden-bh.png`, fullPage: true });
    },
  },
  'fristen-faar-nytt-navn': {
    tittel: 'Forsinket stålleveranse til hall B',
    formaal:
      '#2763 4b: totalentreprenøren gir fristen «7 Sluttfristen» fra forrige kravversjon et nytt navn og legger til en ny frist med det gamle. Skjemaet markerer navnet i den nye raden, som kjernen avviser (KA-U79).',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte arbeidstegningene for stålet tre uker etter avtalt tid.',
      },
      {
        handling: 'krav',
        spor: 'frist',
        frister: [{ nummer: '7', navn: 'Sluttfristen', dager: 20 }],
        navn: 'K-f1',
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      await te.goto(`${saksrute.split('?')[0]}?spor=frist`);
      await te.getByRole('button', { name: 'Oppdater kravet' }).first().click({ timeout: 30_000 });
      await te.getByRole('button', { name: /^Endre / }).first().click();
      await te.getByRole('textbox', { name: 'Navnet i kontrakten' }).fill('Delfristen');
      await te.getByRole('button', { name: 'Ferdig' }).click();
      await te.getByRole('button', { name: 'Legg til frist' }).click();
      await te.getByRole('radio', { name: 'En frist som ikke er registrert' }).last().check();
      await te.getByRole('textbox', { name: 'Nummeret i kontrakten' }).last().fill('7');
      await te.getByRole('textbox', { name: 'Navnet i kontrakten' }).last().fill('Sluttfristen');
      await te.getByLabel('Antall dager du krever').last().fill('5');
      await te.getByRole('textbox', { name: /Begrunnelse/ }).fill('Stålet kom tre uker for sent.');
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      const feltet = te.getByText('Fristen har stått i en annen rad i kravet før.', { exact: false }).first();
      await feltet.waitFor({ timeout: 30_000 });
      await feltet.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/fristen-to-ganger-te.png` });
      await te.setViewportSize({ width: 390, height: 844 });
      await feltet.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/fristen-to-ganger-te-390.png` });
      await te.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'brevform-c-kravet': {
    tittel: 'Ny fundamentering under kulverten',
    formaal:
      '#2739: totalentreprenørens vederlagskrav med tre kravposter og den særskilte vederlagsjusteringen, så tabellen i kravet har beløp, sum og en post etter regningsarbeid med eget punkt (LV-U97 punkt 6, V12 i prototypen for brevform C).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for fundamentene tre uker etter avtalt tid.',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { belop: 180000 },
          { oppgjoersform: 'regningsarbeid', varsel: 'kravet' },
          { belop: 60000 },
        ],
        produktivitet: 40000,
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      /** TE åpner kravet i tråden og ser tabellen i brevet. */
      async function tabellen(bredde: number, fil: string) {
        await te.setViewportSize({ width: bredde, height: bredde < 500 ? 844 : 900 });
        await te.goto(saksrute);
        await te
          .getByRole('button', { name: /Krav om vederlagsjustering/ })
          .first()
          .click({ timeout: 30_000 });
        const overskriften = te.getByRole('heading', { name: /Vederlagsjustering$/ }).first();
        await overskriften.waitFor({ timeout: 30_000 });
        await overskriften.scrollIntoViewIfNeeded();
        await te.screenshot({ path: `${ut}/${fil}` });
      }
      await tabellen(1440, 'kravet-brev-te.png');
      await tabellen(390, 'kravet-brev-te-390.png');
      await te.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'brevform-c-ordene': {
    tittel: 'Ny fundamentering under kulverten',
    formaal:
      '#2740: byggherrens svar med begrunnelse under to kravposter og forbehold, så brevet viser ledeteksten «Begrunnelse», overskriften med posten og ordene i V9 (prototypen for brevform C).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for fundamentene tre uker etter avtalt tid.',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ belop: 180000 }, { oppgjoersform: 'regningsarbeid' }, { belop: 60000 }],
      },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            utdypninger: {
              P1: 'Påslaget for rigg er regnet to ganger.',
              P2: 'Timelistene skal leveres ukentlig.',
            },
            utdypning: 'Byggherren tar forbehold om å kontrollere mengdene i P1 mot sluttoppgjøret.',
            kravposter: [
              { post: 'P1', vurdering: 'delvis', godkjent_belop: 140000 },
              { post: 'P2' },
              { post: 'P3', metode_akseptert: false, oensket_metode: 'regningsarbeid' },
            ],
          },
        ],
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      /** TE åpner svaret i tråden og ser punktet for P1 med begrunnelsen. */
      async function punktet(bredde: number, fil: string) {
        await te.setViewportSize({ width: bredde, height: bredde < 500 ? 844 : 900 });
        await te.goto(saksrute);
        await te
          .getByRole('button', { name: /Svar på påberopelsen og krav om vederlagsjustering/ })
          .first()
          .click({ timeout: 30_000 });
        const overskriften = te.getByRole('article').getByRole('group', { name: 'P1 Kravposten i bevis-saken' });
        await overskriften.waitFor({ timeout: 30_000 });
        const teksten = (await overskriften.innerText()).replace(/\s+/g, ' ');
        if (!/begrunnelse Påslaget for rigg er regnet to ganger\./i.test(teksten))
          throw new Error(`P1 mangler begrunnelsen: ${teksten}`);
        await overskriften.scrollIntoViewIfNeeded();
        await te.screenshot({ path: `${ut}/${fil}` });
      }
      await punktet(1440, 'ordene-brev-te.png');
      await punktet(390, 'ordene-brev-te-390.png');
      await te.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'brevform-c-beloepene': {
    tittel: 'Ny fundamentering under kulverten',
    formaal:
      '#2738: byggherrens svar på et vederlagskrav med fire kravposter, forholdet avslått og varselet etter punkt 34.1.2 for sent, så tabellen i «Vederlagsjustering» har beløp og sum, regningsarbeid og et tilbud som ikke er akseptert (LV-U97, prototypen for brevform C).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for fundamentene tre uker etter avtalt tid.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt' }],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { belop: 180000 },
          { oppgjoersform: 'regningsarbeid' },
          { belop: 60000 },
          { belop: 30000 },
        ],
      },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: false,
            utdypning: 'Varselet kom etter at arbeidet var i gang.',
            kravposter: [
              { post: 'P1', vurdering: 'delvis', godkjent_belop: 140000 },
              { post: 'P2' },
              { post: 'P3', metode_akseptert: false, oensket_metode: 'regningsarbeid' },
              { post: 'P4', vurdering: 'godkjent', godkjent_belop: 30000 },
            ],
          },
        ],
      },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      /** BH åpner svaret i tråden og ser tabellen i brevet. */
      async function tabellen(bredde: number, fil: string) {
        await bh.setViewportSize({ width: bredde, height: bredde < 500 ? 844 : 900 });
        await bh.goto(saksrute);
        await bh
          .getByRole('button', { name: /Svar på krav om vederlagsjustering/ })
          .first()
          .click({ timeout: 30_000 });
        const overskriften = bh.getByRole('heading', { name: /Vederlagsjustering$/ }).first();
        await overskriften.waitFor({ timeout: 30_000 });
        await overskriften.scrollIntoViewIfNeeded();
        await bh.screenshot({ path: `${ut}/${fil}` });
      }
      await tabellen(1440, 'beloepene-brev-bh.png');
      await tabellen(390, 'beloepene-brev-bh-390.png');
      await bh.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'varselet-rettet': {
    tittel: 'Ekstra graving ved kum 4',
    formaal:
      '#3658, VS-U182: kravet bygger på punkt 2 i et dokument som er rettet etter kravet. Skjemaet og brevet om rettet varseldato viser til punkt 2 i det rettede dokumentet.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        utdypning: 'Grunnen ved kum 4 er fjell der rapporten viste løsmasser.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [{ hjemmel: '34.1.3' }, { hjemmel: '34.4', arbeid: 'Ekstra graving' }],
        sendt: '2026-09-20',
        beskrivelse: 'Varsel om ekstra graving',
        navn: 'V-v1',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ beskrivelse: 'Ekstra graving', oppgjoersform: 'regningsarbeid', varsel: 'V-v1#varsel2' }],
      },
      { handling: 'retting', gjelder: 'V-v1#varsel2', dato: '2026-09-20' },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const dokumentet = 'punkt 2 i totalentreprenørens brev av 20. september 2026';
      await te.goto(`${saksrute.replace(/\?.*$/, '')}?spor=vederlag`);
      await te.getByRole('button', { name: /^Rett datoen for varselet/ }).first().click(vent);
      const lenken = te.getByRole('button', { name: /^Punkt\s2\si/ });
      await lenken.click(vent);
      await bilderIToBredder(te, `${ut}/varselet-rettet-skjema`);
      const panelet = (await te.locator(`#${await lenken.getAttribute('aria-controls')}`).innerText()).replace(/\s+/g, ' ');
      if (!panelet.includes('2 av 2')) throw new Error(`Lenken åpner ikke det rettede dokumentet: ${panelet}`);
      await te.getByLabel('Ny dato for når varselet ble sendt').fill('2026-09-19');
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      const brevet = te.getByTestId('laast-tekst').filter({ visible: true }).first();
      await brevet.waitFor(vent);
      const tekst = (await brevet.innerText()).replace(/\s+/g, ' ');
      if (!tekst.includes(`i ${dokumentet} ble sendt 20. september 2026`))
        throw new Error(`Brevet viser ikke til det rettede dokumentet: ${tekst}`);
      await kontrollerAxe(te, 'brevet om rettet varseldato');
      await bilderIToBredder(te, `${ut}/varselet-rettet-brevet`);
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
      await te.getByRole('button', { name: 'Send rettingen til byggherren' }).click();
      await te.getByRole('button', { name: /^Punkt\s2\si/ }).waitFor({ ...vent, state: 'detached' });
      await te.screenshot({ path: `${ut}/varselet-rettet-sendt.png`, fullPage: true });
    },
  },
  'sak-uten-paaberopelse': {
    tittel: 'Teglforblending på fasaden',
    formaal:
      '#2680: en sak uten påberopelse, som en sak fra en topic (KT-U12 punkt 4). Totalentreprenøren får skjemaet for den første påberopelsen når saken åpnes, og sender den i saken.',
    steg: [],
    async iNettleseren({ te, bh, saksrute, ut }) {
      // Lenken i kommentaren på topicen har ikke `?spor=` (#2680).
      await te.goto(saksrute.split('?')[0]);
      await te.getByRole('button', { name: 'Se brevet før sending' }).waitFor({ timeout: 30_000 });
      await te.getByRole('button', { name: /^Endringer, jf\. punkt/ }).click();
      await te.getByRole('radio', { name: /^Irregulær endring/ }).click();
      await te
        .getByLabel('Beskrivelse av pålegget')
        .fill('Byggherren påla teglforblending i stedet for platekledning.');
      await te.getByLabel('Når mottok totalentreprenøren pålegget?').fill('2026-11-30');
      await te.screenshot({ path: `${ut}/paaberopelse-skjema-te.png`, fullPage: true });
      await te.getByRole('button', { name: 'Se brevet før sending' }).click();
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/paaberopelse-brev-te.png`, fullPage: true });
      await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
      await te.getByText('Påberopelsen er sendt.', { exact: false }).first().waitFor({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/paaberopelse-sendt-te.png`, fullPage: true });
      // Når påberopelsen er sendt, ser totalentreprenøren oversikten.
      await te.goto(saksrute.split('?')[0]);
      await te.getByRole('heading', { level: 1 }).waitFor({ timeout: 30_000 });
      if (await te.getByRole('button', { name: 'Se brevet før sending' }).count())
        throw new Error('Skjemaet for påberopelsen står etter at den er sendt.');
      await te.screenshot({ path: `${ut}/paaberopelse-oversikt-te.png`, fullPage: true });
      await bh.goto(saksrute.split('?')[0]);
      await bh.getByRole('button', { name: 'Svar på påberopelsen' }).waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/paaberopelse-mottatt-bh.png`, fullPage: true });
    },
  },
  'standpunkt-til-svaret': {
    tittel: 'Pelingen i akse B',
    formaal:
      '#2720 (LV-U95, som endrer LV-U75): totalentreprenørens standpunkt til byggherrens svar i forbeholdet sist i en ny kravversjon, i kravskjemaene for vederlag og frist.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for pelingen tre uker etter avtalt tid.',
      },
      { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' },
      { handling: 'krav', spor: 'frist', frister: [{ frist_id: 2, dager: 20 }], navn: 'K-f1' },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            vurdering: 'delvis',
            godkjent_belop: 60000,
            varslet_i_tide: true,
            utdypning: 'Godtas med 60 000 kr for merarbeidet.',
          },
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            hindring: true,
            spesifisering_i_tide: true,
            frister: [{ dager: 10 }],
          },
        ],
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      /** TE oppdaterer kravet i sporet, skriver standpunktet i forbeholdet sist og ser brevet. */
      async function oppdater(spor: string, standpunkt: string, endre: () => Promise<void>) {
        await te.goto(`${saksrute.split('?')[0]}?spor=${spor}`);
        await te.getByRole('button', { name: 'Oppdater kravet' }).first().click({ timeout: 30_000 });
        await endre();
        const feltet = te.getByRole('textbox', { name: /^Forbehold/ });
        // Forbeholdet er foldet i kravet om vederlagsjustering.
        const fold = te.getByRole('button', { name: /^Forbehold/ });
        if ((await fold.count()) && !(await feltet.isVisible())) await fold.first().click();
        await feltet.fill(standpunkt);
        await feltet.scrollIntoViewIfNeeded();
        await te.screenshot({ path: `${ut}/forbehold-${spor}-te.png` });
        await te.setViewportSize({ width: 390, height: 844 });
        await feltet.scrollIntoViewIfNeeded();
        await te.screenshot({ path: `${ut}/forbehold-${spor}-te-390.png` });
        await te.setViewportSize({ width: 1440, height: 900 });
        await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).waitFor({ timeout: 30_000 });
        await te.screenshot({ path: `${ut}/forbehold-${spor}-brev-te.png`, fullPage: true });
      }
      await oppdater('vederlag', 'Totalentreprenøren er ikke enig i at merarbeidet er mindre enn kravet.', async () => {
        await te.getByRole('button', { name: /^Endre P1/ }).click();
        await te.getByRole('textbox', { name: 'Beløpet du krever' }).fill('90000');
        await te.getByRole('button', { name: 'Ferdig' }).click();
      });
      await oppdater('frist', 'Totalentreprenøren er ikke enig i at forsinkelsen er kortere enn kravet.', async () => {
        await te.getByRole('button', { name: /^Endre / }).first().click();
        await te.getByLabel('Antall dager du krever').fill('15');
        await te.getByRole('textbox', { name: /Begrunnelse/ }).fill('Pelingen tar lenger enn antatt.');
      });
    },
  },
  'saerskilt-oppgjoersform': {
    tittel: 'Omlegging av rør under plata',
    formaal:
      'K-2 i #1294 (OV-U106): totalentreprenøren velger oppgjørsformen for den særskilte vederlagsjusteringen i kravskjemaet, og en ny versjon tar den med.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for rørene tre uker etter avtalt tid.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' }],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Send krav om vederlagsjustering' }).click({ timeout: 30_000 });
      await te.getByRole('textbox', { name: 'Beskrivelse av posten' }).fill('Omlegging av rør');
      await te.getByRole('radio', { name: /^Fast sum/ }).check();
      await te.getByRole('textbox', { name: 'Beløpet du krever' }).fill('210000');
      await te.getByRole('button', { name: 'Ferdig' }).click();
      await te.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' }).click();
      const saerskilt = () =>
        te.getByRole('listitem').filter({ has: te.getByRole('heading', { name: /^P2/, level: 4 }) });
      const posten = saerskilt();
      await posten.getByRole('textbox', { name: 'Beskrivelse av posten' }).fill('Nedsatt produktivitet');
      await posten.getByRole('radio', { name: /^Regningsarbeid/ }).check();
      await posten.getByRole('textbox', { name: /^Kostnadsoverslag/ }).fill('40000');
      await posten.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/saerskilt-aapen-te.png` });
      await te.setViewportSize({ width: 390, height: 844 });
      await posten.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/saerskilt-aapen-te-390.png` });
      await te.setViewportSize({ width: 1440, height: 900 });
      await posten.getByRole('button', { name: 'Ferdig' }).click();
      await te.screenshot({ path: `${ut}/saerskilt-skjema-te.png`, fullPage: true });
      // #3143: en kravpost som lukkes uten å være fylt ut, har «Fyll ut», og så fjernes den.
      await te.getByRole('button', { name: 'Legg til kravpost' }).click();
      await te.getByRole('button', { name: 'Ferdig' }).first().click();
      const fyllUt = te.getByRole('button', { name: /^Fyll ut P3/ });
      await fyllUt.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/fyll-ut-te.png` });
      await fyllUt.click();
      await te.getByRole('button', { name: 'Fjern posten' }).click();
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
      await te.screenshot({ path: `${ut}/saerskilt-brev-te.png`, fullPage: true });
      const [svar] = await Promise.all([
        te.waitForResponse(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r: any) => r.url().endsWith('/kommandoer') && r.request().method() === 'POST'
        ),
        te.getByRole('button', { name: 'Send til byggherren' }).click(),
      ]);
      console.log(`TE  POST kommandoer (kravet med den særskilte posten): ${svar.status()}`);
      if (svar.status() !== 201) throw new Error(`Kravet ble ikke sendt: ${await svar.text()}`);
      await te.getByText('Brevet er sendt til byggherren.').waitFor({ timeout: 30_000 });
      // En ny versjon tar med oppgjørsformen posten hadde (funn 2 i #2667).
      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Oppdater kravet' }).first().click({ timeout: 30_000 });
      const iNy = saerskilt();
      await iNy.getByText('Regningsarbeid').first().waitFor({ timeout: 30_000 });
      await iNy.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/saerskilt-ny-versjon-te.png` });
      // #1306 (OV-U106): BH tar stilling til oppgjørsformen for posten og krever tilbud.
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet' }).click({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).first().check({ timeout: 30_000 });
      const kravposten = (nr: string) =>
        bh.getByRole('listitem').filter({ has: bh.getByRole('heading', { name: new RegExp(`^${nr} `), level: 4 }) });
      await kravposten('P1').getByRole('radio', { name: /^Fast sum/ }).check();
      await kravposten('P1').getByRole('radio', { name: 'Hele', exact: true }).check();
      await kravposten('P1').getByRole('button', { name: 'Ferdig' }).click();
      const iPosten = kravposten('P2');
      await iPosten.scrollIntoViewIfNeeded();
      await bh.screenshot({ path: `${ut}/saerskilt-svar-tomt-bh.png` });
      await iPosten.getByRole('checkbox', { name: /^Krev spesifisert tilbud for P2/ }).check();
      // Punkt 34.1.3 for utgiftene og punkt 34.4 for regningsarbeidet (VS-U146 punkt 12).
      for (const ingen of await iPosten.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).all())
        await ingen.check();
      await iPosten.scrollIntoViewIfNeeded();
      await bh.screenshot({ path: `${ut}/saerskilt-svar-bh.png` });
      await bh.setViewportSize({ width: 390, height: 844 });
      await iPosten.scrollIntoViewIfNeeded();
      await bh.screenshot({ path: `${ut}/saerskilt-svar-bh-390.png` });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.screenshot({ path: `${ut}/saerskilt-svar-brev-bh.png`, fullPage: true });
      await sendSvaret();
    },
  },
  trekket: {
    tittel: 'Tegningene for fundamentene kom sent',
    formaal:
      '#2013: totalentreprenørens trekk av kravet om vederlagsjustering etter byggherrens svar, og så av påberopelsen, gjennom brevkontrollen. #2642: merknaden om trekket på siden for vederlaget.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for fundamentene tre uker etter avtalt tid.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', utdypning: 'Tegningene ble levert til avtalt tid.' }],
      },
      { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            vurdering: 'delvis',
            godkjent_belop: 60000,
            varslet_i_tide: true,
            utdypning: 'Godtas med 60 000 kr for merarbeidet.',
          },
        ],
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      /** TE trekker i sporet bak fanen: brevkontrollen før sendingen, og saken etter den. */
      async function trekk(fane: string, knapp: RegExp, navn: string) {
        await te.goto(saksrute);
        await te
          .getByRole('navigation', { name: 'Forholdet og kravene i saken' })
          .getByRole('button', { name: fane })
          .click({ timeout: 30_000 });
        await te.getByRole('list', { name: /^Brevene/ }).waitFor({ timeout: 30_000 });
        await te.getByRole('button', { name: knapp }).click({ timeout: 30_000 });
        await te.getByText(/^Trekket kan ikke gjøres om/).waitFor();
        await te.screenshot({ path: `${ut}/${navn}-kontroll-te.png`, fullPage: true });
        await te.setViewportSize({ width: 390, height: 844 });
        await te.screenshot({ path: `${ut}/${navn}-kontroll-te-390.png`, fullPage: true });
        await te.setViewportSize({ width: 1440, height: 900 });
        await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
        await te.getByRole('button', { name: 'Send til byggherren' }).click();
        await te.getByText('Brevet er sendt til byggherren.').waitFor({ timeout: 30_000 });
        await te.getByRole('button', { name: 'Tilbake til saken' }).click();
        await te.getByRole('list', { name: /^Brevene/ }).waitFor({ timeout: 30_000 });
        await te.screenshot({ path: `${ut}/${navn}-sendt-te.png`, fullPage: true });
      }
      await trekk('Vederlagsjustering', /^Trekk kravet/, 'trekk-vederlag');
      // #2642: siden for vederlaget sier at kravet er trukket, og i hvilket brev.
      await te.getByRole('note').filter({ hasText: /^Kravet er trukket i brev \d+\.$/ }).waitFor();
      await trekk('Forholdet', /^Trekk saken/, 'trekk-forhold');
    },
  },
  'kortere-svar': {
    tittel: 'Pelene må forlenges under bygg B',
    formaal:
      '#3082: de korte svarene i knapperaden i svaret på påberopelsen (punkt 1), «Kan du beregne dagene nå?» i svaret på forespørselen (punkt 2) og enhetsprisene i en kravpost (punkt 5). Skjemaene sendes ikke.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren ga pålegg om å forlenge pelene under bygg B.',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      { handling: 'foresporsel', navn: 'F-f1' },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      /** Bildet av spørsmålet ved 1440 og 390 px. */
      async function bilde(side: Side, sted: Side, fil: string) {
        for (const bredde of [1440, 390]) {
          await side.setViewportSize({ width: bredde, height: bredde < 500 ? 844 : 900 });
          // Brikken i knapperaden glir til plassen etter at bredden er endret.
          await side.waitForTimeout(400);
          await sted.scrollIntoViewIfNeeded();
          await side.screenshot({ path: `${ut}/${fil}${bredde < 500 ? '-390' : ''}.png` });
        }
        await side.setViewportSize({ width: 1440, height: 900 });
      }
      const sporet = async (side: Side, navn: string) => {
        await side.goto(saksrute);
        await side
          .getByRole('navigation', { name: 'Forholdet og kravene i saken' })
          .getByRole('button', { name: navn, exact: true })
          .click({ timeout: 30_000 });
      };

      // Punkt 1: «Enig» med merket, og uten merket etter «Varselet kom for sent».
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på påberopelsen' }).first().click({ timeout: 30_000 });
      const forholdet = bh.getByRole('group', { name: 'Hva svarer du på påberopelsen?' });
      await forholdet.waitFor({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'Ingen innsigelse' }).check();
      await forholdet.getByRole('radio', { name: 'Enig. Svaret er en endringsordre' }).check();
      await bilde(bh, forholdet, 'forholdet-enig-bh');
      await bh.getByRole('radio', { name: 'Varselet kom for sent' }).check();
      await bilde(bh, forholdet, 'forholdet-for-sent-bh');

      // Punkt 2: svaret på forespørselen i fristkravet.
      await sporet(te, 'Fristforlengelse');
      await te.getByRole('button', { name: /^Svar på forespørselen/ }).first().click({ timeout: 30_000 });
      await te
        .getByRole('group', { name: /^Svarer du på en forespørsel om antall dager\?/ })
        .getByRole('radio', { name: 'Ja', exact: true })
        .check({ timeout: 30_000 });
      const beregne = te.getByRole('group', { name: /^Kan du beregne dagene nå\?/ });
      await beregne.waitFor({ timeout: 30_000 });
      // #3338: ingen av svarene er valgt på forhånd, og skjemaet sier fra når svaret mangler.
      if (await beregne.locator('input:checked').count())
        throw new Error('«Kan du beregne dagene nå?» er besvart på forhånd');
      await bilde(te, beregne, 'foresporselen-te');
      await te.getByRole('button', { name: 'Se brevet før sending', exact: true }).click();
      await beregne.getByText('Svar på om du kan beregne dagene nå.').waitFor();
      await kontrollerAxe(te, 'fristkravet uten svar på spørsmålet');
      await bilde(te, beregne, 'foresporselen-mangler-te');
      await beregne.getByRole('radio', { name: 'Ja', exact: true }).check();
      await kontrollerAxe(te, 'fristkravet med dagene');
      await bilde(te, beregne, 'foresporselen-ja-te');

      // Punkt 5: enhetsprisene i en kravpost.
      await sporet(te, 'Vederlagsjustering');
      await te.getByRole('button', { name: /^Send krav om vederlagsjustering/ }).first().click({ timeout: 30_000 });
      await te.getByRole('radio', { name: /^Enhetspriser/ }).first().check({ timeout: 30_000 });
      const prisene = te.getByRole('group', { name: /^Enhetsprisene/ });
      await prisene.waitFor({ timeout: 30_000 });
      await bilde(te, prisene, 'enhetsprisene-te');
      await kontrollerAxe(te, 'kravposten med enhetspriser');
    },
  },
  foresporselen: {
    tittel: 'Pelene må forlenges',
    formaal:
      '#2015: byggherrens forespørsel om antall dager etter punkt 33.6.2 (BF-47) gjennom brevkontrollen, etter innsigelsen mot varselet (variant B), og forespørselen for begge partene etterpå.',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Peletegningene viser en pelelengde som ikke lar seg gjennomføre i grunnforholdene på tomta.',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          {
            spor: 'frist',
            navn: 'S-v1',
            gjelder: 'V-f1#varsel',
            varslet_i_tide: false,
            utdypning: 'Forholdet var kjent for totalentreprenøren i lang tid før varselet ble sendt.',
          },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const tilFristen = async (side: Side) => {
        await side.goto(saksrute);
        await side
          .getByRole('navigation', { name: 'Forholdet og kravene i saken' })
          .getByRole('button', { name: /^Fristforlengelse/ })
          .click({ timeout: 30_000 });
        await side.getByRole('list', { name: /^Brevene/ }).waitFor({ timeout: 30_000 });
      };
      await tilFristen(bh);
      await bh.screenshot({ path: `${ut}/foresporsel-foer-bh.png`, fullPage: true });
      await bh.getByRole('button', { name: 'Be om antall dager' }).click({ timeout: 30_000 });
      await bh.getByLabel('Hva gjelder forespørselen?').fill('Dagene for de forlengede pelene.');
      await bh.getByRole('button', { name: 'Vis til brev 3 i begrunnelsen' }).click();
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/foresporsel-kontroll-bh.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/foresporsel-kontroll-bh-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
      await bh.getByRole('button', { name: 'Send til totalentreprenøren' }).click();
      await bh.getByText('Brevet er sendt til totalentreprenøren.').waitFor({ timeout: 30_000 });
      await bh.getByRole('button', { name: 'Tilbake til saken' }).click();
      await bh.getByRole('list', { name: /^Brevene/ }).waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/foresporsel-sendt-bh.png`, fullPage: true });
      await tilFristen(te);
      await te.getByText(/Byggherren ba om dagene/).first().waitFor({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/foresporsel-mottatt-te.png`, fullPage: true });
    },
  },
  'korrespondanse-paa-nytt': {
    tittel: 'Omlegging av overvann i akse B',
    formaal:
      'BF-49 PR 1 (#807, #2455): dokumentasjon fra et skjema som ikke er fylt ut, lagt til på nytt som varsel om vederlagsjustering og fristforlengelse i samme brev, og korrespondanse fra motparten.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt omlegging av overvannet i akse B.',
      },
      {
        handling: 'registrert_brev',
        part: 'TE',
        sporene: ['vederlag'],
        sendt: '2026-09-20',
        korrespondansetype: 'brev',
        beskrivelse: 'Varsel om vederlag og frist for omleggingen',
        ikke_fylt_ut: 'krav',
        navn: 'R1',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vederlag = saksrute;
      await te.goto(vederlag);
      // «Rett registreringen» står ved egen registrering i høyre kolonne (U-16 i BF-49).
      await te
        .getByRole('button', { name: 'Varsel om vederlag og frist for omleggingen', exact: true })
        .click({ timeout: 30_000 });
      const paaNytt = te.getByRole('button', { name: /^Rett registreringen/ });
      await paaNytt.waitFor({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/paa-nytt-traad-te.png`, fullPage: true });
      await paaNytt.click();
      await te.getByRole('heading', { name: 'Legg til dokumentet på nytt' }).waitFor();
      // Ett punkt per varsel (VS-U146 punkt 8).
      await te.getByRole('combobox', { name: 'Hva er det?' }).selectOption('varsel');
      await te.getByRole('radio', { name: /^Varsel om vederlagsjustering/ }).check();
      await te.getByRole('button', { name: 'Legg til et punkt' }).click();
      const frist = te.getByRole('group', { name: 'Punkt 2' });
      await frist.getByRole('radio', { name: 'Totalentreprenøren', exact: true }).check();
      await frist.getByRole('combobox', { name: 'Hva er det?' }).selectOption('varsel');
      await frist.getByRole('radio', { name: /^Varsel om fristforlengelse/ }).check();
      await te.screenshot({ path: `${ut}/paa-nytt-skjema-te.png`, fullPage: true });
      await te.setViewportSize({ width: 390, height: 844 });
      await te.screenshot({ path: `${ut}/paa-nytt-skjema-te-390.png`, fullPage: true });
      await te.setViewportSize({ width: 1440, height: 900 });
      await te.getByRole('button', { name: 'Legg til', exact: true }).click();
      await te.getByText('Dokumentet er lagt til.').waitFor({ timeout: 30_000 });
      for (const [spor, varselet] of [
        ['frist', 'Varsel om fristforlengelse'],
        ['vederlag', 'Varsel om vederlagsjustering'],
      ] as const) {
        await te.goto(vederlag.replace('spor=vederlag', `spor=${spor}`));
        const lista = te.getByRole('region', { name: 'Ikke sendt som brev' });
        await lista.getByText(varselet).first().waitFor({ timeout: 30_000 });
      }
      await te.screenshot({ path: `${ut}/paa-nytt-lagt-til-te.png`, fullPage: true });

      await bh.goto(vederlag);
      await bh.getByRole('button', { name: 'Legg til dokument' }).click({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'E-post', exact: true }).check();
      await bh.getByRole('radio', { name: 'Totalentreprenøren' }).check();
      await bh.getByRole('combobox', { name: 'Hva er det?' }).waitFor();
      await bh.screenshot({ path: `${ut}/motparten-bh.png`, fullPage: true });
    },
  },
  'samme-korrespondanse': {
    tittel: 'Omlegging av overvann i akse B',
    formaal:
      '#2506 (OV-U130–OV-U134, U-10 i BF-49): byggherren og totalentreprenøren har lagt til samme møtereferat med ulik dato, og tråden viser det én gang med begge datoene. Skjemaet spør om korrespondansen byggherren har lagt til.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt omlegging av overvannet i akse B.',
      },
      {
        handling: 'registrert_brev',
        part: 'BH',
        avsender: 'TE',
        sporene: ['vederlag'],
        sendt: '2026-09-15',
        korrespondansetype: 'moetereferat',
        beskrivelse: 'Referat fra byggemøte 7',
        navn: 'R1',
      },
      {
        handling: 'registrert_brev',
        part: 'TE',
        sporene: ['vederlag'],
        sendt: '2026-09-14',
        korrespondansetype: 'moetereferat',
        beskrivelse: 'Referat fra byggemøte 7',
        samme_korrespondanse: 'R1',
        navn: 'R2',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vederlag = saksrute;
      await te.goto(vederlag);
      // Referatet er en lukket rad, og tittelen åpner registreringene (U-16 i BF-49).
      await te.getByText('av begge sider').waitFor({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/samme-traad-lukket-te.png`, fullPage: true });
      await te.getByRole('button', { name: 'Referat fra byggemøte 7', exact: true }).click();
      await te
        .getByText('Totalentreprenøren har oppgitt at det er samme korrespondanse.', {
          exact: false,
        })
        .waitFor({ timeout: 30_000 });
      await te.screenshot({ path: `${ut}/samme-traad-te.png`, fullPage: true });
      await te.setViewportSize({ width: 390, height: 844 });
      await te.screenshot({ path: `${ut}/samme-traad-te-390.png`, fullPage: true });
      await te.setViewportSize({ width: 1440, height: 900 });
      await te.getByRole('button', { name: 'Legg til dokument' }).click();
      await te.getByRole('radio', { name: 'Møtereferat' }).check();
      await te.getByRole('radio', { name: 'Totalentreprenøren' }).check();
      await te.getByRole('group', { name: /Har byggherren lagt til dette dokumentet\?/ }).waitFor();
      await te.getByRole('radio', { name: /^Referat fra byggemøte 7/ }).check();
      await te.screenshot({ path: `${ut}/samme-skjema-te.png`, fullPage: true });
      await te.setViewportSize({ width: 390, height: 844 });
      await te.screenshot({ path: `${ut}/samme-skjema-te-390.png`, fullPage: true });

      await bh.goto(vederlag);
      await bh.getByRole('button', { name: 'Referat fra byggemøte 7', exact: true }).click({ timeout: 30_000 });
      await bh.getByRole('button', { name: /^Rett registreringen/ }).waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/samme-traad-bh.png`, fullPage: true });
    },
  },
  'avsluttet-sak-avslaget': {
    tittel: 'Endret trasé for drensledningen',
    formaal: '#3524: totalentreprenøren godtar avslaget på forholdet, og saken er avsluttet (VS-U146 punkt 20).',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        dato: '2026-08-15',
      },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 300000 }] },
      {
        handling: 'brev',
        navn: 'D-svar',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', varslet_i_tide: true }],
      },
    ],
    iNettleseren: (n) => avslutter(n, 'Godta avslaget'),
  },
  'innsigelsen-godtatt': {
    tittel: 'Endret trasé for spillvannsledningen',
    formaal:
      '#3561 (resultat 8), VS-U146 punkt 12 og OV-U150 punkt 2: totalentreprenøren godtar innsigelsen etter punkt 32.2, kravene faller bort, og saken er åpen. Deretter retter totalentreprenøren bort et dokument som ikke hører til saken.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        dato: '2026-08-15',
      },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 300000 }] },
      {
        handling: 'registrert_brev',
        part: 'TE',
        sporene: ['vederlag'],
        sendt: '2026-09-20',
        korrespondansetype: 'e_post',
        beskrivelse: 'E-post om asfalten i akse D',
        navn: 'R1',
      },
      {
        handling: 'brev',
        navn: 'D-svar',
        svar: [
          {
            spor: 'forhold',
            navn: 'S-g1',
            resultat: 'godkjent',
            varslet_i_tide: false,
            utdypning: 'Byggherren mottok varselet flere uker etter pålegget.',
          },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const paaSiden = (spor: string) => saksrute.replace(/spor=\w+/, `spor=${spor}`);
      const beggeModusene = async (side: Side, hva: string, dialog?: { aapne: () => Promise<void>; lukk: () => Promise<void> }) => {
        for (const colorScheme of ['light', 'dark'] as const) {
          await side.emulateMedia({ colorScheme });
          for (const [width, height] of [[1440, 900], [390, 844]] as const) {
            await side.setViewportSize({ width, height });
            await side.waitForTimeout(500);
            await dialog?.aapne();
            // Hele siden endrer vinduet mens bildet tas, og registreringene med dialogen settes inn på nytt.
            await side.screenshot({ path: `${ut}/${hva}-${width}-${colorScheme}.png`, fullPage: !dialog });
            await kontrollerAxe(side, `${hva} ${width} ${colorScheme}`);
            const bred = await side.evaluate(
              () => document.documentElement.scrollWidth > document.documentElement.clientWidth
            );
            if (bred) throw new Error(`${hva}: vannrett rulling på ${width} px`);
            await dialog?.lukk();
          }
        }
        await side.emulateMedia({ colorScheme: 'light' });
        await side.setViewportSize({ width: 1440, height: 900 });
        // Registreringene flytter seg mellom raden og høyre kolonne.
        await side.waitForTimeout(500);
      };

      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Godta svaret/ }).click(vent);
      await te.getByText('Kravene i saken faller bort, men saken er fortsatt åpen.').waitFor(vent);
      await beggeModusene(te, 'godta-kontroll-te');
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
      await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor(vent);
      for (const [part, side] of [['te', te], ['bh', bh]] as const)
        for (const spor of ['forhold', 'vederlag']) {
          await side.goto(paaSiden(spor));
          await side.getByRole('note').filter({ hasText: 'Innsigelsen etter punkt' }).first().waitFor(vent);
          await beggeModusene(side, `godtatt-${spor}-${part}`);
        }

      // Saken er åpen, så byggherren kan svare på nytt. Skjemaet sier hva en ny godtakelse gjør.
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: /^Send nytt svar/ }).first().click(vent);
      await bh.getByRole('radio', { name: 'Varselet kom for sent' }).check(vent);
      await bh.getByRole('radio', { name: /^Enig/ }).check();
      await bh.getByText('Kravene i saken faller da bort, men saken er fortsatt åpen.', { exact: false }).first().waitFor(vent);
      await beggeModusene(bh, 'svarskjemaet-bh');

      await te.goto(paaSiden('vederlag'));
      await te.getByRole('button', { name: /^E-post om asfalten i akse D/ }).first().click(vent);
      const knappen = te.getByRole('button', { name: /^Hører ikke til saken:/ });
      await knappen.waitFor(vent);
      await beggeModusene(te, 'dokumentet-te');
      const dialogen = te.getByRole('dialog');
      const aapne = async () => {
        await knappen.click();
        await dialogen.waitFor(vent);
      };
      await beggeModusene(te, 'dokumentet-dialog-te', {
        aapne,
        lukk: () => dialogen.getByRole('button', { name: 'Avbryt' }).click(),
      });
      await aapne();
      await dialogen.getByRole('button', { name: 'Hører ikke til saken' }).click();
      await te.getByText('Dokumentet er merket. Det hører ikke til saken.').waitFor(vent);
      await beggeModusene(te, 'dokumentet-merket-te');
      await bh.goto(paaSiden('vederlag'));
      await bh.getByText('Dokumentet hører ikke til saken, ifølge totalentreprenøren').first().waitFor(vent);
      await beggeModusene(bh, 'dokumentet-merket-bh');
    },
  },
  'avsluttet-sak-trekket': {
    tittel: 'Endret plassering av porten',
    formaal: '#3524: totalentreprenøren trekker påberopelsen, og saken er avsluttet (VS-U146 punkt 20).',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        dato: '2026-08-15',
      },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 300000 }] },
      {
        handling: 'brev',
        navn: 'D-svar',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', varslet_i_tide: true }],
      },
    ],
    iNettleseren: (n) => avslutter(n, /^Trekk saken/),
  },
  'ny-sak-fra-en-annen': {
    tittel: 'Endret fundamentering i akse 4 etter funn av kvikkleire ved nordre gavl',
    formaal:
      '#3671: totalentreprenøren oppretter en ny sak fra denne, trekker påberopelsen og tar den opp igjen. Begge partene ser sakene fra hverandre (GR-U40 punkt 9, VS-U146 punkt 20).',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        dato: '2026-08-15',
      },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 300000 }] },
    ],
    iNettleseren: nySakFraEnAnnen,
  },
  'to-kravposter-med-innsigelser': {
    tittel: 'Spunt og peler i akse D',
    formaal:
      '#2336: leselinjen for en lukket kravpost i svarskjemaet. Innsigelsen etter punkt 34.1.2 gjelder begge kravpostene, og den etter punkt 34.3.3 bare P1 (VS-U146 punkt 15 og OV-U155).',
    spor: 'vederlag',
    steg: [
      // `svikt` gir varslingsplikt etter § 34.1.2, så byggherren kan svare at varselet kom for sent.
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        utdypning: 'Grunnforholdene i akse D avviker fra den geotekniske rapporten.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [
          {
            spor: 'forhold',
            navn: 'S-g1',
            resultat: 'avslaatt',
            utdypning: 'Grunnforholdene er som beskrevet i rapporten.',
          },
        ],
      },
      // To kravposter etter justerte enhetspriser: hver har varselet etter § 34.3.3 og justeringen.
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { oppgjoersform: 'enhetspriser', justert: true },
          { oppgjoersform: 'enhetspriser', justert: true },
        ],
      },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet' }).click({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'Varselet kom for sent', exact: true }).first().check({ timeout: 30_000 });
      const post = (b: string) =>
        bh.getByRole('listitem').filter({ has: bh.getByRole('heading', { name: new RegExp(`^${b} `), level: 4 }) });
      const svar = async (b: string, valg: (string | RegExp)[]) => {
        for (const name of valg) await post(b).getByRole('radio', { name }).check({ timeout: 10_000 });
        await post(b).getByRole('button', { name: 'Ferdig' }).click();
      };
      await svar('P1', [/^Justerte enhetspriser, krevd/, 'Varselet kom for sent']);
      await svar('P2', [/^Justerte enhetspriser, krevd/, 'Ingen innsigelse']);
      const leselinjen = async (b: string): Promise<string> => {
        const teksten = ((await post(b).innerText()) as string).replace(/\s+/g, ' ');
        console.log(`BH  leselinjen for ${b}: ${teksten}`);
        return teksten;
      };
      const [p1, p2] = [await leselinjen('P1'), await leselinjen('P2')];
      for (const b of ['P1', 'P2']) {
        const foerste: string = await post(b).getByRole('list').getByRole('listitem').first().innerText({ timeout: 10_000 });
        if (!/^Hvis innsigelsen om at varselet etter punkt\s34\.1\.2 /.test(foerste))
          throw new Error(`Leselinjen for ${b} begynner ikke med vilkåret etter punkt 34.1.2: ${foerste}`);
      }
      if (!/34\.3\.3/.test(p1)) throw new Error('Leselinjen for P1 mangler innsigelsen etter punkt 34.3.3');
      if (/varselet etter punkt 34\.3\.3 (kom for sent|mangler)/.test(p2)) throw new Error('Leselinjen for P2 har innsigelsen mot varselet for P1');
      // «Heller ikke» står bare ved et annet vilkår enn det forrige.
      if (/heller ikke innsigelsen om at varselet etter punkt 34\.1\.2/.test(p1 + p2))
        throw new Error('Vilkåret etter punkt 34.1.2 er gjentatt med «heller ikke»');
      await bilderIToBredder(bh, `${ut}/leselinjene`);
      await kontrollerAxe(bh, 'svaret med to lukkede kravposter');
    },
  },
  'varsel-alene': {
    tittel: 'Mengdeavvik i dekket over kjeller',
    formaal:
      '#2177: byggherrens svar på et varsel etter punkt 34.3.3 og 34.4 som står alene (G-9 i BF-14).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt tetting av gjennomføringer i dekket over kjeller.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.3.3',
        arbeid: 'Tetting av gjennomføringer',
        navn: 'V-1',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Tetting av gjennomføringer',
        navn: 'V-2',
      },
    ],
    // BH svarer på varselet etter § 34.3.3: for sent, og subsidiært bestrides justeringen (VS-U4).
    // Så svaret på varselet etter § 34.4, som bare kan si at totalentreprenøren ikke varslet før arbeidet ble igangsatt
    // (VS-U77 punkt 31, LV-U109).
    async iNettleseren({ bh, saksrute, ut }) {
      await bh.goto(saksrute);
      const svar = bh.getByRole('button', { name: 'Svar på varselet om justering av enhetsprisene' });
      await svar.click({ timeout: 30_000 });
      await bh.getByRole('heading', { name: /^Svar på varsel om justering av enhetsprisene/ }).waitFor();
      await bh.screenshot({ path: `${ut}/varselsvar-tomt.png`, fullPage: true });
      await bh.getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check();
      await bh.getByRole('radio', { name: 'Bestrider justeringen' }).check();
      await bh.getByRole('button', { name: 'Subsidiært' }).first().waitFor();
      await bh.screenshot({ path: `${ut}/varselsvar-bh.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/varselsvar-bh-390.png`, fullPage: true });
      // «Forkast utkast» står et annet sted på smal skjerm, så dialogen åpnes på nytt i hver bredde (#3052).
      const dialogen = bh.getByRole('dialog', { name: 'Forkaste utkastet?' });
      for (const [width, height, fil] of [[390, 844, 'forkastdialog-390'], [1440, 900, 'forkastdialog']] as const) {
        await bh.setViewportSize({ width, height });
        await bh.getByRole('button', { name: 'Forkast utkast' }).click();
        await dialogen.waitFor();
        await dialogen.screenshot({ path: `${ut}/${fil}.png` });
        await dialogen.getByRole('button', { name: 'Behold utkastet' }).click();
        await dialogen.waitFor({ state: 'hidden' });
        if (!(await bh.getByRole('radio', { name: 'Bestrider justeringen' }).isChecked()))
          throw new Error(`Svaret står ikke etter «Behold utkastet» i bredden ${width}`);
      }
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.screenshot({ path: `${ut}/varselsvar-brev.png`, fullPage: true });
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på varselet om regningsarbeid' }).click();
      await bh.getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check();
      await bh.screenshot({ path: `${ut}/varselsvar-344.png`, fullPage: true });
    },
  },
  'varsel-mellom': {
    tittel: 'Gjennomføringer i dekket over kjeller',
    formaal:
      '#2358: svaret på et varsel etter punkt 34.3.3 lagt til mellom to krav, med svarene fra forrige brev (F-8 i BF-14).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt omlegging av rør i kjeller.',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { oppgjoersform: 'tilbud', belop: 210000 },
          { oppgjoersform: 'tilbud', belop: 120000 },
        ],
      },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            kravposter: [
              { post: 'P1', vurdering: 'godkjent', godkjent_belop: 210000 },
              { post: 'P2', vurdering: 'delvis', godkjent_belop: 80000 },
            ],
          },
        ],
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.3.3',
        arbeid: 'Tetting av gjennomføringer',
        navn: 'V-1',
      },
    ],
    // BH svarer på varselet. Svarene på P1 og P2 i brev 3 står i høyre kolonne og kan ikke endres
    // der (VS-U146 punkt 16); lenken åpner et nytt svar på kravet (#2365).
    async iNettleseren({ bh, saksrute, ut }) {
      await bh.goto(saksrute);
      const svar = bh.getByRole('button', { name: 'Svar på varselet om justering av enhetsprisene' });
      await svar.click({ timeout: 30_000 });
      await bh.getByRole('heading', { name: /^Svar på varsel om justering av enhetsprisene/ }).waitFor();
      await bh.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).check();
      await bh.getByRole('radio', { name: 'Godtar justeringen' }).check();
      await bh.screenshot({ path: `${ut}/varselsvar-mellom.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/varselsvar-mellom-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      const svarene = bh.getByRole('region', { name: /^Svarene på kravet i brev/ });
      if (await svarene.getByRole('button', { name: /^(Endre|Svar på)/ }).count())
        throw new Error('Svarene fra forrige brev har «Endre» i svaret på varselet (VS-U146 punkt 16)');
      // #2365: lenken åpner det nye svaret på kravet, fylt ut med svaret i brev 3.
      await bh.getByRole('button', { name: 'Nytt svar på kravet' }).click();
      const p1 = bh.getByRole('listitem').filter({ has: bh.getByRole('heading', { name: /^P1 /, level: 4 }) });
      await p1.waitFor({ timeout: 10_000 });
      for (const navn of [/^Fast sum, .*210\s000 kr$/, 'Hele'])
        if (!(await p1.getByRole('radio', { name: navn }).isChecked()))
          throw new Error(`P1 er ikke fylt ut med svaret i brev 3: ${navn}`);
      const p2 = bh.getByRole('listitem').filter({ has: bh.getByRole('heading', { name: /^P2 /, level: 4 }) });
      const svaretPaaP2 = (await p2.innerText()).replace(/\s+/g, ' ');
      if (!svaretPaaP2.includes('80 000 kr av 120 000 kr godkjent'))
        throw new Error(`P2 er ikke fylt ut med svaret i brev 3: ${svaretPaaP2}`);
      await bh.screenshot({ path: `${ut}/nytt-vederlagssvar.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/nytt-vederlagssvar-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'brevtraaden-v2': {
    tittel: 'Tegl på østfasaden',
    formaal:
      '#2560: flatene og relasjonene i brevtråden: et eldre og et gjeldende fristkrav med svar, et brev med sammenfall i forholdet og et gjeldende svar på fristen, og sammenfall i vederlaget.',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt tegl i stedet for puss på østfasaden.',
      },
      { handling: 'krav', spor: 'frist', frister: [{ frist_id: 1, dager: 10 }], navn: 'K-f1' },
      { handling: 'krav', spor: 'frist', frister: [{ frist_id: 1, dager: 12 }], navn: 'K-f2' },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ oppgjoersform: 'tilbud', belop: 150000 }],
      },
      {
        handling: 'brev',
        navn: 'D5',
        svar: [
          { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true },
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            spesifisering_i_tide: true,
            hindring: true,
            dager: 8,
          },
        ],
      },
      {
        handling: 'brev',
        navn: 'D6',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            kravposter: [{ post: 'P1', vurdering: 'godkjent', godkjent_belop: 150000 }],
          },
        ],
      },
    ],
    // Sidene for fristen og vederlaget, der raden får flaten for sporets del av brevet (MM-U10).
    async iNettleseren({ te, saksrute, ut }) {
      for (const spor of ['frist', 'vederlag']) {
        await te.goto(saksrute);
        await te.getByRole('list', { name: /^Brevene/ }).waitFor({ timeout: 30_000 });
        await te.screenshot({ path: `${ut}/traaden-${spor}.png`, fullPage: true });
      }
    },
  },
  'datoen-korrigert': {
    tittel: 'Endret trappeløsning i trapperom B',
    formaal:
      '#3375: byggherrens svar på en påberopelse der totalentreprenøren har korrigert datoen pålegget ble mottatt (MM-U59 punkt 10). Raden viser den korrigerte datoen og brevet med korrigeringen.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        dato: '2026-08-30',
      },
      { handling: 'korrigering', dato: '2026-08-24' },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på påberopelsen' }).first().click({ timeout: 30_000 });
      await datoradene(bh, ['24. august 2026', 'i brev 2', kalenderdagerSiden('2026-08-24')]);
      await bilderIToBredder(bh, `${ut}/datoen-korrigert`);
      await kontrollerAxe(bh, 'svaret på påberopelsen med den korrigerte datoen');
    },
  },
  'tidslinja-kort': {
    tittel: 'Leire under fundamentene i akse 4',
    formaal:
      '#3363: tidslinja ved siden av svaret på fristkravet i en kort sak (U-10 til U-12 og U-14 i BF-52). Varselet står i en e-post, og datoen for den er rettet før kravet.',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        dato: '2026-08-18',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1', sendt: '2026-08-27', korrespondansetype: 'e_post' },
      { handling: 'varsel', spor: 'vederlag', navn: 'V-v1' },
      { handling: 'retting', gjelder: 'V-f1#varsel', dato: '2026-08-21', navn: 'R-f1' },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 10 }], viser_til: [{ varsel: 'V-f1#varsel', dokument: 'R-f1', dato: '2026-08-21' }] },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', belop: 120000 },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
      await tidslinjaHar(bh, ['21. august 2026 Dokument fra totalentreprenøren', 'Med varsel om fristforlengelse', 'Krav om fristforlengelse', 'Svaret sendes', 'Overtakelse krevd forlenget 10 dager']);
      await bilderIToBredder(bh, `${ut}/tidslinja-kort-svaret`);
      await kontrollerAxe(bh, 'svaret på fristkravet med tidslinja');

      await te.goto(saksrute);
      await te
        .getByRole('main')
        .getByRole('button', { name: 'Oppdater kravet' })
        .first()
        .click({ timeout: 30_000 });
      await tidslinjaHar(te, ['21. august 2026 Dokument fra totalentreprenøren', 'Med varsel om fristforlengelse', 'Kravet sendes']);
      await bilderIToBredder(te, `${ut}/tidslinja-kort-kravet`);
      await kontrollerAxe(te, 'fristkravet med tidslinja');
    },
  },
  'tidslinja-lang': {
    tittel: 'Leire under fundamentene i akse 7',
    formaal:
      '#3363: tidslinja ved siden av svaret på fristkravet i en sak med mange brev, kortet ned og med alle (U-13 i BF-52).',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        dato: '2026-06-23',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      svaret('D-g1', { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' }),
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 10 }] },
      svaret('D-f1', {
        spor: 'frist',
        navn: 'S-f1',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
        frister: [{ dager: 4 }],
      }),
      referatLagtTil('R1', '2026-07-27', 11),
      { handling: 'krav', spor: 'frist', navn: 'K-f2', frister: [{ frist_id: 1, dager: 14 }] },
      svaret('D-f2', {
        spor: 'frist',
        navn: 'S-f2',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
        frister: [{ dager: 6 }],
      }),
      referatLagtTil('R2', '2026-08-21', 13),
      { handling: 'krav', spor: 'frist', navn: 'K-f3', frister: [{ frist_id: 1, dager: 18 }] },
      svaret('D-f3', {
        spor: 'frist',
        navn: 'S-f3',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
        frister: [{ dager: 8 }],
      }),
      referatLagtTil('R3', '2026-09-09', 14),
      { handling: 'krav', spor: 'frist', navn: 'K-f4', frister: [{ frist_id: 1, dager: 20 }] },
      { handling: 'korrigering', dato: '2026-06-22' },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
      await tidslinjaHar(bh, ['av 16 oppføringer', '22. juni 2026', '23. juni 2026']);
      await bilderIToBredder(bh, `${ut}/tidslinja-lang-svaret`);
      await bh.getByRole('button', { name: 'Vis alle 16' }).click();
      await tidslinjaHar(bh, ['Referat fra byggemøte 13', 'Vis færre']);
      await bilderIToBredder(bh, `${ut}/tidslinja-lang-alle`);
      await kontrollerAxe(bh, 'den lange tidslinja');
    },
  },
  'tidslinja-datoskjemaene': {
    tittel: 'Leire under fundamentene i akse 6',
    formaal:
      '#3363: tidslinja ved siden av korrigeringen, rettingen og datoen etter punkt 34.1.3 (U-10 til U-12 i BF-52), med den nye datoen og dagen brevet sendes.',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        dato: '2026-08-18',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1', sendt: '2026-08-27', korrespondansetype: 'e_post' },
      { handling: 'varsel', spor: 'vederlag', navn: 'V-v1', hjemmel: '34.1.3' },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 10 }], viser_til: [{ varsel: 'V-f1#varsel', dokument: 'V-f1', dato: '2026-08-27' }] },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      async function skjemaet(etikett: RegExp, dato: string, forventet: string[], fil: string) {
        await te.getByLabel(etikett).fill(dato);
        await tidslinjaHar(te, [...forventet, 'Den nye datoen i brevet', 'Brevet sendes']);
        await bilderIToBredder(te, `${ut}/tidslinja-${fil}`);
        await kontrollerAxe(te, `tidslinja i ${fil}`);
      }
      /** Åpner brevet eller dokumentet med teksten `raden` og handlingen ved datoen i det. */
      async function handlingen(spor: string, raden: string | RegExp, navn: RegExp) {
        await te.goto(saksrute.replace('spor=frist', `spor=${spor}`));
        await te
          .getByRole('list', { name: /^Brevene/ })
          .getByRole('listitem')
          .filter({ hasText: raden })
          .locator('button.tittel')
          .first()
          .click({ timeout: 30_000 });
        await te.getByRole('button', { name: navn }).first().click({ timeout: 30_000 });
      }
      await handlingen('forhold', /[Pp]åberopelse\b.*brev 1/s, /^Korriger når/);
      await skjemaet(
        /^Ny dato for når/,
        '2026-08-15',
        ['15. august 2026 Klar over forholdet', '18. august 2026 Klar over forholdet'],
        'korrigeringen'
      );

      await handlingen('frist', 'sendt 27. august 2026', /^Rett datoen/);
      await skjemaet(
        /^Ny dato for når/,
        '2026-08-21',
        ['21. august 2026 Varselet sendt', '27. august 2026 Dokument fra totalentreprenøren', 'Med varsel om fristforlengelse'],
        'rettingen'
      );

      await handlingen('vederlag', /[Vv]arsel om særskilt/, /^Oppgi når utgiftene ble kjent/);
      await skjemaet(
        /^Når ble totalentreprenøren klar over/,
        '2026-08-25',
        ['25. august 2026 Klar over utgiftene ved produktivitetstap', 'Påberopelse av forholdet'],
        'kunnskapsdatoen'
      );
    },
  },
  'foerste-krav-varslet-frist': {
    tittel: 'Tegningene for fundamentene',
    formaal:
      '#2410: varselet i skjemaet for det første kravet (U-3 i BF-51): i vederlaget gis det i dette brevet, og i fristen er det gitt i brev 2.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for fundamentene tre uker etter avtalt tid.',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Send krav om vederlagsjustering' }).click({ timeout: 30_000 });
      const varslene = te.getByRole('region', { name: 'Varslene' });
      await varslene.getByText('Gis i dette brevet.').waitFor();
      await varslene.getByRole('button', { name: 'Varselet er gitt før' }).waitFor();
      await te.screenshot({ path: `${ut}/foerste-krav-vederlag.png` });
      await te.setViewportSize({ width: 390, height: 844 });
      await te.screenshot({ path: `${ut}/foerste-krav-vederlag-390.png` });
      await te.setViewportSize({ width: 1440, height: 900 });
      await te.goto(saksrute.replace('spor=vederlag', 'spor=frist'));
      await te.getByRole('button', { name: 'Send krav om fristforlengelse' }).click({ timeout: 30_000 });
      const varselet = te.getByRole('region', { name: /^Varselet om fristforlengelse/ }).getByText('brev 2');
      await varselet.waitFor();
      await te.getByRole('group', { name: 'Vil du varsle på nytt?' }).waitFor();
      await bilderIToBredder(te, `${ut}/foerste-krav-frist`);
    },
  },
  'hvor-varslet': {
    tittel: 'Kabelbroen i plan 2',
    formaal:
      '#3622: spørsmålene om hvor noe er varslet, i vederlagskravet med fire kravposter, fristkravet, påberopelsen og det korte brevet som viser til et varsel, også med et varsel som er låst (VS-U146 punkt 9).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for kabelbroen i plan 2 tre uker etter avtalt tid.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [
          { hjemmel: '34.1.2' },
          { hjemmel: '34.1.3' },
          { hjemmel: '34.3.3', arbeid: 'Armering i akse D' },
          { hjemmel: '34.4', arbeid: 'Flytting av kabelbroen' },
        ],
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [{ hjemmel: '34.1.2' }],
        sendt: '2026-09-17',
        korrespondansetype: 'e_post',
        beskrivelse: 'E-post om kabelbroen',
        navn: 'V-2',
      },
      {
        handling: 'varsel',
        spor: 'frist',
        sendt: '2026-09-02',
        korrespondansetype: 'moetereferat',
        beskrivelse: 'Referat fra byggemøte 7',
        navn: 'V-3',
      },
      {
        handling: 'varsel',
        spor: 'forhold',
        sendt: '2026-09-02',
        korrespondansetype: 'moetereferat',
        beskrivelse: 'Referat fra byggemøte 7',
        navn: 'V-4',
      },
    ],
    async iNettleseren({ te, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const bilde = async (navn: string, spoersmaal: string[]) => {
        for (const x of spoersmaal) await te.getByRole('group', { name: x }).first().waitFor(vent);
        await bilderIToBredder(te, `${ut}/hvor-varslet-${navn}`);
        await kontrollerAxe(te, navn);
      };
      const aapne = async (navn: string | RegExp) => {
        await te.goto(saksrute);
        await te.getByRole('button', { name: navn }).first().click(vent);
      };

      await aapne('Send krav om vederlagsjustering');
      const posten = (n: number) =>
        te.getByRole('listitem').filter({
          has: te.getByRole('heading', { name: new RegExp(`^P${n}`), level: 4 }),
        });
      const fyll = async (n: number, beskrivelse: string, form: RegExp, beloep: string | null) => {
        const felt = posten(n);
        await felt.getByLabel('Beskrivelse av posten').fill(beskrivelse, vent);
        await felt.getByRole('radio', { name: form }).check();
        if (beloep) await felt.getByLabel('Beløpet du krever').fill(beloep);
        if (/Enhet/.test(form.source)) {
          await felt.getByRole('radio', { name: /^Justerte/ }).check();
          await felt.getByLabel(/^Enhetsprisene i posten/).fill('950 kr per tonn armering');
        }
        await felt.getByRole('button', { name: 'Ferdig' }).click();
      };
      await fyll(1, 'Flytting av kabelbroen', /^Regningsarbeid/, null);
      await te.getByRole('button', { name: 'Legg til kravpost' }).click();
      await fyll(2, 'Armering', /^Enhetspriser/, null);
      await te.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' }).click();
      await fyll(3, 'Nedsatt produktivitet', /^Fast sum/, '40000');
      const varslene = te.getByRole('region', { name: 'Varslene' });
      await varslene.getByRole('button', { name: 'Endre' }).first().click();
      await bilde('kravet', [
        'Hvor er vederlagsjusteringen varslet?',
        'Hvor er regningsarbeidet for P1 varslet?',
        'Hvor er justeringen av enhetsprisene for P2 varslet?',
        'Hvor er den særskilte vederlagsjusteringen for P3 varslet?',
      ]);
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te.getByText('Velg hvor regningsarbeidet er varslet.').first().waitFor(vent);
      await bilde('mangler', []);
      for (const x of [/regningsarbeidet for P1/, /enhetsprisene for P2/, /vederlagsjusteringen for P3/])
        await varslene.getByRole('group', { name: x }).getByRole('checkbox', { name: /^Brev 2: / }).first().check();
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
      await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor(vent);

      await aapne(/^Vis til et varsel etter punkt\s34\.1\.2/);
      await te.getByRole('checkbox').first().check(vent);
      await bilde('kort-brev', ['Hvor er vederlagsjusteringen også varslet?']);

      await aapne(/^Bytt varselet etter punkt\s34\.4/);
      await bilde('bytte-i-kravet', []);

      await aapne(/^Oppdater kravet/);
      await varslene.getByRole('button', { name: 'Endre' }).first().click(vent);
      await bilde('oppdatert-krav', ['Hvor er vederlagsjusteringen varslet?']);

      await te.goto(`${saksrute}?spor=forhold`);
      await te.getByRole('button', { name: /^Forholdet|medvirkning/ }).first().click(vent);
      await te.getByRole('button', { name: 'Oppdater påberopelse' }).first().click(vent);
      await te.getByRole('button', { name: 'Vis til et varsel' }).click(vent);
      await bilde('paaberopelsen', ['Hvor er forholdet varslet?']);

      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Fristforlengelse/ }).first().click(vent);
      await te.getByRole('button', { name: 'Send krav om fristforlengelse' }).first().click(vent);
      const fristen = te.getByRole('group', { name: 'Hvor er fristforlengelsen varslet?' });
      await fristen.getByRole('checkbox').first().check(vent);
      await bilde('fristkravet', ['Hvor er fristforlengelsen varslet?']);
    },
  },
  'varselvalg-kravpost': {
    tittel: 'Grøftene ved kum 4',
    formaal:
      '#2452: kravposten velger hvilket av varslene uten kravpost den gjelder (VS-U146 punkt 9), og kravet sendes gjennom serveren.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Tegningene for grøftene viser en trasé som krysser eksisterende kum og fjernvarmerør.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [
          { hjemmel: '34.4', arbeid: 'Ekstra graving i grøften ved kum 4' },
          { hjemmel: '34.4', arbeid: 'Omlegging av fjernvarmerør langs fasade nord' },
        ],
      },
    ],
    async iNettleseren({ te, saksrute, ut, kall }) {
      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Send krav om vederlagsjustering' }).click({ timeout: 30_000 });
      await te.getByLabel('Beskrivelse av posten', { exact: true }).fill('Ekstra graving ved kum 4');
      await te.getByRole('radio', { name: /^Regningsarbeid/ }).check();
      await te.getByRole('button', { name: 'Ferdig' }).first().click();
      const valget = te.getByRole('group', { name: 'Hvor er regningsarbeidet for P1 varslet?' });
      await valget.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/varselvalg-uten-valg.png` });
      await valget.getByRole('checkbox', { name: /Ekstra graving i grøften ved kum 4$/ }).check();
      await te.screenshot({ path: `${ut}/varselvalg-valgt.png` });
      await te.setViewportSize({ width: 390, height: 844 });
      await valget.scrollIntoViewIfNeeded();
      await te.screenshot({ path: `${ut}/varselvalg-valgt-390.png` });
      await te.setViewportSize({ width: 1440, height: 900 });
      await te.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
      const brudd = await te.evaluate(async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const r = await (window as any).axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        });
        return r.violations.map((v: { id: string; nodes: unknown[] }) => `${v.id} (${v.nodes.length})`);
      });
      console.log(`TE  axe på skjemaet: ${brudd.length ? brudd.join(', ') : 'ingen brudd'}`);
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
      await te.screenshot({ path: `${ut}/varselvalg-brevet.png`, fullPage: true });
      const [svar] = await Promise.all([
        te.waitForResponse(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r: any) => r.url().endsWith('/kommandoer') && r.request().method() === 'POST'
        ),
        te.getByRole('button', { name: 'Send til byggherren', exact: true }).click(),
      ]);
      const kropp = JSON.parse(svar.request().postData() ?? '{}');
      const valgte = (kropp.kommando ?? kropp).innhold?.kravposter?.[0]?.varsler;
      console.log(`TE  POST kommandoer (kravet): ${svar.status()}, varslene for P1 ${JSON.stringify(valgte)}`);
      if (svar.status() !== 201) throw new Error(`Kravet ble ikke sendt: ${await svar.text()}`);
      const { kropp: saken } = await kall('TE', `/api/kjerne/saker/${new URL(saksrute).pathname.split('/').at(-1)}`);
      const varslene = (saken as { journal: { data: { utsagn?: { id: string; arbeid?: string }[] } }[] }).journal
        .flatMap((rad) => rad.data.utsagn ?? []);
      const ventet = varslene.find((v) => v.arbeid === 'Ekstra graving i grøften ved kum 4');
      if (!ventet) throw new Error(`Journalen mangler varselet om graving ved kum 4: ${JSON.stringify(varslene)}`);
      if (valgte?.length !== 1 || valgte[0].hjemmel !== '34.4' || valgte[0].varsel !== ventet.id)
        throw new Error(`P1 bygger ikke på varselet som ble valgt, ${ventet.id}: ${JSON.stringify(valgte)}`);
      await te.waitForLoadState('networkidle');
      await te.screenshot({ path: `${ut}/varselvalg-sendt.png` });
    },
  },
  'varselsvar-34-1': {
    tittel: 'Fjell i grøften langs fasade øst',
    formaal:
      '#2447: byggherrens svar på varselet etter punkt 34.1.2 og 34.1.3 som står alene (VS-U87 punkt 32, G-7 i BF-37), sendt gjennom serveren.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        utdypning: 'Grøften langs fasade øst gikk i fjell der grunnundersøkelsen viste løsmasser.',
      },
      { handling: 'varsel', spor: 'vederlag', varsler: [{ hjemmel: '34.1.2' }, { hjemmel: '34.1.3' }] },
    ],
    async iNettleseren({ bh, saksrute, ut, sendSvaret }) {
      await bh.goto(saksrute);
      // Begge varslene står i samme brev, så én handling svarer på dem, med én rad per varsel (#2451).
      await bh.getByRole('button', { name: 'Svar på varslene' }).click({ timeout: 30_000 });
      await bh.getByRole('heading', { name: /^Svar på varslene i brev/ }).waitFor();
      await bh.screenshot({ path: `${ut}/varselsvar-3412-tomt.png`, fullPage: true });
      const varselet3412 = bh
        .getByRole('heading', { name: /^1\. Varselet/ })
        .locator('xpath=ancestor::section[1]');
      await varselet3412.getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check();
      await bh.screenshot({ path: `${ut}/varselsvar-3412.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/varselsvar-3412-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.screenshot({ path: `${ut}/varselsvar-3412-brev.png`, fullPage: true });
      await sendSvaret();
      await bh.waitForLoadState('networkidle');
      await bh.screenshot({ path: `${ut}/varselsvar-3412-sendt.png`, fullPage: true });
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på varselet om særskilt vederlagsjustering' }).click({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).check();
      await bh.screenshot({ path: `${ut}/varselsvar-3413.png`, fullPage: true });
    },
  },
  'varselsvar-34-1-2-endring': {
    tittel: 'Omlegging av overvann ved port 2',
    formaal:
      '#2447, #2470: gjelder saken en endring, trengs ikke varselet etter punkt 34.1.2, men byggherren kan likevel svare på det (VS-U167).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt omlegging av overvannsledningen ved port 2.',
      },
      { handling: 'varsel', spor: 'vederlag', varsler: [{ hjemmel: '34.1.2' }] },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på varselet om vederlagsjustering' }).click({ timeout: 30_000 });
      await bh.getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check({ timeout: 30_000 });
      await bilderIToBredder(bh, `${ut}/varselsvar-3412-endring`);
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.getByRole('article').getByText(/34\.1\.2/).first().waitFor();
      await bh.screenshot({ path: `${ut}/varselsvar-3412-endring-brev.png`, fullPage: true });
    },
  },
  innlegg: {
    tittel: 'Endrede tegninger for tunnelportalen',
    formaal:
      '#1377: innlegget i Varden fra begge parter (BF-03), fra svaret i BF-01 til et innlegg etter enigheten (G-5). BF-03 gjøres kjørbart i en egen PR.',
    spor: 'vederlag',
    // Stegene i BF-01 fram til kontrollpunktet te-har-mottatt-svaret, som utgangspunktet i BF-03.
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for tunnelportalen tre uker etter avtalt tid.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' }],
      },
      { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            vurdering: 'delvis',
            godkjent_belop: 60000,
            varslet_i_tide: false,
            utdypning: 'Varselet etter punkt 34.1.2 kom for sent. Subsidiært godtas 60 000 kr.',
          },
        ],
      },
    ],
    // Steg 1–7 i BF-03 i skjemaene, og et innlegg etter aksepten (G-5, MM-U47 punkt 12).
    async iNettleseren({ te, bh, saksrute, ut }) {
      const bilde = async (side: Side, navn: string) =>
        side.screenshot({ path: `${ut}/${navn}.png`, fullPage: true });
      const send = async (side: Side, knapp: string) => {
        await side.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check();
        await side.getByRole('button', { name: knapp }).click();
        await side
          .getByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
          .waitFor({ state: 'detached', timeout: 30_000 });
      };
      const innlegg = async (side: Side, tittel: string, tekst: string) => {
        await side.getByRole('button', { name: 'Send innlegg' }).click({ timeout: 30_000 });
        await side.getByLabel('Tittel').fill(tittel);
        await side.getByLabel('Tekst').fill(tekst);
      };
      const tilBrevet = async (side: Side, tittel: string) => {
        await side.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        await side
          .getByRole('article', { name: new RegExp(`^${tittel} i sak `) })
          .waitFor({ timeout: 30_000 });
      };

      // Steg 1–4: totalentreprenøren.
      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Godta svaret/ }).waitFor({ timeout: 30_000 });
      await bilde(te, 'innlegg-te-traad');
      await te.getByRole('button', { name: 'Send innlegg' }).click();
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te.getByText('Skriv tittelen.').first().waitFor();
      await bilde(te, 'innlegg-te-mangler');
      // #3329: «Fjern» og «Forkast utkast» sletter de ubundne vedleggene fra mellomlageret.
      const mellomlageret = mellomlageretFor(te, saksrute);
      const slettinger = slettingerFor(te);
      await te.locator('input[type="file"]').setInputFiles(
        ['Bilde 1.pdf', 'Bilde 2.pdf'].map((name) => ({
          name,
          mimeType: 'application/pdf',
          buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
        }))
      );
      for (const n of ['Bilde 1.pdf', 'Bilde 2.pdf'])
        await te.getByRole('button', { name: `Fjern ${n}` }).waitFor({ timeout: 30_000 });
      await mellomlageret('etter opplastingen', ['Bilde 1.pdf', 'Bilde 2.pdf']);
      await slettinger(1, () => te.getByRole('button', { name: 'Fjern Bilde 1.pdf' }).click());
      await mellomlageret('etter «Fjern»', ['Bilde 2.pdf']);
      await te.getByRole('button', { name: 'Forkast utkast' }).first().click();
      await slettinger(1, () =>
        te.getByRole('dialog').getByRole('button', { name: 'Forkast utkast' }).click()
      );
      await mellomlageret('etter «Forkast utkast»', []);
      await te.getByRole('button', { name: 'Send innlegg' }).click();
      const t1 = 'Varselet om vederlagsjustering kom i tide';
      await te.getByLabel('Tittel').fill(t1);
      await te.getByLabel('Tekst').fill('Varselet ble sendt samme dag som tegningene kom.');
      await te.locator('input[type="file"]').setInputFiles({
        name: 'Epost med varselet 12.09.2026.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
      });
      await te.getByText('Epost med varselet 12.09.2026.pdf').first().waitFor({ timeout: 30_000 });
      await bilde(te, 'innlegg-te-skjema');
      await tilBrevet(te, t1);
      await bilde(te, 'innlegg-te-brevet');
      // U-5: tilbake til utkastet uten å miste teksten.
      await te.getByRole('link', { name: /Tilbake til utkastet/ }).click();
      if ((await te.getByLabel('Tittel').inputValue()) !== t1)
        throw new Error('Tittelen sto ikke i utkastet etter brevkontrollen (U-5)');
      await tilBrevet(te, t1);
      await send(te, 'Send til byggherren');
      await bilde(te, 'innlegg-te-sendt');
      await te.getByRole('button', { name: /Tilbake til saken/ }).click();
      await te.getByText('Viser til brev 4').first().waitFor({ timeout: 30_000 });
      // D-9: linja under betegnelsen, i hodet på siden og i sporlista.
      if (!(await te.getByText(/^Totalentreprenøren har sendt et innlegg /).count()))
        throw new Error('Linja under betegnelsen sier ikke at totalentreprenøren har sendt et innlegg (D-9)');
      await bilde(te, 'innlegg-te-traad-etter');

      // Steg 6–7: byggherren svarer med et innlegg som viser til totalentreprenørens.
      await bh.goto(saksrute);
      await bh.getByText('Viser til brev 4').first().waitFor({ timeout: 30_000 });
      await bilde(bh, 'innlegg-bh-traad');
      const t2 = 'Begrunnelse for svaret på vederlagskravet';
      await innlegg(bh, t2, 'Varselet kom tre uker etter at tegningene ble levert.');
      await bilde(bh, 'innlegg-bh-skjema');
      await tilBrevet(bh, t2);
      await bilde(bh, 'innlegg-bh-brevet');
      await send(bh, 'Send til totalentreprenøren');
      await bilde(bh, 'innlegg-bh-sendt');

      // Steg 5: aksepten viser innlegget som viser til svaret (D-8). Så et innlegg etter
      // enigheten, som godtas (G-5).
      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Godta svaret/ }).click({ timeout: 30_000 });
      await te.getByRole('list', { name: 'Innlegg som viser til brev 4' }).waitFor();
      await bilde(te, 'innlegg-te-godta');
      await send(te, 'Send til byggherren');
      await te.getByRole('button', { name: /Tilbake til saken/ }).click();
      const t3 = 'Merknad etter aksepten';
      await innlegg(te, t3, 'Totalentreprenøren står ved at varselet kom i tide.');
      await tilBrevet(te, t3);
      await send(te, 'Send til byggherren');
      await te.getByRole('button', { name: /Tilbake til saken/ }).click();
      await bilde(te, 'innlegg-te-etter-enigheten');
      await te.setViewportSize({ width: 390, height: 844 });
      await bilde(te, 'innlegg-te-etter-enigheten-390');
      await te.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'krav-etter-begrunnelsen': {
    tittel: 'Endret fundamentering i akse C',
    formaal:
      '#2468 (for #2462): fristkravet kommer etter begrunnelsen etter punkt 33.6.2 annet ledd b (VS-U95), så byggherrens svar kan velge at begrunnelsen ikke er et svar.',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt endret fundamentering i akse C.',
      },
      { handling: 'foresporsel', navn: 'F-f1' },
      { handling: 'foresporselssvar', svarer_paa: ['F-f1#foresporsel'], navn: 'S-f1' },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', dager: 14 },
    ],
  },
  'varselsvar-33-4': svarPaaFristvarselet(false),
  'varselsvar-33-4-mangler': svarPaaFristvarselet(true),
  'fristsvar-rekkefoelgen': {
    tittel: 'Peling i akse D',
    formaal:
      '#2507 (arbeidsvalg 2): seksjonene i byggherrens fristsvar står i brevets rekkefølge med brevets nummer (LV-U89), og «Hindringen» står mellom varselet og spesifiseringen også når byggherren svarer nei (VS-U146 punkt 15). Fokuset blir på valget (WCAG 2.4.3 og 3.2.2).',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt flere peler i akse D.',
      },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', dager: 20 },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      await bh.goto(saksrute);
      const svaret = bh.getByRole('button', { name: 'Svar på kravet' });
      await svaret.waitFor({ timeout: 30_000 });
      await svaret.click();
      // Knapperadene har «Ja» og «Nei …», så svaret finnes i spørsmålet (#3018).
      const iSpoersmaalet = (name: string) => bh.getByRole('group', { name });
      await iSpoersmaalet('Ble det varslet uten ugrunnet opphold?').getByRole('radio', { name: 'Ja' }).check();
      await iSpoersmaalet('Ble kravet spesifisert uten ugrunnet opphold?').getByRole('radio', { name: 'Ja' }).check();
      const hindringen = iSpoersmaalet('Er fremdriften hindret av forholdet?');
      // Overskriftene i skjemaet har ikke brevets nummer (LV-U89, svar A i #2719).
      const hindringenSomNr = (nr: number) =>
        bh.waitForFunction(
          (i: number) => document.querySelectorAll('h3[id*="-sp-"]')[i]?.textContent?.trim() === 'Hindringen',
          nr - 1
        );
      await hindringen.getByRole('radio', { name: 'Ja' }).check();
      await bh.getByRole('textbox', { name: 'Godkjente dager' }).fill('20');
      const titlene = () =>
        bh
          .locator('h3[id*="-sp-"]')
          .allTextContents()
          .then((t: string[]) => t.map((x) => x.trim().replace(/\s+/g, ' ')));
      console.log(`BH  seksjonene med hindringen uten lag: ${JSON.stringify(await titlene())}`);
      await bh.screenshot({ path: `${ut}/fristsvar-rekkefoelgen-foer.png`, fullPage: true });
      const nei = hindringen.getByRole('radio', { name: 'Nei' });
      await nei.scrollIntoViewIfNeeded();
      const foer = (await nei.boundingBox())!.y;
      await nei.focus();
      await bh.keyboard.press('Space');
      await hindringenSomNr(2);
      const etter = (await nei.boundingBox())!.y;
      const fokus = await nei.evaluate((el: Element) => el === document.activeElement);
      console.log(
        `BH  seksjonene med hindringen i laget: ${JSON.stringify(await titlene())}, fokus på valget: ${fokus}, flyttet ${Math.round(etter - foer)} px på skjermen`
      );
      if (!fokus) throw new Error('Fokuset forsvant da byggherren svarte nei');
      if (Math.abs(etter - foer) > 2) throw new Error('Valget flyttet seg på skjermen');
      await bh.screenshot({ path: `${ut}/fristsvar-rekkefoelgen-etter.png` });
      // Med piltasten følger fokuset valget som er krysset av.
      await bh.keyboard.press('ArrowUp');
      await hindringenSomNr(2);
      const ja = hindringen.getByRole('radio', { name: 'Ja' });
      const fokusJa = await ja.evaluate(
        (el: Element) => el === document.activeElement && (el as HTMLInputElement).checked
      );
      console.log(`BH  etter piltasten: ${JSON.stringify(await titlene())}, fokus på «Ja»: ${fokusJa}`);
      if (!fokusJa) throw new Error('Fokuset fulgte ikke valget med piltasten');
      await bh.keyboard.press('ArrowDown');
      await hindringenSomNr(2);
      await bh.screenshot({ path: `${ut}/fristsvar-rekkefoelgen-etter-hel.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/fristsvar-rekkefoelgen-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
    },
  },
  'varsler-i-ett-brev': {
    tittel: 'Graving og fjernvarme ved kum 4',
    formaal:
      '#2451: byggherrens svar på flere varsler i samme brev, i ett svarskjema og ett brev med ett svar per varsel (M-5 og U-8 i BF-37, svaret 27.11 i #2451), sendt gjennom serveren.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt omlegging av ledningene ved kum 4.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [
          { hjemmel: '34.4', arbeid: 'Ekstra graving i grøften ved kum 4' },
          { hjemmel: '34.4', arbeid: 'Omlegging av fjernvarmerør langs fasade nord' },
          { hjemmel: '34.3.3', arbeid: 'Økte mengder sprengstein i byggegropen' },
        ],
      },
    ],
    async iNettleseren({ bh, saksrute, ut, sendSvaret }) {
      await bh.goto(saksrute);
      const handlingen = bh.getByRole('button', { name: 'Svar på varslene', exact: true });
      await handlingen.waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/varselbrev-handlingen.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/varselbrev-handlingen-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await handlingen.click();
      await bh.getByRole('heading', { name: /^Svar på varslene i brev/ }).first().waitFor();
      await bh.screenshot({ path: `${ut}/varselbrev-tomt.png`, fullPage: true });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.screenshot({ path: `${ut}/varselbrev-mangler.png`, fullPage: true });
      const rad = (nr: number) =>
        bh
          .locator('section')
          .filter({ has: bh.getByRole('heading', { name: new RegExp(`^${nr}\\. Varselet`) }) })
          .last();
      await rad(2).getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check();
      await rad(3).getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check();
      await rad(3).getByRole('radio', { name: 'Bestrider justeringen' }).check();
      await rad(2).getByRole('textbox', { name: /^Begrunnelse/ }).fill('Graving var i gang før varselet kom.');
      await bh.getByRole('button', { name: 'Subsidiært' }).first().waitFor();
      await bh.screenshot({ path: `${ut}/varselbrev-svar.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/varselbrev-svar-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bh.screenshot({ path: `${ut}/varselbrev-brev.png`, fullPage: true });
      await sendSvaret();
      // VS-U96 punkt 33: etterpå står svaret på det tredje varselet og nye svar for hvert varsel.
      await bh.getByRole('button', { name: /^Svar på varselet om regningsarbeid/ }).waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/varselbrev-sendt.png`, fullPage: true });
    },
  },
  'nytt-svar-senker-vederlag': {
    tittel: 'Ekstra spunt ved byggegropen',
    formaal:
      '#2014 (S-1 og S-2): byggherren sender et nytt svar som senker beløpet totalentreprenøren har godtatt. Brevkontrollen og «Kravet og svaret» viser det tidligere svaret og enigheten, og «Godta» sier at svaret avviker fra enigheten.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt spunt langs hele byggegropen.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [
          {
            spor: 'forhold',
            navn: 'S-g1',
            resultat: 'godkjent',
            varslet_i_tide: true,
            utdypning: 'Pålegget er en endring.',
          },
        ],
      },
      { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            vurdering: 'delvis',
            godkjent_belop: 80000,
            utdypning: 'Godtas med 80 000 kr for spunten.',
          },
        ],
      },
      { handling: 'aksept', spor: 'vederlag', navn: 'D5' },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      await nyttSvar({ bh, saksrute, ut, sendSvaret }, 'nytt-svar-vederlag', async () => {
        await bh.getByRole('textbox', { name: 'Beløpet du godkjenner' }).fill('60 000');
      });
      await godta(te, saksrute, ut, 'nytt-svar-vederlag');
    },
  },
  'nytt-svar-senker-frist': {
    tittel: 'Omprosjektering av fundamentene',
    formaal:
      '#2014 (S-1 og S-2): byggherren sender et nytt svar med færre dager enn totalentreprenøren har godtatt. Brevkontrollen og «Kravet og svaret» viser det tidligere svaret, punkt 33.7 annet ledd og enigheten.',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt nye fundamenter i akse C.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [
          {
            spor: 'forhold',
            navn: 'S-g1',
            resultat: 'godkjent',
            varslet_i_tide: true,
            utdypning: 'Pålegget er en endring.',
          },
        ],
      },
      { handling: 'krav', spor: 'frist', navn: 'K-f1', dager: 20 },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            hindring: true,
            spesifisering_i_tide: true,
            dager: 15,
          },
        ],
      },
      { handling: 'aksept', spor: 'frist', navn: 'D5' },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      await nyttSvar({ bh, saksrute, ut, sendSvaret }, 'nytt-svar-frist', async () => {
        await bh.getByRole('textbox', { name: 'Godkjente dager' }).fill('10');
      });
      await godta(te, saksrute, ut, 'nytt-svar-frist');
    },
  },
  'sammenfall-med-merknaden-etter-34-4': {
    tittel: 'Pumping i byggegropa',
    formaal:
      '#3556: byggherren godtar regningsarbeidet og gjør gjeldende at varselet etter punkt 34.4 kom for sent. Innsigelsen er en merknad, så svaret stemmer med kravet, og det er ikke noe å godta (VS-U146 punkt 12 og V8).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte grunnundersøkelsene for byggegropa for sent.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' }],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ oppgjoersform: 'regningsarbeid' }],
        navn: 'K-v1',
      },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            kravposter: [{ post: 'P1', varslet_i_tide: false }],
            utdypning: 'Pumpingen godtas som regningsarbeid når timelistene er levert ukentlig.',
          },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      for (const [part, side] of [['te', te], ['bh', bh]] as const) {
        await side.goto(saksrute);
        const svaret = side.getByRole('region', { name: 'Kravet og svaret' });
        await svaret.getByText('P1 · Avklart').waitFor({ timeout: 30_000 });
        await svaret.getByText(/ikke varslet før arbeidet ble igangsatt \(punkt\s34\.4\)/).first().waitFor();
        if (await side.getByRole('button', { name: /^Godta/ }).count())
          throw new Error(`${part}: svaret stemmer med kravet, men kan godtas (VS-U146 V8)`);
        await bilderIToBredder(side, `${ut}/merknaden-${part}`);
        await kontrollerAxe(side, `kravet med merknaden for ${part}`);
      }
    },
  },
  'krav-paa-nytt-etter-trekk': {
    tittel: 'Graving og fundament i akse D',
    formaal:
      '#3324: bare vederlagskravet trekkes, og kravpostene sendes på nytt fra skjemaet med de samme varslene etter punkt 34.4 og 34.3.3 (OV-U144 punkt 3). Byggherrens innsigelse mot varselet står mot dem (IV-31).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Tegningene for fundamentet i akse D er endret.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Ekstra graving i akse D',
        navn: 'V-1',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.3.3',
        arbeid: 'Armering i akse D',
        navn: 'V-2',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [
          { oppgjoersform: 'regningsarbeid', varsel: 'V-1' },
          { oppgjoersform: 'enhetspriser', justert: true, varsel: 'V-2' },
        ],
        navn: 'K-v1',
      },
      {
        handling: 'brev',
        navn: 'D5',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            kravposter: [
              { post: 'P1', varslet_i_tide: false },
              { post: 'P2', varslet_i_tide: false, godtar_justering: true },
            ],
            utdypning: 'Varslene kom for sent.',
          },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const sporet = async (side: Side) => {
        await side.goto(saksrute);
        await side
          .getByRole('navigation', { name: 'Forholdet og kravene i saken' })
          .getByRole('button', { name: 'Vederlagsjustering' })
          .click(vent);
        await side.getByRole('list', { name: /^Brevene/ }).waitFor(vent);
      };
      await sporet(te);
      await te.getByRole('button', { name: /^Trekk kravet/ }).click(vent);
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
      await te.getByRole('button', { name: 'Send til byggherren' }).click();
      await te.getByText('Brevet er sendt til byggherren.').waitFor(vent);

      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Send krav om vederlagsjustering' }).click(vent);
      const post = async (beskrivelse: string, form: RegExp, justert: boolean) => {
        await te.getByLabel('Beskrivelse av posten', { exact: true }).fill(beskrivelse);
        await te.getByRole('radio', { name: form }).check();
        if (justert) {
          await te.getByRole('radio', { name: /[Jj]ustert/ }).check();
          await te.getByLabel(/^Enhetsprisene i posten/).fill('950 kr per tonn armering');
        }
        await te.getByRole('button', { name: 'Ferdig' }).first().click();
      };
      await post('Ekstra graving', /^Regningsarbeid/, false);
      await te.getByRole('button', { name: /^Legg til/ }).first().click();
      await post('Armering', /[Ee]nhetspriser/, true);
      // Varslene fra før trekket kan velges (VS-U146 punkt 9).
      const varslene = te.getByRole('region', { name: 'Varslene' });
      for (const [det, varselet] of [
        ['regningsarbeidet for P3', /Ekstra graving i akse D$/],
        ['justeringen av enhetsprisene for P4', /Armering i akse D$/],
      ] as const) {
        const valget = varslene.getByRole('group', { name: `Hvor er ${det} varslet?` });
        await valget.getByRole('checkbox', { name: varselet }).check(vent);
      }
      await te.screenshot({ path: `${ut}/krav-paa-nytt-valget-te.png`, fullPage: true });
      await te.setViewportSize({ width: 390, height: 844 });
      await te.screenshot({ path: `${ut}/krav-paa-nytt-valget-te-390.png`, fullPage: true });
      await te.setViewportSize({ width: 1440, height: 900 });
      await kontrollerAxe(te, 'kravskjemaet etter trekket');
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
      await te.screenshot({ path: `${ut}/krav-paa-nytt-brevet-te.png`, fullPage: true });
      const [svar] = await Promise.all([
        te.waitForResponse(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r: any) => r.url().endsWith('/kommandoer') && r.request().method() === 'POST'
        ),
        te.getByRole('button', { name: 'Send til byggherren', exact: true }).click(),
      ]);
      const sendt = JSON.parse(svar.request().postData() ?? '{}');
      const poster = (sendt.kommando ?? sendt).innhold?.kravposter ?? [];
      const arter = poster.map((p: { varsler?: { hjemmel: string; varsel?: string }[] }) =>
        (p.varsler ?? []).filter((v) => v.varsel).map((v) => v.hjemmel).join('+')
      );
      console.log(`TE  POST kommandoer (kravet på nytt): ${svar.status()}, varslene ${arter}`);
      if (svar.status() !== 201) throw new Error(`Kravet ble ikke sendt: ${await svar.text()}`);
      if (arter.join() !== '34.4,34.3.3') throw new Error('Kravpostene viser ikke til varslene');

      await sporet(bh);
      await bh.screenshot({ path: `${ut}/krav-paa-nytt-sporet-bh.png`, fullPage: true });
      await bh.getByRole('main').getByRole('button', { name: /^Svar på kravet/ }).first().click(vent);
      await bh.waitForLoadState('networkidle');
      await bh.screenshot({ path: `${ut}/krav-paa-nytt-svaret-bh.png`, fullPage: true });
    },
  },
  'innsigelsen-uten-kravpost': {
    tittel: 'Graving i akse D',
    formaal:
      '#3324: byggherren gjør gjeldende at varselet for P1 kom for sent, og P1 viser til et annet varsel i neste versjon av kravet (IV-26). Svarskjemaet viser innsigelsen med varselet den gjaldt (VS-U178).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Tegningene for fundamentet i akse D er endret.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving ved akse D',
        navn: 'V-1',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving og bortkjøring i akse D',
        navn: 'V-2',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ beskrivelse: 'Ekstra graving i akse D', oppgjoersform: 'regningsarbeid', varsel: 'V-1' }],
        navn: 'K-v1',
      },
      {
        handling: 'brev',
        navn: 'D5',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            kravposter: [{ post: 'P1', varslet_i_tide: false }],
            utdypning: 'Varselet kom etter at gravingen var i gang.',
          },
        ],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ post: 'P1', beskrivelse: 'Graving og bortkjøring i akse D', oppgjoersform: 'regningsarbeid', varsel: 'V-2' }],
        navn: 'K-v2',
      },
    ],
    iNettleseren: visInnsigelsen('innsigelsen-uten-kravpost', ['For sent', 'Graving ved akse D']),
  },
  'innsigelsen-kravposten-fjernet': {
    tittel: 'Graving i akse D',
    formaal:
      '#3324: byggherren gjør gjeldende at varselet for P1 kom for sent, og P1 er fjernet i neste versjon av kravet. P2 er fast sum og trenger ikke varselet, så svarskjemaet viser ikke innsigelsen (VS-U146 punkt 9 og VS-U178).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Tegningene for fundamentet i akse D er endret.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving ved akse D',
        navn: 'V-1',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving og bortkjøring i akse D',
        navn: 'V-2',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ beskrivelse: 'Ekstra graving i akse D', oppgjoersform: 'regningsarbeid', varsel: 'V-1' }, { beskrivelse: 'Bortkjøring av masser', belop: 40000 }],
        navn: 'K-v1',
      },
      {
        handling: 'brev',
        navn: 'D5',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            kravposter: [{ post: 'P1', varslet_i_tide: false }, { post: 'P2', aksepterer: true, vurdering: 'godkjent' }],
            utdypning: 'Varselet kom etter at gravingen var i gang.',
          },
        ],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        trekker: ['P1'], kravposter: [{ post: 'P2', beskrivelse: 'Bortkjøring av masser', belop: 40000 }],
        navn: 'K-v2',
      },
    ],
    iNettleseren: visInnsigelsen('innsigelsen-kravposten-fjernet', null),
  },
  'innsigelsen-ny-kravpost': {
    tittel: 'Graving og spunting i akse D',
    formaal:
      '#3324: byggherren gjør gjeldende at varselet for P1 kom for sent, og P2 er ny med det samme varselet (IV-58). Byggherren svarer for hver kravpost, og brevet har innsigelsen bare for P1 (VS-U146 punkt 12 og VS-U178).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Fundamentet i akse D er flyttet.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving og spunting i akse D',
        navn: 'V-1',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid', varsel: 'V-1' }],
        navn: 'K-v1',
      },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            kravposter: [{ post: 'P1', aksepterer: true, varslet_i_tide: false }],
            utdypning: 'Varselet kom etter at gravingen var i gang.',
          },
        ],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [
          { post: 'P1', beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid', varsel: 'V-1' },
          { beskrivelse: 'Spunting', oppgjoersform: 'regningsarbeid', varsel: 'V-1' },
        ],
        navn: 'K-v2',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      const vent = { timeout: 30_000 };
      const bilde = (side: Side, navn: string) =>
        side.screenshot({ path: `${ut}/ny-kravpost-${navn}.png`, fullPage: true });
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: /^Svar på kravet/ }).first().click(vent);
      const posten = (nr: string) =>
        bh.getByRole('listitem').filter({ has: bh.getByRole('heading', { name: new RegExp(`^${nr} `), level: 4 }) });
      const godta = (nr: string) => posten(nr).getByRole('radio', { name: /^Regningsarbeid, krevd/ }).check(vent);
      await godta('P1');
      await tidligereSvar(bh, '34.4', ['brev 4', 'For sent', 'P1 Graving', 'Graving og spunting i akse D']);
      await posten('P1').getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check();
      await posten('P1').getByRole('button', { name: /^Vis til brev 4 i begrunnelsen/ }).click();
      await posten('P1').getByRole('button', { name: 'Ferdig' }).click();
      if (!(await posten('P2').getByRole('button', { name: 'Ferdig' }).count()))
        await posten('P2').getByRole('button', { name: /^Svar på P2/ }).click();
      await godta('P2');
      await bilderIToBredder(bh, `${ut}/ny-kravpost-spoersmaalet`);
      await kontrollerAxe(bh, 'spørsmålet om varselet for den nye kravposten');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByRole('link', { name: /P2.*innsigelse mot varselet etter punkt\s34\.4/ }).first().waitFor(vent);
      await bilde(bh, 'feilmeldingen');
      await posten('P2').getByRole('radio', { name: 'Ingen innsigelse', exact: true }).check();
      await bilderIToBredder(bh, `${ut}/ny-kravpost-ingen-innsigelse`);
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      const iBrevet = async (side: Side, nr: string) =>
        ((await side.getByRole('article').getByRole('group', { name: new RegExp(`^${nr} `) }).innerText(vent)) as string).replace(/\s+/g, ' ');
      const leses = async (side: Side) => {
        const innsigelsen = /ikke varslet før arbeidet ble igangsatt/;
        const [p1, p2] = [await iBrevet(side, 'P1'), await iBrevet(side, 'P2')];
        console.log(`brevet: ${p1} | ${p2}`);
        if (!innsigelsen.test(p1) || innsigelsen.test(p2)) throw new Error('Innsigelsen gjelder ikke bare P1');
        if (!/Byggherren har ingen innsigelse mot varselet/.test(p2))
          throw new Error(`Brevet sier ikke at byggherren ikke har noen innsigelse for P2: ${p2}`);
      };
      await leses(bh);
      await bilde(bh, 'brevet');
      await sendSvaret();
      await te.goto(saksrute);
      await te.getByRole('article').waitFor(vent);
      await leses(te);
      await bilde(te, 'etter-svaret-te');
    },
  },
  'innsigelsen-tar-stilling': {
    tittel: 'Pumping, boring og stein ved kum 4',
    formaal:
      '#3294: byggherren må svare om varselet for tre kravposter (VS-U146 punkt 12). P1 viser til et annet varsel (IM-42), og for P2 og P3 har byggherren bare svart på varselet etter punkt 34.3.3 og 34.4 (IV-43). De tidligere svarene står i skjemaet (VS-U178).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Kum 4 er flyttet.',
      },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.4', arbeid: 'Pumping ved kum 4', navn: 'V-1' },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid', varsel: 'V-1' }],
        navn: 'K-v1',
      },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            kravposter: [{ post: 'P1', aksepterer: true, varslet_i_tide: false }],
            utdypning: 'Varselet kom etter at pumpingen var i gang.',
          },
        ],
      },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.4', arbeid: 'Pumping dag og natt ved kum 4', navn: 'V-2' },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.3.3', arbeid: 'Graving i stein', navn: 'V-3' },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.4', arbeid: 'Boring', navn: 'V-4' },
      {
        handling: 'brev',
        navn: 'D8',
        svar: [
          { spor: 'vederlag', navn: 'S-V-3', gjelder: 'V-3#varsel', varslet_i_tide: false, godtar_justering: true, utdypning: 'Steinen var kjent fra 1. oktober.' },
        ],
      },
      {
        handling: 'brev',
        navn: 'D9',
        svar: [
          { spor: 'vederlag', navn: 'S-V-4', gjelder: 'V-4#varsel', varslet_i_tide: false, utdypning: 'Varselet kom etter at boringen var i gang.' },
        ],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [
          { post: 'P1', beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid', varsel: 'V-2' },
          { beskrivelse: 'Graving i stein', oppgjoersform: 'enhetspriser', justert: true, varsel: 'V-3' },
          { beskrivelse: 'Boring', oppgjoersform: 'regningsarbeid', varsel: 'V-4' },
        ],
        navn: 'K-v2',
      },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const bilde = (navn: string) => bh.screenshot({ path: `${ut}/tar-stilling-${navn}.png`, fullPage: true });
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: /^Svar på kravet/ }).first().click(vent);
      const poster = [
        { nr: 'P1', punkt: '34.4', hjemmel: /regningsarbeid/, tidligere: ['brev 4', '«Pumping ved kum 4»'] },
        { nr: 'P2', punkt: '34.3.3', hjemmel: /enhetsprisene/, tidligere: ['brev 8', '«Graving i stein»'] },
        { nr: 'P3', punkt: '34.4', hjemmel: /regningsarbeid/, tidligere: ['brev 9', '«Boring»'] },
      ];
      for (const { nr, punkt, hjemmel, tidligere } of poster) {
        if (nr !== 'P1') await bh.getByRole('button', { name: new RegExp(`^Svar på ${nr}`) }).click();
        await bh.getByRole('radio', { name: /, krevd av totalentreprenøren$/ }).last().check(vent);
        const spoersmaalet = bh.getByRole('group', { name: hjemmel }).last();
        await spoersmaalet.waitFor(vent);
        if (await spoersmaalet.getByRole('radio', { checked: true }).count())
          throw new Error(`${nr}: svaret om varselet er valgt på forhånd`);
        await tidligereSvar(bh, punkt, ['For sent', ...tidligere]);
        await bilde(nr);
      }
      await kontrollerAxe(bh, 'spørsmålene om varslene');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      for (const { nr, punkt } of poster)
        await bh
          .getByRole('link', { name: new RegExp(`${nr}.*innsigelse mot varselet etter punkt\\s${punkt.replaceAll('.', '\\.')}`) })
          .first()
          .waitFor(vent);
      await bilde('feilmeldingen');
    },
  },
  'innsigelsen-staar': innsigelsenISvaret({
    tittel: 'Endret fundamentering i akse D',
    formaal:
      '#3454: totalentreprenøren har sendt en ny versjon etter innsigelsene etter punkt 32.2, 33.4 og 33.6.1. Skjemaet viser dem, og byggherren svarer på nytt (VS-U146 punkt 12 og VS-U178).',
    kategori: { hovedkategori: 'endring', underkategori: 'irregulaer_endring' },
    sporene: ['forhold', 'frist'],
    etter: (kravene) => kravene,
    punktene: { forhold: ['32.2'], frist: ['33.4', '33.6.1'] },
    velg: svarPaaNytt,
  }),
  'innsigelsen-etter-trekk': innsigelsenISvaret({
    tittel: 'Endret fundamentering i akse D',
    formaal:
      '#3454: kravene er trukket og sendt på nytt, og byggherren må ta stilling på nytt etter punkt 33.4, 33.6.1, 34.1.2 og 34.1.3 (VS-U178).',
    kategori: { hovedkategori: 'svikt', underkategori: 'prosjektering' },
    sporene: ['vederlag', 'frist'],
    etter: ([, ...kravene]) => [
      { handling: 'trekk', spor: 'vederlag' },
      { handling: 'trekk', spor: 'frist' },
      ...kravene,
    ],
    punktene: { vederlag: ['34.1.2', '34.1.3'], frist: ['33.4', '33.6.1'] },
    velg: svarPaaNytt,
  }),
  'innsigelsen-to-i-samme-spoersmaal': {
    tittel: 'Graving og sprengning i akse D',
    formaal:
      '#3454: innsigelsen for P2, som er trukket, vises sammen med den for P1, også ved P3, som er ny. Brevet kan ikke lages før byggherren har svart (VS-U146 punkt 12 og VS-U178).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Fundamentet i akse D er flyttet.',
      },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.3.3', arbeid: 'Graving i stein', navn: 'V-1' },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.3.3', arbeid: 'Sprengning', navn: 'V-2' },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser', justert: true, varsel: 'V-1' },
          { beskrivelse: 'Sprengning', oppgjoersform: 'enhetspriser', justert: true, varsel: 'V-2' },
        ],
      },
      {
        handling: 'brev',
        navn: 'D-svar',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            utdypning: 'Varslene kom etter at arbeidet var i gang.',
            kravposter: ['P1', 'P2'].map((post) => ({
              post,
              aksepterer: true,
              varslet_i_tide: false,
              godtar_justering: true,
            })),
          },
        ],
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v2',
        kravposter: [
          { post: 'P1', beskrivelse: 'Graving', oppgjoersform: 'enhetspriser', justert: true, varsel: 'V-1' },
          { beskrivelse: 'Bortkjøring', oppgjoersform: 'enhetspriser', justert: true, varsel: 'V-1' },
        ],
        trekker: ['P2'],
      },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: /^Svar på kravet/ }).first().click(vent);
      const begge = ['P1 Graving', '«Graving i stein»', 'P2 Sprengning', '«Sprengning»'];
      await tidligereSvar(bh, '34.3.3', begge);
      await bilderIToBredder(bh, `${ut}/to-innsigelser-p1`);
      await kontrollerAxe(bh, 'to tidligere innsigelser ved P1');
      await bh.getByRole('button', { name: /^Svar på P3/ }).click(vent);
      await bh.getByRole('radio', { name: 'Justerte enhetspriser, krevd av totalentreprenøren' }).last().check();
      await bh.getByRole('heading', { name: /^P3/, level: 4 }).waitFor(vent);
      await tidligereSvar(bh, '34.3.3', begge);
      // Panelet følger rullingen, så bildet av hele siden tas fra toppen.
      await bh.evaluate(() => window.scrollTo(0, 0));
      await bilderIToBredder(bh, `${ut}/to-innsigelser-p3`);
      await kontrollerAxe(bh, 'to tidligere innsigelser ved P3');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByRole('link', { name: /P3.*innsigelse mot varselet etter punkt\s34\.3\.3/ }).first().waitFor(vent);
      await bilderIToBredder(bh, `${ut}/to-innsigelser-mangler`);
    },
  },
  'innsigelsen-saerskilt-varsel': {
    tittel: 'Tegningene for fundamentet i akse D',
    formaal:
      '#3454: byggherren har ingen innsigelse etter punkt 34.1.3 i et nytt svar på det særskilte varselet, og skjemaet viser brevet den forrige sto i (VS-U178).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Tegningene for fundamentet i akse D er endret.',
      },
      { handling: 'varsel', spor: 'vederlag', varsler: [{ hjemmel: '34.1.3' }], navn: 'V-1' },
      {
        handling: 'brev',
        navn: 'D-svar',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            gjelder: 'V-1#varsel',
            varslet_i_tide: false,
            utdypning: 'Dere visste fra 1. september at utgiftene ville påløpe.',
          },
        ],
      },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: /svar på varselet/i }).first().click(vent);
      await bh.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).check(vent);
      await bh.getByRole('region', { name: 'Punktene i brevet' }).getByText(/^Du har ingen innsigelse mot varselet etter punkt.34\.1\.3/).first().waitFor(vent);
      await tidligereSvar(bh, '34.1.3', ['brev 3', 'For sent', 'Varselet i brev 2']);
      await bilderIToBredder(bh, `${ut}/saerskilt-varsel-ingen-innsigelse`);
      await kontrollerAxe(bh, 'ingen innsigelse i svaret på det særskilte varselet');
    },
  },
  'varselet-i-kravposten': {
    tittel: 'Omlegging av overvann',
    formaal:
      '#3686 (VS-U184): totalentreprenøren krever særskilt vederlagsjustering for én kravpost, og den andre er en vanlig fast sum. Byggherren har hatt innsigelsen mot det særskilte varselet, og har den ikke lenger. Skjemaet spør bare ved den særskilte kravposten, og brevet sier ingenting om et varsel for den andre.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Overvannet er lagt om.',
      },
      { handling: 'varsel', spor: 'vederlag', varsler: [{ hjemmel: '34.1.3' }], navn: 'V-1' },
      svaret('D-svar', {
        spor: 'vederlag',
        navn: 'S-v1',
        gjelder: 'V-1#varsel',
        varslet_i_tide: false,
      }),
      { handling: 'krav', spor: 'vederlag', belop: 125000, produktivitet: 40000, navn: 'K-v1' },
    ],
    async iNettleseren({ bh, saksrute, ut, sendSvaret }) {
      const vent = { timeout: 30_000 };
      await bh.goto(saksrute);
      await bh.getByRole('main').getByRole('button', { name: 'Svar på kravet' }).first().click(vent);
      const spoersmaalet = bh.getByRole('group', { name: /^Har du en innsigelse mot varselet om særskilt/ });
      const godkjenn = async () => {
        await bh.getByRole('group', { name: 'Oppgjørsform' }).getByRole('radio', { name: /^Fast sum/ }).check(vent);
        await bh.getByRole('group', { name: /^Hvor mye av beløpet/ }).getByRole('radio', { name: 'Hele' }).check(vent);
      };
      await bh.getByRole('group', { name: 'Oppgjørsform' }).waitFor(vent);
      await bilderIToBredder(bh, `${ut}/varselet-i-kravposten-p1`);
      await kontrollerAxe(bh, 'kravposten uten et varsel');
      if (await spoersmaalet.count()) throw new Error('Skjemaet spør om et varsel for P1');
      await bh.getByRole('button', { name: /^Legg til innsigelse mot varselet etter punkt.34\.1\.3/ }).waitFor(vent);
      await godkjenn();
      await bh.getByRole('button', { name: /^(Svar på|Endre svaret på|Endre) P2/ }).click(vent);
      await spoersmaalet.getByRole('radio', { name: 'Ingen innsigelse' }).check(vent);
      await godkjenn();
      await bilderIToBredder(bh, `${ut}/varselet-i-kravposten-p2`);
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await tilFramleggingen(bh);
      await bilderIToBredder(bh, `${ut}/varselet-i-kravposten-brev`);
      const brevet = await bh.getByTestId('laast-tekst').filter({ visible: true }).allInnerTexts();
      const ingen = brevet.join(' ').split(/Byggherren har ingen innsigelse mot varselet/).length - 1;
      if (ingen !== 1) throw new Error(`Brevet sier ${ingen} ganger at byggherren ikke har noen innsigelse`);
      await sendSvaret();
    },
  },
  'kravet-endret-i-brevkontrollen': {
    tittel: 'Ventetid ved kabelgrøfta',
    formaal:
      '#3740: kravet om vederlagsjustering og fristkravet får en ny versjon mens brevet til totalentreprenøren står i brevkontrollen. Serveren avviser brevet, og varselvalget, datoen og dagene totalentreprenøren har fylt ut, står i skjemaet.',
    spor: 'vederlag',
    steg: [
      ...FRISTKRAVET('Byggherrens entreprenør sperret kabelgrøfta.', 10),
      { handling: 'krav', spor: 'vederlag', produktivitet: 40000, navn: 'K-v1' },
    ],
    async iNettleseren({ te, saksrute, ut, send }) {
      const vent = { timeout: 30_000 };
      const sporet = (spor: string) => te.goto(saksrute.replace(/spor=\w+/, `spor=${spor}`));
      const sendOgBliAvvist = async (kollegaens: Handling) => {
        await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
        await send(kollegaens);
        const [svar] = await Promise.all([
          te.waitForResponse(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (r: any) => r.url().endsWith('/kommandoer') && r.request().method() === 'POST'
          ),
          te.getByRole('button', { name: 'Send til byggherren', exact: true }).click(),
        ]);
        const { error } = await svar.json();
        if (svar.status() !== 409 || error !== 'VERSJONSKONFLIKT')
          throw new Error(`Serveren svarte ${svar.status()} ${error}, ikke 409 VERSJONSKONFLIKT`);
        await te.getByText('Brevet ble ikke sendt, fordi saken er endret', { exact: false }).first().waitFor(vent);
      };

      await sporet('vederlag');
      await te.getByRole('button', { name: 'Oppdater kravet' }).first().click(vent);
      await te.getByRole('button', { name: /^Endre P1/ }).click(vent);
      const varselet = te.locator('li[id*="varselrad-"][id$="-34.1.3"]');
      await varselet.getByRole('button', { name: 'Endre', exact: true }).click(vent);
      await varselet.getByRole('checkbox', { name: /^Dette brevet/ }).check();
      const datoen = te.getByLabel(/^Når ble totalentreprenøren klar over at utgiftene ville påløpe\?/);
      const dagen = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
      await datoen.fill(dagen);
      await bilderIToBredder(te, `${ut}/vederlagskravet-foer`);
      await sendOgBliAvvist({ handling: 'krav', spor: 'vederlag', produktivitet: 50000, navn: 'K-v2' });
      if ((await datoen.inputValue(vent)) !== dagen) throw new Error('Datoen etter punkt 34.1.3 er borte');
      await bilderIToBredder(te, `${ut}/vederlagskravet-etter-avvisningen`);
      await kontrollerAxe(te, 'vederlagskravet etter avvisningen');

      await sporet('frist');
      await te.getByRole('button', { name: 'Oppdater kravet' }).first().click(vent);
      await te.getByRole('button', { name: /^Endre / }).first().click(vent);
      const dagene = te.getByLabel('Antall dager du krever');
      await dagene.fill('8');
      await te.getByRole('textbox', { name: 'Begrunnelse' }).fill('Grøfta var sperret i åtte dager.');
      await sendOgBliAvvist({ ...fristkravet(2, 12) });
      await te.getByRole('button', { name: /^Endre / }).first().click(vent);
      if ((await dagene.inputValue(vent)) !== '8') throw new Error('Dagene i fristkravet er borte');
      const begrunnelsen = await te.getByRole('textbox', { name: 'Begrunnelse' }).inputValue();
      if (begrunnelsen !== 'Grøfta var sperret i åtte dager.') throw new Error('Begrunnelsen er borte');
      await bilderIToBredder(te, `${ut}/fristkravet-etter-avvisningen`);
    },
  },
  'brevet-sendes-paa-treg-server': {
    tittel: 'Sperret kabelgrøft',
    formaal:
      '8 A i #3670, #3745 og #3748: totalentreprenøren blir i brevet til serveren har svart, med sporene, lenkene, tastaturet og Tilbake i nettleseren. Brevet blir så avvist, sendt etter ventetid og uten svar i 30 sekunder. Byggherren får et ukjent utfall av en endringsordre, laster siden på nytt og sender den samme igjen.',
    spor: 'vederlag',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1', utdypning: 'Byggherrens entreprenør sperret kabelgrøfta.' },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const krev = (sant: boolean, hva: string) => {
        if (!sant) throw new Error(hva);
      };
      /* eslint-disable @typescript-eslint/no-explicit-any */
      type Svaret = 'vent' | 'avvis' | 'tapt';
      let svaret: Svaret = 'vent';
      let slipp = () => {};
      const sendt: string[] = [];
      const forsinket = (side: Side, sti: RegExp) =>
        side.route(sti, async (route: any) => {
          if (route.request().method() !== 'POST') return route.fallback();
          sendt.push(route.request().postDataJSON().kommando_id);
          const naa = svaret;
          await new Promise<void>((r) => (slipp = r));
          if (naa === 'avvis')
            return route.fulfill({ status: 422, json: { error: 'REGEL', rule: 'PROEVE', message: 'Serveren avviste brevet i prøven.' } });
          if (naa === 'vent') return route.fallback();
          // Serveren lagrer brevet, men svaret når ikke fram.
          await route.fetch();
          return route.abort().catch(() => {});
        });
      const iBrevet = (side: Side) => side.getByRole('button', { name: /^Sender/ });
      const sporet = (navn: RegExp) =>
        te.getByRole('navigation', { name: 'Forholdet og kravene i saken' }).getByRole('button', { name: navn });
      const send = async (side: Side, knapp: RegExp) => {
        await side.getByRole('checkbox', { name: /kontrollert brevet/ }).check(vent);
        await side.getByRole('button', { name: knapp }).focus();
        await side.keyboard.press('Enter');
        await iBrevet(side).waitFor(vent);
      };
      const TIL_BH = /^Send til byggherren/;

      await forsinket(te, /\/kommandoer$/);
      await te.goto(saksrute);
      await te.getByRole('button', { name: 'Send krav om vederlagsjustering' }).first().click(vent);
      await te.getByLabel('Beskrivelse av posten').fill('Ventetid for gravelaget');
      await te.getByRole('radio', { name: /^Fast sum/ }).check();
      await te.getByLabel('Beløpet du krever').fill('60 000');
      await te.getByRole('button', { name: 'Ferdig' }).click();
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();

      // Avvist: parten prøver å gå ut mens brevet sendes.
      svaret = 'avvis';
      await send(te, TIL_BH);
      const adressen = te.url();
      await sporet(/^Fristforlengelse/).click({ force: true });
      await iBrevet(te).focus();
      for (let i = 0; i < 3; i++) {
        await te.goBack({ waitUntil: 'commit', timeout: 3_000 }).catch(() => {});
        await te.waitForTimeout(300);
      }
      await te.evaluate(() => (history.back(), history.back()));
      await te.waitForTimeout(500);
      krev(await iBrevet(te).evaluate((k: any) => k === document.activeElement), `Fokus etter Tilbake i nettleseren: ${await te.evaluate(() => document.activeElement?.outerHTML.slice(0, 200))}`);
      await te.getByRole('link', { name: /^Saker/ }).first().click();
      await te.waitForTimeout(500);
      krev(te.url() === adressen, `Siden ble forlatt: ${te.url()}`);
      krev(await iBrevet(te).isVisible(), 'Brevet står ikke etter at parten prøvde å gå');
      krev((await te.getByRole('status').allTextContents()).some((t: string) => t.startsWith('Sender')), 'Sendingen er ikke en statusmelding');
      await bilderIToBredder(te, `${ut}/brevet-sendes`);
      await kontrollerAxe(te, 'brevet mens det sendes');
      slipp();
      await te.getByText('Serveren avviste brevet i prøven.').waitFor(vent);
      await bilderIToBredder(te, `${ut}/brevet-er-avvist`);
      await te.getByRole('link', { name: 'Tilbake til utkastet' }).click();
      await te.getByRole('button', { name: 'Endre P1' }).click(vent);
      krev((await te.getByLabel('Beløpet du krever').inputValue()).replace(/\s/g, '') === '60000', 'Beløpet i utkastet er borte');
      await te.getByRole('button', { name: 'Ferdig' }).click();

      // Uten svar i 30 sekunder. Brevet er lagret.
      svaret = 'tapt';
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await send(te, TIL_BH);
      const start = Date.now();
      await te.getByText('Vi vet ikke om brevet ble sendt').waitFor({ timeout: 40_000 });
      const ventet = Math.round((Date.now() - start) / 1000);
      console.log(`Uten svar: utfallet er ukjent etter ${ventet} s`);
      krev(ventet >= 28 && ventet <= 32, `Fristen er ${ventet} s, ikke 30`);
      await bilderIToBredder(te, `${ut}/uten-svar-i-30-sekunder`);
      await kontrollerAxe(te, 'brevet etter 30 sekunder');
      await sporet(/^Fristforlengelse/).click();
      await te.getByRole('heading', { name: /^Fristforlengelse/, level: 2 }).waitFor(vent);
      await sporet(/^Vederlagsjustering/).click();
      await te.getByRole('button', { name: 'Fortsett utkastet' }).click();
      await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      slipp();
      await te.waitForTimeout(1_500);
      svaret = 'vent';
      await te.unroute(/\/kommandoer$/);
      // Serveren svarer ikke på om brevet er lagret, så siden viser brevet.
      await te.route(/\/kommandoer$/, (route: any) => route.abort());
      await te.reload();
      await te.getByRole('button', { name: 'Fortsett utkastet' }).click(vent);
      await te.getByText('Vi vet ikke om brevet ble sendt').waitFor(vent);
      krev((await te.getByText('Utkast · ikke sendt').count()) === 0, 'Brevet sier at det ikke er sendt');
      await bilderIToBredder(te, `${ut}/brevet-etter-ny-lasting`);
      await kontrollerAxe(te, 'brevet etter en ny lasting');
      await te.unroute(/\/kommandoer$/);
      await te.getByRole('button', { name: 'Prøv å sende igjen' }).click();
      await te.getByText('Brevet er sendt til byggherren.').first().waitFor(vent);
      krev((await te.getByRole('button', { name: 'Fortsett utkastet' }).count()) === 0, 'Utkastet står etter at brevet er lagret');

      // Endringsordren: ukjent utfall, en ny lasting og det samme brevet igjen.
      await forsinket(bh, /\/endringsordrer$/);
      await skjemaetForEndringsordren(bh, saksrute, /Sperret kabelgrøft/);
      await bh.getByRole('button', { name: 'Fyll ut V1' }).click();
      await bh.getByRole('textbox', { name: /^Beløp/ }).fill('60000');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      svaret = 'tapt';
      sendt.length = 0;
      await send(bh, /Send til totalentreprenøren/);
      const skjemaet = bh.url();
      await bh.getByRole('link', { name: /^Saker/ }).first().click();
      await bh.waitForTimeout(500);
      krev(bh.url() === skjemaet && (await iBrevet(bh).isVisible()), 'Byggherren kom ut mens endringsordren ble sendt');
      slipp();
      const ukjent = bh.getByText('Vi vet ikke om endringsordren ble sendt');
      await ukjent.waitFor(vent);
      await bh.reload();
      await ukjent.waitFor(vent);
      await bilderIToBredder(bh, `${ut}/endringsordren-etter-ny-lasting`);
      await kontrollerAxe(bh, 'endringsordren med ukjent utfall etter en ny lasting');
      svaret = 'vent';
      await bh.getByRole('button', { name: 'Prøv å sende igjen' }).click();
      for (let i = 0; sendt.length < 2 && i < 100; i++) await bh.waitForTimeout(100);
      slipp();
      await bh.getByText('Endringsordren er sendt til totalentreprenøren.').waitFor(vent);
      krev(sendt.length === 2 && sendt[0] === sendt[1], `Endringsordren ble sendt med ulike ID-er: ${sendt}`);
      /* eslint-enable @typescript-eslint/no-explicit-any */
    },
  },
  'innsigelsen-mot-varselet': {
    tittel: 'Graving i akse D',
    formaal:
      '#3324: byggherren svarer bare på varselet at det kom for sent, og kravet viser til et annet varsel (IV-25). Svarskjemaet viser innsigelsen med arbeidet varselet gjelder (VS-U178).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'prosjektering',
        navn: 'K-g1',
        utdypning: 'Tegningene for fundamentet i akse D er endret.',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving ved akse D',
        navn: 'V-1',
      },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            gjelder: 'V-1#varsel',
            varslet_i_tide: false,
            utdypning: 'Varselet kom etter at gravingen var i gang.',
          },
        ],
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving og bortkjøring i akse D',
        navn: 'V-2',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [
          { beskrivelse: 'Graving og bortkjøring i akse D', oppgjoersform: 'regningsarbeid', varsel: 'V-2' },
        ],
        navn: 'K-v1',
      },
    ],
    iNettleseren: visInnsigelsen('innsigelsen-mot-varselet', ['For sent', 'Graving ved akse D']),
  },
  'nytt-svar-forhold': {
    tittel: 'Målene for ventilasjonssjakten',
    formaal:
      '#2014 (U-13 og S-2): byggherren sender et nytt svar på forholdet etter et svar som godkjente det. Skjemaet sier hvilket brev det forrige svaret er, og brevkontrollen, kortet «Det tidligere svaret» og «Godta» sier at svaret avviker fra enigheten.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte målene for ventilasjonssjakten tre uker for sent.',
      },
      {
        handling: 'brev',
        navn: 'D2',
        svar: [
          {
            spor: 'forhold',
            navn: 'S-g1',
            resultat: 'godkjent',
            utdypning: 'Målene kom for sent.',
          },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      await nyttSvar({ bh, saksrute, ut, sendSvaret }, 'nytt-svar-forhold', async () => {
        await bh.getByRole('radio', { name: 'Avslår' }).check();
      });
      await godta(te, saksrute, ut, 'nytt-svar-forhold');
    },
  },
  henvisningen: {
    tittel: 'Ny peling ved tunnelportalen',
    formaal:
      '#3153. Når påberopelsen er ubesvart, får brevet forbeholdet om forholdet. Byggherren kan nevne en tidligere e-post under «Forbehold» (GR-U47, OV-U150 punkt 3, U-9 og D-10 i BF-08).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren påla ny peling ved tunnelportalen i byggemøte 14.',
      },
      { handling: 'krav', spor: 'vederlag', belop: 250000, navn: 'K-v1' },
      {
        handling: 'registrert_brev',
        part: 'BH',
        navn: 'D-r1',
        sendt: '2026-09-15',
        beskrivelse: 'E-post fra prosjektlederen om pelingen',
        sporene: ['forhold'],
      },
    ],
    async iNettleseren({ bh, saksrute, ut, sendSvaret }) {
      const bilde = async (navn: string) => {
        await bh.screenshot({ path: `${ut}/${navn}.png`, fullPage: true });
        await bh.setViewportSize({ width: 390, height: 844 });
        await bh.screenshot({ path: `${ut}/${navn}-390.png`, fullPage: true });
        await bh.setViewportSize({ width: 1440, height: 900 });
      };
      await bh.goto(saksrute);
      await bh.getByRole('button', { name: 'Svar på kravet' }).click({ timeout: 30_000 });
      const flaten = bh.getByText('Det er ikke registrert svar på påberopelsen.');
      await flaten.waitFor({ timeout: 30_000 });
      await bilde('henvisning-flaten');
      await bh.getByRole('button', { name: 'Gå til forholdet' }).waitFor();
      if (await bh.getByRole('button', { name: 'Vis til et tidligere svar' }).count()) {
        throw new Error('Skjemaet tilbyr fortsatt henvisning til et tidligere svar.');
      }
      await bh.getByRole('radio', { name: /^Fast sum/ }).check();
      await bh.getByRole('radio', { name: 'Hele', exact: true }).check();
      await bh.getByRole('button', { name: /^Forbehold/ }).click();
      const forbehold = 'Vi viser til e-posten fra prosjektlederen om pelingen.';
      await bh.getByRole('textbox', { name: /^Forbehold/ }).fill(forbehold);
      await bilde('henvisning-utfylt');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByText('Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.').first().waitFor();
      await bh.getByText(forbehold).first().waitFor();
      await bilde('henvisning-brev');
      await tilFramleggingen(bh);
      await sendSvaret();
      await bilde('henvisning-sendt');
    },
  },
  'brevskjemaene-3067': {
    tittel: 'Omlegging av overvann ved port 2',
    formaal:
      '#3067: skjemaene med knapperad, datorader, dempet henvisning og gjelderlinje, åpnet uten å sendes. Påberopelsen er ikke besvart, byggherren har bedt om dagene, og varslene er ikke besvart.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren påla omlegging av overvannsledningen ved port 2.',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      { handling: 'foresporsel', navn: 'F-f1' },
      { handling: 'krav', spor: 'frist', dager: 10, navn: 'K-f1' },
      { handling: 'krav', spor: 'vederlag', belop: 120000, navn: 'K-v1' },
      {
        handling: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.4',
        arbeid: 'Graving for ny overvannsledning',
        navn: 'V-a',
      },
      {
        handling: 'varsel',
        spor: 'vederlag',
        varsler: [
          { hjemmel: '34.4', arbeid: 'Fjerning av gammel kum' },
          { hjemmel: '34.3.3', arbeid: 'Økte mengder pukk i grøften' },
        ],
        navn: 'V-b',
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const feil: string[] = [];
      const skjema = async (navn: string, aapne: () => Promise<unknown>) => {
        try {
          await aapne();
        } catch (e) {
          feil.push(`${navn}: ${(e as Error).message.split('\n')[0]}`);
        }
      };
      /** Det skjermbildet skal vise, rullet inn ved 1440 og 390 px, og hele siden ved 1440. */
      const bilde = async (side: Side, navn: string, vis: () => unknown) => {
        for (const [bredde, hoeyde] of [
          [1440, 900],
          [390, 844],
        ]) {
          await side.setViewportSize({ width: bredde, height: hoeyde });
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (vis() as any).first().evaluate((e: any) => e.scrollIntoView({ block: 'center' }));
          await side.screenshot({ path: `${ut}/${navn}-${bredde}.png` });
        }
        await side.setViewportSize({ width: 1440, height: 900 });
        await side.screenshot({ path: `${ut}/${navn}-hele.png`, fullPage: true });
      };
      const til = async (side: Side, spor: string) => {
        await side.goto(`${saksrute.split('?')[0]}?spor=${spor}`);
        await side.getByRole('heading', { level: 1 }).waitFor({ timeout: 30_000 });
      };

      await skjema('forholdssvar', async () => {
        await til(bh, 'forhold');
        await bh.getByRole('button', { name: 'Svar på påberopelsen' }).first().click({ timeout: 30_000 });
        const sp = () => bh.getByText('Har du en innsigelse mot varselet?');
        await sp().first().waitFor({ timeout: 30_000 });
        await bilde(bh, 'forholdssvar', sp);
      });
      await skjema('vederlagssvar-utenfor', async () => {
        await til(bh, 'vederlag');
        await bh.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
        const sp = () => bh.getByText('Det er ikke registrert svar på påberopelsen.');
        await sp().first().waitFor({ timeout: 30_000 });
        await bilde(bh, 'vederlagssvar-utenfor', sp);
      });
      await skjema('fristsvar-foresporsel', async () => {
        await til(bh, 'frist');
        await bh.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
        const sp = () => bh.getByText('Kom svaret på forespørselen om dagene i tide?');
        await sp().first().waitFor({ timeout: 30_000 });
        await bilde(bh, 'fristsvar-foresporsel', sp);
        await bilde(bh, 'fristsvar-utenfor', () => bh.getByText('Det er ikke registrert svar på påberopelsen.'));
      });
      await skjema('varselsvar', async () => {
        await til(bh, 'vederlag');
        await bh.getByRole('button', { name: /^Svar på varselet om regningsarbeid/ }).first().click({ timeout: 30_000 });
        const rad = () => bh.getByText('Har du en innsigelse mot varselet?');
        await rad().first().waitFor({ timeout: 30_000 });
        await bilde(bh, 'varselsvar', rad);
      });
      await skjema('varselbrevsvar', async () => {
        await til(bh, 'vederlag');
        await bh.getByRole('button', { name: 'Svar på varslene', exact: true }).first().click({ timeout: 30_000 });
        const rad = () => bh.getByText('Har du en innsigelse mot varselet?');
        await rad().first().waitFor({ timeout: 30_000 });
        await bilde(bh, 'varselbrevsvar', rad);
      });
      await skjema('vederlagsvarsel', async () => {
        await til(te, 'vederlag');
        await te.getByRole('button', { name: /^Send varsel/ }).first().click({ timeout: 30_000 });
        const linja = () => te.locator('.gjelder');
        await linja().first().waitFor({ timeout: 30_000 });
        await bilde(te, 'vederlagsvarsel', linja);
      });
      await skjema('innlegg-te', async () => {
        await til(te, 'vederlag');
        await te.getByRole('button', { name: 'Send innlegg' }).first().click({ timeout: 30_000 });
        const linja = () => te.locator('.gjelder');
        await linja().first().waitFor({ timeout: 30_000 });
        await bilde(te, 'innlegg-te', linja);
      });
      if (feil.length) throw new Error(`Skjemaene som ikke åpnet:\n${feil.join('\n')}`);
    },
  },
  'varselet-byttet': {
    tittel: 'Ny peling ved landkaret',
    formaal:
      '#3561 (resultat 5), VS-U146 punkt 11: totalentreprenøren bytter varselet påberopelsen bygger på etter at byggherren har svart, og retter datoen for det nye. Svaret er merket for begge parter, og totalentreprenøren godtar det etterpå.',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren påla ny peling ved landkaret i byggemøte 14.',
      },
      {
        handling: 'varsel',
        spor: 'forhold',
        sendt: '2026-09-18',
        korrespondansetype: 'e_post',
        beskrivelse: 'E-post til prosjektlederen om pelingen',
        navn: 'V1',
      },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          {
            spor: 'forhold',
            navn: 'S-g1',
            resultat: 'avslaatt',
            varslet_i_tide: true,
            utdypning: 'Pelingen er en del av kontrakten.',
          },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      const skjemaet = async (navn: string, utfylt: () => Promise<void>, sendetekst: string) => {
        await te.getByRole('button', { name: 'Se brevet før sending' }).first().waitFor(vent);
        await utfylt();
        await bilderIToBredder(te, `${ut}/${navn}-skjema-te`);
        await kontrollerAxe(te, `skjemaet for ${navn}`);
        await te.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        const kontrollert = te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
        await kontrollert.waitFor(vent);
        await bilderIToBredder(te, `${ut}/${navn}-kontroll-te`);
        await kontrollert.check();
        await te.getByRole('button', { name: sendetekst, exact: true }).click();
        await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor(vent);
        await te.screenshot({ path: `${ut}/${navn}-sendt-te.png`, fullPage: true });
      };
      const merket = async (navn: string, forventet: string[]) => {
        for (const [part, side] of [['te', te], ['bh', bh]] as const) {
          await side.goto(saksrute);
          const endringen = side.locator('[data-varselendring]').first();
          await endringen.waitFor(vent);
          const teksten = (await endringen.innerText()).replace(/\s+/g, ' ');
          console.log(`merket for ${part}: ${teksten}`);
          for (const t of forventet)
            if (!teksten.includes(t)) throw new Error(`Merket for ${part} mangler «${t}»`);
          await bilderIToBredder(side, `${ut}/${navn}-merket-${part}`);
          await kontrollerAxe(side, `merket for ${part}`);
        }
        await bh.getByRole('button', { name: /^Send nytt svar/ }).first().waitFor(vent);
      };

      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Bytt varselet om irregulær endring/ }).click(vent);
      await skjemaet(
        'byttet',
        () => te.getByRole('checkbox', { name: /e-post av 18\.\s+september/ }).check(),
        'Send byttet til byggherren'
      );
      await merket('byttet', ['byttet varselet fra brev 1', 'e-post av 18. september 2026']);

      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Rett datoen for varselet/ }).click(vent);
      await skjemaet(
        'rettet',
        () => te.getByLabel('Ny dato for når varselet ble sendt').fill('2026-09-16'),
        'Send rettingen til byggherren'
      );
      await merket('rettet', ['e-post av 16. september 2026']);

      await te.goto(saksrute);
      await te.getByRole('button', { name: /^Godta avslaget/ }).click(vent);
      await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).check(vent);
      await te.getByRole('button', { name: 'Send til byggherren', exact: true }).click();
      await te.getByRole('button', { name: 'Tilbake til saken' }).waitFor(vent);
      for (const [part, side] of [['te', te], ['bh', bh]] as const) {
        await side.goto(saksrute);
        await side.getByText('Svaret gjelder det gamle varselet.').first().waitFor(vent);
        await bilderIToBredder(side, `${ut}/godtatt-${part}`);
      }
    },
  },
  'endringsordre-poster': {
    tittel: 'Omlegging av ventilasjon',
    formaal:
      '#3000 (PR #3143): byggherren gir postene og avslår et krav i skjemaet for endringsordren (EO-U49 punkt 21–23, 69 og 70), med en KOE-sak med to kravposter og et fristkrav.',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
        utdypning: 'Byggherren leverte tegningene for ventilasjonen tre uker etter avtalt tid.',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ belop: 180000 }, { oppgjoersform: 'regningsarbeid', varsel: 'kravet' }],
      },
      {
        handling: 'krav',
        spor: 'frist',
        frister: [{ nummer: '7', navn: 'Sluttfristen', dager: 20 }],
        navn: 'K-f1',
      },
    ],
    async iNettleseren({ bh, saksrute, ut }) {
      const skjemaet = saksrute.split('?')[0].replace(/\/[^/]+$/, '/endringsordre');
      await bh.goto(skjemaet);
      await bh.getByRole('heading', { name: /Endringsordre|Ny endringsordre/, level: 1 }).first().waitFor({ timeout: 30_000 });
      await bh.getByRole('button', { name: 'Legg til sak' }).click();
      await bh.getByRole('button', { name: /Omlegging av ventilasjon/ }).click();
      await bh.getByRole('button', { name: /^Fjern / }).waitFor({ timeout: 30_000 });
      await bh.getByRole('textbox', { name: 'Tittel' }).fill('Omlegging av ventilasjon i akse C–F');
      await bh
        .getByRole('textbox', { name: 'Beskrivelse av endringen' })
        .fill('Ventilasjonen legges om i akse C–F etter tegning V-301 rev. C.');
      await bh.getByRole('radio', { name: 'Nei' }).check();
      await bh.screenshot({ path: `${ut}/eo-poster-utkast-bh.png`, fullPage: true });
      // V1 med fast sum (#vederlagspost i skissen).
      await bh.getByRole('button', { name: 'Fyll ut V1' }).click();
      await bh.getByRole('textbox', { name: /^Beløp/ }).fill('150000');
      // Overskriften øverst, så kravene i posten og lenken til saken står i bildet (#3143).
      await bh
        .getByRole('heading', { level: 4, name: /V1/ })
        .evaluate((e: Element) => {
          e.scrollIntoView({ block: 'start' });
          window.scrollBy(0, -24);
        });
      await bh.screenshot({ path: `${ut}/eo-poster-v1-aapen-bh.png` });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/eo-poster-v1-aapen-bh-390.png` });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.getByRole('button', { name: 'Ferdig' }).click();
      // P2 samles i V1, og V2 fjernes (#samling).
      await bh.getByRole('button', { name: 'Endre V1' }).click();
      await bh.getByRole('checkbox', { name: /P2/ }).check();
      await bh.getByRole('button', { name: 'Ferdig' }).click();
      // F1 fjernes, og fristkravet står uten post (#post-uten-krav, EO-U49 punkt 69).
      await bh.getByRole('button', { name: 'Fyll ut F1' }).click();
      await bh.getByRole('button', { name: 'Fjern posten' }).click();
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByText(/Velg en post for kravet om fristforlengelse/).first().waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/eo-poster-mangler-bh.png`, fullPage: true });
      await bh.getByRole('button', { name: /^Svar på .* Fristforlengelse/ }).click();
      await bh.screenshot({ path: `${ut}/eo-poster-uten-post-bh.png`, fullPage: true });
      await bh.getByRole('radio', { name: /^Avslå kravet/ }).check();
      await bh.getByRole('button', { name: 'Ferdig' }).click();
      await bh.screenshot({ path: `${ut}/eo-poster-avslag-bh.png`, fullPage: true });
      await bh.setViewportSize({ width: 390, height: 844 });
      await bh.screenshot({ path: `${ut}/eo-poster-avslag-bh-390.png`, fullPage: true });
      await bh.setViewportSize({ width: 1440, height: 900 });
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByRole('checkbox', { name: /kontrollert brevet/ }).check({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/eo-poster-brev-bh.png`, fullPage: true });
      const [svar] = await Promise.all([
        bh.waitForResponse(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r: any) => r.url().includes('/endringsordrer') && r.request().method() === 'POST'
        ),
        bh.getByRole('button', { name: /Send til totalentreprenøren/ }).click(),
      ]);
      console.log(`BH  POST endringsordrer (postene og avslaget): ${svar.status()}`);
      if (svar.status() !== 201) throw new Error(`Endringsordren ble ikke sendt: ${await svar.text()}`);
      await bh.getByText('Endringsordren er sendt til totalentreprenøren.').waitFor({ timeout: 30_000 });
      await bh.screenshot({ path: `${ut}/eo-poster-sendt-bh.png`, fullPage: true });
    },
  },
  'endringsordre-nytt-svar': {
    tittel: 'Omlegging av ventilasjon',
    formaal:
      '#3639: byggherren har en innsigelse etter punkt 32.2, og enigheten om 100 000 kr er betinget. Endringsordren sier at byggherren er enig i forholdet, og enigheten er ikke lenger betinget (EO-U80, EO-U86).',
    spor: 'vederlag',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 100000 }] },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: false },
          { spor: 'vederlag', navn: 'S-v1', vurdering: 'godkjent' },
        ],
      },
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      await te.goto(saksrute);
      await te.getByText('Sammenfall med vilkår').first().waitFor({ timeout: 30_000 });
      await skjemaetForEndringsordren(bh, saksrute, /Omlegging av ventilasjon/);
      await bh.getByText(/Da faller vilkåret bort\./).waitFor();
      await bilderIToBredder(bh, `${ut}/nytt-svar-skjema-bh`);
      await kontrollerAxe(bh, 'skjemaet for endringsordren med det nye svaret');
      await bh.getByRole('button', { name: 'Fyll ut V1' }).click();
      await bh.getByRole('textbox', { name: /^Beløp/ }).fill('100000');
      await sendEndringsordren(bh, `${ut}/nytt-svar`);
      await te.goto(saksrute);
      await te.getByText('Endringsordren omfatter denne saken').first().waitFor({ timeout: 30_000 });
      if (await te.getByText(/Sammenfall med vilkår/).count())
        throw new Error('Sammenfallet har fortsatt et vilkår etter endringsordren');
      await te.getByText('Endringsordren er byggherrens svar på forholdet.').waitFor();
      await bilderIToBredder(te, `${ut}/nytt-svar-saken-te`);
    },
  },
  'endringsordre-uten-paalegg': {
    tittel: 'Forsinkede tegninger',
    formaal:
      '#3699: en endringsordre uten pålegg bestrides i en ny KOE, og byggherren svarer på om den neste endringsordren pålegger en endring (EO-U87).',
    spor: 'vederlag',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        navn: 'K-g1',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ belop: 200000 }],
      },
    ],
    async iNettleseren({ bh, saksrute, ut, kall, iSaken }) {
      await skjemaetForEndringsordren(bh, saksrute, /Forsinkede tegninger/);
      await bh.getByRole('radio', { name: 'Nei' }).check();
      await bh.getByRole('button', { name: 'Fyll ut V1' }).click();
      await bh.getByRole('textbox', { name: /^Beløp/ }).fill('150000');
      const eoSak = await sendEndringsordren(bh, `${ut}/uten-paalegg-1`);
      // Totalentreprenøren bestrider V1. Visningen har ikke handlingen, så den går rett til serveren.
      const opprettet = await kall('TE', '/api/kjerne/saker', {
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: 'Uenighet om beløpet i endringsordren' },
      });
      if (opprettet.status !== 201) throw new Error(`Saken ble ikke opprettet: ${JSON.stringify(opprettet.kropp)}`);
      const koe = (opprettet.kropp as { sak_id: string }).sak_id;
      const k = await iSaken(koe);
      const eo = await iSaken(eoSak);
      // Serveren har alt skrevet henvisningen i EO-saken, så kjøreren skriver den ikke.
      for (const bane of eo.saker.values()) k.saker.set('EO-1', { ...bane, skriv: async () => {} });
      const [v1] = (await k.saker.get('EO-1')!.journal())
        .flatMap((r) => (r.data.utsagn ?? []) as { id: string; art: string }[])
        .filter((u) => u.art === 'post');
      k.navn.sett('V1', v1!.id);
      for (const handling of [
        {
          handling: 'krav',
          spor: 'forhold',
          underkategori: 'endringsordre',
          navn: 'K2-g1',
          bestrider: { sak: 'EO-1', utsagn: ['V1'] },
        },
        { handling: 'krav', spor: 'vederlag', navn: 'K2-v1', kravposter: [{ belop: 200000 }] },
      ] as Handling[]) {
        const utfall = await k.send(handling);
        if (!utfall?.godtatt) throw new Error(`Bestridelsen ble avvist: ${JSON.stringify(utfall)}`);
      }
      await skjemaetForEndringsordren(bh, saksrute, /Uenighet om beløpet/);
      await bh.getByRole('group', { name: /Pålegger endringsordren også en endring/ }).waitFor();
      await bh.getByRole('button', { name: 'Fyll ut V1' }).click();
      await bh.getByRole('textbox', { name: /^Beløp/ }).fill('180000');
      await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await bh.getByRole('link', { name: /Svar på om endringsordren også pålegger/ }).waitFor();
      await bilderIToBredder(bh, `${ut}/uten-paalegg-2-skjema-bh`);
      await kontrollerAxe(bh, 'skjemaet for endringsordren med saken som bestrider');
      await bh.getByRole('radio', { name: 'Nei' }).check();
      await sendEndringsordren(bh, `${ut}/uten-paalegg-2`);
    },
  },
  'endringsordre-post-uten-krav': {
    tittel: 'Omlegging av ventilasjon',
    formaal:
      '#3303: endringsordren sier at den ikke endrer en post totalentreprenøren er uenig i uten å kreve noe for den (EO-U99).',
    spor: 'vederlag',
    steg: [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { beskrivelse: 'Omlegging', belop: 180000 },
          { beskrivelse: 'Rigg', belop: 50000 },
        ],
      },
    ],
    async iNettleseren({ bh, saksrute, ut, kall, iSaken }) {
      // «Ferdig» åpner den neste posten som ikke er fylt ut.
      const beloepene = async (...beloep: string[]) => {
        await bh.getByRole('button', { name: 'Fyll ut V1' }).click();
        for (const [i, b] of beloep.entries()) {
          await bh.getByRole('heading', { level: 4, name: new RegExp(`V${i + 1}`) }).waitFor();
          await bh.getByRole('textbox', { name: /^Beløp/ }).fill(b);
          await bh.getByRole('button', { name: 'Ferdig' }).click();
        }
      };
      await skjemaetForEndringsordren(bh, saksrute, /Omlegging av ventilasjon/);
      await beloepene('180000', '50000');
      const eoSak = await sendEndringsordren(bh, `${ut}/uten-krav-1`);
      // Totalentreprenøren er uenig i V1 og V2. Visningen har ikke handlingen, så den går rett til serveren.
      const opprettet = await kall('TE', '/api/kjerne/saker', {
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: 'Uenighet om beløpene for ventilasjonen' },
      });
      if (opprettet.status !== 201) throw new Error(`Saken ble ikke opprettet: ${JSON.stringify(opprettet.kropp)}`);
      const koe = (opprettet.kropp as { sak_id: string }).sak_id;
      const k = await iSaken(koe);
      for (const bane of (await iSaken(eoSak)).saker.values())
        k.saker.set('EO-1', { ...bane, skriv: async () => {} });
      const postene = (await k.saker.get('EO-1')!.journal())
        .flatMap((r) => (r.data.utsagn ?? []) as { id: string; art: string }[])
        .filter((u) => u.art === 'post');
      postene.forEach((p, i) => k.navn.sett(`V${i + 1}`, p.id));
      for (const handling of [
        {
          handling: 'krav',
          spor: 'forhold',
          underkategori: 'endringsordre',
          navn: 'K2-g1',
          bestrider: { sak: 'EO-1', utsagn: ['V1', 'V2'] },
        },
        {
          handling: 'krav',
          spor: 'vederlag',
          navn: 'K2-v1',
          kravposter: [{ belop: 300000, bestrider: 'V1' }],
        },
      ] as Handling[]) {
        const utfall = await k.send(handling);
        if (!utfall?.godtatt) throw new Error(`Bestridelsen ble avvist: ${JSON.stringify(utfall)}`);
      }
      await skjemaetForEndringsordren(bh, saksrute, /Uenighet om beløpene/);
      await bh.getByText('Denne endringsordren endrer ikke posten.', { exact: false }).waitFor();
      await beloepene('240000');
      await bilderIToBredder(bh, `${ut}/uten-krav-2-skjema-bh`);
      await kontrollerAxe(bh, 'skjemaet for endringsordren med en post uten krav');
      await sendEndringsordren(bh, `${ut}/uten-krav-2`);
    },
  },
};
/** BH åpner skjemaet for endringsordren, legger til saken med tittelen `sak` og fyller ut tekstene. */
async function skjemaetForEndringsordren(bh: Side, saksrute: string, sak: RegExp) {
  await bh.goto(saksrute.split('?')[0].replace(/\/[^/]+$/, '/endringsordre'));
  await bh.getByRole('button', { name: 'Legg til sak' }).click({ timeout: 30_000 });
  await bh.getByRole('button', { name: sak }).click();
  await bh.getByRole('button', { name: /^Fjern / }).waitFor({ timeout: 30_000 });
  await bh.getByRole('textbox', { name: 'Tittel' }).fill('Omlegging i akse C–F');
  await bh
    .getByRole('textbox', { name: /^Beskrivelse av endringen/ })
    .fill('Ventilasjonen legges om i akse C–F etter tegning V-301 rev. C.');
}

/** BH ser brevet og sender endringsordren. Gir ID-en til EO-saken. */
async function sendEndringsordren(bh: Side, sti: string): Promise<string> {
  await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
  await bh.getByRole('checkbox', { name: /kontrollert brevet/ }).check({ timeout: 30_000 });
  await bilderIToBredder(bh, `${sti}-brev-bh`);
  const [svar] = await Promise.all([
    bh.waitForResponse(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (r: any) => r.url().includes('/endringsordrer') && r.request().method() === 'POST'
    ),
    bh.getByRole('button', { name: /Send til totalentreprenøren/ }).click(),
  ]);
  console.log(`BH  POST endringsordrer: ${svar.status()}`);
  if (svar.status() !== 201) throw new Error(`Endringsordren ble ikke sendt: ${await svar.text()}`);
  await bh.getByText('Endringsordren er sendt til totalentreprenøren.').waitFor({ timeout: 30_000 });
  return (svar.request().postDataJSON() as { ny_sak_id: string }).ny_sak_id;
}

/**
 * BH åpner «Send nytt svar», endrer svaret med `endre`, ser brevkontrollen og legger fram svaret, og
 * godkjenneren sender det.
 */
async function nyttSvar(
  { bh, saksrute, ut, sendSvaret }: Pick<Nettleseren, 'bh' | 'saksrute' | 'ut' | 'sendSvaret'>,
  navn: string,
  endre: () => Promise<void>
) {
  await bh.goto(saksrute);
  await bh.getByRole('button', { name: /^Send nytt svar/ }).click({ timeout: 30_000 });
  await bh.getByRole('button', { name: 'Se brevet før sending' }).first().waitFor({ timeout: 30_000 });
  await endre();
  await bh.screenshot({ path: `${ut}/${navn}-skjema-bh.png`, fullPage: true });
  await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
  await tilFramleggingen(bh);
  await bh.screenshot({ path: `${ut}/${navn}-kontroll-bh.png`, fullPage: true });
  await sendSvaret();
  await bh.getByRole('region', { name: 'Det tidligere svaret' }).waitFor({ timeout: 30_000 });
  await bh.screenshot({ path: `${ut}/${navn}-sendt-bh.png`, fullPage: true });
}

/** TE ser «Kravet og svaret» etter det nye svaret, og brevkontrollen ved «Godta svaret». */
async function godta(te: Side, saksrute: string, ut: string, navn: string) {
  await te.goto(saksrute);
  await te.getByRole('region', { name: 'Det tidligere svaret' }).waitFor({ timeout: 30_000 });
  await te.screenshot({ path: `${ut}/${navn}-sak-te.png`, fullPage: true });
  await te.getByRole('main').getByRole('button', { name: /^Godta (svaret|avslaget)/ }).click();
  await te.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).waitFor({ timeout: 30_000 });
  await te.screenshot({ path: `${ut}/${navn}-godta-te.png`, fullPage: true });
}

/** Testsaken som kjøreren kjører den, uten kontrollpunkter. Et ukjent navn gir en feil med navnene. */
export function testsakSomForloep(navn: string): Forloep {
  const t = TESTSAKER[navn];
  if (!t)
    throw new Error(`Testsaken ${navn} finnes ikke. Testsakene: ${Object.keys(TESTSAKER).join(', ')}`);
  return { id: `testsaken ${navn}`, rader: [], start: null, steg: t.steg, kontroller: [] };
}

function svarPaaFristvarselet(mangler: boolean): Testsak {
  return {
    tittel: 'Endret trappeløsning i trapperom B',
    formaal:
      '#3629, #2456: innsigelse og så ingen innsigelse i svaret på et fritt varsel om fristforlengelse, gjennom godkjenning til begge parter (VS-U146 punkt 16, VS-U178, VS-U163 punkt 2).',
    spor: 'frist',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Byggherren har pålagt endret trappeløsning i trapperom B.',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
    ],
    async iNettleseren({ te, bh, saksrute, ut, sendSvaret }) {
      const vent = { timeout: 30_000 };
      const tapt = 'Byggherren mener derfor at kravet om fristforlengelse er tapt.';
      const innsigelse = mangler ? /Byggherren gjør gjeldende at varselet mangler\./ : /Byggherren gjør gjeldende at varselet i brev 2 av \d+\. \w+ \d{4} kom for sent\./;
      const ingen = /Byggherren har ingen innsigelse mot varselet\./;
      const les = async (side: Side, nr: 3 | 4, navn: string) => {
        const ark = side.getByTestId('laast-tekst').filter({ visible: true, hasText: /33\.4/ });
        await ark.waitFor(vent);
        const tekst = (await ark.innerText()).replace(/\s+/g, ' ').trim();
        if (!(nr === 3 ? innsigelse : ingen).test(tekst) || tekst.includes(tapt) !== (nr === 3))
          throw new Error(`${navn} viser feil svar i brev ${nr}: ${tekst}`);
        const { width } = side.viewportSize();
        const bredde = await side.evaluate(() => document.documentElement.scrollWidth);
        if (bredde > width) throw new Error(`${navn} ruller vannrett på ${width} px, målt ${bredde} px`);
        await side.screenshot({ path: `${ut}/varselsvar-334-brev-${nr}-${navn}-${width}.png`, fullPage: true });
        return tekst;
      };
      const lesSendt = async (nr: 3 | 4, kontrollert: string, historisk = false) => {
        for (const [part, side] of [['te', te], ['bh', bh]] as const) {
          for (const width of [390, 1440]) {
            await side.setViewportSize({ width, height: width === 390 ? 844 : 900 });
            await side.goto(saksrute);
            // På bred skjerm er det nyeste brevet allerede valgt og har ingen «Les brevet»-knapp.
            if (width === 390 || historisk) {
              const rad = side.getByRole('button', { name: new RegExp(`^(Les|Lukk) brevet: brev ${nr},`, 'i') });
              await rad.waitFor(vent);
              if ((await rad.getAttribute('aria-expanded')) !== 'true') await rad.click(vent);
            }
            const navn = historisk ? part + '-etter-nytt-svar' : part;
            erLagtFram(navn, await les(side, nr, navn), kontrollert);
          }
        }
      };
      const svar = async (nr: 3 | 4, handling: string, valg: string) => {
        await bh.getByRole('button', { name: handling, exact: true }).click(vent);
        await bh.getByRole('heading', { name: /Svar på varsel om fristforlengelse/i }).waitFor(vent);
        if (nr === 4) {
          const vist = await bh.getByRole('list', { name: /^Byggherrens tidligere svar/ }).getByRole('listitem').first().innerText(vent);
          const omtale = mangler ? /brev 3.* Mangler Varselet i brev \d/ : /brev 3.* For sent Varselet i brev \d/;
          if (!omtale.test(vist.replace(/\s+/g, ' ').trim()))
            throw new Error(`Feil tidligere innsigelse i skjemaet: ${vist}`);
        }
        await bh.getByRole('radio', { name: valg, exact: true }).check(vent);
        await bilderIToBredder(bh, `${ut}/varselsvar-334-skjema-${nr}`);
        await kontrollerAxe(bh, nr === 3 ? 'innsigelsen mot varselet' : 'det nye svaret uten innsigelse');
        await bh.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        await tilFramleggingen(bh);
        const kontrollert = await les(bh, nr, 'kontroll');
        await sendSvaret();
        await lesSendt(nr, kontrollert);
        return kontrollert;
      };

      await bh.goto(saksrute);
      const foerste = await svar(3, 'Svar på varselet om fristforlengelse', mangler ? 'Varselet mangler' : 'Varselet kom for sent');
      await svar(4, 'Nytt svar på varselet om fristforlengelse', 'Ingen innsigelse');
      await lesSendt(3, foerste, true);
    },
  };
}

/**
 * Byggherren svarer på påberopelsen og kravene med en endringsordre, ved en endring eller svikt, eller
 * ved en endring byggherren har avslått før.
 */
function endringsordrenSomSvar(
  tilfellet: 'endring' | 'avslag' | 'svikt' | 'svar' | 'svar-og-avslag' | 'svar-med-innsigelse'
): Testsak {
  const avslag = tilfellet === 'avslag' || tilfellet === 'svar-og-avslag';
  const medSvar = tilfellet.startsWith('svar');
  // Innsigelsen gjelder varselet om vederlagsjustering, og byggherren godkjenner alle dagene.
  const innsigelse = tilfellet === 'svar-med-innsigelse';
  const svikt = tilfellet === 'svikt';
  const ER_SVARET = 'Endringsordre EO-1 er byggherrens svar på';
  return {
    tittel: svikt ? 'Manglende armeringstegninger i akse D' : 'Omlegging i akse D',
    formaal:
      '#3720 og #3728: kortene for forholdet, vederlaget og fristen når endringsordren er byggherrens eneste eller siste svar (EO-U49 punkt 15, 19, 21, 23 og 69).',
    spor: 'forhold',
    steg: [
      {
        handling: 'krav',
        spor: 'forhold',
        ...(svikt
          ? { hovedkategori: 'svikt', underkategori: 'medvirkning' }
          : { underkategori: 'irregulaer_endring' }),
        navn: 'K-g1',
        utdypning: svikt
          ? 'Armeringstegningene for akse D kom tre uker for sent.'
          : 'Byggherren har pålagt at ventilasjonen legges om i akse D.',
      },
      ...(avslag
        ? [
            {
              handling: 'brev',
              navn: 'D1',
              svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'avslaatt', varslet_i_tide: true }],
            },
          ]
        : []),
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ beskrivelse: 'Ekstra arbeid i akse D', belop: 180000 }],
        navn: 'K-v1',
      },
      fristkravet(1, 10),
      ...(medSvar
        ? [
            {
              handling: 'brev',
              navn: 'D2',
              svar: [
                {
                  spor: 'vederlag',
                  navn: 'S-v1',
                  varslet_i_tide: !innsigelse,
                  utdypninger: { P1: '120 timer er tilstrekkelig.' },
                  kravposter: [{ post: 'P1', vurdering: 'delvis', godkjent_belop: 140000 }],
                },
                {
                  spor: 'frist',
                  navn: 'S-f1',
                  varsel_i_tide: true,
                  spesifisering_i_tide: true,
                  hindring: true,
                  frister: [{ dager: innsigelse ? 10 : 5 }],
                  utdypning: 'Deler av arbeidet kan utføres uten at fristen flyttes.',
                },
              ],
            },
          ]
        : []),
    ],
    async iNettleseren({ te, bh, saksrute, ut }) {
      const vent = { timeout: 30_000 };
      await skjemaetForEndringsordren(bh, saksrute, /akse D/);
      if (svikt) await bh.getByRole('radio', { name: 'Nei' }).check();
      await bh.getByRole('button', { name: 'Fyll ut V1' }).click();
      await bh.getByRole('textbox', { name: /^Beløp/ }).fill('180000');
      await bh.getByRole('button', { name: 'Ferdig' }).first().click();
      // Posten om dagene partene er enige om, er fylt ut.
      if (!innsigelse) {
        await bh.getByRole('button', { name: 'Fyll ut F1' }).click();
        await bh.getByLabel(/^Antall dager fristen forlenges/).first().fill('10');
        await bh.getByRole('button', { name: 'Ferdig' }).first().click();
      }
      await sendEndringsordren(bh, `${ut}/eo-svar`);

      const ventet = {
        forhold: svikt ? 'Endringsordre EO-1 omfatter saken.' : `${ER_SVARET} påberopelsen.`,
        vederlag: `${ER_SVARET} kravet.`,
        frist: `${ER_SVARET} kravet.`,
      };
      for (const [hvem, side] of [['te', te], ['bh', bh]] as const)
        for (const width of [1440, 390])
          for (const [spor, setningen] of Object.entries(ventet)) {
            await side.setViewportSize({ width, height: width === 390 ? 844 : 900 });
            await side.goto(`${saksrute.split('?')[0]}?spor=${spor}`);
            const kortet = side.getByRole('region', {
              name: spor === 'forhold' ? 'Påberopelsen og svaret' : 'Kravet og svaret',
            });
            await kortet.getByText(/Endringsordre\sEO-1 (er byggherrens svar|omfatter saken)/).waitFor(vent);
            if (spor === 'forhold') {
              const fold = side.getByRole('button', { name: /^Tilknyttede krav/ });
              if ((await fold.getAttribute('aria-expanded')) !== 'true') await fold.click(vent);
            }
            if (width === 390 && spor === 'frist') {
              const rad = side.getByRole('button', { name: /^(Les|Lukk) brevet: brev \d,/i }).first();
              if ((await rad.getAttribute('aria-expanded')) !== 'true') await rad.click(vent);
            }
            const tekst = (await side.locator('main').innerText()).replace(/\s+/g, ' ');
            const iKortet = (await kortet.innerText()).replace(/\s+/g, ' ');
            if (!iKortet.includes(setningen)) throw new Error(`Mangler «${setningen}» i kortet for ${hvem}`);
            if ((spor === 'forhold' ? avslag : medSvar) && !/Tidligere svar i brev \d/.test(iKortet)) throw new Error(`Mangler det tidligere svaret i kortet ved ${spor}`);
            for (const feil of ['gjeldende svar', 'ikke svart', 'Svar ikke registrert', 'skal svare uten ugrunnet'])
              if (tekst.includes(feil)) throw new Error(`«${feil}» står for ${hvem} ved ${spor}`);
            const bredde = await side.evaluate(() => document.documentElement.scrollWidth);
            if (bredde > width) throw new Error(`${spor} ruller vannrett på ${width} px: ${bredde}`);
            await side.screenshot({
              path: `${ut}/eo-svar-${tilfellet}-${spor}-${hvem}-${width}.png`,
              fullPage: true,
            });
            if (width === 1440 && hvem === 'te') await kontrollerAxe(side, `endringsordren som svar: ${spor}`);
          }
      await te.getByRole('link', { name: 'EO-1', exact: true }).first().click(vent);
      await te.locator('#knyttet-overskrift', { hasText: 'Sakene endringsordren omfatter' }).waitFor(vent);
    },
  };
}
