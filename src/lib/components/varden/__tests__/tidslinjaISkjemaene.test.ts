/**
 * Tidslinja ved siden av skjemaene (U-10 til U-14 i BF-52, #3363), med kjernen i minnet: hvilke
 * datoer som står, hva de heter, kortingen og fristene.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import type { Journalrad } from '#kjerne/typer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { sakenNaa } from '#lib/kjernesak/kontekst.svelte.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import Forholdssvar from '#lib/components/varden/Forholdssvar.svelte';
import Korrigering from '#lib/components/varden/Korrigering.svelte';
import Kunnskapsdato from '#lib/components/varden/Kunnskapsdato.svelte';
import Retting from '#lib/components/varden/Retting.svelte';
import Fristkrav from '#lib/components/varden/Fristkrav.svelte';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';
import Skjematidslinje from '#lib/components/varden/Skjematidslinje.svelte';
import Vederlagskrav from '#lib/components/varden/Vederlagskrav.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import { fristlinjeneIKravet } from '#lib/components/varden/fristoversikt.ts';
import { datoopplysningene } from '#lib/components/varden/lesing.ts';
import { tidslinjelinjene } from '#lib/components/varden/tidslinjelinjene.ts';
import { lagtTil, saken, varslet } from './skjemasak.ts';
import { utkastgrensen } from './utkastgrensen.ts';

afterEach(cleanup);

const KRAVET = {
  vederlag: {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ beskrivelse: 'Pumping', oppgjoersform: 'tilbud', beloep: 100_000 }],
    },
  },
  frist: {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
  },
} as const;
const forhold = (journal: Journalrad[]) => utledJournal(journal, KJERNE).spor;

/** Påberopelsen sendt 2. oktober og lagt til, med datoen 29. september. */
const paaberopt = (hovedkategori: 'svikt' | 'endring') =>
  lagtTil(
    [opprettet],
    {
      type: 'krav',
      spor: 'forhold',
      innhold:
        hovedkategori === 'svikt'
          ? { hovedkategori, underkategori: 'grunnforhold', klar_over_forholdet: '2026-09-29' }
          : { hovedkategori, underkategori: 'irregulaer_endring', paalegg_mottatt: '2026-09-29' },
    },
    '2026-10-02'
  );
const korrigert = (journal: Journalrad[], felt: 'paalegg_mottatt' | 'klar_over_forholdet') =>
  skrevet(journal, 'TE', {
    type: 'korrigering',
    gjelder: forhold(journal).forhold.gjeldendeKrav!.id,
    [felt]: '2026-09-24',
  });
const rettet = (journal: Journalrad[], gjelder: string, dato: string) =>
  skrevet(journal, 'TE', { type: 'retting', gjelder, dato });

const HJEMMEL = { frist: '33.4', vederlag: '34.1.2' } as const;
/** Kravet og et varsel etter det, der datoene er korrigert og rettet. */
function medRettinger(spor: 'vederlag' | 'frist') {
  let journal = varslet(paaberopt('svikt'), HJEMMEL[spor], '2026-10-06');
  journal = lagtTil(journal, KRAVET[spor], '2026-10-08');
  journal = korrigert(journal, 'klar_over_forholdet');
  return rettet(journal, forhold(journal)[spor].varsler[HJEMMEL[spor]]!.id, '2026-10-05');
}

const tidslinja = () => screen.getByRole('region', { name: 'Tidslinje' });
const oppfoeringene = () =>
  [...tidslinja().querySelectorAll('.rad')].map((r) => r.textContent!.replace(/\s+/g, ' ').trim());

type Skjema = typeof Fristsvar;
async function skjemaet(
  skjema: unknown,
  journal: Journalrad[],
  part: 'TE' | 'BH',
  svaretSendt: string | null = null,
  gjelder?: string
) {
  const kjernesak = await saken(journal, part);
  render(
    skjema as Skjema,
    {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
      onregistrert: () => {},
      gjelder,
      lagtTil: svaretSendt
        ? {
            type: 'e_post',
            sendemaate: null,
            dato: svaretSendt,
            vedlegg: [],
            beskrivelse: 'Svar til totalentreprenøren',
          }
        : null,
    } as never
  );
}

