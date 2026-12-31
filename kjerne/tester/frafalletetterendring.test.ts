/** Innsigelsen og frafallet i brevet og opplysningen i skjemaet når varselet eller kravpostene er byttet (VS-U146 punkt 12, 13 og 16, VS-U164). */
import { describe, expect, it } from 'vitest';
import { tidligereInnsigelser } from '../utledning/innsigelser.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { PAABEROPELSE, sak, somSvar, svar, vederlagskrav } from './brevsak.ts';
import { FELLES, fristen, svarer } from './innsigelsestilfeller.ts';
import {
  type Sak,
  DELVIS,
  FAST,
  FULLT,
  SAERSKILT,
  dokument,
  forhold,
  paaberopt,
  svarVederlag,
  svikt,
  tekst,
  varsle,
} from './omleggingsforloep.ts';

/** Varslene A og B står i hvert sitt dokument. Påberopelsen bygger på A til byttet. */
function byttetEtterInnsigelse() {
  const s = sak();
  const a = dokument(s, '32.2', '2026-10-01');
  const b = dokument(s, '32.2', '2026-10-02');
  s.send('TE', { ...PAABEROPELSE, varsler: [a] });
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
  s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [b] });
  return { s, a, b };
}

describe('1: punkt 32.2 etter bytte fra A til B', () => {
  it('«Ingen innsigelse» mot B: brevet sier ikke at innsigelsen mot A er frafalt (VS-U146 punkt 12)', () => {
    const { s } = byttetEtterInnsigelse();
    expect(tidligereInnsigelser(s.u(), 'forhold').map((x) => x.utfall)).toEqual(['vises']);
    const brev = forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    expect(tekst(brev)).not.toContain('gir opp innsigelsen');
  });
});

describe('2: frafallet etter punkt 34.1.2 når kravpostene er byttet ut', () => {
  const start = () => {
    const s = svikt();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    s.send('TE', vederlagskrav([FAST]));
    svarVederlag(s, { P1: { ...DELVIS, hvis_for_sent: 0 } }, { hovedkrav_varslet_i_tide: false });
    return s;
  };
  const iTide = (s: Sak) => {
    const [p] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const brev = svarVederlag(s, { [p!.betegnelse]: DELVIS }, { hovedkrav_varslet_i_tide: true });
    return tekst(brev);
  };
  it('kravet er trukket og sendt på nytt med en ny post', () => {
    const s = start();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', vederlagskrav([{ ...FAST, beskrivelse: 'Tak' }]));
    expect(iTide(s)).toContain('gir opp innsigelsen i brev 4 av 5. oktober 2026');
  });
  it('posten er byttet ut i en ny versjon av kravet', () => {
    const s = start();
    const [p1] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send('TE', vederlagskrav([{ ...FAST, beskrivelse: 'Tak' }], { trekker: [p1!.id] }));
    expect(iTide(s)).toContain('gir opp innsigelsen i brev 4 av 5. oktober 2026');
  });
  it('gjentas innsigelsen mot den nye posten, er den ikke også gitt opp', () => {
    const s = start();
    const [p1] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send('TE', vederlagskrav([{ ...FAST, beskrivelse: 'Tak' }], { trekker: [p1!.id] }));
    const [p] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const brev = tekst(
      svarVederlag(
        s,
        { [p!.betegnelse]: { ...DELVIS, hvis_for_sent: 0 } },
        { hovedkrav_varslet_i_tide: false }
      )
    );
    expect(brev).toContain('jf. innsigelsen i brev 4 av 5. oktober 2026');
    expect(brev).not.toContain('gir opp innsigelsen');
  });
  it('er innsigelsen gitt opp, sier ikke det neste brevet det igjen (VS-U146 punkt 12)', () => {
    const s = start();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', vederlagskrav([{ ...FAST, beskrivelse: 'Tak' }]));
    expect(iTide(s)).toContain('gir opp innsigelsen');
    expect(iTide(s)).not.toContain('gir opp innsigelsen');
  });
  it('er innsigelsen gitt opp før posten er med igjen, regnes en ny fra det nye brevet (VS-U146 punkt 13)', () => {
    const s = start();
    const [p1] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send('TE', vederlagskrav([{ ...FAST, beskrivelse: 'Tak' }], { trekker: [p1!.id] }));
    iTide(s);
    const [p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send('TE', vederlagskrav([{ ...FAST, id: p1!.id }], { trekker: [p2!.id] }));
    const [p] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const brev = svarVederlag(
      s,
      { [p!.betegnelse]: { ...DELVIS, hvis_for_sent: 0 } },
      { hovedkrav_varslet_i_tide: false }
    );
    expect(tekst(brev)).toContain('kom for sent');
    expect(tekst(brev)).not.toContain('jf. innsigelsen');
  });
  it('en innsigelse gitt i svaret på kravet og i et eget svar står én gang for hver kravpost (VS-U146 punkt 12 og 16)', () => {
    const s = svikt();
    s.send('TE', vederlagskrav([FAST, { ...FAST, beskrivelse: 'Tak' }]));
    const forSent = { ...DELVIS, hvis_for_sent: 0 };
    svarVederlag(s, { P1: forSent, P2: forSent }, { hovedkrav_varslet_i_tide: false });
    const krav = s.krav('vederlag');
    const ider = kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => p.id);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', krav, { varslet_i_tide: false }, {}, null)],
    });
    s.send(
      'TE',
      vederlagskrav([
        { ...FAST, id: ider[0] },
        { ...FAST, beskrivelse: 'Tak', id: ider[1] },
      ])
    );
    const brev = tekst(
      svarVederlag(s, { P1: DELVIS, P2: DELVIS }, { hovedkrav_varslet_i_tide: true })
    );
    expect(brev.match(/gir opp innsigelsen/g)).toHaveLength(2);
  });
  it.each(['P1', 'P2'])(
    'opplysningen fra kjernen har det første brevet med innsigelsen, uansett rekkefølgen på kravpostene (ikke for %s)',
    (unntatt) => {
      const s = svikt();
      s.send('TE', vederlagskrav([FAST, { ...FAST, beskrivelse: 'Tak' }]));
      const forSent = { ...DELVIS, hvis_for_sent: 0 };
      const verdier = { P1: forSent, P2: forSent };
      const foerste = svarVederlag(
        s,
        { ...verdier, [unntatt]: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' } },
        { hovedkrav_varslet_i_tide: false }
      );
      svarVederlag(s, verdier, { hovedkrav_varslet_i_tide: false });
      expect(tidligereInnsigelser(s.u(), 'vederlag')).toMatchObject([
        { utfall: 'staar', dokument: foerste.event_id },
      ]);
    }
  );
  it('kontroll: den samme posten er med', () => {
    const s = start();
    s.send('TE', vederlagskrav([{ ...FAST, betegnelse: 'P1', beloep: 150000 }]));
    expect(iTide(s)).toContain('gir opp innsigelsen i brev 4 av 5. oktober 2026');
  });
});

