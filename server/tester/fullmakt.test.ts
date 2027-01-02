/**
 * Verdien fullmakten for byggherrens svar regnes av (S-1a, #818). Forventningene er
 * GFK-06 med presiseringen 24.09 og GFK-U3, og for fristdagene GFK-U55 med regnetabellen DF i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2027-01-02.md`.
 * Kravene skrives gjennom kjernens `vurder`, så de er kjernens kravversjoner (KA-U2),
 * og beløpene og dagene i svaret er kjernens utregning (B-13).
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Svarutkast } from '../../kjerne/kommandoer/kommando.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import {
  forhaandsvis,
  forhaandsvistBrev,
  utledJournal,
  vurder,
} from '../../kjerne/kommandoer/skriving.ts';
import type { Journalrad, Spor } from '../../kjerne/typer.ts';
import type { Utledning } from '../../kjerne/utledning/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';
import { innholdIFristen } from '../../kjerne/spor/frist/format.ts';

const UTDYPNING = 'Byggherren har pålagt en annen fundamentering.';
const KRAV_PAABEROPELSE = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    paalegg_mottatt: '2026-10-01',
  },
  utdypning: UTDYPNING,
};
const KRAV_VEDERLAG = {
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100000 }] },
};
// Overtakelsen er fristen i fristtabellen (KA-U79).
const KRAV_FRIST = {
  type: 'krav',
  spor: 'frist',
  innhold: { frister: [{ frist_id: 1, dager: 20 }] },
  utdypning: UTDYPNING,
};
const FRISTTABELLEN = [
  { fristId: 1, nummer: '2', navn: 'Overtakelse' },
  { fristId: 2, nummer: '3', navn: 'Mekanisk ferdigstillelse' },
];
const FORHOLD_GODKJENT = { spor: 'forhold', resultat: 'godkjent', varslet_i_tide: true };
const SATS = 5000;
const { regler } = KJERNE;

/** Summen og gulvet i verdien for fullmakten, som godkjenneren må ha fullmakt til (GFK-U34 punkt 1). */
const brevverdi = (...a: Parameters<typeof fullmaktsverdi>) => {
  const { beloep, gulv } = fullmaktsverdi(...a);
  return { beloep, gulv };
};

function utledning(krav: object[]): Utledning {
  const sakId = randomUUID();
  let klokke = Date.UTC(2026, 9, 2, 8);
  const journal: Journalrad[] = [
    {
      event_id: randomUUID(),
      sak_id: sakId,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: new Date(klokke).toISOString(),
      aktor_id: 'te',
      aktor_rolle: 'TE',
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: 1,
      data: { sakstittel: 'Fullmakten', sakstype: 'krav_om_endringsordre' },
    },
  ];
  for (const k of krav) {
    const kontekst = {
      sakId,
      aktoerId: 'te',
      part: 'TE' as const,
      teamId: 'team-te',
      sakskode: { kode: 'koe' as const, loepenummer: 17 },
      kontraktsforkortelse: 'K201',
      kontraktsfrister: FRISTTABELLEN,
      endringsordren: undefined,
      tidspunkt: () => new Date((klokke += 60_000)),
      nyId: () => randomUUID(),
    };
    // Avsenderen godkjenner teksten kjernen viser (LV-U2).
    const vist = forhaandsvis(structuredClone(k), kontekst, journal, KJERNE);
    const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser[0]) : null;
    const utfall = vurder({ ...k, ...brev }, kontekst, journal, KJERNE, new Map());
    if (!utfall.godtatt)
      throw new Error(`Forutsetning: kravet ble avvist: ${JSON.stringify(utfall)}`);
    utfall.hendelser.forEach((h) => journal.push({ ...h, versjon: journal.length + 1 }));
  }
  return utledJournal(journal, KJERNE);
}

