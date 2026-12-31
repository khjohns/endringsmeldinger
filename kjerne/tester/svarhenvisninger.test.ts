/** VS-U178 og VS-U179. Svarene beholder innholdet og bare valgte kilder følger det nye brevet. */
import { randomUUID } from 'node:crypto';
import { innholdIFristen } from '../spor/frist/format.ts';
import { expect, it } from 'vitest';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import type { Journalrad } from '../typer.ts';
import {
  type Data,
  FRISTKRAV,
  FRIST_FULLT,
  sak,
  justert,
  INNLEGGET,
  PAABEROPELSE,
  svar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';
import { avvikFraFormatet } from './formatprove.ts';
import {
  type Sak,
  DELVIS,
  FAST,
  REGNING,
  SAERSKILT,
  forhold,
  paaberopt,
  postene,
  svarVederlag,
  svikt,
  toEnhetsprisvarsler,
  varselbytte,
  tekst,
  varsle,
} from './omleggingsforloep.ts';

const svaret = (rad: Journalrad) => (rad.data.svar as Data[])[0]!;
const avslag = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
const uten = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
const sted = (rad: Journalrad) => ({
  hjemmel: '32.2',
  hendelse: rad.event_id,
  element: `${svaret(rad).id}/rettidighet`,
});
const revisjon = (s: Sak, henvisninger: Data[], v = avslag) => ({
  type: 'revisjon',
  erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
  svar: { ...svar('forhold', s.krav('forhold'), v), henvisninger },
});
const les = (s: Sak) => {
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.begrensninger).toEqual([]);
  expect(u.forstaatt).toBe(true);
  return tidligereSvar(u);
};

it('32.2 bare et meddelt punkt fra riktig brev kan velges og leses, også samme dag', () => {
  const s = paaberopt();
  const te = s.journal.at(-1)!;
  const taust = forhold(s, uten);
  const foer = forhold(s, avslag);
  const valgt = sted(foer);
  const ugyldig = [
    ['ikke meddelt', [sted(taust)]],
    ['feil avsender', [{ ...valgt, hendelse: te.event_id, element: s.krav('forhold') }]],
    ['feil brev', [{ ...valgt, hendelse: taust.event_id }]],
    ['mangler', [{ ...valgt, hendelse: randomUUID() }]],
    ['feil punkt', [{ ...valgt, element: svaret(foer).id }]],
    ['feil bestemmelse', [{ ...valgt, hjemmel: '33.4' }]],
    ['duplikat', [valgt, valgt]],
  ] as const;
  for (const [grunn, kilder] of ugyldig)
    expect(s.avvist('BH', revisjon(s, [...kilder])), grunn).toBe('UGYLDIG_INNSIGELSESHENVISNING');
  expect(s.avvist('BH', revisjon(s, [valgt], uten))).toBe('UGYLDIG_INNSIGELSESHENVISNING');
  const nytt = s.send('BH', revisjon(s, [valgt]), true);
  const senere = forhold(s, avslag);
  expect(nytt.tidsstempel.slice(0, 10)).toBe(senere.tidsstempel.slice(0, 10));
  expect(avvikFraFormatet(nytt)).toEqual([]);
  expect(svaret(nytt).henvisninger).toEqual([valgt]);
  expect(les(s)).toMatchObject([
    { dokument: foer.event_id },
    { dokument: nytt.event_id, svar: { henvisninger: [valgt] } },
    { dokument: senere.event_id },
  ]);
  for (const [grunn, kilder] of [
    ...ugyldig,
    ['samme brev', [sted(nytt)]],
    ['senere samme dag', [sted(senere)]],
    ['falsk dato', [{ ...valgt, dato: '2020-01-01' }]],
  ] as const) {
    const j = structuredClone(s.journal);
    svaret(j.at(-2)!).henvisninger = kilder;
    const lest = utledJournal(j, KJERNE);
    expect(lest.forstaatt, grunn).toBe(false);
    if (grunn === 'samme brev' || grunn === 'senere samme dag')
      expect(lest.begrensninger, grunn).toContainEqual({
        hendelse: nytt.event_id,
        grunn: 'Ugyldig henvisning til et tidligere svar, innlegg eller dokumentpunkt.',
      });
  }
});

