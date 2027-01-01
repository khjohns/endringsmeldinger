/**
 * Siden for fristforlengelsen etter BF-45 (#1927). Sakene kjøres gjennom kjernen i minnet med
 * testklienten, så utledningen og brevene er kjernens. Forventningene har kildene i bestillingen
 * BF-45 (U-2–U-13, D-1–D-3, D-9, D-10, D-12) og vedtakene de viser til: MM-U50 for dagene som i
 * brevet, VS-U169 for dagene, VS-U20 for varselet som gjelder alle fristene, KA-U80 og
 * OV-U42 og LV-U85 punkt 11 for hindringen og avslaget av én frist, KA-U77 for gjeldende frist, GR-U34 for forbeholdet
 * og FO-U1 og OV-U2 for forseringen.
 */

import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { datoVedFristkrav } from '#kjerne/utledning/visning.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import type { Avsnitt, Part } from '#kjerne/typer.ts';
import Gjeldendefrist from '#lib/components/varden/Gjeldendefrist.svelte';
import Fristoversikt from '#lib/components/varden/Fristoversikt.svelte';
import { maalestokken } from '#lib/components/varden/Maalrad.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medFristvarsel,
  medGrunnlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import {
  gjeldendeFrist,
  kravetOgSvaretIFristen,
  type DagerUtenforDatoen,
  type GjeldendeFrist,
} from '#lib/components/varden/fristoversikt.ts';
import { brevene, type Fristtabellen } from '#lib/components/varden/lesing.ts';
import { FRISTEN, HANDLINGENE } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

/** `getByText` normaliserer teksten på siden, ikke den den leter etter, og hardt mellomrom blir vanlig (#2049). */
const utenHardeMellomrom = (t: string) => t.replaceAll('\u00a0', ' ');

/** Stegene i startjournalen for BF-45 (G-8): tre frister, tre alternativer og avslaget for én frist. */
const BF45 = JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-45.json', 'utf8')) as {
  steg: Handling[];
};

async function spill(steg: Handling[]) {
  const forloep: Forloep = { id: 'fristsiden', rader: [], start: null, steg, kontroller: [] };
  const valg = { klokke: testklokke(START) };
  const bane = minnebane({ sakstittel: 'Pelingen' });
  const resultat = await kjoer(forloep, bane, { valg });
  return { resultat, bane };
}

async function utledning(steg: Handling[]) {
  return (await spill(steg)).resultat.utledning();
}

/** Fristtabellen med datoene, en forlengelse i en annen sak og en i saken selv (KA-U77). */
const TABELLEN: Fristtabellen = {
  datoer: [
    {
      fristId: 1,
      sakId: 'denne',
      dato: '2027-08-16',
      dagmulktbelagt: true,
      forlengelser: [
        { sakId: 'annen', sakskode: { kode: 'eo', loepenummer: 9 }, dager: 10, gjelder: [] },
        { sakId: 'denne', sakskode: { kode: 'koe', loepenummer: 17 }, dager: 14, gjelder: [] },
      ],
      // Lesepunktet regner datoen med kjernen, og listen, uten dagene i saken selv. Utvalget prøves
      // i `kjerne/tester/fristtabell.test.ts` og gjennom lesepunktet i `Fristkrav.test.ts`.
      gjeldende: '2027-08-26',
      forlengelserIAndreSaker: [
        { sakId: 'annen', sakskode: { kode: 'eo', loepenummer: 9 }, dager: 10, gjelder: [] },
      ],
      utenforDatoenIAndreSaker: [],
    },
    {
      fristId: 2,
      sakId: 'denne',
      dato: '2027-06-01',
      dagmulktbelagt: false,
      forlengelser: [],
      gjeldende: '2027-06-01',
      forlengelserIAndreSaker: [],
      utenforDatoenIAndreSaker: [],
    },
  ],
  sakslenke: (id) => `/p/${id}`,
};

/** Siden for fristen, med brevet `vist` åpent: bare brevet som vises, står med innholdet (#2560). */
async function vis(steg: Handling[], vist?: (u: Utledning) => string) {
  const u = await utledning(steg);
  render(Fristoversikt, {
    u,
    betegnelser: { forhold: null, vederlag: null, frist: null },
    fristtabell: TABELLEN,
    onles: () => {},
    vist: vist?.(u) ?? null,
  });
  return u;
}

