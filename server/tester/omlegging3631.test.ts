import { it, expect } from 'vitest';
import {
  svikt,
  forhold,
  godta,
  SAERSKILT,
  FAST,
  REGNING,
  DELVIS,
  FULLT,
} from '../../kjerne/tester/omleggingsforloep.ts';
import {
  sak,
  PAABEROPELSE,
  FRISTKRAV,
  FRIST_FULLT,
  svar,
  justert,
  vederlagskrav,
  vederlagssvar,
} from '../../kjerne/tester/brevsak.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

it.each([false, true])(
  'fullmakten for to kravposter når tilbud kreves for P1 er %s (GFK-U36, GFK-U43)',
  (tilbud) => {
    const s = svikt();
    s.send(
      'TE',
      vederlagskrav([
        tilbud ? REGNING : SAERSKILT,
        { ...FAST, beskrivelse: 'Spunt', beloep: 80000 },
      ])
    );
    const P1 = tilbud
      ? { aksepterer: false, krever_tilbud: true, varslet_i_tide: true }
      : { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000, hvis_for_sent: 0 };
    const svar = {
      ...vederlagssvar(
        s,
        { P1, P2: { ...FULLT, hvis_for_sent: 'gjelder_ikke' } },
        { hovedkrav_varslet_i_tide: false }
      ),
      spor: 'vederlag' as const,
    };
    expect(s.avvist('BH', { type: 'brev', svar: [svar] })).toBeNull();
    const beloep = tilbud ? 80000 : 180000;
    const verdi = fullmaktsverdi([svar], s.u(), new Map(), KJERNE.regler);
    expect(verdi).toMatchObject({
      beloep,
      gulv: beloep,
      deler: [{ spor: 'vederlag', kilde: 'svaret', beloep, ukjent: null }],
    });
  }
);

const frister = new Map([
  [1, { dato: '2026-09-30', dagmulktbelagt: true, sats: 5000, tattMed: [], ikkeTattMed: [] }],
]);
const fristkrav = { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: 20 }] } };
function medForhold() {
  const s = sak(undefined, undefined, undefined, undefined, [
    { fristId: 1, nummer: '2', navn: 'Overtakelse' },
  ]);
  s.send('TE', PAABEROPELSE);
  return s;
}

it.each([
  ['bare vederlaget falt bort', 'vederlag', null, 85000],
  ['bare fristen falt bort', 'frist', 125000, null],
  ['begge falt bort, bare nytt fristkrav', 'begge', null, 85000],
  ['begge falt bort, bare nytt vederlagskrav', 'begge', 125000, null],
  ['begge falt bort, ingen nye krav', 'begge', null, null],
  ['begge falt bort, begge sendt på nytt', 'begge', 125000, 85000],
  ['begge sendt på nytt, så trukket', 'begge', 0, 0],
] as const)(
  'fullmakt etter godtatt innsigelse etter punkt 32.2 når %s (#3631, 8145555815)',
  (_, foer, vederlag, frist) => {
    const s = medForhold();
    if (foer !== 'frist') s.send('TE', vederlagskrav([FAST]));
    if (foer !== 'vederlag') s.send('TE', fristkrav);
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
    godta(s, 'forhold');
    if (vederlag !== null) s.send('TE', vederlagskrav([FAST]));
    if (frist !== null) s.send('TE', fristkrav);
    if (vederlag === 0) s.send('TE', { type: 'trekk', spor: 'vederlag' });
    if (frist === 0) s.send('TE', { type: 'trekk', spor: 'frist' });
    const nytt = {
      ...svar('forhold', s.krav('forhold'), {
        resultat: 'godkjent',
        grunnlag_varslet_i_tide: true,
      }),
      spor: 'forhold' as const,
    };
    expect(
      s.avvisning('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
        svar: nytt,
      })
    ).toBeNull();
    const verdi = fullmaktsverdi([nytt], s.u(), frister, KJERNE.regler);
    const sum = vederlag === null || frist === null ? null : vederlag + frist;
    const del = (spor: string, beloep: number | null) => ({
      spor,
      kilde: 'kravet',
      beloep,
      ukjent: beloep === null ? 'krav_ikke_sendt' : null,
    });
    expect(verdi).toMatchObject({
      beloep: sum,
      gulv: (vederlag ?? 0) + (frist ?? 0),
      deler: [del('vederlag', vederlag), del('frist', frist)],
      frister: !frist ? [] : [{ dager: 20, hverdager: 17, verdi: 85000 }],
    });
  }
);

