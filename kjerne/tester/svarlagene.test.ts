/**
 * Lagene i svaret: et frist- eller vederlagssvar som ikke er ferdig utfylt, forutsetningene i
 * forholdssvaret, spørsmålene regelen krever svar på og lagene i utregningen.
 * Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import {
  kontrollerOppgjoersformen,
  stiltIKravposten,
  ubesvartIKravposten,
} from '../regler/vederlag.ts';
import {
  kravposterI,
  postenSomStandpunktetGjelder,
  utregningIVederlaget,
} from '../spor/vederlag/format.ts';
import { innholdIFristen, utregningIFristen } from '../spor/frist/format.ts';
import { prinsipaltAvslaatteDager } from '../spor/frist/utledning.ts';
import { enighetsgrunnlag } from '../frosset/standpunkt.ts';
import { virkningen } from '../frosset/byggeklosser.ts';
import { beloep } from '../regler/beloep.ts';
import type { Blankettledd, Journalrad, Krav, Svar } from '../typer.ts';
import { lagForUtkastet } from '../kommandoer/lag.ts';
import { P1, medKravpostIder, medP1 } from './klient.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { KJERNE } from '../versjon.ts';
import { lagFraForholdet } from '../spor/forhold/frysing.ts';
import {
  type Data,
  FRISTKRAV,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  svar,
  tekst,
  tilbud as tilbudUtenSaerskilt,
} from './brevsak.ts';

const tilbud = (beloep?: number, rest: Data = {}): Data => {
  const { saerskilt: gammelPost, ...innhold } = rest;
  const krav = tilbudUtenSaerskilt(beloep, innhold);
  if (!gammelPost) return krav;
  return {
    ...krav,
    kravposter: [
      ...((krav.kravposter as Data[] | undefined) ?? []),
      {
        beskrivelse: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
        saerskilt: 'produktivitet',
        ...(gammelPost as { produktivitet: Data }).produktivitet,
        varsler: [{ hjemmel: '34.1.3', kravet: true }],
      },
    ],
  };
};

const medSaerskiltSvar = (vurderinger: Data, gjelder: string): Data => {
  const post: Data = { gjelder };
  const hoved: Data = {};
  for (const [felt, verdi] of Object.entries(vurderinger)) {
    if (felt.startsWith('produktivitet_')) {
      const navn = felt.slice('produktivitet_'.length);
      post[navn === 'varslet_i_tide' ? 'saerskilt_varslet_i_tide' : navn] = verdi;
    } else hoved[felt] = verdi;
  }
  return { ...hoved, kravposter: [...((hoved.kravposter as Data[] | undefined) ?? []), post] };
};

describe('lagene i et fristsvar som ikke er ferdig utfylt (M-8 i BF-20, KA-U78, OV-U32, OV-U33)', () => {
  /** Forholdet, BHs svar på det og fristkravet med varselet etter § 33.4 i et tidligere brev. */
  const saken = (forhold: Data) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, ...forhold })],
    });
    s.send('TE', FRISTKRAV);
    return s;
  };
  const lagene = (s: ReturnType<typeof sak>, vurderinger: Data) =>
    lagForUtkastet(
      svar('frist', s.krav('frist'), vurderinger) as Svarutkast & { spor: 'frist' },
      s.u(),
      KJERNE.regler
    ).standpunkter.map(({ art, hjemmel, gjelder, iBrevet, ...rest }) => ({
      standpunkt: [art, hjemmel].filter(Boolean).join(' '),
      ...(gjelder === undefined ? {} : { gjelder: gjelder === fristen(s) ? 'fristen' : gjelder }),
      // VS-U108: bare standpunktet som ikke står i brevet, viser feltet.
      ...(iBrevet ? {} : { iBrevet }),
      ...rest,
    }));
  const fristen = (s: ReturnType<typeof sak>) =>
    innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0]!.id;

  it('kontrollsak: med godkjent forhold og ingenting besvart står spørsmålene ubesvart og uten virkning, og dagene uten lag og uten forutsetninger (S1-A, #1925)', () => {
    const s = saken({ resultat: 'godkjent' });
    expect(lagene(s, { frister: [{}] })).toEqual([
      {
        standpunkt: 'rettidighet 33.4',
        iBrevet: false,
        besvart: false,
        virkning: 'uten_virkning',
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'hindring',
        besvart: false,
        virkning: 'uten_virkning',
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'spesifisering',
        iBrevet: false,
        besvart: false,
        virkning: 'uten_virkning',
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'dager',
        gjelder: 'fristen',
        besvart: false,
        virkning: 1,
        etikett: null,
        forutsetninger: [],
      },
    ]);
  });

  it.each([true, false])(
    'KA-U84: hindringen i utkastet får vilkåret fra varselet når varselet kom i tide = %s',
    (fristVarselOk) => {
      const s = saken({ resultat: 'godkjent' });
      const punkter = lagene(s, {
        frist_varsel_ok: fristVarselOk,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: true,
        frister: [{ dager: 10 }],
      });
      const vilkaar = fristVarselOk ? [] : [{ innsigelse: '33.4' }];
      expect(punkter.find((p) => p.standpunkt === 'hindring')).toMatchObject({
        besvart: true,
        virkning: fristVarselOk ? 'uten_virkning' : 2,
        forutsetninger: vilkaar,
      });
      expect(punkter.find((p) => p.standpunkt === 'dager')?.forutsetninger).toEqual(vilkaar);
    }
  );

  it('KA-U78: varselet for sent, ikke hindret og spesifisert for sent gir fire lag, med innsigelsene foran i brevets rekkefølge', () => {
    const s = saken({ resultat: 'godkjent' });
    const lag = lagene(s, {
      frist_varsel_ok: false,
      vilkar_oppfylt: false,
      spesifisert_krav_ok: false,
      frister: [{ dager: 10, dager_maatte_forstaa: 5 }],
    });
    expect(lag.map((l) => [l.standpunkt, l.virkning, l.etikett, l.forutsetninger])).toEqual([
      ['rettidighet 33.4', 1, 'prinsipalt', []],
      ['hindring', 2, 'subsidiært', [{ innsigelse: '33.4' }]],
      [
        'spesifisering',
        3,
        'videre subsidiært',
        [{ innsigelse: '33.4' }, { innsigelse: 'hindring' }],
      ],
      [
        'dager',
        4,
        'videre subsidiært',
        [{ innsigelse: '33.4' }, { innsigelse: 'hindring' }, { innsigelse: '33.6.1' }],
      ],
    ]);
    expect(lag.at(-1)!.besvart).toBe(true);
  });

  it('varselet i tide og hindret er uten virkning og ingen forutsetning for dagene (OV-U33)', () => {
    const s = saken({ resultat: 'godkjent' });
    const lag = lagene(s, {
      frist_varsel_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: true,
      frister: [{ dager: 20 }],
    });
    expect(lag.map((l) => [l.standpunkt, l.virkning, l.etikett, l.forutsetninger])).toEqual([
      ['rettidighet 33.4', 'uten_virkning', null, []],
      ['hindring', 'uten_virkning', null, []],
      ['spesifisering', 'uten_virkning', null, []],
      ['dager', 1, null, []],
    ]);
  });

  it('VS-U108: varselet etter § 33.4 i tide uten påberopelse før står ikke i brevet, og for sent står det (#2736)', () => {
    const s = saken({ resultat: 'godkjent' });
    const varselet = (iTide: boolean) =>
      lagene(s, { frist_varsel_ok: iTide, frister: [{}] }).find(
        (p) => p.standpunkt === 'rettidighet 33.4'
      );
    expect(varselet(true)).toMatchObject({ besvart: true, iBrevet: false });
    expect(varselet(false)).not.toHaveProperty('iBrevet');
  });

  it('avslått forhold står foran sporet: dagene står subsidiært med avslaget foran (OV-U32, S1-A)', () => {
    const s = saken({ resultat: 'avslaatt' });
    expect(lagene(s, { vilkar_oppfylt: false, frister: [{}] })).toEqual([
      {
        standpunkt: 'rettidighet 33.4',
        iBrevet: false,
        besvart: false,
        virkning: 'uten_virkning',
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'hindring',
        besvart: true,
        virkning: 2,
        etikett: 'subsidiært',
        forutsetninger: [{ grunn: 'avslaatt' }],
      },
      {
        standpunkt: 'spesifisering',
        iBrevet: false,
        besvart: false,
        virkning: 'uten_virkning',
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'dager',
        gjelder: 'fristen',
        besvart: false,
        virkning: 3,
        etikett: 'videre subsidiært',
        forutsetninger: [{ grunn: 'avslaatt' }, { innsigelse: 'hindring' }],
      },
    ]);
  });

  it.each([
    ['avslått', { resultat: 'avslaatt' }, [{ grunn: 'avslaatt' }]],
    [
      'prekludert',
      { resultat: 'godkjent', grunnlag_varslet_i_tide: false },
      [{ grunn: 'prekludert' }],
    ],
  ])(
    'LV-U85 punkt 11: med forholdet %s står en oppfylt hindring i sporets første lag, og varselet i tide uten lag (OV-U42)',
    (_n, forhold, forutsetninger) => {
      const s = saken(forhold);
      const lag = lagene(s, {
        frist_varsel_ok: true,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: true,
        frister: [{ dager: 20 }],
      });
      expect(lag.map((l) => [l.standpunkt, l.virkning, l.etikett, l.forutsetninger])).toEqual([
        ['rettidighet 33.4', 'uten_virkning', null, []],
        ['hindring', 2, 'subsidiært', forutsetninger],
        ['spesifisering', 'uten_virkning', null, []],
        ['dager', 2, 'subsidiært', forutsetninger],
      ]);
    }
  );

  // Fristen kan stå uten feltet eller med null, og begge fylles med 0 dager (#1971). Testen
  // ser at `lagene` ikke kaster, så feilinnføringene feiler på en assertion.
  it.each([
    ['uten feltet', {}],
    ['med null', { dager_maatte_forstaa: null }],
  ])(
    'spesifisert for sent uten dagene byggherren måtte forstå, %s, gir lagene, med spesifiseringen besvart (#1925)',
    (_, frist) => {
      const s = saken({ resultat: 'godkjent' });
      const v = { spesifisert_krav_ok: false, frister: [frist] };
      expect(() => lagene(s, v)).not.toThrow();
      expect(lagene(s, v).map((l) => [l.standpunkt, l.besvart, l.virkning])).toEqual([
        ['rettidighet 33.4', false, 'uten_virkning'],
        ['hindring', false, 'uten_virkning'],
        ['spesifisering', true, 1],
        ['dager', false, 2],
      ]);
    }
  );

  it('når kravet svarer på forespørselen, står spørsmålet om forespørselen ubesvart og spesifiseringen ikke (KA-U78 siste setning, #1925)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }),
      ],
    });
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    s.send('TE', FRISTKRAV);
    expect(lagene(s, { frister: [{}] }).map((l) => [l.standpunkt, l.besvart])).toEqual([
      ['rettidighet 33.4', false],
      ['rettidighet 33.6.2', false],
      ['hindring', false],
      ['dager', false],
    ]);
    expect(
      lagene(s, { foresporsel_svar_ok: true, frister: [{}] }).find(
        (l) => l.standpunkt === 'rettidighet 33.6.2'
      )?.besvart,
      'besvart'
    ).toBe(true);
  });

  it('vurderingene må være én per frist i kravet, som i svaret (KA-U74)', () => {
    const s = saken({ resultat: 'godkjent' });
    expect(() => lagene(s, {})).toThrow(UgyldigVurdering);
  });
});

