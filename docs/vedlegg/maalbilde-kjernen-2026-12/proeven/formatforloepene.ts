import type { Fristsvar } from './formatet.ts';
/** Forløpene i forloep.md og forloep-codex.md på vedtaksgrenen, som data i formatet. Beløpene er i tusen kroner. */
import {
  bhSvarer, brev, bytter, d, dgr, dokument, forholdssvar, forSent, frist, fristkrav, fristsvar, gittI, ikkeBesvart, 
  innlegg, iSak, spurtI, svarForSent, justeres, justert, kr, mangler, p, paaForm, paalegg, papirordre, post, regning, sa, sier, henv, svarPaaForespoersel,
  svikt, TAPT, teGodtar, teKrever, tePaaberoper, teTrekker, varsel, vederlagskrav, vederlagssvar, type Tilfelle,
  avslutter, bortfalt, elementISak, omKronene, omDagene, medForespoersel, gir, begrunnelsen, del, postIDeler, bestrid, enhetspriser, FORMEN_AVSLAATT, godkjent, hele, heleIgjen, betinget, kreverTilbud, retter, rigg, varslet,
} from './formatbyggere.ts';

/** Varslet om stein og vinterarbeid, og spurt bare om stein (N57 og N63). */
const TO_VARSLER = [
  sier('b1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }, { art: 'varsel', ...varsel('v2', '33.4', henv('b1', d(1, 3)), 'vinterarbeid') }),
  sier('b2', 'BH', d(10, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
];
const KRAVET = (dager: number) => fristkrav('k1', [
  varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein'), varsel('v2', '33.4', henv('b1', d(1, 3)), 'vinterarbeid'),
  svarPaaForespoersel('v3', henv('b3', d(20, 3)), henv('b2', d(10, 3), 'f1')), varsel('v4', '33.6.1', henv('b3', d(20, 3))),
], [frist('T1', dager, ['v1', 'v2', 'v3', 'v4'])]);

/** Varslet i KOE-1 1.3 og spurt der 1.4. Kravet i KOE-2 er sendt den samme dagen (CF-23). */
const SPURT_I_KOE_1 = [
  sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
  sier('a2', 'BH', d(1, 4), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
];
/** Kravet på 6 dager i KOE-2 er det første svaret på forespørselen i KOE-1. */
const SVAR_I_KOE_2 = (spurt: string) => teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [
  medForespoersel('v1', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein', { henvisning: elementISak('sak-1', 'a2', spurt, 'f1', 'brev 2 i KOE-1') }),
  svarPaaForespoersel('v3', henv('b1', d(1, 4)), elementISak('sak-1', 'a2', spurt, 'f1', 'brev 2 i KOE-1')), varsel('v2', '33.6.1', henv('b1', d(1, 4))),
], [frist('T1', 6, ['v1', 'v3', 'v2'])]));
/** 14 dager krevd på varselet om vinterarbeid, og så spurt om stein (CF-24 og CF-25). */
const BYTTET = [
  sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }),
  sier('b2', 'TE', 2, { art: 'varsel', ...varsel('v2', '33.4', henv('b2', 2), 'vinterarbeid') }),
  teKrever('b3', 8, fristkrav('k1', [varsel('v2', '33.4', henv('b2', 2), 'vinterarbeid'), varsel('v3', '33.6.1', henv('b3', 8))], [frist('T1', 14, ['v2', 'v3'])])),
  sier('b4', 'BH', 12, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }),
];

const KREVER_14 = (brevet: string, dag: number, id: string, fristen: string, bestrider?: [string]) =>
  fristkrav(id, [varsel(`${id}-33.4`, '33.4', henv(brevet, dag)), varsel(`${id}-33.6.1`, '33.6.1', henv(brevet, dag))], [frist(fristen, 14, [`${id}-33.4`, `${id}-33.6.1`], { frist: { navn: 'T1' }, ...(bestrider ? { bestrider } : {}) })]);
