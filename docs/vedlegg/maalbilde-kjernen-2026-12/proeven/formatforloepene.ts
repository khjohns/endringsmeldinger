import type { Fristsvar, Hendelse } from './formatet.ts';
/** Forløpene i forloep.md og forloep-codex.md på vedtaksgrenen, som data i formatet. Beløpene er i tusen kroner. */
import {
  avslutter, begrunnelsen, bestrid, betinget, bhSvarer, bortfalt, brev, bytter, d, dgr, dokument, elementISak, enhetspriser, forholdetForSent, forholdetTapt, forholdssvar, FORMEN_AVSLAATT, forSent,
  forSentEtter, frist, fristkrav, fristsvar, gir, gittI, godkjent, hele, heleIgjen, henv, innlegg, iSak, justeres, justert, kr, kreverTilbud, mangler, manglerEtter,
  omDagene, omKronene, p, paaForm, paalegg, papirordre, post, regning, retter, rigg, sa, sier, spoer, spurtI, svarForSent, noenIkkeBesvart, beggeEtter, gjelderIkke, ikkeHindret, ikkeSkrevet, kravetForSent, svikt, TAPT, teGodtar, teKrever,
  tePaaberoper, teTrekker, utenVarsel, varsel, varslet, vederlagskrav, vederlagssvar, viserTil, type M, type Tilfelle,
} from './formatbyggere.ts';

/** Varslet om forholdet 1.3, og byggherren har bedt om dagene for steinen (N57 og N63). */
const VARSLET_OG_SPURT = [
  sier('b1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein og vinterarbeid') }),
  sier('b2', 'BH', d(10, 3), spoer('f1', 'dagene for steinen')),
];
/** Kravet svarer på forespørselen. */
const KRAVET = (dager: number, mer: Parameters<typeof frist>[3] = {}) => fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein og vinterarbeid'), varsel('v4', '33.6.1', henv('b3', d(20, 3)))],
  [frist('T1', dager, ['v4'], mer)], { svarer_paa: [henv('b2', d(10, 3), 'f1')] });
const F1 = spurtI('b2', d(10, 3), 'f1');

/** D-forløpene (76 D): Byggherrens tegninger kommer for sent. Varselet 1.3 gjelder det, og ikke arbeidet som hindres. */
const TEGNINGENE = varsel('v1', '33.4', henv('b1', d(1, 3)), 'forsinkede tegninger');
const VARSLET = teKrever('b0', d(1, 3), svikt('k0', d(28, 2)));
const VARSELET = sier('b1', 'TE', d(1, 3), { art: 'varsel', ...TEGNINGENE });
const FORHOLDET_GODKJENT = bhSvarer('b0s', d(5, 3), forholdssvar('s0', 'k0', 'godkjent'));
/** 14 dager, krevd 20.3. */
const KREVER = (mer: Parameters<typeof fristkrav>[3] = {}) => teKrever('b3', d(20, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 14, ['v3'])], mer));
const SPOER = sier('b2', 'BH', d(10, 3), spoer('f1', 'dagene for fasaden'));

const KREVER_14 = (brevet: string, dag: number, id: string, fristen: string, bestrider?: [string]) =>
  fristkrav(id, [varsel(`${id}-33.4`, '33.4', henv(brevet, dag)), varsel(`${id}-33.6.1`, '33.6.1', henv(brevet, dag))], [frist(fristen, 14, [`${id}-33.6.1`], { frist: { navn: 'T1' }, ...(bestrider ? { bestrider } : {}) })]);
