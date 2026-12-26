/** Radene i tabeller.md på vedtaksgrenen (SU, RS og GP), som data i formatet. `utfallet` er kolonnen «Utfallet». */
import type { Fristpost, Fristpostsvar, Hendelse, Henvisning, Svar, Utfall, Varsel, Vederlagspost, Vederlagspostsvar, Vederlagssvar } from './formatet.ts';
import {
  avslutter, begrunnelsen, betinget, bhSvarer, bortfalt, bytter, dgr, dokument, enhetspriser, forholdetForSent, forholdetTapt, forholdssvar, FORMEN_AVSLAATT, forSent, forSentEtter, frist, fristkrav, fristsvar, gir, hele, heleIgjen, henv,
  gjelderIkke, ikkeBesvart, ikkeHindret, ikkeSkrevet, innlegg, kravetForSent, justeres, justert, kr, manglerEtter, omDagene, omKronene, p, paaForm, paalegg, papirordre, post, regning, sa, sier, spoer, spurtI, svarForSent, svikt, teGodtar,
  teKrever, tePaaberoper, teTrekker, varsel, varslet, vederlagskrav, vederlagssvar, viserTil, type M,
} from './formatbyggere.ts';

export interface Rad {
  id: string;
  hendelser: Hendelse[];
  /** Utfallet for vederlaget (SU-01 til SU-24), fristen eller forholdet, regnet av `formatkontroll.ts`. */
  utfallet?: string;
  spor?: 'vederlag' | 'frist' | 'forhold';
  /** Den siste hendelsen kan ikke sendes. Formen finnes, og kontrollen før sending avviser den. */
  avvises?: true;
  merknad?: string;
}

// ── Sammenfallet: kravet er 100, og varselet er etter 34.1.2 ──
const V = varsel('v1', '34.1.2', henv('b1', 1));
const K = teKrever('b1', 1, vederlagskrav('k1', [V], [p('P1', 100, [])]));
const igjen = (id: string, dag: number, erstatter: string, poster: M<Vederlagspost> = [p('P1', 100, [])]) =>
  teKrever(`b-${id}`, dag, vederlagskrav(id, [V], poster, { erstatter }));
/** `foerst` er det byggherren godkjenner hvis innsigelsen fører fram. Er det over 0, er varselet etter 34.1.3. */
const svar = (id: string, dag: number, ellers: number, foerst?: number, krav = 'k1') =>
  bhSvarer(`b-${id}`, dag, (ellers === 100 && foerst === undefined ? hele : (s: Vederlagssvar) => s)(vederlagssvar(id, krav, post('P1', foerst === undefined ? [] : [foerst ? forSent('v1') : forSentEtter('34.1.2', kr(0))], kr(ellers), foerst ? { begrenset: kr(foerst) } : {}))));
const godtar = (dag: number, s: string, utfall: Utfall) => teGodtar(`g-${s}`, dag, s, utfall);
const E60 = omKronene(gir('P1', kr(100), kr(60)));
/** Hele kravet er godkjent etter en godtakelse. */
const HELE = bhSvarer('b-s2', 7, heleIgjen(vederlagssvar('s2', 'k1', post('P1', [], kr(100)))));
const F = teKrever('b1', 1, fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 100, ['v2'])]));
const regn = teKrever('b1', 1, vederlagskrav('k1', [V, varsel('v4', '34.4', henv('b1', 1), 'graving')], [regning('P1', ['v4'])]));
const avslag = bhSvarer('b2', 5, fristsvar('s1', 'k1', post('T1', [], dgr(0))));

// ── Forholdet ──
const V0 = varsel('v0', '32.2', henv('b1', 1));
const P = tePaaberoper('b1', 1, paalegg('k0', 1, [V0]));
const forholdet = (id: string, dag: number, r: 'godkjent' | 'avslaatt' | 'frafalt', sent = false, krav = 'k0') =>
  bhSvarer(`b-${id}`, dag, forholdssvar(id, krav, r, sent ? forholdetForSent : undefined));