describe('forutsetningene i forholdssvaret (#2181, OV-U32, OV-U33, GR-U11)', () => {
  const saken = (varsling: boolean) => {
    const s = sak();
    s.send(
      'TE',
      varsling
        ? PAABEROPELSE
        : {
            type: 'krav',
            spor: 'forhold',
            innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
          }
    );
    return s;
  };
  const lagene = (s: ReturnType<typeof sak>, vurderinger: Data) =>
    lagForUtkastet(
      svar('forhold', s.krav('forhold'), vurderinger) as Svarutkast & { spor: 'forhold' },
      s.u(),
      KJERNE.regler
    );

  it('stiller varselet etter punkt 32.2 også der varslingsplikten ikke gjelder, og når det er besvart (VS-U167, #2279)', () => {
    const spoersmaal = (lag: ReturnType<typeof lagene>) => lag.stilt.map((x) => x.spoersmaal);
    expect(spoersmaal(lagene(saken(true), {}))).toEqual(['grunnlag_varslet_i_tide', 'resultat']);
    expect(
      spoersmaal(lagene(saken(true), { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }))
    ).toEqual(['grunnlag_varslet_i_tide', 'resultat']);
    expect(spoersmaal(lagene(saken(false), {})), 'svikt').toEqual([
      'grunnlag_varslet_i_tide',
      'resultat',
    ]);
  });

  it('har varslingsplikt og en virksom innsigelse etter 32.2, så forholdet får forutsetningen med varselet som kilde', () => {
    const s = saken(true);
    const lag = lagene(s, { grunnlag_varslet_i_tide: false });
    expect(lag.standpunkter.find((x) => x.art === 'rettidighet')).toMatchObject({
      hjemmel: '32.2',
    });
    expect(lag.standpunkter.find((x) => x.art === 'rettidighet')).not.toHaveProperty('gjelder');
    expect(lag.standpunkter.find((x) => x.art === 'forhold')).toMatchObject({
      besvart: false,
      virkning: 2,
      etikett: 'subsidiært',
      forutsetninger: [{ innsigelse: '32.2', gjelder: s.krav('forhold') }],
    });
  });

  it.each([
    [true, true],
    [true, undefined],
    [false, true],
    [false, undefined],
  ])(
    'uten virksom innsigelse gir varslingsplikt %s og i tide %s ingen forutsetning',
    (varsling, iTide) => {
      const s = saken(varsling);
      const lag = lagene(s, {
        resultat: 'avslaatt',
        ...(iTide === undefined ? {} : { grunnlag_varslet_i_tide: iTide }),
      });
      expect(lag.standpunkter.find((x) => x.art === 'forhold')).toMatchObject({
        besvart: true,
        virkning: 1,
        etikett: null,
        forutsetninger: [],
      });
    }
  );

  it('har bare egne lag selv om det tidligere svaret på forholdet opptok to lag', () => {
    const s = saken(true);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'forhold',
          s.krav('forhold'),
          {
            resultat: 'avslaatt',
            grunnlag_varslet_i_tide: false,
          },
          undefined,
          'Pålegget innebærer ingen endring.'
        ),
      ],
    });
    expect(
      lagene(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }).standpunkter.find(
        (x) => x.art === 'forhold'
      )?.virkning
    ).toBe(2);
  });

  it('skiller ubesvarte spørsmål fra svar kontrollen ikke godtar', () => {
    const s = saken(true);
    expect(lagene(s, {}).ubesvart).toEqual([
      { spoersmaal: 'grunnlag_varslet_i_tide' },
      { spoersmaal: 'resultat' },
    ]);
    expect(lagene(s, {}).ugyldig).toEqual([]);
    expect(lagene(s, { grunnlag_varslet_i_tide: 'ukjent', resultat: 'ukjent' }).ugyldig).toEqual([
      { spoersmaal: 'resultat' },
      { spoersmaal: 'grunnlag_varslet_i_tide' },
    ]);
    expect(lagene(s, { grunnlag_varslet_i_tide: true, resultat: 'ukjent' }).ugyldig).toEqual([
      { spoersmaal: 'resultat' },
    ]);
  });
});