const FOERSTE_ORDRE = sier('eo1', 'BH', 8, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: ['Ta'], frister: [{ navn: 'T1', dager: 10 }] });
/** KOE-2: Totalentreprenøren bestrider de 10 dagene og krever at det skal bli 14. */
const BESTRIDER_10 = (resultat: 'godkjent' | 'avslaatt', svaret: Fristsvar) => [
  teKrever('c1', 12, { id: 'kb', spor: 'forhold', hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-1' }, KREVER_14('c1', 12, 'k2', 'Tb', ['o1'])),
  bhSvarer('c2', 15, forholdssvar('sb', 'kb', resultat), svaret),
];

/** Varslet om stein og vinterarbeid, og spurt om stein. Dagene er spesifisert 5.3 og 20.3, 5 dager hver gang. */
const SPESIFISERT = [
  ...TO_VARSLER, sier('b1b', 'TE', d(5, 3), { art: 'varsel', ...varsel('v3', '33.6.1', henv('b1b', d(5, 3))) }),
  teKrever('b3', d(20, 3), fristkrav('k1', [
    varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein'), varsel('v2', '33.4', henv('b1', d(1, 3)), 'vinterarbeid'), varsel('v3', '33.6.1', henv('b1b', d(5, 3))), varsel('v5', '33.6.1', henv('b3', d(20, 3))),
    svarPaaForespoersel('v4', henv('b3', d(20, 3)), henv('b2', d(10, 3), 'f1')),
  ], [frist('T1', 10, ['v1', 'v2', 'v3', 'v5', 'v4'])])),
];

const paaRegning = { oppgjoersform: 'regningsarbeid' as const };

export const FORLOEP: Tilfelle[] = [
  // ── Sagt utenfor løsningen ──
  { id: 'N1', hendelser: [
    dokument('e1', 'TE', d(1, 11), 3, [varslet('TE', 'v1', { spor: 'vederlag', hjemmel: '34.1.2' })]),
    teKrever('b1', d(1, 11), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 3))], [p('P1', 100, ['v1'])])),
  ] },
  { id: 'N2', hendelser: [
    dokument('e1', 'TE', 20, 3, [sa('TE', 'krav', { spor: 'forhold' }), sa('TE', 'krav', { spor: 'vederlag' })]),
    dokument('e2', 'TE', 20, 12, [sa('BH', 'svar', { spor: 'forhold', svarer_paa: henv('e1', 3) }), sa('BH', 'svar', { spor: 'vederlag', svarer_paa: henv('e1', 3) })]),
    dokument('e3', 'TE', 20, 14, [sa('TE', 'godtakelse', { spor: 'vederlag', svarer_paa: henv('e2', 12) })]),
    teKrever('b1', d(1, 11), svikt('k0', 1, gittI(henv('e1', 3))), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 3))], [p('P1', 500, ['v1'], gittI(henv('e1', 3)))])),
    bhSvarer('b2', d(5, 11), forholdssvar('s0', 'k0', 'godkjent', undefined, gittI(henv('e2', 12))), vederlagssvar('s1', 'k1', post('P1', [], kr(400, gittI(henv('e2', 12)))))),
    teGodtar('b3', d(6, 11), 's1', omKronene(gir('P1', kr(500), kr(400))), gittI(henv('e3', 14))),
  ] },
  { id: 'N3', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, ['v1'])])),
    dokument('e1', 'BH', 19, 12, [sa('BH', 'svar', { spor: 'vederlag', svarer_paa: henv('b1', 5, 'k1') })]),
    bhSvarer('b2', 20, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(400, gittI(henv('e1', 12)))))),
  ] },
  { id: 'N4', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, ['v1'])])),
    dokument('e1', 'BH', 19, 12, [sa('BH', 'svar', { spor: 'vederlag' })]),
    bhSvarer('b2', 20, vederlagssvar('s1', 'k1', post('P1', [], kr(350)))),
  ] },
  { id: 'N11', hendelser: [
    teKrever('b1', 3, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 3))], [p('P1', 500, ['v1'])])),
    papirordre('eo', 12, 9, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }),
    sier('ny', 'TE', 14, { id: 'u', art: 'bestridelse_av_utsagn', endringsordre: 'eo', ubesvart: ['P1'] }),
  ], merknad: 'Papirordren står i EO-saken, og brevet «ny» i den nye KOE-saken.' },
  { id: 'N12', hendelser: [
    dokument('e1', 'TE', 20, d(28, 9), [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
  ], andreSaker: { 'sak-2': [teKrever('b1', 22, vederlagskrav('k1', [varsel('v1', '34.1.2', iSak('sak-1', 'e1', d(28, 9), 'e-post i KOE-1'))], [p('P1', 100, ['v1'])]))] } },
  { id: 'N13', hendelser: [
    dokument('e1', 'BH', 13, 12, [sa('BH', 'svar', { spor: 'vederlag' })]),
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 400, ['v1'])])),
    bhSvarer('b2', 14, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(300)))),
    bhSvarer('b3', 15, vederlagssvar('s2', 'k1', post('P1', [], kr(300)))),
    dokument('e0', 'TE', 16, 2, [varslet('TE', 'v2', { hjemmel: '34.1.2' })]),
    bytter('b4', 16, ['P1'], 'v1', varsel('v2', '34.1.2', henv('e0', 2))),
    { type: 'dokument', id: 'e2', part: 'BH', dato: d(17), retter: 'e1', ikke_i_saken: true },
  ] },
  { id: 'N14', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, ['v1'])])),
    dokument('e1', 'BH', 13, 12, [sa('BH', 'svar', { spor: 'vederlag' })]),
    innlegg('b2', 'TE', 14, 'e1', true),
    bhSvarer('b3', 20, vederlagssvar('s1', 'k1', post('P1', [], kr(300)))),
  ] },
  { id: 'N15', hendelser: [
    dokument('e1', 'TE', 4, 3, [varslet('TE', 'v1', { hjemmel: '32.2' }), sa('TE', 'krav', { spor: 'vederlag' })]),
    innlegg('b1', 'BH', 5, 'e1'),
  ] },
  { id: 'N16', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, ['v1'])])),
    bhSvarer('b2', 12, hele(vederlagssvar('s1', 'k1', post('P1', [], kr(500))))),
    dokument('e1', 'BH', 13, 6, [sa('BH', 'svar', { hjemmel: '34.1.2' })]),
    bhSvarer('b3', 14, vederlagssvar('s2', 'k1', post('P1', [forSent('v1', gittI(henv('e1', 6)))], kr(500)))),
  ] },
  { id: 'N18', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, ['v1'])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [], kr(400)))),
    bhSvarer('b3', 20, vederlagssvar('s2', 'k1', post('P1', [], kr(350)))),
    dokument('e1', 'TE', 25, 14, [sa('TE', 'godtakelse', { spor: 'vederlag', svarer_paa: henv('b2', 5, 's1') })]),
  ] },
  { id: 'N24', hendelser: [
    dokument('e1', 'TE', 14, 9, [varslet('TE', 'v0', { hjemmel: '32.2' })]),
    tePaaberoper('b1', 14, paalegg('k0', 8, [varsel('v0', '32.2', henv('e1', 9))])),
  ], merknad: 'E-posten og påberopelsen lagres sammen når saken opprettes, så stedet finnes når påberopelsen viser til det.' },
  { id: 'F10', hendelser: [
    dokument('e1', 'TE', 6, 5, [sa('TE', 'krav', { spor: 'vederlag' }), sa('BH', 'svar', { spor: 'vederlag' })], { korrespondansetype: 'moetereferat' }),
  ] },
  { id: 'F13', hendelser: [
    dokument('e1', 'TE', 6, 5, [sa('TE', 'krav', { spor: 'frist' })]),
    teKrever('b1', 7, fristkrav('k1', [varsel('v1', '33.4', henv('e1', 5)), varsel('v2', '33.6.1', henv('e1', 5))], [frist('T1', 8, ['v1', 'v2'], gittI(henv('e1', 5)))])),
  ], merknad: 'Den andre saken har det samme dokumentet og et krav på 6 dager.' },
  { id: 'F66', hendelser: [dokument('e1', 'BH', 6, 5, [sa('BH', 'svar', { spor: 'vederlag' })])] },

  // ── Varslene ──
  { id: 'N6', hendelser: [
    teKrever('b1', 26, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 26), 'stein')], [justert('P1', 60, ['v1'])])),
    bhSvarer('b2', d(2, 11), vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], justeres()))),
    dokument('e1', 'TE', d(10, 11), 9, [varslet('TE', 'v2', { hjemmel: '34.3.3', gjelder: 'stein' })]),
    bytter('b3', d(10, 11), ['P1'], 'v1', varsel('v2', '34.3.3', henv('e1', 9), 'stein')),
    bhSvarer('b4', d(12, 11), vederlagssvar('s2', 'k1', post('P1', [forSent('v2', gittI(henv('b2', d(2, 11)), { gjaldt: varsel('v1', '34.3.3', henv('b1', 26), 'stein') }))], justeres()))),
  ] },
  { id: 'N7', hendelser: [
    teKrever('b1', 12, svikt('k0', 1), fristkrav('k1',
      [varsel('v1', '33.4', iSak('sak-1', 'a1', 3, 'brev 1 i KOE-1')), varsel('v2', '33.6.1', henv('b1', 12))], [frist('T1', 20, ['v1', 'v2'])])),
    bhSvarer('b2', 14, fristsvar('s1', 'k1', post('T1', [mangler('v1')], dgr(20)))),
  ], andreSaker: { 'sak-1': [
    sier('a1', 'TE', 3, { art: 'varsel', ...varsel('v1', '33.4', henv('a1', 3)) }),
    sier('a2', 'BH', 5, { id: 'a2u', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }),
    teTrekker('a3', 8, 'a0', avslutter()),
  ] }, merknad: 'At påberopelsen i sak 1 er trukket, slås opp der når kravet vises, for trekket kan komme senere.' },
  { id: 'N8', hendelser: [
    sier('b1', 'TE', 3, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 3)) }),
    sier('b2', 'TE', 20, { art: 'varsel', ...varsel('v2', '34.1.3', henv('b2', 20), 'nedsatt produktivitet') }),
    teKrever('b3', 25, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 3)), varsel('v2', '34.1.3', henv('b2', 20), 'nedsatt produktivitet')], [p('P1', 100, ['v1', 'v2'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b4', 27, vederlagssvar('s1', 'k1', post('P1', [forSent('v2')], kr(100), { begrenset: kr(40) }))),
    // d) Det samme brevet etter to bestemmelser.
    teKrever('b5', 28, vederlagskrav('k2', [varsel('v3', '34.1.2', henv('b2', 20)), varsel('v2', '34.1.3', henv('b2', 20), 'nedsatt produktivitet')], [p('P1', 100, ['v3', 'v2'], { saerskilt: 'produktivitet' })], { erstatter: 'k1' })),
  ] },
  { id: 'N9', hendelser: [
    sier('b1', 'TE', 3, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 3)) }),
    sier('b2', 'TE', 5, { art: 'varsel', ...varsel('v2', '33.4', henv('b2', 5)) }),
    teKrever('b3', 20, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 3)), varsel('v2', '33.4', henv('b2', 5)), varsel('v3', '33.6.1', henv('b3', 20))],
      [frist('Overtakelse', 14, ['v1', 'v3']), frist('Delfrist', 5, ['v2', 'v3'])])),
    bhSvarer('b4', 25, fristsvar('s1', 'k1', post('Overtakelse', [forSent('v3')], dgr(14), { begrenset: dgr(6) }), post('Delfrist', [], dgr(5)))),
  ] },
  { id: 'N10', hendelser: [
    dokument('e1', 'TE', 9, 8, [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b1', 'BH', 20, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('e1', 8)) }),
    teKrever('b2', 25, fristkrav('k1', [varsel('v1', '33.4', henv('e1', 8)), varsel('v2', '33.6.1', henv('e1', 8)), svarPaaForespoersel('v3', henv('b2', 25), henv('b1', 20, 'f1'))],
      [frist('T1', 10, ['v1', 'v2', 'v3'], gittI(henv('e1', 8)))])),
    bhSvarer('b3', 27, fristsvar('s1', 'k1', post('T1', [svarForSent(spurtI('b1', 20, 'f1'), 'v1')], dgr(10)))),
  ], merknad: 'Varselet forespørselen gjelder, står bare i et dokument. Derfor har forespørselen hele varselhenvisningen.' },
  { id: 'N22', hendelser: [
    teKrever('b1', 12, svikt('k0', 1), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', 3, 'brev 1 i KOE-1')), varsel('v2', '33.6.1', henv('b1', 12))], [frist('T1', 20, ['v1', 'v2'])])),
  ], andreSaker: { 'sak-1': [teKrever('a1', 3, fristkrav('ka', [varsel('v1', '33.4', henv('a1', 3)), varsel('va', '33.6.1', henv('a1', 3))], [frist('Ta', 5, ['v1', 'va'])]))] } },
  { id: 'N23', hendelser: [
    dokument('e1', 'BH', 6, 5, [sa('BH', 'foresporsel', { spor: 'frist' })]),
    teKrever('b1', 20, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 20)), varsel('v2', '33.6.1', henv('b1', 20)), svarPaaForespoersel('v3', henv('b1', 20), henv('e1', 5))], [frist('T1', 10, ['v1', 'v2', 'v3'])])),
    bhSvarer('b2', 22, fristsvar('s1', 'k1', post('T1', [forSent('v2')], dgr(10), { begrenset: dgr(6) }))),
  ], merknad: 'Forespørselen står bare i et dokument. Løsningen viser datoen fra svarer_paa, og innsigelsen etter V4 kan ikke gjøres.' },
  { id: 'N25', hendelser: [
    dokument('e1', 'TE', 11, 8, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 12, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 8))], [p('P1', 100, ['v1'])])),
    bhSvarer('b2', 14, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(100)))),
    retter('b3', 15, 'v1', 8, 10),
  ] },
  { id: 'F24', hendelser: [
    teKrever('b1', 20, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 20), 'stein'), varsel('v2', '34.3.3', henv('b1', 20), 'vinterarbeid')], [justert('P1', 60, ['v1']), justert('P2', 40, ['v2'])])),
    bhSvarer('b2', 22, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], justeres()), post('P2', [], justeres()))),
    teKrever('b3', 24, vederlagskrav('k2', [varsel('v1', '34.3.3', henv('b1', 20), 'stein'), varsel('v2', '34.3.3', henv('b1', 20), 'vinterarbeid')],
      [justert('P1', 60, ['v1']), justert('P2', 40, ['v2']), justert('P3', 30, ['v1'])], { erstatter: 'k1' })),
  ] },
  { id: 'F25', hendelser: [
    dokument('e1', 'TE', d(4, 3), d(3, 3), [varslet('TE', 'v1', { hjemmel: '34.1.3', gjelder: 'rigg og drift' }), varslet('TE', 'v2', { hjemmel: '34.1.3', gjelder: 'fasaden' })]),
    teKrever('b1', d(10, 3), vederlagskrav('k1', [varsel('v1', '34.1.3', henv('e1', d(3, 3)), 'rigg og drift'), varsel('v2', '34.1.3', henv('e1', d(3, 3)), 'nedsatt produktivitet på fasaden')],
      [rigg('P1', 80, ['v1']), p('P2', 60, ['v2'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', d(12, 3), vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(80), { begrenset: kr(30) }), post('P2', [], kr(60)))),
  ] },
  { id: 'F28', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 100, ['v1']), p('P2', 40, ['v1'])])),
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(100)), post('P2', [], kr(40)))),
  ] },
  { id: 'F31', hendelser: [
    teKrever('b1', 5, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 5))]), vederlagskrav('k1', [], [p('P1', 100, [])])),
    bhSvarer('b2', 7, forholdssvar('s0', 'k0', 'godkjent', forSent('v0'))),
  ] },
  { id: 'F35', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v0', '33.4', henv('b0', 1)) }),
    teKrever('b2', 10, fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), svarPaaForespoersel('v1', henv('b2', 10), henv('b1', 3, 'f1')), varsel('v3', '33.6.1', henv('b2', 10))], [frist('T1', 10, ['v0', 'v1', 'v3'])])),
    bhSvarer('b3', 12, fristsvar('s1', 'k1', post('T1', [svarForSent(spurtI('b1', 3, 'f1'), 'v0'), forSent('v3')], dgr(10), { begrenset: dgr(4) }))),
    teKrever('b4', 15, fristkrav('k2', [varsel('v0', '33.4', henv('b0', 1)), svarPaaForespoersel('v1', henv('b2', 10), henv('b1', 3, 'f1')), varsel('v2', '33.6.1', henv('b4', 15))], [frist('T1', 14, ['v0', 'v1', 'v2'])], { erstatter: 'k1' })),
    bhSvarer('b5', 16, fristsvar('s2', 'k2', post('T1', [forSent('v2')], dgr(14), { begrenset: dgr(10) }))),
  ] },
  { id: 'F36', hendelser: [
    sier('b1', 'TE', 5, { art: 'varsel', ...varsel('v1', '34.4', henv('b1', 5), 'graving') }),
    teKrever('b2', d(1, 11), vederlagskrav('k1', [varsel('v2', '34.1.2', henv('b1', 5)), varsel('v1', '34.4', henv('b1', 5), 'graving')], [regning('P1', ['v2', 'v1'])])),
    bhSvarer('b3', d(3, 11), hele(vederlagssvar('s1', 'k1', post('P1', [], paaForm('regningsarbeid'), { merknader: [{ varsel: 'v1', mener: 'for_sent' }] })))),
  ] },
  { id: 'F37', hendelser: [
    dokument('e1', 'TE', d(11, 3), d(5, 3), [varslet('TE', 'v0', { hjemmel: '32.2' })]),
    tePaaberoper('b1', d(12, 3), paalegg('k0', d(10, 3), [varsel('v0', '32.2', henv('e1', d(5, 3)))])),
    sier('b2', 'TE', d(13, 3), { art: 'varsel', ...varsel('v1', '34.1.3', henv('b2', d(13, 3)), 'fasaden') }),
    sier('b3', 'TE', d(14, 3), { id: 'u3', art: 'kunnskapsdato', varsel: 'v1', klar_over_utgiftene: d(11, 3) }),
  ] },
  { id: 'F68', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [rigg('P1', 200, ['v1'])])),
  ] },
  { id: 'F71', hendelser: [
    tePaaberoper('b1', 20, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 20))])),
    bhSvarer('b2', 25, forholdssvar('s0', 'k0', 'godkjent', forSent('v0'))),
    dokument('e1', 'TE', 26, 18, [varslet('TE', 'v1', { hjemmel: '32.2' })]),
    bytter('b3', 26, ['k0'], 'v0', varsel('v1', '32.2', henv('e1', 18))),
  ] },
  { id: 'F74', hendelser: [
    teKrever('b1', 5, { id: 'k0', spor: 'forhold', hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-3' },
      vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 5), 'nedsatt produktivitet')], [p('P1', 500, []), p('P2', 60, ['v1'], { saerskilt: 'produktivitet' })])),
  ] },
  { id: 'F77', hendelser: [
    dokument('e1', 'TE', 6, 5, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 7, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 5))], [p('P1', 100, ['v1'])])),
    bhSvarer('b2', 9, vederlagssvar('s1', 'k1', post('P1', [mangler('v1')], kr(100)))),
  ], merknad: 'Dokumentet har siden, ikke hvem hos totalentreprenøren eller sideentreprenøren. Det står i beskrivelsen.' },
  { id: 'F78', hendelser: [
    tePaaberoper('b1', 22, { id: 'k0', spor: 'forhold', hovedkategori: 'endring', underkategori: 'lovendring_prosess', klar_over_forholdet: d(20), varsler: [varsel('v0', '32.2', henv('b1', 22))] }),
  ] },

  // ── Innsigelsen ──
  { id: 'N5', hendelser: [
    teKrever('b1', 20, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 20))], [p('P1', 300, ['v1'])])),
    bhSvarer('b2', d(1, 11), vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(300)))),
    teKrever('b3', d(5, 11), vederlagskrav('k2', [varsel('v1', '34.1.2', henv('b1', 20))], [p('P1', 300, ['v1'])], { erstatter: 'k1' })),
    bhSvarer('b4', d(10, 11), vederlagssvar('s2', 'k2', post('P1', [forSent('v1', gittI(henv('b2', d(1, 11))))], kr(300)))),
    // d) I stedet, eller etterpå: uten innsigelse.
    bhSvarer('b5', d(11, 11), hele(vederlagssvar('s3', 'k2', post('P1', [], kr(300))))),
  ] },
  { id: 'N17', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1)) }),
    sier('b2', 'BH', 5, { id: 'u2', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }),
    teKrever('b3', 8, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 300, ['v1'])])),
    bhSvarer('b4', 10, vederlagssvar('s1', 'k1', post('P1', [], kr(250)))),
  ] },
  { id: 'F32', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 100, ['v1'])])),
    bhSvarer('b2', 5, hele(vederlagssvar('s1', 'k1', post('P1', [], kr(100))))),
    bhSvarer('b3', 7, vederlagssvar('s2', 'k1', post('P1', [forSent('v1')], kr(100)))),
  ] },
  { id: 'F33', hendelser: [
    teKrever('b1', 1, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 10, ['v1', 'v2'])])),
    bhSvarer('b2', 25, fristsvar('s1', 'k1', post('T1', [], dgr(5)))),
    innlegg('b3', 'TE', 26, 'b2'),
  ] },
  { id: 'F70', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b2', 'TE', 6, { art: 'varsel', ...begrunnelsen('v1', henv('b2', 6), henv('b1', 3, 'f1')) }),
    teKrever('b3', 20, fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), begrunnelsen('v1', henv('b2', 6), henv('b1', 3, 'f1')), varsel('v2', '33.6.1', henv('b3', 20))], [frist('T1', 10, ['v0', 'v1', 'v2'])])),
    bhSvarer('b4', 22, hele(fristsvar('s1', 'k1', post('T1', [], dgr(10), { merknader: [{ varsel: 'v1', mener: 'ikke_et_svar' }] })))),
  ] },
  { id: 'F73', hendelser: [
    dokument('e1', 'TE', 6, 5, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 7, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 5))], [p('P1', 100, ['v1'])])),
    bhSvarer('b2', 9, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(100)))),
  ], merknad: 'Formfeilen står i begrunnelsen (P14).' },
  { id: 'F63', hendelser: [innlegg('b1', 'TE', 5, 'b0')], merknad: 'Innlegget viser til påberopelsen, som er brevet b0.' },
  { id: 'N19', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, ['v1'])]), fristkrav('k2', [varsel('v2', '33.4', henv('b1', 5)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 10, ['v2', 'v3'])])),
    bhSvarer('b2', 10, vederlagssvar('s1', 'k1', post('P1', [], kr(300))), fristsvar('s2', 'k2', post('T1', [], dgr(8)))),
    bhSvarer('b3', 20, hele(fristsvar('s3', 'k2', post('T1', [], dgr(10))))),
    teGodtar('b4', 21, 's1', omKronene(gir('P1', kr(500), kr(300)))),
  ] },
  { id: 'N20', hendelser: [
    teKrever('b1', 5, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 5)), varsel('v2', '33.6.1', henv('b1', 5))], [frist('T1', 14, ['v1', 'v2'])])),
    bhSvarer('b2', 7, fristsvar('s1', 'k1', post('T1', [forSent('v1'), forSent('v2')], dgr(14), { begrenset: dgr(6) }))),
  ] },
  { id: 'N21', hendelser: [
    sier('b1', 'TE', 3, { art: 'varsel', ...varsel('v1', '34.3.3', henv('b1', 3), 'stein') }),
    teKrever('b2', 5, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 3), 'stein')], [justert('P1', 60, ['v1']), justert('P2', 40, ['v1'])])),
    bhSvarer('b3', 7, vederlagssvar('s1', 'k1', post('P1', [], justeres()), post('P2', [mangler('v1')], justeres()))),
  ] },
  { id: 'N26', hendelser: [
    teKrever('b1', 1, svikt('k0', 1), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, ['v1'])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt'), vederlagssvar('s1', 'k1', post('P1', [], kr(400)))),
    teKrever('b3', 8, svikt('k02', 1, { erstatter: 'k0' }), vederlagskrav('k2', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 450, ['v1'])], { erstatter: 'k1' })),
    teGodtar('b4', 9, 's0', avslutter('k2')),
  ] },
  { id: 'N27', hendelser: [
    dokument('e1', 'BH', 11, 8, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 12, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 8))], [p('P1', 100, ['v1'])])),
    dokument('e2', 'BH', 13, 10, [varslet('TE', 'v1', { hjemmel: '34.1.2' })], { retter: 'e1' }),
    retter('b2', 14, 'v1', 8, 10),
  ] },
  { id: 'N28', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5)), varsel('v2', '34.1.3', henv('b1', 5), 'nedsatt produktivitet'), varsel('v3', '34.3.3', henv('b1', 5), 'stein'), varsel('v4', '34.4', henv('b1', 5), 'graving')],
      [justert('P1', 100, ['v1', 'v2', 'v3'], { saerskilt: 'produktivitet' }), regning('P2', ['v1', 'v4'], 50)])),
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1',
      post('P1', [forSent('v1'), forSent('v2'), forSent('v3')], justeres()),
      post('P2', [], paaForm('regningsarbeid'), { merknader: [{ varsel: 'v4', mener: 'for_sent' }] }))),
  ] },
  { id: 'N29', hendelser: [
    teKrever('b1', 20, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 20))], [p('P1', 300, ['v1'])])),
    innlegg('b2', 'BH', 21, 'b1'),
    bhSvarer('b3', d(3, 11), vederlagssvar('s1', 'k1', post('P1', [forSent('v1', gittI(henv('b2', 21)))], kr(200)))),
  ] },
  { id: 'N30', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1)) }),
    teKrever('b2', 20, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b2', 20))], [frist('T1', 10, ['v1', 'v2'])])),
    innlegg('b3', 'BH', 22, 'b2'),
    bhSvarer('b4', d(5, 11), hele(fristsvar('s1', 'k1', post('T1', [], dgr(10))))),
    bhSvarer('b5', d(10, 11), fristsvar('s2', 'k1', post('T1', [forSent('v1', gittI(henv('b3', 22)))], dgr(10)))),
  ] },
  { id: 'N31', hendelser: [
    teKrever('b0', d(28, 9), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b0', d(28, 9)))], [p('P1', 300, ['v1'])])),
    bhSvarer('b1', 1, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(300)))),
    bhSvarer('b2', 5, hele(vederlagssvar('s2', 'k1', post('P1', [], kr(300))))),
    innlegg('b3', 'BH', 10, 'b0'),
    bhSvarer('b4', 15, vederlagssvar('s3', 'k1', post('P1', [forSent('v1', gittI(henv('b3', 10)))], kr(300)))),
  ] },
  { id: 'N32', hendelser: [
    teKrever('b1', 5, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 5))]), vederlagskrav('k1', [], [p('P1', 100, [])])),
    bhSvarer('b2', 7, forholdssvar('s0', 'k0', 'avslaatt'), hele(vederlagssvar('s1', 'k1', post('P1', [], kr(100))))),
  ] },
  { id: 'N33', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 5, { id: 'f1', art: 'foresporsel', varsel: varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b2', 'TE', 8, { art: 'varsel', ...begrunnelsen('v1', henv('b2', 8), henv('b1', 5, 'f1')) }),
    teKrever('b3', d(1, 11), fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), begrunnelsen('v1', henv('b2', 8), henv('b1', 5, 'f1')), varsel('v2', '33.6.1', henv('b3', d(1, 11)))], [frist('T1', 10, ['v0', 'v1', 'v2'])])),
    bhSvarer('b4', d(3, 11), fristsvar('s1', 'k1', post('T1', [forSent('v2')], dgr(10), { begrenset: dgr(4) }))),
  ] },

  // ── Lagt til med rettelsene, og med svarene 52–57 ──
  { id: 'N34', hendelser: [dokument('e1', 'BH', 13, 12, [sa('BH', 'svar', { spor: 'vederlag' })])] },
  { id: 'N35', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 400, ['v1'])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(400)))),
    sier('eo', 'BH', 7, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: ['P1'], oppgjoersform: 'tilbud', beloep: 400 }),
  ] },
  { id: 'N36', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 1), 'nedsatt produktivitet')], [p('P1', 500, ['v1'], { saerskilt: 'produktivitet' })])),
  ], merknad: 'Svaret 300 / 200 har en form, men kan ikke sendes. Se RS-12.' },
  { id: 'N37', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, ['v1'])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [], kr(300)))),
    teGodtar('b3', 6, 's1', omKronene(gir('P1', kr(500), kr(300)))),
    bhSvarer('b4', 8, heleIgjen(vederlagssvar('s2', 'k1', post('P1', [], kr(500))))),
  ] },
  { id: 'N38', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 5, { id: 'f1', art: 'foresporsel', varsel: varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b2', 'TE', 8, { art: 'varsel', ...begrunnelsen('v1', henv('b2', 8), henv('b1', 5, 'f1')) }),
    teKrever('b3', d(1, 11), fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), begrunnelsen('v1', henv('b2', 8), henv('b1', 5, 'f1')), varsel('v2', '33.6.1', henv('b3', d(1, 11)))], [frist('T1', 10, ['v0', 'v1', 'v2'])])),
    bhSvarer('b4', d(5, 11), hele(fristsvar('s1', 'k1', post('T1', [], dgr(10))))),
    bhSvarer('b5', d(10, 11), fristsvar('s2', 'k1', post('T1', [svarForSent(spurtI('b1', 5, 'f1'), 'v0')], dgr(10)))),
  ] },
  { id: 'N39', hendelser: [
    teKrever('b1', 1, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 1))]), vederlagskrav('k1', [], [p('P1', 600, [])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt'), hele(vederlagssvar('s1', 'k1', post('P1', [], kr(600))))),
    teGodtar('b3', 6, 's1', betinget(omKronene(gir('P1', kr(600), kr(600))))),
    bhSvarer('b4', 10, forholdssvar('s2', 'k0', 'frafalt')),
    bhSvarer('b5', 12, vederlagssvar('s3', 'k1', post('P1', [], kr(120)))),
  ] },
  { id: 'N40', hendelser: [
    tePaaberoper('b1', 1, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 1))])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'godkjent')),
    teTrekker('b3', 6, 'k0', avslutter()),
  ], andreSaker: { 'sak-2': [
    tePaaberoper('ny1', 8, paalegg('ny0', 1, [varsel('v0', '32.2', iSak('sak-1', 'b1', 1, 'brev 1 i KOE-1'))],
      { tar_opp: { ...elementISak('sak-1', 'b3', 6, 'u-b3', 'brev 3 i KOE-1'), ved: 'trekk' } })),
    bhSvarer('ny2', 9, forholdssvar('s2', 'ny0', 'avslaatt')),
  ] } },
  { id: 'N41', hendelser: [
    sier('b0', 'TE', d(3, 3), { art: 'varsel', ...varsel('v0', '33.4', henv('b0', d(3, 3))) }),
    sier('b1', 'BH', d(1, 4), { id: 'f1', art: 'foresporsel', varsel: varsel('v0', '33.4', henv('b0', d(3, 3))) }),
    teKrever('b2', d(10, 4), fristkrav('k1', [varsel('v0', '33.4', henv('b0', d(3, 3))), svarPaaForespoersel('v1', henv('b2', d(10, 4)), henv('b1', d(1, 4), 'f1')), varsel('v3', '33.6.1', henv('b2', d(10, 4)))], [frist('T1', 10, ['v0', 'v1', 'v3'])])),
    teKrever('b3', d(5, 6), fristkrav('k2', [varsel('v0', '33.4', henv('b0', d(3, 3))), svarPaaForespoersel('v1', henv('b2', d(10, 4)), henv('b1', d(1, 4), 'f1')), varsel('v2', '33.6.1', henv('b3', d(5, 6)))], [frist('T1', 14, ['v0', 'v1', 'v2'])], { erstatter: 'k1' })),
  ] },
  { id: 'N42', hendelser: [
    teKrever('b1', 1, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 14, ['v1', 'v2'])])),
    bhSvarer('b2', 5, fristsvar('s1', 'k1', post('T1', [forSent('v2')], dgr(14), { ikke_hindret: {}, begrenset: dgr(6) }))),
    teGodtar('b3', 6, 's1', omDagene(gir('T1', dgr(14), dgr(0), 'v2'))),
  ] },
  { id: 'N43', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [], [p('P1', 20, [])])),
  ], merknad: 'Utregningen (100 − 80) står i begrunnelsen. Fradraget fører byggherren i endringsordren.' },
  { id: 'N44', hendelser: [
    teKrever('b1', 1, svikt('k0', 1), fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 14, ['v1', 'v2'])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt'), fristsvar('s1', 'k1', post('T1', [], dgr(0)))),
    teTrekker('b3', 8, 'k1', bortfalt('k1')),
  ], merknad: 'Forseringssaken er en egen sakstype og ikke med i formatet. Den viser til svaret s1.' },
  { id: 'N45', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 1), 'stein')], [justert('P1', 260, ['v1'])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], justeres()))),
    teGodtar('b3', 6, 's1', omKronene(gir('P1', justeres(), justeres('v1'), 'v1'))),
  ] },
  { id: 'N46', hendelser: [
    dokument('e1', 'TE', d(2, 3), d(1, 3), [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b1', 'BH', d(3, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v0', '33.4', henv('e1', d(1, 3))) }),
    teKrever('b2', d(5, 3), fristkrav('k1', [varsel('v0', '33.4', henv('e1', d(1, 3))), varsel('v1', '33.6.1', henv('e1', d(1, 3))), svarPaaForespoersel('v2', henv('b2', d(5, 3)), henv('b1', d(3, 3), 'f1'))], [frist('T1', 10, ['v0', 'v1', 'v2'])])),
    bhSvarer('b3', d(7, 3), fristsvar('s1', 'k1', post('T1', [forSent('v1')], dgr(10), { begrenset: dgr(4) }))),
    teKrever('b4', d(20, 3), fristkrav('k2', [varsel('v0', '33.4', henv('e1', d(1, 3))), svarPaaForespoersel('v2', henv('b2', d(5, 3)), henv('b1', d(3, 3), 'f1')), varsel('v3', '33.6.1', henv('b4', d(20, 3)))], [frist('T1', 12, ['v0', 'v2', 'v3'])], { erstatter: 'k1' })),
    // b) Datoen rettes, selv om bare det tidligere kravet nevnte den.
    retter('b5', d(22, 3), 'v1', d(1, 3), d(4, 3)),
  ] },
  { id: 'NY-2', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5)), varsel('v2', '34.4', henv('b1', 5), 'graving')], [regning('P1', ['v1', 'v2'])]),
      fristkrav('k2', [varsel('v3', '33.4', henv('b1', 5)), varsel('v4', '33.6.1', henv('b1', 5))], [frist('T1', 10, ['v3', 'v4'])])),
    dokument('e1', 'BH', 7, 6, [sa('BH', 'svar', { spor: 'vederlag' }), sa('BH', 'svar', { spor: 'frist' })]),
    bhSvarer('b2', 8, hele(vederlagssvar('s1', 'k1', post('P1', [], { ...paaForm('regningsarbeid'), ...gittI(henv('e1', 6)) }))),
      fristsvar('s2', 'k2', post('T1', [], dgr(10), { ikke_hindret: gittI(henv('e1', 6)) }))),
  ], merknad: 'Ikke fra fila. Prøver at også oppgjørsformen og hindringen kan ha sagt når de først ble gitt (G4 om FM-10).' },

  // ── Codex ──
  { id: 'C1', hendelser: [
    teKrever('b1', d(5, 1), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', d(5, 1)))], [p('P1', 480, ['v1'])])),
    teKrever('b2', d(9, 1), vederlagskrav('k2', [varsel('v1', '34.1.2', henv('b1', d(5, 1)))], [p('P1', 480, ['v1'])], { erstatter: 'k1' })),
    dokument('e1', 'TE', d(12, 1), d(7, 1), [sa('BH', 'svar', { spor: 'vederlag', svarer_paa: henv('b1', d(5, 1), 'k1') })]),
    innlegg('b3', 'TE', d(13, 1), 'e1', true),
    bhSvarer('b4', d(14, 1), vederlagssvar('s1', 'k2', post('P1', [], kr(350, gittI(henv('e1', d(7, 1)), { svarte_paa: henv('b1', d(5, 1), 'k1') }))))),
  ] },
  { id: 'C2', hendelser: [
    teKrever('b1', d(4, 2), vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', d(4, 2)), 'nedsatt produktivitet')], [p('P1', 185, ['v1'], { saerskilt: 'produktivitet' })])),
    dokument('e1', 'TE', d(6, 2), d(4, 2), [varslet('TE', 'v2', { hjemmel: '34.1.3' })]),
    bytter('b2', d(9, 2), ['P1'], 'v1', varsel('v2', '34.1.3', henv('e1', d(4, 2)), 'nedsatt produktivitet')),
  ] },
  { id: 'C3', hendelser: [
    brev('b1', 'TE', d(2, 3), { krav: [vederlagskrav('k0', [varsel('w', '34.1.2', henv('b1', d(2, 3)))], [rigg('P1', 240, ['w'])])], utsagn: [{ art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(2, 3))) }] }),
    dokument('e1', 'TE', d(5, 3), d(4, 3), [sa('BH', 'foresporsel', { spor: 'frist' })]),
    sier('b2', 'BH', d(6, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(2, 3))) }),
    teKrever('b3', d(10, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(2, 3))), svarPaaForespoersel('v2', henv('b3', d(10, 3)), henv('b2', d(6, 3), 'f1'), henv('e1', d(4, 3))), varsel('v3', '33.6.1', henv('b3', d(10, 3)))], [frist('T1', 12, ['v1', 'v2', 'v3'])])),
  ] },
  { id: 'C4', hendelser: [
    brev('b1', 'TE', d(13, 4), { krav: [vederlagskrav('k0', [varsel('w', '34.1.2', henv('b1', d(13, 4)))], [p('P1', 160, ['w'])])], utsagn: [{ art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(13, 4)), 'trafoen') }] }),
    sier('b2', 'BH', d(15, 4), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(13, 4)), 'trafoen') }),
    teKrever('b3', d(17, 4), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(13, 4)), 'trafoen'), svarPaaForespoersel('v2', henv('b3', d(17, 4)), henv('b2', d(15, 4), 'f1')), varsel('v4', '33.6.1', henv('b3', d(17, 4)))], [frist('T1', 6, ['v1', 'v2', 'v4'])])),
    teKrever('b4', d(23, 4), fristkrav('k2', [varsel('v1', '33.4', henv('b1', d(13, 4)), 'trafoen'), svarPaaForespoersel('v2', henv('b3', d(17, 4)), henv('b2', d(15, 4), 'f1')), varsel('v4', '33.6.1', henv('b3', d(17, 4))), varsel('v3', '33.6.1', henv('b4', d(23, 4)))], [frist('T1', 10, ['v1', 'v2', 'v4', 'v3'])], { erstatter: 'k1' })),
    bhSvarer('b5', d(27, 4), fristsvar('s1', 'k2', postIDeler('T1', [forSent('v3')], [del(['v1', 'v4'], 6, dgr(6)), del(['v1', 'v3'], 4, dgr(4), dgr(2))]))),
  ] },
  { id: 'C5', hendelser: [
    sier('b1', 'TE', d(4, 5), { art: 'varsel', ...varsel('v1', '34.3.3', henv('b1', d(4, 5)), 'lengre transportvei') }),
    sier('b2', 'TE', d(7, 5), { art: 'varsel', ...varsel('v2', '34.3.3', henv('b2', d(7, 5)), 'redusert lastekapasitet') }),
    teKrever('b3', d(12, 5), vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', d(4, 5)), 'lengre transportvei'), varsel('v2', '34.3.3', henv('b2', d(7, 5)), 'redusert lastekapasitet')], [justert('P1', 180, ['v1', 'v2'])])),
    bhSvarer('b4', d(15, 5), vederlagssvar('s1', 'k1', post('P1', [forSent('v1'), forSent('v2')], justeres()))),
  ], merknad: 'Tilfellene der bare én av innsigelsene fører fram, har ikke egne utfall (fasiten til C5 b).' },
  { id: 'C6', hendelser: [
    sier('b1', 'TE', d(1, 6), { art: 'varsel', ...varsel('v1', '34.1.3', henv('b1', d(1, 6)), 'mindre etapper') }),
    teKrever('b2', d(8, 6), vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', d(1, 6)), 'mindre etapper')], [p('P1', 120, ['v1'], { saerskilt: 'produktivitet' }), p('P2', 80, ['v1'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b3', d(10, 6), vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(120), { begrenset: kr(50) }), post('P2', [forSent('v1')], kr(80), { begrenset: kr(30) }))),
    bhSvarer('b4', d(12, 6), vederlagssvar('s2', 'k1', post('P1', [forSent('v1', gittI(henv('b3', d(10, 6))))], kr(120), { begrenset: kr(50) }), post('P2', [], kr(80)))),
    bhSvarer('b5', d(16, 6), vederlagssvar('s3', 'k1', post('P1', [forSent('v1', gittI(henv('b3', d(10, 6))))], kr(120), { begrenset: kr(50) }), post('P2', [forSent('v1')], kr(80), { begrenset: kr(30) }))),
  ] },
  { id: 'C7', hendelser: [
    dokument('e1', 'TE', d(3, 8), d(28, 7), [varslet('TE', 'v1', { hjemmel: '34.1.3' })]),
    teKrever('b1', d(3, 8), vederlagskrav('k1', [varsel('v1', '34.1.3', henv('e1', d(28, 7)), 'nedsatt produktivitet')], [p('P1', 320, ['v1'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', d(6, 8), vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(280), { begrenset: kr(140) }))),
    dokument('e2', 'TE', d(10, 8), d(20, 7), [varslet('TE', 'v2', { hjemmel: '34.1.3' })]),
    bytter('b3', d(10, 8), ['P1'], 'v1', varsel('v2', '34.1.3', henv('e2', d(20, 7)), 'nedsatt produktivitet')),
    teGodtar('b4', d(12, 8), 's1', omKronene(gir('P1', kr(320), kr(140), 'v1'))),
  ] },
  { id: 'C8', sak: 'sak-A', hendelser: [
    sier('b1', 'TE', d(7, 9), { art: 'varsel', ...varsel('v1', '34.3.3', henv('b1', d(7, 9)), 'nytt massedeponi') }),
    sier('b2', 'BH', d(14, 9), { id: 'u2', art: 'svar_paa_varsel', varsel: 'v1', justering: { justeres: true } }),
    teKrever('b3', d(16, 9), vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', d(7, 9)), 'nytt massedeponi')], [justert('P1', 145, ['v1'])])),
    bhSvarer('b4', d(18, 9), vederlagssvar('s1', 'k1', post('P1', [forSent('v1', gittI(iSak('sak-B', 'x2', d(11, 9), 'brev 2 i KOE-B')))], justeres()))),
  ], andreSaker: { 'sak-B': [
    teKrever('x1', d(9, 9), vederlagskrav('kb', [varsel('v1', '34.3.3', iSak('sak-A', 'b1', d(7, 9), 'brev 1 i KOE-A'), 'nytt massedeponi')], [justert('Pb', 210, ['v1'])])),
    bhSvarer('x2', d(11, 9), vederlagssvar('sb', 'kb', post('Pb', [forSent('v1')], justeres()))),
  ] } },
  { id: 'C9', hendelser: [
    teKrever('b1', 5, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 5))]), vederlagskrav('k1', [], [p('P1', 460, [])]), fristkrav('k2', [varsel('v2', '33.4', henv('b1', 5)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 9, ['v2', 'v3'])])),
    bhSvarer('b2', 8, forholdssvar('s0', 'k0', 'avslaatt', forSent('v0')), vederlagssvar('s1', 'k1', post('P1', [], kr(300))), fristsvar('s2', 'k2', post('T1', [], dgr(5)))),
    dokument('e1', 'TE', 12, 3, [varslet('TE', 'v4', { hjemmel: '32.2' })]),
    teKrever('b3', 12, paalegg('k02', 1, [varsel('v4', '32.2', henv('e1', 3))], { erstatter: 'k0' }), vederlagskrav('k12', [], [p('P1', 460, [])], { erstatter: 'k1' }), fristkrav('k22', [varsel('v2', '33.4', henv('b1', 5)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 9, ['v2', 'v3'])], { erstatter: 'k2' })),
    bhSvarer('b4', 14, vederlagssvar('s3', 'k12', post('P1', [], kr(360)))),
    teGodtar('b5', 15, 's0', avslutter('k12', 'k22')),
  ] },
  { id: 'C10', hendelser: [
    dokument('e1', 'BH', d(2, 11), 29, [varslet('BH', 'v1', { hjemmel: '34.1.3' })]),
    teKrever('b1', d(4, 11), vederlagskrav('k1', [varsel('v1', '34.1.3', henv('e1', 29), 'nedsatt produktivitet')], [p('P1', 190, ['v1'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', d(9, 11), vederlagssvar('s1', 'k1', post('P1', [mangler('v1')], kr(190), { begrenset: kr(0) }))),
    papirordre('eo', d(11, 11), d(6, 11), { id: 'o', art: 'endringsordre', omfatter: ['sak-A'], beskrivelse: 'x' }),
    dokument('e2', 'BH', d(12, 11), 27, [varslet('TE', 'v1', { hjemmel: '34.1.3' })], { retter: 'e1' }),
    retter('b3', d(13, 11), 'v1', 29, 27),
  ] },

  // ── Regelen om forespørselen (oppdragsgiver 25.12), og byggherrens egne varsler og krav (#2714) ──
  // 14 dager. Byggherren regner 6 av dem til stein.
  { id: 'N47', hendelser: [
    sier('b1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    sier('b2', 'BH', d(10, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    sier('b3', 'TE', d(1, 5), { art: 'varsel', ...varsel('v2', '33.4', henv('b3', d(1, 5)), 'vinterarbeid') }),
    teKrever('b4', d(20, 5), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein'), varsel('v2', '33.4', henv('b3', d(1, 5)), 'vinterarbeid'), varsel('v3', '33.6.1', henv('b4', d(20, 5))), svarPaaForespoersel('v4', henv('b4', d(20, 5)), henv('b2', d(10, 3), 'f1'))],
      [frist('T1', 14, ['v1', 'v2', 'v3', 'v4'])])),
    bhSvarer('b5', d(25, 5), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1'), forSent('v3')], [del(['v1', 'v3'], 6, dgr(6), dgr(6)), del(['v2', 'v3'], 8, dgr(8), dgr(3))]))),
  ] },
  // Spurt om begge grunnene. Bare svaret om stein mangler, og byggherren fordeler dagene.
  { id: 'NY-4', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }, { art: 'varsel', ...varsel('v2', '33.4', henv('b1', 1), 'forsinkede tegninger') }),
    sier('b2', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }, { id: 'f2', art: 'foresporsel', varsel: varsel('v2', '33.4', henv('b1', 1), 'forsinkede tegninger') }),
    teKrever('b3', 10, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1), 'stein'), varsel('v2', '33.4', henv('b1', 1), 'forsinkede tegninger'), svarPaaForespoersel('v3', henv('b3', 10), henv('b2', 3, 'f1')), svarPaaForespoersel('v4', henv('b3', 10), henv('b2', 3, 'f2')), varsel('v5', '33.6.1', henv('b3', 10))],
      [frist('T1', 14, ['v1', 'v2', 'v3', 'v4', 'v5'])])),
    bhSvarer('b4', 12, fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', 3, 'f1'), 'v1')], [del(['v1', 'v5'], 10, dgr(10)), del(['v2', 'v5'], 4, dgr(4))]))),
  ] },
  // Totalentreprenøren bytter varselet etter at byggherren spurte, og nevner ikke lenger det gamle. Byggherren kan likevel
  // gjøre innsigelsen, og sier hvilke dager de mener bygger på varselet de spurte om (71 B).
  { id: 'NY-5', hendelser: [
    sier('b1', 'TE', 5, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 5), 'stein') }),
    sier('b2', 'BH', 6, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 5), 'stein') }),
    teKrever('b3', 10, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 5), 'stein'), svarPaaForespoersel('v4', henv('b3', 10), henv('b2', 6, 'f1')), varsel('v3', '33.6.1', henv('b3', 10))], [frist('T1', 6, ['v1', 'v4', 'v3'])])),
    dokument('e1', 'TE', 11, 2, [varslet('TE', 'v2', { hjemmel: '33.4', gjelder: 'stein' })]),
    bytter('b4', 11, ['T1'], 'v1', varsel('v2', '33.4', henv('e1', 2), 'stein')),
    bhSvarer('b5', 12, fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', 6, 'f1'), 'v1')], [del(['v1', 'v3'], 6, dgr(6))]))),
  ] },
  // Kravet bygger bare på vinterarbeid. Byggherren spurte om stein, og mener at 4 av de 6 dagene gjelder stein.
  { id: 'NY-6', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }, { art: 'varsel', ...varsel('v2', '33.4', henv('b1', 1), 'vinterarbeid') }),
    sier('b2', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    teKrever('b3', 20, fristkrav('k1', [varsel('v2', '33.4', henv('b1', 1), 'vinterarbeid'), varsel('v3', '33.6.1', henv('b3', 20))], [frist('T1', 6, ['v2', 'v3'])])),
    bhSvarer('b4', 21, fristsvar('s1', 'k1', postIDeler('T1', [ikkeBesvart(spurtI('b2', 3, 'f1'), 'v1')], [del(['v1', 'v3'], 4, dgr(4)), del(['v2', 'v3'], 2, dgr(2))]))),
  ] },
  // Eksempelet i spørsmål 71: to varsler om den samme steinen. Byggherren spurte om det første, og kravet viser til det andre.
  { id: 'NY-9', hendelser: [
    sier('b1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    sier('b2', 'TE', d(3, 3), { art: 'varsel', ...varsel('v2', '33.4', henv('b2', d(3, 3)), 'stein') }),
    sier('b3', 'BH', d(5, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    teKrever('b4', d(20, 3), fristkrav('k1', [varsel('v2', '33.4', henv('b2', d(3, 3)), 'stein'), varsel('v3', '33.6.1', henv('b4', d(20, 3)))], [frist('T1', 14, ['v2', 'v3'])])),
    bhSvarer('b5', d(25, 3), fristsvar('s1', 'k1', postIDeler('T1', [ikkeBesvart(spurtI('b3', d(5, 3), 'f1'), 'v1')], [del(['v1', 'v3'], 14, dgr(14))]))),
    teGodtar('b6', d(26, 3), 's1', omDagene(gir('T1', dgr(14), dgr(0), 'f1'))),
  ] },
  // Eksempelet i spørsmål 72: Byggherren avslår at prisen justeres, og mener at varselet uansett kom for sent.
  { id: 'NY-10', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 10), 'betong')], [justert('P1', 100, ['v1'])])),
    bhSvarer('b2', 12, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], paaForm('enhetspriser')))),
    teGodtar('b3', 14, 's1', omKronene(gir('P1', justeres(), paaForm('enhetspriser'), 'v1'))),
  ] },
  // En e-post varsler om to ting. Kravet viser til det ene punktet, og lista kan vise at det andre ikke er brukt (M3).
  { id: 'NY-11', hendelser: [
    dokument('e1', 'TE', 2, 1, [varslet('TE', 'v1', { hjemmel: '33.4', gjelder: 'stein' }), varslet('TE', 'v3', { hjemmel: '33.4', gjelder: 'vinterarbeid' })]),
    teKrever('b1', 20, fristkrav('k1', [varsel('v1', '33.4', henv('e1', 1, 'e1-1'), 'stein'), varsel('v2', '33.6.1', henv('b1', 20))], [frist('T1', 6, ['v1', 'v2'])])),
  ] },
  // Byggherrens svar er godkjent i løsningen. Raden har begge med tidspunktene, og brevhodet underskriverne (M2).
  { id: 'NY-12', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [], [p('P1', 500, [])])),
    godkjent('b2', 11, { svar: [vederlagssvar('s1', 'k1', post('P1', [], kr(400)))] }),
  ] },
  // Dagene for vinterarbeid ble krevd på e-post før forespørselen om stein. Løsningen hindrer ingen av innsigelsene (67 B).
  { id: 'N50', hendelser: [
    sier('b0', 'TE', d(1, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b0', d(1, 2)), 'stein') }, { art: 'varsel', ...varsel('v2', '33.4', henv('b0', d(1, 2)), 'vinterarbeid') }),
    dokument('e1', 'TE', d(2, 3), d(1, 3), [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b1', 'BH', d(10, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b0', d(1, 2)), 'stein') }),
    teKrever('b2', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b0', d(1, 2)), 'stein'), varsel('v2', '33.4', henv('b0', d(1, 2)), 'vinterarbeid'), varsel('v3', '33.6.1', henv('e1', d(1, 3))), svarPaaForespoersel('v4', henv('b2', d(15, 3)), henv('b1', d(10, 3), 'f1'))],
      [frist('T1', 11, ['v1', 'v2', 'v3', 'v4'])])),
    bhSvarer('b3', d(20, 3), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b1', d(10, 3), 'f1'), 'v1'), forSent('v3')], [del(['v1', 'v3'], 6, dgr(6), dgr(3)), del(['v2', 'v3'], 5, dgr(5), dgr(2))]))),
  ] },
  { id: 'N51', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.3', henv('b1', 1), 'betongarbeid') }, { art: 'varsel', ...varsel('v2', '34.1.3', henv('b1', 1), 'armeringsarbeid') }),
    teKrever('b2', 5, vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 1), 'betongarbeid'), varsel('v2', '34.1.3', henv('b1', 1), 'armeringsarbeid')], [p('P1', 120, ['v1'], { saerskilt: 'produktivitet' }), p('P2', 80, ['v2'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b3', 8, vederlagssvar('s1', 'k1', post('P1', [], kr(0)), post('P2', [], kr(80)))),
    bhSvarer('b4', 10, vederlagssvar('s2', 'k1', post('P1', [forSent('v1')], kr(120), { begrenset: kr(40) }), post('P2', [], kr(80)))),
    teGodtar('b5', 12, 's2', omKronene(gir('P1', kr(120), kr(40), 'v1'), gir('P2', kr(80), kr(80)))),
  ] },

  // ── En ny sak om det samme forholdet (59 B, punkt 20) ──
  { id: 'N48', hendelser: [
    teKrever('ny1', d(1, 6), svikt('ny0', d(1, 2), { tar_opp: { ...elementISak('sak-1', 'b3', d(20, 2), 'u-b3', 'brev 3 i KOE-1'), ved: 'godtatt_avslag' } }),
      vederlagskrav('ny2', [varsel('v1', '34.1.2', iSak('sak-1', 'b1', d(3, 2), 'brev 1 i KOE-1'))], [p('Q1', 300, ['v1'], { tar_opp: elementISak('sak-1', 'b1', d(3, 2), 'P1', 'brev 1 i KOE-1') })])),
  ], andreSaker: { 'sak-1': [
    teKrever('b1', d(3, 2), svikt('k0', d(1, 2)), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', d(3, 2)))], [p('P1', 300, ['v1'])])),
    bhSvarer('b2', d(10, 2), forholdssvar('s0', 'k0', 'avslaatt')),
    teGodtar('b3', d(20, 2), 's0', avslutter('k1')),
  ] } },
  // a) Forespørselen er ikke besvart i den gamle saken, og det nye kravet er det første svaret på den.
  { id: 'N49', hendelser: [
    teKrever('ny1', d(1, 6), svikt('ny0', d(1, 2), { tar_opp: { ...elementISak('sak-1', 'b3', d(10, 3), 'u-b3', 'brev 3 i KOE-1'), ved: 'trekk' } }),
      fristkrav('ny2', [
        medForespoersel('v1', iSak('sak-1', 'b1b', d(3, 2), 'brev 1 i KOE-1'), 'stein', { henvisning: elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1') }),
        svarPaaForespoersel('v2', henv('ny1', d(1, 6)), elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1')), varsel('v3', '33.6.1', henv('ny1', d(1, 6))),
      ], [frist('T1', 14, ['v1', 'v2', 'v3'])])),
    bhSvarer('ny3', d(5, 6), fristsvar('s1', 'ny2', post('T1', [svarForSent(elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1'), 'v1')], dgr(14)))),
  ], andreSaker: { 'sak-1': [
    teKrever('b1', d(3, 2), svikt('k0', d(1, 2))),
    sier('b1b', 'TE', d(3, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein') }),
    sier('b2', 'BH', d(1, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein') }),
    teTrekker('b3', d(10, 3), 'k0', avslutter()),
  ] } },
  // b) Besvart i den gamle saken. To dager til er nye i den nye saken.
  { id: 'N49b', hendelser: [
    teKrever('ny1', d(12, 3), svikt('ny0', d(1, 2), { tar_opp: { ...elementISak('sak-1', 'b4', d(10, 3), 'u-b4', 'brev 4 i KOE-1'), ved: 'trekk' } }),
      fristkrav('ny2', [
        medForespoersel('v1', iSak('sak-1', 'b1b', d(3, 2), 'brev 1 i KOE-1'), 'stein', { henvisning: elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1'), svar: { id: 'v2', henvisning: iSak('sak-1', 'b3', d(5, 3), 'brev 3 i KOE-1'), svarte: 'dager', dager: [{ post: 'T1', dager: 14 }] } }),
        svarPaaForespoersel('v2', iSak('sak-1', 'b3', d(5, 3), 'brev 3 i KOE-1'), elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1')),
        varsel('v3', '33.6.1', henv('ny1', d(12, 3))),
      ], [frist('N1', 16, ['v1', 'v2', 'v3'], { tar_opp: elementISak('sak-1', 'b3', d(5, 3), 'T1', 'brev 3 i KOE-1') })])),
    bhSvarer('ny3', d(15, 3), fristsvar('s1', 'ny2', post('N1', [forSent('v3')], dgr(16), { begrenset: dgr(5) }))),
  ], andreSaker: { 'sak-1': [
    teKrever('b1', d(3, 2), svikt('k0', d(1, 2))),
    sier('b1b', 'TE', d(3, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein') }),
    sier('b2', 'BH', d(1, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein') }),
    teKrever('b3', d(5, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein'), svarPaaForespoersel('v2', henv('b3', d(5, 3)), henv('b2', d(1, 3), 'f1')), varsel('v5', '33.6.1', henv('b3', d(5, 3)))], [frist('T1', 14, ['v1', 'v2', 'v5'])])),
    teTrekker('b4', d(10, 3), 'k0', avslutter('k1')),
  ] } },
  // Dagene ble krevd på e-post før forespørselen i den gamle saken. Det nye kravet nevner det ikke, og trenger det ikke (67 B).
  { id: 'N58', hendelser: [
    teKrever('ny1', d(12, 3), svikt('ny0', d(1, 2), { tar_opp: { ...elementISak('sak-1', 'b4', d(10, 3), 'u-b4', 'brev 4 i KOE-1'), ved: 'trekk' } }),
      fristkrav('ny2', [
        medForespoersel('v1', iSak('sak-1', 'b1', d(3, 2), 'brev 1 i KOE-1'), 'stein', { henvisning: elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1'), svar: { id: 'v2', henvisning: iSak('sak-1', 'b3', d(5, 3), 'brev 3 i KOE-1'), svarte: 'dager', dager: [{ post: 'T1', dager: 14 }] } }),
        svarPaaForespoersel('v2', iSak('sak-1', 'b3', d(5, 3), 'brev 3 i KOE-1'), elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1')), varsel('v5', '33.6.1', henv('ny1', d(12, 3))),
      ], [frist('N1', 14, ['v1', 'v2', 'v5'], { tar_opp: elementISak('sak-1', 'b3', d(5, 3), 'T1', 'brev 3 i KOE-1') })])),
    bhSvarer('ny3', d(15, 3), fristsvar('s1', 'ny2', post('N1', [forSent('v5')], dgr(14), { begrenset: dgr(4) }))),
  ], andreSaker: { 'sak-1': [
    tePaaberoper('b0', d(3, 2), svikt('k0', d(1, 2))),
    sier('b1', 'TE', d(3, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(3, 2)), 'stein') }),
    dokument('e1', 'TE', d(21, 2), d(20, 2), [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b2', 'BH', d(1, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(3, 2)), 'stein') }),
    teKrever('b3', d(5, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(3, 2)), 'stein'), varsel('v4', '33.6.1', henv('e1', d(20, 2))), svarPaaForespoersel('v2', henv('b3', d(5, 3)), henv('b2', d(1, 3), 'f1'))], [frist('T1', 14, ['v1', 'v4', 'v2'])])),
    teTrekker('b4', d(10, 3), 'k0', avslutter('k1')),
  ] } },
  // ── Lagt til med svarene 62–70 ──
  { id: 'N52', hendelser: [
    teKrever('b1', 1, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 1))]), fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 14, ['v1', 'v2'])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt'), fristsvar('s1', 'k1', post('T1', [], dgr(13)))),
    teGodtar('b3', 6, 's1', betinget(omDagene(gir('T1', dgr(14), dgr(13))))),
  ], merknad: 'Dagene de kan forsere for, regnes av de samme brevene (VF-01 til VF-08).' },
  // a) KOE-1 er åpen, og forespørselen er ikke besvart. Kravet i KOE-2 er da det første svaret, og sier det (VS-U151).
  { id: 'N53', hendelser: [
    teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [
      medForespoersel('v1', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein', { henvisning: elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1') }),
      svarPaaForespoersel('v3', henv('b1', d(1, 4)), elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1')), varsel('v2', '33.6.1', henv('b1', d(1, 4))),
    ], [frist('T1', 6, ['v1', 'v3', 'v2'])])),
    bhSvarer('b2', d(5, 4), fristsvar('s1', 'k1', post('T1', [svarForSent(elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1'), 'v1')], dgr(6)))),
  ], andreSaker: { 'sak-1': [
    sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    sier('a2', 'BH', d(5, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
  ] } },
  // c) Besvart i KOE-1 med 6 dager, og 8 krevd i KOE-2.
  { id: 'N53c', hendelser: [
    teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [
      medForespoersel('v1', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein', { henvisning: elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1'), svar: { id: 'v3', henvisning: iSak('sak-1', 'a3', d(8, 3), 'brev 3 i KOE-1'), svarte: 'dager', dager: [{ post: 'Ta', dager: 6 }] } }),
      varsel('v2', '33.6.1', henv('b1', d(1, 4))),
    ], [frist('T1', 8, ['v1', 'v2'])])),
    bhSvarer('b2', d(5, 4), fristsvar('s1', 'k1', post('T1', [forSent('v2')], dgr(8), { begrenset: dgr(2) }))),
  ], andreSaker: { 'sak-1': [
    sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    sier('a2', 'BH', d(5, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    teKrever('a3', d(8, 3), fristkrav('ka', [varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein'), svarPaaForespoersel('v3', henv('a3', d(8, 3)), henv('a2', d(5, 3), 'f1')), varsel('v4', '33.6.1', henv('a3', d(8, 3)))], [frist('Ta', 6, ['v1', 'v3', 'v4'])])),
  ] } },
  // d) Dagene er alt krevd i KOE-2, og byggherren spør i KOE-1.
  { id: 'N53d', avvises: 'kommer etter at dagene er krevd', hendelser: [
    sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    sier('a2', 'BH', d(5, 4), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
  ], andreSaker: { 'sak-2': [
    teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein'), varsel('v2', '33.6.1', henv('b1', d(1, 4)))], [frist('T1', 6, ['v1', 'v2'])])),
  ] } },
  // d) på samme dag. Rekkefølgen avgjør, ikke datoen: Kom kravet først, avvises forespørselen. Ellers er kravet svaret på den.
  { id: 'CF-23-kravet-foerst', avvises: 'kommer etter at dagene er krevd', rekkefoelge: ['b1', 'a2'], hendelser: SPURT_I_KOE_1, andreSaker: { 'sak-2': [
    teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein'), varsel('v2', '33.6.1', henv('b1', d(1, 4)))], [frist('T1', 6, ['v1', 'v2'])])),
  ] } },
  { id: 'CF-23-forespoerselen-foerst', rekkefoelge: ['a2', 'b1'], hendelser: SPURT_I_KOE_1, andreSaker: { 'sak-2': [SVAR_I_KOE_2(d(1, 4))] } },
  // Forespørselen i KOE-1 og svaret i KOE-2, og så brukes varselet i KOE-3 med 8 dager. Kravet der er ikke et nytt svar.
  { id: 'CF-22', sak: 'sak-3', hendelser: [
    teKrever('c1', d(10, 4), svikt('kc', d(20, 3)), fristkrav('k3', [
      medForespoersel('v1', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein', {
        henvisning: elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1'),
        svar: { id: 'v3', henvisning: iSak('sak-2', 'b1', d(1, 4), 'brev 1 i KOE-2'), svarte: 'dager', dager: [{ post: 'T1', dager: 6 }] },
      }), varsel('v4', '33.6.1', henv('c1', d(10, 4))),
    ], [frist('T3', 8, ['v1', 'v4'])])),
  ], andreSaker: { 'sak-1': [
    sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    sier('a2', 'BH', d(5, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
  ], 'sak-2': [SVAR_I_KOE_2(d(5, 3))] } },
  // Kravet bygget på vinterarbeid da byggherren spurte om stein. Med byttet krever totalentreprenøren dagene på stein for første gang.
  { id: 'CF-24', hendelser: [
    ...BYTTET, bytter('b5', 16, ['T1'], 'v2', varsel('v1', '33.4', henv('b1', 1), 'stein'), svarPaaForespoersel('v4', henv('b5', 16), henv('b4', 12, 'f1'))),
    bhSvarer('b6', 18, fristsvar('s1', 'k1', post('T1', [svarForSent(spurtI('b4', 12, 'f1'), 'v1')], dgr(14)))),
  ] },
  // Etter byttet er dagene krevd på varselet om stein.
  { id: 'CF-25', avvises: 'kommer etter at dagene er krevd', hendelser: [
    ...BYTTET.slice(0, 3), bytter('b4', 12, ['T1'], 'v2', varsel('v1', '33.4', henv('b1', 1), 'stein')),
    sier('b5', 'BH', 16, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }),
  ] },
  // Begrunnelsen sier ikke når forespørselen ble mottatt. Kravet viser til begrunnelsen og oppgir datoen.
  { id: 'CF-26', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    sier('b2', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    sier('b3', 'TE', 6, { art: 'varsel', ...begrunnelsen('v2', henv('b3', 6), henv('b2', 3, 'f1')) }),
    teKrever('b4', 20, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1), 'stein'), begrunnelsen('v2', henv('b3', 6), henv('b2', 3, 'f1')), varsel('v3', '33.6.1', henv('b4', 20))], [frist('T1', 9, ['v1', 'v2', 'v3'])],
      { mottatte_forespoersler: [{ ...spurtI('b2', 3, 'f1'), mottatt: d(5) }] })),
  ] },
  // Totalentreprenøren svarte på e-post 8.10, og opplyser om det først i det andre kravet. Da er e-posten det første svaret.
  { id: 'CF-27', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    sier('b2', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    teKrever('b3', 12, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1), 'stein'), svarPaaForespoersel('v2', henv('b3', 12), henv('b2', 3, 'f1')), varsel('v3', '33.6.1', henv('b3', 12))], [frist('T1', 9, ['v1', 'v2', 'v3'])])),
    dokument('e1', 'TE', 15, 8, [sa('TE', 'svar', { spor: 'frist' })]),
    teKrever('b4', 16, fristkrav('k2', [varsel('v1', '33.4', henv('b1', 1), 'stein'), svarPaaForespoersel('v4', henv('e1', 8), henv('b2', 3, 'f1')), varsel('v3', '33.6.1', henv('b3', 12))], [frist('T1', 9, ['v1', 'v4', 'v3'])], { erstatter: 'k1' })),
  ] },
  { id: 'N54', hendelser: [
    papirordre('eo', d(25, 2), d(15, 2), { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x', gjelder_ogsaa: [{ id: 'sak-1', betegnelse: 'KOE-1', hvorfor: 'avsluttet' }] },
      { id: 'o1', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'Overtakelse', dager: 5 }] }),
  ], andreSaker: { 'sak-1': [
    tePaaberoper('b1', d(1, 2), svikt('k0', d(1, 2))), bhSvarer('b2', d(10, 2), forholdssvar('s0', 'k0', 'avslaatt')), teGodtar('b3', d(20, 2), 's0', avslutter()),
  ] } },
  { id: 'N55', hendelser: [
    dokument('e1', 'TE', d(2, 3), d(1, 3), [sa('TE', 'krav', { spor: 'frist', gjelder: 'stein' })]),
    sier('b1', 'BH', d(10, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein') }),
    teKrever('b2', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein'), svarPaaForespoersel('v2', henv('b2', d(15, 3)), henv('b1', d(10, 3), 'f1')), varsel('v3', '33.6.1', henv('e1', d(1, 3)))], [frist('T1', 6, ['v1', 'v2', 'v3'])])),
    bhSvarer('b3', d(20, 3), fristsvar('s1', 'k1', post('T1', [forSent('v3')], dgr(6), { begrenset: dgr(2) }))),
  ] },
  { id: 'N56', hendelser: [
    dokument('e1', 'TE', d(2, 3), d(1, 3), [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b1', 'BH', d(10, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein') }),
    teKrever('b2', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein'), svarPaaForespoersel('v2', henv('b2', d(15, 3)), henv('b1', d(10, 3), 'f1')), varsel('v3', '33.6.1', henv('b2', d(15, 3)))], [frist('T1', 11, ['v1', 'v2', 'v3'])])),
    teKrever('b3', d(20, 3), fristkrav('k2', [varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein'), svarPaaForespoersel('v2', henv('b2', d(15, 3)), henv('b1', d(10, 3), 'f1')), varsel('v4', '33.6.1', henv('e1', d(1, 3)))], [frist('T1', 11, ['v1', 'v2', 'v4'])], { erstatter: 'k1' })),
    bhSvarer('b4', d(22, 3), fristsvar('s1', 'k2', post('T1', [forSent('v4')], dgr(11), { begrenset: dgr(3) }))),
  ] },
  { id: 'N57', hendelser: [
    ...TO_VARSLER, teKrever('b3', d(20, 3), KRAVET(14)),
    bhSvarer('b4', d(25, 3), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1')], [del(['v1', 'v4'], 6, dgr(6)), del(['v2', 'v4'], 8, dgr(8))], { ikke_hindret: {} }))),
    teGodtar('b5', d(26, 3), 's1', omDagene(gir('T1', dgr(14), dgr(0), 'f1'))),
  ], merknad: 'At det blir 8 dager hvis bare svaret om stein kom for sent, står i begrunnelsen.' },
  { id: 'N59', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 100, ['v1'])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(100)))),
    sier('eo', 'BH', 9, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: ['P1'], oppgjoersform: 'tilbud', beloep: 60 }),
  ], merknad: 'Frafallet for de 60 følger av posten. Ingen regel leser innsigelsen etter at saken er stengt.' },
  { id: 'N60', hendelser: [
    sier('eo', 'BH', 1, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'eo-p1', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'T1', dager: 5 }] }, { id: 'eo-p2', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'T1', dager: 7 }] }),
    teKrever('b1', 10, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 10)), varsel('v2', '33.6.1', henv('b1', 10))], [frist('T1', 14, ['v1', 'v2'], { bestrider: ['eo-p1', 'eo-p2'] })])),
  ] },
  { id: 'N61', hendelser: [
    sier('b0', 'TE', d(1, 4), { art: 'varsel', ...varsel('v1', '34.1.3', henv('b0', d(1, 4)), 'nedsatt produktivitet') }, { art: 'varsel', ...varsel('v2', '34.3.3', henv('b0', d(1, 4)), 'nedsatt produktivitet') }),
    teKrever('b1', d(5, 4), vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b0', d(1, 4)), 'nedsatt produktivitet'), varsel('v2', '34.3.3', henv('b0', d(1, 4)), 'nedsatt produktivitet')], [justert('P1', 100, ['v1', 'v2'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', d(8, 4), vederlagssvar('s1', 'k1', post('P1', [forSent('v1'), forSent('v2')], justeres()))),
  ], merknad: 'De 1 000 kr, og tilfellet der bare innsigelsen etter 34.1.3 fører fram, står i begrunnelsen.' },
  { id: 'N62', hendelser: [
    sier('b1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    sier('b2', 'BH', d(10, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    teKrever('b3', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein'), svarPaaForespoersel('v2', henv('b3', d(15, 3)), henv('b2', d(10, 3), 'f1')), varsel('v3', '33.6.1', henv('b3', d(15, 3)))], [frist('T1', 10, ['v1', 'v2', 'v3'])])),
    bhSvarer('b4', d(20, 3), fristsvar('s1', 'k1', post('T1', [forSent('v3')], dgr(10), { begrenset: dgr(4) }))),
    teGodtar('b5', d(22, 3), 's1', omDagene(gir('T1', dgr(10), dgr(4), 'v3'))),
  ] },
  { id: 'N63', hendelser: [
    ...TO_VARSLER, teKrever('b3', d(20, 3), KRAVET(11)),
    bhSvarer('b4', d(25, 3), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1')], [del(['v1', 'v4'], 6, dgr(6)), del(['v2', 'v4'], 5, dgr(5))]))),
    teGodtar('b5', d(26, 3), 's1', omDagene(gir('T1', dgr(11), dgr(5), 'f1'))),
  ] },
  { id: 'BH-1', hendelser: [
    dokument('e1', 'BH', 2, 1, [varslet('BH', 'v2', { hjemmel: '34.3.3', gjelder: 'større mengder' })]),
    sier('b1', 'BH', 3, { art: 'varsel', ...varsel('v1', '34.3.3', henv('b1', 3), 'kortere transportvei') }),
    brev('b2', 'BH', 5, { krav: [vederlagskrav('k1', [varsel('v2', '34.3.3', henv('e1', 1), 'større mengder')], [justert('P1', 40, ['v2'])])] }),
    brev('b3', 'TE', 7, { svar: [vederlagssvar('s1', 'k1', post('P1', [forSent('v2')], justeres()))] }),
  ] },
  // ── Lagt til med svarene 71–73 ──
  { id: 'N64', hendelser: [
    sier('b1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    sier('b2', 'TE', d(3, 3), { art: 'varsel', ...varsel('v2', '33.4', henv('b2', d(3, 3)), 'stein') }),
    sier('b3', 'BH', d(10, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    // Kravet svarer ikke på forespørselen. Totalentreprenøren oppgir likevel når de mottok den.
    teKrever('b4', d(1, 5), fristkrav('k1', [varsel('v2', '33.4', henv('b2', d(3, 3)), 'stein'), varsel('v3', '33.6.1', henv('b4', d(1, 5)))], [frist('T1', 14, ['v2', 'v3'])],
      { mottatte_forespoersler: [{ ...spurtI('b3', d(10, 3), 'f1'), mottatt: d(11, 3) }] })),
    bhSvarer('b5', d(5, 5), fristsvar('s1', 'k1', postIDeler('T1', [ikkeBesvart(spurtI('b3', d(10, 3), 'f1'), 'v1')], [del(['v1', 'v3'], 14, dgr(14))]))),
    teGodtar('b6', d(8, 5), 's1', omDagene(gir('T1', dgr(14), dgr(0), 'f1'))),
  ] },
  { id: 'N65', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 10), 'betong')], [justert('P1', 100, ['v1'])])),
    bhSvarer('b2', 12, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], paaForm('enhetspriser')))),
    teGodtar('b3', 14, 's1', omKronene(gir('P1', justeres(), paaForm('enhetspriser'), 'v1'))),
  ] },
  { id: 'N66', hendelser: [
    dokument('e1', 'TE', d(4, 3), d(3, 3), [sa('BH', 'svar', { spor: 'frist' })], { korrespondansetype: 'notat' }),
  ], merknad: 'Notatet er fila. Et dokument uten fil er en typefeil (umulig.ts).' },

  // ── Funnene fra Codex om formatet ──
  // To innsigelser. Den første bestemmer beløpet, og begge er godtatt.
  { id: 'CF-1', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v5', '34.1.2', henv('b1', 1)) }), sier('b2', 'TE', 5, { art: 'varsel', ...varsel('v6', '34.1.3', henv('b2', 5), 'nedsatt produktivitet') }),
    teKrever('b3', 20, vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1)), varsel('v6', '34.1.3', henv('b2', 5), 'nedsatt produktivitet')], [p('P1', 400, ['v5', 'v6'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b4', 25, vederlagssvar('s1', 'k1', post('P1', [forSent('v5'), forSent('v6')], kr(350), { begrenset: kr(150) }))),
    teGodtar('b5', 27, 's1', omKronene(gir('P1', kr(400), kr(0), 'v5', 'v6'))),
  ] },
  // Avslaget på justeringen sammen med V6 og V7. Godtas svaret, justeres ikke prisene, og de påløpte utgiftene er ikke med (V38).
  { id: 'CF-2', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v6', '34.1.3', henv('b1', 10), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b1', 10), 'stein')], [justert('P1', 440, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', 15, vederlagssvar('s1', 'k1', post('P1', [forSent('v6'), forSent('v7')], paaForm('enhetspriser')))),
    teGodtar('b3', 17, 's1', omKronene(gir('P1', justeres(), paaForm('enhetspriser', 'v6'), 'v6', 'v7'))),
  ] },
  // Bare varselet etter 34.1.3 kom for sent. Avslaget står likevel foran (V30), uten utgiftene som alt var påløpt (V38).
  { id: 'CF-21', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v6', '34.1.3', henv('b1', 10), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b1', 10), 'stein')], [justert('P1', 440, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', 15, vederlagssvar('s1', 'k1', post('P1', [forSent('v6')], paaForm('enhetspriser')))),
    teGodtar('b3', 17, 's1', omKronene(gir('P1', justeres(), paaForm('enhetspriser', 'v6'), 'v6'))),
  ] },
  // Byggherren mener at regningsarbeid gjelder. Gjelder enhetsprisene likevel, skal de ikke justeres, og ellers bare slik de måtte forstå (V31).
  { id: 'CF-31', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v7', '34.3.3', henv('b1', 10), 'stein')], [justert('P1', 440, ['v7'])])),
    bhSvarer('b2', 15, vederlagssvar('s1', 'k1', post('P1', [forSent('v7')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: paaForm('enhetspriser') }))),
    teGodtar('b3', 17, 's1', omKronene(gir('P1', justeres(), paaForm('regningsarbeid'), 'v7'))),
  ] },
  // Det samme når også varselet etter 34.1.3 kom for sent. Heller ikke regningsarbeidet gjelder da de påløpte utgiftene.
  { id: 'CF-31-34.1.3', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v6', '34.1.3', henv('b1', 10), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b1', 10), 'stein')], [justert('P1', 440, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', 15, vederlagssvar('s1', 'k1', post('P1', [forSent('v6'), forSent('v7')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: paaForm('enhetspriser') }))),
    teGodtar('b3', 17, 's1', omKronene(gir('P1', justeres(), paaForm('regningsarbeid', 'v6'), 'v6', 'v7'))),
  ] },
  // Innsigelsen mot varselet alene er frafalt for P2 når svaret på kravet bare har den for P1.
  { id: 'CF-3', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.3', henv('b1', 1), 'nedsatt produktivitet') }),
    sier('b2', 'BH', 3, { id: 'u2', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }),
    teKrever('b3', 8, vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 1), 'nedsatt produktivitet')], [p('P1', 120, ['v1'], { saerskilt: 'produktivitet' }), p('P2', 80, ['v1'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b4', 10, vederlagssvar('s1', 'k1', post('P1', [forSent('v1', gittI(henv('b2', 3)))], kr(120), { begrenset: kr(50) }), post('P2', [], kr(80)))),
    bhSvarer('b5', 15, vederlagssvar('s2', 'k1', post('P1', [forSent('v1', gittI(henv('b2', 3)))], kr(120), { begrenset: kr(50) }), post('P2', [forSent('v1')], kr(80), { begrenset: kr(30) }))),
  ] },
  // Forespørselen er sendt 5.3 og mottatt 7.3. Svaret står i KOE-2, og varselet brukes så i KOE-3.
  { id: 'CF-4', sak: 'sak-3', hendelser: [
    teKrever('c1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [
      medForespoersel('v1', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein', {
        henvisning: elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1'), mottatt: { dato: d(7, 3), oppgitt_i: iSak('sak-2', 'n1', d(9, 3), 'brev 1 i KOE-2') },
        svar: { id: 'v3', henvisning: iSak('sak-2', 'n1', d(9, 3), 'brev 1 i KOE-2'), svarte: 'dager', dager: [{ post: 'Tb', dager: 4 }] },
      }), varsel('v2', '33.6.1', henv('c1', d(1, 4))),
    ], [frist('T1', 6, ['v1', 'v2'])])),
  ], andreSaker: {
    'sak-1': [
      sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
      sier('a2', 'BH', d(5, 3), { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    ],
    'sak-2': [
      teKrever('n1', d(9, 3), svikt('kn', d(8, 3)), fristkrav('kb', [
        medForespoersel('v1', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein', { henvisning: elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1') }),
        svarPaaForespoersel('v3', henv('n1', d(9, 3)), { ...elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1'), mottatt: d(7, 3) }), varsel('v4', '33.6.1', henv('n1', d(9, 3))),
      ], [frist('Tb', 4, ['v1', 'v3', 'v4'])])),
    ],
  }, merknad: 'Forespørselen i KOE-2 er kopiert før svaret fantes. Datoen den ble mottatt, står da bare i svaret.' },
  // Byggherren svarer bare på begrunnelsen: Den kom for sent, og den er ikke et svar.
  { id: 'CF-5', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    sier('b2', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    sier('b3', 'TE', 20, { art: 'varsel', ...begrunnelsen('v2', henv('b3', 20), { ...henv('b2', 3, 'f1'), mottatt: d(4) }) }),
    sier('b4', 'BH', 21, { id: 'u4', art: 'svar_paa_varsel', foresporsel: spurtI('b2', 3, 'f1'), om_varsel: 'v1', mener: 'for_sent' }, { id: 'u5', art: 'svar_paa_varsel', varsel: 'v2', mener: 'ikke_et_svar' }),
  ] },
  // Byggherren godkjenner ingen dager, og mener at 6 eller 14 av de 14 bygger på varselet de spurte om.
  ...([6, 14] as const).map((dager): Tilfelle => ({ id: `CF-6-${dager}`, hendelser: [
    ...TO_VARSLER, teKrever('b3', d(20, 3), KRAVET(14)),
    bhSvarer('b4', d(25, 3), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1')],
      [del(['v1', 'v4'], dager, dgr(0)), ...(dager === 14 ? [] : [del(['v2', 'v4'], 8, dgr(0))])]))),
  ] })),
  // Den samme e-posten er lagt til i to saker.
  { id: 'CF-7', hendelser: [
    dokument('e9', 'TE', 9, 1, [varslet('TE', 'v1', { hjemmel: '33.4', gjelder: 'stein' })], { samme_som: { hendelse: 'e1', sak: { id: 'sak-2', betegnelse: 'KOE-2' } } }),
    teKrever('b1', 10, fristkrav('k1', [varsel('v1', '33.4', henv('e9', 1), 'stein'), varsel('v2', '33.6.1', henv('b1', 10))], [frist('T1', 6, ['v1', 'v2'])])),
  ], andreSaker: { 'sak-2': [dokument('e1', 'TE', 2, 1, [varslet('TE', 'v1', { hjemmel: '33.4', gjelder: 'stein' })])] } },
  // Et annet forhold påberopes i en ny sak. Den gamle er ikke avsluttet.
  { id: 'CF-8', hendelser: [
    tePaaberoper('b1', 12, svikt('k0', 11, { fra_sak: elementISak('sak-1', 'a1', 1, 'a0', 'brev 1 i KOE-1') })),
  ], andreSaker: { 'sak-1': [tePaaberoper('a1', 1, svikt('a0', 1))] } },
  // Endringsordren på papir: to frister med samme navn, et fradrag, et overslag og en sak som ikke stenges.
  { id: 'CF-9', hendelser: [
    papirordre('eo', 11, 6, { id: 'o', art: 'endringsordre', omfatter: ['sak-3'], beskrivelse: 'x', gjelder_ogsaa: [{ id: 'sak-1', betegnelse: 'KOE-1', hvorfor: 'bestrider' }] },
      { id: 'o1', art: 'post', spor: 'frist', gjelder: [], omtale: 'Graving', frister: [{ frist_id: 23, nummer: 'D2', navn: 'Overtakelse', dager: 5 }] },
      { id: 'o2', art: 'post', spor: 'vederlag', gjelder: [], omtale: 'Graving', oppgjoersform: 'regningsarbeid', overslag: 450 }),
  ], andreSaker: { 'sak-1': [tePaaberoper('a1', 1, svikt('a0', 1))] } },
  // Graving kommer til, eller går ut, etter enhetsprisene. Mengden er ukjent.
  ...([false, true] as const).map((gaarUt): Tilfelle => ({ id: `CF-10-${gaarUt ? 'fradrag' : 'post'}`, hendelser: [
    sier('eo', 'BH', 1, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x', paalegger_endring: true },
      { id: 'o1', art: 'post', spor: 'vederlag', gjelder: [], omtale: 'Graving', oppgjoersform: 'enhetspriser', ...(gaarUt ? { fradrag: true } : {}) }),
  ] })),
  // 450 000 kr som overslag, eller som tilbud.
  { id: 'CF-11-overslag', hendelser: [sier('eo', 'BH', 4, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x', paalegger_endring: true }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: [], omtale: 'Graving', oppgjoersform: 'regningsarbeid', overslag: 450 })] },
  { id: 'CF-11-tilbud', hendelser: [sier('eo', 'BH', 4, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x', paalegger_endring: true }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: [], omtale: 'Graving', oppgjoersform: 'tilbud', beloep: 450 })] },
  // Dagene for D1 eller D2, som heter det samme.
  ...([['D1', 17], ['D2', 23]] as const).map(([nummer, frist_id]): Tilfelle => ({ id: `CF-12-${nummer}`, hendelser: [
    sier('eo', 'BH', 15, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: [], omtale: 'x', frister: [{ frist_id, nummer, navn: 'Overtakelse', dager: 5 }] }),
  ] })),
  // Avslaget bestrides. Fradraget på 100 000 kr står bak det.
  { id: 'CF-13', hendelser: [
    tePaaberoper('b1', 15, { id: 'k0', spor: 'forhold', hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-2' }),
    sier('b2', 'TE', 15, bestrid('u2', 'eo2', { id: 'a1', spor: 'vederlag', staar: [{ id: 'o1', navn: 'Graving', endringsordre: 'EO-1', spor: 'vederlag', oppgjoersform: 'tilbud', beloep: -100 }] })),
  ] },
  // Et fradrag uten beløp erstattes av et nytt fradrag og en egen post. Begge viser til det (EO-U72).
  { id: 'CF-14', hendelser: [
    sier('eo', 'BH', 20, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' },
      { id: 'o2', art: 'post', spor: 'vederlag', gjelder: [], omtale: 'Graving', oppgjoersform: 'enhetspriser', fradrag: true, erstatter: ['o1'] },
      { id: 'o3', art: 'post', spor: 'vederlag', gjelder: ['P1'], oppgjoersform: 'tilbud', beloep: 70, erstatter: ['o1'] }),
  ] },
  // Datoen rettes for varselet i hele saken. Det forrige svaret kan fortsatt godtas.
  { id: 'CF-15', hendelser: [
    dokument('e1', 'TE', d(5, 3), d(1, 3), [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', d(5, 3), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', d(1, 3)))], [p('P1', 200, ['v1']), p('P2', 100, ['v1'])])),
    bhSvarer('b2', d(7, 3), vederlagssvar('s1', 'k1', post('P1', [], kr(150)), post('P2', [], kr(100)))),
    retter('b3', d(10, 3), 'v1', d(1, 3), d(3, 3)),
    teGodtar('b4', d(12, 3), 's1', omKronene(gir('P1', kr(200), kr(150)), gir('P2', kr(100), kr(100)))),
  ] },
  // Delene er godkjent hver sin dag. Innsigelsen og avslaget på justeringen likeså.
  { id: 'CF-16', hendelser: [
    dokument('e1', 'TE', 2, 1, [varslet('TE', 'w1', { hjemmel: '34.3.3', gjelder: 'betong' })]),
    brev('b1', 'TE', 3, { dokumentasjon: ['fil-e1'], utsagn: [{ art: 'varsel', ...varsel('v3', '34.3.3', henv('b1', 3), 'betong'), ...gittI(henv('e1', 1)) }] }),
    teKrever('b2', 4, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b2', 4), 'stein'), varsel('v2', '34.1.2', henv('b2', 4), 'vinterarbeid')], [p('P1', 300, ['v1', 'v2'])])),
    dokument('e2', 'BH', 11, 5, [sa('BH', 'svar', { spor: 'vederlag' })]), dokument('e3', 'BH', 11, 7, [sa('BH', 'svar', { spor: 'vederlag' })], { korrespondansetype: 'moetereferat' }),
    bhSvarer('b3', 12, vederlagssvar('s1', 'k1', postIDeler('P1', [], [del(['v1'], 200, kr(100, gittI(henv('e2', 5)))), del(['v2'], 100, kr(80, gittI(henv('e3', 7))))]))),
    sier('b4', 'BH', 13, { id: 'u4', art: 'svar_paa_varsel', varsel: 'v3', mener: 'for_sent', ...gittI(henv('e3', 7)), justering: { justeres: false, ...gittI(henv('e2', 5)) } }),
  ] },
  // Byggherren avslår regningsarbeid, eller mener at kravet er tapt. Kravet er uten beløp.
  { id: 'CF-17-avslag', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [regning('P1', ['v5'])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [], FORMEN_AVSLAATT))), teGodtar('b3', 6, 's1', omKronene(gir('P1', paaRegning, FORMEN_AVSLAATT))),
  ] },
  { id: 'CF-17-tapt', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [regning('P1', ['v5'])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [forSent('v5')], FORMEN_AVSLAATT))), teGodtar('b3', 6, 's1', omKronene(gir('P1', paaRegning, TAPT, 'v5'))),
  ] },
  // Byggherren krever et tilbud. Kravposten er ikke gjort opp.
  { id: 'CF-18', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [], [regning('P1', []), enhetspriser('P2', [], 'Graving, 900 kr per tonn'), rigg('P3', 80, [])])),
    dokument('e1', 'BH', 4, 3, [sa('BH', 'svar', { spor: 'vederlag' })]),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', kreverTilbud('P1', FORMEN_AVSLAATT, gittI(henv('e1', 3))), post('P2', [], paaForm('enhetspriser')), post('P3', [], { beloep: 0, blir_null: true }))),
    teGodtar('b3', 6, 's1', omKronene(gir('P1', paaRegning, { venter_paa: 'tilbud' }), gir('P2', { oppgjoersform: 'enhetspriser' }, paaForm('enhetspriser')), gir('P3', kr(80), { beloep: 0, blir_null: true }))),
  ] },
  // Det samme svaret med og uten et krav om tilbud. Bare det første er ikke gjort opp når det godtas.
  ...([true, false] as const).map((tilbud): Tilfelle => ({ id: `CF-28-${tilbud ? 'tilbud' : 'avslag'}`, hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [], [regning('P1', [])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', tilbud ? kreverTilbud('P1', FORMEN_AVSLAATT) : post('P1', [], FORMEN_AVSLAATT))),
    teGodtar('b3', 6, 's1', omKronene(gir('P1', paaRegning, tilbud ? { venter_paa: 'tilbud' } : FORMEN_AVSLAATT))),
  ] })),
  // Byggherren bruker den samme PNS-en som i kravet på rigg og drift, eller en annen (OV-U115 punkt 22).
  ...([['krav', '4.1'], ['annen', '4.2']] as const).map(([navn, pns]): Tilfelle => ({ id: `CF-29-${navn}`, hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [], [{ ...rigg('P1', 80, []), pns: '4.1' }])),
    sier('eo', 'BH', 5, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: ['P1'], saerskilt: 'rigg_og_drift', beloep: 80, pns }),
  ] })),
  // 10 dager i en endringsordre bestrides i KOE-2. Byggherren godkjenner at det skal bli 14, og fører det i en ny.
  { id: 'CF-30', sak: 'eo', hendelser: [
    FOERSTE_ORDRE,
    sier('eo2', 'BH', 20, { id: 'p', art: 'endringsordre', omfatter: ['sak-2'], beskrivelse: 'x' }, { id: 'p1', art: 'post', spor: 'frist', gjelder: ['Tb'], frister: [{ navn: 'T1', dager: 14 }], erstatter: ['o1'] }),
  ], andreSaker: { 'sak-1': [
    teKrever('a1', 1, svikt('ka', 1), KREVER_14('a1', 1, 'k1', 'Ta')), bhSvarer('a2', 5, forholdssvar('sa', 'ka', 'godkjent'), fristsvar('s1', 'k1', post('Ta', [], dgr(10)))),
  ], 'sak-2': BESTRIDER_10('godkjent', hele(fristsvar('s2', 'k2', post('Tb', [], dgr(14))))) } },
  // Det samme på papir, der den første gjelder en avsluttet sak.
  { id: 'CF-30-papir', sak: 'eo', hendelser: [
    papirordre('eo1', 8, 6, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x', gjelder_ogsaa: [{ id: 'sak-1', betegnelse: 'KOE-1', hvorfor: 'avsluttet' }] }, { id: 'o1', art: 'post', spor: 'frist', gjelder: [], omtale: 'KOE-1', frister: [{ navn: 'T1', dager: 10 }] }),
    papirordre('eo2', 20, 18, { id: 'p', art: 'endringsordre', omfatter: ['sak-2'], beskrivelse: 'x' }, { id: 'p1', art: 'post', spor: 'frist', gjelder: ['Tb'], frister: [{ navn: 'T1', dager: 14 }], erstatter: ['o1'] }),
  ], andreSaker: { 'sak-1': [
    tePaaberoper('a1', 1, svikt('ka', 1)), bhSvarer('a2', 3, forholdssvar('sa', 'ka', 'avslaatt')), teGodtar('a3', 5, 'sa', avslutter()),
  ], 'sak-2': BESTRIDER_10('godkjent', hele(fristsvar('s2', 'k2', post('Tb', [], dgr(14))))) } },
  // Byggherren avslår de 14 dagene, eller godkjenner dem uten å godkjenne forholdet.
  { id: 'CF-30-avslag', sak: 'eo', hendelser: [FOERSTE_ORDRE], andreSaker: { 'sak-2': BESTRIDER_10('godkjent', fristsvar('s2', 'k2', post('Tb', [], dgr(0)))) } },
  { id: 'CF-30-uten-forholdet', sak: 'eo', hendelser: [FOERSTE_ORDRE], andreSaker: { 'sak-2': BESTRIDER_10('avslaatt', hele(fristsvar('s2', 'k2', post('Tb', [], dgr(14))))) } },
  // Krav fra begge om de samme enhetsprisene. Hvert svar gjelder den andres krav.
  { id: 'CF-19', hendelser: [
    dokument('e1', 'BH', 4, 3, [varslet('BH', 'w1', { hjemmel: '34.3.3', gjelder: 'større mengder' })]),
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 5), 'stein')], [justert('P1', 200, ['v1'])])),
    brev('b2', 'BH', 8, { krav: [vederlagskrav('q1', [varsel('w1', '34.3.3', henv('e1', 3), 'større mengder')], [justert('Q1', 40, ['w1'])])] }),
    bhSvarer('b3', 10, hele(vederlagssvar('s1', 'k1', post('P1', [], justeres())))),
    brev('b4', 'TE', 11, { svar: [vederlagssvar('t1', 'q1', post('Q1', [], paaForm('enhetspriser')))] }),
  ] },
  // Datoen for forholdet korrigeres etter at avslaget er godtatt, men ikke etter at påberopelsen er trukket (MM-U68).
  { id: 'CF-20', hendelser: [
    tePaaberoper('b1', 1, svikt('k0', 1)), bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt')), teGodtar('b3', 6, 's0', avslutter()),
    sier('b4', 'TE', 7, { id: 'u4', art: 'korrigering', gjelder: 'k0', klar_over_forholdet: d(2) }),
  ] },
  { id: 'CF-20-trukket', avvises: 'korrigerer en påberopelse som er trukket', hendelser: [
    tePaaberoper('b1', 1, svikt('k0', 1)), teTrekker('b3', 6, 'k0', avslutter()),
    sier('b4', 'TE', 7, { id: 'u4', art: 'korrigering', gjelder: 'k0', klar_over_forholdet: d(2) }),
  ] },
  // ── Byggherren fordeler det krevde, og løsningen regner ut leddene (svar 74 A) ──
  // Eksempelet i spørsmål 74: Varselet om vinterarbeid og svaret om stein kom for sent. Ikke noe av det er da igjen.
  { id: 'LD-1', hendelser: [
    ...TO_VARSLER, teKrever('b3', d(20, 3), KRAVET(11)),
    bhSvarer('b4', d(28, 3), fristsvar('s1', 'k1', postIDeler('T1', [forSent('v2'), svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1')], [del(['v1', 'v4'], 5, dgr(5)), del(['v2', 'v4'], 6, dgr(6))]))),
    teGodtar('b5', d(29, 3), 's1', omDagene(gir('T1', dgr(11), dgr(0), 'v2', 'f1'))),
  ] },
  // Innsigelsen mot varselet om stein setter ikke ned beløpet for vinterarbeid.
  { id: 'LD-2', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5), 'stein'), varsel('v2', '34.1.2', henv('b1', 5), 'vinterarbeid')], [p('P1', 300, ['v1', 'v2'])])),
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', postIDeler('P1', [forSent('v1')], [del(['v1'], 200, kr(150)), del(['v2'], 100, kr(100))]))),
    teGodtar('b3', 8, 's1', omKronene(gir('P1', kr(300), kr(100), 'v1'))),
  ] },
  // Uten et beløp, og innsigelsen gjelder bare det siste varselet etter 34.1.2. Bare det som bygger på det, er tapt (V32).
  { id: 'LD-3', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1), 'stein') }),
    teKrever('b2', 15, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1), 'stein'), varsel('v2', '34.1.2', henv('b2', 15), 'vinterarbeid')], [regning('P1', ['v1', 'v2'])])),
    bhSvarer('b3', 20, vederlagssvar('s1', 'k1', post('P1', [forSent('v2')], paaForm('regningsarbeid')))),
    teGodtar('b4', 22, 's1', omKronene(gir('P1', paaRegning, paaForm('regningsarbeid', 'v2'), 'v2'))),
  ] },
  // Det samme når byggherren også avslår justeringen. Det som ikke er tapt, justeres ikke.
  { id: 'LD-3-avslag', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1), 'stein') }),
    teKrever('b2', 15, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1), 'stein'), varsel('v2', '34.1.2', henv('b2', 15), 'vinterarbeid'), varsel('v6', '34.1.3', henv('b2', 15), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b2', 15), 'stein')],
      [justert('P1', 440, ['v1', 'v2', 'v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b3', 20, vederlagssvar('s1', 'k1', post('P1', [forSent('v2'), forSent('v6'), forSent('v7')], paaForm('enhetspriser')))),
    teGodtar('b4', 22, 's1', omKronene(gir('P1', justeres(), paaForm('enhetspriser', 'v2', 'v6'), 'v2', 'v6', 'v7'))),
  ] },
  // Dagene er spesifisert to ganger, og byggherren måtte forstå ulikt av hver av dem.
  { id: 'LD-4', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }, { art: 'varsel', ...varsel('v3', '33.6.1', henv('b1', 1)) }),
    teKrever('b2', 15, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1), 'stein'), varsel('v3', '33.6.1', henv('b1', 1)), varsel('v4', '33.6.1', henv('b2', 15))], [frist('T1', 10, ['v1', 'v3', 'v4'])])),
    bhSvarer('b3', 20, fristsvar('s1', 'k1', postIDeler('T1', [forSent('v3'), forSent('v4')], [del(['v1', 'v3'], 6, dgr(6), dgr(4)), del(['v1', 'v4'], 4, dgr(4), dgr(1))]))),
  ] },
  // Kravet viser bare til vinterarbeid. Byggherren mener at 9 eller 10 av de 14 krevde dagene gjelder stein, og godkjenner 4 for hver.
  ...([9, 10] as const).map((dager): Tilfelle => ({ id: `LD-5-${dager}`, hendelser: [
    ...TO_VARSLER, teKrever('b3', d(1, 5), fristkrav('k1', [varsel('v2', '33.4', henv('b1', d(1, 3)), 'vinterarbeid'), varsel('v3', '33.6.1', henv('b3', d(1, 5)))], [frist('T1', 14, ['v2', 'v3'])])),
    bhSvarer('b4', d(5, 5), fristsvar('s1', 'k1', postIDeler('T1', [ikkeBesvart(spurtI('b2', d(10, 3), 'f1'), 'v1')], [del(['v1', 'v3'], dager, dgr(4)), del(['v2', 'v3'], 14 - dager, dgr(4))]))),
  ] })),
  // To grunner og to spesifiseringer. Det er byggherren som sier hvilke dager som ble spesifisert sist.
  ...([['stein', 'v3', 'v5'], ['vinter', 'v5', 'v3']] as const).map(([foerst, stein, vinter]): Tilfelle => ({ id: `LD-6-${foerst}`, hendelser: [
    ...SPESIFISERT, bhSvarer('b5', d(28, 3), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1'), forSent('v5')], foerst === 'stein'
      ? [del(['v1', stein], 5, dgr(5)), del(['v2', vinter], 5, dgr(5), dgr(2))] : [del(['v1', stein], 5, dgr(5), dgr(2)), del(['v2', vinter], 5, dgr(5))]))),
  ] })),
  // Begge grunnene er med i begge spesifiseringene.
  { id: 'LD-6-fire', hendelser: [
    ...SPESIFISERT, bhSvarer('b5', d(28, 3), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1'), forSent('v5')],
      [del(['v1', 'v3'], 3, dgr(3)), del(['v1', 'v5'], 2, dgr(2), dgr(1)), del(['v2', 'v3'], 2, dgr(2)), del(['v2', 'v5'], 3, dgr(3), dgr(1))]))),
  ] },
  // Byggherren har spurt om stein og vinterarbeid hver for seg, og kravet viser bare til et tredje varsel.
  { id: 'LD-7', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }, { art: 'varsel', ...varsel('v2', '33.4', henv('b1', 1), 'vinterarbeid') }, { art: 'varsel', ...varsel('v3', '33.4', henv('b1', 1), 'tegninger') }),
    sier('b2', 'BH', 3, { id: 'f1', art: 'foresporsel', varsel: varsel('v1', '33.4', henv('b1', 1), 'stein') }, { id: 'f2', art: 'foresporsel', varsel: varsel('v2', '33.4', henv('b1', 1), 'vinterarbeid') }),
    teKrever('b3', 20, fristkrav('k1', [varsel('v3', '33.4', henv('b1', 1), 'tegninger'), varsel('v4', '33.6.1', henv('b3', 20))], [frist('T1', 14, ['v3', 'v4'])])),
    bhSvarer('b4', 22, fristsvar('s1', 'k1', postIDeler('T1', [ikkeBesvart(spurtI('b2', 3, 'f1'), 'v1'), ikkeBesvart(spurtI('b2', 3, 'f2'), 'v2')], [del(['v1', 'v4'], 5, dgr(5)), del(['v2', 'v4'], 6, dgr(4)), del(['v3', 'v4'], 3, dgr(3))]))),
    teGodtar('b5', 23, 's1', omDagene(gir('T1', dgr(14), dgr(3), 'f1', 'f2'))),
  ] },
  // Fremdriften ble heller ikke hindret. Det står foran begrensningen, og gjelder alle delene.
  { id: 'LD-8', hendelser: [
    ...TO_VARSLER, teKrever('b3', d(20, 3), KRAVET(14)),
    bhSvarer('b4', d(25, 3), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1'), forSent('v4')], [del(['v1', 'v4'], 6, dgr(6), dgr(4)), del(['v2', 'v4'], 8, dgr(8), dgr(3))], { ikke_hindret: {} }))),
  ] },
  // Endringsordren gir 10 dager, og totalentreprenøren krever at det skal bli 15. Bare de 5 er fordelt. Er alt tapt, står de 10 (EO-U73).
  { id: 'LD-9', hendelser: [
    ...TO_VARSLER, teKrever('b3', d(20, 3), svikt('k0', d(1, 3)), fristkrav('k1', KRAVET(15).varsler, [frist('T1', 15, ['v1', 'v2', 'v3', 'v4'], { bestrider: ['o1'] })])),
    bhSvarer('b4', d(25, 3), forholdssvar('s0', 'k0', 'godkjent'), fristsvar('s1', 'k1', postIDeler('T1', [forSent('v2'), svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1')], [del(['v1', 'v4'], 3, dgr(3)), del(['v2', 'v4'], 2, dgr(1))], { staar_fra_foer: 10 }))),
    teGodtar('b5', d(28, 3), 's1', omDagene(gir('T1', dgr(15), dgr(0), 'v2', 'f1'))),
  ], andreSaker: { eo: [sier('eo1', 'BH', d(2, 3), { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: [], omtale: 'x', frister: [{ navn: 'T1', dager: 10 }] })] } },
  // Det samme når bare svaret om stein kom for sent.
  { id: 'LD-9-stein', hendelser: [
    ...TO_VARSLER, teKrever('b3', d(20, 3), svikt('k0', d(1, 3)), fristkrav('k1', KRAVET(15).varsler, [frist('T1', 15, ['v1', 'v2', 'v3', 'v4'], { bestrider: ['o1'] })])),
    bhSvarer('b4', d(25, 3), forholdssvar('s0', 'k0', 'godkjent'), fristsvar('s1', 'k1', postIDeler('T1', [svarForSent(spurtI('b2', d(10, 3), 'f1'), 'v1')], [del(['v1', 'v4'], 3, dgr(3)), del(['v2', 'v4'], 2, dgr(1))], { staar_fra_foer: 10 }))),
  ], andreSaker: { eo: [sier('eo1', 'BH', d(2, 3), { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: [], omtale: 'x', frister: [{ navn: 'T1', dager: 10 }] })] } },
  // Byggherren mener at regningsarbeid gjelder, og avslår ikke justeringen. Da står varselet etter 34.1.3 først.
  { id: 'LD-10', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v6', '34.1.3', henv('b1', 10), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b1', 10), 'stein')], [justert('P1', 440, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', 15, vederlagssvar('s1', 'k1', post('P1', [forSent('v6'), forSent('v7')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: justeres() }))),
  ] },
];
