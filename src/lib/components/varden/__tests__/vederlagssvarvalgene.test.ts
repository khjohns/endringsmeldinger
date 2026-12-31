/**
 * Valgene i svarskjemaet for vederlaget og kommandoen (#3560): det skjemaet sender, har bare svar kjernen spør
 * om, og et nytt svar fylles ut med det samme. Valgene er trukket med et fast frø.
 */

import { describe, expect, it } from 'vitest';
import {
  fastSum,
  justert,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  vederlagskrav,
} from '#kjerne/tester/brevsak.ts';
import { vederlagsutkastet } from '#kjerne/spor/vederlag/kommando.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { MENER_OM_VARSELET } from '#kjerne/typer.ts';
import {
  tomPost,
  tomtSvar,
  valgFraSvaret,
  vederlagssvaret,
  type Postvalg,
  type Svarvalg,
} from '../kommandoer';

const POSTENE = [
  fastSum('Betong', 100000),
  { ...fastSum('Forstyrrelser', 100000), saerskilt: 'produktivitet' },
  { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser' },
  { ...justert('Sprengning'), enhetspris: '100 kr per kubikkmeter' },
  { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
  { beskrivelse: 'Rigg', saerskilt: 'rigg_og_drift', beloep: 100000 },
];

function medKravet(poster: Record<string, unknown>[]) {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  });
  s.send('TE', vederlagskrav(poster));
  return s;
}
type Sak = ReturnType<typeof medKravet>;
const kommandoen = (s: Sak, v: Svarvalg) => vederlagssvaret(v, s.u(), KJERNE.regler)!;
const skjemaet = (s: Sak, v: Svarvalg) =>
  vederlagsutkastet(kommandoen(s, v).svar[0]!, s.u(), KJERNE.regler);
const vurderingene = (s: Sak, v: Svarvalg) =>
  kommandoen(s, v).svar[0]!.vurderinger as Record<string, unknown> & {
    kravposter: Record<string, unknown>[];
  };
const svar = (post: Partial<Postvalg>, resten: Partial<Svarvalg> = {}): Svarvalg => ({
  ...tomtSvar(),
  omVarselet: 'ingen',
  ...resten,
  poster: { P1: { ...tomPost(), ...post } },
});

function terning(froe: number) {
  let a = froe;
  return <T>(valg: readonly T[]): T => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return valg[((t ^ (t >>> 14)) >>> 0) % valg.length]!;
  };
}
const VARSELET = ['ingen', ...MENER_OM_VARSELET] as const;
const tilfeldig = (trekk: ReturnType<typeof terning>, betegnelser: string[]): Svarvalg => ({
  ...tomtSvar(),
  omVarselet: trekk(VARSELET),
  poster: Object.fromEntries(
    betegnelser.map((b) => [
      b,
      {
        ...tomPost(),
        form: trekk([
          'godtar',
          'godtar',
          'enhetspriser',
          'justerte_enhetspriser',
          'regningsarbeid',
          null,
        ]),
        beloep: trekk(['hele', 'deler', 'ingenting']),
        delbeloep: '60 000',
        kreverTilbud: trekk([true, false, false]),
        godtarJustering: trekk([true, false, null]),
        omVarselet: trekk(VARSELET),
        omSaerskiltVarsel: trekk(VARSELET),
        begrenset: trekk(['0', '30 000']),
        hvisForSent: trekk(['', '0', '20 000']),
        staarIgjen: trekk(['', 'Riggen']),
        gjelderIkke: trekk([true, false, false]),
      } satisfies Postvalg,
    ])
  ),
});