describe('2: innsigelsen etter punkt 34.1.2 er gitt opp for P1, og P1 tas ut og med igjen (VS-U146 punkt 13, VS-U165)', () => {
  const forSent = { ...DELVIS, hvis_for_sent: 0 };
  const gjelderIkke = { ...DELVIS, hvis_for_sent: 'gjelder_ikke' };
  const innsigelsen = { hovedkrav_varslet_i_tide: false };
  it.each([
    ['P2 er besvart mens P1 er ute', true, true],
    ['P1 er med igjen før neste svar', true, false],
    ['P1 er ikke tatt ut', false, true],
  ])('%s: for P1 regnes bare det som er gitt etter frafallet', (_, tasUt, besvares) => {
    const s = svikt();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const tak = { ...FAST, beskrivelse: 'Tak' };
    s.send('TE', vederlagskrav([FAST, tak]));
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => p.id);
    const foerste = svarVederlag(s, { P1: forSent, P2: forSent }, innsigelsen);
    expect(tekst(svarVederlag(s, { P1: gjelderIkke, P2: forSent }, innsigelsen))).toMatch(
      /gir opp[^\n]*P1/
    );
    const begge = [
      { ...FAST, id: p1 },
      { ...tak, id: p2 },
    ];
    s.send('TE', tasUt ? vederlagskrav([begge[1]!], { trekker: [p1!] }) : vederlagskrav(begge));
    if (besvares)
      svarVederlag(s, tasUt ? { P2: forSent } : { P1: gjelderIkke, P2: forSent }, innsigelsen);
    s.send('TE', vederlagskrav(begge));
    const siste = svarVederlag(s, { P1: forSent, P2: forSent }, innsigelsen);
    const { standpunkter } = (siste.data.svar as { standpunkter: Record<string, unknown>[] }[])[0]!;
    const gitt = standpunkter.find((x) => x.foerst_gitt)!.foerst_gitt as Record<string, unknown>[];
    expect(gitt.map((x) => [x.post, x.hendelse])).toEqual([
      [p1, siste.event_id],
      [p2, foerste.event_id],
    ]);
    expect(s.u().begrensninger).toEqual([]);
  });
});