it('32.2 et meddelt svar uten innsigelse kan velges uten å påvirke nytt standpunkt', () => {
  const s = paaberopt();
  forhold(s, avslag);
  const mellom = forhold(s, uten);
  const rad = s.send('BH', revisjon(s, [sted(mellom)]));
  expect(tekst(rad)).toMatch(/4\. oktober 2026[^\n]*ingen innsigelse/i);
  expect(les(s)).toMatchObject([
    { standpunkt: { iTide: false } },
    { standpunkt: { iTide: true } },
    { standpunkt: { iTide: false } },
  ]);
});
it('leseren avviser at et lagret valg er slettet eller flyttet mens brevet er uendret', () => {
  const s = paaberopt();
  const a = forhold(s, avslag);
  const b = forhold(s, uten);
  s.send('BH', revisjon(s, [sted(a), sted(b)]));
  les(s);
  for (const valg of [undefined, [sted(b)], [sted(b), sted(a)]]) {
    const endret = structuredClone(s.journal);
    const siste = svaret(endret.at(-1)!);
    if (!valg) delete siste.henvisninger;
    else siste.henvisninger = valg;
    expect.soft(utledJournal(endret, KJERNE).forstaatt).toBe(false);
  }
});

it('leseren avviser å bytte til et annet gyldig svar enn det sendte brevet viser til', () => {
  const s = paaberopt();
  const a = forhold(s, avslag);
  const b = forhold(s, uten);
  s.send('BH', revisjon(s, [sted(a)]));
  les(s);
  const endret = structuredClone(s.journal);
  svaret(endret.at(-1)!).henvisninger = [sted(b)];
  expect(utledJournal(endret, KJERNE).forstaatt).toBe(false);
});

it('34.1.2 samlet skiller eget varsel fra kravet som varsler om noe nytt (VS-U164)', () => {
  const s = svikt();
  const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  const a = (rad.data.utsagn as Data[])[0]!.id;
  const foer = s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', a as string, { varslet_i_tide: false }, {}, null)],
  });
  s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
  const naa = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  expect(les(s)).toMatchObject([
    { dokument: foer.event_id, svar: { gjelder: a } },
    { dokument: naa.event_id, varsler: [{ varsel: a }, { varsel: s.krav('vederlag') }] },
  ]);
});
it('34.1.3 begge poster beholder sine egne standpunkter til samme varsel', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  const post = { ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] };
  s.send('TE', vederlagskrav([post, { ...post, beskrivelse: 'Armering' }]));
  const med = { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 };
  const foer = svarVederlag(s, { P1: med, P2: med });
  svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true }, P2: med });
  const naa = svarVederlag(s, { P1: med, P2: med });
  const [p1, p2] = postene(s);
  expect(les(s)).toMatchObject([
    { dokument: foer.event_id, standpunkt: { gjelder: p1.id, iTide: false } },
    { dokument: foer.event_id, standpunkt: { gjelder: p2.id, iTide: false } },
    { standpunkt: { gjelder: p1.id, iTide: true } },
    { standpunkt: { gjelder: p2.id, iTide: false } },
    { dokument: naa.event_id, standpunkt: { gjelder: p1.id, iTide: false } },
    { dokument: naa.event_id, standpunkt: { gjelder: p2.id, iTide: false } },
  ]);
});
it('34.3.3 et svar om bare A beholdes mellom to svar om A og B', () => {
  const { s } = toEnhetsprisvarsler(false);
  const [a, b] = postene(s)[0]!.varsler!;
  const med = { aksepterer: true, godtar_justering: false, varslet_i_tide: false };
  const foer = svarVederlag(s, { P1: med });
  svarVederlag(s, { P1: { ...med, mot_varslene: [a!.id] } });
  const naa = svarVederlag(s, { P1: med });
  expect(les(s)).toMatchObject([
    { dokument: foer.event_id, varsler: [{ varsel: a!.id }, { varsel: b!.id }] },
    { varsler: [{ varsel: a!.id }] },
    { dokument: naa.event_id, varsler: [{ varsel: a!.id }, { varsel: b!.id }] },
  ]);
});
it.each(['innlegg', 'dokument'])(
  '%s før svar uten innsigelse beholder sendt dato ved gjentakelse',
  (art) => {
    const s = paaberopt();
    const kilde =
      art === 'innlegg'
        ? s.send('BH', {
            ...INNLEGGET,
            gjelder: s.journal.at(-1)!.event_id,
            utdypning: 'Varselet kom for sent.',
          })
        : s.send('BH', {
            type: 'registrert_brev',
            innhold: [{ avsender: 'BH', art: 'svar', spor: 'forhold' }],
            sendt: '2026-10-01',
            ...SOM_BREV,
            dokumentasjon: [randomUUID()],
          });
    const element = ((kilde.data.utsagn ?? kilde.data.innhold) as Data[])[0]!.id;
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    const valg = { hjemmel: '32.2', hendelse: kilde.event_id, element };
    const feil = { ...valg, element: randomUUID() };
    expect(s.avvist('BH', revisjon(s, [feil]))).toBe('UGYLDIG_INNSIGELSESHENVISNING');
    const ny = s.send('BH', revisjon(s, [valg]));
    expect(tekst(ny)).toContain(art === 'innlegg' ? '3. oktober 2026' : '1. oktober 2026');
    expect(svaret(ny).henvisninger).toEqual([valg]);
    const endret = structuredClone(s.journal);
    svaret(endret.at(-1)!).henvisninger = [feil];
    expect(utledJournal(endret, KJERNE).forstaatt).toBe(false);
    const gjentatt = forhold(s, avslag);
    expect(svaret(gjentatt)).not.toHaveProperty('henvisninger');
    expect(tekst(gjentatt)).not.toContain(
      art === 'innlegg' ? '3. oktober 2026' : '1. oktober 2026'
    );
    forhold(s, uten);
    const igjen = s.send('BH', revisjon(s, [valg]));
    expect(svaret(igjen).henvisninger).toEqual([valg]);
    expect(les(s)).toHaveLength(4);
  }
);