const nyVersjon = (dag: number) => tePaaberoper('b-k02', dag, paalegg('k02', 1, [V0], { erstatter: 'k0' }));
const nyPaaberopelse = (dag: number) => tePaaberoper('b-k02', dag, paalegg('k02', 1, [V0]));
const ordre = sier('eo', 'BH', 20, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' });

const su = (id: string, utfallet: string, spor: NonNullable<Rad['spor']>, ...hendelser: Hendelse[]): Rad => ({ id, utfallet, spor, hendelser });

export const SU: Rad[] = [
  su('SU-01', 'ubesvart', 'vederlag', K),
  su('SU-02', 'ubesvart', 'vederlag', sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b0', 1)) }), sier('b00', 'BH', 2, { id: 'u', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }),
    teKrever('b1', 3, vederlagskrav('k1', [varsel('v1', '34.1.2', henv('b0', 1))], [p('P1', 100, [])]))),
  su('SU-03', 'sammenfall: 100', 'vederlag', K, svar('s1', 5, 100)),
  su('SU-04', 'sammenfall: regningsarbeid', 'vederlag', regn, bhSvarer('b2', 5, hele(vederlagssvar('s1', 'k1', post('P1', [], paaForm('regningsarbeid'), { merknader: [{ varsel: 'v4', mener: 'for_sent' }] }))))),
  su('SU-05', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 100, 0)),
  su('SU-06', 'sammenfall: 0', 'vederlag', K, svar('s1', 5, 100, 0), godtar(6, 's1', omKronene(gir('P1', kr(100), kr(0), '34.1.2')))),
  su('SU-07', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 60)),
  su('SU-08', 'sammenfall: 60', 'vederlag', K, svar('s1', 5, 60), godtar(6, 's1', E60)),
  su('SU-08a', 'sammenfall: 0', 'frist', F, bhSvarer('b2', 5, ikkeHindret(fristsvar('s1', 'k1', post('T1', [], dgr(100))))), godtar(6, 's1', omDagene(gir('T1', dgr(100), dgr(0))))),
  su('SU-09', 'sammenfall: 40', 'vederlag', teKrever('b1', 1, vederlagskrav('k1', [varsel('v1', '34.1.3', henv('b1', 1), 'fasaden')], [p('P1', 100, ['v1'], { saerskilt: 'produktivitet' })])), svar('s1', 5, 60, 40), godtar(6, 's1', omKronene(gir('P1', kr(100), kr(40), 'v1')))),
  su('SU-10', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 60), godtar(6, 's1', E60), HELE),
  su('SU-11', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 60), godtar(6, 's1', E60), svar('s2', 7, 50)),
  su('SU-12', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 60), godtar(6, 's1', E60), svar('s2', 7, 60)),
  su('SU-13', 'sammenfall: 100', 'vederlag', K, svar('s1', 5, 100), svar('s2', 7, 100)),
  { ...su('SU-14', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 60), svar('s2', 7, 50), godtar(8, 's1', E60)), avvises: true },
  { ...su('SU-15', 'ubesvart', 'vederlag', K, svar('s1', 5, 60), igjen('k2', 6, 'k1'), godtar(8, 's1', E60)), avvises: true },
  su('SU-16', 'ubesvart', 'vederlag', K, svar('s1', 5, 100), igjen('k2', 6, 'k1')),
  su('SU-17', 'ubesvart', 'vederlag', K, svar('s1', 5, 100), igjen('k2', 6, 'k1', [p('P1', 100, []), p('P2', 30, [])])),
  su('SU-17a', 'sammenfall: 100', 'vederlag', K, svar('s1', 5, 60), godtar(6, 's1', E60), igjen('k2', 7, 'k1'), svar('s2', 8, 100, undefined, 'k2')),
  su('SU-18', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 100, 0), dokument('e1', 'TE', 6, 1, [varslet('TE', 'v2', { hjemmel: '34.1.2' })]), viserTil('b3', 6, varsel('v2', '34.1.2', henv('e1', 1)))),
  su('SU-19', 'sammenfall: 100', 'vederlag', K, svar('s1', 5, 100, 0), svar('s2', 7, 100)),
  su('SU-20', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 60), dokument('e1', 'TE', 7, 6, [sa('TE', 'godtakelse', { spor: 'vederlag' }), sa('TE', 'trekk', { spor: 'vederlag' })])),
  su('SU-21', 'sammenfall: 100', 'vederlag', K, svar('s1', 5, 100), ordre),
  { ...su('SU-21a', 'ikke sammenfall', 'vederlag', K, svar('s1', 5, 100, 0), sier('eo', 'BH', 20, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'vederlag', gjelder: ['P1'], oppgjoersform: 'tilbud', beloep: 60 })), merknad: 'Frafallet for de 60 følger av posten.' },
  { ...su('SU-22', 'sammenfall: 100', 'vederlag', K, svar('s1', 5, 100), godtar(6, 's1', omKronene(gir('P1', kr(100), kr(100))))), avvises: true },
  su('SU-23', 'ikke noe krav', 'vederlag', K, svar('s1', 5, 100), teTrekker('b3', 7, 'k1', bortfalt('k1'))),
  { ...su('SU-24', 'ikke noe krav', 'frist', F, avslag, teTrekker('b3', 7, 'k1', bortfalt('k1'))), merknad: 'Forseringssaken er ikke med i formatet.' },
  { ...su('SU-25', 'sammenfall: 0', 'frist', F, avslag, godtar(7, 's1', omDagene(gir('T1', dgr(100), dgr(0))))), merknad: 'Som SU-24.' },
  su('SU-31', 'ubesvart', 'forhold', P),
  su('SU-32', 'godkjent', 'forhold', P, forholdet('s0', 5, 'godkjent')),
  su('SU-33', 'ikke avklart', 'forhold', P, forholdet('s0', 5, 'godkjent', true)),
  su('SU-34', 'tapt', 'forhold', P, forholdet('s0', 5, 'godkjent', true), godtar(6, 's0', forholdetTapt())),
  su('SU-35', 'ikke avklart', 'forhold', P, forholdet('s0', 5, 'avslaatt')),
  su('SU-36', 'avsluttet', 'forhold', P, forholdet('s0', 5, 'avslaatt', true), godtar(6, 's0', avslutter())),
  su('SU-36a', 'avsluttet', 'forhold', P, forholdet('s0', 5, 'avslaatt'), godtar(6, 's0', avslutter())),
  su('SU-37', 'avsluttet', 'forhold', P, forholdet('s0', 5, 'avslaatt'), nyVersjon(6), godtar(7, 's0', avslutter())),
  su('SU-38', 'frafalt', 'forhold', P, forholdet('s0', 5, 'frafalt')),
  { ...su('SU-39', 'avsluttet', 'forhold', P, forholdet('s0', 5, 'avslaatt'), godtar(6, 's0', avslutter()), forholdet('s2', 8, 'godkjent')), avvises: true },
  { id: 'SU-39a', hendelser: [], merknad: 'Utgått i tabellen.' },
  su('SU-40', 'trukket', 'forhold', P, forholdet('s0', 5, 'godkjent'), teTrekker('b3', 7, 'k0', avslutter())),
  { ...su('SU-41', 'godkjent', 'forhold', P, forholdet('s0', 5, 'godkjent'), ordre, teTrekker('b3', 21, 'k0', avslutter())), avvises: true },
  su('SU-42', 'trukket', 'forhold', P, forholdet('s0', 5, 'godkjent'), teTrekker('b3', 7, 'k0', avslutter())),
  { ...su('SU-43', 'trukket', 'forhold', P, forholdet('s0', 5, 'frafalt'), teTrekker('b3', 7, 'k0', avslutter()), nyPaaberopelse(8)), avvises: true, merknad: 'Den nye saken står i N40.' },
  su('SU-44', 'frafalt', 'forhold', P, forholdet('s0', 5, 'frafalt'), nyVersjon(8)),
  su('SU-45', 'ikke avklart', 'forhold', P, forholdet('s0', 5, 'godkjent'), forholdet('s2', 7, 'avslaatt')),
  su('SU-46', 'ikke avklart', 'forhold', P, forholdet('s0', 5, 'godkjent', true), dokument('e1', 'TE', 6, 1, [varslet('TE', 'v1', { hjemmel: '32.2' })]), bytter('b3', 6, ['k0'], 'v0', varsel('v1', '32.2', henv('e1', 1)))),
  su('SU-46a', 'godkjent', 'forhold', sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v0', '32.2', henv('b0', 1)) }), sier('b0b', 'TE', 3, { art: 'varsel', ...varsel('v1', '32.2', henv('b0b', 3)) }),
    tePaaberoper('b1', 4, paalegg('k0', 1, [varsel('v0', '32.2', henv('b0', 1)), varsel('v1', '32.2', henv('b0b', 3))])), forholdet('s0', 5, 'godkjent')),
  { ...su('SU-47', 'avsluttet', 'forhold', P, forholdet('s0', 5, 'avslaatt'), godtar(6, 's0', avslutter()), teTrekker('b3', 8, 'k0', avslutter())), avvises: true },
  { ...su('SU-48', 'avsluttet', 'forhold', P, forholdet('s0', 5, 'avslaatt'), godtar(6, 's0', avslutter()), dokument('e1', 'TE', 7, 1, [varslet('TE', 'v1', { hjemmel: '33.4' })]), innlegg('i1', 'BH', 7, 'k0'), sier('b4', 'TE', 8, { art: 'varsel', ...varsel('v1', '33.4', henv('b4', 8)) })), avvises: true },
  { id: 'SU-49', hendelser: [P], merknad: 'Den nye saken og henvisningene står i N48.' },
  { id: 'SU-50', hendelser: [P], merknad: 'Byggherren viser til forespørselen i den gamle saken i N49. I N49b har totalentreprenøren svart der.' },
  { id: 'SU-50a', hendelser: [P], merknad: 'Forespørselen i en åpen sak står i N53 og N53c.' },
  { id: 'SU-50b', hendelser: [P], merknad: 'Forespørselen tas imot etter at dagene er krevd i saken (N72 og D-7), og i en annen (N53d).' },
  { id: 'SU-50c', hendelser: [P], merknad: 'Endringsordren på papir for en avsluttet sak står i N54.' },
  { id: 'SU-50d', hendelser: [P], merknad: 'Forespørselen står i N71. Når den ble levert, står på leveringen av brevet.' },
  { id: 'SU-50e', hendelser: [P], merknad: 'Kravet etter forespørselen vises i D-8, og i en annen sak i N74.' },
  { id: 'SU-50f', hendelser: [P], merknad: 'Det nye varselet etter kravet står i D-3 og N73, og svaret på det i D-3-svaret.' },
  ...(['SU-51', 'SU-52', 'SU-53'] as const).map((id): Rad => ({ id, hendelser: [
    teKrever('b1', 1, paalegg('k0', 1, [V0]), vederlagskrav('k1', [], [p('P1', 100, [])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', id === 'SU-51' || id === 'SU-53' ? 'avslaatt' : 'godkjent'), hele(vederlagssvar('s1', 'k1', post('P1', [], kr(100))))),
    ...(id === 'SU-53' ? [godtar(6, 's0', avslutter('k1'))] : []),
  ], merknad: 'Om sammenfallet er betinget, regnes av de samme svarene.' })),
  // Dagene er godkjent 5.10 og ført i endringsordren 8.10. Fristen og fullmakten regnes i formatkontroll.ts.
  { id: 'SU-54', hendelser: [
    teKrever('b1', 1, paalegg('k0', 1, [V0]), fristkrav('k1', [varsel('v1', '33.4', henv('b1', 1)), varsel('v2', '33.6.1', henv('b1', 1))], [frist('T1', 10, ['v2'])])),
    bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'godkjent'), hele(fristsvar('s1', 'k1', post('T1', [], dgr(10))))),
    sier('eo', 'BH', 8, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: ['T1'], frister: [{ navn: 'T1', dager: 10 }] }),
  ] },
];

