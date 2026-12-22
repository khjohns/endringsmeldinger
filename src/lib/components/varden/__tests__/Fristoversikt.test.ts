/**
 * Siden for fristforlengelsen etter BF-45 (#1927). Sakene kjøres gjennom kjernen i minnet med
 * testklienten, så utledningen og brevene er kjernens. Forventningene har kildene i bestillingen
 * BF-45 (U-2–U-13, D-1–D-3, D-9, D-10, D-12) og vedtakene de viser til: MM-U50 for dagene som i
 * brevet, OV-U32 og KA-U78 for lagene, VS-U20 for varselet som gjelder alle fristene, KA-U80 og
 * OV-U42 og LV-U85 punkt 11 for hindringen og avslaget av én frist, KA-U77 for gjeldende frist, GR-U34 for forbeholdet
 * og FO-U1 og OV-U2 for forseringen.
 */

import '@testing-library/jest-dom/vitest';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { innsigelseneFoer } from '#kjerne/utledning/innsigelser.ts';
import { sakenPaaDagen } from '#kjerne/utledning/rettingen.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import type { Avsnitt, Part } from '#kjerne/typer.ts';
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
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import {
  gjeldendeFrist,
  kravetOgSvaretIFristen,
  nyFrist,
} from '#lib/components/varden/fristoversikt.ts';
import { brevene, tilknyttetKrav, type Fristtabellen } from '#lib/components/varden/lesing.ts';
import { FRISTEN, HANDLINGENE } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

/** `getByText` normaliserer teksten på siden, ikke den den leter etter, og hardt mellomrom blir vanlig (#2049). */
const utenHardeMellomrom = (t: string) => t.replaceAll('\u00a0', ' ');

/** Stegene i startjournalen for BF-45 (G-8): tre frister, tre lag og avslaget for én frist. */
const BF45 = JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-45.json', 'utf8')) as {
  steg: Handling[];
};

async function utledning(steg: Handling[]) {
  const forloep: Forloep = { id: 'fristsiden', rader: [], start: null, steg, kontroller: [] };
  const valg = { klokke: testklokke(START) };
  return (await kjoer(forloep, minnebane({ sakstittel: 'Pelingen' }), { valg })).utledning();
}