const motRegningsarbeidet = { P1: { aksepterer: true, varslet_i_tide: false } };

function innsigelseMotVarselet(s: Sak, id: string) {
  return s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
  });
}

it('TK-57: ved bytte fra A til B og C samsvarer utkast og brev uten innsigelse (VS-U179)', () => {
  const s = paaberopt();
  const hjemmel = '34.4';
  const [a] = varsle(s, hjemmel, 'Graving');
  const [b] = varsle(s, hjemmel, 'Pigging');
  const [c] = varsle(s, hjemmel, 'Sprenging');
  const motC = innsigelseMotVarselet(s, c!.varsel);
  s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel, ...a }] }]));
  const motA = svarVederlag(s, motRegningsarbeidet);
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b, c] });
  const u = s.u();
  const uten = { P1: { aksepterer: true, varslet_i_tide: true } };
  const utkast = vederlagsutkastet(vederlagssvar(s, uten) as Svarutkast, u, KJERNE.regler);
  const brev = tekst(svarVederlag(s, uten));
  expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
  expect(brev).not.toContain('gir opp');
  expect(utkast.standpunkter.find((x) => x.hjemmel === hjemmel)).toMatchObject({ iBrevet: true });
  expect(tidligereSvar(u)).toMatchObject([
    { dokument: motC.event_id },
    { dokument: motA.event_id },
  ]);
  const nytt = svarVederlag(s, motRegningsarbeidet);
  const begge = [{ varsel: b!.varsel }, { varsel: c!.varsel }];
  expect(les(s).at(-1)).toMatchObject({ dokument: nytt.event_id, varsler: begge });
  s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
  svarVederlag(s, motRegningsarbeidet);
  expect(les(s).slice(-2)).toMatchObject([
    { varsler: begge },
    { varsler: [{ varsel: a!.varsel }, { varsel: c!.varsel }] },
  ]);
});

it.each([
  ['34.1.3', SAERSKILT, { ...DELVIS, begrenset_beloep: 40000 }],
  ['34.3.3', justert('Graving'), { aksepterer: true, godtar_justering: false }],
  ['34.4', REGNING, { aksepterer: false, krever_tilbud: true }],
] as const)(
  '%s skiller grunnlaget i kravet fra innsigelse mot selve varselet (VS-U146 punkt 16, VS-U167)',
  (hjemmel, post, vurdering) => {
    for (const [mener, utpekt] of [
      ['mangler', true],
      ['for_sent_og_mangler', true],
      ['for_sent_og_mangler', false],
      ['for_sent', false],
      ['mangler', false],
    ] as const) {
      const s = paaberopt();
      s.send(
        'TE',
        vederlagskrav([{ ...post, varsler: [{ hjemmel, kravet: true, gjelder: 'Graving' }] }])
      );
      const id = postene(s)[0]!.varsler!.find((v) => v.hjemmel === hjemmel)!.id;
      const felt = hjemmel === '34.1.3' ? 'saerskilt_' : '';
      const rad = svarVederlag(s, {
        P1: {
          ...vurdering,
          [felt + 'varslet_i_tide']: false,
          [felt + 'mener_om_varselet']: mener,
          ...((utpekt || mener === 'mangler') && { [felt + 'mot_varslene']: utpekt ? [id] : [] }),
        },
      });
      expect(les(s)).toMatchObject([
        { dokument: rad.event_id, standpunkt: { hjemmel, mener, iTide: false } },
      ]);
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      const eget = (iTide: boolean) => ({
        type: 'brev',
        svar: [
          svar(
            'vederlag',
            id,
            {
              varslet_i_tide: iTide,
              ...(!iTide && { mener_om_varselet: 'mangler' }),
              ...(hjemmel === '34.3.3' && { godtar_justering: false }),
            },
            {},
            null
          ),
        ],
      });
      expect(s.avvist('BH', eget(false))).toBeNull();
      expect(s.avvist('BH', eget(true))).toBeNull();
      s.send('BH', eget(false));
      expect(les(s).at(-1)).toMatchObject({
        svar: { gjelder: id },
        standpunkt: { mener: 'mangler' },
      });
    }
  }
);