describe('lagene i et vederlagssvar som ikke er ferdig utfylt (OV-U32, OV-U33, S1-A og S2-A i #1400)', () => {
  const sviktkrav = {
    type: 'krav',
    spor: 'forhold',
    innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
  };
  /** Forholdet, BHs svar på det og vederlagskravet. `svikt` gir varslingsplikt etter § 34.1.2. */
  const saken = (forhold: Data, { svikt = true, vederlag = tilbud(100000) as Data } = {}) => {
    const s = sak();
    s.send('TE', svikt ? sviktkrav : PAABEROPELSE);
    s.send('BH', { type: 'brev', svar: [svar('forhold', s.krav('forhold'), forhold)] });
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: vederlag });
    return s;
  };
  const lagene = (s: ReturnType<typeof sak>, vurderinger: Data) =>
    lagForUtkastet(
      svar(
        'vederlag',
        s.krav('vederlag'),
        medKravpostIder(
          kravposterI(s.u().spor.vederlag.gjeldendeKrav!).some(
            (p) => p.saerskilt === 'produktivitet'
          )
            ? medSaerskiltSvar(
                vurderinger,
                kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find(
                  (p) => p.saerskilt === 'produktivitet'
                )!.id
              )
            : vurderinger,
          s.u().spor.vederlag.gjeldendeKrav
        )
      ) as never,
      s.u(),
      KJERNE.regler
    ).standpunkter.map(({ art, hjemmel, gjelder, iBrevet, ...rest }) => {
      // Kravposten står i sin egen test under; her er det lagene som prøves.
      return {
        standpunkt: [
          art,
          hjemmel ??
            kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find((p) => p.id === gjelder)
              ?.saerskilt,
        ]
          .filter(Boolean)
          .join(' '),
        // VS-U108: bare standpunktet som ikke står i brevet, viser feltet.
        ...(iBrevet ? {} : { iBrevet }),
        ...rest,
      };
    });

  it('med to kravposter sier hvert lag for beløpet og oppgjørsformen hvilken kravpost det gjelder (KA-U57 (c) og (d))', () => {
    const s = saken(
      { resultat: 'godkjent' },
      {
        vederlag: {
          kravposter: [
            { beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100000 },
            { beskrivelse: 'Rør', oppgjoersform: 'tilbud', beloep: 40000 },
          ],
        },
      }
    );
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const lag = lagForUtkastet(
      svar(
        'vederlag',
        s.krav('vederlag'),
        medKravpostIder(
          {
            hovedkrav_varslet_i_tide: true,
            kravposter: [
              { gjelder: 'P1', aksepterer: true },
              { gjelder: 'P2', aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
            ],
          },
          s.u().spor.vederlag.gjeldendeKrav
        )
      ) as never,
      s.u(),
      KJERNE.regler
    );
    expect(
      lag.standpunkter
        .filter((x) => x.art === 'beloep' || x.art === 'oppgjoersform')
        .map((x) => [x.art, x.gjelder])
    ).toEqual(
      expect.arrayContaining([
        ['oppgjoersform', p1!.id],
        ['oppgjoersform', p2!.id],
        ['beloep', p1!.id],
        ['beloep', p2!.id],
      ])
    );
  });

  it('kontrollsak: med godkjent forhold og ingenting besvart står oppgjørsformen og beløpet uten lag og uten forutsetninger (#1925)', () => {
    const s = saken({ resultat: 'godkjent' });
    expect(lagene(s, {})).toEqual([
      {
        standpunkt: 'oppgjoersform',
        besvart: false,
        virkning: 1,
        etikett: null,
        forutsetninger: [],
      },
      { standpunkt: 'beloep', besvart: false, virkning: 1, etikett: null, forutsetninger: [] },
    ]);
  });

  it('avslått forhold og ubesvart varsel: beløpet står subsidiært, bare med avslaget foran (S1-A)', () => {
    const s = saken({ resultat: 'avslaatt' });
    expect(lagene(s, P1({ aksepterer: true }))).toEqual([
      {
        standpunkt: 'oppgjoersform',
        besvart: true,
        virkning: 2,
        etikett: 'subsidiært',
        forutsetninger: [{ grunn: 'avslaatt' }],
      },
      {
        standpunkt: 'beloep',
        besvart: false,
        virkning: 2,
        etikett: 'subsidiært',
        forutsetninger: [{ grunn: 'avslaatt' }],
      },
    ]);
  });

  it('avslått forhold og varselet etter § 34.1.2 for sent: beløpet står videre subsidiært med begge innsigelsene foran, før det er besvart', () => {
    const s = saken({ resultat: 'avslaatt' });
    expect(lagene(s, { hovedkrav_varslet_i_tide: false })).toEqual([
      {
        standpunkt: 'rettidighet 34.1.2',
        besvart: true,
        virkning: 2,
        etikett: 'subsidiært',
        forutsetninger: [{ grunn: 'avslaatt' }],
      },
      {
        standpunkt: 'oppgjoersform',
        besvart: false,
        virkning: 3,
        etikett: 'videre subsidiært',
        forutsetninger: [{ grunn: 'avslaatt' }, { innsigelse: '34.1.2' }],
      },
      {
        standpunkt: 'beloep',
        besvart: false,
        virkning: 3,
        etikett: 'videre subsidiært',
        forutsetninger: [{ grunn: 'avslaatt' }, { innsigelse: '34.1.2' }],
      },
    ]);
  });

  it('varselet etter § 34.1.2 i tide er uten virkning og ingen forutsetning for beløpet, og oppgjørsformen står ubesvart (#1925)', () => {
    const s = saken({ resultat: 'godkjent' });
    expect(lagene(s, medP1({ hovedkrav_varslet_i_tide: true }, { vurdering: 'godkjent' }))).toEqual(
      [
        {
          standpunkt: 'rettidighet 34.1.2',
          iBrevet: false,
          besvart: true,
          virkning: 'uten_virkning',
          etikett: null,
          forutsetninger: [],
        },
        {
          standpunkt: 'oppgjoersform',
          besvart: false,
          virkning: 1,
          etikett: null,
          forutsetninger: [],
        },
        { standpunkt: 'beloep', besvart: true, virkning: 1, etikett: null, forutsetninger: [] },
      ]
    );
  });

  it('aksepterer ikke byggherren tilbudet, har kravposten ikke et beløp å besvare (OV-U115 punkt 24)', () => {
    const s = saken({ resultat: 'godkjent' });
    const beloepet = (p1: Data) =>
      lagene(s, P1(p1)).find((x) => x.standpunkt === 'beloep')?.besvart;
    expect(beloepet({ aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' })).toBe(true);
    expect(beloepet({ aksepterer: true }), 'kontrollsak').toBe(false);
  });

  // #1925: utfyllingen skjemaet gjorde selv, står i kjernen, og testen fastholder lagene slik
  // skjemaet viste dem. Laget for oppgjørsformen står uansett svaret (OV-U33, LV-U31). Varselet
  // etter § 34.3.3 og justeringen står med regelen regnet som godtatt, og justeringen i laget
  // etter innsigelsen mot varselet (VS-U56).
  it('i en kravpost etter justerte enhetspriser står oppgjørsformen, varselet etter § 34.3.3 og justeringen ubesvart, i lagene skjemaet viste, før de er besvart (OV-U33, VS-U56, #1925)', () => {
    const s = saken(
      { resultat: 'godkjent' },
      {
        vederlag: {
          kravposter: [
            {
              beskrivelse: 'Spunt',
              oppgjoersform: 'enhetspriser',
              justert: true,
              enhetspris: '100 kr per enhet',
            },
          ],
        },
      }
    );
    expect(lagene(s, { kravposter: [{ gjelder: 'P1' }] })).toEqual([
      {
        standpunkt: 'oppgjoersform',
        besvart: false,
        virkning: 1,
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'rettidighet 34.3.3',
        besvart: false,
        virkning: 1,
        etikett: 'prinsipalt',
        forutsetninger: [],
      },
      {
        standpunkt: 'justering',
        besvart: false,
        virkning: 2,
        etikett: 'subsidiært',
        forutsetninger: [{ innsigelse: '34.3.3' }],
      },
      { standpunkt: 'beloep', besvart: true, virkning: 1, etikett: null, forutsetninger: [] },
    ]);
  });

  it('innsigelsen mot varselet etter § 34.3.3 for én kravpost er forutsetning bare for justeringen i den kravposten, ikke i en annen (OV-U117, VS-U56)', () => {
    const s = saken(
      { resultat: 'godkjent' },
      {
        vederlag: {
          kravposter: [
            {
              beskrivelse: 'Spunt',
              oppgjoersform: 'enhetspriser',
              justert: true,
              enhetspris: '100 kr per enhet',
            },
            {
              beskrivelse: 'Peler',
              oppgjoersform: 'enhetspriser',
              justert: true,
              enhetspris: '100 kr per enhet',
            },
          ],
        },
      }
    );
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const lag = lagForUtkastet(
      svar(
        'vederlag',
        s.krav('vederlag'),
        medKravpostIder(
          {
            kravposter: [
              { gjelder: 'P1', aksepterer: true, varslet_i_tide: false, godtar_justering: false },
              {
                gjelder: 'P2',
                aksepterer: false,
                oensket_oppgjoersform: 'regningsarbeid',
                varslet_i_tide: true,
                godtar_justering: false,
              },
            ],
          },
          s.u().spor.vederlag.gjeldendeKrav
        )
      ) as never,
      s.u(),
      KJERNE.regler
    );
    const justeringen = (id: string) =>
      lag.standpunkter.find((x) => x.art === 'justering' && x.gjelder === id);
    expect([justeringen(p1!.id)?.virkning, justeringen(p2!.id)?.virkning]).toEqual([1, 2]);
    expect(justeringen(p1!.id)?.forutsetninger).toEqual([]);
    expect(justeringen(p2!.id)?.forutsetninger).toEqual([{ oppgjoersform: p2!.id }]);
  });

  it('kontrollsak: med oppgjørsformen godtatt og varselet og justeringen besvart står de besvart (#1925)', () => {
    const s = saken(
      { resultat: 'godkjent' },
      {
        vederlag: {
          kravposter: [
            {
              beskrivelse: 'Spunt',
              oppgjoersform: 'enhetspriser',
              justert: true,
              enhetspris: '100 kr per enhet',
            },
          ],
        },
      }
    );
    expect(
      lagene(s, {
        kravposter: [
          { gjelder: 'P1', aksepterer: true, varslet_i_tide: true, godtar_justering: true },
        ],
      }).map((l) => [l.standpunkt, l.besvart])
    ).toEqual([
      ['oppgjoersform', true],
      ['rettidighet 34.3.3', true],
      ['justering', true],
      ['beloep', true],
    ]);
  });

  it('preklusjon etter § 32.2 og avslag står foran sporet i brevets rekkefølge (OV-U32)', () => {
    const s = saken({ resultat: 'avslaatt', grunnlag_varslet_i_tide: false }, { svikt: false });
    expect(lagene(s, {})).toEqual([
      {
        standpunkt: 'oppgjoersform',
        besvart: false,
        virkning: 3,
        etikett: 'videre subsidiært',
        forutsetninger: [{ grunn: 'prekludert' }, { grunn: 'avslaatt' }],
      },
      {
        standpunkt: 'beloep',
        besvart: false,
        virkning: 3,
        etikett: 'videre subsidiært',
        forutsetninger: [{ grunn: 'prekludert' }, { grunn: 'avslaatt' }],
      },
    ]);
  });

  it('§ 34.1.3 rammer bare posten etter annet ledd, og justeringen ellers er upåvirket eller har bare avslaget foran (OV-U22, OV-U27, OV-U33)', () => {
    const krav = {
      svikt: false,
      vederlag: tilbud(150000, {
        saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
      }),
    };
    const avslaatt = saken({ resultat: 'avslaatt', grunnlag_varslet_i_tide: true }, krav);
    expect(
      lagene(avslaatt, { produktivitet_varslet_i_tide: false }).map((x) => [
        x.standpunkt,
        x.virkning,
        x.forutsetninger,
      ])
    ).toEqual([
      ['oppgjoersform', 2, [{ grunn: 'avslaatt' }]],
      ['beloep', 2, [{ grunn: 'avslaatt' }]],
      ['rettidighet 34.1.3', 2, [{ grunn: 'avslaatt' }]],
      ['oppgjoersform produktivitet', 3, [{ grunn: 'avslaatt' }, { innsigelse: '34.1.3' }]],
      ['beloep produktivitet', 3, [{ grunn: 'avslaatt' }, { innsigelse: '34.1.3' }]],
    ]);
    const s = saken({ resultat: 'godkjent', grunnlag_varslet_i_tide: true }, krav);
    expect(lagene(s, { produktivitet_varslet_i_tide: false })).toEqual([
      {
        standpunkt: 'oppgjoersform',
        besvart: false,
        virkning: 'upaavirket',
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'beloep',
        besvart: false,
        virkning: 'upaavirket',
        etikett: null,
        forutsetninger: [],
      },
      {
        standpunkt: 'rettidighet 34.1.3',
        besvart: true,
        virkning: 1,
        etikett: 'prinsipalt',
        forutsetninger: [],
      },
      {
        standpunkt: 'oppgjoersform produktivitet',
        besvart: false,
        virkning: 2,
        etikett: 'subsidiært',
        forutsetninger: [{ innsigelse: '34.1.3' }],
      },
      {
        standpunkt: 'beloep produktivitet',
        besvart: false,
        virkning: 2,
        etikett: 'subsidiært',
        forutsetninger: [{ innsigelse: '34.1.3' }],
      },
    ]);
  });

  it('§ 34.1.3 er ikke forutsetning for justeringen i en kravpost etter en beregningsregel, selv i et senere lag (OV-U22, VS-U5, VS-U56)', () => {
    const s = saken(
      { resultat: 'godkjent', grunnlag_varslet_i_tide: true },
      {
        svikt: false,
        vederlag: {
          kravposter: [
            {
              beskrivelse: 'Spunt',
              oppgjoersform: 'enhetspriser',
              justert: true,
              enhetspris: '100 kr per enhet',
            },
            {
              beskrivelse: 'Nedsatt produktivitet',
              saerskilt: 'produktivitet',
              oppgjoersform: 'tilbud',
              beloep: 40000,
            },
          ],
        },
      }
    );
    const [p1] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const lag = lagForUtkastet(
      svar(
        'vederlag',
        s.krav('vederlag'),
        medKravpostIder(
          {
            kravposter: [
              { gjelder: 'P2', saerskilt_varslet_i_tide: false },
              {
                gjelder: 'P1',
                aksepterer: false,
                oensket_oppgjoersform: 'regningsarbeid',
                varslet_i_tide: true,
                godtar_justering: false,
              },
            ],
          },
          s.u().spor.vederlag.gjeldendeKrav
        )
      ) as never,
      s.u(),
      KJERNE.regler
    );
    const finn = (art: string, hjemmel?: string) =>
      lag.standpunkter.find(
        (x) => x.art === art && (hjemmel === undefined || x.hjemmel === hjemmel)
      )!;
    // Forutsetningen for prøven: justeringen står i et senere lag enn innsigelsen etter § 34.1.3.
    expect([finn('rettidighet', '34.1.3').virkning, finn('justering').virkning]).toEqual([1, 2]);
    expect(finn('justering').forutsetninger).toEqual([{ oppgjoersform: p1!.id }]);
  });

  it('med § 34.1.2 og § 34.1.3 for sent har posten begge innsigelsene foran, og justeringen ellers bare § 34.1.2', () => {
    const s = saken(
      { resultat: 'godkjent' },
      {
        vederlag: tilbud(150000, {
          saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
        }),
      }
    );
    const l = lagene(s, { hovedkrav_varslet_i_tide: false, produktivitet_varslet_i_tide: false });
    expect(l.map((x) => [x.standpunkt, x.virkning, x.forutsetninger])).toEqual([
      ['rettidighet 34.1.2', 1, []],
      ['oppgjoersform', 2, [{ innsigelse: '34.1.2' }]],
      ['beloep', 2, [{ innsigelse: '34.1.2' }]],
      ['rettidighet 34.1.3', 2, [{ innsigelse: '34.1.2' }]],
      ['oppgjoersform produktivitet', 3, [{ innsigelse: '34.1.2' }, { innsigelse: '34.1.3' }]],
      ['beloep produktivitet', 3, [{ innsigelse: '34.1.2' }, { innsigelse: '34.1.3' }]],
    ]);
  });

  it('det ferdige svaret har de samme lagene som brevet fryser når det sendes (MM-U9)', () => {
    const s = saken({ resultat: 'avslaatt' });
    const vurderinger = {
      hovedkrav_varslet_i_tide: false,
      ...P1({ aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60000 }),
    };
    const foer = lagene(s, vurderinger);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', s.krav('vederlag'), vurderinger, {
          resultat: 'avslaatt',
          godkjent_beloep: 0,
          subsidiaert_resultat: 'delvis_godkjent',
          subsidiaert_godkjent_beloep: 60000,
        }),
      ],
    });
    const u = s.u();
    const g = u.spor.forhold.gjeldendeSvar!;
    const forskyvning = lagFraForholdet(g, g.beslutningsgrunnlag);
    const frosset = u.spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.virkninger;
    expect(foer.map((l) => l.virkning)).toEqual(
      frosset.map((v) => (typeof v.virkning === 'number' ? v.virkning + forskyvning : v.virkning))
    );
    expect(foer.at(-1)).toMatchObject({ besvart: true, etikett: 'videre subsidiært' });
  });

  describe('den særskilte posten med oppgjørsform (OV-U106, OV-U115 spørsmål 3, OV-U33, #1294)', () => {
    const medPost = (post: Data) =>
      saken(
        { resultat: 'godkjent', grunnlag_varslet_i_tide: true },
        { svikt: false, vederlag: tilbud(150000, { saerskilt: { produktivitet: post } }) }
      );
    const etterRegning = { oppgjoersform: 'regningsarbeid', kostnadsoverslag: 60000 };
    const tilbudet = { oppgjoersform: 'tilbud', beloep: 40000 };
    const iPosten = (s: ReturnType<typeof sak>, vurderinger: Data) =>
      lagene(s, vurderinger)
        .filter((l) => l.standpunkt.endsWith('produktivitet') || l.standpunkt.endsWith('34.1.3'))
        .map((l) => [l.standpunkt, l.besvart, l.virkning, l.forutsetninger]);
    const utkastlag = (s: ReturnType<typeof sak>, vurderinger: Data) =>
      lagForUtkastet(
        svar(
          'vederlag',
          s.krav('vederlag'),
          medKravpostIder(
            kravposterI(s.u().spor.vederlag.gjeldendeKrav!).some(
              (p) => p.saerskilt === 'produktivitet'
            )
              ? medSaerskiltSvar(
                  vurderinger,
                  kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find(
                    (p) => p.saerskilt === 'produktivitet'
                  )!.id
                )
              : vurderinger,
            s.u().spor.vederlag.gjeldendeKrav
          )
        ) as never,
        s.u(),
        KJERNE.regler
      );

    it('et tomt utkast på en post etter en beregningsregel gir lagene, med oppgjørsformen ubesvart foran beløpet uten beløp (OV-U33, OV-U115 punkt 5)', () => {
      expect(() => utkastlag(medPost(etterRegning), {}), 'kjernen kaster ikke').not.toThrow();
      expect(iPosten(medPost(etterRegning), {})).toEqual([
        ['oppgjoersform produktivitet', false, 1, []],
        ['beloep produktivitet', true, 1, []],
      ]);
    });

    it('varselet etter § 34.1.3 for sent uten fast sum: oppgjørsformen står med begrensning for påløpte utgifter (VS-U146 punkt 15, VS-U165)', () => {
      const forventet = [
        ['rettidighet 34.1.3', true, 1, []],
        ['oppgjoersform produktivitet', true, 'upaavirket', []],
        ['beloep produktivitet', true, 2, []],
      ];
      expect(
        () =>
          utkastlag(medPost(etterRegning), {
            produktivitet_varslet_i_tide: false,
            produktivitet_aksepterer: true,
          }),
        'kjernen kaster ikke'
      ).not.toThrow();
      expect(
        iPosten(medPost(etterRegning), {
          produktivitet_varslet_i_tide: false,
          produktivitet_aksepterer: true,
        })
      ).toEqual(forventet);
      expect(
        iPosten(medPost(tilbudet), {
          produktivitet_varslet_i_tide: false,
          produktivitet_aksepterer: false,
          produktivitet_oensket_oppgjoersform: 'regningsarbeid',
        }),
        'tilbudet ikke akseptert'
      ).toEqual([
        ['rettidighet 34.1.3', true, 1, []],
        ['oppgjoersform produktivitet', true, 1, []],
        ['beloep produktivitet', true, 2, []],
      ]);
    });

    it('tilbudet ikke akseptert uten oppgjørsformen byggherren mener: spørsmålet står ubesvart, og lagene regnes (#2140)', () => {
      expect(
        () => utkastlag(medPost(tilbudet), { produktivitet_aksepterer: false }),
        'kjernen kaster ikke'
      ).not.toThrow();
      const s = medPost(tilbudet);
      const p2 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id;
      const lag = utkastlag(s, { produktivitet_aksepterer: false });
      expect(lag.ubesvart).toContainEqual({ spoersmaal: 'oensket_oppgjoersform', gjelder: p2 });
      expect(
        lag.standpunkter.find((x) => x.art === 'oppgjoersform' && x.gjelder === p2)
      ).toMatchObject({
        besvart: false,
      });
    });

    it('en oppgjørsform kjernen avviser for posten, står i ugyldig, og lagene regnes uten den (#2171, OV-U115 punkt 1)', () => {
      expect(
        () =>
          utkastlag(medPost(etterRegning), {
            produktivitet_aksepterer: false,
            produktivitet_oensket_oppgjoersform: 'regningsarbeid',
          }),
        'kjernen kaster ikke'
      ).not.toThrow();
      const s = medPost(etterRegning);
      const p2 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id;
      const lag = utkastlag(s, {
        produktivitet_aksepterer: false,
        produktivitet_oensket_oppgjoersform: 'regningsarbeid',
      });
      expect(lag.ugyldig).toContainEqual({ spoersmaal: 'oensket_oppgjoersform', gjelder: p2 });
      expect(lag.standpunkter.some((x) => x.art === 'oppgjoersform' && x.gjelder === p2)).toBe(
        true
      );
    });
  });
});