// ── Svaret på en kravpost ──
type Vposter = M<Vederlagspostsvar>;
type Fposter = M<Fristpostsvar>;
const har = (hjemmel: Exclude<Varsel['hjemmel'], '33.6.2'>, id: string, gjelder?: string) => varsel(id, hjemmel, henv('b1', 1), gjelder);
const v5 = har('34.1.2', 'v5');
const v6 = har('34.1.3', 'v6', 'fasaden');
const v7 = har('34.3.3', 'v7', 'stein');
const v8 = har('34.4', 'v8', 'graving');
const v2 = har('33.4', 'v2');
const v3 = har('33.6.1', 'v3');
const FORESP: Hendelse[] = [
  sier('b0', 'TE', 1, { art: 'varsel', ...varsel('v2', '33.4', henv('b0', 1)) }),
  sier('bf', 'BH', 2, spoer('f1')),
];
const v2f = varsel('v2', '33.4', henv('b0', 1));
/** Begrunnelsen for at dagene ikke kan beregnes ennå. */
const BEGRUNNET = sier('bb', 'TE', 3, begrunnelsen('v4b', henv('bf', 2, 'f1')));
/** Kravet svarer på forespørselen. */
const SVARER = { svarer_paa: [henv('bf', 2, 'f1')] as M<Henvisning> };
const v3f = varsel('v3f', '33.6.1', henv('b1', 3));
const v6b = har('34.1.3', 'v6b', 'armeringen');
/** 10 dager i en endringsordre. Den står i EO-saken. */
const FRIST_I_EO = sier('eo', 'BH', 1, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'eo-p1', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'T1', dager: 10 }] });
const prod = { saerskilt: 'produktivitet' } as const;

