/** #3631 steg 4B. VS-U146 punkt 8–16 og OV-U150. */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { innsigelsenGjelderIkke } from '../utledning/visning.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import {
  harHattInnsigelseMotVarselet,
  innsigelseneFoer,
  tidligereInnsigelser,
} from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import type { Journalrad } from '../typer.ts';
import {
  type Data,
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
  dokument,
  SAERSKILT,
  forhold,
  paaberopt,
  postene,
  samletForholdsvarsel,
  svarVederlag,
  svikt,
  toEnhetsprisvarsler,
  tekst,
  varsle,
} from './omleggingsforloep.ts';

const svaret = (rad: Journalrad) => (rad.data.svar as Data[])[0]!;
function punkter(rad: Journalrad) {
  const s = svaret(rad);
  return ((s.innsigelser ?? s.standpunkter) as Data[]).filter((p) => p.mener);
}
function kontroller(s: Sak, ...kilder: Data[][]) {
  const j = structuredClone(s.journal);
  const rad = j.at(-1)!;
  expect(avvikFraFormatet(rad)).toEqual([]);
  const u = utledJournal(j, KJERNE);
  expect(u.begrensninger).toEqual([]);
  expect(punkter(rad).map((p) => p.foerst_gitt)).toMatchObject(kilder);
  const lest = u.spor[svaret(rad).spor as 'forhold' | 'vederlag'].gjeldendeSvar!;
  expect(
    lest.standpunkter.flatMap((p) => (p.art === 'rettidighet' && !p.iTide ? [p.foerstGitt] : []))
  ).toEqual(punkter(rad).map((p) => p.foerst_gitt));
  for (const feil of [
    { hendelse: j[0]!.event_id },
    { element: 'ukjent' },
    { dato: '2020-01-01' },
    { varsel: 'annet' },
  ]) {
    const endret = structuredClone(j);
    Object.assign((punkter(endret.at(-1)!)[0]!.foerst_gitt as Data[])[0]!, feil);
    expect(utledJournal(endret, KJERNE).forstaatt, JSON.stringify(feil)).toBe(false);
  }
  delete punkter(rad)[0]!.foerst_gitt;
  expect(utledJournal(j, KJERNE).forstaatt).toBe(false);
}
it('32.2 samlet beholder 6. oktober bare for B (#3631, VS-U166)', () => {
  const { s } = samletForholdsvarsel();
  const [a, b] = s.u().spor.forhold.gjeldendeKrav!.varsler!;
  kontroller(s, [
    { varsel: a!.id, dato: '2026-10-08' },
    { varsel: b!.id, dato: '2026-10-06' },
  ]);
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
  kontroller(s, [{ varsel: a, hendelse: foer.event_id }, { hendelse: naa.event_id }]);
});
it('34.1.3 frafall gjelder bare den ene posten på samme varsel', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  const post = { ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] };
  s.send('TE', vederlagskrav([post, { ...post, beskrivelse: 'Armering' }]));
  const med = { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 };
  const foer = svarVederlag(s, { P1: med, P2: med });
  svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true }, P2: med });
  const naa = svarVederlag(s, { P1: med, P2: med });
  kontroller(s, [{ hendelse: naa.event_id }], [{ hendelse: foer.event_id }]);
});
it('34.3.3 avgrensning frafaller bare innsigelsen mot B', () => {
  const { s } = toEnhetsprisvarsler(false);
  const [a, b] = postene(s)[0]!.varsler!;
  const med = { aksepterer: true, godtar_justering: false, varslet_i_tide: false };
  const foer = svarVederlag(s, { P1: med });
  svarVederlag(s, { P1: { ...med, mot_varslene: [a!.id] } });
  const naa = svarVederlag(s, { P1: med });
  kontroller(s, [
    { varsel: a!.id, hendelse: foer.event_id },
    { varsel: b!.id, hendelse: naa.event_id },
  ]);
});
it.each(['innlegg', 'dokument'])(
  '%s før svar uten innsigelse beholder sendt dato ved gjentakelse',
  (art) => {
    const s = paaberopt();
    const varsel = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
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
    const med = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
    const henvisning = { varsel, hendelse: kilde.event_id, element };
    const nytt = {
      ...svar('forhold', s.krav('forhold'), med),
      foerst_gitt: [{ hjemmel: '32.2', ...henvisning }],
    };
    s.send('BH', { type: 'revisjon', erstatter: s.u().spor.forhold.gjeldendeSvar!.id, svar: nytt });
    const forventet = { ...henvisning, dato: art === 'innlegg' ? '2026-10-03' : '2026-10-01' };
    kontroller(s, [forventet]);
    const gjentatt = forhold(s, med);
    kontroller(s, [forventet]);
    expect(tekst(gjentatt)).toContain(art === 'innlegg' ? '3. oktober 2026' : '1. oktober 2026');
    expect(JSON.stringify(gjentatt.data.brevtekst)).toContain(element as string);
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
        svar: nytt,
      })
    ).toBe('UGYLDIG_INNSIGELSESHENVISNING');
    const siste = forhold(s, med);
    kontroller(s, [{ hendelse: siste.event_id }]);
    const feil = structuredClone(s.journal);
    punkter(feil.at(-1)!)[0]!.foerst_gitt = [forventet];
    expect(utledJournal(feil, KJERNE).begrensninger).toContainEqual({
      hendelse: siste.event_id,
      grunn: 'Feil henvisning til første innsigelse etter punkt 32.2.',
    });
  }
);