it.each([true, false])(
  'justerte enhetspriser godtas bare subsidiært i P1 (%s), P2 har fast sum (GFK-U36)',
  (bareSubsidiaert) => {
    const s = medForhold();
    s.send('TE', vederlagskrav([justert('Graving'), FAST]));
    const brev = {
      ...vederlagssvar(s, {
        P1: {
          aksepterer: !bareSubsidiaert,
          ...(bareSubsidiaert ? { hvis_kravets_form: true } : {}),
          godtar_justering: true,
          varslet_i_tide: true,
        },
        P2: FULLT,
      }),
      spor: 'vederlag' as const,
    };
    expect(s.avvisning('BH', { type: 'brev', svar: [brev] })).toBeNull();
    const beloep = bareSubsidiaert ? 125000 : null;
    const verdi = fullmaktsverdi([brev], s.u(), frister, KJERNE.regler);
    expect(verdi).toMatchObject({
      beloep,
      gulv: 125000,
      deler: [
        {
          spor: 'vederlag',
          kilde: 'svaret',
          beloep,
          ukjent: bareSubsidiaert ? null : 'uten_fast_beloep',
        },
      ],
    });
  }
);

it.each([true, false])(
  'svar på begge krav i ett brev med kjent dagsats (%s) (GFK-U29, GFK-U40)',
  (kjent) => {
    const s = medForhold();
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', fristkrav);
    const brev = [
      { ...vederlagssvar(s, { P1: DELVIS }), spor: 'vederlag' as const },
      {
        ...svar(
          'frist',
          s.krav('frist'),
          {
            frist_varsel_ok: true,
            spesifisert_krav_ok: true,
            vilkar_oppfylt: true,
            frister: [{ dager: 20 }],
          },
          FRIST_FULLT[1]
        ),
        spor: 'frist' as const,
      },
    ];
    expect(s.avvisning('BH', { type: 'brev', svar: brev })).toBeNull();
    const verdi = fullmaktsverdi(brev, s.u(), kjent ? frister : new Map(), KJERNE.regler);
    expect(verdi).toMatchObject({
      beloep: kjent ? 185000 : null,
      gulv: kjent ? 185000 : 100000,
      deler: [
        { spor: 'vederlag', kilde: 'svaret', beloep: 100000, ukjent: null },
        {
          spor: 'frist',
          kilde: 'svaret',
          beloep: kjent ? 85000 : null,
          ukjent: kjent ? null : 'dager_ikke_verdsatt',
        },
      ],
    });
  }
);

it.each([false, true])(
  'byggherren mener enhetspriser for P1 og krever tilbud (%s), P2 har fast sum (GFK-U36)',
  (tilbud) => {
    const s = medForhold();
    s.send('TE', vederlagskrav([REGNING, FAST]));
    const brev = {
      ...vederlagssvar(s, {
        P1: {
          aksepterer: false,
          oensket_oppgjoersform: 'enhetspriser',
          varslet_i_tide: true,
          ...(tilbud && { krever_tilbud: true }),
        },
        P2: FULLT,
      }),
      spor: 'vederlag' as const,
    };
    const u = s.u();
    s.send('BH', { type: 'brev', svar: [brev] });
    const beloep = tilbud ? 125000 : null;
    expect(fullmaktsverdi([brev], u, frister, KJERNE.regler)).toMatchObject({
      beloep,
      gulv: 125000,
      deler: [
        { spor: 'vederlag', kilde: 'svaret', beloep, ukjent: tilbud ? null : 'uten_fast_beloep' },
      ],
    });
  }
);