describe('hver dato i en tabell i skjemaet står også i tidslinja (aksepten i #3363, G-10 i BF-52)', () => {
  const DATO = /\d{1,2}\. \p{L}+ \d{4}/gu;
  const iTabellene = () =>
    [...document.querySelectorAll('.datorader dd:not(.kilde):not(.sum)')].flatMap(
      (d) => d.textContent!.match(DATO) ?? []
    );
  const iTidslinja = () =>
    [...tidslinja().querySelectorAll('.naar')].map((d) => d.textContent!.trim());

  it.each([
    [
      'svaret på påberopelsen',
      Forholdssvar,
      'BH',
      korrigert(paaberopt('endring'), 'paalegg_mottatt'),
    ],
    ['svaret på vederlagskravet', Vederlagssvar, 'BH', medRettinger('vederlag')],
    ['svaret på fristkravet', Fristsvar, 'BH', medRettinger('frist')],
    ['fristkravet', Fristkrav, 'TE', medRettinger('frist')],
    [
      'det første fristkravet',
      Fristkrav,
      'TE',
      korrigert(paaberopt('svikt'), 'klar_over_forholdet'),
    ],
    [
      'det første vederlagskravet',
      Vederlagskrav,
      'TE',
      korrigert(paaberopt('svikt'), 'klar_over_forholdet'),
    ],
  ] as const)('i %s', async (_, skjema, part, journal) => {
    await skjemaet(skjema, journal, part);
    expect(iTabellene().length).toBeGreaterThan(1);
    expect(iTidslinja()).toEqual(expect.arrayContaining(iTabellene()));
  });

  it.each([
    ['påberopelsen', Forholdssvar, korrigert(paaberopt('endring'), 'paalegg_mottatt')],
    ['vederlagskravet', Vederlagssvar, medRettinger('vederlag')],
    ['fristkravet', Fristsvar, medRettinger('frist')],
  ] as const)('i et svar på %s lagt til, der saken leses den dagen', async (_, skjema, journal) => {
    await skjemaet(skjema, journal, 'BH', '2026-10-10');
    expect(iTabellene()).toContain('29. september 2026');
    expect(iTidslinja()).toEqual(expect.arrayContaining(iTabellene()));
    expect(iTidslinja()).not.toContain('24. september 2026');
    expect(oppfoeringene().at(-1)).toBe(
      '10. oktober 2026 Svaret ble sendt I dokumentet du legger til'
    );
  });
});