/** Utfallet er sammenfallet hvis svaret godtas, altså det første leddet for hver post. */
const vrad = (id: string, utfallet: string, varsler: Varsel[], poster: M<Vederlagspost>, ...svarene: Vposter): Rad => ({
  id, utfallet, spor: 'vederlag',
  hendelser: [teKrever('b1', 1, vederlagskrav('k1', varsler, poster)), bhSvarer('b2', 9, vederlagssvar('s1', 'k1', ...svarene))],
});
const frad = (id: string, utfallet: string, varsler: M<Varsel>, poster: M<Fristpost>, ...svarene: Fposter): Rad => {
  // Varselet i brevet b0 er det byggherren spurte etter. I to av radene svarte totalentreprenøren med en begrunnelse uten dager.
  const spurt = varsler.includes(v2f);
  const begrunnet = id === 'RS-09' || id === 'RS-29';
  const krav = fristkrav('k1', varsler, poster, spurt && !begrunnet ? SVARER : {});
  return { id, utfallet, spor: 'frist', hendelser: [...(spurt ? FORESP : []), ...(begrunnet ? [BEGRUNNET] : []), teKrever('b1', begrunnet ? 4 : spurt ? 3 : 1, krav), bhSvarer('b2', 9, fristsvar('s1', 'k1', ...svarene))] };
};
/** Svaret i raden godkjenner hele kravet. */
const helt = (r: Rad): Rad => ({ ...r, hendelser: r.hendelser.map((h) => (h.type === 'brev' && h.svar ? { ...h, svar: h.svar.map((s) => (s.spor === 'forhold' ? s : hele(s))) as M<Svar> } : h)) });
/** Byggherren mener at fremdriften ikke ble hindret. */
const uhindret = (r: Rad): Rad => ({ ...r, hendelser: r.hendelser.map((h) => (h.type === 'brev' && h.svar ? { ...h, svar: h.svar.map((s) => (s.spor === 'frist' ? ikkeHindret(s) : s)) as M<Svar> } : h)) });
const medFoer = (h: Hendelse, r: Rad): Rad => ({ ...r, hendelser: [h, ...r.hendelser] });
/** Forespørselen om stein er besvart med `tidligere` dager. Innsigelsen etter 33.6.1 gjelder et krav på `dager` (RS-14 og RS-15). */
const senere = (id: string, utfallet: string, tidligere: number, dager: number, a: number): Rad => ({ id, utfallet, spor: 'frist', hendelser: [
  ...FORESP,
  teKrever('b1', 3, fristkrav('k1', [v2f, v3f], [frist('T1', tidligere, ['v3f'])], SVARER)),
  ...(dager === tidligere ? [] : [teKrever('b3', 7, fristkrav('k2', [v2f, varsel('v3', '33.6.1', henv('b3', 7))], [frist('T1', dager, ['v3'])], { erstatter: 'k1' }))]),
  bhSvarer('b4', 9, fristsvar('s1', dager === tidligere ? 'k1' : 'k2', post('T1', [kravetForSent(dgr(a))], dgr(dager)))),
] });
const utgaatt = (...ider: string[]): Rad[] => ider.map((id) => ({ id, hendelser: [], merknad: 'Utgått i tabellen.' }));