it('32.2 uten varsel gjentas uten å få en oppdiktet varsel-ID (VS-U167)', () => {
  const s = svikt();
  const med = {
    resultat: 'godkjent',
    grunnlag_varslet_i_tide: false,
    mener_om_varselet: 'mangler',
  };
  const foer = forhold(s, med);
  forhold(s, med);
  expect(les(s)).toMatchObject([{ dokument: foer.event_id, varsler: [] }, { varsler: [] }]);
});

it.each([false, true])(
  'JA C punkt 3 (#3462) gir B 10. oktober og A 6. oktober, utpekt %s',
  (utpekt) => {
    const s = sak();
    s.send('TE', PAABEROPELSE, true);
    const [a] = varsle(s, '34.1.3', 'Betong');
    const [b] = varsle(s, '34.1.3', 'Armering');
    const innlegg = () => s.send('TE', { ...INNLEGGET, gjelder: s.journal.at(-1)!.event_id });
    innlegg();
    s.send(
      'TE',
      vederlagskrav([{ ...SAERSKILT, beloep: 100000, varsler: [{ hjemmel: '34.1.3', ...a }] }])
    );
    const med = (varsel: string) =>
      svarVederlag(s, {
        P1: {
          ...DELVIS,
          godkjent_beloep: 80000,
          saerskilt_varslet_i_tide: false,
          begrenset_beloep: 40000,
          ...(utpekt && { saerskilt_mot_varslene: [varsel] }),
        },
      });
    const foer = med(a!.varsel);
    s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
    innlegg();
    innlegg();
    const nytt = med(b!.varsel);
    const gjentatt = tekst(med(b!.varsel));
    // HF-U36. Datoen til brevet som rettes er synlig, uten et tidligere standpunkt.
    expect(gjentatt).toMatch(/Byggherrens forrige svar står i brev \d+ av 10\. oktober 2026\./);
    expect(gjentatt).not.toMatch(/6\. oktober 2026|Der skrev byggherren|viser til brev/);
    expect(les(s)).toMatchObject([
      { dokument: foer.event_id, dato: '2026-10-06', varsler: [{ varsel: a!.varsel }] },
      { dokument: nytt.event_id, dato: '2026-10-10', varsler: [{ varsel: b!.varsel }] },
      { varsler: [{ varsel: b!.varsel }] },
    ]);
    s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
    med(a!.varsel);
    svarVederlag(s, { P1: { ...DELVIS, godkjent_beloep: 80000, saerskilt_varslet_i_tide: true } });
    s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
    med(b!.varsel);
    s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
    const igjen = med(a!.varsel);
    expect(les(s).slice(-4)).toMatchObject([
      { varsler: [{ varsel: a!.varsel }] },
      { varsler: [{ varsel: a!.varsel }], standpunkt: { iTide: true } },
      { varsler: [{ varsel: b!.varsel }] },
      { dokument: igjen.event_id, varsler: [{ varsel: a!.varsel }] },
    ]);
  }
);

it.each([true, false])(
  '34.1.2 samles fra siste svar også når en post er trukket, i tide %s (VS-U146 punkt 12, VS-U164–165)',
  (iTide) => {
    const s = svikt();
    const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = (rad.data.utsagn as Data[])[0]!.id;
    s.send('TE', vederlagskrav([FAST, { ...FAST, beskrivelse: 'Graving' }]));
    const [a, b] = postene(s);
    const foer = svarVederlag(s, { P1: DELVIS, P2: DELVIS }, { hovedkrav_varslet_i_tide: false });
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', vederlagskrav([{ ...FAST, id: a!.id }], { viser_til: [{ varsel }] }));
    expect(s.u().spor.vederlag.gjeldendeSvar).toBeNull();
    svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: iTide });
    const igjen = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
    const historikk = les(s);
    expect(historikk).toMatchObject([
      { dokument: foer.event_id },
      { standpunkt: { iTide } },
      { dokument: igjen.event_id },
    ]);
    expect(
      historikk[0].svar.standpunkter.flatMap((p) => ('gjelder' in p ? [p.gjelder] : []))
    ).toContain(b.id);
    expect(
      historikk[1].svar.standpunkter.flatMap((p) => ('gjelder' in p ? [p.gjelder] : []))
    ).not.toContain(b.id);
  }
);

function varsleEtter3412(s: Sak) {
  const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  return (rad.data.utsagn as { id: string }[])[0]!.id;
}