describe('skjemaene for et brev med én dato (#3363)', () => {
  const skriv = (verdi: string) =>
    fireEvent.input(screen.getByLabelText(/^Ny dato|^Når ble/), { target: { value: verdi } });
  const SENDES = expect.stringMatching(/ Brevet sendes I dag når du sender$/);
  const sisteOpplysning = (journal: Journalrad[]) =>
    datoopplysningene(utledJournal(journal, KJERNE)).at(-1)!.id;

  it('korrigeringen viser datoene i forholdet, og den nye datoen ved siden av den som gjelder (U-10, U-12)', async () => {
    const journal = medRettinger('frist');
    await skjemaet(Korrigering, journal, 'TE', null, sisteOpplysning(journal));
    const foer = oppfoeringene();
    expect(foer).toEqual([
      expect.stringMatching(/^24\. september 2026 Klar over forholdet Oppgitt i brev 1\. I /),
      expect.stringMatching(/^2\. oktober 2026 Påberopelse av forholdet /),
      expect.stringMatching(/ Korrigering av datoen totalentreprenøren ble klar over forholdet /),
      SENDES,
    ]);
    await skriv('2026-09-26');
    expect(oppfoeringene()).toEqual([
      foer[0],
      '26. september 2026 Klar over forholdet Den nye datoen i brevet',
      ...foer.slice(1),
    ]);
  });

  it('korrigeringen av datoen pålegget ble mottatt, bruker navnet på den datoen', async () => {
    const journal = paaberopt('endring');
    await skjemaet(Korrigering, journal, 'TE', null, sisteOpplysning(journal));
    await skriv('2026-09-26');
    expect(oppfoeringene()[0]).toBe('26. september 2026 Pålegget mottatt Den nye datoen i brevet');
  });

  it('rettingen viser også påberopelsen og kravet, og varselet med datoen som gjelder (U-10–U-12)', async () => {
    const journal = medRettinger('frist');
    const varselet = forhold(journal).frist.varsler['33.4']!.id;
    await skjemaet(Retting, journal, 'TE', null, varselet);
    await skriv('2026-10-07');
    expect(oppfoeringene()).toEqual([
      expect.stringMatching(/^24\. september 2026 Klar over forholdet /),
      expect.stringMatching(/^2\. oktober 2026 Påberopelse av forholdet /),
      '5. oktober 2026 Varsel om fristforlengelse Datoen er rettet i brev 2. Før sto det 6. oktober 2026',
      '7. oktober 2026 Varselet sendt Den nye datoen i brevet',
      expect.stringMatching(/^8\. oktober 2026 Krav om fristforlengelse /),
      expect.stringMatching(/ Korrigering av datoen /),
      expect.stringMatching(/ Retting av datoen for varselet /),
      SENDES,
    ]);
  });

  it('kravet rettingen gjelder, står når tidslinja er kortet ned, også når det verken er det første eller det siste (U-13)', async () => {
    const dager = ['08', '09', '10', '11', '12', '13', '14', '15'];
    const journal = dager.reduce(
      (j, d) => lagtTil(j, KRAVET.frist, `2026-10-${d}`),
      varslet(paaberopt('svikt'), '33.4', '2026-10-06')
    );
    const kravet = forhold(journal).frist.krav[3]!.id;
    await skjemaet(Retting, journal, 'TE', null, kravet);
    expect(tidslinja()).toHaveTextContent('7 av 12 oppføringer');
    expect(oppfoeringene().join()).toContain('11. oktober 2026 Krav om fristforlengelse');
    expect(oppfoeringene().join()).not.toContain('10. oktober 2026');
  });

  it('datoen etter punkt 34.1.3 står med navnet sitt, sammen med forholdet og varselet (U-10)', async () => {
    const journal = lagtTil(
      paaberopt('svikt'),
      { type: 'varsel', varsler: [{ hjemmel: '34.1.3' }] },
      '2026-10-06'
    );
    const [rad] = utledJournal(journal, KJERNE).journal.slice(-1);
    const varselet = (rad as { dokument: { utsagn: { id: string }[] } }).dokument.utsagn[0]!.id;
    await skjemaet(Kunnskapsdato, journal, 'TE', null, varselet);
    await skriv('2026-10-04');
    expect(oppfoeringene()).toEqual([
      expect.stringMatching(/^29\. september 2026 Klar over forholdet /),
      expect.stringMatching(/^2\. oktober 2026 Påberopelse av forholdet /),
      '4. oktober 2026 Klar over utgiftene ved produktivitetstap Den nye datoen i brevet',
      expect.stringMatching(/^6\. oktober 2026 Varsel /),
      SENDES,
    ]);
  });
});