const motRegningsarbeidet = { P1: { aksepterer: true, varslet_i_tide: false } };

function innsigelseMotVarselet(s: Sak, id: string) {
  return s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
  });
}

it('TK-57: ved bytte fra A til B og C viser utkastet og brevet frafallet mot C (VS-U146 punkt 12 og 16)', () => {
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
  const frafall = svarVederlag(s, uten);
  const brev = tekst(frafall);
  expect(brev).toContain('gir opp innsigelsen i brev 5 av 6. oktober 2026');
  expect(brev).not.toContain('gir opp innsigelsen i brev 7');
  expect(utkast.standpunkter.find((x) => x.hjemmel === hjemmel)).toMatchObject({ iBrevet: true });
  expect(tidligereInnsigelser(u, 'vederlag')).toContainEqual(
    expect.objectContaining({ dokument: motC.event_id, iTideBetyr: 'gir_opp' })
  );
  expect(innsigelsenGjelderIkke(s.u(), frafall.event_id).size).toBe(0);
  const nytt = svarVederlag(s, motRegningsarbeidet);
  kontroller(s, [
    { varsel: b!.varsel, hendelse: nytt.event_id },
    { varsel: c!.varsel, hendelse: nytt.event_id },
  ]);
  s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
  svarVederlag(s, motRegningsarbeidet);
  kontroller(s, [
    { varsel: a!.varsel, hendelse: motA.event_id },
    { varsel: c!.varsel, hendelse: nytt.event_id },
  ]);
});

it('TK-57: innsigelsen først gitt i eget svar på A og gjentatt for P1 omtales ved bytte til B (VS-U146 punkt 13)', () => {
  const s = paaberopt();
  const hjemmel = '34.4';
  const [a] = varsle(s, hjemmel, 'Graving');
  const [b] = varsle(s, hjemmel, 'Pigging');
  const foerste = innsigelseMotVarselet(s, a!.varsel);
  s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel, ...a }] }]));
  svarVederlag(s, motRegningsarbeidet);
  kontroller(s, [{ varsel: a!.varsel, hendelse: foerste.event_id }]);
  const foer = structuredClone(s.journal);
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  const nytt = svarVederlag(s, motRegningsarbeidet);
  kontroller(s, [{ varsel: b!.varsel, hendelse: nytt.event_id }]);
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
  expect(tekst(nytt)).toContain(
    'Innsigelsen i brev 4 av 5. oktober 2026 gjaldt varselet om «Graving» i brev 2 av 3. oktober 2026.'
  );
});

it('TK-57: innsigelsen fra eget svar som er gjentatt for P1, kan avgrenses mot P2 (VS-U146 punkt 12 og 13)', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.4', 'Graving');
  const foerste = innsigelseMotVarselet(s, a!.varsel);
  const post = { ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] };
  s.send('TE', vederlagskrav([post]));
  svarVederlag(s, motRegningsarbeidet);
  s.send(
    'TE',
    vederlagskrav([
      { ...post, id: postene(s)[0]!.id },
      { ...post, beskrivelse: 'Pigging' },
    ])
  );
  const rad = svarVederlag(s, {
    ...motRegningsarbeidet,
    P2: { aksepterer: true, varslet_i_tide: true },
  });
  kontroller(s, [{ post: postene(s)[0]!.id, hendelse: foerste.event_id }]);
  expect(innsigelsenGjelderIkke(s.u(), rad.event_id).get(postene(s)[1]!.id)?.dokument).toBe(
    foerste.event_id
  );
  expect(tekst(rad)).toContain('gjelder ikke P2');
  expect(tekst(rad)).not.toContain('gir opp innsigelsen');
});

it.each(['A', 'C'])(
  'TK-57: P2 avgrenser A og frafaller C med %s varslet først (VS-U146 punkt 12 og 16)',
  (foerst) => {
    const s = paaberopt();
    const hjemmel = '34.4';
    const [eldste] = varsle(s, hjemmel, foerst === 'A' ? 'Graving' : 'Sprenging');
    const [nyeste] = varsle(s, hjemmel, foerst === 'A' ? 'Sprenging' : 'Graving');
    const [a, c] = foerst === 'A' ? [eldste, nyeste] : [nyeste, eldste];
    const motA = innsigelseMotVarselet(s, a!.varsel);
    const motC = innsigelseMotVarselet(s, c!.varsel);
    const post = { ...REGNING, varsler: [{ hjemmel, ...a }] };
    s.send('TE', vederlagskrav([post]));
    svarVederlag(s, motRegningsarbeidet);
    s.send(
      'TE',
      vederlagskrav([
        { ...post, id: postene(s)[0]!.id },
        { ...REGNING, beskrivelse: 'Pigging', varsler: [...post.varsler, { hjemmel, ...c }] },
      ])
    );
    const [p1, p2] = postene(s);
    const tidligere = tidligereInnsigelser(s.u(), 'vederlag').filter((x) => x.gjelder === p2!.id);
    const rad = svarVederlag(s, {
      ...motRegningsarbeidet,
      P2: { aksepterer: true, varslet_i_tide: true },
    });
    const brev = tekst(rad);
    expect(brev).toContain(
      'gir opp innsigelsen i brev 5 av 6. oktober 2026 for P2 mot varselet om «Sprenging»'
    );
    expect(brev).toMatch(/innsigelse i brev 4 av 5. oktober 2026 .*gjelder ikke P2/);
    expect(brev).toContain('Innsigelsen i brev 4 av 5. oktober 2026 gjaldt varselet om «Graving»');
    expect(brev.match(/gir opp innsigelsen/g)).toHaveLength(1);
    expect(tidligere.map((x) => [x.dokument, x.iTideBetyr])).toEqual(
      expect.arrayContaining([
        [motA.event_id, 'gjelder_ikke'],
        [motC.event_id, 'gir_opp'],
      ])
    );
    expect(innsigelsenGjelderIkke(s.u(), rad.event_id).get(p2!.id)?.dokument).toBe(motA.event_id);
    const nytt = svarVederlag(s, { ...motRegningsarbeidet, P2: motRegningsarbeidet.P1 });
    kontroller(
      s,
      [{ post: p1!.id, varsel: a!.varsel, hendelse: motA.event_id }],
      [
        { post: p2!.id, varsel: a!.varsel, hendelse: nytt.event_id },
        { post: p2!.id, varsel: c!.varsel, hendelse: nytt.event_id },
      ]
    );
  }
);