it.each([false, true])(
  '34.1.2 nytt svar om B etter trekk, tidligere varsel A %s (#3634, VS-U146 nr. 12 og 16, VS-U164)',
  (medA) => {
    const s = svikt();
    const a = medA ? varsleEtter3412(s) : undefined;
    s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
    const b = s.krav('vederlag');
    const eget = { type: 'brev', svar: [svar('vederlag', b, { varslet_i_tide: true }, {}, null)] };
    const foer = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
    const [henvisning] = s.u().spor.vederlag.gjeldendeKrav!.innhold.viser_til as Data[];
    expect(henvisning!.id).not.toBe(b);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(s.avvist('BH', eget)).toBeNull();
    s.send('BH', eget);
    const u = utledJournal(structuredClone(s.journal), KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(tidligereSvar(u)).toMatchObject([
      { dokument: foer.event_id, varsler: [...(a ? [{ varsel: a }] : []), { varsel: b }] },
      { svar: { gjelder: b }, standpunkt: { iTide: true } },
    ]);
    s.send('TE', vederlagskrav([FAST], { viser_til: [{ varsel: b }] }));
    const etter = svarVederlag(s, { P2: DELVIS }, { hovedkrav_varslet_i_tide: false });
    expect(les(s).at(-1)).toMatchObject({ dokument: etter.event_id, standpunkt: { iTide: false } });
  }
);

it('34.1.2 etter innsigelse mot A meddeles også standpunkt uten innsigelse mot B (VS-U178)', () => {
  const s = svikt();
  const a = varsleEtter3412(s);
  const eget = (id: string, iTide: boolean) => ({
    type: 'brev',
    svar: [svar('vederlag', id, { varslet_i_tide: iTide }, {}, null)],
  });
  s.send('BH', eget(a, false));
  s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
  const b = s.krav('vederlag');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(s.avvist('BH', eget(b, false))).toBeNull();
  expect(s.avvist('BH', eget(b, true))).toBeNull();
  expect(tekst(s.send('BH', eget(b, true)))).toContain(
    'Byggherren har ingen innsigelse mot varselet'
  );
});

it.each([
  ['34.1.2', 'innlegg', false],
  ['34.1.2', 'innlegg', true],
  ['34.1.2', 'dokument', false],
  ['34.1.2', 'dokument', true],
  ['34.1.3', 'innlegg', false],
  ['34.1.3', 'innlegg', true],
  ['34.1.3', 'dokument', false],
  ['34.1.3', 'dokument', true],
] as const)(
  '%s tillater eldre %s også etter nytt svar, ny kilde tilgjengelig %s (VS-U178)',
  (hjemmel, art, nyKilde) => {
    const s = sak(undefined, undefined, undefined, undefined, [], 1);
    const samlet = hjemmel === '34.1.2';
    if (samlet) svikt(s, true);
    else s.send('TE', PAABEROPELSE, true);
    const [a, b] = samlet
      ? [{ varsel: varsleEtter3412(s) }]
      : varsle(s, hjemmel, 'Betong', 'Armering');
    s.send(
      'TE',
      samlet
        ? vederlagskrav([FAST, { ...FAST, beskrivelse: 'Spunt' }], { viser_til: [a] })
        : vederlagskrav([{ ...SAERSKILT, varsler: [a, b].map((v) => ({ hjemmel, ...v })) }])
    );
    const kilde = (sendt: string) => {
      const rad =
        art === 'innlegg'
          ? s.send('BH', {
              ...INNLEGGET,
              gjelder: s.journal.at(-1)!.event_id,
              utdypning: 'Varslingen kom for sent.',
            })
          : s.send('BH', {
              type: 'registrert_brev',
              innhold: [{ avsender: 'BH', art: 'svar', spor: 'vederlag' }],
              sendt,
              ...SOM_BREV,
              dokumentasjon: [randomUUID()],
            });
      return {
        hendelse: rad.event_id,
        element: ((rad.data.utsagn ?? rad.data.innhold) as Data[])[0]!.id,
      };
    };
    const med = { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 };
    const vurder = (avgrenset = false) =>
      samlet
        ? vederlagssvar(
            s,
            { P1: avgrenset ? { ...DELVIS, hvis_for_sent: 'gjelder_ikke' } : DELVIS, P2: DELVIS },
            { hovedkrav_varslet_i_tide: false }
          )
        : vederlagssvar(s, {
            P1: avgrenset ? { ...med, saerskilt_mot_varslene: [b!.varsel] } : med,
          });
    const gammel = kilde('2026-10-03');
    const foer = s.send('BH', {
      type: 'brev',
      svar: [{ ...vurder(), henvisninger: [{ hjemmel, ...gammel }] }],
    });
    const revisjon = (nytt: Data) => ({
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: nytt,
    });
    s.send('BH', revisjon(vurder(true)));
    const kilder = nyKilde ? [gammel, kilde('2026-10-06')] : [gammel];
    const valg = kilder.map((k) => ({ hjemmel, ...k }));
    const rad = s.send('BH', revisjon({ ...vurder(), henvisninger: valg }));
    expect(svaret(rad).henvisninger).toEqual(valg);
    expect(svaret(foer).henvisninger).toEqual([{ hjemmel, ...gammel }]);
    expect(les(s)).toHaveLength(3);
  }
);

it.each([
  ['for_sent', 'A så B'],
  ['for_sent', 'B så A'],
  ['for_sent', 'bare B'],
  ['for_sent_og_mangler', 'A så B'],
  ['for_sent_og_mangler', 'B så A'],
  ['for_sent_og_mangler', 'bare B'],
  ['mangler', 'A så B'],
  ['mangler', 'B så A'],
  ['mangler', 'bare B'],
] as const)(
  '34.1.2 samlet innsigelse etter trekk, %s, nytt svar om %s (VS-U146 nr. 12 og 16, VS-U164, VS-U167)',
  (mener, rekke) => {
    const s = svikt();
    const a = rekke === 'bare B' ? undefined : varsleEtter3412(s);
    s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
    const b = s.krav('vederlag');
    const foer = svarVederlag(
      s,
      { P1: DELVIS },
      { hovedkrav_varslet_i_tide: false, mener_om_varselet: mener }
    );
    const bBrev = a ? 'brev 3 av 4. oktober 2026' : 'brev 2 av 3. oktober 2026';
    const varsler = a ? [a, b] : [b];
    const rekkefolge = rekke === 'B så A' ? [...varsler].reverse() : varsler;
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const ventet: Data[] = [{ dokument: foer.event_id, standpunkt: { mener } }];
    for (const id of rekkefolge) {
      const eget = {
        type: 'brev',
        svar: [svar('vederlag', id, { varslet_i_tide: true }, {}, null)],
      };
      expect(s.avvist('BH', eget)).toBeNull();
      const vist = tekst(s.visRad('BH', eget)!);
      const brev = tekst(s.send('BH', eget));
      expect(brev).toBe(vist);
      const varselbrev = id === b ? bBrev : 'brev 2 av 3. oktober 2026';
      expect(brev).toContain(
        `Byggherren svarer på varselet om vederlagsjustering i ${varselbrev}.`
      );
      expect(brev).toContain('Byggherren har ingen innsigelse mot varselet');
      expect(brev).not.toContain('gir opp');
      ventet.push({ svar: { gjelder: id }, standpunkt: { iTide: true } });
      expect(les(s)).toMatchObject(ventet);
      expect(tekst(s.journal.at(-1)!)).toBe(vist);
    }
  }
);

it('34.1.2 nytt svar på varselet uten innsigelse meddeles (VS-U178)', () => {
  const s = svikt();
  const a = varsleEtter3412(s);
  const eget = (iTide: boolean) => svar('vederlag', a, { varslet_i_tide: iTide }, {}, null);
  const foer = s.send('BH', { type: 'brev', svar: [eget(false)] });
  const rad = s.send('BH', { type: 'revisjon', erstatter: svaret(foer).id, svar: eget(true) });
  expect(tekst(rad)).toContain('Byggherren har ingen innsigelse mot varselet');
  expect(les(s)).toMatchObject([
    { dokument: foer.event_id, standpunkt: { iTide: false } },
    { dokument: rad.event_id, standpunkt: { iTide: true } },
  ]);
});

it.each(['Betong', 'Armering'] as const)(
  'valgt svar på to varsler i samme brev beholder avgrensningen til %s (VS-U178)',
  (mot) => {
    const { s, svarbrev } = varselbytte(mot);
    const foer = svaret(svarbrev);
    const protest = (foer.standpunkter as Data[]).find((p) => p.hjemmel === '34.1.3')!;
    const nytt = vederlagssvar(s, {
      P1: { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 },
    });
    const henvisninger = [{ hendelse: svarbrev.event_id, hjemmel: '34.1.3', element: protest.id }];
    const rad = s.send('BH', {
      type: 'revisjon',
      erstatter: foer.id,
      svar: { ...nytt, henvisninger },
    });
    const valgt = tekst(rad).split('Byggherren viser til brev 5')[1];
    expect(valgt).toContain('«' + mot + '»');
    expect(valgt).not.toContain(mot === 'Betong' ? 'Armering' : 'Betong');
    expect(valgt).toContain('kom for sent');
    les(s);
  }
);

it.each(['34.3.3', '34.4'])(
  'valgte svar på to frie varsler etter %s i samme brev skiller arbeidene',
  (hjemmel) => {
    const s = paaberopt();
    const varsler = varsle(s, hjemmel, 'Betong', 'Armering');
    const utkast = varsler.map(({ varsel }) =>
      svar(
        'vederlag',
        varsel,
        { varslet_i_tide: false, ...(hjemmel === '34.3.3' && { godtar_justering: true }) },
        {},
        null
      )
    );
    const foer = s.send('BH', { type: 'brev', svar: utkast });
    const svarene = foer.data.svar as Data[];
    for (const [i, tema] of ['Betong', 'Armering'].entries()) {
      const element = (svarene[i]!.standpunkter as Data[]).find((p) => p.hjemmel === hjemmel)!.id;
      const rad = s.visRad('BH', {
        type: 'revisjon',
        erstatter: svarene[0]!.id,
        svar: { ...utkast[0], henvisninger: [{ hendelse: foer.event_id, element, hjemmel }] },
      });
      const omtale = tekst(rad!).split('Byggherren viser til brev 3')[1];
      expect(omtale).toContain('«' + tema + '»');
      expect(omtale).not.toContain(i === 0 ? 'Armering' : 'Betong');
    }
  }
);

it('valgt svar om dagene beholder unntaket for Fasade da bare Overtakelse var berørt', () => {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  s.send('TE', {
    ...FRISTKRAV,
    innhold: {
      frister: [
        { navn: 'Overtakelse', dager: 14 },
        { navn: 'Fasade', dager: 5 },
      ],
    },
  });
  const [a, b] = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister;
  const utkast = (unntatt: boolean) =>
    svar(
      'frist',
      s.krav('frist'),
      {
        frist_varsel_ok: true,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: false,
        frister: [
          { dager: 14, dager_maatte_forstaa: 7 },
          { dager: 5, ...(unntatt ? { gjelder_ikke: ['33.6.1'] } : { dager_maatte_forstaa: 2 }) },
        ],
      },
      {
        frister: [
          { gjelder: a!.id, resultat: 'delvis_godkjent', godkjent_dager: 7 },
          {
            gjelder: b!.id,
            resultat: unntatt ? 'godkjent' : 'delvis_godkjent',
            godkjent_dager: unntatt ? 5 : 2,
          },
        ],
      }
    );
  const foer = s.send('BH', { type: 'brev', svar: [utkast(true)] });
  expect(tekst(foer)).toContain('Innsigelsen gjelder ikke fristen «Fasade».');
  const element = (svaret(foer).standpunkter as Data[]).find((p) => p.hjemmel === '33.6.1')!.id;
  const valgt = { hendelse: foer.event_id, element, hjemmel: '33.6.1' };
  const ny = s.send('BH', {
    type: 'revisjon',
    erstatter: svaret(foer).id,
    svar: { ...utkast(false), henvisninger: [valgt] },
  });
  expect(tekst(ny)).toContain('Innsigelsen gjaldt ikke fristen «Fasade».');
  expect(tekst(ny)).not.toContain('Innsigelsen gjaldt ikke fristen «Overtakelse».');
  expect(s.u().spor.frist.gjeldendeSvar!.utregning.frister).toMatchObject([
    { godkjent_dager: 7 },
    { godkjent_dager: 2 },
  ]);
  les(s);
});

it('to frie varsler om Graving etter 34.1.3 skiller rigg fra nedsatt produktivitet i samme brev', () => {
  const s = paaberopt();
  const hjemmel = '34.1.3';
  const d = s.send('TE', {
    type: 'send_varsel',
    varsler: ['rigg_og_drift', 'produktivitet'].map((utgifter) => ({
      hjemmel,
      utgifter,
      gjelder: 'Graving',
    })),
  });
  const svarene = (d.data.utsagn as Data[]).map((v) =>
    svar('vederlag', v.id as string, { varslet_i_tide: false }, {}, null)
  );
  const foer = s.send('BH', { type: 'brev', svar: svarene });
  const gamle = foer.data.svar as Data[];
  const henvisninger = gamle.map((x) => ({
    hendelse: foer.event_id,
    element: (x.standpunkter as Data[]).find((p) => p.hjemmel === hjemmel)!.id,
    hjemmel,
  }));
  const nytt = s.send('BH', {
    type: 'revisjon',
    erstatter: gamle[0]!.id,
    svar: { ...svarene[0], henvisninger },
  });
  const linjer = tekst(nytt)
    .split('\n')
    .filter((t) => t.includes('Der skrev byggherren'));
  expect(linjer).toHaveLength(2);
  expect(linjer[0]).toContain('rigg og drift');
  expect(linjer[0]).not.toContain('produktivitet');
  expect(linjer[1]).toContain('nedsatt produktivitet');
  expect(linjer[1]).not.toContain('rigg og drift');
  for (const l of linjer) expect(l).toContain('«Graving»');
  expect(les(s)).toHaveLength(3);
});

it.each([
  ['produktivitet', 'rigg_og_drift', 'nedsatt produktivitet', 'brev'],
  ['produktivitet', 'rigg_og_drift', 'nedsatt produktivitet', 'dokument'],
  ['rigg_og_drift', 'produktivitet', 'rigg og drift', 'brev'],
] as const)(
  '34.1.3 beholder varselets opprinnelige utgiftstype %s når posten gjelder %s (%s i %s)',
  (utgifter, saerskilt, tema, kilde) => {
    const s = paaberopt();
    const hjemmel = '34.1.3';
    const dato = '2026-10-01';
    const d =
      kilde === 'brev'
        ? s.send('TE', {
            type: 'send_varsel',
            varsler: [{ hjemmel, utgifter, gjelder: 'Forstyrrelser' }],
          })
        : s.send('TE', {
            type: 'registrert_brev',
            ...SOM_BREV,
            sendt: dato,
            dokumentasjon: [randomUUID()],
            innhold: [
              {
                art: 'varsel',
                avsender: 'TE',
                spor: 'vederlag',
                hjemmel,
                utgifter,
                gjelder: 'Forstyrrelser',
              },
            ],
          });
    const sted =
      kilde === 'brev'
        ? { varsel: (d.data.utsagn as Data[])[0]!.id }
        : { varsel: (d.data.innhold as Data[])[0]!.varsel_id, dokument: d.event_id, dato };
    const post =
      saerskilt === 'produktivitet'
        ? { beskrivelse: 'Forstyrrelser', oppgjoersform: 'tilbud' }
        : { beskrivelse: 'Forlenget byggetid' };
    s.send(
      'TE',
      vederlagskrav([{ ...post, saerskilt, beloep: 200000, varsler: [{ hjemmel, ...sted }] }])
    );
    const p = {
      P1: {
        ...(saerskilt === 'produktivitet' && { aksepterer: true }),
        vurdering: 'godkjent',
        saerskilt_varslet_i_tide: false,
        begrenset_beloep: 40000,
      },
    };
    const foer = svarVederlag(s, p);
    const x = les(s).find((t) => t.standpunkt.hjemmel === hjemmel)!;
    const valgt = { hendelse: x.dokument, element: x.standpunkt.id, hjemmel };
    const ny = s.send('BH', {
      type: 'revisjon',
      erstatter: x.svar.id,
      svar: { ...vederlagssvar(s, p), henvisninger: [valgt] },
    });
    expect(
      tekst(foer)
        .split('\n')
        .find((l) => l.includes('kom for sent'))
    ).toContain(tema);
    expect(x.varsler).toMatchObject([{ utgifter }]);
    const omtale = tekst(ny)
      .split('\n')
      .find((l) => l.includes('Der skrev byggherren'));
    expect(omtale).toContain(tema);
    expect(omtale).not.toContain(
      utgifter === 'produktivitet' ? 'rigg og drift' : 'nedsatt produktivitet'
    );
    expect(les(s)[0]!.varsler).toEqual(x.varsler);
  }
);

it.each(['forhold', 'frist'] as const)(
  'henvisningen til svaret om %s beholder opprinnelig dokumentpunkt',
  (spor) => {
    const s = sak();
    const dato = '2026-09-20';
    const hjemmel = spor === 'forhold' ? '32.2' : '33.4';
    if (spor === 'frist') s.send('TE', PAABEROPELSE);
    const d = s.send('TE', {
      type: 'registrert_brev',
      ...SOM_BREV,
      sendt: dato,
      dokumentasjon: [randomUUID()],
      innhold: [0, 1].map(() => ({ art: 'varsel', avsender: 'TE', spor, hjemmel })),
    });
    const punkter = d.data.innhold as Data[];
    const h = { dokument: d.event_id, varsel: punkter[0]!.varsel_id, dato };
    s.send(
      'TE',
      spor === 'forhold'
        ? { ...PAABEROPELSE, varsler: [h] }
        : { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [h] } }
    );
    const v =
      spor === 'forhold'
        ? svar(spor, s.krav(spor), avslag)
        : svar(
            spor,
            s.krav(spor),
            { ...FRIST_FULLT[0], frist_varsel_ok: false },
            { resultat: 'avslaatt', godkjent_dager: 0 }
          );
    const foer = s.send('BH', { type: 'brev', svar: [v] });
    const x = les(s).find((t) => t.standpunkt.hjemmel === hjemmel)!;
    if (spor === 'forhold')
      s.send('TE', {
        type: 'bytte_av_varsel',
        fra: h.varsel,
        til: [{ ...h, varsel: punkter[1]!.varsel_id }],
      });
    const valgt = { hendelse: x.dokument, element: x.standpunkt.id, hjemmel };
    const ny = s.send('BH', {
      type: 'revisjon',
      erstatter: x.svar.id,
      svar: { ...v, henvisninger: [valgt] },
    });
    expect(tekst(foer)).toContain('punkt 1 i ');
    const omtale = tekst(ny)
      .split('\n')
      .find((l) => l.includes('Der skrev byggherren'));
    expect(omtale).toContain('punkt 1 i ');
    expect(omtale).not.toContain('punkt 2 i ');
    expect(JSON.stringify(ny.data.brevtekst)).toContain(punkter[0]!.id);
    if (spor === 'forhold') expect(tekst(ny)).toContain('punkt 2 i ');
    les(s);
  }
);