export const RS: Rad[] = [
  helt(frad('RS-01', '14', [v2, v3], [frist('T1', 14, ['v3'])], post('T1', [], dgr(14)))),
  vrad('RS-02', '60', [v5], [p('P1', 100, [])], post('P1', [], kr(60))),
  vrad('RS-03', '0', [v5], [p('P1', 100, [])], post('P1', [forSentEtter('34.1.2', kr(0))], kr(100))),
  vrad('RS-04', '40', [v6], [p('P1', 100, ['v6'], prod)], post('P1', [forSent('v6')], kr(100), { begrenset: kr(40) })),
  frad('RS-05', '0', [v2, v3], [frist('T1', 14, ['v3'])], post('T1', [forSentEtter('33.4', dgr(0)), kravetForSent(dgr(6))], dgr(14))),
  vrad('RS-06', 'enhetspriser, justert, begrenset av v6 og v7', [v6, v7], [justert('P1', 100, ['v6', 'v7'], prod)], post('P1', [forSent('v6'), forSent('v7')], justeres())),
  frad('RS-07', '0', [v2f, v3f], [frist('T1', 14, ['v3f'])], post('T1', [forSentEtter('33.4', dgr(0)), svarForSent(dgr(0), spurtI('bf', 2, 'f1'))], dgr(14))),
  vrad('RS-08', 'tapt', [v5, v6, v7], [justert('P1', 100, ['v6', 'v7'], prod)], post('P1', [ikkeSkrevet('34.1.2'), forSent('v6'), forSent('v7')], justeres())),
  frad('RS-09', '0', [v2f, varsel('v3', '33.6.1', henv('b1', 4))], [frist('T1', 14, ['v3'])], post('T1', [forSentEtter('33.4', dgr(0)), svarForSent(dgr(0), spurtI('bf', 2, 'f1')), kravetForSent(dgr(6))], dgr(14))),
  frad('RS-10', '0', [v2, v3], [frist('T1', 14, ['v3'])], post('T1', [forSentEtter('33.4', dgr(0))], dgr(0))),
  frad('RS-11', '10', [v2, v3], [frist('T1', 14, ['v3'])], post('T1', [kravetForSent(dgr(10))], dgr(10))),
  { ...vrad('RS-12', '60', [v6], [p('P1', 100, ['v6'], prod)], post('P1', [forSent('v6')], kr(40), { begrenset: kr(60) })), avvises: true },
  { ...vrad('RS-13', '120', [v5], [p('P1', 100, [])], post('P1', [], kr(120))), avvises: true },
  senere('RS-14', '4', 10, 14, 4),
  senere('RS-15', '4', 10, 10, 4),
  { id: 'RS-15a', utfallet: '6', spor: 'frist', hendelser: [
    dokument('e1', 'BH', 2, 1, [sa('BH', 'foresporsel', { spor: 'frist' })]),
    teKrever('b1', 5, fristkrav('k1', [varsel('v2', '33.4', henv('b1', 5)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 10, ['v3'])], { svarer_paa: [henv('e1', 1)] })),
    bhSvarer('b2', 9, fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(6))], dgr(10)))),
  ] },
  { id: 'RS-15b', utfallet: '6', spor: 'frist', hendelser: [
    ...FORESP,
    sier('bb', 'TE', 3, begrunnelsen('v4', henv('bf', 2, 'f1'))),
    teKrever('b1', 7, fristkrav('k1', [v2f, varsel('v3', '33.6.1', henv('b1', 7))], [frist('T1', 10, ['v3'])])),
    bhSvarer('b2', 9, fristsvar('s1', 'k1', post('T1', [kravetForSent(dgr(6))], dgr(10)))),
  ] },
  ...utgaatt('RS-16', 'RS-16a', 'RS-16b', 'RS-35', 'RS-38', 'RS-39'),
  vrad('RS-17', 'enhetspriser, justert, begrenset av v7', [v7, varsel('v7b', '34.3.3', henv('b1', 1), 'vinterarbeid')], [justert('P1', 100, ['v7', 'v7b'])], post('P1', [forSent('v7')], justeres())),
  vrad('RS-18', '0 + 0', [v5], [p('P1', 100, []), p('P2', 50, [])], post('P1', [forSentEtter('34.1.2', kr(0))], kr(100)), post('P2', [forSentEtter('34.1.2', kr(0))], kr(50))),
  vrad('RS-19', '0 + 50', [v5], [p('P1', 100, []), p('P2', 50, [])], post('P1', [forSentEtter('34.1.2', kr(0))], kr(100)), post('P2', [gjelderIkke('34.1.2')], kr(50))),
  medFoer(dokument('e1', 'TE', 1, 1, [varslet('TE', 've', { hjemmel: '34.1.2' })]), vrad('RS-19a', '100', [varsel('ve', '34.1.2', henv('e1', 1)), v5], [p('P1', 150, [])], post('P1', [forSentEtter('34.1.2', kr(100))], kr(150)))),
  helt(vrad('RS-20', 'regningsarbeid', [v5, v8], [regning('P1', ['v8'], 90)], post('P1', [], paaForm('regningsarbeid'), { merknader: [{ varsel: 'v8', mener: 'for_sent' }] }))),
  vrad('RS-21', 'tapt', [v5, v8], [regning('P1', ['v8'])], post('P1', [ikkeSkrevet('34.1.2')], paaForm('regningsarbeid'))),
  vrad('RS-22', 'regningsarbeid, begrenset av v6', [v6, v8], [regning('P1', ['v6', 'v8'])], post('P1', [forSent('v6')], paaForm('regningsarbeid'))),
  vrad('RS-23', 'enhetspriser, justert, begrenset av v7', [v7], [justert('P1', 100, ['v7'])], post('P1', [forSent('v7')], justeres())),
  { id: 'RS-24', utfallet: 'tapt', spor: 'forhold', hendelser: [P, forholdet('s0', 5, 'godkjent', true), godtar(6, 's0', forholdetTapt())] },
  { id: 'RS-25', hendelser: [], merknad: 'Utgått i tabellen.' },
  frad('RS-26', '0 + 5', [v2, v3], [frist('Overtakelse', 14, ['v3']), frist('Delfrist', 5, ['v3'])],
    post('Overtakelse', [forSentEtter('33.4', dgr(0)), kravetForSent(dgr(6))], dgr(14)), post('Delfrist', [gjelderIkke('33.4')], dgr(5))),
  uhindret(frad('RS-27', '0', [v2, v3], [frist('T1', 14, ['v3'])], post('T1', [kravetForSent(dgr(6))], dgr(14)))),
  vrad('RS-28', 'enhetspriser, begrenset av v6', [v6], [enhetspriser('P1', ['v6'])], post('P1', [forSent('v6')], paaForm('enhetspriser'))),
  uhindret(frad('RS-29', '0', [v2f, varsel('v3', '33.6.1', henv('b1', 4))], [frist('T1', 14, ['v3'])], post('T1', [forSentEtter('33.4', dgr(0)), svarForSent(dgr(0), spurtI('bf', 2, 'f1')), kravetForSent(dgr(6))], dgr(14)))),
  uhindret(frad('RS-30', '0', [v2, v3], [frist('T1', 14, ['v3'])], post('T1', [], dgr(14)))),
  medFoer(FRIST_I_EO, frad('RS-32', '0', [v2, v3], [frist('T1', 15, ['v3'], { bestrider: ['eo-p1'] })], post('T1', [forSentEtter('33.4', dgr(0))], dgr(12)))),
  frad('RS-33', '8', [v2f, varsel('v3', '33.6.1', henv('b1', 3))], [frist('T1', 14, ['v3'])],
    post('T1', [svarForSent(dgr(8), spurtI('bf', 2, 'f1'))], dgr(14))),
  frad('RS-34', '9', [v2f, varsel('v3', '33.6.1', henv('b1', 3))], [frist('T1', 14, ['v3'])],
    post('T1', [kravetForSent(dgr(9))], dgr(14))),
  uhindret(frad('RS-40', '0', [v2f, v3f], [frist('T1', 14, ['v3f'])],
    post('T1', [svarForSent(dgr(0), spurtI('bf', 2, 'f1'))], dgr(14)))),
  medFoer(sier('eo', 'BH', 1, { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x' }, { id: 'eo-p1', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'T1', dager: 5 }] }, { id: 'eo-p2', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'T1', dager: 7 }] }),
    helt(frad('RS-41', '14', [v2, v3], [frist('T1', 14, ['v3'], { bestrider: ['eo-p1', 'eo-p2'] })], post('T1', [], dgr(14))))),
  vrad('RS-42', 'enhetspriser, justert, begrenset av v6 og v7', [v6, v7], [justert('P1', 1100, ['v6', 'v7'], prod)], post('P1', [forSent('v6'), forSent('v7')], justeres())),
  frad('RS-43', '5', [v2f, v3f], [frist('T1', 11, ['v3f'])],
    post('T1', [svarForSent(dgr(5), spurtI('bf', 2, 'f1'))], dgr(11))),
  vrad('RS-36', '0 + 80', [v6, v6b], [p('P1', 120, ['v6'], prod), p('P2', 80, ['v6b'], prod)], post('P1', [], kr(0)), post('P2', [], kr(80))),
  vrad('RS-37', '40 + 80', [v6, v6b], [p('P1', 120, ['v6'], prod), p('P2', 80, ['v6b'], prod)], post('P1', [forSent('v6')], kr(120), { begrenset: kr(40) }), post('P2', [], kr(80))),
  { id: 'RS-44', utfallet: '0', spor: 'frist', hendelser: [
    ...FORESP, sier('b2v', 'TE', 3, { art: 'varsel', ...varsel('v2c', '33.4', henv('b2v', 3)) }),
    teKrever('b1', 5, fristkrav('k1', [v2f, varsel('v2c', '33.4', henv('b2v', 3)), varsel('v3', '33.6.1', henv('b1', 5))], [frist('T1', 14, ['v3'])])),
    bhSvarer('b2', 9, fristsvar('s1', 'k1', post('T1', [ikkeBesvart(dgr(0), spurtI('bf', 2, 'f1'))], dgr(14)))),
  ] },
  frad('RS-47', '0', [v2f, v3f], [frist('T1', 11, ['v3f'])], post('T1', [manglerEtter('33.4', dgr(0)), svarForSent(dgr(6), spurtI('bf', 2, 'f1'))], dgr(11))),
  vrad('RS-48', '50', [v5], [p('P1', 150, [])], post('P1', [forSentEtter('34.1.2', kr(50))], kr(150))),
  vrad('RS-49', 'enhetspriser, står igjen: Fasaden', [v5, v7], [justert('P1', 100, ['v7'])], post('P1', [forSentEtter('34.1.2', { staar_igjen: 'Fasaden' })], paaForm('enhetspriser'))),
  frad('RS-50', '11', [v2, v3], [frist('T1', 15, ['v3'])], post('T1', [manglerEtter('33.4', dgr(11))], dgr(15))),
  vrad('RS-51', '40 + 0', [v5, v6, v6b], [p('P1', 120, ['v6'], prod), p('P2', 80, ['v6b'], prod)],
    post('P1', [gjelderIkke('34.1.2'), forSent('v6')], kr(120), { begrenset: kr(40) }), post('P2', [forSentEtter('34.1.2', kr(0))], kr(80))),
  medFoer(FRIST_I_EO, frad('RS-52', '13', [v2, v3], [frist('T1', 15, ['v3'], { bestrider: ['eo-p1'] })], post('T1', [kravetForSent(dgr(13))], dgr(15)))),
  vrad('RS-53', 'regningsarbeid', [v7], [justert('P1', 100, ['v7'])], post('P1', [], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: paaForm('enhetspriser') })),
  vrad('RS-54', 'regningsarbeid, begrenset av v6', [v6, v7], [justert('P1', 100, ['v6', 'v7'], prod)], post('P1', [forSent('v6')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: paaForm('enhetspriser') })),
  vrad('RS-55', 'enhetspriser, begrenset av v6', [v6, v7], [justert('P1', 100, ['v6', 'v7'], prod)], post('P1', [forSent('v6')], paaForm('enhetspriser'))),
  vrad('RS-56', 'regningsarbeid, står igjen: Fasaden', [v5, v8], [regning('P1', ['v8'])], post('P1', [forSentEtter('34.1.2', { staar_igjen: 'Fasaden' })], paaForm('regningsarbeid'))),
  vrad('RS-57', '120', [v6, v6b], [p('P1', 200, ['v6', 'v6b'], prod)], post('P1', [forSent('v6')], kr(200), { begrenset: kr(120) })),
  frad('RS-58', '8', [v2f, v3f], [frist('T1', 14, ['v3f'])], post('T1', [ikkeBesvart(dgr(8), spurtI('bf', 2, 'f1'))], dgr(12))),
  vrad('RS-59', '0', [v6, v6b], [p('P1', 200, ['v6', 'v6b'], prod)], post('P1', [], kr(0))),
  vrad('RS-60', 'venter på tilbud', [v7], [justert('P1', 440, ['v7'])], post('P1', [forSent('v7')], paaForm('enhetspriser'), { krever_tilbud: {} })),
  vrad('RS-61', 'venter på tilbud', [v7], [justert('P1', 440, ['v7'])], post('P1', [forSent('v7')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: justeres(), krever_tilbud: {} })),
  vrad('RS-62', 'oppgjørsformen avslått', [v7], [justert('P1', 440, ['v7'])], post('P1', [forSent('v7')], FORMEN_AVSLAATT, { hvis_kravets_oppgjoersform: justeres() })),
  vrad('RS-45', 'enhetspriser', [v7], [justert('P1', 100, ['v7'])], post('P1', [forSent('v7')], paaForm('enhetspriser'))),
  vrad('RS-46', 'tapt', [v5, v6, v7], [justert('P1', 100, ['v6', 'v7'], prod)],
    post('P1', [ikkeSkrevet('34.1.2'), forSent('v6'), forSent('v7')], paaForm('enhetspriser'))),
  vrad('RS-31', 'regningsarbeid', [v7], [justert('P1', 100, ['v7'])], post('P1', [forSent('v7')], paaForm('regningsarbeid'), { hvis_kravets_oppgjoersform: justeres() })),
];