describe('oppføringene i tidslinja', () => {
  it('registrert korrespondanse har ikke brevnummer, og brevet etter den har nummeret i saken, ikke versjonen i journalen (LV-U44, LV-U45)', () => {
    const u = utledJournal(korrigert(paaberopt('svikt'), 'klar_over_forholdet'), KJERNE);
    const [, lagt, brevet] = tidslinjelinjene(sakenNaa(u), 'forhold');
    expect(lagt!.kilde).toMatch(/^Sendt ifølge totalentreprenøren\. Lagt til /);
    expect(brevet!.kilde).toMatch(/^Brev 1 sendt av totalentreprenøren kl\.\u00a0\d\d\.\d\d$/);
  });

  it('et trekk står med hva det gjør, ikke tittelen i brevet (prototypen grunnlagsoversikt.html, oppdragsgiver 06.11)', () => {
    const trukket = skrevet(paaberopt('svikt'), 'TE', { type: 'trekk', spor: 'forhold' });
    const linjer = tidslinjelinjene(sakenNaa(utledJournal(trukket, KJERNE)), 'forhold');
    expect(linjer.at(-1)!.hva).toBe('Trekk av påberopelsen');
  });

  it('viser påberopelsen, varselet med navnet sitt og kravet, og hver dato én gang med det som sto før (U-10–U-12)', async () => {
    await skjemaet(Fristsvar, medRettinger('frist'), 'BH');
    const rader = oppfoeringene();
    expect(rader).toEqual([
      '24. september 2026 Klar over forholdet Oppgitt i brev 1. I totalentreprenørens e-post av 2. oktober 2026 sto det 29. september 2026',
      expect.stringMatching(/^2\. oktober 2026 Påberopelse av forholdet Sendt ifølge /),
      '5. oktober 2026 Varsel om fristforlengelse Datoen er rettet i brev 2. Før sto det 6. oktober 2026',
      expect.stringMatching(/^8\. oktober 2026 Krav om fristforlengelse Sendt ifølge /),
      expect.stringMatching(
        /^16\. oktober 2026 Korrigering av datoen totalentreprenøren ble klar over forholdet Brev 1 sendt av totalentreprenøren kl\./
      ),
      expect.stringMatching(
        /^16\. oktober 2026 Retting av datoen for varselet Brev 2 sendt av totalentreprenøren kl\./
      ),
      expect.stringMatching(/ Svaret sendes I dag når du sender$/),
    ]);
  });

  it('et krav og en påberopelse som også er et varsel, sier det på linja under (U-11)', async () => {
    await skjemaet(Fristsvar, lagtTil(paaberopt('endring'), KRAVET.frist, '2026-10-05'), 'BH');
    expect(oppfoeringene().slice(1, 3)).toEqual([
      expect.stringMatching(/ Påberopelse av forholdet Med varsel om irregulær endring /),
      expect.stringMatching(/ Krav om fristforlengelse Med varsel om fristforlengelse /),
    ]);
  });

  it('et brev som bare gjelder det andre kravet, står ikke (U-10)', async () => {
    const journal = lagtTil(medRettinger('frist'), KRAVET.vederlag, '2026-10-09');
    await skjemaet(Fristsvar, journal, 'BH');
    expect(oppfoeringene().join()).not.toContain('Krav om vederlagsjustering');
    cleanup();
    await skjemaet(Vederlagssvar, journal, 'BH');
    expect(oppfoeringene().join()).toContain('Krav om vederlagsjustering');
    expect(oppfoeringene().join()).not.toContain('fristforlengelse');
  });

  it('et brev som retter datoen for et krav, heter etter rettingen og ikke etter sendedatoen (U-11)', () => {
    const journal = lagtTil(paaberopt('svikt'), KRAVET.frist, '2026-10-08');
    const [krav] = forhold(journal).frist.krav;
    const u = utledJournal(rettet(journal, krav!.id, '2026-10-05'), KJERNE);
    expect(tidslinjelinjene(sakenNaa(u), 'frist').at(-1)?.hva).toBe('Retting av datoen for kravet');
  });

  it('et krav som er trukket, står med brevet det ble trukket i (U-12)', () => {
    const trukket = skrevet(lagtTil(paaberopt('svikt'), KRAVET.frist, '2026-10-05'), 'TE', {
      type: 'trekk',
      spor: 'frist',
    });
    const linjer = tidslinjelinjene(sakenNaa(utledJournal(trukket, KJERNE)), 'frist');
    expect(linjer.find((l) => l.hva === 'Krav om fristforlengelse')?.tillegg).toEqual([
      'Med varsel om fristforlengelse',
      'Trukket i brev 1',
    ]);
  });

  it('retter totalentreprenøren datoen for ett av to varsler i samme brev, står brevet med begge datoene (G-10)', () => {
    const journal = lagtTil(
      paaberopt('svikt'),
      { type: 'varsel', varsler: [{ hjemmel: '34.3.3' }, { hjemmel: '34.4' }] },
      '2026-10-06'
    );
    const [, varsel] = forhold(journal).vederlag.kravpostvarsler;
    const u = utledJournal(rettet(journal, varsel!.id, '2026-10-05'), KJERNE);
    const linjer = tidslinjelinjene(sakenNaa(u), 'vederlag').filter((l) =>
      l.hva.startsWith('Varsel')
    );
    expect(linjer.map((l) => l.naar)).toEqual(['2026-10-05', '2026-10-06']);
  });
});