it('TK-54: P2 omtaler A fra første kravsvar for P1 etter bytte til B (VS-U146 punkt 13)', () => {
  const s = paaberopt();
  const hjemmel = '34.4';
  const [a] = varsle(s, hjemmel, 'Graving');
  const [b] = varsle(s, hjemmel, 'Sprenging');
  const post = { ...REGNING, varsler: [{ hjemmel, ...a }] };
  s.send('TE', vederlagskrav([post]));
  const motA = svarVederlag(s, motRegningsarbeidet);
  s.send(
    'TE',
    vederlagskrav([
      { ...post, id: postene(s)[0]!.id },
      { ...post, beskrivelse: 'Pigging' },
    ])
  );
  const [p1, p2] = postene(s);
  svarVederlag(s, { ...motRegningsarbeidet, P2: motRegningsarbeidet.P1 });
  kontroller(
    s,
    [{ post: p1!.id, varsel: a!.varsel, hendelse: motA.event_id }],
    [{ post: p2!.id, varsel: a!.varsel, hendelse: motA.event_id }]
  );
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  const nytt = svarVederlag(s, {
    P1: { aksepterer: true, varslet_i_tide: true },
    P2: motRegningsarbeidet.P1,
  });
  kontroller(s, [{ post: p2!.id, varsel: b!.varsel, hendelse: nytt.event_id }]);
  expect(tekst(nytt)).toContain(
    'Innsigelsen i brev 5 av 6. oktober 2026 gjaldt varselet om «Graving» i brev 2 av 3. oktober 2026.'
  );
  expect(tekst(nytt)).not.toContain('gir opp innsigelsen');
});

it('TK-57: etter bytte tilbake gir byggherren opp en ny innsigelse fra eget varselsvar for P1 (VS-U146 punkt 12 og 16)', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.4', 'Graving');
  const [b] = varsle(s, '34.4', 'Pigging');
  const uten = { P1: { aksepterer: true, varslet_i_tide: true } };
  s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] }]));
  svarVederlag(s, uten);
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  const innlegg = s.send('BH', {
    ...INNLEGGET,
    gjelder: s.journal.at(-1)!.event_id,
    utdypning: 'Graving ble varslet for sent.',
  });
  const motA = innsigelseMotVarselet(s, a!.varsel);
  s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
  const foer = s.u();
  const rad = svarVederlag(s, uten);
  expect(tekst(rad).match(/gir opp innsigelsen/g)).toHaveLength(1);
  expect(tidligereInnsigelser(foer, 'vederlag')).toContainEqual(
    expect.objectContaining({ dokument: motA.event_id, iTideBetyr: 'gir_opp' })
  );
  expect(innsigelsenGjelderIkke(s.u(), rad.event_id).size).toBe(0);
  const sted = {
    hjemmel: '34.4',
    post: postene(s)[0]!.id,
    varsel: a!.varsel,
    hendelse: innlegg.event_id,
    element: (innlegg.data.utsagn as Data[])[0]!.id,
  };
  expect(
    s.avvist('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: { ...vederlagssvar(s, motRegningsarbeidet), foerst_gitt: [sted] },
    })
  ).toBe('UGYLDIG_INNSIGELSESHENVISNING');
});

it('34.4 beholder første dato per varsel ved retting, bytte tilbake og nytt krav', () => {
  const s = paaberopt();
  const a = dokument(s, '34.4', '2026-09-25', 'Graving');
  const [b] = varsle(s, '34.4', 'Pigging');
  const krav = () =>
    vederlagskrav([
      { ...REGNING, id: postene(s)[0]!.id, varsler: [{ hjemmel: '34.4', varsel: a.varsel }] },
    ]);
  s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] }]));
  const med = { P1: { aksepterer: true, varslet_i_tide: false, mener_om_varselet: 'mangler' } };
  const foer = svarVederlag(s, med);
  const kopi = structuredClone(foer);
  s.send('TE', { type: 'retting_av_varseldato', varsel: a.varsel, til: '2026-09-26' });
  svarVederlag(s, med);
  kontroller(s, [{ varsel: a.varsel, hendelse: foer.event_id }]);
  s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [b] });
  svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: true } });
  s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [{ varsel: a.varsel }] });
  s.send('TE', krav());
  svarVederlag(s, med);
  kontroller(s, [{ varsel: a.varsel, hendelse: foer.event_id }]);
  expect(foer).toEqual(kopi);
});
it('34.1.3 svar på varselet før kravet følger med, men ikke etter frafall', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  const foer = s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', a!.varsel, { varslet_i_tide: false }, {}, null)],
  });
  expect(punkter(foer)[0]!.foerst_gitt).toMatchObject([
    { varsel: a!.varsel, hendelse: foer.event_id },
  ]);
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  const med = { P1: { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 } };
  svarVederlag(s, med);
  kontroller(s, [{ hendelse: foer.event_id }]);
  svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } });
  const igjen = svarVederlag(s, med);
  kontroller(s, [{ hendelse: igjen.event_id }]);
  punkter(igjen)[0]!.foerst_gitt = punkter(foer)[0]!.foerst_gitt;
  expect(s.u().forstaatt).toBe(false);
});