/**
 * #2025 punkt 3: kjernen sier hvilke spørsmål regelen krever svar på i et svarutkast, og som er
 * ubesvart (`ubesvart` i `Utkastlag`). Forventningene har kilden i bestemmelsen kontrollen viser
 * til, og hvert tilfelle prøves mot avvisningen når utkastet sendes: kjernen avviser feltet med
 * «mangler». Prøven utelater rigg og drift og en revisjon av svaret.
 */
describe('spørsmålene regelen krever svar på i et svarutkast (#2025)', () => {
  const sviktkrav = {
    type: 'krav',
    spor: 'forhold',
    innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
  };
  /** Forholdet godkjent, og kravet i sporet. `svikt` gir varslingsplikt etter § 34.1.2. */
  const saken = (krav: Data, svikt = false) => {
    const s = sak();
    s.send('TE', svikt ? sviktkrav : PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'forhold',
          s.krav('forhold'),
          svikt ? { resultat: 'godkjent' } : { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }
        ),
      ],
    });
    s.send('TE', krav);
    return s;
  };
  const vederlagskravet = (innhold: Data): Data => ({ type: 'krav', spor: 'vederlag', innhold });
  const utkastet = (s: ReturnType<typeof sak>, spor: 'frist' | 'vederlag', vurderinger: Data) =>
    svar(
      spor,
      s.krav(spor),
      spor === 'vederlag'
        ? medKravpostIder(
            kravposterI(s.u().spor.vederlag.gjeldendeKrav!).some(
              (p) => p.saerskilt === 'produktivitet'
            )
              ? medSaerskiltSvar(
                  vurderinger,
                  kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find(
                    (p) => p.saerskilt === 'produktivitet'
                  )!.id
                )
              : vurderinger,
            s.u().spor.vederlag.gjeldendeKrav
          )
        : vurderinger
    );
  /** Spørsmålene i `liste` med kravposten og fristen som betegnelse, så forventningen kan leses. */
  const spoersmaalene = (
    s: ReturnType<typeof sak>,
    spor: 'frist' | 'vederlag',
    vurderinger: Data,
    liste: 'ubesvart' | 'stilt' | 'ugyldig'
  ) => {
    const ider = new Map<string, string>([
      ...(s.u().spor.vederlag.gjeldendeKrav
        ? kravposterI(s.u().spor.vederlag.gjeldendeKrav!)
        : []
      ).map((p) => [p.id, p.betegnelse] as [string, string]),
      ...(s.u().spor.frist.gjeldendeKrav
        ? innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister.map(
            (f, i) => [f.id, `frist ${i + 1}`] as [string, string]
          )
        : []),
    ]);
    let lag: ReturnType<typeof lagForUtkastet>;
    try {
      lag = lagForUtkastet(utkastet(s, spor, vurderinger) as Svarutkast, s.u(), KJERNE.regler);
    } catch (e) {
      // Et kast er en feil i lagene, ikke i oppsettet, så testen feiler som en assertion.
      expect.fail(`lagene kastet: ${String(e)}`);
    }
    const spoersmaal = liste !== 'stilt' ? lag[liste] : lag.stilt;
    return spoersmaal.map(({ spoersmaal, gjelder }) =>
      gjelder === undefined ? spoersmaal : `${ider.get(gjelder)}.${spoersmaal}`
    );
  };
  const ubesvart = (s: ReturnType<typeof sak>, spor: 'frist' | 'vederlag', vurderinger: Data) =>
    spoersmaalene(s, spor, vurderinger, 'ubesvart');
  /** #2156 punkt 1: svarene i utkastet kjernen ikke godtar når svaret sendes. */
  const ugyldig = (s: ReturnType<typeof sak>, spor: 'frist' | 'vederlag', vurderinger: Data) =>
    spoersmaalene(s, spor, vurderinger, 'ugyldig');
  /** #2156 punkt 2: spørsmålene regelen stiller i svarutkastet på fristen, også når de er besvart. */
  const stilt = (s: ReturnType<typeof sak>, vurderinger: Data) =>
    spoersmaalene(s, 'frist', vurderinger, 'stilt');
  /** #2279: spørsmålene regelen stiller i svarutkastet på vederlaget, også når de er besvart. */
  const stiltIVederlaget = (s: ReturnType<typeof sak>, vurderinger: Data) =>
    spoersmaalene(s, 'vederlag', vurderinger, 'stilt');
  const melding = (s: ReturnType<typeof sak>, spor: 'frist' | 'vederlag', vurderinger: Data) =>
    s.avvisning('BH', { type: 'brev', svar: [utkastet(s, spor, vurderinger)] })?.melding ?? '';

  it('fristen: uten svar er varselet etter § 33.4, spesifiseringen etter § 33.6.1, hindringen etter § 33.1 og dagene etter § 33.5 påkrevd', () => {
    const s = saken(FRISTKRAV);
    expect(ubesvart(s, 'frist', { frister: [{}] })).toEqual([
      'frist_varsel_ok',
      'spesifisert_krav_ok',
      'vilkar_oppfylt',
      'frist 1.dager',
    ]);
    expect(melding(s, 'frist', { frister: [{}] })).toContain(
      'frist_varsel_ok: mangler (punkt 33.4)'
    );
  });

  it('fristen: med hvert spørsmål besvart er ingenting ubesvart, og kjernen avviser ikke svaret for et manglende svar', () => {
    const s = saken(FRISTKRAV);
    const besvart = {
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      frister: [{ dager: 20 }],
    };
    expect(ubesvart(s, 'frist', besvart)).toEqual([]);
    expect(melding(s, 'frist', besvart)).not.toContain('mangler');
  });

  it('fristen: standpunktet om at begrunnelsen ikke er et svar, besvarer spørsmålet etter § 33.6.2 uten et lag (VS-U95, VS-U88 punkt 8)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }),
      ],
    });
    const f = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    const foresporsel = ((f.data.utsagn as Data[])[0] as Data).id;
    s.send('TE', { type: 'foresporselssvar', gjelder: foresporsel, utdypning: 'Ikke kjent ennå.' });
    s.send('TE', FRISTKRAV);
    const v = {
      frist_varsel_ok: true,
      begrunnelse_ikke_svar: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: true,
      frister: [{ dager: 20 }],
    };
    expect(ubesvart(s, 'frist', v)).toEqual([]);
    expect(melding(s, 'frist', v)).not.toContain('mangler');
    expect(
      ubesvart(s, 'frist', { ...v, begrunnelse_ikke_svar: undefined }),
      'kontrollsak: uten standpunktet er spørsmålet ubesvart'
    ).toEqual(['foresporsel_svar_ok']);
    const lag = lagForUtkastet(utkastet(s, 'frist', v) as Svarutkast, s.u(), KJERNE.regler);
    expect(lag.standpunkter.find((x) => x.art === 'ikke_svar')).toMatchObject({
      besvart: true,
      virkning: 'uten_virkning',
    });
    // VS-U88 punkt 8: med begge svarene gir lagene en ugyldig rad, ikke en feil.
    const begge = { ...v, foresporsel_svar_ok: false };
    expect(() =>
      lagForUtkastet(utkastet(s, 'frist', begge) as Svarutkast, s.u(), KJERNE.regler)
    ).not.toThrow();
    expect(ugyldig(s, 'frist', begge)).toEqual(['foresporsel_svar_ok']);
  });

  it('fristen: når kravet svarte på forespørselen, besvarer standpunktet om at begrunnelsen ikke er et svar, ikke spørsmålet etter § 33.6.2 (VS-U95)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }),
      ],
    });
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    s.send('TE', FRISTKRAV);
    const v = {
      frist_varsel_ok: true,
      begrunnelse_ikke_svar: true,
      vilkar_oppfylt: true,
      frister: [{ dager: 20 }],
    };
    expect(ubesvart(s, 'frist', v)).toEqual(['foresporsel_svar_ok']);
    // Besvart står standpunktet som ugyldig under spørsmålet etter § 33.6.2.
    expect(ugyldig(s, 'frist', { ...v, foresporsel_svar_ok: true })).toEqual([
      'foresporsel_svar_ok',
    ]);
    expect(
      ugyldig(s, 'frist', { ...v, begrunnelse_ikke_svar: undefined, foresporsel_svar_ok: true }),
      'kontrollsak'
    ).toEqual([]);
  });

  it('fristen: spørsmålene regelen stiller, står også når de er besvart, og er de samme som uten svar (§ 33.4, § 33.6.1, § 33.1, § 33.5, #2156)', () => {
    const s = saken(FRISTKRAV);
    const spoersmaalene = [
      'frist_varsel_ok',
      'spesifisert_krav_ok',
      'vilkar_oppfylt',
      'frist 1.dager',
    ];
    expect(stilt(s, { frister: [{}] })).toEqual(spoersmaalene);
    expect(
      stilt(s, {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager: 20 }],
      })
    ).toEqual(spoersmaalene);
  });

  it('fristen: dagene er ubesvart til de er gitt, også når resten er besvart, og dager som er gitt, men ikke kan godtas, står ikke som ubesvart (§ 33.5)', () => {
    const s = saken(FRISTKRAV);
    const v = {
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: false,
      frister: [{}],
    };
    expect(ubesvart(s, 'frist', v)).toEqual(['frist 1.dager']);
    expect(melding(s, 'frist', v)).toContain('mangler (punkt 33.5)');
    const ugyldig = { ...v, frister: [{ dager: '20' }] };
    expect(ubesvart(s, 'frist', ugyldig)).toEqual([]);
    expect(melding(s, 'frist', ugyldig)).toContain('er ikke et helt antall dager');
  });

  it('fristen: når spesifiseringen kom for sent, er dagene byggherren måtte forstå påkrevd for hver frist (§ 33.6.1, D-5)', () => {
    const s = saken(FRISTKRAV);
    const v = {
      frist_varsel_ok: true,
      spesifisert_krav_ok: false,
      vilkar_oppfylt: true,
      frister: [{ dager: 20 }],
    };
    expect(ubesvart(s, 'frist', v)).toEqual(['frist 1.dager_maatte_forstaa']);
    expect(melding(s, 'frist', v)).toContain('dager_maatte_forstaa: mangler (punkt 33.6.1)');
    const medDagene = { ...v, frister: [{ dager: 20, dager_maatte_forstaa: 10 }] };
    expect(ubesvart(s, 'frist', medDagene)).toEqual([]);
    expect(melding(s, 'frist', medDagene)).not.toContain('mangler');
    // #2156: dagene byggherren måtte forstå er stilt også når de er gitt, og bare når
    // spesifiseringen kom for sent (VS-U4).
    expect(stilt(s, medDagene)).toEqual([
      'frist_varsel_ok',
      'spesifisert_krav_ok',
      'vilkar_oppfylt',
      'frist 1.dager',
      'frist 1.dager_maatte_forstaa',
    ]);
    expect(stilt(s, { ...v, spesifisert_krav_ok: true })).not.toContain(
      'frist 1.dager_maatte_forstaa'
    );
  });

  it('fristen: når kravet svarer på forespørselen, er spesifiseringen ikke et spørsmål, og dagene byggherren måtte forstå er ikke påkrevd (§ 33.6.2 fjerde ledd, KA-U78)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }),
      ],
    });
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    s.send('TE', FRISTKRAV);
    const v = {
      frist_varsel_ok: true,
      foresporsel_svar_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: false,
      frister: [{ dager: 5 }],
    };
    expect(ubesvart(s, 'frist', v)).toEqual([]);
    const avvist = 'byggherren tar ikke stilling til spesifiseringen etter punkt 33.6.1';
    expect(melding(s, 'frist', v)).toContain(avvist);
    // KA-U78 siste setning: laget finnes ikke, så også «i tide» avvises (#1905 punkt 3).
    expect(melding(s, 'frist', { ...v, spesifisert_krav_ok: true })).toContain(avvist);
    expect(
      melding(s, 'frist', { ...v, spesifisert_krav_ok: undefined }),
      'kontrollsak: uten svar på spesifiseringen'
    ).not.toContain(avvist);
    // #2156: skjemaet leser at spørsmålet ikke stilles, også når det er besvart.
    expect(stilt(s, v)).toEqual([
      'frist_varsel_ok',
      'foresporsel_svar_ok',
      'vilkar_oppfylt',
      'frist 1.dager',
    ]);
  });

  it('vederlaget: ved en delvis godkjenning er beløpet byggherren godkjenner påkrevd (KA-U42)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const v = { kravposter: [{ gjelder: 'P1', aksepterer: true, vurdering: 'delvis' }] };
    expect(ubesvart(s, 'vederlag', v)).toEqual(['P1.godkjent_beloep']);
    expect(melding(s, 'vederlag', v)).toContain(
      'P1.godkjent_beloep: mangler ved delvis godkjenning'
    );
  });

  it('fristen: dager som ikke er et helt tall, er negative eller flere enn de krevde, er et svar kjernen ikke godtar, og et ubesvart spørsmål står ikke der (punkt 33.5, #2156)', () => {
    const s = saken(FRISTKRAV);
    const v = { frist_varsel_ok: true, spesifisert_krav_ok: true, vilkar_oppfylt: true };
    for (const [dager, grunn] of [
      ['20', 'er ikke et helt antall dager'],
      [2.5, 'er ikke et helt antall dager'],
      [-1, 'kan ikke være negativt'],
      [21, 'er flere enn de krevde dagene'],
    ] as const) {
      const svaret = { ...v, frister: [{ dager }] };
      expect(ugyldig(s, 'frist', svaret), String(dager)).toEqual(['frist 1.dager']);
      expect(melding(s, 'frist', svaret)).toContain(grunn);
    }
    // Kontrollsaker: de krevde dagene og 0 dager godtas, og ubesvarte dager står i `ubesvart`.
    for (const dager of [20, 0])
      expect(ugyldig(s, 'frist', { ...v, frister: [{ dager }] }), String(dager)).toEqual([]);
    expect(ugyldig(s, 'frist', { frister: [{}] })).toEqual([]);
  });

  it('fristen: dagene byggherren måtte forstå er et svar kjernen ikke godtar når de er flere enn dagene byggherren godkjenner (VS-U4, D-5, #2156)', () => {
    const s = saken(FRISTKRAV);
    const v = {
      frist_varsel_ok: true,
      spesifisert_krav_ok: false,
      vilkar_oppfylt: true,
      frister: [{ dager: 10, dager_maatte_forstaa: 11 }],
    };
    expect(ugyldig(s, 'frist', v)).toEqual(['frist 1.dager_maatte_forstaa']);
    expect(melding(s, 'frist', v)).toContain(
      'er flere enn dagene byggherren godkjenner om kravet kom i tide'
    );
    expect(
      ugyldig(s, 'frist', { ...v, frister: [{ dager: 10, dager_maatte_forstaa: 10 }] })
    ).toEqual([]);
    // Et tall som ikke kan lagres, er ugyldig, og lagene står likevel (#3222).
    for (const dager of [NaN, 2.5, -1])
      expect(
        ugyldig(s, 'frist', { ...v, frister: [{ dager: 10, dager_maatte_forstaa: dager }] }),
        String(dager)
      ).toEqual(['frist 1.dager_maatte_forstaa']);
    // Dagene som ikke kan leses, står for seg, ikke dagene byggherren måtte forstå.
    expect(
      ugyldig(s, 'frist', { ...v, frister: [{ dager: 21, dager_maatte_forstaa: 30 }] })
    ).toEqual(['frist 1.dager']);
  });

  it('fristen: når kravet svarer på forespørselen, er spesifiseringen for sent et svar kjernen ikke godtar (punkt 33.6.2 fjerde ledd, #2156)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }),
      ],
    });
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    s.send('TE', FRISTKRAV);
    const v = {
      frist_varsel_ok: true,
      foresporsel_svar_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: false,
      frister: [{ dager: 5 }],
    };
    expect(ugyldig(s, 'frist', v)).toEqual(['spesifisert_krav_ok']);
    const avvist = 'byggherren tar ikke stilling til spesifiseringen etter punkt 33.6.1';
    expect(melding(s, 'frist', v)).toContain(avvist);
    // KA-U78 siste setning: laget finnes ikke, så også «i tide» avvises (#1905 punkt 3).
    expect(melding(s, 'frist', { ...v, spesifisert_krav_ok: true })).toContain(avvist);
    expect(
      melding(s, 'frist', { ...v, spesifisert_krav_ok: undefined }),
      'kontrollsak: uten svar på spesifiseringen'
    ).not.toContain(avvist);
    expect(ugyldig(s, 'frist', { ...v, spesifisert_krav_ok: undefined })).toEqual([]);
  });

  it('vederlaget: ved en delvis godkjenning er et beløp som ikke er mer enn 0 og mindre enn det krevde, et svar kjernen ikke godtar (KA-U42, #2156)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const delvis = (beloep: number) => ({
      kravposter: [
        { gjelder: 'P1', aksepterer: true, vurdering: 'delvis', godkjent_beloep: beloep },
      ],
    });
    for (const [beloep, grunn] of [
      [100000, 'gjelder mer enn 0 og mindre enn det krevde beløpet'],
      [0, 'gjelder mer enn 0 og mindre enn det krevde beløpet'],
      [-1, 'kan ikke være negativt'],
      [100001, 'er høyere enn det krevde beløpet'],
    ] as const) {
      expect(ugyldig(s, 'vederlag', delvis(beloep)), String(beloep)).toEqual([
        'P1.godkjent_beloep',
      ]);
      expect(melding(s, 'vederlag', delvis(beloep))).toContain(grunn);
    }
    expect(ugyldig(s, 'vederlag', delvis(50000)), 'kontrollsak').toEqual([]);
    // Et ubesvart beløp står i `ubesvart`, ikke her.
    expect(
      ugyldig(s, 'vederlag', {
        kravposter: [{ gjelder: 'P1', aksepterer: true, vurdering: 'delvis' }],
      })
    ).toEqual([]);
  });

  it('vederlaget: for posten etter § 34.1.3 annet ledd er et beløp ved en delvis godkjenning som er lik det krevde, et svar kjernen ikke godtar (KA-U42, #2156)', () => {
    const s = saken(
      vederlagskravet(
        tilbud(100000, { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } })
      )
    );
    const v = (beloep: number) => ({
      kravposter: [
        { gjelder: 'P1', aksepterer: true, vurdering: 'godkjent', godkjent_beloep: 100000 },
      ],
      produktivitet_aksepterer: true,
      produktivitet_vurdering: 'delvis',
      produktivitet_godkjent_beloep: beloep,
      produktivitet_varslet_i_tide: true,
    });
    expect(ugyldig(s, 'vederlag', v(40000))).toEqual(['P2.godkjent_beloep']);
    expect(melding(s, 'vederlag', v(40000))).toContain(
      'gjelder mer enn 0 og mindre enn det krevde beløpet'
    );
    expect(ugyldig(s, 'vederlag', v(20000)), 'kontrollsak').toEqual([]);
  });

  /** En kravpost etter en beregningsregel, med P1 etter tilbudet først (KA-U66). */
  const medRegel = (oppgjoersform: string, rest: Data = {}) =>
    vederlagskravet({
      kravposter: [
        {
          betegnelse: 'P1',
          beskrivelse: 'Ny fundamentering',
          oppgjoersform: 'tilbud',
          beloep: 100000,
        },
        { betegnelse: 'P2', beskrivelse: 'Pumping', oppgjoersform, ...rest },
      ],
    });
  const godkjentP1 = {
    gjelder: 'P1',
    aksepterer: true,
    vurdering: 'godkjent',
    godkjent_beloep: 100000,
  };

  it('vederlaget: spørsmålene regelen stiller, står også når de er besvart: varselet etter § 34.1.2 der varslingsplikten gjelder, beløpet for en kravpost med fast sum når tilbudet ikke avslås, og oppgjørsformen (OV-U15, KA-U57 (d), KA-U66, KA-U72, #2279)', () => {
    const s = saken(vederlagskravet(tilbud(100000)), true);
    // VS-U167: innsigelsen etter § 34.1.3 stilles også for en vanlig kravpost.
    const valgfri = 'P1.saerskilt_varslet_i_tide';
    const forventet = ['hovedkrav_varslet_i_tide', 'P1.vurdering', 'P1.aksepterer', valgfri];
    expect(stiltIVederlaget(s, {})).toEqual(forventet);
    expect(
      stiltIVederlaget(s, { hovedkrav_varslet_i_tide: true, kravposter: [godkjentP1] }),
      'besvart'
    ).toEqual(forventet);
    // KA-U42: beløpet byggherren godkjenner ved en delvis godkjenning.
    expect(
      stiltIVederlaget(s, {
        kravposter: [{ gjelder: 'P1', aksepterer: true, vurdering: 'delvis' }],
      })
    ).toEqual([...forventet.slice(0, 2), 'P1.godkjent_beloep', 'P1.aksepterer', valgfri]);
    // KA-U72: uten aksept av tilbudet stilles ikke beløpet, men oppgjørsformen byggherren mener.
    expect(
      stiltIVederlaget(saken(vederlagskravet(tilbud(100000))), {
        kravposter: [{ gjelder: 'P1', aksepterer: false }],
      }),
      'tilbudet avslås, og varslingsplikten gjelder ikke'
    ).toEqual(['hovedkrav_varslet_i_tide', 'P1.aksepterer', 'P1.oensket_oppgjoersform', valgfri]);
  });

  it('vederlaget: for en kravpost etter en beregningsregel stilles ikke beløpet, men varselet etter § 34.4 og kravet om tilbud (KA-U64, KA-U66, KA-U71, #2279)', () => {
    const s = saken(medRegel('regningsarbeid'));
    expect(stiltIVederlaget(s, { kravposter: [godkjentP1, { gjelder: 'P2' }] })).toEqual([
      // VS-U167: innsigelsene etter § 34.1.2 og § 34.1.3 er valgfrie her.
      'hovedkrav_varslet_i_tide',
      'P1.vurdering',
      'P1.aksepterer',
      'P1.saerskilt_varslet_i_tide',
      'P2.aksepterer',
      'P2.krever_tilbud',
      'P2.varslet_i_tide',
      'P2.saerskilt_varslet_i_tide',
    ]);
  });

  it('vederlaget: for posten etter § 34.1.3 annet ledd stilles beløpet, varselet og beløpet etter begrensningen når den er påberopt (OV-U23, valg 2 i #1047, #2279)', () => {
    const s = saken(
      vederlagskravet(
        tilbud(100000, { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } })
      )
    );
    expect(stiltIVederlaget(s, { kravposter: [godkjentP1] })).toEqual([
      'hovedkrav_varslet_i_tide',
      'P1.vurdering',
      'P1.aksepterer',
      'P1.saerskilt_varslet_i_tide',
      'P2.vurdering',
      // OV-U106: standpunktet til oppgjørsformen for posten, som for en kravpost.
      'P2.aksepterer',
      'P2.saerskilt_varslet_i_tide',
    ]);
    expect(
      stiltIVederlaget(s, {
        kravposter: [godkjentP1],
        produktivitet_aksepterer: true,
        produktivitet_vurdering: 'godkjent',
        produktivitet_varslet_i_tide: false,
      })
    ).toEqual([
      'hovedkrav_varslet_i_tide',
      'P1.vurdering',
      'P1.aksepterer',
      'P1.saerskilt_varslet_i_tide',
      'P2.vurdering',
      // OV-U106: standpunktet til oppgjørsformen for posten, som for en kravpost.
      'P2.aksepterer',
      'P2.saerskilt_varslet_i_tide',
      'P2.begrenset_beloep',
      'P2.saerskilt_mener_om_varselet',
      'P2.saerskilt_mot_varslene',
    ]);
  });

  it('vederlaget: en oppgjørsform byggherren mener når tilbudet aksepteres, er et svar kjernen ikke godtar, i utkastet som når svaret sendes (punkt 34.2.2, arbeidsvalget i #479, #2171)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const v = (p1: Data) => ({ kravposter: [{ ...godkjentP1, ...p1 }] });
    const feil = v({ oensket_oppgjoersform: 'regningsarbeid' });
    expect(ugyldig(s, 'vederlag', feil)).toEqual(['P1.oensket_oppgjoersform']);
    expect(melding(s, 'vederlag', feil)).toContain('gjelder bare når tilbudet ikke aksepteres');
    expect(ugyldig(s, 'vederlag', v({})), 'kontrollsak').toEqual([]);
  });

  it('vederlaget: kravet om tilbud når byggherren godtar beregningsregelen, eller for en kravpost etter tilbudet, er et svar kjernen ikke godtar (KA-U69, KA-U71, #2171)', () => {
    const s = saken(medRegel('regningsarbeid'));
    const v = (p1: Data, p2: Data) => ({
      kravposter: [
        { ...godkjentP1, ...p1 },
        { gjelder: 'P2', ...p2 },
      ],
    });
    const godtar = v({}, { aksepterer: true, krever_tilbud: true });
    expect(ugyldig(s, 'vederlag', godtar)).toEqual(['P2.krever_tilbud']);
    expect(melding(s, 'vederlag', godtar)).toContain(
      'kan ikke stå når byggherren godtar beregningsregelen'
    );
    const tilbudet = v({ krever_tilbud: true }, { aksepterer: true });
    expect(ugyldig(s, 'vederlag', tilbudet)).toEqual(['P1.krever_tilbud']);
    expect(melding(s, 'vederlag', tilbudet)).toContain(
      'gjelder bare en kravpost etter en beregningsregel'
    );
    expect(
      ugyldig(s, 'vederlag', v({}, { aksepterer: false, krever_tilbud: true })),
      'kontrollsak'
    ).toEqual([]);
  });

  it('vederlaget: et svar på varselet etter § 34.3.3 eller § 34.4 for en kravpost etter tilbudet, og justeringen for en kravpost uten justerte enhetspriser, er svar kjernen ikke godtar (KA-U64, KA-U68, #2171)', () => {
    const s = saken(medRegel('regningsarbeid'));
    const v = (p1: Data, p2: Data) => ({
      kravposter: [
        { ...godkjentP1, ...p1 },
        { gjelder: 'P2', aksepterer: true, ...p2 },
      ],
    });
    const feil = v({ varslet_i_tide: false }, { godtar_justering: true });
    expect(ugyldig(s, 'vederlag', feil)).toEqual(['P1.varslet_i_tide', 'P2.godtar_justering']);
    expect(melding(s, 'vederlag', feil)).toContain(
      'gjelder bare varselet etter punkt 34.3.3 for justerte enhetspriser og punkt 34.4 for regningsarbeid'
    );
    expect(ugyldig(s, 'vederlag', v({}, { varslet_i_tide: false })), 'kontrollsak').toEqual([]);
  });

  it('vederlaget: «i tide» etter § 34.4 godtas både før og etter en innsigelse (VS-U146 punkt 12)', () => {
    const s = saken(medRegel('regningsarbeid'));
    const v = (p2: Data) => ({
      kravposter: [godkjentP1, { gjelder: 'P2', aksepterer: true, ...p2 }],
    });
    expect(ugyldig(s, 'vederlag', v({ varslet_i_tide: true }))).toEqual([]);
    expect(ubesvart(s, 'vederlag', v({}))).toEqual(['P2.varslet_i_tide']);
    expect(melding(s, 'vederlag', v({}))).toContain(
      'P2.varslet_i_tide: mangler: svaret må si om byggherren har en innsigelse mot varselet.'
    );
    const innsigelsen = utkastet(s, 'vederlag', v({ varslet_i_tide: false }));
    s.send('BH', {
      type: 'brev',
      svar: [{ ...innsigelsen, resultat: { resultat: 'godkjent', godkjent_beloep: 100000 } }],
    });
    expect(ugyldig(s, 'vederlag', v({ varslet_i_tide: true })), 'etter innsigelsen').toEqual([]);
  });

  it('vederlaget: innsigelse etter § 34.1.2 kan gjøres også når varslingsplikten ikke gjelder kategorien (VS-U167)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const v = { hovedkrav_varslet_i_tide: false, kravposter: [godkjentP1] };
    expect(ugyldig(s, 'vederlag', v)).toEqual([]);
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [
          { ...utkastet(s, 'vederlag', v), resultat: { resultat: 'avslaatt', godkjent_beloep: 0 } },
        ],
      })
    ).toBeNull();
    expect(
      ugyldig(saken(vederlagskravet(tilbud(100000)), true), 'vederlag', v),
      'kontrollsak'
    ).toEqual([]);
  });

  it('vederlaget: svar på en særskilt kravpost som ikke finnes, avvises (OV-U152, KA-U59)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const v = {
      kravposter: [godkjentP1, { gjelder: 'P2', aksepterer: true, vurdering: 'godkjent' }],
    };
    expect(melding(s, 'vederlag', v)).toContain('kravet har ikke kravposten «P2»');
    expect(ugyldig(s, 'vederlag', { kravposter: [godkjentP1] }), 'kontrollsak').toEqual([]);
  });

  it('fristen: med to frister står et svar om hele kravet kjernen ikke godtar, én gang (punkt 33.6.2 fjerde ledd, #2156)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { grunnlag_varslet_i_tide: true, resultat: 'godkjent' }),
      ],
    });
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    s.send('TE', {
      ...FRISTKRAV,
      innhold: {
        frister: [
          { navn: 'Sluttfristen', dager: 20 },
          { navn: 'Delfristen', dager: 10 },
        ],
      },
    });
    const v = {
      frist_varsel_ok: true,
      foresporsel_svar_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: false,
      frister: [{ dager: 5 }, { dager: 11 }],
    };
    expect(ugyldig(s, 'frist', v)).toEqual(['spesifisert_krav_ok', 'frist 2.dager']);
  });

  it('vederlaget: når tilbudet ikke aksepteres, gir lagene oppgjørsformen byggherren mener som ubesvart før den er valgt (arbeidsvalget i #479, #2140)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const v = { kravposter: [{ gjelder: 'P1', aksepterer: false }] };
    expect(ubesvart(s, 'vederlag', v)).toEqual(['P1.oensket_oppgjoersform']);
    expect(melding(s, 'vederlag', v)).toContain('oensket_oppgjoersform: mangler');
    // Standpunktet til oppgjørsformen står som ubesvart til oppgjørsformen er valgt.
    const oppgjoersformen = (vurderinger: Data) =>
      lagForUtkastet(
        utkastet(s, 'vederlag', vurderinger) as Svarutkast,
        s.u(),
        KJERNE.regler
      ).standpunkter.find((x) => x.art === 'oppgjoersform')?.besvart;
    expect(oppgjoersformen(v)).toBe(false);
    expect(
      oppgjoersformen({
        kravposter: [{ gjelder: 'P1', aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' }],
      }),
      'kontrollsak'
    ).toBe(true);
  });

  it('vederlaget: et avslag på beregningsregelen kan stå uten annen oppgjørsform (OV-U115 punkt 5, VS-U146 punkt 15)', () => {
    const s = saken(
      vederlagskravet({
        kravposter: [{ betegnelse: 'P1', beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }],
      })
    );
    const v = { kravposter: [{ gjelder: 'P1', aksepterer: false, varslet_i_tide: true }] };
    expect(ubesvart(s, 'vederlag', v)).toEqual([]);
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [
          {
            ...utkastet(s, 'vederlag', v),
            resultat: { resultat: 'avslaatt', godkjent_beloep: 0 },
          },
        ],
      })
    ).toBeNull();
  });

  it('vederlaget: uten svar er varselet etter § 34.1.2, beløpet og svaret på tilbudet etter § 34.2.2 påkrevd (OV-U15, KA-U57 (d))', () => {
    const s = saken(vederlagskravet(tilbud(100000)), true);
    expect(ubesvart(s, 'vederlag', {})).toEqual([
      'hovedkrav_varslet_i_tide',
      'P1.vurdering',
      'P1.aksepterer',
    ]);
    const m = melding(s, 'vederlag', {});
    expect(m).toContain('varslet_i_tide: mangler (punkt 34.1.2)');
    expect(m).toContain('P1.vurdering: mangler');
    expect(m).toContain('P1.aksepterer: mangler (punkt 34.2.2)');
  });

  it('vederlaget: varselet etter § 34.1.2 er ikke påkrevd når varslingsplikten ikke gjelder kategorien, og beløpet ikke når tilbudet ikke aksepteres (OV-U15, KA-U72)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const v = {
      kravposter: [{ gjelder: 'P1', aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' }],
    };
    expect(ubesvart(s, 'vederlag', v)).toEqual([]);
    expect(melding(s, 'vederlag', v)).not.toContain('mangler');
  });

  it('vederlaget: oppgjørsformen byggherren mener, er påkrevd når tilbudet ikke aksepteres (arbeidsvalget i #479)', () => {
    const s = saken(vederlagskravet(tilbud(100000)));
    const v = { kravposter: [{ gjelder: 'P1', aksepterer: false }] };
    // Lagene regnes ikke for et slikt utkast (oppfølgingen fra #2025), så regelen prøves direkte.
    expect(ubesvartIKravposten({ aksepterer: false }, { oppgjoersform: 'tilbud' })).toEqual([
      'oensket_oppgjoersform',
    ]);
    expect(melding(s, 'vederlag', v)).toContain('P1.oensket_oppgjoersform: mangler');
  });

  it('vederlaget: et spørsmål om oppgjørsformen kjernen ikke stiller for kravposten, avviser kontrollen når det besvares, og et som stilles, godtar den (KA-U57 (d), KA-U64, KA-U68, KA-U69, KA-U71, VS-U56, #2171)', () => {
    const poster = [
      { oppgjoersform: 'tilbud' },
      { oppgjoersform: 'enhetspriser' },
      { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' },
      { oppgjoersform: 'regningsarbeid' },
    ] as const;
    /** Et gyldig svar på spørsmålet, med aksepten skjemaet sender sammen med det. */
    const svaret = (felt: string, post: (typeof poster)[number], aksepterer?: boolean) =>
      felt === 'oensket_oppgjoersform'
        ? {
            aksepterer,
            oensket_oppgjoersform:
              post.oppgjoersform === 'regningsarbeid' ? 'enhetspriser' : 'regningsarbeid',
          }
        : felt === 'krever_tilbud'
          ? { aksepterer: aksepterer ?? false, krever_tilbud: true }
          : { aksepterer, [felt]: felt === 'godtar_justering' };
    const avvist = (p: Record<string, unknown>, post: (typeof poster)[number]) => {
      try {
        kontrollerOppgjoersformen('P', p, post);
        return [];
      } catch (e) {
        return Object.keys((e as { feil: Record<string, string> }).feil);
      }
    };
    for (const post of poster)
      for (const aksepterer of [true, false, undefined])
        for (const felt of [
          'oensket_oppgjoersform',
          'krever_tilbud',
          'varslet_i_tide',
          'godtar_justering',
        ] as const) {
          const valgfrittVarsel =
            felt === 'varslet_i_tide' && post.oppgjoersform === 'enhetspriser';
          expect(
            avvist(svaret(felt, post, aksepterer), post).includes(`P.${felt}`),
            `${JSON.stringify(post)} ${String(aksepterer)} ${felt}`
          ).toBe(!valgfrittVarsel && !stiltIKravposten({ aksepterer }, post).includes(felt));
        }
    expect(stiltIKravposten({ aksepterer: true }, { oppgjoersform: 'tilbud' })).toEqual([
      'aksepterer',
    ]);
    expect(stiltIKravposten({}, { oppgjoersform: 'regningsarbeid' })).toEqual([
      'aksepterer',
      'krever_tilbud',
      'varslet_i_tide',
    ]);
  });

  const justert = {
    beskrivelse: 'Spunt',
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };

  it('vederlaget: med justerte enhetspriser godtatt er justeringen og svaret på varselet påkrevd (VS-U146 punkt 12, OV-U115)', () => {
    const s = saken(vederlagskravet({ kravposter: [justert] }));
    const v = { kravposter: [{ gjelder: 'P1', aksepterer: true }] };
    expect(ubesvart(s, 'vederlag', v)).toEqual(['P1.varslet_i_tide', 'P1.godtar_justering']);
    expect(melding(s, 'vederlag', v)).toContain('P1.godtar_justering: mangler');
    const medJustering = {
      kravposter: [{ gjelder: 'P1', aksepterer: true, godtar_justering: true }],
    };
    expect(ubesvart(s, 'vederlag', medJustering), 'uten svar på varselet').toEqual([
      'P1.varslet_i_tide',
    ]);
    expect(melding(s, 'vederlag', medJustering)).toContain(
      'P1.varslet_i_tide: mangler: svaret må si om byggherren har en innsigelse mot varselet.'
    );
    const komplett = { kravposter: [{ ...medJustering.kravposter[0], varslet_i_tide: true }] };
    expect(ubesvart(s, 'vederlag', komplett)).toEqual([]);
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [
          {
            ...utkastet(s, 'vederlag', komplett),
            resultat: { resultat: 'godkjent', godkjent_beloep: 0 },
          },
        ],
      })
    ).toBeNull();
  });

  it('vederlaget: med kravet om tilbud etter § 34.2.1 er oppgjørsformen byggherren mener, ikke påkrevd (svar 3 A 10.11 for #1663)', () => {
    const s = saken(vederlagskravet({ kravposter: [justert] }));
    const v = {
      kravposter: [{ gjelder: 'P1', aksepterer: false, krever_tilbud: true, varslet_i_tide: true }],
    };
    expect(ubesvart(s, 'vederlag', v)).toEqual([]);
  });

  it('vederlaget: for posten etter § 34.1.3 annet ledd er beløpet, standpunktet til oppgjørsformen og varselet etter § 34.1.3 påkrevd (OV-U106)', () => {
    const s = saken(
      vederlagskravet(
        tilbud(100000, { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } })
      )
    );
    const v = {
      kravposter: [
        { gjelder: 'P1', aksepterer: true, vurdering: 'godkjent', godkjent_beloep: 100000 },
      ],
    };
    expect(ubesvart(s, 'vederlag', v)).toEqual([
      'P2.vurdering',
      'P2.aksepterer',
      'P2.saerskilt_varslet_i_tide',
    ]);
    const m = melding(s, 'vederlag', v);
    expect(m).toContain('P2.vurdering: mangler');
    expect(m).toContain('P2.saerskilt_varslet_i_tide: mangler (punkt 34.1.3)');
  });

  it('vederlaget: når begrensningen etter § 34.1.3 er påberopt, er beløpet etter begrensningen påkrevd (valg 2 i #1047)', () => {
    const s = saken(
      vederlagskravet(
        tilbud(100000, { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } })
      )
    );
    const v = {
      kravposter: [
        { gjelder: 'P1', aksepterer: true, vurdering: 'godkjent', godkjent_beloep: 100000 },
      ],
      produktivitet_aksepterer: true,
      produktivitet_vurdering: 'godkjent',
      produktivitet_godkjent_beloep: 40000,
      produktivitet_varslet_i_tide: false,
    };
    expect(ubesvart(s, 'vederlag', v)).toEqual(['P2.begrenset_beloep']);
    expect(melding(s, 'vederlag', v)).toContain('P2.begrenset_beloep: mangler (punkt 34.1.3)');
    const medBeloepet = { ...v, produktivitet_begrenset_beloep: 10000 };
    expect(ubesvart(s, 'vederlag', medBeloepet)).toEqual([]);
  });
});