describe('tidslinja i en sak med mange brev (U-13)', () => {
  const krav = (navn: string, dager: number): Handling => ({
    handling: 'krav',
    spor: 'frist',
    navn,
    frister: [{ frist_id: 1, dager }],
    utdypning: 'Pelingen tar lengre tid.',
  });
  const svar = (navn: string, dager: number): Handling => ({
    handling: 'brev',
    navn,
    svar: [
      {
        spor: 'frist',
        navn: `S-${navn}`,
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
        frister: [{ dager }],
        akseptfrist: '2027-01-15',
        utdypning: 'Byggherren regner med færre dager.',
      },
    ],
  });
  async function utledningen(runder: number) {
    const steg: Handling[] = [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
        utdypning: 'Grunnen er leire der rapporten viste fjell.',
      },
      { handling: 'varsel', spor: 'frist', navn: 'V-f1' },
      ...Array.from({ length: runder }, (_, i) => [
        krav(`K-f${i + 1}`, 10 + i),
        svar(`B${i + 1}`, 4),
      ]).flat(),
    ];
    const k = await kjoer(
      { id: 'mange-brev', rader: [], start: null, steg, kontroller: [] },
      minnebane({ sakstittel: 'Peleplanen' })
    );
    return k.utledning();
  }
  const vis = async (runder: number) => {
    const u = await utledningen(runder);
    render(Skjematidslinje, { u, spor: 'frist', utfylt: [] });
  };
  /** Kravene, svarene og akseptfristen i panelet. */
  const antall = () => oppfoeringene().filter((r) => !/Akseptfrist/.test(r)).length;

  it('med ti oppføringer eller færre står alle', async () => {
    await vis(3);
    expect(antall()).toBe(9);
    expect(screen.queryByRole('button', { name: /^Vis alle/ })).toBeNull();
    expect(tidslinja()).toHaveTextContent('9 oppføringer');
  });

  it('med flere enn ti står datoene, varselet, påberopelsen, det første og siste kravet og det siste svaret, og «Vis alle» viser resten', async () => {
    await vis(5);
    expect(tidslinja()).toHaveTextContent('6 av 13 oppføringer');
    expect(oppfoeringene().slice(0, 6)).toEqual([
      expect.stringMatching(/ Klar over forholdet /),
      expect.stringMatching(/ Påberopelse av forholdet /),
      expect.stringMatching(/ Varsel om fristforlengelse /),
      expect.stringMatching(/ Krav om fristforlengelse Brev 3 /),
      expect.stringMatching(/ Krav om fristforlengelse Brev 11 /),
      expect.stringMatching(/ Svar på kravet om fristforlengelse Brev 12 /),
    ]);
    await fireEvent.click(screen.getByRole('button', { name: 'Vis alle 13' }));
    expect(antall()).toBe(13);
    expect(tidslinja()).toHaveTextContent('13 oppføringer');
    await fireEvent.click(screen.getByRole('button', { name: 'Vis færre' }));
    expect(antall()).toBe(6);
  });

  it('akseptfristen i det siste svaret står under «Fristene i kontrakten», også når tidslinja er kortet ned (U-14)', async () => {
    await vis(5);
    const gruppen = screen.getByRole('list', { name: 'Fristene i kontrakten' });
    expect(gruppen.textContent!.replace(/\s+/g, ' ').trim()).toBe(
      '15. januar 2027 Akseptfrist for byggherrens svar Svaret i brev 12'
    );
  });
});

describe('fristene i kravet i byggherrens skjema (U-14)', () => {
  const krav = (journal: Journalrad[]) => forhold(journal).frist.gjeldendeKrav!;
  const journal = skrevet(
    paaberopt('svikt'),
    'TE',
    {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ frist_id: 1, dager: 10 }] },
      utdypning: 'Pelingen tar lengre tid.',
    },
    new Map(),
    [{ fristId: 1, nummer: '1', navn: 'Overtakelse' }]
  );
  const tabell = (gjeldende: string | null) => ({
    datoer: [
      {
        fristId: 1,
        dato: '2027-08-16',
        gjeldende,
        dagmulktbelagt: true,
        forlengelserIAndreSaker: [],
      },
    ],
  });

  it('fristen som gjelder står som dato, og det som er krevd på linja under', () => {
    expect(fristlinjeneIKravet(krav(journal), tabell('2027-08-26'))).toMatchObject([
      {
        naar: '2027-08-26',
        hva: '1 Overtakelse',
        kilde: 'krevd forlenget 10 dager, til 5. september 2027',
      },
    ]);
  });

  it('en frist der datoen som gjelder er ukjent, og en frist som ikke er registrert, står ikke', () => {
    expect(fristlinjeneIKravet(krav(journal), tabell(null))).toEqual([]);
    const uregistrert = lagtTil(paaberopt('svikt'), KRAVET.frist, '2026-10-05');
    expect(fristlinjeneIKravet(krav(uregistrert), tabell('2027-08-26'))).toEqual([]);
  });
});