it('32.2 beholder A separat når ny påberopelse selv er varsel B (#3462 JA C punkt 3)', () => {
  const s = paaberopt();
  const a = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
  const med = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
  const foer = forhold(s, med);
  s.send('TE', { ...PAABEROPELSE, varsler: ['paaberopelsen'] });
  const b = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
  expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
  const nytt = forhold(s, med);
  forhold(s, med);
  kontroller(s, [{ varsel: b, hendelse: nytt.event_id, dato: '2026-10-05' }]);
  expect(tidligereInnsigelser(s.u(), 'forhold').map((x) => [x.utfall, x.dokument])).toEqual([
    ['vises', foer.event_id],
    ['staar', nytt.event_id],
  ]);
  expect(punkter(foer)[0]!.foerst_gitt).toMatchObject([{ varsel: a, dato: '2026-10-03' }]);
});

it('34.1.2 samlet har egen historikk per kravpost etter delvis frafall (VS-U165)', () => {
  const s = svikt();
  s.send('TE', vederlagskrav([FAST, { ...FAST, beskrivelse: 'Spunt' }]));
  const [a, b] = postene(s);
  const med = { hovedkrav_varslet_i_tide: false };
  const begge = { P1: DELVIS, P2: DELVIS };
  const foer = svarVederlag(s, begge, med);
  const delvis = svarVederlag(
    s,
    { ...begge, P2: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' } },
    med
  );
  expect(tekst(delvis)).toMatch(/gir opp[^\n]*P2/);
  expect(tekst(delvis)).not.toMatch(/gir opp[^\n]*P1/);
  const siste = svarVederlag(s, begge, med);
  kontroller(s, [
    { post: a!.id, hendelse: foer.event_id },
    { post: b!.id, hendelse: siste.event_id },
  ]);
  const feil = structuredClone(s.journal);
  const steder = punkter(feil.at(-1)!)[0]!.foerst_gitt as Data[];
  steder[1]!.post = a!.id;
  expect(utledJournal(feil, KJERNE).forstaatt).toBe(false);
});

it.each(['34.1.3', '34.4'])(
  '%s har to første datoer på samme post, også ved gjentakelse',
  (hjemmel) => {
    const s = paaberopt();
    const [a, b] = varsle(s, hjemmel, 'Betong', 'Armering');
    const saerskilt = hjemmel === '34.1.3';
    const varsler = [a, b].map((v) => ({ hjemmel, ...v }));
    s.send('TE', vederlagskrav([{ ...(saerskilt ? SAERSKILT : REGNING), varsler }]));
    const med = saerskilt
      ? { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 }
      : { aksepterer: true, varslet_i_tide: false };
    const foer = svarVederlag(s, {
      P1: { ...med, [saerskilt ? 'saerskilt_mot_varslene' : 'mot_varslene']: [b!.varsel] },
    });
    const begge = svarVederlag(s, { P1: med });
    svarVederlag(s, { P1: med });
    kontroller(s, [
      { varsel: a!.varsel, hendelse: begge.event_id },
      { varsel: b!.varsel, hendelse: foer.event_id },
    ]);
    const feil = structuredClone(s.journal);
    const steder = punkter(feil.at(-1)!)[0]!.foerst_gitt as Data[];
    steder[0]!.varsel = b!.varsel;
    steder[1]!.varsel = a!.varsel;
    expect(utledJournal(feil, KJERNE).forstaatt).toBe(false);
  }
);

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
      kontroller(s, [{ varsel: id, hendelse: rad.event_id }]);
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
      const konkret = mener !== 'mangler' || utpekt;
      const uten = s.avvisning('BH', eget(true));
      if (konkret || hjemmel === '34.3.3') expect(uten).toBeNull();
      else if (hjemmel === '34.4')
        expect(uten).toMatchObject({
          regel: 'UGYLDIG_VURDERING',
          melding: expect.stringContaining('ingen innsigelse å gi opp'),
        });
      else expect(uten?.regel).toBe('INGEN_INNSIGELSE');
      expect(harHattInnsigelseMotVarselet(s.u(), 'vederlag', id, hjemmel)).toBe(konkret);
      s.send('BH', eget(false));
      expect(harHattInnsigelseMotVarselet(s.u(), 'vederlag', id, hjemmel)).toBe(true);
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
  kontroller(s, [{ hendelse: foer.event_id }]);
  expect((punkter(s.journal.at(-1)!)[0]!.foerst_gitt as Data[])[0]).not.toHaveProperty('varsel');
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
    kontroller(s, [{ varsel: a!.varsel, dato: '2026-10-06' }]);
    s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
    innlegg();
    innlegg();
    const nytt = med(b!.varsel);
    const forventet = { varsel: b!.varsel, hendelse: nytt.event_id, dato: '2026-10-10' };
    kontroller(s, [forventet]);
    const gjentatt = tekst(med(b!.varsel));
    kontroller(s, [forventet]);
    expect(gjentatt).toMatch(/Armering[^\n]*10\. oktober 2026/);
    expect(gjentatt).toMatch(/6\. oktober 2026[^\n]*Betong|Betong[^\n]*6\. oktober 2026/);
    expect(
      tidligereInnsigelser(s.u(), 'vederlag').map((x) => [x.utfall, x.dokument, x.dag])
    ).toEqual([
      ['vises', foer.event_id, '2026-10-06'],
      ['staar', nytt.event_id, '2026-10-10'],
    ]);
    const feil = structuredClone(s.journal);
    punkter(feil.at(-1)!)[0]!.foerst_gitt = [
      { ...(punkter(foer)[0]!.foerst_gitt as Data[])[0], varsel: b!.varsel },
    ];
    expect(utledJournal(feil, KJERNE).forstaatt).toBe(false);
    s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
    med(a!.varsel);
    kontroller(s, [{ varsel: a!.varsel, hendelse: foer.event_id, dato: '2026-10-06' }]);
    svarVederlag(s, { P1: { ...DELVIS, godkjent_beloep: 80000, saerskilt_varslet_i_tide: true } });
    s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
    med(b!.varsel);
    kontroller(s, [forventet]);
    s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
    const igjen = med(a!.varsel);
    kontroller(s, [{ varsel: a!.varsel, hendelse: igjen.event_id }]);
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
    expect(
      tidligereInnsigelser(s.u(), 'vederlag')
        .filter((x) => x.hjemmel === '34.1.2')
        .map((x) => x.dokument)
    ).toEqual(iTide ? [] : [foer.event_id]);
    const igjen = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
    kontroller(s, [{ post: a!.id, varsel, hendelse: iTide ? igjen.event_id : foer.event_id }]);
    expect(punkter(foer)[0]!.foerst_gitt).toMatchObject([{ post: a!.id }, { post: b!.id }]);
  }
);