// ── Stegene mellom partene ──
const steg = (id: string, ...hendelser: Hendelse[]): Rad => ({ id, hendelser });
export const GP: Rad[] = [
  steg('GP-01', sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1)) })),
  steg('GP-02', K),
  steg('GP-03', sier('b1', 'TE', 1, { art: 'varsel', ...varsel('v1', '34.1.2', henv('b1', 1)) }), sier('b2', 'BH', 2, { id: 'u2', art: 'svar_paa_varsel', varsel: 'v1', mener: 'for_sent' }), sier('b3', 'BH', 3, { id: 'u3', art: 'svar_paa_varsel', varsel: 'v1' })),
  steg('GP-04', K, svar('s1', 5, 60)),
  steg('GP-05', K, svar('s1', 5, 100)),
  steg('GP-06', K, svar('s1', 5, 60), godtar(6, 's1', E60)),
  steg('GP-07', K, svar('s1', 5, 60), svar('s2', 7, 50)),
  steg('GP-08', K, svar('s1', 5, 60), igjen('k2', 6, 'k1')),
  steg('GP-09', K, svar('s1', 5, 100), svar('s2', 7, 50)),
  steg('GP-10', K, teTrekker('b3', 7, 'k1', bortfalt('k1'))),
  steg('GP-11', K, papirordre('eo', 12, 9, { id: 'o', art: 'endringsordre', omfatter: ['sak-1'], beskrivelse: 'x' }, { id: 'o1', art: 'post', spor: 'frist', gjelder: [], frister: [{ navn: 'Overtakelse', dager: 15 }] })),
  steg('GP-21', P),
  steg('GP-22', P, forholdet('s0', 5, 'godkjent')),
  steg('GP-23', P, forholdet('s0', 5, 'avslaatt', true)),
  steg('GP-23a', P, forholdet('s0', 5, 'godkjent', true)),
  steg('GP-24', P, forholdet('s0', 5, 'frafalt')),
  steg('GP-25', P, forholdet('s0', 5, 'avslaatt'), forholdet('s2', 7, 'godkjent')),
  steg('GP-26', P, nyVersjon(6)),
  steg('GP-27', P, forholdet('s0', 5, 'avslaatt', true), godtar(6, 's0', avslutter())),
  steg('GP-27a', P, forholdet('s0', 5, 'godkjent', true), godtar(6, 's0', forholdetTapt())),
  steg('GP-28', tePaaberoper('b1', 1, svikt('k0', 1)), teTrekker('b3', 7, 'k0', avslutter())),
  { ...steg('GP-29', P, teTrekker('b3', 7, 'k0', avslutter())), merknad: 'Den nye saken står i N40, N48 og N49.' },
  { ...steg('GP-30', P, forholdet('s0', 5, 'avslaatt'), godtar(6, 's0', avslutter()), forholdet('s2', 8, 'frafalt')), avvises: true },
  { id: 'GP-31', hendelser: [], merknad: 'Utgått i tabellen.' },
];