/** Det enigheten fryser i vederlaget (`enighetsgrunnlag`), med beløpet i øre. */
const utfalletIEnigheten = (sv: Svar) => {
  const { beloep: b, uten_fast_beloep: uten = [] } = enighetsgrunnlag(sv, 'aksept').utfall;
  return { beloep: beloep(b), uten_fast_beloep: uten };
};

/** Det samme lest av utregningen i svaret: summen og postene uten beløp i det første laget. */
const foersteLagIUtregningen = (sv: Svar) => {
  const u = utregningIVederlaget(sv.utregning);
  return {
    beloep: beloep(u.godkjent_beloep),
    uten_fast_beloep: u.poster.flatMap((p) => (p.lag[0]!.beloep === undefined ? [p.gjelder!] : [])),
  };
};

/** Beløpene som tall i leddene, med ett element for hvert tall. */
const tallene = (ledd: readonly Blankettledd[] = []) =>
  ledd.flatMap((l) => (l.art === 'beloep' ? [l.beloep] : []));

/**
 * De godkjente beløpene i tabellen i brevet: for hver post tallet i cellen og så tallet i fotnoten
 * til cellen (BL-5), og summen. En post uten beløp har ord i cellen, og ingen tall.
 */
const beloepeneITabellen = (brev: Journalrad, krav: Krav) => {
  const tabell = tekst(brev)
    .flatMap((a) => (a.oppbygning?.art === 'blankett' ? a.oppbygning.ruter : []))
    .find((r) => r.art === 'tabell' && r.gjelder === 'kravpost');
  if (tabell?.art !== 'tabell') expect.fail('Brevet har ingen tabell med kravpostene');
  const id = (post: string) => kravposterI(krav).find((p) => p.betegnelse === post)?.id ?? post;
  const poster = Object.fromEntries(
    tabell.rader.map((rad) => {
      const { tekst: iCellen, merke } = rad.celler.at(-1)!;
      const note = merke && tabell.fotnoter?.filter((f) => f.merke === merke).at(-1);
      return [id(rad.noekkel), [...tallene(iCellen), ...(note ? tallene(note.tekst) : [])]];
    })
  );
  return { poster, sum: tallene(tabell.sum?.at(-1)?.tekst) };
};