/** Fristtabellen med datoene, en forlengelse i en annen sak og en i saken selv (KA-U77). */
const TABELLEN: Fristtabellen = {
  datoer: [
    {
      fristId: 1,
      dato: '2027-08-16',
      dagmulktbelagt: true,
      forlengelser: [
        { sakId: 'annen', sakskode: { kode: 'koe', loepenummer: 9 }, dager: 10 },
        { sakId: 'denne', sakskode: { kode: 'koe', loepenummer: 17 }, dager: 14 },
      ],
      // Lesepunktet regner datoen med kjernen, og listen, uten dagene i saken selv. Utvalget prøves
      // i `kjerne/tester/fristtabell.test.ts` og gjennom lesepunktet i `Fristkrav.test.ts`.
      gjeldende: '2027-08-26',
      forlengelserIAndreSaker: [
        { sakId: 'annen', sakskode: { kode: 'koe', loepenummer: 9 }, dager: 10 },
      ],
    },
    {
      fristId: 2,
      dato: '2027-06-01',
      dagmulktbelagt: false,
      forlengelser: [],
      gjeldende: '2027-06-01',
      forlengelserIAndreSaker: [],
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
  it('lagene som gjelder hele kravet, står én gang, og lagene per frist har dagene byggherren sendte (U-3, U-4, D-1, D-2, OV-U32, KA-U78)', async () => {
    const u = await utledning(BF45.steg);
    const k = kravetOgSvaretIFristen(u, brevene(u))!;
    expect(k.frister.map((f) => [f.nummer, f.navn, f.fristId, f.krevd])).toEqual([
      ['3', 'Mekanisk ferdigstillelse', 2, 25],
      ['2', 'Overtakelse', 1, 20],
      ['8', 'Overtakelse av utomhusarbeider', null, 20],
    ]);
    // VS-U20: påberopelsen av at varselet kom for sent, gjelder varselet og dermed alle fristene.
    expect(k.felles.map((l) => [l.etikett, l.dager, l.standpunkter[0]?.standpunkt.art])).toEqual([
      ['prinsipalt', 0, 'rettidighet'],
      ['subsidiært', null, 'hindring'],
    ]);
    expect(k.perFrist.map((l) => l.etikett)).toEqual(['subsidiært', 'videre subsidiært']);
    expect(k.frister.map((f) => f.lagene.map((l) => l.dager))).toEqual([
      [0, 0],
      [8, 14],
      [8, 14],
    ]);
    expect(k.forbehold).toBe(true);
  });

  it('hindringen leses fra det fryste laget og avslaget fra laget og begrunnelsen i brevet (U-3, U-13, D-3, KA-U80, KA-U84)', async () => {
    const u = await utledning(BF45.steg);
    const k = kravetOgSvaretIFristen(u, brevene(u))!;
    expect(k.utenLag).toEqual([]);
    expect(k.felles[1]?.vilkaar).toEqual([{ art: 'varsel', hjemmel: '33.4' }]);
    expect(k.frister.map((f) => f.avslag)).toEqual([
      {
        etikett: 'videre subsidiært',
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
    'med forholdet %s står hindringen i laget med vilkåret, og ikke på linjen uten lag (LV-U85 punkt 11, U-3, D-3)',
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
      // OV-U42: varselet i tide og spesifiseringen i tide står fortsatt uten lag.
      expect(k.utenLag.map((s) => s.art)).toEqual(['rettidighet', 'spesifisering']);
      const hindringen = k.felles.find((l) =>
        l.standpunkter.some(({ standpunkt }) => standpunkt.art === 'hindring')
      );
      expect(hindringen?.etikett).toBe('subsidiært');
      expect(hindringen?.vilkaar).toEqual([expect.objectContaining({ art: 'grunn', grunn })]);
      await vis(steg);
      const alle = within(screen.getByRole('region', { name: FRISTEN.forAlle }));
      const linjen = alle.getByText('Lagt til grunn');
      expect(linjen.closest('dl')).toBeTruthy();
      expect(
        alle.getByRole('heading', {
          name: FRISTEN.vilkaar(hindringen!.vilkaar),
        })
      ).toBeVisible();
    }
  );

  it('før svaret har fristene bare dagene i kravet', async () => {
    const u = await utledning(BF45.steg.slice(0, 3));
    const k = kravetOgSvaretIFristen(u, brevene(u))!;
    expect(k.svarbrev).toBeNull();
    expect(k.frister.map((f) => [f.krevd, f.lagene])).toEqual([
      [25, []],
      [20, []],
      [20, []],
    ]);
  });
});

describe('Svaret lagt til som ikke sier noe om varselet (VS-U119)', () => {
  const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });
  const FRISTENE = [
    { navn: 'Sluttfristen', dager: 20 },
    { navn: 'Delfristen', dager: 10 },
  ];
  /** Byggherrens svar på kravet lagt til 04.10, mens innsigelsen etter § 33.4 fra svaret på varselet står. */
  function kravetOgSvaret(varselet: Record<string, unknown>) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const v = s.send('TE', {
      type: 'varsel',
      varsler: [{ hjemmel: '33.4' }],
      ...lagtTil('2026-09-28'),
    });
    const varsel = ((v.data as Record<string, unknown>).utsagn as { id: string }[])[0]!.id;
    s.send('TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: FRISTENE },
      ...lagtTil('2026-09-30'),
    });
    s.send('BH', {
      type: 'brev',
      ...lagtTil('2026-10-02'),
      svar: [svar('frist', varsel, { varslet_i_tide: false }, {}, null)],
    });
    const u = s.u();
    const krav = u.spor.frist.gjeldendeKrav!;
    const vurderinger = {
      ...varselet,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      frister: FRISTENE.map((f) => ({ dager: f.dager })),
    };
    const resultat = regnUtSvar(
      'frist',
      vurderinger,
      {
        krav,
        paaberopelse: u.spor.forhold.gjeldendeKrav,
        staar: innsigelseneFoer(sakenPaaDagen(u, '2026-10-04'), 'frist'),
        lagtTil: true,
      },
      KJERNE.regler
    );
    s.send('BH', {
      type: 'brev',
      ...lagtTil('2026-10-04'),
      svar: [svar('frist', krav.id, vurderinger, resultat, null)],
    });
    const etter = s.u();
    return kravetOgSvaretIFristen(etter, brevene(etter))!;
  }

  it('laget med innsigelsen svaret ble lest med, står felles for fristene, som når svaret sier at varselet kom for sent (VS-U119, VS-U96 punkt 9, VS-U20)', () => {
    const lagene = (k: ReturnType<typeof kravetOgSvaret>) => ({
      felles: k.felles.map((l) => [l.etikett, l.dager]),
      perFrist: k.perFrist.map((l) => l.etikett),
    });
    const taus = lagene(kravetOgSvaret({}));
    expect(taus.felles, 'det tause svaret').toEqual([
      ['prinsipalt', 0],
      ['subsidiært', null],
    ]);
    expect(taus.perFrist, 'det tause svaret').toEqual(['subsidiært']);
    expect(lagene(kravetOgSvaret({ frist_varsel_ok: false })), 'kontrollsak').toEqual(taus);
  });
});