describe('3: frafallet etter punkt 34.3.3', () => {
  it.each(['P1 med igjen', 'P2 med igjen', 'ny post'])(
    'står én gang og viser til innsigelsen for posten: %s',
    (tilfelle) => {
      const s = paaberopt();
      forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
      const [a] = varsle(s, '34.3.3', 'Betong');
      const post = (beskrivelse: string) => ({
        beskrivelse,
        oppgjoersform: 'enhetspriser',
        justert: true,
        enhetspris: '100 kr per enhet',
        varsler: [{ hjemmel: '34.3.3', ...a }],
      });
      const v = (iTide: boolean) => ({
        aksepterer: true,
        godtar_justering: true,
        varslet_i_tide: iTide,
      });
      s.send('TE', vederlagskrav([post('Tak'), post('Betong')]));
      const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
      svarVederlag(s, { P1: v(true), P2: v(false) });
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      s.send('BH', {
        type: 'brev',
        svar: [
          svar('vederlag', a!.varsel, { varslet_i_tide: false, godtar_justering: true }, {}, null),
        ],
      });
      const med = {
        'P1 med igjen': { ...post('Tak'), id: p1!.id },
        'P2 med igjen': { ...post('Betong'), id: p2!.id },
      }[tilfelle];
      s.send('TE', vederlagskrav([med ?? post('Mur')]));
      const [p] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
      const brev = svarVederlag(s, { [p!.betegnelse]: v(true) });
      expect(tekst(brev).match(/gir opp innsigelsen i brev/g)).toHaveLength(1);
      // For P1 gjelder det egne svaret, som kom etter «i tide». Mot varselet ble innsigelsen først gitt 6. oktober (punkt 13).
      expect(tekst(brev)).toContain(
        tilfelle === 'P1 med igjen'
          ? 'gir opp innsigelsen i brev 7 av 8. oktober 2026'
          : 'gir opp innsigelsen i brev 5 av 6. oktober 2026'
      );
    }
  );
});

describe('4: opplysningen om innsigelsen i svaret på fristkravet har grunnen byggherren ga (VS-U146 punkt 13 og 14)', () => {
  it.each(['mangler', 'for_sent_og_mangler', 'for_sent'])('%s', (mener) => {
    const varslet = sak();
    varslet.send('TE', PAABEROPELSE);
    varslet.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    varslet.send('TE', FELLES['33.4'].krav);
    svarer(varslet, 'frist', fristen({ frist_varsel_ok: false, mener_om_varselet: mener }));

    const spurt = sak();
    for (const [part, kommando] of FELLES['33.6.2'].foerst) spurt.send(part, kommando);
    spurt.send('TE', somSvar(spurt, FELLES['33.6.2'].krav));
    const svaret = FELLES['33.6.2'].svar(spurt, false);
    svarer(spurt, 'frist', { ...svaret, mener_om_svaret: mener });

    for (const [s, hjemmel] of [
      [varslet, '33.4'],
      [spurt, '33.6.2'],
    ] as const)
      expect(
        tidligereInnsigelser(s.u(), 'frist').find((x) => x.hjemmel === hjemmel)?.omtale?.mener,
        hjemmel
      ).toBe(mener);
  });
});

describe('grunnen i et eget svar på varselet står i opplysningen for kravposten (VS-U146 punkt 14 og 16)', () => {
  const kravposten = {
    '34.1.3': SAERSKILT,
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' },
    '34.4': { oppgjoersform: 'regningsarbeid', kostnadsoverslag: 200000 },
  };
  const vurderingen = {
    '34.1.3': (iTide: boolean) =>
      iTide
        ? { ...FULLT, saerskilt_varslet_i_tide: true }
        : { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 },
    '34.3.3': (iTide: boolean) => ({
      aksepterer: true,
      godtar_justering: true,
      varslet_i_tide: iTide,
    }),
    '34.4': (iTide: boolean) => ({ aksepterer: true, varslet_i_tide: iTide }),
  };
  describe.each(['34.1.3', '34.3.3', '34.4'] as const)('punkt %s', (hjemmel) => {
    it.each([
      ['mangler', 'P1'],
      ['for_sent_og_mangler', 'P1'],
      ['for_sent', 'P1'],
      ['mangler', 'P2'],
      ['for_sent_og_mangler', 'P2'],
    ] as const)('%s, %s med igjen', (mener, igjen) => {
      const s = paaberopt();
      forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
      const [a] = varsle(s, hjemmel, 'Betong');
      const post = (beskrivelse: string) => ({
        ...kravposten[hjemmel],
        beskrivelse,
        varsler: [{ hjemmel, ...a }],
      });
      s.send('TE', vederlagskrav([post('Tak'), post('Betong')]));
      const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
      const vurder = vurderingen[hjemmel];
      const svaret = svarVederlag(s, { P1: vurder(true), P2: vurder(false) });
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      const verdier = {
        varslet_i_tide: false,
        ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
        ...(mener === 'for_sent' ? {} : { mener_om_varselet: mener }),
      };
      const eget = s.send('BH', {
        type: 'brev',
        svar: [svar('vederlag', a!.varsel, verdier, {}, null)],
      });
      const med =
        igjen === 'P1' ? { ...post('Tak'), id: p1!.id } : { ...post('Betong'), id: p2!.id };
      s.send('TE', vederlagskrav([med]));
      const staar = { hjemmel, utfall: 'staar', omtale: { mener, dokument: eget.event_id } };
      // Opplysningen om P2 har grunnen, brevet og kravposten fra det samme svaret.
      const foer = {
        hjemmel,
        utfall: 'vises',
        gjortGjeldendeFor: [p2!.id],
        omtale: { mener: 'for_sent', dokument: svaret.event_id },
      };
      const rader = tidligereInnsigelser(s.u(), 'vederlag');
      expect(rader).toHaveLength(igjen === 'P1' ? 2 : 1);
      expect(rader).toMatchObject(igjen === 'P1' ? [foer, staar] : [staar]);
    });
  });
});