/**
 * De samme beløpene slik utregningen i svaret gir dem (`utregning.poster[].lag`), i laget
 * virkningen har for hvert standpunkt med et beløp byggherren har oppgitt (LV-U108). Summen har det
 * første beløpet for hver post.
 */
const beloepeneAvUtregningen = (sv: Svar) => {
  const poster = Object.fromEntries(
    utregningIVederlaget(sv.utregning).poster.map((p): [string, number[]] => {
      const post = p.gjelder!;
      const lagene = sv.standpunkter.flatMap((x) => {
        const medBeloep =
          (x.art === 'beloep' && x.godkjent !== undefined) ||
          (x.art === 'rettidighet' && x.begrenset !== undefined);
        const gjelder = postenSomStandpunktetGjelder(x);
        if (!medBeloep || gjelder !== post) return [];
        const lag = virkningen(sv.beslutningsgrunnlag.virkninger, x.id);
        // Et standpunkt ingen innsigelse rammer, står i det første laget.
        return [lag === 'upaavirket' ? 1 : Number(lag)];
      });
      return [post, lagene.sort((a, b) => a - b).map((lag) => p.lag[lag - 1]!.beloep!)];
    })
  );
  const foerste = Object.values(poster).flatMap((b) => b.slice(0, 1));
  return { poster, sum: [foerste.reduce((a, b) => a + b, 0)] };
};