it.each(['innlegg', 'dokument'])(
  '34.3.3 med to varsler holder første dato i %s for A adskilt fra B (#3462 JA C punkt 3)',
  (art) => {
    const { s, a, b } = toEnhetsprisvarsler(false);
    const post = postene(s)[0]!.id;
    const kilde =
      art === 'innlegg'
        ? s.send('BH', {
            ...INNLEGGET,
            gjelder: s.journal.at(-1)!.event_id,
            utdypning: 'Transporten ble varslet for sent.',
          })
        : s.send('BH', {
            type: 'registrert_brev',
            innhold: [{ avsender: 'BH', art: 'svar', spor: 'vederlag' }],
            sendt: '2026-10-04',
            ...SOM_BREV,
            dokumentasjon: [randomUUID()],
          });
    const element = ((kilde.data.utsagn ?? kilde.data.innhold) as Data[])[0]!.id;
    const motA = { post, varsel: a.varsel, hendelse: kilde.event_id, element };
    const med = { aksepterer: true, godtar_justering: false, varslet_i_tide: false };
    const nytt = vederlagssvar(s, { P1: { ...med, mot_varslene: [a.varsel] } });
    s.send('BH', {
      type: 'brev',
      svar: [{ ...nytt, foerst_gitt: [{ hjemmel: '34.3.3', ...motA }] }],
    });
    const foer = { ...motA, dato: art === 'innlegg' ? '2026-10-07' : '2026-10-04' };
    kontroller(s, [foer]);
    const begge = svarVederlag(s, { P1: med });
    const gjentatt = svarVederlag(s, { P1: med });
    expect(tekst(gjentatt)).toMatch(/Bergkvalitet[^\n]*9\. oktober 2026/);
    expect(
      tekst(gjentatt)
        .split('\n')
        .find((l) => l.includes('Innsigelsen mot') && l.includes('Transport'))
    ).toContain(art === 'innlegg' ? '7. oktober 2026' : '4. oktober 2026');
    expect(JSON.stringify(gjentatt.data.brevtekst)).toContain(element as string);
    kontroller(s, [foer, { post, varsel: b.varsel, hendelse: begge.event_id, dato: '2026-10-09' }]);
  }
);

it('34.1.2 med to krav som selv er varsler skiller A og B (#3462 JA C punkt 3)', () => {
  const s = svikt();
  const med = (post: string) =>
    svarVederlag(s, { [post]: DELVIS }, { hovedkrav_varslet_i_tide: false });
  s.send('TE', vederlagskrav([FAST]));
  const a = med('P1');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
  expect(s.u().spor.vederlag.gjeldendeSvar).toBeNull();
  const historikk = () =>
    tidligereInnsigelser(s.u(), 'vederlag').filter((x) => x.hjemmel === '34.1.2');
  expect(historikk()).toMatchObject([
    { utfall: 'staar', dokument: a.event_id, iTideBetyr: 'gir_opp' },
  ]);
  const b = med('P2');
  const igjen = tekst(med('P2'));
  expect(igjen).toContain(
    'Innsigelsen mot varselet i brev 2 av 3. oktober 2026 ble først gjort gjeldende i brev 3 av 4. oktober 2026. Innsigelsen i brev 6 av 7. oktober 2026 gjaldt varselet i brev 5 av 6. oktober 2026.'
  );
  kontroller(s, [{ hendelse: a.event_id }, { hendelse: b.event_id }]);
  expect(historikk()).toMatchObject([
    { utfall: 'staar', dokument: a.event_id },
    { utfall: 'staar', dokument: b.event_id },
  ]);
});