describe('Kravet og svaret i fristen, lest av kjernen (BF-45)', () => {
  it('standpunktene for hele kravet står én gang, og hver frist har dagene byggherren sendte (U-3, U-4, D-1, D-2, OV-U32, KA-U78)', async () => {
    const u = await utledning(BF45.steg);
    const k = kravetOgSvaretIFristen(u, brevene(u))!;
    expect(k.frister.map((f) => [f.nummer, f.navn, f.fristId, f.krevd])).toEqual([
      ['3', 'Mekanisk ferdigstillelse', 2, 25],
      ['2', 'Overtakelse', 1, 20],
      ['8', 'Overtakelse av utomhusarbeider', null, 20],
    ]);
    expect(k.felles.standpunkter.map((l) => l.standpunkt.art)).toEqual([
      'rettidighet',
      'hindring',
      'spesifisering',
    ]);
    expect(k.frister.map((f) => f.dager!.alternativer.map((a) => [a.ved, a.dager]))).toEqual([
      [
        ['tap', 0],
        ['begrensning', 0],
        ['ellers', 0],
      ],
      [
        ['tap', 0],
        ['begrensning', 8],
        ['ellers', 14],
      ],
      [
        ['tap', 0],
        ['begrensning', 8],
        ['ellers', 14],
      ],
    ]);
    for (const f of k.frister)
      expect(f.dager!.innsigelser).toMatchObject([
        { art: 'rettidighet', hjemmel: '33.4' },
        { art: 'spesifisering', hjemmel: '33.6.1' },
      ]);
    expect(k.forbehold).toBe(true);
  });

  it('viser unntaket og bare dagene som gjelder hver enkelt frist (VS-U163, VS-U169)', () => {
    const journal = skrevet(medGrunnlag, 'TE', {
      type: 'krav',
      spor: 'frist',
      utdypning: 'Pelingen tar to uker lenger.',
      innhold: {
        frister: [
          { navn: 'Overtakelse', dager: 14 },
          { navn: 'Delfrist', dager: 5 },
        ],
      },
    });
    const { spor } = utledJournal(journal, KJERNE);
    const krav = spor.frist.gjeldendeKrav!;
    const vurderinger = {
      frist_varsel_ok: false,
      spesifisert_krav_ok: false,
      vilkar_oppfylt: true,
      frister: [
        { dager: 14, hvis_tapt: 4, dager_maatte_forstaa: 8 },
        { dager: 5, gjelder_ikke: ['33.4', '33.6.1'] },
      ],
    };
    const resultat = regnUtSvar(
      'frist',
      vurderinger,
      { krav, paaberopelse: spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    const u = utledJournal(
      skrevet(journal, 'BH', {
        type: 'brev',
        svar: [
          {
            spor: 'frist',
            gjelder: krav.id,
            vurderinger,
            resultat,
            regelversjon: KJERNE.regler.versjon,
          },
        ],
      }),
      KJERNE
    );
    const k = kravetOgSvaretIFristen(u, brevene(u))!;
    expect(k.frister.map((f) => f.gjelderIkke)).toEqual([[], ['33.4', '33.6.1']]);
    expect(k.frister.map((f) => f.dager!.alternativer.map((a) => a.dager))).toEqual([
      [4, 8, 14],
      [5],
    ]);
    render(Fristoversikt, {
      u,
      betegnelser: { forhold: null, vederlag: null, frist: null },
      fristtabell: TABELLEN,
      onles: () => {},
      vist: null,
    });
    expect(screen.queryByRole('region', { name: FRISTEN.forAlle })).toBeNull();
    const delfrist = screen.getByRole('region', { name: 'Delfrist' });
    expect(delfrist).toHaveTextContent('Innsigelsen etter punkt 33.4 gjelder ikke denne fristen.');
    expect(delfrist).toHaveTextContent(
      'Innsigelsen etter punkt 33.6.1 gjelder ikke denne fristen.'
    );
    expect(delfrist).not.toHaveTextContent('Hvis innsigelsen');
  });

  it('hindringen har vilkåret fra svaret og avslaget har begrunnelsen fra brevet (U-3, U-13, D-3, KA-U80, KA-U84)', async () => {
    const u = await utledning(BF45.steg);
    const k = kravetOgSvaretIFristen(u, brevene(u))!;
    expect(k.felles.standpunkter.map((s) => s.vilkaar?.vilkaar.map((i) => i.art))).toEqual([
      undefined,
      ['varsel'],
      ['varsel'],
    ]);
    expect(k.felles.standpunkter[1]?.vilkaar?.vilkaar).toMatchObject([
      { art: 'varsel', hjemmel: '33.4' },
    ]);
    expect(k.frister.map((f) => f.avslag)).toEqual([
      {
        begrunnelse: 'Fremdriften for mekanisk ferdigstillelse er ikke hindret av forholdet.',
      },
      null,
      null,
    ]);
  });

  it('begrunnelsen for avslaget av fristen leses også av rutene i et svar i blankettform (#3165, BL-5)', async () => {
    const u = await utledning(BF45.steg);
    const [avslaatt, annen] = kravetOgSvaretIFristen(u, brevene(u))!.frister;
    const oppbygning = {
      art: 'blankett',
      ruter: [
        {
          art: 'utdypning',
          ledetekst: 'Byggherrens begrunnelse',
          tekster: [
            {
              noekkel: annen!.id,
              navn: annen!.navn,
              tekst: 'Grunnen til dagene i en annen frist.',
            },
            { noekkel: avslaatt!.id, navn: avslaatt!.navn, tekst: 'Grunnen til avslaget.' },
          ],
        },
      ],
    } satisfies Avsnitt['oppbygning'];
    const alle = brevene(u).map((b) =>
      b.avsender === 'BH' && b.art === 'svar'
        ? { ...b, avsnitt: [{ gjelder: 'svar', punkt: 'frister', laast: '', oppbygning }] }
        : b
    );
    const [lest] = kravetOgSvaretIFristen(u, alle)!.frister;
    expect(lest?.avslag?.begrunnelse).toBe('Grunnen til avslaget.');
  });

  it.each([
    ['avslått', { resultat: 'avslaatt', varslet_i_tide: true }, 'avslaatt'],
    ['prekludert', { resultat: 'godkjent', varslet_i_tide: false }, 'prekludert'],
  ])(
    'med forholdet %s står vilkåret ved hindringen (LV-U85 punkt 11, U-3, D-3)',
    async (_n, forhold, grunn) => {
      const steg: Handling[] = [
        { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
        { handling: 'krav', spor: 'frist', frister: [{ frist_id: 2, dager: 20 }], navn: 'K-f1' },
        {
          handling: 'brev',
          navn: 'D3',
          svar: [
            { spor: 'forhold', navn: 'S-g1', ...forhold },
            {
              spor: 'frist',
              navn: 'S-f1',
              varsel_i_tide: true,
              hindring: true,
              spesifisering_i_tide: true,
              frister: [{ dager: 20 }],
            },
          ],
        },
      ] as Handling[];
      const u = await utledning(steg);
      const k = kravetOgSvaretIFristen(u, brevene(u))!;
      const punkter = k.felles.standpunkter;
      // Ingen tidligere innsigelse. Varselet og spesifiseringen er ikke meddelt i brevet (MM-U60 punkt 7).
      expect(punkter.map((p) => p.standpunkt.art)).toEqual(['hindring']);
      const hindringen = punkter.find((p) => p.standpunkt.art === 'hindring')!;
      expect(hindringen.vilkaar?.vilkaar).toEqual([
        expect.objectContaining({ art: 'grunn', grunn }),
      ]);
      expect(k.felles.grunner.map((g) => g.grunn)).toEqual([grunn]);
      await vis(steg);
      const alle = within(screen.getByRole('region', { name: FRISTEN.forAlle }));
      expect(alle.queryByText(/Ingen innsigelse|I tide/)).toBeNull();
      const linjen = alle.getByText('Lagt til grunn');
      expect(linjen.closest('dl')).toBeTruthy();
      expect(
        alle
          .getByText(utenHardeMellomrom(FRISTEN.vilkaar(hindringen.vilkaar!.vilkaar)))
          .closest('dd')
      ).toBe(linjen.closest('dd'));
    }
  );

  it('før svaret har fristene bare dagene i kravet', async () => {
    const u = await utledning(BF45.steg.slice(0, 3));
    const k = kravetOgSvaretIFristen(u, brevene(u))!;
    expect(k.svarbrev).toBeNull();
    expect(k.frister.map((f) => [f.krevd, f.dager])).toEqual([
      [25, null],
      [20, null],
      [20, null],
    ]);
  });
});

describe('Målestokken for dagene (U-2)', () => {
  it('skalaen slutter på neste runde trinn, så det største kravet ikke fyller målet, og trinnet ved enden står, som i prototypen', () => {
    const m = maalestokken(25, true);
    expect(m.trinn).toEqual([0, 10, 20, 30]);
    expect(m.andel(25)).toBe(`${(25 / 30) * 100}%`);
    expect(maalestokken(20, true).trinn).toEqual([0, 5, 10, 15, 20, 25]);
  });
});

describe('Gjeldende frist og ny frist (U-5, D-9, KA-U77)', () => {
  it('gjeldende frist er datoen fra lesepunktet, med endringsordrene i andre saker og ikke dagene i saken selv, og ny frist regnes fra den', () => {
    const g = gjeldendeFrist(1, TABELLEN);
    expect(g).toEqual({
      art: 'kjent',
      dato: '2027-08-26',
      iKontrakten: '2027-08-16',
      forlengelser: [{ sakId: 'annen', sakskode: { kode: 'eo', loepenummer: 9 }, dager: 10 }],
      utenfor: [],
    });
    expect(datoVedFristkrav(TABELLEN.datoer[0]!, 20)?.nyDato).toBe('2027-09-15');
    expect(datoVedFristkrav(TABELLEN.datoer[0]!, 0)?.nyDato).toBeNull();
  });

  it('gjeldende frist er ukjent når kjernen ikke kan regne datoen, fordi en annen sak den ikke forstår, kan ha forlenget fristen (MM-U2)', () => {
    const datoer = TABELLEN.datoer.map((d) => ({ ...d, gjeldende: null }));
    const ukjent = gjeldendeFrist(2, { ...TABELLEN, datoer });
    expect(ukjent).toEqual({ art: 'ukjent', iKontrakten: '2027-06-01', utenfor: [] });
    expect(datoVedFristkrav(datoer[1]!, 20)).toBeNull();
  });

  it('en frist som ikke er registrert, har ingen gjeldende frist (KA-U79)', () => {
    expect(gjeldendeFrist(null, TABELLEN)).toBeNull();
  });
});

describe('Dager som ikke står i en sendt endringsordre (EO-U77 punkt 2, FT-94)', () => {
  const dagene = (grunnlag: DagerUtenforDatoen['grunnlag'], loepenummer = 9) =>
    ({
      sakId: `koe-${loepenummer}`,
      sakskode: { kode: 'koe', loepenummer },
      dager: 5,
      grunnlag,
    }) as const;
  const visFristen = (g: GjeldendeFrist) =>
    render(Gjeldendefrist, { g, registrert: true, sakslenke: (id: string) => `/p/${id}` })
      .container.textContent!.replace(/\s+/g, ' ')
      .trim();
  const IKKE_MED = 'Fristen flyttes først når dagene står i en endringsordre som er sendt.';
  const uendret = (utenfor: readonly DagerUtenforDatoen[]): GjeldendeFrist => ({
    art: 'kjent',
    dato: '2027-08-16',
    iKontrakten: '2027-08-16',
    forlengelser: [],
    utenfor,
  });

  it.each([
    ['avtalt', 'Byggherren har godkjent 5 dager i sak KOE-9.'],
    [
      'avtalt_betinget',
      'Byggherren har bare godkjent 5 dager subsidiært i sak KOE-9, fordi forholdet ikke er godkjent.',
    ],
    ['godkjent', 'Byggherren har godkjent 5 dager i sak KOE-9.'],
    [
      'subsidiaert_til_forholdet',
      'Byggherren har bare godkjent 5 dager subsidiært i sak KOE-9, fordi forholdet ikke er godkjent.',
    ],
    [
      'subsidiaert_i_fristen',
      'Byggherren har bare godkjent 5 dager subsidiært i sak KOE-9, fordi kravet er avslått.',
    ],
  ] as const)('%s: datoen er den i kontrakten, og dagene står med grunnen og saken', (g, tekst) => {
    expect(visFristen(uendret([dagene(g)]))).toBe(
      `Fristen er 16. august 2027 etter kontrakten. ${tekst} ${IKKE_MED}`
    );
    expect(screen.getByRole('link', { name: 'KOE-9' })).toHaveAttribute('href', '/p/koe-9');
  });

  it('dager i to saker har én setning hver, og grunnen til at de ikke er med, står én gang', () => {
    expect(visFristen(uendret([dagene('avtalt'), dagene('godkjent', 11)]))).toBe(
      `Fristen er 16. august 2027 etter kontrakten. Byggherren har godkjent 5 dager i sak KOE-9. Byggherren har godkjent 5 dager i sak KOE-11. ${IKKE_MED}`
    );
  });

  it('to endringsordrer har én setning hver, med mellomrom mellom', () => {
    const eo = (loepenummer: number, dager: number) =>
      ({ sakId: `eo-${loepenummer}`, sakskode: { kode: 'eo', loepenummer }, dager }) as const;
    expect(
      visFristen({
        art: 'kjent',
        dato: '2027-08-31',
        iKontrakten: '2027-08-16',
        forlengelser: [eo(1, 10), eo(2, 5)],
        utenfor: [],
      })
    ).toBe(
      'Fristen er 31. august 2027 etter endringsordrene som er sendt. I kontrakten er fristen 16. august 2027. Endringsordre EO-1 forlenget fristen med 10 dager. Endringsordre EO-2 forlenget fristen med 5 dager.'
    );
  });

  it('to poster om fristen i samme endringsordre står som én sum', () => {
    const [overtakelsen] = TABELLEN.datoer;
    const post = overtakelsen!.forlengelserIAndreSaker[0]!;
    const g = gjeldendeFrist(1, {
      datoer: [{ ...overtakelsen!, forlengelserIAndreSaker: [post, { ...post, dager: 5 }] }],
    });
    expect(g?.art === 'kjent' && g.forlengelser.map((f) => [f.sakId, f.dager])).toEqual([
      ['annen', 15],
    ]);
  });

  it('dagene vises også når datoen er ukjent (MM-U2)', () => {
    const tekst = visFristen({
      art: 'ukjent',
      iKontrakten: '2027-08-16',
      utenfor: [dagene('godkjent')],
    });
    expect(tekst).toContain('Fristen er 16. august 2027 i kontrakten.');
    expect(tekst).toContain(`Byggherren har godkjent 5 dager i sak KOE-9. ${IKKE_MED}`);
  });
});

describe('Ny frist når endringsordren har svart på kravet (KA-U77, FT-96, #3687)', () => {
  /** Kravet på 20 dager i overtakelsesfristen, og endringsordre EO-9 med 10 dager for den. */
  async function visKravet(felles: boolean) {
    const u = await utledning(BF45.steg);
    const [overtakelsen, ...resten] = TABELLEN.datoer;
    const svaret = {
      ...overtakelsen!.forlengelserIAndreSaker[0]!,
      gjelder: [{ sakId: 'denne', art: 'svart', felles } as const],
    };
    render(Fristoversikt, {
      u,
      betegnelser: { forhold: null, vederlag: null, frist: null },
      fristtabell: {
        ...TABELLEN,
        datoer: [{ ...overtakelsen!, forlengelserIAndreSaker: [svaret] }, ...resten],
      },
      onles: () => {},
      vist: null,
    });
    return screen.getByRole('region', { name: /Frist 2\s+Overtakelse$/ });
  }

  it('fristen har dagene i endringsordren, og ny frist er regnet uten dem', async () => {
    const fristen = await visKravet(false);
    expect(fristen).toHaveTextContent('Fristen er 26. august 2027');
    expect(fristen).toHaveTextContent(
      'Endringsordren har alt gitt 10 dager for kravet i denne saken. De er ikke lagt til en gang til i de nye datoene.'
    );
    expect(fristen).toHaveTextContent('ny frist 5. september 2027');
  });

  it('dagene gjelder også et krav i en annen sak: ny frist vises ikke, og grunnen står', async () => {
    const fristen = await visKravet(true);
    expect(fristen).toHaveTextContent('Fristen er 26. august 2027');
    expect(fristen).toHaveTextContent(
      'Ny frist vises ikke, fordi dagene i endringsordren gjelder krav i flere saker.'
    );
    expect(fristen).not.toHaveTextContent(/ny frist \d/);
  });
});

describe('Siden for fristforlengelsen', () => {
  it('leveringen til Catenda står ved svaret med akseptfristen, og ved et brev som ikke er levert ennå, som i vederlaget (G-5, U-11 i BF-44, HF-U23 punkt 4, #3104)', async () => {
    const u = await utledning(BF45.steg);
    const svaret = u.spor.frist.gjeldendeSvar!.dokument;
    const kravet = u.spor.frist.gjeldendeKrav!.dokument;
    render(Fristoversikt, {
      u,
      betegnelser: { forhold: null, vederlag: null, frist: null },
      fristtabell: TABELLEN,
      onles: () => {},
      vist: svaret,
      levering: new Map([
        [svaret, { levert: new Date().toISOString(), stanset: false }],
        [kravet, { levert: null, stanset: false }],
      ]),
    });
    const [vedSvaret, ikkeLevert, ...flere] = [...document.querySelectorAll('.levering')];
    expect(flere).toEqual([]);
    expect(vedSvaret!.closest('li')?.textContent).toContain('Akseptfrist');
    expect(vedSvaret!.textContent).toMatch(/^Sendt kl\.\u00a0\d{2}\.\d{2}\. Levert til Catenda /u);
    expect(ikkeLevert!.closest('li')?.getAttribute('data-brev-id')).toBe(kravet);
    expect(ikkeLevert!.textContent).toMatch(/Ikke bekreftet levert til Catenda ennå\.$/);
  });

  it('den åpne raden har ikke dagene i kravet, og varselet uten dager sier det i tittelen; akseptfristen står ved svaret (U-1, U-8, U-11, #3106, #3109)', async () => {
    await vis(BF45.steg, (u) => u.spor.frist.gjeldendeKrav!.dokument);
    expect(screen.getByRole('heading', { name: 'Fristforlengelse', level: 2 })).toBeTruthy();
    const krav = document.querySelector('[aria-current="true"]')!;
    expect(krav.textContent).toContain('Krav om fristforlengelse');
    expect(krav.textContent).not.toMatch(/Frist \d+: \d+ dager/);
    // Akseptfristen står ved svaret også når raden er lukket (system.md, «Kompakte rader»).
    expect(
      screen.getByText(/^Akseptfrist \d+\. \p{L}+ 2026/u).closest('li')?.textContent
    ).toContain('Svar på krav om fristforlengelse');
    cleanup();
    await vis(BF45.steg, (u) => u.spor.frist.varsler['33.4']!.dokument);
    const varsel = document.querySelector('[aria-current="true"]')!;
    expect(varsel.querySelector('h4')?.textContent).toContain('Varsel om fristforlengelse');
    expect(varsel.textContent).not.toContain('Antall dager er ikke oppgitt');
    // Datoen TE ble klar over forholdet står ikke i tråden (oppdragsgiver 18.12 i #3108).
    expect(varsel.textContent).not.toContain('ble klar over forholdet');
  });

  it('et registrert brev står med datoen det kom i saken, og sendedatoen i linja under (svar 1 A i #1999, OV-U85)', async () => {
    await vis(BF45.steg);
    const rad = screen
      .getByRole('heading', { level: 4, name: /^Revidert fremdriftsplan, revisjon 4/ })
      .closest('li')!;
    // Korrespondanse uten nummer begynner datolinja med «Lagt til», og datoen står uten årstall
    // (system.md, «Brevtråden, versjon 2»).
    expect(rad.querySelector('.dato')?.textContent?.replace(/\s+/g, ' ').trim()).toMatch(
      /^Lagt til 1\. okt\. 2026 · av (totalentreprenøren|byggherren)$/
    );
    expect(rad.textContent).toContain('sendt 30. september 2026');
  });

  it('kortet har korte vilkår og standpunktlister under «For alle fristene» (BF-45 U-3, KA-U84) og beholder radene under «Per frist» (BF-45 U-4)', async () => {
    await vis(BF45.steg);
    const region = screen.getByRole('region', { name: 'Kravet og svaret' });
    const kort = within(region);
    expect(kort.getByText('Kravet i brev 3 og svaret i brev 4')).toBeTruthy();
    const alle = within(kort.getByRole('region', { name: FRISTEN.forAlle }));
    const hoved = alle.getByRole('heading', { level: 4, name: 'Byggherrens standpunkt' });
    expect(hoved.nextElementSibling?.tagName).toBe('DL');
    const varsel = within(hoved.nextElementSibling as HTMLElement);
    expect(
      varsel.getByText('Varselet etter pkt. 33.4, brev 2').nextElementSibling
    ).toHaveTextContent('For sent');
    const hindring = within(hoved.nextElementSibling as HTMLElement);
    expect(hindring.getByText('Hindringen').nextElementSibling).toHaveTextContent(
      'Hvis innsigelsen om at varselet etter punkt 33.4 kom for sent ikke fører frem'
    );
    expect(hindring.getByText('Hindringen').nextElementSibling).toHaveTextContent('Lagt til grunn');
    expect(
      hindring.getByText('Fremdriften er hindret, og hindringen skyldes forholdet')
    ).toBeVisible();
    expect(region.querySelector('dl svg')).toBeNull();
    expect(alle.queryByText('0 dager')).toBeNull();
    const maal = [...region.querySelectorAll('.maal, .trinn')];
    expect(maal.length).toBeGreaterThan(0);
    expect(maal.every((m) => m.getAttribute('aria-hidden') === 'true')).toBe(true);
    const per = within(kort.getByRole('region', { name: FRISTEN.perFrist }));
    for (const vilkaar of [
      'Hvis innsigelsen etter punkt 33.4 fører frem',
      'Hvis kravet begrenses etter punkt 33.6.1',
      'Hvis ingen av innsigelsene fører frem',
    ])
      expect(per.getAllByText(vilkaar)).toHaveLength(3);
    expect(per.queryByText(/godkjenner dagene byggherren måtte forstå/)).toBeNull();
    const overtakelse = within(per.getByRole('region', { name: /^Frist 2\s+Overtakelse$/ }));
    expect(
      overtakelse.getByText(
        /Fristen er 26\. august 2027 etter endringsordren som er sendt\. I kontrakten er fristen 16\. august/
      ).textContent
    ).toMatch(/Endringsordre\s+EO-9\s+forlenget fristen med 10 dager\.\s*$/);
    expect(overtakelse.getByRole('link', { name: 'EO-9' }).getAttribute('href')).toBe('/p/annen');
    expect(overtakelse.getByText(/ny frist 15\. september 2027/)).toBeTruthy();
    expect(overtakelse.getByText(/ny frist 9\. september 2027/)).toBeTruthy();
    const rader = within(overtakelse.getByRole('list', { name: 'Overtakelse' })).getAllByRole(
      'listitem'
    );
    expect(rader).toHaveLength(4);
    for (const [i, tekst] of [
      'Krevd',
      'Hvis innsigelsen etter punkt 33.4 fører frem',
      'Hvis kravet begrenses etter punkt 33.6.1',
      'Hvis ingen av innsigelsene fører frem',
    ].entries())
      expect(rader[i]).toHaveTextContent(tekst);
    const dager = within(rader[1]!).getByText('0 dager');
    expect(dager).toBeVisible();
    expect(dager.closest('[aria-hidden="true"]')).toBeNull();
    expect(
      [...overtakelse.getByRole('list', { name: 'Overtakelse' }).querySelectorAll('.lagrad')].map(
        (r) => r.classList.contains('dempet')
      )
    ).toEqual([false, false, true, true]);
    // Skalaen slutter på trinnet over det største kravet, 25 dager (#2180 R2-3).
    expect(
      [...kort.getAllByText((_, e) => e?.classList.contains('trinn') ?? false)].map((t) =>
        [...t.children].map((c) => c.textContent)
      )
    ).toEqual(Array(3).fill(['0', '10', '20', '30']));
    const mekanisk = within(per.getByRole('region', { name: /^Frist 3\s+Mekanisk/ }));
    expect(mekanisk.getByText('Fristen er 1. juni 2027 etter kontrakten.')).toBeTruthy();
    expect(
      mekanisk.getByText(
        'Byggherren avslår dagene for fristen. Fremdriften for mekanisk ferdigstillelse er ikke hindret av forholdet.'
      )
    ).toBeTruthy();
    const utomhus = within(per.getByRole('region', { name: /^Frist 8\s+Overtakelse av/ }));
    expect(utomhus.getByText(FRISTEN.ikkeRegistrert)).toBeTruthy();
    expect(utomhus.queryByText(/ny frist/)).toBeNull();
    expect(kort.getAllByText(/gis under forutsetning av at forholdet gir grunnlag/)).toHaveLength(
      1
    );
  });
});

/** Saken i demoruta fra kontrollpunktet, som parten. */
async function demosaken(punkt: string, part: Part) {
  // Den genererte BF-45 mangler viser_til etter endringen i 33.4. Kjør de samme stegene i kjernen.
  const { bane } = await spill(BF45.steg);
  const demosak = lagDemosak(
    { ...finnForloep('BF-45')!, journal: await bane.journal() },
    punkt,
    part
  );
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  expect(kjernesak.feil).toBeNull();
  expect(kjernesak.utledning?.forstaatt).toBe(true);
  expect(kjernesak.utledning?.spor.frist.gjeldendeSvar).toBeTruthy();
  render(Vardensak, { kjernesak, spor: 'frist' });
  await screen.findByRole('list', { name: 'Brevene, nyeste først' });
}

describe('Handlingene på siden for fristforlengelsen (U-6, D-12)', () => {
  it('«Oppdater kravet» og forseringen står ved svaret, forseringen med linja, og bare trekket står nederst (svar 3 A og 4 A, FO-U1, OV-U2, #2477)', async () => {
    await demosaken('te-har-mottatt-svaret', 'TE');
    const revider = screen.getByRole('button', { name: HANDLINGENE.revidertKrav });
    const raden = revider.closest('li')!;
    expect(raden.textContent).toContain('Svar på krav om fristforlengelse');
    const vedSvaret = within(raden as HTMLElement);
    // «Oppdater kravet» og aksepten har lik vekt, og resten står som lenker (#2591, oppdragsgiver
    // 18.12 i #3087).
    expect(revider.className).toContain('sekundaer');
    expect(vedSvaret.getByRole('button', { name: /^Godta/ }).className).toContain('sekundaer');
    expect(
      vedSvaret.getByRole('button', { name: 'Anse avslaget som pålegg om forsering' }).className
    ).toContain('lenke');
    expect(vedSvaret.getByText(FRISTEN.forseringLinje)).toBeTruthy();
    expect(screen.queryByText('Andre handlinger')).toBeNull();
    const trekket = screen.getByRole('button', { name: /^Trekk kravet/ });
    expect(trekket.closest('[data-handling]')?.getAttribute('data-handling')).toBe('trekke:frist');
    expect(within(trekket).getByText(HANDLINGENE.virkning.trekkKravetEtterSvar)).toBeTruthy();
  });

  it('skjemaet for det nye kravet har den samme hjelpeteksten ved forbeholdet, og sier ikke at byggherren ikke er bundet (MM-U34 punkt 1)', async () => {
    await demosaken('te-har-mottatt-svaret', 'TE');
    await fireEvent.click(screen.getByRole('button', { name: HANDLINGENE.revidertKrav }));
    // Forbeholdet er foldet sammen når det ikke har tekst (arbeidsvalget 14.12 i #2944).
    await fireEvent.click(await screen.findByRole('button', { name: /^Forbehold/ }));
    expect(screen.getByRole('textbox', { name: /^Forbehold/ })).toHaveAccessibleDescription(
      'Skriv forbehold som ikke står andre steder i skjemaet.'
    );
    expect(screen.queryByText(/bundet/)).toBeNull();
  });

  it('lista nederst har bare trekket, med linja (U-6 i BF-45, #2477)', async () => {
    await demosaken('te-har-mottatt-svaret', 'TE');
    const linjer = [...document.querySelectorAll('[data-handling] button .b')].map(
      (l) => l.textContent
    );
    expect(linjer).toEqual([HANDLINGENE.virkning.trekkKravetEtterSvar]);
  });

  it('byggherren har ikke forseringen (FO-U1)', async () => {
    await demosaken('te-har-mottatt-svaret', 'BH');
    expect(screen.queryByText('Anse avslaget som pålegg om forsering')).toBeNull();
  });
});

describe('Byggherrens forespørsel etter punkt 33.6.2 (U-6, U-9, D-10)', () => {
  /** Byggherren ber om dagene etter varselet (VS-U88). */
  const medForesporsel = skrevet(medFristvarsel, 'BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Forsinket peling.',
  });

  async function forespoerselen(part: Part, journal = medForesporsel) {
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part,
      hent: async () => ({
        versjon: journal.at(-1)!.versjon,
        part,
        visning: null as never,
        journal: journal.map(linje),
        leveringsoppdrag: [],
        catenda_lenke: null,
        sakskode: null,
        kontraktsforkortelse: null,
        kan_foreslaa_sakskode: false,
        merking: MERKING,
      }),
      send: async () => ({ event_id: 'e-1', leveringsoppdrag: 'l-1', versjon: 1 }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'frist' });
    await screen.findByRole('list', { name: 'Brevene, nyeste først' });
  }

  it('TE ser veiledningen med datoen og dagene siden under forespørselen, og «Svar på forespørselen» ved den', async () => {
    await forespoerselen('TE');
    const veiledning = screen.getByText(/^Byggherren ba om dagene /);
    expect(veiledning.textContent).toMatch(
      /Svarer totalentreprenøren ikke uten ugrunnet opphold, tapes kravet på fristforlengelse \(punkt\u00a033\.6\.2 tredje ledd\)\.$/
    );
    const svar = screen.getByRole('button', { name: FRISTEN.svarPaaForesporsel });
    expect(svar.closest('li')).toBe(veiledning.closest('li'));
    // #2626: svaret på forespørselen er neste brev, så kravet står ikke som forslag i tråden.
    const traaden = screen.getByRole('list', { name: 'Brevene, nyeste først' });
    expect(traaden.querySelector(':scope > li.tom')).toBeNull();
    const kortet = within(screen.getByRole('region', { name: FRISTEN.utenKrav }));
    expect(kortet.getByText(/^Dagene er ikke angitt\. Totalentreprenøren varslet i /)).toBeTruthy();
  });

  it('BH ser «Be om antall dager» ved totalentreprenørens varsel, ikke nederst (U-1 i BF-47, #2477)', async () => {
    await forespoerselen('BH', medFristvarsel);
    const be = await screen.findByText(
      (_, e) =>
        e?.tagName === 'BUTTON' && e.getAttribute('data-handling') === 'sende_foresporsel:frist'
    );
    expect(be).toHaveAccessibleName('Be om antall dager');
    expect(be.closest('li')?.querySelector('h4')?.textContent).toMatch(/[Vv]arsel/);
    expect(document.querySelectorAll('li[data-handling]')).toHaveLength(0);
  });

  it('BH ser forespørselen og veiledningen, uten handlingen', async () => {
    await forespoerselen('BH');
    expect(screen.getByText(/^Byggherren ba om dagene /)).toBeTruthy();
    expect(screen.queryByRole('button', { name: FRISTEN.svarPaaForesporsel })).toBeNull();
  });
});