/**
 * #1774: utregningen og virkningene leser lagene for en kravpost etter en beregningsregel fra
 * `lagIKravposten`, og hver kravpost har like mange lag som det høyeste laget et standpunkt til den
 * står i (OV-U32, VS-U165). Prøven går over én kravpost med fast sum, én med justerte
 * enhetspriser og én med regningsarbeid, posten etter § 34.1.3 annet ledd, påberopelsen etter
 * § 34.1.2 der den gjelder kategorien, og svaret på forholdet. Prøven utelater rigg og drift,
 * kravet om tilbud etter § 34.2.1 og en revisjon av svaret. Testen holder utregningen og virkningene
 * like. Laget for hvert standpunkt har kilden sin i testene for VS-U4, KA-U64 og KA-U72 over.
 * Den holder også det enigheten fryser (`prinsipaltIVederlaget`) og beløpene i tabellen i brevet
 * like med utregningen for samme svar (#2764). Det er en sammenligning av to veier i
 * koden, ikke en kilde for beløpene: de har kilden sin i testene for OV-U26, OV-U27 og OV-U73.
 */
describe('lagene i utregningen er lagene i beslutningsgrunnlaget (OV-U32, KA-U64, KA-U72, VS-U56, #1774)', () => {
  /** Det høyeste laget et standpunkt til kravposten står i, eller innsigelsen etter § 34.1.2, som gjelder alle. */
  const hoeyesteLag = (sv: Svar, post: string): number =>
    Math.max(
      1,
      ...sv.standpunkter.flatMap((x) => {
        const gjelderPosten =
          (x.art === 'rettidighet' && x.hjemmel === '34.1.2') ||
          postenSomStandpunktetGjelder(x) === post;
        const virkning = virkningen(sv.beslutningsgrunnlag.virkninger, x.id);
        return gjelderPosten && typeof virkning === 'number' ? [virkning] : [];
      })
    );
  const sviktkravet = {
    type: 'krav',
    spor: 'forhold',
    innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
  };
  const sakMedPostene = (svikt: boolean) => {
    const s = sak();
    s.send('TE', svikt ? sviktkravet : PAABEROPELSE);
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { betegnelse: 'P1', beskrivelse: 'Fundament', oppgjoersform: 'tilbud', beloep: 100000 },
          {
            betegnelse: 'P2',
            beskrivelse: 'Spunt',
            oppgjoersform: 'enhetspriser',
            justert: true,
            enhetspris: '100 kr per enhet',
          },
          { betegnelse: 'P3', beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
          {
            beskrivelse: 'Nedsatt produktivitet',
            saerskilt: 'produktivitet',
            oppgjoersform: 'tilbud',
            beloep: 40000,
          },
        ],
      },
    });
    return s;
  };
  const ja = [true, false];
  // Varslingsplikten etter § 32.2 gjelder den irregulære endringen, § 34.1.2 svikten (GR-U11).
  const tilfellene = [false, true].flatMap((svikt) =>
    (svikt ? ([null, 'avslaatt'] as const) : ([null, 'avslaatt', 'prekludert'] as const)).flatMap(
      (forholdet) => (svikt ? ja : [null]).map((hovedkrav) => ({ svikt, forholdet, hovedkrav }))
    )
  );

  it.each(tilfellene)(
    'svaret er forstått, antallet lag i utregningen er det høyeste laget i virkningene, og enigheten og tabellen har beløpene i utregningen (#2764): %o',
    ({ svikt, forholdet, hovedkrav }) => {
      const sett = new Set<number>();
      for (const p1 of ja)
        for (const [p2, varsel, justering] of ja.flatMap((a) =>
          ja.flatMap((b) => ja.map((c) => [a, b, c]))
        ))
          // VS-U146 punkt 12: begge standpunkt til varselet prøves.
          for (const [p3, p3Varsel] of ja.flatMap((a) => ja.map((b) => [a, b])))
            for (const produktivitet of ja) {
              const s = sakMedPostene(svikt);
              if (forholdet)
                s.send('BH', {
                  type: 'brev',
                  svar: [
                    svar(
                      'forhold',
                      s.krav('forhold'),
                      forholdet === 'avslaatt'
                        ? {
                            resultat: 'avslaatt',
                            ...(svikt ? {} : { grunnlag_varslet_i_tide: true }),
                          }
                        : { resultat: 'godkjent', grunnlag_varslet_i_tide: false }
                    ),
                  ],
                });
              const k = s.u().spor.vederlag.gjeldendeKrav!;
              const [i1, i2, i3, i4] = kravposterI(k).map((p) => p.id);
              const v: Data = {
                ...(hovedkrav === null ? {} : { hovedkrav_varslet_i_tide: hovedkrav }),
                kravposter: [
                  p1
                    ? { gjelder: i1, aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60000 }
                    : { gjelder: i1, aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
                  {
                    gjelder: i2,
                    aksepterer: p2,
                    ...(p2
                      ? {}
                      : { oensket_oppgjoersform: 'regningsarbeid', hvis_kravets_form: true }),
                    varslet_i_tide: varsel,
                    godtar_justering: justering,
                  },
                  {
                    gjelder: i3,
                    aksepterer: p3,
                    ...(p3 ? {} : { oensket_oppgjoersform: 'enhetspriser' }),
                    varslet_i_tide: p3Varsel,
                  },
                  {
                    gjelder: i4,
                    aksepterer: true,
                    vurdering: 'delvis',
                    godkjent_beloep: 30000,
                    saerskilt_varslet_i_tide: produktivitet,
                    ...(produktivitet ? {} : { begrenset_beloep: 10000 }),
                  },
                ],
              };
              const tilfellet = JSON.stringify(v);
              let r: ReturnType<typeof regnUtSvar>;
              try {
                r = regnUtSvar(
                  'vederlag',
                  v,
                  { krav: k, paaberopelse: s.u().spor.forhold.gjeldendeKrav },
                  KJERNE.regler
                );
              } catch (e) {
                if (!(e instanceof UgyldigVurdering)) throw e;
                expect.fail(`Utregningen avviser svaret ${tilfellet}: ${JSON.stringify(e.feil)}`);
              }
              const brevet = s.send('BH', {
                type: 'brev',
                svar: [
                  svar('vederlag', k.id, v, {
                    resultat: r.resultat,
                    godkjent_beloep: r.godkjent_beloep,
                  }),
                ],
              });
              const u = s.u();
              expect(u.forstaatt, tilfellet).toBe(true);
              const sv = u.spor.vederlag.gjeldendeSvar!;
              expect(utfalletIEnigheten(sv), tilfellet).toEqual(foersteLagIUtregningen(sv));
              expect(beloepeneITabellen(brevet, k), tilfellet).toEqual(beloepeneAvUtregningen(sv));
              // VS-U165: hver kravpost har sine egne lag.
              const poster = utregningIVederlaget(sv.utregning).poster;
              const antall = poster.map((p) => p.lag.length);
              expect(antall, tilfellet).toEqual(poster.map((p) => hoeyesteLag(sv, p.gjelder!)));
              sett.add(Math.max(...antall));
            }
      // VS-U158 og VS-U160: avslag på justering står foran innsigelsen, i tillegg til oppgjørsformen.
      const foerste = hovedkrav === false ? 2 : 1;
      expect(
        [...sett].sort((a, b) => a - b),
        'prøven når hvert lag'
      ).toEqual([foerste, foerste + 1, foerste + 2, foerste + 3]);
    }
  );
});