it.each(['like', 'ulik dato', 'ulikt omfang'])(
  '34.1.3 samlet tekst krever samme kilder og avgrensning per post (%s, VS-U146 nr. 13 og 15)',
  (variant) => {
    const s = paaberopt();
    const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
    const varsler = [a, b].map((v) => ({ hjemmel: '34.1.3', ...v }));
    const bareBetong = variant === 'ulikt omfang';
    s.send(
      'TE',
      vederlagskrav([
        { ...SAERSKILT, varsler: bareBetong ? varsler.slice(0, 1) : varsler },
        { ...SAERSKILT, beskrivelse: 'Armering', varsler },
      ])
    );
    const dokumentMedSvar = (sendt: string) =>
      s.send('BH', {
        type: 'registrert_brev',
        innhold: [{ avsender: 'BH', art: 'svar', spor: 'vederlag' }],
        sendt,
        ...SOM_BREV,
        dokumentasjon: [randomUUID()],
      });
    const d1 = dokumentMedSvar('2026-10-04');
    const d2 = dokumentMedSvar('2026-10-05');
    const [p1, p2] = postene(s);
    const med = { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 };
    const nytt = vederlagssvar(s, {
      P1: med,
      P2: bareBetong ? { ...med, saerskilt_mot_varslene: [a!.varsel] } : med,
    });
    const kilde = (post: string, varsel: string, d: Journalrad) => ({
      post,
      varsel,
      hjemmel: '34.1.3',
      hendelse: d.event_id,
      element: (d.data.innhold as Data[])[0]!.id,
    });
    const foerstGitt = [
      kilde(p1!.id, a!.varsel, d1),
      kilde(p2!.id, a!.varsel, d1),
      kilde(p2!.id, b!.varsel, d2),
    ];
    if (variant === 'like') foerstGitt.push(kilde(p1!.id, b!.varsel, d2));
    const brev = s.send('BH', {
      type: 'brev',
      svar: [bareBetong ? nytt : { ...nytt, foerst_gitt: foerstGitt }],
    });
    if (!bareBetong) {
      kontroller(
        s,
        [{ dato: '2026-10-04' }, { dato: variant === 'like' ? '2026-10-05' : '2026-10-07' }],
        [{ dato: '2026-10-04' }, { dato: '2026-10-05' }]
      );
      expect.soft(tekst(brev)).toContain('5. oktober 2026');
    } else expect.soft(tekst(brev)).toContain('Innsigelsen gjelder bare varselet om «Betong»');
    expect(tekst(brev).includes('Innsigelsen gjelder alle kravpostene.')).toBe(variant === 'like');
  }
);

it.each(['sending', 'gjenlesing', 'gjentakelse', 'dokument'])(
  '32.2 uten varsel avviser kilden fra før frafall ved %s (#3634, VS-U146 nr. 13, VS-U167)',
  (steg) => {
    const s = svikt();
    const innlegg = () => {
      const rad = s.send('BH', {
        ...INNLEGGET,
        gjelder: s.journal.at(-1)!.event_id,
        utdypning: 'Varselet mangler.',
      });
      return { hendelse: rad.event_id, element: (rad.data.utsagn as Data[])[0]!.id };
    };
    const tidligereDokument = () => {
      const rad = s.send('BH', {
        type: 'registrert_brev',
        innhold: [{ avsender: 'BH', art: 'svar', spor: 'forhold' }],
        sendt: '2026-10-03',
        ...SOM_BREV,
        dokumentasjon: [randomUUID()],
      });
      return { hendelse: rad.event_id, element: (rad.data.innhold as Data[])[0]!.id };
    };
    const gammel = steg === 'dokument' ? tidligereDokument() : innlegg();
    const med = {
      resultat: 'avslaatt',
      grunnlag_varslet_i_tide: false,
      mener_om_varselet: 'mangler',
    };
    const medKilde = (kilde: Data) => ({
      ...svar('forhold', s.krav('forhold'), med),
      foerst_gitt: [{ hjemmel: '32.2', ...kilde }],
    });
    const foer = s.send('BH', { type: 'brev', svar: [medKilde(gammel)] });
    kontroller(s, [{ ...gammel, dato: '2026-10-03' }]);
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    const ny = innlegg();
    const igjen = (kilde: Data) => ({
      type: 'revisjon',
      erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
      svar: medKilde(kilde),
    });
    expect(s.avvist('BH', igjen(ny))).toBeNull();
    if (steg === 'gjentakelse') {
      s.send('BH', igjen(ny));
      kontroller(s, [{ ...ny, dato: '2026-10-06' }]);
    }
    if (steg !== 'gjenlesing') {
      expect(s.avvist('BH', igjen(gammel))).toBe('UGYLDIG_INNSIGELSESHENVISNING');
      return;
    }
    const siste = s.send('BH', igjen(ny));
    kontroller(s, [{ ...ny, dato: '2026-10-06' }]);
    const feil = structuredClone(s.journal);
    punkter(feil.at(-1)!)[0]!.foerst_gitt = punkter(foer)[0]!.foerst_gitt;
    expect(utledJournal(feil, KJERNE).begrensninger).toContainEqual({
      hendelse: siste.event_id,
      grunn: 'Feil henvisning til første innsigelse etter punkt 32.2.',
    });
  }
);