/** Byggherrens vurderinger i kjernens form (`Svarvurdering`). */
function svarutkast(h: Record<string, unknown>, u: Utledning): Svarutkast {
  const spor = h.spor as Spor;
  const vurderinger =
    spor === 'forhold'
      ? { resultat: h.resultat, grunnlag_varslet_i_tide: h.varslet_i_tide }
      : spor === 'vederlag'
        ? {
            kravposter: [
              {
                gjelder: kravposterI(u.spor.vederlag.gjeldendeKrav!)[0]!.id,
                vurdering: h.vurdering,
                godkjent_beloep: h.godkjent_belop,
                aksepterer: true,
              },
            ],
          }
        : {
            frist_varsel_ok: h.varsel_i_tide,
            spesifisert_krav_ok: h.spesifisering_i_tide,
            vilkar_oppfylt: h.hindring,
            // KA-U74: én vurdering per frist. Kravene i testene har én frist.
            frister: innholdIFristen(u.spor.frist.gjeldendeKrav!).frister.map((f) => ({
              dager: h.dager ?? f.dager,
              dager_maatte_forstaa: h.maatte_forstaa,
            })),
          };
  return {
    spor,
    gjelder: u.spor[spor].gjeldendeKrav?.id ?? 'ingen',
    regelversjon: regler.versjon,
    vurderinger,
    resultat: {},
  };
}

/** Dagmulkten for overtakelsen. */
const medSats = (sats: number | null) => new Map([[1, sats]]);

const verdi = async (krav: object[], svar: Record<string, unknown>[], sats: number | null) => {
  const u = utledning(krav);
  return brevverdi(
    svar.map((h) => svarutkast(h, u)),
    u,
    medSats(sats),
    regler
  );
};

describe('verdien av brevet (GFK-06, presiseringen 24.09)', () => {
  it('godkjent forhold uten svar på kravsporene har verdien i TEs krav, alle dagene ganget med satsen (GFK-U55, DF-10)', async () => {
    expect(
      await verdi([KRAV_PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST], [FORHOLD_GODKJENT], SATS)
    ).toEqual({ beloep: 100000 + 20 * SATS, gulv: 200000 });
  });

  it('verdien regnes i hele øre som reglene regner beløp, ikke som flyttallet', async () => {
    // OV-U58: kravet har høyst to desimaler. Som flyttall er 0,1 + 0,2 ikke 0,3.
    const krav = {
      ...KRAV_VEDERLAG,
      innhold: {
        kravposter: [
          { beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 0.1 },
          { beskrivelse: 'Ventetid', oppgjoersform: 'tilbud', beloep: 0.2 },
        ],
      },
    };
    // Fristkravet er ikke sendt, så bare gulvet er verdsatt.
    expect((await verdi([KRAV_PAABEROPELSE, krav], [FORHOLD_GODKJENT], SATS)).gulv).toBe(0.3);
  });

  it('avslått forhold er 0', async () => {
    expect(
      await verdi(
        [KRAV_PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST],
        [{ ...FORHOLD_GODKJENT, resultat: 'avslaatt' }],
        SATS
      )
    ).toEqual({ beloep: 0, gulv: 0 });
  });

  it('et spor som besvares i brevet, har verdien i svaret, ikke i kravet', async () => {
    expect(
      await verdi(
        [KRAV_PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST],
        [
          FORHOLD_GODKJENT,
          { spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 60000 },
          {
            spor: 'frist',
            varsel_i_tide: true,
            spesifisering_i_tide: true,
            hindring: true,
            dager: 0,
          },
        ],
        SATS
      )
    ).toEqual({ beloep: 60000, gulv: 60000 });
  });

  it('svar bare på vederlag tar ikke med fristkravet', async () => {
    expect(
      await verdi(
        [KRAV_PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST],
        [{ spor: 'vederlag', vurdering: 'godkjent' }],
        null
      )
    ).toEqual({ beloep: 100000, gulv: 100000 });
  });

  it('et krav som ikke er sendt, kan ikke verdsettes, og det verdsatte er gulvet', async () => {
    expect(await verdi([KRAV_PAABEROPELSE, KRAV_VEDERLAG], [FORHOLD_GODKJENT], SATS)).toEqual({
      beloep: null,
      gulv: 100000,
    });
  });

  it('GFK-U3: fristdager uten sats kan ikke verdsettes', async () => {
    expect(
      await verdi([KRAV_PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST], [FORHOLD_GODKJENT], null)
    ).toEqual({ beloep: null, gulv: 100000 });
  });

  it('GFK-U3: et fristsvar på 0 dager trenger ingen sats', async () => {
    expect(
      await verdi(
        [KRAV_PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST],
        [
          {
            spor: 'frist',
            varsel_i_tide: true,
            spesifisering_i_tide: true,
            hindring: true,
            dager: 0,
          },
        ],
        null
      )
    ).toEqual({ beloep: 0, gulv: 0 });
  });

  it('hovedstandpunktet og det subsidiære legges ikke sammen; det største gjelder', async () => {
    // Måtte forstå 5 dager etter § 33.6.1; subsidiært 15.
    expect(
      await verdi(
        [KRAV_PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST],
        [
          {
            spor: 'frist',
            varsel_i_tide: true,
            spesifisering_i_tide: false,
            maatte_forstaa: 5,
            dager: 15,
            hindring: true,
          },
        ],
        SATS
      )
    ).toEqual({ beloep: 15 * SATS, gulv: 15 * SATS });
  });
});