/**
 * Dagene i det første laget har to veier: utregningen i svaret (`regnUtFristen`, som leseren prøver
 * mot `dagerILaget`) og utfallet enigheten fryser (`utfallIFristen`). Testen holder dem like for
 * samme svar (#2764): hvert svar på varselet etter § 33.4, hindringen og spesifiseringen, med og
 * uten et standpunkt til forholdet foran, for to frister med ulike dager (KA-U74). Dagene i hvert
 * lag har kilden sin i testene for KA-U78 over. Prøven utelater forespørselen etter § 33.6.2 og en
 * revisjon av svaret.
 */
describe('dagene enigheten fryser, er dagene i det første laget i utregningen (KA-U74, KA-U78, GR-U7, #2764)', () => {
  const ja = [true, false];
  const forholdene = [null, 'avslaatt', 'prekludert'] as const;

  it.each(forholdene)('for hvert svar på fristkravet, med forholdet %s', (forholdet) => {
    const sett = new Set<string>();
    for (const varsel of ja)
      for (const hindret of ja)
        for (const spesifisert of ja)
          for (const [foerste, andre] of [
            [20, 10],
            // FO-U1: én frist fullt godkjent og én avslått er et prinsipalt avslag.
            [20, 0],
            [12, 0],
            [0, 0],
          ]) {
            const s = sak();
            s.send('TE', PAABEROPELSE);
            if (forholdet)
              s.send('BH', {
                type: 'brev',
                svar: [
                  svar(
                    'forhold',
                    s.krav('forhold'),
                    forholdet === 'avslaatt'
                      ? { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }
                      : { resultat: 'godkjent', grunnlag_varslet_i_tide: false }
                  ),
                ],
              });
            s.send('TE', {
              ...FRISTKRAV,
              innhold: {
                frister: [
                  { navn: 'Sluttfristen', dager: 20 },
                  { navn: 'Delfrist 1', dager: 10 },
                ],
              },
            });
            const k = s.u().spor.frist.gjeldendeKrav!;
            const v: Data = {
              frist_varsel_ok: varsel,
              vilkar_oppfylt: hindret,
              spesifisert_krav_ok: spesifisert,
              frister: [foerste, andre].map((dager) => ({
                dager,
                ...(spesifisert ? {} : { dager_maatte_forstaa: Math.min(dager, 5) }),
              })),
            };
            const tilfellet = JSON.stringify(v);
            let r: ReturnType<typeof regnUtSvar>;
            try {
              r = regnUtSvar(
                'frist',
                v,
                { krav: k, paaberopelse: s.u().spor.forhold.gjeldendeKrav },
                KJERNE.regler
              );
            } catch (e) {
              if (!(e instanceof UgyldigVurdering)) throw e;
              expect.fail(`Utregningen avviser svaret ${tilfellet}: ${JSON.stringify(e.feil)}`);
            }
            s.send('BH', { type: 'brev', svar: [svar('frist', k.id, v, r)] });
            const u = s.u();
            expect(u.forstaatt, tilfellet).toBe(true);
            const sv = u.spor.frist.gjeldendeSvar!;
            const rader = utregningIFristen(sv.utregning).frister;
            expect(enighetsgrunnlag(sv, 'aksept').utfall, tilfellet).toEqual({
              frister: rader.map((rad) => ({ gjelder: rad.gjelder, dager: rad.godkjent_dager })),
            });
            // GR-U7, FO-U1: hele kravet er godkjent i første lag når ingen frist har fått færre dager.
            const krevd = new Map(innholdIFristen(k).frister.map((f) => [f.id, f.dager]));
            for (const rad of rader)
              expect(rad.resultat === 'godkjent', tilfellet).toBe(
                rad.godkjent_dager! >= krevd.get(rad.gjelder)!
              );
            if (!forholdet)
              expect(prinsipaltAvslaatteDager(u), tilfellet).toBe(
                rader.some((rad) => rad.resultat !== 'godkjent')
              );
            sett.add(rader.map((rad) => rad.godkjent_dager).join());
          }
    // Prøven når preklusjonen og «ikke hindret» (0 dager), dagene byggherren måtte forstå og de
    // vurderte dagene i det første laget.
    expect([...sett].sort()).toEqual(['0,0', '12,0', '20,0', '20,10', '5,0', '5,5']);
  });
});