function varsleEtter3412(s: Sak) {
  const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  return (rad.data.utsagn as { id: string }[])[0]!.id;
}

it.each([false, true])(
  '34.1.2 frafall på B etter trekk, tidligere varsel A %s (#3634, VS-U146 nr. 12 og 16, VS-U164)',
  (medA) => {
    const s = svikt();
    const a = medA ? varsleEtter3412(s) : undefined;
    s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
    const b = s.krav('vederlag');
    const eget = { type: 'brev', svar: [svar('vederlag', b, { varslet_i_tide: true }, {}, null)] };
    const foer = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
    const [henvisning] = s.u().spor.vederlag.gjeldendeKrav!.innhold.viser_til as Data[];
    expect(henvisning!.id).not.toBe(b);
    kontroller(s, [
      ...(a ? [{ varsel: a, hendelse: foer.event_id }] : []),
      { varsel: henvisning!.id, hendelse: foer.event_id },
    ]);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(innsigelseneFoer(s.u(), 'vederlag', b)).toMatchObject([
      { gjelder: b, dokument: foer.event_id },
    ]);
    expect(s.avvist('BH', eget)).toBeNull();
    s.send('BH', eget);
    const u = utledJournal(structuredClone(s.journal), KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(innsigelseneFoer(u, 'vederlag', b)).toEqual([]);
    if (a)
      expect(innsigelseneFoer(u, 'vederlag', a)).toMatchObject([
        { gjelder: a, dokument: foer.event_id },
      ]);
    s.send('TE', vederlagskrav([FAST], { viser_til: [{ varsel: b }] }));
    const etter = svarVederlag(s, { P2: DELVIS }, { hovedkrav_varslet_i_tide: false });
    kontroller(s, [
      ...(a ? [{ varsel: a, hendelse: foer.event_id }] : []),
      { varsel: henvisning!.id, hendelse: etter.event_id },
    ]);
  }
);

it('34.1.2 innsigelse bare mot A gir ikke grunnlag for frafall mot B etter trekk (#3634, VS-U146 nr. 16)', () => {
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
  expect(s.avvist('BH', eget(b, true))).toBe('INGEN_INNSIGELSE');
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
  '%s avviser eldre %s etter ny innsigelse, ny kilde tilgjengelig %s (VS-U146 nr. 13)',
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
    const [p1, p2] = postene(s);
    const her = { post: p1!.id, varsel: a!.varsel };
    const annen = samlet
      ? { post: p2!.id, varsel: a!.varsel }
      : { post: p1!.id, varsel: b!.varsel };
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
    const vurder = (frafall = false) =>
      samlet
        ? vederlagssvar(
            s,
            { P1: frafall ? { ...DELVIS, hvis_for_sent: 'gjelder_ikke' } : DELVIS, P2: DELVIS },
            { hovedkrav_varslet_i_tide: false }
          )
        : vederlagssvar(s, { P1: frafall ? { ...med, saerskilt_mot_varslene: [b!.varsel] } : med });
    const gammel = kilde('2026-10-03');
    const foer = s.send('BH', {
      type: 'brev',
      svar: [
        { ...vurder(), foerst_gitt: [her, annen].map((mot) => ({ hjemmel, ...mot, ...gammel })) },
      ],
    });
    const beholdt = { ...annen, ...gammel, dato: '2026-10-03' };
    kontroller(s, [{ ...her, ...gammel, dato: '2026-10-03' }, beholdt]);
    const revisjon = (nytt: Data) => ({
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: nytt,
    });
    s.send('BH', revisjon(vurder(true)));
    kontroller(s, [beholdt]);
    const visTil = (sted: Data) =>
      revisjon({ ...vurder(), foerst_gitt: [{ hjemmel, ...her, ...sted }] });
    expect(s.avvist('BH', visTil(gammel))).toBe('UGYLDIG_INNSIGELSESHENVISNING');
    if (nyKilde) {
      const ny = kilde('2026-10-06');
      const fornyet = s.send('BH', revisjon(vurder()));
      kontroller(s, [{ ...her, hendelse: fornyet.event_id, dato: '2026-10-07' }, beholdt]);
      expect.soft(s.avvist('BH', visTil(gammel))).toBe('UGYLDIG_INNSIGELSESHENVISNING');
      s.send('BH', visTil(ny));
      kontroller(s, [{ ...her, ...ny, dato: '2026-10-06' }, beholdt]);
      return;
    }
    const igjen = s.send('BH', revisjon(vurder()));
    kontroller(s, [{ ...her, hendelse: igjen.event_id, dato: '2026-10-06' }, beholdt]);
    expect.soft(s.avvist('BH', visTil(gammel))).toBe('UGYLDIG_INNSIGELSESHENVISNING');
    const siste = s.send('BH', revisjon(vurder()));
    kontroller(s, [{ ...her, hendelse: igjen.event_id, dato: '2026-10-06' }, beholdt]);
    const feil = structuredClone(s.journal);
    punkter(feil.at(-1)!)[0]!.foerst_gitt = punkter(foer)[0]!.foerst_gitt;
    expect(utledJournal(feil, KJERNE).begrensninger).toContainEqual({
      hendelse: siste.event_id,
      grunn: `Feil henvisning til første innsigelse etter punkt ${hjemmel}.`,
    });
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
  '34.1.2 samlet innsigelse etter trekk, %s, frafall på %s (VS-U146 nr. 12 og 16, VS-U164, VS-U167)',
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
    const innsigelsen = a ? 'brev 4 av 5. oktober 2026' : 'brev 3 av 4. oktober 2026';
    const bBrev = a ? 'brev 3 av 4. oktober 2026' : 'brev 2 av 3. oktober 2026';
    const varsler = a ? [a, b] : [b];
    const rekkefolge = rekke === 'B så A' ? [...varsler].reverse() : varsler;
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const staar = new Set(varsler);
    const kontrollerHistorikk = () => {
      const u = utledJournal(structuredClone(s.journal), KJERNE);
      expect(u.begrensninger).toEqual([]);
      for (const id of varsler) {
        expect(innsigelseneFoer(u, 'vederlag', id)).toEqual(
          staar.has(id) ? [{ gjelder: id, hjemmel: '34.1.2', dokument: foer.event_id }] : []
        );
      }
    };
    kontrollerHistorikk();
    for (const id of rekkefolge) {
      const eget = {
        type: 'brev',
        svar: [svar('vederlag', id, { varslet_i_tide: true }, {}, null)],
      };
      expect.soft(harHattInnsigelseMotVarselet(s.u(), 'vederlag', id, '34.1.2')).toBe(true);
      expect(s.avvist('BH', eget)).toBeNull();
      const vist = tekst(s.visRad('BH', eget)!);
      const brev = tekst(s.send('BH', eget));
      expect(brev).toBe(vist);
      const varselbrev = id === b ? bBrev : 'brev 2 av 3. oktober 2026';
      expect(brev).toContain(
        `Byggherren svarer på varselet om vederlagsjustering i ${varselbrev}.`
      );
      expect.soft(brev).toContain(`Byggherren gir opp innsigelsen i ${innsigelsen} mot varselet.`);
      if (mener !== 'for_sent')
        expect(brev).toContain(
          mener === 'mangler'
            ? 'Byggherren gjør ikke lenger gjeldende at varselet mangler.'
            : 'Byggherren gjør ikke lenger gjeldende at varselet mangler eller kom for sent.'
        );
      staar.delete(id);
      kontrollerHistorikk();
      expect(tekst(s.journal.at(-1)!)).toBe(vist);
    }
  }
);

it('34.1.2 eget frafall viser til den første innsigelsen på varselet (VS-U146 nr. 12 og 16)', () => {
  const s = svikt();
  const a = varsleEtter3412(s);
  const eget = (iTide: boolean) => svar('vederlag', a, { varslet_i_tide: iTide }, {}, null);
  const foer = s.send('BH', { type: 'brev', svar: [eget(false)] });
  const rad = s.send('BH', { type: 'revisjon', erstatter: svaret(foer).id, svar: eget(true) });
  expect(tekst(rad)).toContain(
    'Byggherren gir opp innsigelsen i brev 3 av 4. oktober 2026 mot varselet.'
  );
  expect(innsigelseneFoer(s.u(), 'vederlag', a)).toEqual([]);
});

it.each([
  ['mangler', 'mangler', 'mangler'],
  ['mangler', 'for_sent_og_mangler', 'mangler eller kom for sent'],
  ['for_sent_og_mangler', 'for_sent_og_mangler', 'mangler eller kom for sent'],
  ['for_sent', 'mangler', 'mangler eller kom for sent'],
  ['mangler', 'for_sent', 'mangler eller kom for sent'],
] as const)(
  '34.1.2 ett frafall på B for to poster, fra %s til %s beholder første dato og innhold (VS-U146 nr. 12–13 og 16, VS-U164)',
  (foerst, saa, grunn) => {
    const s = svikt();
    varsleEtter3412(s);
    s.send(
      'TE',
      vederlagskrav([FAST, { ...FAST, beskrivelse: 'Spunt' }], { viser_til: [{ kravet: true }] })
    );
    const b = s.krav('vederlag');
    svarVederlag(
      s,
      { P1: DELVIS, P2: DELVIS },
      { hovedkrav_varslet_i_tide: false, mener_om_varselet: foerst }
    );
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const eget = (iTide: boolean) =>
      svar(
        'vederlag',
        b,
        { varslet_i_tide: iTide, ...(!iTide && { mener_om_varselet: saa }) },
        {},
        null
      );
    const gjentatt = s.send('BH', { type: 'brev', svar: [eget(false)] });
    expect(tekst(gjentatt)).not.toContain('gir opp');
    expect(tekst(gjentatt)).toContain('jf. innsigelsen i brev 4 av 5. oktober 2026');
    const rad = s.send('BH', {
      type: 'revisjon',
      erstatter: svaret(gjentatt).id,
      svar: eget(true),
    });
    expect(tekst(rad)).toContain(`Byggherren gjør ikke lenger gjeldende at varselet ${grunn}.`);
    expect(tekst(rad)).toContain(
      'Byggherren gir opp innsigelsen i brev 4 av 5. oktober 2026 mot varselet.'
    );
    expect(tekst(rad).match(/Byggherren gir opp innsigelsen/g)).toHaveLength(1);
  }
);