describe('valgene i skjemaet og kommandoen', () => {
  it.each(POSTENE.map((p) => [String(p.beskrivelse), p] as const))(
    '%s: et svar kjernen ikke mangler noe i, tas imot, og et valg skjemaet ikke spør om, sendes ikke',
    (_, post) => {
      const krevd =
        'justert' in post
          ? 'justerte_enhetspriser'
          : (post as { oppgjoersform?: string }).oppgjoersform;
      const s = medKravet([post, fastSum('Tilleggsarbeid', 50000)]);
      const trekk = terning(3560);
      let godtatt = 0;
      for (let i = 0; i < 120; i++) {
        const v = tilfeldig(trekk, ['P1', 'P2']);
        // Skjemaet har ikke et valg for å mene formen totalentreprenøren krever.
        if (v.poster.P1!.form === krevd) v.poster.P1!.form = 'godtar';
        const l = skjemaet(s, v);
        const avvist = s.avvist('BH', kommandoen(s, v));
        expect([v, avvist]).toEqual([
          v,
          l.ubesvart.length || l.ugyldig.length ? 'UGYLDIG_VURDERING' : null,
        ]);
        // Et svar på et spørsmål kjernen ikke stiller, er ikke feil byggherren kan se.
        const ukjent = l.ugyldig.filter(
          (x) =>
            ![
              'hovedkrav_varslet_i_tide',
              'hvis_for_sent',
              'begrenset_beloep',
              'godkjent_beloep',
            ].includes(x.spoersmaal)
        );
        expect([v, ukjent]).toEqual([v, []]);
        if (avvist === null) godtatt++;
      }
      expect(godtatt).toBeGreaterThan(10);
    }
  );

  it.each([
    ['justerte enhetspriser', 'godtar', false, { aksepterer: true, godtar_justering: true }],
    [
      'enhetspriser uten justering',
      'enhetspriser',
      false,
      { aksepterer: true, godtar_justering: false },
    ],
    [
      'enhetspriser uten justering og et tilbud (OV-U115 punkt 5a)',
      'enhetspriser',
      true,
      { aksepterer: false, oensket_oppgjoersform: 'enhetspriser', krever_tilbud: true },
    ],
    [
      'regningsarbeid',
      'regningsarbeid',
      false,
      { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
    ],
  ] as const)(
    'krav om justerte enhetspriser, byggherren mener %s: kommandoen tas imot',
    (_, form, kreverTilbud, ventet) => {
      const s = medKravet([POSTENE[3]!]);
      const v = svar({ form, kreverTilbud, omVarselet: 'ingen' });
      expect(vurderingene(s, v).kravposter[0]).toEqual({
        gjelder: expect.any(String),
        varslet_i_tide: true,
        ...ventet,
      });
      expect(s.avvist('BH', kommandoen(s, v))).toBeNull();
    }
  );

  it('innsigelsen etter punkt 34.1.2 gir ett tall for kravposten, og «gjelder ikke» går foran det (VS-U165)', () => {
    const s = medKravet([POSTENE[0]!, fastSum('Tilleggsarbeid', 50000)]);
    const hele = { ...tomPost(), form: 'godtar', beloep: 'hele' } as const;
    const v: Svarvalg = {
      ...tomtSvar(),
      omVarselet: 'mangler',
      poster: {
        P1: { ...hele, hvisForSent: '20 000' },
        P2: { ...hele, hvisForSent: '20 000', gjelderIkke: true },
      },
    };
    expect(vurderingene(s, v)).toMatchObject({
      hovedkrav_varslet_i_tide: false,
      mener_om_varselet: 'mangler',
      kravposter: [{ hvis_for_sent: 20000 }, { hvis_for_sent: 'gjelder_ikke' }],
    });
    expect(s.avvist('BH', kommandoen(s, v))).toBeNull();
  });

  it('et nytt svar fylles ut med det forrige, og innsigelsene velges på nytt (HF-U29, VS-U146 punkt 12)', () => {
    const s = medKravet([POSTENE[1]!, POSTENE[3]!, POSTENE[5]!]);
    const v: Svarvalg = {
      ...tomtSvar(),
      omVarselet: 'for_sent',
      poster: {
        P1: {
          ...tomPost(),
          form: 'godtar',
          beloep: 'deler',
          delbeloep: '60\u00a0000',
          omSaerskiltVarsel: 'mangler',
          begrenset: '30\u00a0000',
          hvisForSent: '10\u00a0000',
        },
        P2: {
          ...tomPost(),
          form: 'regningsarbeid',
          omVarselet: 'ingen',
          godtarJustering: false,
          staarIgjen: 'Sprengningen i juni',
        },
        P3: { ...tomPost(), beloep: 'hele', omSaerskiltVarsel: 'ingen', gjelderIkke: true },
      },
    };
    s.send('BH', kommandoen(s, v));
    const u = s.u();
    const nytt = valgFraSvaret(
      u.spor.vederlag.svar.at(-1)!,
      u.spor.vederlag.gjeldendeKrav!,
      new Set()
    );
    expect(nytt).toMatchObject({
      omVarselet: null,
      poster: {
        P1: { ...v.poster.P1, omSaerskiltVarsel: null },
        P2: v.poster.P2!,
        P3: v.poster.P3!,
      },
    });
  });
});