// Kravpostene etter § 34.1.3 annet ledd (OV-U152).
describe('verdien av et vederlagskrav med særskilte kravposter', () => {
  const P1 = { beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100000 };
  const PRODUKTIVITET = {
    beskrivelse: 'Forstyrrelser på annet arbeid',
    saerskilt: 'produktivitet',
    oppgjoersform: 'tilbud',
    beloep: 40000,
  };
  const RIGG = { beskrivelse: 'Forlenget byggetid', saerskilt: 'rigg_og_drift', beloep: 40000 };
  const medPoster = (...kravposter: object[]) => ({ ...KRAV_VEDERLAG, innhold: { kravposter } });
  const svaretPaa = (u: Utledning, ...svarene: Record<string, unknown>[]): Svarutkast => ({
    spor: 'vederlag',
    gjelder: u.spor.vederlag.gjeldendeKrav!.id,
    regelversjon: regler.versjon,
    vurderinger: {
      kravposter: kravposterI(u.spor.vederlag.gjeldendeKrav!).map((p, i) => ({
        gjelder: p.id,
        ...svarene[i],
      })),
    },
    resultat: {},
  });
  const GODTATT = { vurdering: 'godkjent', aksepterer: true };

  it.each([
    ['nedsatt produktivitet', PRODUKTIVITET],
    ['rigg og drift', RIGG],
  ])(
    'et ubesvart krav med bare kravposten for %s har verdien i den, og ellers summen (#1189 punkt 1)',
    async (_navn, post) => {
      const gulv = async (...poster: object[]) =>
        (await verdi([KRAV_PAABEROPELSE, medPoster(...poster)], [FORHOLD_GODKJENT], SATS)).gulv;
      expect(await gulv(post)).toBe(40000);
      expect(await gulv(P1, post)).toBe(140000);
    }
  );

  it.each([
    ['nedsatt produktivitet', PRODUKTIVITET, { aksepterer: true }],
    ['rigg og drift', RIGG, {}],
  ])(
    'med innsigelsen etter § 34.1.3 for %s gjelder det subsidiære beløpet, som er det høyeste (GFK-06, VS-U5)',
    (_navn, post, aksepten) => {
      const u = utledning([KRAV_PAABEROPELSE, medPoster(P1, post)]);
      const svar = svaretPaa(u, GODTATT, {
        ...aksepten,
        vurdering: 'delvis',
        godkjent_beloep: 30000,
        saerskilt_varslet_i_tide: false,
        begrenset_beloep: 10000,
      });
      // Prinsipalt 110 000 kr, subsidiært 130 000 kr (`subsidiaert_godkjent_beloep`).
      expect(brevverdi([svar], u, medSats(SATS), regler)).toEqual({ beloep: 130000, gulv: 130000 });
    }
  );

  it('godtar byggherren regningsarbeid for den særskilte kravposten, er verdien ukjent, og 0 når kravposten venter på tilbud (GFK-U36)', () => {
    const { beskrivelse, saerskilt } = PRODUKTIVITET;
    const u = utledning([
      KRAV_PAABEROPELSE,
      medPoster(P1, { beskrivelse, saerskilt, oppgjoersform: 'regningsarbeid' }),
    ]);
    const v = (svaret: Record<string, unknown>) =>
      brevverdi(
        [
          svaretPaa(u, GODTATT, {
            saerskilt_varslet_i_tide: true,
            varslet_i_tide: true,
            ...svaret,
          }),
        ],
        u,
        medSats(SATS),
        regler
      );
    expect(v({ aksepterer: true })).toEqual({ beloep: null, gulv: 100000 });
    for (const mener of [{}, { oensket_oppgjoersform: 'enhetspriser' }])
      expect(v({ aksepterer: false, krever_tilbud: true, ...mener })).toEqual({
        beloep: 100000,
        gulv: 100000,
      });
  });
});