// ── Når totalentreprenøren kan velge forsering. Kravet er 14 dager, og `utfallet` er dagene de kan forsere for ──
const KRAV14 = teKrever('b1', 1, paalegg('k0', 1, [V0]), fristkrav('k1', [varsel('v2', '33.4', henv('b1', 1)), varsel('v3', '33.6.1', henv('b1', 1))], [frist('T1', 14, ['v3'])]));
const vf = (id: string, utfallet: string, forhold: Hendelse, dager: Fristpostsvar, ...etter: Hendelse[]): Rad =>
  ({ id, utfallet, hendelser: [KRAV14, forhold, bhSvarer('b3', 6, fristsvar('s1', 'k1', dager)), ...etter] });
const avslaar = forholdet('s0', 5, 'avslaatt');
const tretten = post('T1', [], dgr(13));
const godtarDagene = (dager: number, ...i: string[]) => godtar(7, 's1', betinget(omDagene(i.length ? gir('T1', dgr(14), dgr(dager), ...i) : gir('T1', dgr(14), dgr(dager)))));
const ti = godtar(7, 's1', omDagene(gir('T1', dgr(14), dgr(10))));
export const VF: Rad[] = [
  vf('VF-01', '14', avslaar, tretten),
  vf('VF-02', '13', avslaar, tretten, godtarDagene(13)),
  helt(vf('VF-03', '14', avslaar, post('T1', [], dgr(14)))),
  vf('VF-04', '0', avslaar, post('T1', [forSentEtter('33.4', dgr(0))], dgr(13)), godtarDagene(0, '33.4')),
  vf('VF-05', '0', avslaar, tretten, godtarDagene(13), godtar(8, 's0', avslutter('k1'))),
  vf('VF-06', '13', forholdet('s0', 5, 'godkjent', true), tretten, godtarDagene(13)),
  vf('VF-07', '4', forholdet('s0', 5, 'godkjent'), post('T1', [], dgr(10))),
  vf('VF-08', '0', forholdet('s0', 5, 'godkjent'), post('T1', [], dgr(10)), ti),
];