describe('Svaret lagt til som ikke oppgir dagene byggherren måtte forstå (VS-U88 punkt 11, #3222)', () => {
  const KRAVET = [
    { frist_id: 1, dager: 6 },
    { frist_id: 2, dager: 8 },
  ];
  /** Kravet, og svaret lagt til. `dagene` er dagene byggherren måtte forstå for hver frist. */
  const steg = (dagene: (number | undefined)[]): Handling[] =>
    [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
      { handling: 'krav', spor: 'frist', frister: KRAVET.slice(0, dagene.length), navn: 'K-f1' },
      {
        handling: 'brev',
        sendt: '2026-10-01',
        navn: 'D3',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            spesifisering_i_tide: false,
            hindring: true,
            frister: dagene.map((maatte_forstaa, i) => ({
              frist_id: i + 1,
              dager: KRAVET[i]!.dager,
              ...(maatte_forstaa === undefined ? {} : { maatte_forstaa }),
            })),
          },
        ],
      },
    ] as unknown as Handling[];
  async function saksruta(dagene: (number | undefined)[]) {
    const bane = minnebane({ sakstittel: 'Pelingen' });
    const forloep: Forloep = {
      id: 'uten-dager',
      rader: [],
      start: null,
      steg: steg(dagene),
      kontroller: [],
    };
    await kjoer(forloep, bane, { valg: { klokke: testklokke(START) } });
    const journal = await bane.journal();
    const kjernesak = lagKjernesak({
      sakId: journal[0]!.sak_id,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => ({
        versjon: journal.at(-1)!.versjon,
        part: 'TE',
        visning: null as never,
        journal: journal.map(linje),
        leveringsoppdrag: [],
        catenda_lenke: null,
        sakskode: null,
        kontraktsforkortelse: null,
        kan_foreslaa_sakskode: false,
        merking: MERKING,
      }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'frist' });
    await screen.findByRole('list', { name: 'Brevene, nyeste først' });
  }

  it('raden for laget sier at antall dager ikke er oppgitt, og de subsidiære dagene står under', async () => {
    const u = await utledning(steg([undefined]));
    expect(
      kravetOgSvaretIFristen(u, brevene(u))!.frister.map((f) => f.lagene.map((l) => l.dager))
    ).toEqual([[null, 6]]);
    render(Fristoversikt, {
      u,
      betegnelser: { forhold: null, vederlag: null, frist: null },
      fristtabell: TABELLEN,
      onles: () => {},
      vist: null,
    });
    const rader = screen.getAllByRole('listitem').map((l) => utenHardeMellomrom(l.textContent!));
    expect(rader.filter((r) => r.includes(FRISTEN.ikkeOppgitt))).toHaveLength(1);
    expect(rader.join(' ')).not.toMatch(/null|NaN|undefined/);
    // «Tilknyttede krav» på siden for forholdet har begge lagene, så 6 dager ikke ser ut som
    // prinsipalt godkjent.
    expect(tilknyttetKrav(u, 'frist').svaret!.lagene.map((l) => l.tall)).toEqual([null, 6]);
  });

  it('før aksepten står det at enigheten ikke har et antall dager, og at fristen ikke forlenges (GR-U38, VS-U88 punkt 15)', async () => {
    await saksruta([undefined]);
    await fireEvent.click(screen.getByRole('button', { name: /^Godta/ }));
    const kontrollen = await screen.findByRole('region', { name: 'Sending' });
    const tekst = utenHardeMellomrom(kontrollen.textContent!);
    expect(tekst).toContain('Godtar du svaret, er partene enige, men uten et antall dager.');
    expect(tekst).toContain('Fristen blir ikke forlenget i løsningen.');
    expect(tekst).toContain('kravet om antall dager etter punkt 33.6.1 kom for sent');
  });

  it('kontrollsak: oppgir svaret dagene, står ikke setningen før aksepten', async () => {
    await saksruta([3]);
    await fireEvent.click(screen.getByRole('button', { name: /^Godta/ }));
    const kontrollen = await screen.findByRole('region', { name: 'Sending' });
    expect(kontrollen.textContent).not.toMatch(/uten et antall dager|blir ikke forlenget/);
  });

  it('mangler dagene for bare en av fristene, navngir setningen den (VS-U88 punkt 11 og 12)', async () => {
    await saksruta([2, undefined]);
    await fireEvent.click(screen.getByRole('button', { name: /^Godta/ }));
    const kontrollen = await screen.findByRole('region', { name: 'Sending' });
    expect(utenHardeMellomrom(kontrollen.textContent!)).toMatch(
      /hadde krav på for (?!.* og ).+ \(punkt 33\.6\.1\)\. Godtar du svaret, er partene enige, men uten et antall dager der\./
    );
  });

  it('ved forseringen står det at antallet avslåtte dager ikke er oppgitt (FO-U10 punkt 1)', async () => {
    await saksruta([undefined]);
    expect(
      screen.getByRole('button', { name: 'Anse avslaget som pålegg om forsering' })
    ).toBeInTheDocument();
    expect(document.body).toHaveTextContent(FRISTEN.avslaatteDagerIkkeOppgitt);
    cleanup();
    await saksruta([3]);
    expect(document.body, 'kontrollsak').not.toHaveTextContent(FRISTEN.avslaatteDagerIkkeOppgitt);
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
  it('gjeldende frist er datoen fra lesepunktet, med forlengelsene i andre saker og ikke i saken selv, og ny frist regnes fra den', () => {
    const g = gjeldendeFrist(1, TABELLEN);
    expect(g).toEqual({
      art: 'kjent',
      dato: '2027-08-26',
      iKontrakten: '2027-08-16',
      forlengelser: [{ sakId: 'annen', sakskode: { kode: 'koe', loepenummer: 9 }, dager: 10 }],
    });
    expect(nyFrist(g, 20)).toBe('2027-09-15');
    expect(nyFrist(g, 0)).toBeNull();
  });

  it('gjeldende frist er ukjent når kjernen ikke kan regne datoen, fordi en annen sak den ikke forstår, kan ha forlenget fristen (MM-U2)', () => {
    const datoer = TABELLEN.datoer.map((d) => ({ ...d, gjeldende: null }));
    const ukjent = gjeldendeFrist(2, { ...TABELLEN, datoer });
    expect(ukjent).toEqual({ art: 'ukjent', iKontrakten: '2027-06-01' });
    expect(nyFrist(ukjent, 20)).toBeNull();
  });

  it('en frist som ikke er registrert, har ingen gjeldende frist (KA-U79)', () => {
    expect(gjeldendeFrist(null, TABELLEN)).toBeNull();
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
    const rad = screen.getByText('Revidert fremdriftsplan, revisjon 4').closest('li')!;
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
    const subsidiart = alle.getByRole('heading', {
      level: 4,
      name: /^Hvis varselet etter punkt\s33\.4 kom i tide$/,
    });
    expect(hoved.nextElementSibling?.tagName).toBe('DL');
    expect(subsidiart.nextElementSibling?.tagName).toBe('DL');
    const varsel = within(hoved.nextElementSibling as HTMLElement);
    expect(
      varsel.getByText('Varselet etter pkt. 33.4, brev 2').nextElementSibling
    ).toHaveTextContent('For sent');
    const hindring = within(subsidiart.nextElementSibling as HTMLElement);
    expect(hindring.getByText('Hindringen').nextElementSibling).toHaveTextContent('Lagt til grunn');
    expect(
      hindring.getByText('Fremdriften er hindret, og hindringen skyldes forholdet')
    ).toBeVisible();
    expect(region.querySelector('dl svg')).toBeNull();
    const dager = alle.getByText('0 dager');
    expect(dager).toBeVisible();
    expect(dager.closest('[aria-hidden="true"]')).toBeNull();
    const maal = [...region.querySelectorAll('.maal, .trinn')];
    expect(maal.length).toBeGreaterThan(0);
    expect(maal.every((m) => m.getAttribute('aria-hidden') === 'true')).toBe(true);
    const per = within(kort.getByRole('region', { name: FRISTEN.perFrist }));
    // U-4 i BF-45 (D2 b i #2180).
    const vilkaarene = kort
      .getByRole('region', { name: FRISTEN.perFrist })
      .querySelector('ul.vilkaar');
    expect(vilkaarene).not.toBeNull();
    expect(
      within(vilkaarene as HTMLElement)
        .getAllByRole('listitem')
        .map((l) => utenHardeMellomrom(l.textContent!.trim()))
    ).toEqual([
      'Hvis innsigelsen om at varselet etter punkt 33.4 kom for sent ikke fører frem',
      // Det tredje laget: «heller ikke», som brevets «Videre subsidiært» (LV-U4 punkt 4).
      'Hvis heller ikke innsigelsen om at kravet ble spesifisert for sent fører frem',
    ]);
    expect(per.queryByText(/godkjenner dagene byggherren måtte forstå/)).toBeNull();
    const overtakelse = within(per.getByRole('region', { name: /^Frist 2\s+Overtakelse$/ }));
    expect(
      overtakelse.getByText(
        /Fristen er 26\. august 2027 etter forlengelsene i andre saker\. I kontrakten er fristen 16\. august/
      ).textContent
    ).toMatch(/Sak\s+KOE-9\s+forlenget fristen med 10 dager\.$/);
    expect(overtakelse.getByRole('link', { name: 'KOE-9' }).getAttribute('href')).toBe('/p/annen');
    expect(overtakelse.getByText(/ny frist 15\. september 2027/)).toBeTruthy();
    expect(overtakelse.getByText(/ny frist 9\. september 2027/)).toBeTruthy();
    // Radene per frist heter etter vilkåret i kortform (svar 2 B 19.11 i
    // docs/vedlegg/stabelen-2163-2026-11-19/sporsmal.md).
    expect(
      within(overtakelse.getByRole('list', { name: 'Overtakelse' }))
        .getAllByRole('listitem')
        .map((l) => l.textContent!.match(/^\s*(\D+?)\s*\d/)?.[1])
    ).toEqual(['Krevd', 'Hvis varselet kom i tide', 'Hvis også kravet ble spesifisert i tide']);
    // Det første laget med standpunkt leder, og laget under er dempet (#2180 R1-1, U-2).
    expect(
      [...overtakelse.getByRole('list', { name: 'Overtakelse' }).querySelectorAll('.lagrad')].map(
        (r) => r.classList.contains('dempet')
      )
    ).toEqual([false, false, true]);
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
  const demosak = lagDemosak(finnForloep('BF-45')!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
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
    expect(within(trekket).getByText(FRISTEN.trekkEtterSvar)).toBeTruthy();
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
    expect(linjer).toEqual([FRISTEN.trekkEtterSvar]);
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