describe('verdien av et vederlagskrav med flere kravposter (KA-U57 (c), OV-U31)', () => {
  const toPoster = {
    ...KRAV_VEDERLAG,
    innhold: {
      kravposter: [
        { beskrivelse: 'Fundamentering', oppgjoersform: 'tilbud', beloep: 100000 },
        { beskrivelse: 'Pumping', oppgjoersform: 'tilbud', beloep: 40000 },
      ],
    },
  };

  it('et ubesvart krav har summen av kravpostene', async () => {
    expect((await verdi([KRAV_PAABEROPELSE, toPoster], [FORHOLD_GODKJENT], SATS)).gulv).toBe(
      140000
    );
  });

  it('svaret per kravpost har summen av postene, og en kravpost der tilbudet ikke er akseptert, regnes ikke med (KA-U72, OV-U73)', async () => {
    const u = utledning([KRAV_PAABEROPELSE, toPoster]);
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const svar = (p2svar: Record<string, unknown>): Svarutkast => ({
      spor: 'vederlag',
      gjelder: u.spor.vederlag.gjeldendeKrav!.id,
      regelversjon: regler.versjon,
      vurderinger: {
        kravposter: [
          { gjelder: p1!.id, vurdering: 'delvis', godkjent_beloep: 80000, aksepterer: true },
          { gjelder: p2!.id, ...p2svar },
        ],
      },
      resultat: {},
    });
    expect(
      brevverdi([svar({ vurdering: 'godkjent', aksepterer: true })], u, medSats(SATS), regler)
    ).toEqual({ beloep: 120000, gulv: 120000 });
    // KA-U72: svaret tar ikke stilling til beløpet for P2, og byggherren mener selv at posten gjøres
    // opp som regningsarbeid (GFK-U36).
    expect(
      brevverdi(
        [svar({ aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' })],
        u,
        medSats(SATS),
        regler
      )
    ).toEqual({ beloep: null, gulv: 80000 });
  });
});

// GFK-U29 punkt 2 og GFK-U36: en post etter en beregningsregel er ikke tallfestet.
describe('verdien av regningsarbeid og enhetspriser', () => {
  const REGNINGSARBEID = { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' };
  const medPoster = (...kravposter: object[]) => ({ ...KRAV_VEDERLAG, innhold: { kravposter } });
  const TRUKKET_FRIST = { type: 'trekk', spor: 'frist' };

  it.each([
    ['bare regningsarbeid', [REGNINGSARBEID], 0],
    ['og en fast sum', [{ ...REGNINGSARBEID }, KRAV_VEDERLAG.innhold.kravposter[0]!], 100000],
  ])(
    'godkjennes bare forholdet, og kravet har %s, er verdien ukjent også når fristkravet er trukket (#818)',
    async (_navn, poster, gulv) => {
      expect(
        await verdi(
          [KRAV_PAABEROPELSE, medPoster(...poster), KRAV_FRIST, TRUKKET_FRIST],
          [FORHOLD_GODKJENT],
          SATS
        )
      ).toEqual({ beloep: null, gulv });
    }
  );

  it('godtar byggherren regningsarbeid, er verdien ukjent, og grunnen står', () => {
    const u = utledning([KRAV_PAABEROPELSE, medPoster(REGNINGSARBEID)]);
    const svaret = (aksepterer: boolean, tillegg = {}): Svarutkast => ({
      spor: 'vederlag',
      gjelder: u.spor.vederlag.gjeldendeKrav!.id,
      regelversjon: regler.versjon,
      vurderinger: {
        kravposter: [
          {
            gjelder: kravposterI(u.spor.vederlag.gjeldendeKrav!)[0]!.id,
            aksepterer,
            varslet_i_tide: true,
            ...tillegg,
          },
        ],
      },
      resultat: {},
    });
    const v = (s: Svarutkast) => fullmaktsverdi([s], u, medSats(SATS), regler);
    expect(v(svaret(true))).toMatchObject({
      beloep: null,
      deler: [{ spor: 'vederlag', kilde: 'svaret', beloep: null, ukjent: 'uten_fast_beloep' }],
    });
    expect(v(svaret(false, { krever_tilbud: true }))).toMatchObject({ beloep: 0 });
  });

  it('bare subsidiære enhetspriser og krav om tilbud gir begge 0 kr (GFK-U36)', () => {
    const u = utledning([
      KRAV_PAABEROPELSE,
      medPoster({
        beskrivelse: 'Graving',
        oppgjoersform: 'enhetspriser',
        justert: true,
        enhetspris: '120 kr per m³',
      }),
    ]);
    const v = (tillegg: Record<string, unknown>) =>
      fullmaktsverdi(
        [
          {
            spor: 'vederlag',
            gjelder: u.spor.vederlag.gjeldendeKrav!.id,
            regelversjon: regler.versjon,
            vurderinger: {
              kravposter: [
                {
                  gjelder: kravposterI(u.spor.vederlag.gjeldendeKrav!)[0]!.id,
                  aksepterer: false,
                  varslet_i_tide: true,
                  ...tillegg,
                },
              ],
            },
            resultat: {},
          },
        ],
        u,
        medSats(SATS),
        regler
      ).beloep;
    expect(v({ hvis_kravets_form: true, godtar_justering: true })).toBe(0);
    expect(v({}), 'kontroll: bare avslått').toBe(0);
    expect(v({ krever_tilbud: true })).toBe(0);
  });
});

describe('verdien av dagene per frist (GFK-U55, GFK-U21)', () => {
  const SATSENE = new Map([
    [1, 100_000],
    [2, 50_000],
  ]);
  /** Verdien av svaret på fristkravet. Uten `svaret` godkjenner byggherren alle dagene. */
  const verdiAv = (
    frister: object[],
    satsene: ReadonlyMap<number, number | null> = SATSENE,
    svaret: Record<string, unknown> = {}
  ) => {
    const u = utledning([KRAV_PAABEROPELSE, { ...KRAV_FRIST, innhold: { frister } }]);
    const svar = {
      spor: 'frist',
      varsel_i_tide: true,
      spesifisering_i_tide: true,
      hindring: true,
      ...svaret,
    };
    return brevverdi([svarutkast(svar, u)], u, satsene, regler);
  };
  const beloep = (kr: number) => ({ beloep: kr, gulv: kr });

  it('DF-01: 14 dager med 100 000 kr per hverdag er 1 400 000 kr', () => {
    expect(verdiAv([{ frist_id: 1, dager: 14 }])).toEqual(beloep(1_400_000));
  });

  it('DF-03: én dag er 100 000 kr, uansett hvilken dag det er', () => {
    expect(verdiAv([{ frist_id: 1, dager: 1 }])).toEqual(beloep(100_000));
  });

  it('DF-04: et avslag er 0 kr', () => {
    expect(verdiAv([{ frist_id: 1, dager: 14 }], SATSENE, { dager: 0 })).toEqual(beloep(0));
  });

  it('DF-05: dagene for hver frist ganges med satsen for fristen og summeres', () => {
    const frister = [
      { frist_id: 1, dager: 14 },
      { frist_id: 2, dager: 10 },
    ];
    expect(verdiAv(frister)).toEqual(beloep(1_900_000));
  });

  it.each([
    ['DF-06: fristen er uten dagmulkt, eller satsen mangler', { frist_id: 2, dager: 7 }],
    ['KA-U79: fristen er ikke registrert', { nummer: '4', navn: 'Rekkverket', dager: 5 }],
  ])('%s: verdien er ukjent, og gulvet er dagene for den andre fristen', (_, frist) => {
    const satsene = new Map([
      [1, 100_000],
      [2, null],
    ]);
    expect(verdiAv([{ frist_id: 1, dager: 10 }, frist], satsene)).toEqual({
      beloep: null,
      gulv: 1_000_000,
    });
  });
});

/**
 * Linjene verdien er regnet av, som pakken til godkjenning viser (U-10 i BF-45): dagene,
 * satsen og verdien for hver frist i rekkefølgen i brevet, fra laget som gir verdien.
 * Kildene er GFK-U55, GFK-U20, GFK-U21, GFK-U3 og KA-U79 for linjene, og presiseringen 24.09
 * («det største gjelder») for laget.
 */
describe('linjene i verdien for fullmakten (U-10 i BF-45)', () => {
  const FRISTSVAR = {
    spor: 'frist',
    varsel_i_tide: true,
    spesifisering_i_tide: true,
    hindring: true,
  };
  const linjene = (krav: object, svar: Record<string, unknown>, g: Map<number, number | null>) => {
    const u = utledning([KRAV_PAABEROPELSE, krav]);
    return fullmaktsverdi([svarutkast(svar, u)], u, g, regler);
  };

  it('GFK-U21, GFK-U20, KA-U79: hver frist står med dagene, satsen og verdien, eller uten sats når den ikke kan verdsettes', () => {
    const krav = {
      ...KRAV_FRIST,
      innhold: {
        frister: [
          { frist_id: 1, dager: 20 },
          { frist_id: 2, dager: 7 },
          { nummer: '4', navn: 'Rekkverket', dager: 5 },
        ],
      },
    };
    const v = linjene(
      krav,
      FRISTSVAR,
      new Map([
        [1, SATS],
        [2, null],
      ])
    );
    expect(v).toEqual({
      beloep: null,
      gulv: 20 * SATS,
      forhold: { art: 'ubesvart' },
      deler: [{ spor: 'frist', kilde: 'svaret', beloep: null, ukjent: 'dager_ikke_verdsatt' }],
      frister: [
        { fristId: 1, dager: 20, sats: SATS, verdi: 20 * SATS },
        {
          fristId: 2,
          dager: 7,
          sats: null,
          verdi: null,
        },
        {
          fristId: null,
          dager: 5,
          sats: null,
          verdi: null,
        },
      ],
    });
  });

  it('GFK-U3: null dager har verdien 0, også uten sats', () => {
    const avslag = linjene(KRAV_FRIST, { ...FRISTSVAR, dager: 0 }, new Map([[1, null]]));
    expect(avslag).toMatchObject({ beloep: 0, gulv: 0 });
    expect(avslag.frister).toEqual([{ fristId: 1, dager: 0, sats: null, verdi: 0 }]);
  });

  it('presiseringen 24.09: linjene er fra laget som gir den største verdien, her det subsidiære', () => {
    // Som «det største gjelder» over: måtte forstå 5 dager etter § 33.6.1, subsidiært 15.
    const v = linjene(
      KRAV_FRIST,
      { ...FRISTSVAR, spesifisering_i_tide: false, maatte_forstaa: 5, dager: 15 },
      new Map([[1, SATS]])
    );
    expect(v).toEqual({
      beloep: 15 * SATS,
      gulv: 15 * SATS,
      forhold: { art: 'ubesvart' },
      deler: [{ spor: 'frist', kilde: 'svaret', beloep: 15 * SATS, ukjent: null }],
      frister: [
        {
          fristId: 1,
          dager: 15,
          innsigelser: ['33.6.1'],
          sats: SATS,
          verdi: 15 * SATS,
        },
      ],
    });
  });

  it('GFK-U4: har bare det subsidiære laget dager som ikke kan verdsettes, er linjene fra det', () => {
    // Prinsipalt 0 dager (måtte forstå 0 etter § 33.6.1), subsidiært 15 for en frist som ikke er registrert.
    const krav = {
      ...KRAV_FRIST,
      innhold: { frister: [{ nummer: '4', navn: 'Rekkverket', dager: 15 }] },
    };
    const v = linjene(
      krav,
      { ...FRISTSVAR, spesifisering_i_tide: false, maatte_forstaa: 0, dager: 15 },
      new Map()
    );
    expect(v).toEqual({
      beloep: null,
      gulv: 0,
      forhold: { art: 'ubesvart' },
      deler: [{ spor: 'frist', kilde: 'svaret', beloep: null, ukjent: 'dager_ikke_verdsatt' }],
      frister: [
        {
          fristId: null,
          dager: 15,
          innsigelser: ['33.6.1'],
          sats: null,
          verdi: null,
        },
      ],
    });
  });

  it('godkjenner brevet forholdet, står dagene i TEs krav som linjer når fristsporet ikke besvares (presiseringen 24.09)', () => {
    const u = utledning([KRAV_PAABEROPELSE, KRAV_FRIST]);
    const v = fullmaktsverdi([svarutkast(FORHOLD_GODKJENT, u)], u, new Map([[1, SATS]]), regler);
    // Vederlagskravet er ikke sendt og kan ikke verdsettes, så bare gulvet er tallfestet.
    expect(v).toEqual({
      beloep: null,
      gulv: 20 * SATS,
      deler: [
        { spor: 'vederlag', kilde: 'kravet', beloep: null, ukjent: 'krav_ikke_sendt' },
        { spor: 'frist', kilde: 'kravet', beloep: 20 * SATS, ukjent: null },
      ],
      frister: [{ fristId: 1, dager: 20, sats: SATS, verdi: 20 * SATS }],
    });
  });
});