const FOERSTE_ORDRE = sier('eo1', 'BH', 8, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: ['Ta'], frister: [{ navn: 'T1', dager: 10 }] });
/** KOE-2: Totalentreprenøren bestrider de 10 dagene og krever at det skal bli 14. */
const BESTRIDER_10 = (resultat: 'godkjent' | 'avslaatt', svaret: Fristsvar) => [
  teKrever('c1', 12, { id: 'kb', spor: 'forhold', hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-1' }, KREVER_14('c1', 12, 'k2', 'Tb', ['o1'])),
  bhSvarer('c2', 15, forholdssvar('sb', 'kb', resultat), svaret),
];

const paaRegning = { oppgjoersform: 'regningsarbeid' as const };

const [ARBEIDET, BETONG, ARMERING] = [varsel('v0', '34.1.2', henv('b1', 5)), varsel('v1', '34.1.3', henv('b1', 5), 'betong'), varsel('v2', '34.1.3', henv('b1', 5), 'armering')];
const KREVER_BETONG_OG_ARMERING = teKrever('b1', 5, vederlagskrav('k1', [ARBEIDET, BETONG, ARMERING], [p('P1', 120, ['v1'], { saerskilt: 'produktivitet' }), p('P2', 80, ['v2'], { saerskilt: 'produktivitet' })]));
const KREVER_SAMLET = teKrever('b1', 5, vederlagskrav('k1', [BETONG, ARMERING], [p('P1', 200, ['v1', 'v2'], { saerskilt: 'produktivitet' })]));
const KREVER_UTEN_VARSEL = teKrever('b3', d(20, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b3', d(20, 3))), varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 14, ['v3'])]));
/** Kravet er selv varselet, og totalentreprenøren viser 2.4 til en e-post fra 1.3. */
const VIST_TIL_ETTERPAA: M<Hendelse> = [VARSLET, KREVER_UTEN_VARSEL, dokument('e1', 'TE', d(2, 4), d(1, 3), [varslet('TE', 'v2', { hjemmel: '33.4' })]), viserTil('b5', d(2, 4), varsel('v2', '33.4', henv('e1', d(1, 3))))];
const VARSLET_TO_GANGER: M<Hendelse> = [
  sier('b0', 'TE', 2, { art: 'varsel', ...varsel('v1', '32.2', henv('b0', 2)) }), sier('b1', 'TE', 4, { art: 'varsel', ...varsel('v2', '32.2', henv('b1', 4)) }),
  tePaaberoper('b2', 5, paalegg('k0', 1, [varsel('v1', '32.2', henv('b0', 2)), varsel('v2', '32.2', henv('b1', 4))])),
];
const forholdssvarK6 = (r: 'godkjent' | 'frafalt', i?: typeof forholdetForSent) => bhSvarer('b3', 10, forholdssvar('s0', 'k0', r, i));
export const FORLOEP: Tilfelle[] = [
  // ── Sagt utenfor løsningen ──
  { id: 'N1', hendelser: [
    dokument('e1', 'TE', d(1, 11), 3, [varslet('TE', 'v1', { spor: 'vederlag', hjemmel: '34.1.2' })]),
    teKrever('b1', d(1, 11), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 3))], [p('P1', 100, [])])),
  ] },
  { id: 'N2', hendelser: [
    dokument('e1', 'TE', 20, 3, [sa('TE', 'krav', { spor: 'forhold' }), sa('TE', 'krav', { spor: 'vederlag' })]),
    dokument('e2', 'TE', 20, 12, [sa('BH', 'svar', { spor: 'forhold', svarer_paa: henv('e1', 3) }), sa('BH', 'svar', { spor: 'vederlag', svarer_paa: henv('e1', 3) })]),
    dokument('e3', 'TE', 20, 14, [sa('TE', 'godtakelse', { spor: 'vederlag', svarer_paa: henv('e2', 12) })]),
    teKrever('b1', d(1, 11), svikt('k0', 1, gittI(henv('e1', 3))), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 3))], [p('P1', 500, [], gittI(henv('e1', 3)))])),
    bhSvarer('b2', d(5, 11), forholdssvar('s0', 'k0', 'godkjent', undefined, gittI(henv('e2', 12))), vederlagssvar('s1', 'k1', post('P1', [], kr(400, gittI(henv('e2', 12)))))),
    teGodtar('b3', d(6, 11), 's1', omKronene(gir('P1', kr(500), kr(400))), gittI(henv('e3', 14))),
  ] },
  { id: 'N3', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, [])])),
    dokument('e1', 'BH', 19, 12, [sa('BH', 'svar', { spor: 'vederlag', svarer_paa: henv('b1', 5, 'k1') })]),
    bhSvarer('b2', 20, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(400, gittI(henv('e1', 12)))))),
  ] },
  { id: 'N4', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, [])])),
    dokument('e1', 'BH', 19, 12, [sa('BH', 'svar', { spor: 'vederlag' })]),
    bhSvarer('b2', 20, vederlagssvar('s1', 'k1', post('P1', [], kr(350)))),
  ] },
  { id: 'N11', hendelser: [
    teKrever('b1', 3, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 3))], [p('P1', 500, [])])),
    papirordre('eo', 12, 9, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }),
    sier('ny', 'TE', 14, { id: 'u', art: 'bestridelse_av_utsagn', endringsordre: 'eo', ubesvart: ['P1'] }),
  ], merknad: 'Papirordren står i EO-saken, og brevet «ny» i den nye KOE-saken.' },
  { id: 'N12', hendelser: [
    dokument('e1', 'TE', 20, d(28, 9), [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
  ], andreSaker: { 'sak-2': [teKrever('b1', 22, vederlagskrav('k1', [varsel('v1', '34.1.2', iSak('sak-1', 'e1', d(28, 9), 'e-post i KOE-1'))], [p('P1', 100, [])]))] } },
  { id: 'N13', hendelser: [
    dokument('e1', 'BH', 13, 12, [sa('BH', 'svar', { spor: 'vederlag' })]),
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 400, [])])),
    bhSvarer('b2', 14, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(300)))),
    bhSvarer('b3', 15, vederlagssvar('s2', 'k1', post('P1', [], kr(300)))),
    dokument('e0', 'TE', 16, 2, [varslet('TE', 'v2', { hjemmel: '34.1.2' })]),
    viserTil('b4', 16, varsel('v2', '34.1.2', henv('e0', 2))),
    { type: 'dokument', id: 'e2', part: 'BH', dato: d(17), retter: 'e1', ikke_i_saken: true },
  ] },
  { id: 'N14', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, [])])),
    dokument('e1', 'BH', 13, 12, [sa('BH', 'svar', { spor: 'vederlag' })]),
    innlegg('b2', 'TE', 14, 'e1', true),
    bhSvarer('b3', 20, vederlagssvar('s1', 'k1', post('P1', [], kr(300)))),
  ] },
  { id: 'N15', hendelser: [
    dokument('e1', 'TE', 4, 3, [varslet('TE', 'v1', { hjemmel: '32.2' }), sa('TE', 'krav', { spor: 'vederlag' })]),
    innlegg('b1', 'BH', 5, 'e1'),
  ] },
  { id: 'N16', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, [])])),
    bhSvarer('b2', 12, hele(vederlagssvar('s1', 'k1', post('P1', [], kr(500))))),
    dokument('e1', 'BH', 13, 6, [sa('BH', 'svar', { hjemmel: '34.1.2' })]),
    bhSvarer('b3', 14, vederlagssvar('s2', 'k1', post('P1', [forSentEtter('34.1.2', kr(0), gittI(henv('e1', 6)))], kr(500)))),
  ] },
  { id: 'N18', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, [])])),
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
    teKrever('b1', 7, fristkrav('k1', [varsel('v1', '33.4', henv('e1', 5)), varsel('v2', '33.6.1', henv('e1', 5))], [frist('T1', 8, ['v2'], gittI(henv('e1', 5)))])),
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
    teKrever('b1', 12, svikt('k0', 1), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', 3, 'brev 1 i KOE-1')), varsel('v2', '33.6.1', henv('b1', 12))], [frist('T1', 20, ['v2'])])),
    bhSvarer('b2', 14, fristsvar('s1', 'k1', post('T1', [manglerEtter('33.4', dgr(0))], dgr(20)))),
  ], andreSaker: { 'sak-1': [
    sier('a1', 'TE', 3, { art: 'varsel', ...varsel('v1', '33.4', henv('a1', 3)) }),
    sier('a2', 'BH', 5, { id: 'a2u', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }),
    teTrekker('a3', 8, 'a0', avslutter()),
  ] }, merknad: 'At påberopelsen i sak 1 er trukket, slås opp der når kravet vises, for trekket kan komme senere.' },
  { id: 'N8', hendelser: [
    sier('b1', 'TE', 3, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 3)) }),
    sier('b2', 'TE', 20, { art: 'varsel', ...varsel('v2', '34.1.3', henv('b2', 20), 'nedsatt produktivitet') }),
    teKrever('b3', 25, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 3)), varsel('v2', '34.1.3', henv('b2', 20), 'nedsatt produktivitet')], [p('P1', 100, ['v2'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b4', 27, vederlagssvar('s1', 'k1', post('P1', [forSent('v2')], kr(100), { begrenset: kr(40) }))),
    // d) Det samme brevet etter to bestemmelser.
    teKrever('b5', 28, vederlagskrav('k2', [varsel('v1', '34.1.2', henv('b1', 3)), varsel('v3', '34.1.2', henv('b2', 20)), varsel('v2', '34.1.3', henv('b2', 20), 'nedsatt produktivitet')], [p('P1', 100, ['v2'], { saerskilt: 'produktivitet' })], { erstatter: 'k1' })),
  ] },
  { id: 'N9', hendelser: [
    sier('b1', 'TE', 3, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 3)) }),
    sier('b2', 'TE', 5, { art: 'varsel', ...varsel('v2', '33.4', henv('b2', 5)) }),
    teKrever('b3', 20, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 3)), varsel('v2', '33.4', henv('b2', 5)), varsel('v3', '33.6.1', henv('b3', 20))], [frist('Overtakelse', 14, ['v3']), frist('Delfrist', 5, ['v3'])])),
    bhSvarer('b4', 25, fristsvar('s1', 'k1', post('Overtakelse', [kravetForSent(dgr(6))], dgr(14)), post('Delfrist', [], dgr(5)))),
  ] },
  { id: 'N10', hendelser: [
    dokument('e1', 'TE', 9, 8, [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b1', 'BH', 20, spoer('f1')),
    teKrever('b2', 25, fristkrav('k1', [varsel('v1', '33.4', henv('e1', 8)), varsel('v2', '33.6.1', henv('e1', 8))], [frist('T1', 10, ['v2'], gittI(henv('e1', 8)))], { svarer_paa: [henv('b1', 20, 'f1')] })),
    bhSvarer('b3', 27, fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), spurtI('b1', 20, 'f1'))], dgr(10)))),
  ] },
  { id: 'N22', hendelser: [
    teKrever('b1', 12, svikt('k0', 1), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', 3, 'brev 1 i KOE-1')), varsel('v2', '33.6.1', henv('b1', 12))], [frist('T1', 20, ['v2'])])),
  ], andreSaker: { 'sak-1': [teKrever('a1', 3, fristkrav('ka', [varsel('v1', '33.4', henv('a1', 3)), varsel('va', '33.6.1', henv('a1', 3))], [frist('Ta', 5, ['va'])]))] } },
  { id: 'N23', hendelser: [
    dokument('e1', 'BH', 6, 5, [sa('BH', 'foresporsel', { spor: 'frist' })]),
    teKrever('b1', 20, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 20)), varsel('v2', '33.6.1', henv('b1', 20))], [frist('T1', 10, ['v2'])], { svarer_paa: [henv('e1', 5)] })),
    bhSvarer('b2', 22, fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(6))], dgr(10)))),
  ], merknad: 'Forespørselen står bare i et dokument. Løsningen viser datoen fra svarer_paa, og innsigelsen etter 33.6.2 kan ikke gjøres.' },
  { id: 'N25', hendelser: [
    dokument('e1', 'TE', 11, 8, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 12, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 8))], [p('P1', 100, [])])),
    bhSvarer('b2', 14, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(100)))),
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
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 100, []), p('P2', 40, [])])),
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(100)), post('P2', [gjelderIkke('34.1.2')], kr(40)))),
  ] },
  { id: 'F31', hendelser: [
    teKrever('b1', 5, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 5))]), vederlagskrav('k1', [], [p('P1', 100, [])])),
    bhSvarer('b2', 7, forholdssvar('s0', 'k0', 'godkjent', forholdetForSent)),
  ] },
  { id: 'F35', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 3, spoer('f1')),
    teKrever('b2', 10, fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), varsel('v3', '33.6.1', henv('b2', 10))], [frist('T1', 10, ['v3'])], { svarer_paa: [henv('b1', 3, 'f1')] })),
    bhSvarer('b3', 12, fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), spurtI('b1', 3, 'f1')), kravetForSent(dgr(4))], dgr(10)))),
    teKrever('b4', 15, fristkrav('k2', [varsel('v0', '33.4', henv('b0', 1)), varsel('v2', '33.6.1', henv('b4', 15))], [frist('T1', 14, ['v2'])], { erstatter: 'k1' })),
    bhSvarer('b5', 16, fristsvar('s2', 'k2', post('T1', [kravetForSent(dgr(10))], dgr(14)))),
  ] },
  { id: 'F36', hendelser: [
    sier('b1', 'TE', 5, { art: 'varsel', ...varsel('v1', '34.4', henv('b1', 5), 'graving') }),
    teKrever('b2', d(1, 11), vederlagskrav('k1', [varsel('v2', '34.1.2', henv('b1', 5)), varsel('v1', '34.4', henv('b1', 5), 'graving')], [regning('P1', ['v1'])])),
    bhSvarer('b3', d(3, 11), hele(vederlagssvar('s1', 'k1', post('P1', [], paaForm('regningsarbeid'), { merknader: [{ varsel: 'v1', mener: 'for_sent' }] })))),
  ] },
  { id: 'F37', hendelser: [
    dokument('e1', 'TE', d(11, 3), d(5, 3), [varslet('TE', 'v0', { hjemmel: '32.2' })]),
    tePaaberoper('b1', d(12, 3), paalegg('k0', d(10, 3), [varsel('v0', '32.2', henv('e1', d(5, 3)))])),
    sier('b2', 'TE', d(13, 3), { art: 'varsel', ...varsel('v1', '34.1.3', henv('b2', d(13, 3)), 'fasaden') }),
    sier('b3', 'TE', d(14, 3), { id: 'u3', art: 'kunnskapsdato', varsel: 'v1', klar_over_utgiftene: d(11, 3) }),
  ] },
  { id: 'F68', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [rigg('P1', 200, [])])),
  ] },
  { id: 'F71', hendelser: [
    tePaaberoper('b1', 20, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 20))])),
    bhSvarer('b2', 25, forholdssvar('s0', 'k0', 'godkjent', forholdetForSent)),
    dokument('e1', 'TE', 26, 18, [varslet('TE', 'v1', { hjemmel: '32.2' })]),
    bytter('b3', 26, ['k0'], 'v0', varsel('v1', '32.2', henv('e1', 18))),
  ] },
  { id: 'F74', hendelser: [
    teKrever('b1', 5, { id: 'k0', spor: 'forhold', hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-3' },
      vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 5), 'nedsatt produktivitet')], [p('P1', 500, []), p('P2', 60, ['v1'], { saerskilt: 'produktivitet' })])),
  ] },
  { id: 'F77', hendelser: [
    dokument('e1', 'TE', 6, 5, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 7, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 5))], [p('P1', 100, [])])),
    bhSvarer('b2', 9, vederlagssvar('s1', 'k1', post('P1', [manglerEtter('34.1.2', kr(0))], kr(100)))),
  ], merknad: 'Dokumentet har siden, ikke hvem hos totalentreprenøren eller sideentreprenøren. Det står i beskrivelsen.' },
  { id: 'F78', hendelser: [
    tePaaberoper('b1', 22, { id: 'k0', spor: 'forhold', hovedkategori: 'endring', underkategori: 'lovendring_prosess', klar_over_forholdet: d(20), varsler: [varsel('v0', '32.2', henv('b1', 22))] }),
  ] },

  // ── Innsigelsen ──
  { id: 'N5', hendelser: [
    teKrever('b1', 20, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 20))], [p('P1', 300, [])])),
    bhSvarer('b2', d(1, 11), vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(300)))),
    teKrever('b3', d(5, 11), vederlagskrav('k2', [varsel('v1', '34.1.2', henv('b1', 20))], [p('P1', 300, [])], { erstatter: 'k1' })),
    bhSvarer('b4', d(10, 11), vederlagssvar('s2', 'k2', post('P1', [forSentEtter('34.1.2', kr(0), gittI(henv('b2', d(1, 11))))], kr(300)))),
    // d) I stedet, eller etterpå: uten innsigelse.
    bhSvarer('b5', d(11, 11), hele(vederlagssvar('s3', 'k2', post('P1', [], kr(300))))),
  ] },
  { id: 'N17', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1)) }),
    sier('b2', 'BH', 5, { id: 'u2', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }),
    teKrever('b3', 8, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 300, [])])),
    bhSvarer('b4', 10, vederlagssvar('s1', 'k1', post('P1', [], kr(250)))),
  ] },
  { id: 'F32', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 100, [])])),
    bhSvarer('b2', 5, hele(vederlagssvar('s1', 'k1', post('P1', [], kr(100))))),
    bhSvarer('b3', 7, vederlagssvar('s2', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(100)))),
  ] },
  { id: 'F33', hendelser: [
    teKrever('b1', 1, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 10, ['v2'])])),
    bhSvarer('b2', 25, fristsvar('s1', 'k1', post('T1', [], dgr(5)))),
    innlegg('b3', 'TE', 26, 'b2'),
  ] },
  { id: 'F70', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 3, spoer('f1')),
    sier('b2', 'TE', 6, begrunnelsen('v1', henv('b1', 3, 'f1'))),
    teKrever('b3', 20, fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), varsel('v2', '33.6.1', henv('b3', 20))], [frist('T1', 10, ['v2'])])),
    bhSvarer('b4', 22, hele(fristsvar('s1', 'k1', post('T1', [], dgr(10), { merknader: [{ begrunnelse: 'v1', mener: 'ikke_et_svar' }] })))),
  ] },
  { id: 'F73', hendelser: [
    dokument('e1', 'TE', 6, 5, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 7, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 5))], [p('P1', 100, [])])),
    bhSvarer('b2', 9, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(100)))),
  ], merknad: 'Formfeilen står i begrunnelsen (P14).' },
  { id: 'F63', hendelser: [innlegg('b1', 'TE', 5, 'b0')], merknad: 'Innlegget viser til påberopelsen, som er brevet b0.' },
  { id: 'N19', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5))], [p('P1', 500, [])]), fristkrav('k2', [varsel('v2', '33.4', henv('b1', 5)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 10, ['v3'])])),
    bhSvarer('b2', 10, vederlagssvar('s1', 'k1', post('P1', [], kr(300))), fristsvar('s2', 'k2', post('T1', [], dgr(8)))),
    bhSvarer('b3', 20, hele(fristsvar('s3', 'k2', post('T1', [], dgr(10))))),
    teGodtar('b4', 21, 's1', omKronene(gir('P1', kr(500), kr(300)))),
  ] },
  { id: 'N20', hendelser: [
    teKrever('b1', 5, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 5)), varsel('v2', '33.6.1', henv('b1', 5))], [frist('T1', 14, ['v2'])])),
    bhSvarer('b2', 7, fristsvar('s1', 'k1', post('T1', [forSentEtter('33.4', dgr(0)), kravetForSent(dgr(6))], dgr(14)))),
  ] },
  { id: 'N21', hendelser: [
    sier('b1', 'TE', 3, { art: 'varsel', ...varsel('v1', '34.3.3', henv('b1', 3), 'stein') }),
    teKrever('b2', 5, vederlagskrav('k1', [varsel('v1', '34.3.3', henv('b1', 3), 'stein')], [justert('P1', 60, ['v1']), justert('P2', 40, ['v1'])])),
    bhSvarer('b3', 7, vederlagssvar('s1', 'k1', post('P1', [], justeres()), post('P2', [mangler('v1')], justeres()))),
  ] },
  { id: 'N26', hendelser: [
    teKrever('b1', 1, svikt('k0', 1), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, [])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt'), vederlagssvar('s1', 'k1', post('P1', [], kr(400)))),
    teKrever('b3', 8, svikt('k02', 1, { erstatter: 'k0' }), vederlagskrav('k2', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 450, [])], { erstatter: 'k1' })),
    teGodtar('b4', 9, 's0', avslutter('k2')),
  ] },
  { id: 'N27', hendelser: [
    dokument('e1', 'BH', 11, 8, [varslet('TE', 'v1', { hjemmel: '34.1.2' })]),
    teKrever('b1', 12, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', 8))], [p('P1', 100, [])])),
    dokument('e2', 'BH', 13, 10, [varslet('TE', 'v1', { hjemmel: '34.1.2' })], { retter: 'e1' }),
    retter('b2', 14, 'v1', 8, 10),
  ] },
  { id: 'N28', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5)), varsel('v2', '34.1.3', henv('b1', 5), 'nedsatt produktivitet'), varsel('v3', '34.3.3', henv('b1', 5), 'stein'), varsel('v4', '34.4', henv('b1', 5), 'graving')],
      [justert('P1', 100, ['v2', 'v3'], { saerskilt: 'produktivitet' }), regning('P2', ['v4'], 50)])),
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1',
      post('P1', [ikkeSkrevet('34.1.2'), forSent('v2'), forSent('v3')], justeres()),
      post('P2', [gjelderIkke('34.1.2')], paaForm('regningsarbeid'), { merknader: [{ varsel: 'v4', mener: 'for_sent' }] }))),
  ] },
  { id: 'N29', hendelser: [
    teKrever('b1', 20, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 20))], [p('P1', 300, [])])),
    innlegg('b2', 'BH', 21, 'b1'),
    bhSvarer('b3', d(3, 11), vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0), gittI(henv('b2', 21)))], kr(200)))),
  ] },
  { id: 'N30', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1)) }),
    teKrever('b2', 20, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b2', 20))], [frist('T1', 10, ['v2'])])),
    innlegg('b3', 'BH', 22, 'b2'),
    bhSvarer('b4', d(5, 11), hele(fristsvar('s1', 'k1', post('T1', [], dgr(10))))),
    bhSvarer('b5', d(10, 11), fristsvar('s2', 'k1', post('T1', [forSentEtter('33.4', dgr(0), gittI(henv('b3', 22)))], dgr(10)))),
  ] },
  { id: 'N31', hendelser: [
    teKrever('b0', d(28, 9), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b0', d(28, 9)))], [p('P1', 300, [])])),
    bhSvarer('b1', 1, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(300)))),
    bhSvarer('b2', 5, hele(vederlagssvar('s2', 'k1', post('P1', [], kr(300))))),
    innlegg('b3', 'BH', 10, 'b0'),
    bhSvarer('b4', 15, vederlagssvar('s3', 'k1', post('P1', [forSentEtter('34.1.2', kr(0), gittI(henv('b3', 10)))], kr(300)))),
  ] },
  { id: 'N32', hendelser: [
    teKrever('b1', 5, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 5))]), vederlagskrav('k1', [], [p('P1', 100, [])])),
    bhSvarer('b2', 7, forholdssvar('s0', 'k0', 'avslaatt'), hele(vederlagssvar('s1', 'k1', post('P1', [], kr(100))))),
  ] },
  { id: 'N33', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 5, spoer('f1')),
    sier('b2', 'TE', 8, begrunnelsen('v1', henv('b1', 5, 'f1'))),
    teKrever('b3', d(1, 11), fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), varsel('v2', '33.6.1', henv('b3', d(1, 11)))], [frist('T1', 10, ['v2'])])),
    bhSvarer('b4', d(3, 11), fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(4))], dgr(10)))),
  ] },

  // ── Lagt til med rettelsene, og med svarene 52–57 ──
  { id: 'N34', hendelser: [dokument('e1', 'BH', 13, 12, [sa('BH', 'svar', { spor: 'vederlag' })])] },
  { id: 'N35', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 400, [])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(400)))),
    sier('eo', 'BH', 7, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: ['P1'], oppgjoersform: 'tilbud', beloep: 400 }),
  ] },
  { id: 'N36', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 1), 'nedsatt produktivitet')], [p('P1', 500, ['v1'], { saerskilt: 'produktivitet' })])),
  ], merknad: 'Svaret 300 / 200 har en form, men kan ikke sendes. Se RS-12.' },
  { id: 'N37', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 500, [])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [], kr(300)))),
    teGodtar('b3', 6, 's1', omKronene(gir('P1', kr(500), kr(300)))),
    bhSvarer('b4', 8, heleIgjen(vederlagssvar('s2', 'k1', post('P1', [], kr(500))))),
  ] },
  { id: 'N38', hendelser: [
    sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '33.4', henv('b0', 1)) }),
    sier('b1', 'BH', 5, spoer('f1')),
    sier('b2', 'TE', 8, begrunnelsen('v1', henv('b1', 5, 'f1'))),
    teKrever('b3', d(1, 11), fristkrav('k1', [varsel('v0', '33.4', henv('b0', 1)), varsel('v2', '33.6.1', henv('b3', d(1, 11)))], [frist('T1', 10, ['v2'])])),
    bhSvarer('b4', d(5, 11), hele(fristsvar('s1', 'k1', post('T1', [], dgr(10))))),
    bhSvarer('b5', d(10, 11), fristsvar('s2', 'k1', post('T1', [svarForSent(dgr(0), spurtI('b1', 5, 'f1'))], dgr(10)))),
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
    sier('b1', 'BH', d(1, 4), spoer('f1')),
    teKrever('b2', d(10, 4), fristkrav('k1', [varsel('v0', '33.4', henv('b0', d(3, 3))), varsel('v3', '33.6.1', henv('b2', d(10, 4)))], [frist('T1', 10, ['v3'])], { svarer_paa: [henv('b1', d(1, 4), 'f1')] })),
    teKrever('b3', d(5, 6), fristkrav('k2', [varsel('v0', '33.4', henv('b0', d(3, 3))), varsel('v2', '33.6.1', henv('b3', d(5, 6)))], [frist('T1', 14, ['v2'])], { erstatter: 'k1' })),
  ] },
  { id: 'N42', hendelser: [
    teKrever('b1', 1, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 14, ['v2'])])),
    bhSvarer('b2', 5, ikkeHindret(fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(6))], dgr(14))))),
    teGodtar('b3', 6, 's1', omDagene(gir('T1', dgr(14), dgr(0), '33.6.1'))),
  ] },
  { id: 'N43', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [], [p('P1', 20, [])])),
  ], merknad: 'Utregningen (100 − 80) står i begrunnelsen. Fradraget fører byggherren i endringsordren.' },
  { id: 'N44', hendelser: [
    teKrever('b1', 1, svikt('k0', 1), fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 14, ['v2'])])),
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
    sier('b1', 'BH', d(3, 3), spoer('f1')),
    teKrever('b2', d(5, 3), fristkrav('k1', [varsel('v0', '33.4', henv('e1', d(1, 3))), varsel('v1', '33.6.1', henv('e1', d(1, 3)))], [frist('T1', 10, ['v1'])], { svarer_paa: [henv('b1', d(3, 3), 'f1')] })),
    bhSvarer('b3', d(7, 3), fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(4))], dgr(10)))),
    teKrever('b4', d(20, 3), fristkrav('k2', [varsel('v0', '33.4', henv('e1', d(1, 3))), varsel('v3', '33.6.1', henv('b4', d(20, 3)))], [frist('T1', 12, ['v3'])], { erstatter: 'k1' })),
    // b) Datoen rettes, selv om bare det tidligere kravet nevnte den.
    retter('b5', d(22, 3), 'v1', d(1, 3), d(4, 3)),
  ] },
  { id: 'NY-2', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5)), varsel('v2', '34.4', henv('b1', 5), 'graving')], [regning('P1', ['v2'])]),
      fristkrav('k2', [varsel('v3', '33.4', henv('b1', 5)), varsel('v4', '33.6.1', henv('b1', 5))], [frist('T1', 10, ['v4'])])),
    dokument('e1', 'BH', 7, 6, [sa('BH', 'svar', { spor: 'vederlag' }), sa('BH', 'svar', { spor: 'frist' })]),
    bhSvarer('b2', 8, hele(vederlagssvar('s1', 'k1', post('P1', [], { ...paaForm('regningsarbeid'), ...gittI(henv('e1', 6)) }))),
      ikkeHindret(fristsvar('s2', 'k2', post('T1', [], dgr(10))), gittI(henv('e1', 6)))),
  ], merknad: 'Ikke fra fila. Prøver at også oppgjørsformen og hindringen kan ha sagt når de først ble gitt (G4 om FM-10).' },

  // ── Codex ──
  { id: 'C1', hendelser: [
    teKrever('b1', d(5, 1), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', d(5, 1)))], [p('P1', 480, [])])),
    teKrever('b2', d(9, 1), vederlagskrav('k2', [varsel('v1', '34.1.2', henv('b1', d(5, 1)))], [p('P1', 480, [])], { erstatter: 'k1' })),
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
    brev('b1', 'TE', d(2, 3), { krav: [vederlagskrav('k0', [varsel('w', '34.1.2', henv('b1', d(2, 3)))], [rigg('P1', 240, [])])], utsagn: [{ art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(2, 3))) }] }),
    dokument('e1', 'TE', d(5, 3), d(4, 3), [sa('BH', 'foresporsel', { spor: 'frist' })]),
    sier('b2', 'BH', d(6, 3), spoer('f1')),
    teKrever('b3', d(10, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(2, 3))), varsel('v3', '33.6.1', henv('b3', d(10, 3)))], [frist('T1', 12, ['v3'])], { svarer_paa: [henv('b2', d(6, 3), 'f1'), henv('e1', d(4, 3))] })),
  ] },
  { id: 'C4', hendelser: [
    brev('b1', 'TE', d(13, 4), { krav: [vederlagskrav('k0', [varsel('w', '34.1.2', henv('b1', d(13, 4)))], [p('P1', 160, [])])], utsagn: [{ art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(13, 4)), 'trafoen') }] }),
    sier('b2', 'BH', d(15, 4), spoer('f1', 'trafoen')),
    teKrever('b3', d(17, 4), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(13, 4)), 'trafoen'), varsel('v4', '33.6.1', henv('b3', d(17, 4)))], [frist('T1', 6, ['v4'])], { svarer_paa: [henv('b2', d(15, 4), 'f1')] })),
    teKrever('b4', d(23, 4), fristkrav('k2', [varsel('v1', '33.4', henv('b1', d(13, 4)), 'trafoen'), varsel('v4', '33.6.1', henv('b3', d(17, 4))), varsel('v3', '33.6.1', henv('b4', d(23, 4)))], [frist('T1', 10, ['v4', 'v3'])], { erstatter: 'k1' })),
    bhSvarer('b5', d(27, 4), fristsvar('s1', 'k2', post('T1', [kravetForSent(dgr(8))], dgr(10)))),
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
    teKrever('b1', 5, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 5))]), vederlagskrav('k1', [], [p('P1', 460, [])]), fristkrav('k2', [varsel('v2', '33.4', henv('b1', 5)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 9, ['v3'])])),
    bhSvarer('b2', 8, forholdssvar('s0', 'k0', 'avslaatt', forholdetForSent), vederlagssvar('s1', 'k1', post('P1', [], kr(300))), fristsvar('s2', 'k2', post('T1', [], dgr(5)))),
    dokument('e1', 'TE', 12, 3, [varslet('TE', 'v4', { hjemmel: '32.2' })]),
    teKrever('b3', 12, paalegg('k02', 1, [varsel('v4', '32.2', henv('e1', 3))], { erstatter: 'k0' }), vederlagskrav('k12', [], [p('P1', 460, [])], { erstatter: 'k1' }), fristkrav('k22', [varsel('v2', '33.4', henv('b1', 5)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 9, ['v3'])], { erstatter: 'k2' })),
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
    sier('b2', 'BH', d(10, 3), spoer('f1', 'stein')),
    sier('b3', 'TE', d(1, 5), { art: 'varsel', ...varsel('v2', '33.4', henv('b3', d(1, 5)), 'vinterarbeid') }),
    teKrever('b4', d(20, 5), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein'), varsel('v2', '33.4', henv('b3', d(1, 5)), 'vinterarbeid'), varsel('v3', '33.6.1', henv('b4', d(20, 5)))], [frist('T1', 14, ['v3'])], { svarer_paa: [henv('b2', d(10, 3), 'f1')] })),
    bhSvarer('b5', d(25, 5), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(3), F1), kravetForSent(dgr(9))], dgr(14)))),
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
    teKrever('b1', 20, fristkrav('k1', [varsel('v1', '33.4', henv('e1', 1, 'e1-1'), 'stein'), varsel('v2', '33.6.1', henv('b1', 20))], [frist('T1', 6, ['v2'])])),
  ] },
  // Byggherrens svar er godkjent i løsningen. Raden har begge med tidspunktene, og brevhodet underskriverne (M2).
  { id: 'NY-12', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [], [p('P1', 500, [])])),
    godkjent('b2', 11, { svar: [vederlagssvar('s1', 'k1', post('P1', [], kr(400)))] }),
  ] },
  // Dagene for vinterarbeid ble krevd på e-post før forespørselen om stein. Løsningen hindrer ingen av innsigelsene (67 B).
  { id: 'N50', hendelser: [
    sier('b0', 'TE', d(1, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b0', d(1, 2)), 'stein og vinterarbeid') }),
    dokument('e1', 'TE', d(2, 3), d(1, 3), [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b1', 'BH', d(10, 3), spoer('f1', 'stein')),
    teKrever('b2', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b0', d(1, 2)), 'stein og vinterarbeid'), varsel('v3', '33.6.1', henv('e1', d(1, 3)))], [frist('T1', 11, ['v3'])], { svarer_paa: [henv('b1', d(10, 3), 'f1')] })),
    bhSvarer('b3', d(20, 3), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(2), spurtI('b1', d(10, 3), 'f1')), kravetForSent(dgr(5))], dgr(11)))),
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
      vederlagskrav('ny2', [varsel('v1', '34.1.2', iSak('sak-1', 'b1', d(3, 2), 'brev 1 i KOE-1'))], [p('Q1', 300, [], { tar_opp: elementISak('sak-1', 'b1', d(3, 2), 'P1', 'brev 1 i KOE-1') })])),
  ], andreSaker: { 'sak-1': [
    teKrever('b1', d(3, 2), svikt('k0', d(1, 2)), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', d(3, 2)))], [p('P1', 300, [])])),
    bhSvarer('b2', d(10, 2), forholdssvar('s0', 'k0', 'avslaatt')),
    teGodtar('b3', d(20, 2), 's0', avslutter('k1')),
  ] } },
  // a) Forespørselen er ikke besvart i den gamle saken, og det nye kravet er det første svaret på den.
  { id: 'N49', hendelser: [
    teKrever('ny1', d(1, 6), svikt('ny0', d(1, 2), { tar_opp: { ...elementISak('sak-1', 'b3', d(10, 3), 'u-b3', 'brev 3 i KOE-1'), ved: 'trekk' } }),
      fristkrav('ny2', [varsel('v1', '33.4', iSak('sak-1', 'b1b', d(3, 2), 'brev 1 i KOE-1'), 'stein'), varsel('v3', '33.6.1', henv('ny1', d(1, 6)))], [frist('T1', 14, ['v3'])], { svarer_paa: [elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1')] })),
    bhSvarer('ny3', d(5, 6), fristsvar('s1', 'ny2', post('T1', [svarForSent(dgr(0), elementISak('sak-1', 'b2', d(1, 3), 'f1', 'brev 2 i KOE-1'))], dgr(14)))),
  ], andreSaker: { 'sak-1': [
    teKrever('b1', d(3, 2), svikt('k0', d(1, 2))),
    sier('b1b', 'TE', d(3, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein') }),
    sier('b2', 'BH', d(1, 3), spoer('f1', 'stein')),
    teTrekker('b3', d(10, 3), 'k0', avslutter()),
  ] } },
  // b) Besvart i den gamle saken. To dager til er nye i den nye saken.
  { id: 'N49b', hendelser: [
    teKrever('ny1', d(12, 3), svikt('ny0', d(1, 2), { tar_opp: { ...elementISak('sak-1', 'b4', d(10, 3), 'u-b4', 'brev 4 i KOE-1'), ved: 'trekk' } }),
      fristkrav('ny2', [varsel('v1', '33.4', iSak('sak-1', 'b1b', d(3, 2), 'brev 1 i KOE-1'), 'stein'), varsel('v3', '33.6.1', henv('ny1', d(12, 3)))], [frist('N1', 16, ['v3'], { tar_opp: elementISak('sak-1', 'b3', d(5, 3), 'T1', 'brev 3 i KOE-1') })])),
    bhSvarer('ny3', d(15, 3), fristsvar('s1', 'ny2', post('N1', [kravetForSent(dgr(5))], dgr(16)))),
  ], andreSaker: { 'sak-1': [
    teKrever('b1', d(3, 2), svikt('k0', d(1, 2))),
    sier('b1b', 'TE', d(3, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein') }),
    sier('b2', 'BH', d(1, 3), spoer('f1', 'stein')),
    teKrever('b3', d(5, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1b', d(3, 2)), 'stein'), varsel('v5', '33.6.1', henv('b3', d(5, 3)))], [frist('T1', 14, ['v5'])], { svarer_paa: [henv('b2', d(1, 3), 'f1')] })),
    teTrekker('b4', d(10, 3), 'k0', avslutter('k1')),
  ] } },
  // Dagene ble krevd på e-post før forespørselen i den gamle saken. Det nye kravet nevner det ikke, og trenger det ikke (67 B).
  { id: 'N58', hendelser: [
    teKrever('ny1', d(12, 3), svikt('ny0', d(1, 2), { tar_opp: { ...elementISak('sak-1', 'b4', d(10, 3), 'u-b4', 'brev 4 i KOE-1'), ved: 'trekk' } }),
      fristkrav('ny2', [varsel('v1', '33.4', iSak('sak-1', 'b1', d(3, 2), 'brev 1 i KOE-1'), 'stein'), varsel('v5', '33.6.1', henv('ny1', d(12, 3)))], [frist('N1', 14, ['v5'], { tar_opp: elementISak('sak-1', 'b3', d(5, 3), 'T1', 'brev 3 i KOE-1') })])),
    bhSvarer('ny3', d(15, 3), fristsvar('s1', 'ny2', post('N1', [kravetForSent(dgr(4))], dgr(14)))),
  ], andreSaker: { 'sak-1': [
    tePaaberoper('b0', d(3, 2), svikt('k0', d(1, 2))),
    sier('b1', 'TE', d(3, 2), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(3, 2)), 'stein') }),
    dokument('e1', 'TE', d(21, 2), d(20, 2), [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b2', 'BH', d(1, 3), spoer('f1', 'stein')),
    teKrever('b3', d(5, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(3, 2)), 'stein'), varsel('v4', '33.6.1', henv('e1', d(20, 2)))], [frist('T1', 14, ['v4'])], { svarer_paa: [henv('b2', d(1, 3), 'f1')] })),
    teTrekker('b4', d(10, 3), 'k0', avslutter('k1')),
  ] } },
  // ── Lagt til med svarene 62–70 ──
  { id: 'N52', hendelser: [
    teKrever('b1', 1, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 1))]), fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 14, ['v2'])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt'), fristsvar('s1', 'k1', post('T1', [], dgr(13)))),
    teGodtar('b3', 6, 's1', betinget(omDagene(gir('T1', dgr(14), dgr(13))))),
  ], merknad: 'Dagene de kan forsere for, regnes av de samme brevene (VF-01 til VF-08).' },
  // a) KOE-1 er åpen, og forespørselen er ikke besvart. Kravet i KOE-2 er da det første svaret, og sier det (VS-U151).
  { id: 'N53', hendelser: [
    teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein'), varsel('v2', '33.6.1', henv('b1', d(1, 4)))], [frist('T1', 6, ['v2'])], { svarer_paa: [elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1')] })),
    bhSvarer('b2', d(5, 4), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), elementISak('sak-1', 'a2', d(5, 3), 'f1', 'brev 2 i KOE-1'))], dgr(6)))),
  ], andreSaker: { 'sak-1': [
    sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    sier('a2', 'BH', d(5, 3), spoer('f1', 'stein')),
  ] } },
  // c) Besvart i KOE-1 med 6 dager, og 8 krevd i KOE-2.
  { id: 'N53c', hendelser: [
    teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein'), varsel('v2', '33.6.1', henv('b1', d(1, 4)))], [frist('T1', 8, ['v2'])])),
    bhSvarer('b2', d(5, 4), fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(2))], dgr(8)))),
  ], andreSaker: { 'sak-1': [
    sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    sier('a2', 'BH', d(5, 3), spoer('f1', 'stein')),
    teKrever('a3', d(8, 3), fristkrav('ka', [varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein'), varsel('v4', '33.6.1', henv('a3', d(8, 3)))], [frist('Ta', 6, ['v4'])], { svarer_paa: [henv('a2', d(5, 3), 'f1')] })),
  ] } },
  // d) Dagene er alt krevd i KOE-2, og byggherren spør i KOE-1. Forespørselen tas imot (76 D punkt 4).
  { id: 'N53d', hendelser: [
    sier('a1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('a1', d(1, 3)), 'stein') }),
    sier('a2', 'BH', d(5, 4), spoer('f1', 'dagene for steinen')),
  ], andreSaker: { 'sak-2': [
    teKrever('b1', d(1, 4), svikt('k0', d(20, 3)), fristkrav('k1', [varsel('v1', '33.4', iSak('sak-1', 'a1', d(1, 3), 'brev 1 i KOE-1'), 'stein'), varsel('v2', '33.6.1', henv('b1', d(1, 4)))], [frist('T1', 6, ['v2'])])),
  ] } },
  // Totalentreprenøren svarte på e-post 8.10, og legger den til etter kravet. Dokumentet sier selv hvilken forespørsel det svarer på.
  { id: 'CF-27', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    sier('b2', 'BH', 3, spoer('f1', 'dagene for steinen')),
    teKrever('b3', 12, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1), 'stein'), varsel('v3', '33.6.1', henv('b3', 12))], [frist('T1', 9, ['v3'])], { svarer_paa: [henv('b2', 3, 'f1')] })),
    dokument('e1', 'TE', 15, 8, [sa('TE', 'svar', { spor: 'frist', svarer_paa: henv('b2', 3, 'f1') })]),
  ] },
  { id: 'N54', hendelser: [
    papirordre('eo', d(25, 2), d(15, 2), { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x', gjelder_ogsaa: [{ id: 'sak-1', betegnelse: 'KOE-1', hvorfor: 'avsluttet' }] },
      { id: 'o1', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'Overtakelse', dager: 5 }] }),
  ], andreSaker: { 'sak-1': [
    tePaaberoper('b1', d(1, 2), svikt('k0', d(1, 2))), bhSvarer('b2', d(10, 2), forholdssvar('s0', 'k0', 'avslaatt')), teGodtar('b3', d(20, 2), 's0', avslutter()),
  ] } },
  { id: 'N55', hendelser: [
    dokument('e1', 'TE', d(2, 3), d(1, 3), [sa('TE', 'krav', { spor: 'frist', gjelder: 'stein' })]),
    sier('b1', 'BH', d(10, 3), spoer('f1', 'stein')),
    teKrever('b2', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein'), varsel('v3', '33.6.1', henv('e1', d(1, 3)))], [frist('T1', 6, ['v3'])], { svarer_paa: [henv('b1', d(10, 3), 'f1')] })),
    bhSvarer('b3', d(20, 3), fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(2))], dgr(6)))),
  ] },
  { id: 'N56', hendelser: [
    dokument('e1', 'TE', d(2, 3), d(1, 3), [sa('TE', 'krav', { spor: 'frist' })]),
    sier('b1', 'BH', d(10, 3), spoer('f1', 'stein')),
    teKrever('b2', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein'), varsel('v3', '33.6.1', henv('b2', d(15, 3)))], [frist('T1', 11, ['v3'])], { svarer_paa: [henv('b1', d(10, 3), 'f1')] })),
    teKrever('b3', d(20, 3), fristkrav('k2', [varsel('v1', '33.4', henv('e1', d(1, 3)), 'stein'), varsel('v4', '33.6.1', henv('e1', d(1, 3)))], [frist('T1', 11, ['v4'])], { erstatter: 'k1' })),
    bhSvarer('b4', d(22, 3), fristsvar('s1', 'k2', post('T1', [kravetForSent(dgr(3))], dgr(11)))),
  ] },
  { id: 'N57', hendelser: [
    ...VARSLET_OG_SPURT, teKrever('b3', d(20, 3), KRAVET(14)),
    bhSvarer('b4', d(25, 3), ikkeHindret(fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), F1)], dgr(14))))),
    teGodtar('b5', d(26, 3), 's1', omDagene(gir('T1', dgr(14), dgr(0), '33.6.2'))),
  ], merknad: 'At det blir 8 dager hvis bare svaret om stein kom for sent, står i begrunnelsen.' },
  { id: 'N59', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1))], [p('P1', 100, [])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(100)))),
    sier('eo', 'BH', 9, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: ['P1'], oppgjoersform: 'tilbud', beloep: 60 }),
  ], merknad: 'Frafallet for de 60 følger av posten. Ingen regel leser innsigelsen etter at saken er stengt.' },
  { id: 'N60', hendelser: [
    sier('eo', 'BH', 1, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'eo-p1', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'T1', dager: 5 }] }, { id: 'eo-p2', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'T1', dager: 7 }] }),
    teKrever('b1', 10, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 10)), varsel('v2', '33.6.1', henv('b1', 10))], [frist('T1', 14, ['v2'], { bestrider: ['eo-p1', 'eo-p2'] })])),
  ] },
  { id: 'N61', hendelser: [
    sier('b0', 'TE', d(1, 4), { art: 'varsel', ...varsel('v1', '34.1.3', henv('b0', d(1, 4)), 'nedsatt produktivitet') }, { art: 'varsel', ...varsel('v2', '34.3.3', henv('b0', d(1, 4)), 'nedsatt produktivitet') }),
    teKrever('b1', d(5, 4), vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b0', d(1, 4)), 'nedsatt produktivitet'), varsel('v2', '34.3.3', henv('b0', d(1, 4)), 'nedsatt produktivitet')], [justert('P1', 100, ['v1', 'v2'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', d(8, 4), vederlagssvar('s1', 'k1', post('P1', [forSent('v1'), forSent('v2')], justeres()))),
  ], merknad: 'De 1 000 kr, og tilfellet der bare innsigelsen etter 34.1.3 fører fram, står i begrunnelsen.' },
  { id: 'N62', hendelser: [
    sier('b1', 'TE', d(1, 3), { art: 'varsel', ...varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein') }),
    sier('b2', 'BH', d(10, 3), spoer('f1', 'stein')),
    teKrever('b3', d(15, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein'), varsel('v3', '33.6.1', henv('b3', d(15, 3)))], [frist('T1', 10, ['v3'])], { svarer_paa: [henv('b2', d(10, 3), 'f1')] })),
    bhSvarer('b4', d(20, 3), fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(4))], dgr(10)))),
    teGodtar('b5', d(22, 3), 's1', omDagene(gir('T1', dgr(10), dgr(4), '33.6.1'))),
  ] },
  { id: 'N63', hendelser: [
    ...VARSLET_OG_SPURT, teKrever('b3', d(20, 3), KRAVET(11)),
    bhSvarer('b4', d(25, 3), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(5), F1)], dgr(11)))),
    teGodtar('b5', d(26, 3), 's1', omDagene(gir('T1', dgr(11), dgr(5), '33.6.2'))),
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
    sier('b3', 'BH', d(10, 3), spoer('f1', 'stein')),
    teKrever('b4', d(1, 5), fristkrav('k1', [varsel('v1', '33.4', henv('b1', d(1, 3)), 'stein'), varsel('v2', '33.4', henv('b2', d(3, 3)), 'stein'), varsel('v3', '33.6.1', henv('b4', d(1, 5)))], [frist('T1', 14, ['v3'])])),
    bhSvarer('b5', d(5, 5), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), spurtI('b3', d(10, 3), 'f1'))], dgr(14)))),
    teGodtar('b6', d(8, 5), 's1', omDagene(gir('T1', dgr(14), dgr(0), '33.6.2'))),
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
    teKrever('b3', 20, vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1)), varsel('v6', '34.1.3', henv('b2', 5), 'nedsatt produktivitet')], [p('P1', 400, ['v6'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b4', 25, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0)), forSent('v6')], kr(350), { begrenset: kr(150) }))),
    teGodtar('b5', 27, 's1', omKronene(gir('P1', kr(400), kr(0), '34.1.2', 'v6'))),
  ] },
  // Avslaget på justeringen sammen med V6 og V7. Godtas svaret, justeres ikke prisene, og de påløpte utgiftene er ikke med (VS-U165).
  { id: 'CF-2', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v6', '34.1.3', henv('b1', 10), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b1', 10), 'stein')], [justert('P1', 440, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', 15, vederlagssvar('s1', 'k1', post('P1', [forSent('v6'), forSent('v7')], paaForm('enhetspriser')))),
    teGodtar('b3', 17, 's1', omKronene(gir('P1', justeres(), paaForm('enhetspriser', 'v6'), 'v6', 'v7'))),
  ] },
  // Bare varselet etter 34.1.3 kom for sent. Avslaget står likevel foran (V30), uten utgiftene som alt var påløpt (VS-U165).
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
  // Byggherren svarer bare på begrunnelsen: Den kom for sent, og den er ikke et svar.
  { id: 'CF-5', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '33.4', henv('b1', 1), 'stein') }),
    sier('b2', 'BH', 3, spoer('f1', 'stein')),
    sier('b3', 'TE', 20, begrunnelsen('v2', henv('b2', 3, 'f1'))),
    sier('b4', 'BH', 21, { id: 'u4', art: 'svar_paa_varsel', foresporsel: spurtI('b2', 3, 'f1'), mener: 'for_sent' }, { id: 'u5', art: 'svar_paa_varsel', begrunnelse: 'v2', mener: 'ikke_et_svar' }),
  ] },
  // Den samme e-posten er lagt til i to saker.
  { id: 'CF-7', hendelser: [
    dokument('e9', 'TE', 9, 1, [varslet('TE', 'v1', { hjemmel: '33.4', gjelder: 'stein' })], { samme_som: { hendelse: 'e1', sak: { id: 'sak-2', betegnelse: 'KOE-2' } } }),
    teKrever('b1', 10, fristkrav('k1', [varsel('v1', '33.4', henv('e9', 1), 'stein'), varsel('v2', '33.6.1', henv('b1', 10))], [frist('T1', 6, ['v2'])])),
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
    teKrever('b1', d(5, 3), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('e1', d(1, 3)))], [p('P1', 200, []), p('P2', 100, [])])),
    bhSvarer('b2', d(7, 3), vederlagssvar('s1', 'k1', post('P1', [], kr(150)), post('P2', [], kr(100)))),
    retter('b3', d(10, 3), 'v1', d(1, 3), d(3, 3)),
    teGodtar('b4', d(12, 3), 's1', omKronene(gir('P1', kr(200), kr(150)), gir('P2', kr(100), kr(100)))),
  ] },
  // Kravpostene er godkjent hver sin dag. Innsigelsen og avslaget på justeringen likeså.
  { id: 'CF-16', hendelser: [
    dokument('e1', 'TE', 2, 1, [varslet('TE', 'w1', { hjemmel: '34.3.3', gjelder: 'betong' })]),
    brev('b1', 'TE', 3, { dokumentasjon: ['fil-e1'], utsagn: [{ art: 'varsel', ...varsel('v3', '34.3.3', henv('b1', 3), 'betong'), ...gittI(henv('e1', 1)) }] }),
    teKrever('b2', 4, vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b2', 4), 'betong'), varsel('v2', '34.1.3', henv('b2', 4), 'armering')], [p('P1', 200, ['v1'], { saerskilt: 'produktivitet' }), p('P2', 100, ['v2'], { saerskilt: 'produktivitet' })])),
    dokument('e2', 'BH', 11, 5, [sa('BH', 'svar', { spor: 'vederlag' })]), dokument('e3', 'BH', 11, 7, [sa('BH', 'svar', { spor: 'vederlag' })], { korrespondansetype: 'moetereferat' }),
    bhSvarer('b3', 12, vederlagssvar('s1', 'k1', post('P1', [], kr(100, gittI(henv('e2', 5)))), post('P2', [], kr(80, gittI(henv('e3', 7)))))),
    sier('b4', 'BH', 13, { id: 'u4', art: 'svar_paa_varsel', varsel: 'v3', mener: 'for_sent', ...gittI(henv('e3', 7)), justering: { justeres: false, ...gittI(henv('e2', 5)) } }),
  ] },
  // Byggherren avslår regningsarbeid, eller mener at kravet er tapt. Kravet er uten beløp.
  { id: 'CF-17-avslag', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [regning('P1', [])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [], FORMEN_AVSLAATT))), teGodtar('b3', 6, 's1', omKronene(gir('P1', paaRegning, FORMEN_AVSLAATT))),
  ] },
  { id: 'CF-17-tapt', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [regning('P1', [])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [ikkeSkrevet('34.1.2')], FORMEN_AVSLAATT))), teGodtar('b3', 6, 's1', omKronene(gir('P1', paaRegning, TAPT, '34.1.2'))),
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
  // ── Byggherren skriver tallet for hver innsigelse på hver kravpost (78 C) ──
  // Betongen: Varselet etter 34.1.3 kom for sent, og 40 står igjen. Armeringen: Varselet etter 34.1.2 kom for sent, og den innsigelsen gjelder ikke betongen.
  { id: 'LD-2', hendelser: [
    KREVER_BETONG_OG_ARMERING,
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', post('P1', [gjelderIkke('34.1.2'), forSent('v1')], kr(120), { begrenset: kr(40) }), post('P2', [forSentEtter('34.1.2', kr(0))], kr(80)))),
    teGodtar('b3', 8, 's1', omKronene(gir('P1', kr(120), kr(40), 'v1'), gir('P2', kr(80), kr(0), '34.1.2'))),
  ] },
  // Det samme når byggherren ikke sier noe om betongen for innsigelsen etter 34.1.2. Da er tallet 0.
  { id: 'LD-2-ikke-skrevet', hendelser: [
    KREVER_BETONG_OG_ARMERING,
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', post('P1', [ikkeSkrevet('34.1.2'), forSent('v1')], kr(120), { begrenset: kr(40) }), post('P2', [forSentEtter('34.1.2', kr(0))], kr(80)))),
    teGodtar('b3', 8, 's1', omKronene(gir('P1', kr(120), kr(0), '34.1.2', 'v1'), gir('P2', kr(80), kr(0), '34.1.2'))),
  ] },
  // Totalentreprenøren har samlet de to i én kravpost. Byggherren skriver ett tall for hele, også når innsigelsen bare gjelder betongen.
  { id: 'LD-2-samlet', hendelser: [
    KREVER_SAMLET,
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(200), { begrenset: kr(120) }))),
    teGodtar('b3', 8, 's1', omKronene(gir('P1', kr(200), kr(120), 'v1'))),
  ] },
  // Byggherren er uenig i at kravposten samler flere ting, og avslår den. Totalentreprenøren sender et nytt krav med to kravposter.
  { id: 'LD-2-avslag', hendelser: [
    KREVER_SAMLET,
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', post('P1', [], kr(0)))),
    teKrever('b3', 9, vederlagskrav('k2', [BETONG, ARMERING], [p('P2', 120, ['v1'], { saerskilt: 'produktivitet' }), p('P3', 80, ['v2'], { saerskilt: 'produktivitet' })], { erstatter: 'k1', trekker: ['P1'] })),
    bhSvarer('b4', 12, vederlagssvar('s2', 'k2', post('P2', [forSent('v1')], kr(120), { begrenset: kr(40) }), post('P3', [], kr(80)))),
  ] },
  // Kravposten har ikke noe beløp. Byggherren skriver med ord hva som står igjen hvis innsigelsen etter 34.1.2 fører fram (77 D).
  { id: 'LD-3', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1)) }),
    teKrever('b2', 15, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1)), varsel('v2', '34.4', henv('b2', 15), 'graving')], [regning('P1', ['v2'])])),
    bhSvarer('b3', 20, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', { staar_igjen: 'Gravingen etter 1. oktober' })], paaForm('regningsarbeid')))),
    teGodtar('b4', 22, 's1', omKronene(gir('P1', paaRegning, { ...paaForm('regningsarbeid'), staar_igjen: 'Gravingen etter 1. oktober' }, '34.1.2'))),
  ] },
  // Det samme når byggherren også avslår justeringen. Det som står igjen, justeres ikke.
  { id: 'LD-3-avslag', hendelser: [
    sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1)) }),
    teKrever('b2', 15, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 1)), varsel('v6', '34.1.3', henv('b2', 15), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b2', 15), 'stein')],
      [justert('P1', 440, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b3', 20, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', { staar_igjen: 'Betongen' }), forSent('v6'), forSent('v7')], paaForm('enhetspriser')))),
    teGodtar('b4', 22, 's1', omKronene(gir('P1', justeres(), { ...paaForm('enhetspriser', 'v6'), staar_igjen: 'Betongen' }, '34.1.2', 'v6', 'v7'))),
  ] },
  // Fremdriften ble heller ikke hindret. Det står foran begrensningen, og gir 0 dager også i leddene foran.
  { id: 'LD-8', hendelser: [
    ...VARSLET_OG_SPURT, teKrever('b3', d(20, 3), KRAVET(14)),
    bhSvarer('b4', d(25, 3), ikkeHindret(fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), F1), kravetForSent(dgr(7))], dgr(14))))),
  ] },
  // Endringsordren gir 10 dager, og totalentreprenøren krever at det skal bli 15. Er alt de krever i tillegg tapt, står de 10 (EO-U73).
  { id: 'LD-9', hendelser: [
    ...VARSLET_OG_SPURT, teKrever('b3', d(20, 3), svikt('k0', d(1, 3)), KRAVET(15, { bestrider: ['o1'] })),
    bhSvarer('b4', d(25, 3), forholdssvar('s0', 'k0', 'godkjent'), fristsvar('s1', 'k1', post('T1', [manglerEtter('33.4', dgr(0)), svarForSent(dgr(11), F1)], dgr(14)))),
    teGodtar('b5', d(28, 3), 's1', omDagene(gir('T1', dgr(15), dgr(0), '33.4', '33.6.2'))),
  ], andreSaker: { eo: [sier('eo1', 'BH', d(2, 3), { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: [], omtale: 'x', frister: [{ navn: 'T1', dager: 10 }] })] } },
  // Det samme når bare svaret om stein kom for sent.
  { id: 'LD-9-stein', hendelser: [
    ...VARSLET_OG_SPURT, teKrever('b3', d(20, 3), svikt('k0', d(1, 3)), KRAVET(15, { bestrider: ['o1'] })),
    bhSvarer('b4', d(25, 3), forholdssvar('s0', 'k0', 'godkjent'), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(11), F1)], dgr(14)))),
  ], andreSaker: { eo: [sier('eo1', 'BH', d(2, 3), { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: [], omtale: 'x', frister: [{ navn: 'T1', dager: 10 }] })] } },
  // Det samme for et beløp: Endringsordren gir 100, og totalentreprenøren krever at det skal bli 200. Tallene er det beløpet skal bli.
  { id: 'LD-9-beloep', hendelser: [
    teKrever('b1', 5, vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 5), 'betong')], [p('P1', 200, ['v1'], { saerskilt: 'produktivitet', bestrider: ['o1'] })])),
    bhSvarer('b2', 7, vederlagssvar('s1', 'k1', post('P1', [forSent('v1')], kr(180), { begrenset: kr(120) }))),
  ], andreSaker: { eo: [sier('eo1', 'BH', 2, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: [], omtale: 'x', saerskilt: 'produktivitet', oppgjoersform: 'tilbud', beloep: 100 })] } },
  // Byggherren mener at regningsarbeid gjelder, og avslår ikke justeringen. Da står varselet etter 34.1.3 først.
  { id: 'LD-10', hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v6', '34.1.3', henv('b1', 10), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b1', 10), 'stein')], [justert('P1', 440, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', 15, vederlagssvar('s1', 'k1', post('P1', [forSent('v6'), forSent('v7')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: justeres() }))),
  ] },

  // ── 76 D og 77 D ──
  // Ett varsel og to hindringer fra samme årsak. Fasaden hindres i mars og taket i mai, og varselet 1.3 gjelder begge.
  { id: 'D-1', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT,
    teKrever('b3', d(20, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 5, ['v3'])])),
    teKrever('b4', d(10, 5), fristkrav('k2', [TEGNINGENE, varsel('v4', '33.6.1', henv('b4', d(10, 5)))], [frist('T1', 11, ['v4'])], { erstatter: 'k1' })),
    bhSvarer('b5', d(15, 5), hele(fristsvar('s1', 'k2', post('T1', [], dgr(11))))),
  ] },
  // Det samme, men totalentreprenøren er i tvil om det første varselet dekker taket, og varsler igjen 4.5. Kravet viser til begge.
  { id: 'D-2', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT,
    teKrever('b3', d(20, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 5, ['v3'])])),
    sier('b3v', 'TE', d(4, 5), { art: 'varsel', ...varsel('v2', '33.4', henv('b3v', d(4, 5)), 'forsinkede tegninger for taket') }),
    teKrever('b4', d(10, 5), fristkrav('k2', [TEGNINGENE, varsel('v2', '33.4', henv('b3v', d(4, 5)), 'forsinkede tegninger for taket'), varsel('v4', '33.6.1', henv('b4', d(10, 5)))], [frist('T1', 11, ['v4'])], { erstatter: 'k1' })),
    bhSvarer('b5', d(15, 5), fristsvar('s1', 'k2', post('T1', [forSentEtter('33.4', dgr(5))], dgr(11)))),
  ] },
  // Et nytt varsel etter at kravet er besvart. Kravet og svaret står, og totalentreprenøren godtar svaret etterpå.
  { id: 'D-3', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT, KREVER(), bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [], dgr(10)))),
    sier('b5', 'TE', d(4, 5), { art: 'varsel', ...varsel('v2', '33.4', henv('b5', d(4, 5)), 'forsinkede tegninger for taket') }),
    teGodtar('b6', d(6, 5), 's1', omDagene(gir('T1', dgr(14), dgr(10)))),
  ] },
  // Byggherren svarer på det nye varselet for seg, for kravet viser ikke til det. Svaret på kravet står.
  { id: 'D-3-svaret', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT, KREVER(), bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [], dgr(10)))),
    sier('b5', 'TE', d(4, 5), { art: 'varsel', ...varsel('v2', '33.4', henv('b5', d(4, 5)), 'forsinkede tegninger for taket') }),
    sier('b6', 'BH', d(5, 5), { id: 'u6', art: 'svar_paa_varsel', varsel: 'v2', mener: 'for_sent' }),
    teGodtar('b7', d(6, 5), 's1', omDagene(gir('T1', dgr(14), dgr(10)))),
  ] },
  // Innsigelsen gjelder 4 av de 14 dagene. Byggherren mener at de skyldes et annet forhold, som det ikke er varslet om.
  { id: 'D-4', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT, KREVER(), bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [manglerEtter('33.4', dgr(10))], dgr(14)))),
    teGodtar('b5', d(3, 4), 's1', omDagene(gir('T1', dgr(14), dgr(10), '33.4'))),
  ] },
  // To innsigelser som gjelder hver sine dager: 4 dager skyldes et annet forhold, og svaret på forespørselen om 6 andre kom for sent.
  { id: 'D-5', hendelser: [VARSLET, VARSELET, SPOER, KREVER({ svarer_paa: [henv('b2', d(10, 3), 'f1')] }),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [manglerEtter('33.4', dgr(4)), svarForSent(dgr(8), F1)], dgr(14)))),
    teGodtar('b5', d(3, 4), 's1', betinget(omDagene(gir('T1', dgr(14), dgr(4), '33.4', '33.6.2')))),
  ] },
  // Det samme når de 4 dagene også er blant de 6. Begge til sammen tar 6 dager, og ikke 10.
  { id: 'D-6', hendelser: [VARSLET, VARSELET, SPOER, KREVER({ svarer_paa: [henv('b2', d(10, 3), 'f1')] }),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [manglerEtter('33.4', dgr(8)), svarForSent(dgr(8), F1)], dgr(14)))),
  ] },
  // Byggherren ber om dagene etter at de er krevd. Forespørselen tas imot, og brevet sier at de er krevd.
  { id: 'D-7', hendelser: [VARSLET, VARSELET, KREVER(), sier('b4', 'BH', d(25, 3), spoer('f1', 'dagene for taket'))] },
  // Totalentreprenøren krever dager etter forespørselen uten å si at de svarer på den.
  { id: 'D-8', hendelser: [VARSLET, VARSELET, SPOER, KREVER(), bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), F1)], dgr(14))))] },
  // To forespørsler, én i denne saken og én i en annen. Den ene ble besvart for sent, og den andre er ikke besvart. Det gir ett tall.
  { id: 'D-9', hendelser: [VARSLET, VARSELET, SPOER, KREVER({ svarer_paa: [henv('b2', d(10, 3), 'f1')] }),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [noenIkkeBesvart(dgr(3), F1, elementISak('sak-1', 'a1', d(5, 3), 'g1', 'brev 1 i KOE-1'))], dgr(14)))),
  ], andreSaker: { 'sak-1': [sier('a1', 'BH', d(5, 3), spoer('g1', 'dagene for tegningene'))] } },
  // Byggherren mener at varselet mangler. Totalentreprenøren viser til en e-post, og byggherren frafaller innsigelsen.
  { id: 'D-10', hendelser: [VARSLET, FORHOLDET_GODKJENT,
    teKrever('b3', d(20, 3), fristkrav('k1', [varsel('v1', '33.4', henv('b3', d(20, 3))), varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 14, ['v3'])])),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [forSentEtter('33.4', dgr(0))], dgr(14)))),
    dokument('e1', 'TE', d(2, 4), d(1, 3), [varslet('TE', 'v2', { hjemmel: '33.4' })]),
    viserTil('b5', d(2, 4), varsel('v2', '33.4', henv('e1', d(1, 3)))),
    bhSvarer('b6', d(5, 4), hele(fristsvar('s2', 'k1', post('T1', [], dgr(14))))),
  ] },
  // Byggherren svarer på varselet før kravet, og gjør ikke innsigelsen i svaret på kravet. Da er den frafalt.
  { id: 'D-11', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT, sier('b2', 'BH', d(6, 3), { id: 'u2', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }), KREVER(),
    bhSvarer('b4', d(1, 4), hele(fristsvar('s1', 'k1', post('T1', [], dgr(14))))),
  ] },
  // Varselet etter 34.1.2 kom for sent for noe av arbeidet. Posten har et beløp, så byggherren skriver et tall (77 D).
  { id: 'D-12', hendelser: [VARSLET,
    teKrever('b3', d(20, 3), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b3', d(20, 3)))], [p('P1', 100, []), p('P2', 40, [])])),
    bhSvarer('b4', d(1, 4), vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(60))], kr(100)), post('P2', [forSentEtter('34.1.2', kr(0))], kr(40)))),
    teGodtar('b5', d(3, 4), 's1', betinget(omKronene(gir('P1', kr(100), kr(60), '34.1.2'), gir('P2', kr(40), kr(0), '34.1.2')))),
  ] },
  // Byggherren mener at varselet kom for sent, og at 4 av dagene ikke er varslet i det hele tatt. Det er én innsigelse med ett tall.
  { id: 'D-14', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT, KREVER(), bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [beggeEtter('33.4', dgr(0))], dgr(14)))),
    teGodtar('b5', d(3, 4), 's1', omDagene(gir('T1', dgr(14), dgr(0), '33.4'))),
  ] },
  // Kravposten har fast sum, og byggherren mener at det er regningsarbeid. De skriver med ord hva som står igjen, eller ingenting.
  ...([['ord', { ...paaForm('regningsarbeid'), staar_igjen: 'Gravingen etter 10. mars' }], ['ikke-skrevet', TAPT]] as const).map(([navn, godtatt]): Tilfelle => ({ id: `D-15-${navn}`, hendelser: [VARSLET,
    teKrever('b3', d(20, 3), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b3', d(20, 3)))], [p('P1', 100, [])])),
    bhSvarer('b4', d(1, 4), vederlagssvar('s1', 'k1', post('P1', [navn === 'ord' ? forSentEtter('34.1.2', { staar_igjen: 'Gravingen etter 10. mars' }) : ikkeSkrevet('34.1.2')], paaForm('regningsarbeid')))),
    teGodtar('b5', d(3, 4), 's1', betinget(omKronene(gir('P1', kr(100), godtatt, '34.1.2')))),
  ] })),
  // To frister, og byggherren mener at det ble varslet for sent. For delfristen sier de at innsigelsen ikke gjelder, eller ingenting.
  ...([['gjelder-ikke', 5], ['ikke-skrevet', 0]] as const).map(([navn, dager]): Tilfelle => ({ id: `D-16-${navn}`, hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT,
    teKrever('b3', d(20, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('Overtakelse', 14, ['v3']), frist('Delfrist', 5, ['v3'])])),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('Overtakelse', [forSentEtter('33.4', dgr(4))], dgr(14)), post('Delfrist', [navn === 'gjelder-ikke' ? gjelderIkke('33.4') : ikkeSkrevet('33.4')], dgr(5)))),
    teGodtar('b5', d(3, 4), 's1', omDagene(gir('Overtakelse', dgr(14), dgr(4), '33.4'), dager ? gir('Delfrist', dgr(5), dgr(5)) : gir('Delfrist', dgr(5), dgr(0), '33.4'))),
  ] })),
  // Byggherren krever et tilbud og mener at varselet etter 34.3.3 kom for sent. De avslår også justeringen, eller mener at det er regningsarbeid.
  // Svaret sier likevel hva det sene varselet fører til (svar 81 A), og kravposten er ikke gjort opp når det godtas.
  ...(['D-17', 'D-17-regning'] as const).map((id): Tilfelle => ({ id, hendelser: [VARSLET,
    teKrever('b3', d(20, 3), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b3', d(20, 3))), varsel('v7', '34.3.3', henv('b3', d(20, 3)), 'stein')], [justert('P1', 440, ['v7'])])),
    bhSvarer('b4', d(1, 4), vederlagssvar('s1', 'k1', id === 'D-17' ? post('P1', [forSent('v7')], paaForm('enhetspriser'), { krever_tilbud: {} }) : post('P1', [forSent('v7')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: justeres(), krever_tilbud: {} }))),
    teGodtar('b5', d(3, 4), 's1', betinget(omKronene(gir('P1', justeres(), { venter_paa: 'tilbud' }, 'v7')))),
  ] })),
  // ── Forløpene som er lagt til med VS-U160, VS-U161 og VS-U163 til VS-U165 ──
  // Tegning 1 hindrer fasaden og taket (11 dager), og tegning 2 trappene (4). Byggherren mener at det ikke er varslet om tegning 2.
  { id: 'N68', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT,
    teKrever('b3', d(20, 6), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 6)))], [frist('T1', 15, ['v3'])])),
    bhSvarer('b4', d(25, 6), fristsvar('s1', 'k1', post('T1', [manglerEtter('33.4', dgr(11))], dgr(15)))),
    teGodtar('b5', d(28, 6), 's1', omDagene(gir('T1', dgr(15), dgr(11), '33.4'))),
  ] },
  // Avslaget på justeringen, og et sent varsel om utgiftene. I c mener byggherren også at posten er regningsarbeid.
  ...(['N69', 'N69c'] as const).map((id): Tilfelle => ({ id, hendelser: [
    teKrever('b1', 10, vederlagskrav('k1', [varsel('v6', '34.1.3', henv('b1', 10), 'nedsatt produktivitet'), varsel('v7', '34.3.3', henv('b1', 10), 'betong')], [justert('P1', 100, ['v6', 'v7'], { saerskilt: 'produktivitet' })])),
    bhSvarer('b2', 12, vederlagssvar('s1', 'k1', id === 'N69' ? post('P1', [forSent('v6')], paaForm('enhetspriser')) : post('P1', [forSent('v6')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: paaForm('enhetspriser') }))),
    teGodtar('b3', 14, 's1', omKronene(gir('P1', justeres(), paaForm(id === 'N69' ? 'enhetspriser' : 'regningsarbeid', 'v6'), 'v6'))),
  ] })),
  // Fasaden og taket i én kravpost uten beløp. Taket ble varslet for sent. Byggherren skriver at fasaden står igjen, eller ingenting (b).
  ...(['N70', 'N70b'] as const).map((id): Tilfelle => ({ id, hendelser: [
    teKrever('b1', 5, svikt('k0', 1), vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b1', 5)), varsel('v7', '34.3.3', henv('b1', 5), 'fasaden og taket')], [justert('P1', 100, ['v7'])])),
    bhSvarer('b2', 9, forholdssvar('s0', 'k0', 'godkjent'), vederlagssvar('s1', 'k1', post('P1', [id === 'N70' ? forSentEtter('34.1.2', { staar_igjen: 'Fasaden' }) : ikkeSkrevet('34.1.2')], paaForm('enhetspriser')))),
    teGodtar('b3', 12, 's1', omKronene(gir('P1', justeres(), id === 'N70' ? { ...paaForm('enhetspriser'), staar_igjen: 'Fasaden' } : TAPT, '34.1.2'))),
  ] })),
  // Totalentreprenøren mener at de mottok forespørselen 14.3. Det står i begrunnelsen, og er ikke et felt. I d står forespørselen i en e-post, med datoen de oppgir.
  { id: 'N71', hendelser: [VARSLET, VARSELET, SPOER, KREVER({ svarer_paa: [henv('b2', d(10, 3), 'f1')] })], merknad: 'Når den ble levert til prosjekthotellet, står på leveringen av brevet og ikke i hendelsen.' },
  { id: 'N71d', hendelser: [VARSLET, VARSELET, dokument('e1', 'BH', d(15, 3), d(10, 3), [sa('BH', 'foresporsel', { spor: 'frist' })]), KREVER({ svarer_paa: [henv('e1', d(10, 3))] })] },
  // Forespørselen om taket kommer etter kravet for fasaden. Et nytt krav for fasaden svarer ikke på den. Det gjør begrunnelsen 14.3.
  { id: 'N72', hendelser: [VARSLET, VARSELET,
    teKrever('b3', d(10, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(10, 3)))], [frist('T1', 5, ['v3'])])),
    sier('b4', 'BH', d(12, 3), spoer('f1', 'dagene for taket')),
    teKrever('b5', d(13, 3), fristkrav('k2', [TEGNINGENE, varsel('v4', '33.6.1', henv('b5', d(13, 3)))], [frist('T1', 7, ['v4'])], { erstatter: 'k1' })),
    sier('b6', 'TE', d(14, 3), begrunnelsen('u6', henv('b4', d(12, 3), 'f1'))),
  ] },
  // Et nytt varsel etter svaret. Byggherren svarer på det for seg, svaret på kravet godtas, og det neste kravet viser til begge.
  { id: 'N73', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT,
    teKrever('b3', d(20, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 5, ['v3'])])),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [], dgr(3)))),
    sier('b5', 'TE', d(4, 5), { art: 'varsel', ...varsel('v2', '33.4', henv('b5', d(4, 5)), 'forsinkede tegninger for taket') }),
    sier('b6', 'BH', d(5, 5), { id: 'u6', art: 'svar_paa_varsel', varsel: 'v2', mener: 'for_sent' }),
    teGodtar('b7', d(6, 5), 's1', omDagene(gir('T1', dgr(5), dgr(3)))),
    teKrever('b8', d(10, 5), fristkrav('k2', [TEGNINGENE, varsel('v2', '33.4', henv('b5', d(4, 5)), 'forsinkede tegninger for taket'), varsel('v4', '33.6.1', henv('b8', d(10, 5)))], [frist('T1', 11, ['v4'])], { erstatter: 'k1' })),
  ] },
  // Byggherren spurte i KOE-1. Totalentreprenøren krever dager i KOE-2 uten å si at de svarer, og byggherren viser til forespørselen.
  { id: 'N74', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT, KREVER(),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(0), elementISak('sak-1', 'a1', d(5, 3), 'g1', 'brev 1 i KOE-1'))], dgr(14)))),
  ], andreSaker: { 'sak-1': [sier('a1', 'BH', d(5, 3), spoer('g1', 'dagene for tegningene'))] } },
  // ── Funnene i den samlede kontrollen ──
  // To forespørsler, og hver frist gjelder sin. Svaret viser til begge, som ett standpunkt med ett tall per frist (arbeidsvalg 1).
  { id: 'K-1', hendelser: [VARSLET, VARSELET, SPOER, sier('b2b', 'BH', d(11, 3), spoer('f2', 'dagene for delfristen')),
    teKrever('b3', d(20, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 14, ['v3']), frist('T2', 7, ['v3'])])),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(5), F1)], dgr(14)), post('T2', [svarForSent(dgr(2), spurtI('b2b', d(11, 3), 'f2'))], dgr(7)))),
    teGodtar('b5', d(3, 4), 's1', betinget(omDagene(gir('T1', dgr(14), dgr(5), '33.6.2'), gir('T2', dgr(7), dgr(2), '33.6.2')))),
  ] },
  // Totalentreprenøren viser til e-posten i et kort brev etter kravet. Byggherren svarer da på varselet i svaret på kravet, og datoen kan ikke være senere enn kravet.
  { id: 'K-2', hendelser: VIST_TIL_ETTERPAA },
  { id: 'K-2-svaret', avvises: 'som et krav viser til', hendelser: [...VIST_TIL_ETTERPAA, sier('b6', 'BH', d(3, 4), { id: 'u6', art: 'svar_paa_varsel', varsel: 'v2', mener: 'for_sent' })] },
  { id: 'K-2-datoen', avvises: 'er senere enn b3', hendelser: [...VIST_TIL_ETTERPAA, retter('b6', d(3, 4), 'v2', d(1, 3), d(21, 3))] },
  { id: 'K-2-senere', avvises: 'er senere enn b3', hendelser: [VARSLET, KREVER_UTEN_VARSEL, dokument('e1', 'TE', d(2, 4), d(25, 3), [varslet('TE', 'v2', { hjemmel: '33.4' })]), viserTil('b5', d(2, 4), varsel('v2', '33.4', henv('e1', d(25, 3))))] },
  // Det samme når kravposten byttes til et varsel som er sendt etter kravet (punkt 17).
  { id: 'K-3', avvises: 'er senere enn b1', hendelser: [KREVER_SAMLET, dokument('e1', 'TE', 12, 8, [varslet('TE', 'v9', { hjemmel: '34.1.3', gjelder: 'betong' })]), bytter('b2', 12, ['P1'], 'v1', varsel('v9', '34.1.3', henv('e1', 8), 'betong'))] },
  // Kravet trekkes før forespørselen. Dagene er da ikke krevd.
  { id: 'K-4', hendelser: [VARSLET, VARSELET, KREVER(), teTrekker('b4', d(25, 3), 'k1', bortfalt('k1')), sier('b5', 'BH', d(28, 3), spoer('f1', 'dagene for fasaden'))] },
  // Fremdriften ble ikke hindret. Byggherren svarer på det én gang for hele kravet, og det gir 0 for begge fristene.
  { id: 'K-5', hendelser: [VARSLET, VARSELET, FORHOLDET_GODKJENT,
    teKrever('b3', d(20, 3), fristkrav('k1', [TEGNINGENE, varsel('v3', '33.6.1', henv('b3', d(20, 3)))], [frist('T1', 14, ['v3']), frist('T2', 5, ['v3'])])),
    bhSvarer('b4', d(1, 4), ikkeHindret(fristsvar('s1', 'k1', post('T1', [], dgr(14)), post('T2', [], dgr(5))))),
    teGodtar('b5', d(3, 4), 's1', omDagene(gir('T1', dgr(14), dgr(0)), gir('T2', dgr(5), dgr(0)))),
  ] },
  // Pålegget ble varslet 2.10, og igjen 4.10. Byggherren mener at det siste kom for sent, men det første er nok. De har da ingen innsigelse (svar 80 A).
  { id: 'K-6', hendelser: [...VARSLET_TO_GANGER, forholdssvarK6('godkjent')] },
  // Mener de at ingen av varslene kom i tide, er det én innsigelse. Godtas den, er retten tapt.
  { id: 'K-6-innsigelsen', hendelser: [...VARSLET_TO_GANGER, forholdssvarK6('godkjent', forholdetForSent), teGodtar('b4', 12, 's0', forholdetTapt())] },
  // Rigg og drift er krevd med et beløp. Byggherren kan ikke svare med regningsarbeid og ord (OV-U89 punkt 17 og VS-U165).
  { id: 'K-7', avvises: 'ikke et tall for rigg og drift', hendelser: [
    teKrever('b1', 1, vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [rigg('P1', 100, [])])),
    bhSvarer('b2', 3, vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', { staar_igjen: 'Rigg etter 1.10' })], paaForm('regningsarbeid')))),
  ] },
  // Totalentreprenøren påberoper en endring og sender likevel et varsel etter 34.1.2. Byggherren kan svare at det kom for sent (svar 83 A).
  { id: 'K-8', hendelser: [
    tePaaberoper('b1', 1, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 1))])), sier('b2', 'TE', 2, { art: 'varsel', ...varsel('v5', '34.1.2', henv('b2', 2)) }),
    sier('b3', 'BH', 3, { id: 'u3', art: 'svar_paa_varsel', varsel: 'v5', mener: 'for_sent' }),
  ] },
  // ── 82 B og 83 A: Skjemaet fjerner aldri muligheten til å gjøre innsigelsen ──
  // Byggherren mener at pålegget ble varslet for sent, og frafaller det for det tilfellet at innsigelsen ikke fører fram. Forholdet er ikke avklart (82 B).
  { id: 'I-1', hendelser: [...VARSLET_TO_GANGER, forholdssvarK6('frafalt', forholdetForSent)] },
  // Totalentreprenøren godtar. Det første leddet gjelder, og retten er tapt.
  { id: 'I-1-godtatt', hendelser: [...VARSLET_TO_GANGER, forholdssvarK6('frafalt', forholdetForSent), teGodtar('b4', 12, 's0', forholdetTapt())] },
  // Kravposten sier ikke at den gjelder rigg og drift. Byggherren mener at den gjør det, og at varselet etter 34.1.3 mangler (eksempel 1 i spørsmål 83).
  { id: 'I-2', hendelser: [
    teKrever('b1', 1, svikt('k0', 1), vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [p('P1', 300000, [])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'godkjent'), vederlagssvar('s1', 'k1', post('P1', [utenVarsel('34.1.3')], kr(250000), { begrenset: kr(50000) }))),
    teGodtar('b3', 8, 's1', omKronene(gir('P1', kr(300000), kr(50000), '34.1.3'))),
  ] },
  // Pålegget er påberopt som en endring. Byggherren mener at det ikke er en endring, og at varselet etter 34.1.2 mangler (eksempel 2 i spørsmål 83).
  { id: 'I-3', hendelser: [
    teKrever('b1', 1, paalegg('k0', 1, [varsel('v0', '32.2', henv('b1', 1))]), vederlagskrav('k1', [], [p('P1', 300000, [])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt'), vederlagssvar('s1', 'k1', post('P1', [manglerEtter('34.1.2', kr(0))], kr(300000)))),
    teGodtar('b3', 8, 's1', betinget(omKronene(gir('P1', kr(300000), kr(0), '34.1.2')))),
  ] },
  // Totalentreprenøren påberoper svikt. Byggherren mener at det er en endring, og at varselet etter 32.2 mangler.
  { id: 'I-4', hendelser: [tePaaberoper('b1', 1, svikt('k0', 1)), bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'avslaatt', { hjemmel: '32.2', mener: 'mangler' }))] },
  // Den faste summen bygger på justerte enhetspriser, sier byggherren, og varselet etter 34.3.3 mangler. De svarer med et beløp, eller med oppgjørsformen (b).
  ...(['I-5', 'I-5b'] as const).map((id): Tilfelle => ({ id, hendelser: [
    teKrever('b1', 1, svikt('k0', 1), vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [p('P1', 100, [])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'godkjent'), vederlagssvar('s1', 'k1', id === 'I-5'
      ? post('P1', [utenVarsel('34.1.3'), utenVarsel('34.3.3')], kr(90), { begrenset: kr(40), begrenset_justering: kr(70) })
      : post('P1', [utenVarsel('34.3.3')], justeres()))),
    teGodtar('b3', 8, 's1', omKronene(id === 'I-5' ? gir('P1', kr(100), kr(40), '34.1.3', '34.3.3') : gir('P1', kr(100), justeres('34.3.3'), '34.3.3'))),
  ] })),
  // Kravposten har enhetspriser uten justering. Byggherren mener at varselet etter 34.1.3 mangler.
  { id: 'I-6', hendelser: [
    teKrever('b1', 1, svikt('k0', 1), vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [enhetspriser('P1', [])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'godkjent'), vederlagssvar('s1', 'k1', post('P1', [utenVarsel('34.1.3')], paaForm('enhetspriser')))),
    teGodtar('b3', 8, 's1', omKronene(gir('P1', { oppgjoersform: 'enhetspriser' }, paaForm('enhetspriser', '34.1.3'), '34.1.3'))),
  ] },
  // Byggherren mener at arbeidet er regningsarbeid, og at varselet etter 34.4 mangler. Det er en merknad uten følge.
  { id: 'I-7', hendelser: [
    teKrever('b1', 1, svikt('k0', 1), vederlagskrav('k1', [varsel('v5', '34.1.2', henv('b1', 1))], [enhetspriser('P1', [])])),
    bhSvarer('b2', 5, vederlagssvar('s1', 'k1', post('P1', [], paaForm('regningsarbeid'), { merknader: [{ hjemmel: '34.4', mener: 'mangler' }] }))),
  ] },
  // Byggherren ba om dagene i en e-post. Totalentreprenøren sier ikke at kravet svarer på den, og byggherren viser til den (33.6.2, VS-U156).
  { id: 'I-8', hendelser: [VARSLET, KREVER_UTEN_VARSEL, dokument('e1', 'BH', d(21, 3), d(5, 3), [sa('BH', 'foresporsel', { spor: 'frist' })]),
    bhSvarer('b4', d(1, 4), fristsvar('s1', 'k1', post('T1', [svarForSent(dgr(5), henv('e1', d(5, 3)))], dgr(14)))),
    teGodtar('b5', d(3, 4), 's1', betinget(omDagene(gir('T1', dgr(14), dgr(5), '33.6.2')))),
  ] },
  // Avsluttet eller stengt: Verken et varsel eller en forespørsel tas imot.
  { id: 'D-13-varsel', avvises: 'avsluttet den', hendelser: [VARSLET, teTrekker('b1', d(2, 3), 'k0', avslutter()), sier('b2', 'TE', d(3, 3), { art: 'varsel', ...varsel('v2', '33.4', henv('b2', d(3, 3))) })] },
  { id: 'D-13-foresporsel', avvises: 'er stengt', hendelser: [VARSLET, VARSELET, sier('eo', 'BH', d(4, 3), { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }), sier('b2', 'BH', d(5, 3), spoer('f1'))] },
];
/** Forløp i forloep.md som alt står over med et annet navn. */
const SAMME: [string, string][] = [['N67', 'LD-2'], ['N67b', 'LD-2-ikke-skrevet'], ['N67d', 'LD-2-avslag'], ['N75', 'K-6'], ['N75c', 'K-6-innsigelsen'], ['N76', 'D-17'], ['N76c', 'D-17-regning'], ['N77', 'I-1'], ['N77c', 'I-1-godtatt'], ['N78', 'I-2']];
for (const [id, som] of SAMME) FORLOEP.push({ ...FORLOEP.find((f) => f.id === som)!, id, merknad: `Det samme som ${som}.` });
