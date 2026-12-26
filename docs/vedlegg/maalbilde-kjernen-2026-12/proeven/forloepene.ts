/** Forløpene i maalbildet.md, kjørt i prøven. Datoene er dager i oktober. Forventningene er vedtakene. */
import assert from 'node:assert/strict';
import { arven, kanSendes, kravetViserTil, nySak, opplysningene, sakenEtter, sakenEtterOrdren, TOM_SAK, type Sak, type UtfyltBrev } from './kansendes.ts';
import type { BrevFraTe, Form, Grunn, Kravpost, Oppgjoer, Punkt, Standpunkt, Tilfeller, Varsel } from './typer.ts';
import { utfallet } from './utfall.ts';
import type { Betyr, Utfylling, Utfylt } from './utfyllingen.ts';

type FraBh = Extract<UtfyltBrev, { fra: 'BH' }>;
let nr = 0;
const hode = (dato: number) => ({ nr: ++nr, dato, datoer: [] });
const te = (dato: number, x: Partial<BrevFraTe> | ((nr: number) => Partial<BrevFraTe>)): UtfyltBrev => {
  const h = hode(dato);
  return { ...h, fra: 'TE', forholdet: null, vederlaget: null, fristen: null, varsler: [], svarerPaa: [], ...(typeof x === 'function' ? x(h.nr) : x) };
};
const bh = (dato: number, x: Partial<FraBh>): UtfyltBrev => ({
  ...hode(dato), fra: 'BH', forholdet: null, vederlaget: null, fristen: null, omVarsler: [], spoer: false, ...x,
});
const v = (punkt: Punkt, brev: number): Varsel => ({ punkt, sted: { brev }, gjelder: 0 });
/** Varselet i e-posten, dokument 1. */
const epost = (punkt: Punkt): Varsel => ({ punkt, sted: { dokument: 1 }, gjelder: 0 });
/** Datoen totalentreprenøren oppgir for e-posten. */
const datert = (dato: number) => ({ datoer: [{ nr: 1, dato }] });
const post = (navn: number, oppgjoer: Oppgjoer, varsler: Varsel[]): Kravpost => ({
  navn,
  oppgjoer,
  saerskilt: false,
  varsler,
});
const krever = (...k: Kravpost[]) => ({ krever: k, trekkerKravposter: [], viserTil: [] as Varsel[], selvVarsel: false });
const ett = <A>(ellers: A): Tilfeller<A> => ({ hvis: [], ellers });
/** Svaret slik byggherren fyller det ut. `mot` er innsigelsene mot hele kravet. */
const svar = (mot: Partial<Omit<Utfylling, 'poster'>>, ...poster: Utfylt[]): Utfylling => ({ forSent: false, svaretForSent: [], ikkeHindret: false, ...mot, poster });
const hodet = { hvisForSent: null, hvisSvaretForSent: null, berOmTilbud: false, merknad344: null };
type Mot = { hvisForSent?: Betyr; hvisSvaretForSent?: Betyr };
const dager = (godkjenner: number, mot: Mot = {}, hvis33_6_1: number | null = null): Utfylt => ({ ...hodet, ...mot, hvis33_6_1, godkjenner });
const kr = (godkjenner: number, mot: Mot = {}, mot34_1_3: Varsel[] | null = null, hvis34_1_3: number | null = null, mot34_3_3: Varsel[] | null = null, hvis34_3_3: number | null = null): Utfylt =>
  ({ ...hodet, ...mot, mot34_1_3, hvis34_1_3, mot34_3_3, hvis34_3_3, godkjenner });
const form = (godkjenner: Form | 'formenAvslaatt', mot34_1_3: Varsel[] | null, mot34_3_3: Varsel[] | null, mer: Mot & { berOmTilbud?: boolean } = {}): Utfylt => ({ ...hodet, ...mer, mot34_1_3, mot34_3_3, godkjenner, hvisKravetsForm: null });
const paaberoper = (dato: number, grunn: Grunn = 'sviktEllerAnnet') =>
  te(dato, (n) => ({
    forholdet: {
      paaberoper: {
        grunn,
        dato,
        varsler: grunn === 'sviktEllerAnnet' ? [] : [v('p32_2', n)],
      },
    },
  }));
const paa = (n: number) => [v('p33_6_1', n)];

const send = (s: Sak, ...brev: UtfyltBrev[]) =>
  brev.reduce(
    (x, b) => (
      assert(kanSendes(x, b), `brev ${b.nr} den ${b.dato}. skulle vært tatt imot`),
      sakenEtter(x, b)
    ),
    s
  );
const avvises = (s: Sak, b: UtfyltBrev) =>
  assert(!kanSendes(s, b), `brev ${b.nr} den ${b.dato}. skulle vært avvist`);
const ut = (s: Sak) => utfallet(s.stillingen, s.begynt);
const enige = (s: Sak, slag: 'vederlaget' | 'fristen') =>
  ut(s)[slag].sammenfall?.map((p) => p.oppgjoer) ?? null;
const start = () => send(TOM_SAK, paaberoper(1), bh(2, { forholdet: ett('godkjent' as const) }));

const FORLOEP: Record<string, () => void> = {
  '1 godkjenner alt etter en godtakelse': () => {
    let s = send(
      start(),
      te(3, (n) => ({ vederlaget: krever(post(1, 100, [])) })),
      bh(4, { vederlaget: svar({}, kr(60)) }),
      te(5, { vederlaget: 'godtar' }),
      bh(6, { vederlaget: svar({}, kr(100)) })
    );
    assert.equal(enige(s, 'vederlaget'), null);
    s = send(s, te(7, { vederlaget: 'godtar' }));
    assert.deepEqual(enige(s, 'vederlaget'), [100]);
  },
  '2 innsigelsen etter 32.2 godtas': () => {
    const s = send(
      TOM_SAK,
      paaberoper(1, 'paaleggFraByggherren'),
      te(2, { vederlaget: krever(post(1, 125, [])) }),
      bh(5, {
        forholdet: { hvis: [{ innsigelse: { forSent: 'p32_2' }, svar: 'avslaatt' }], ellers: 'godkjent' } as Tilfeller<Standpunkt>,
        vederlaget: svar({}, kr(100)),
      }),
      te(6, { vederlaget: 'godtar' }),
      te(7, { forholdet: 'godtarAvslaget' }),
      bh(8, { forholdet: ett('godkjent' as const) })
    );
    assert.equal(ut(s).vederlaget.krav, null);
    assert.equal(ut(s).avsluttet, false);
  },
  '3 godtakelsen på e-post': () => {
    // En e-post er ikke et `Brev`, og `etter` tar den ikke. Utfallet er det som sto.
    const s = send(
      start(),
      te(3, (n) => ({ fristen: krever(post(1, 20, paa(n))) })),
      bh(4, { fristen: svar({}, dager(10)) })
    );
    assert.equal(enige(s, 'fristen'), null);
  },
  '4 innsigelse bare for overtakelsen': () => {
    let s = send(
      start(),
      te(3, (n) => ({ fristen: krever(post(1, 14, paa(n)), post(2, 5, paa(n))) })),
      bh(4, { fristen: svar({ forSent: true }, dager(14, { hvisForSent: 0 }, 6), dager(5, { hvisForSent: 'gjelderIkke' })) })
    );
    s = send(s, te(5, { fristen: 'godtar' }));
    assert.deepEqual(enige(s, 'fristen'), [0, 5]);
  },
  '5 viser til et eldre varsel etter svaret, og godtar': () => {
    let s = send(
      start(),
      te(3, { vederlaget: krever(post(1, 100, [])) }),
      bh(4, { vederlaget: svar({ forSent: true }, kr(100, { hvisForSent: 0 })) })
    );
    const foer = ut(s);
    s = send(s, te(5, { vederlaget: { bytter: [], viserTil: [epost('p34_1_2')] }, ...datert(1) }));
    assert.deepEqual(ut(s), foer);
    assert.deepEqual(enige(send(s, te(6, { vederlaget: 'godtar' })), 'vederlaget'), [0]);
  },
  '6 krever flere dager enn i svaret på forespørselen': () => {
    let [f, k] = [0, 0];
    const spurt = send(start(), bh(3, { spoer: true }));
    f = nr;
    const s = send(
      spurt,
      te(5, (n) => ((k = n), { fristen: krever(post(1, 10, paa(n))), svarerPaa: [{ brev: f }] })),
      te(8, (n) => ({ fristen: krever(post(1, 14, [v('p33_6_1', k), v('p33_6_1', n)])) }))
    );
    // 67 B: Løsningen hindrer ikke innsigelsen, og viser når totalentreprenøren svarte og med hvor mange dager.
    send(s, bh(9, { fristen: svar({}, dager(14, {}, 8)) }));
    assert.deepEqual(opplysningene(s).map((x) => [x.spurt, x.etter]), [[3, [
      { nr: k, dato: 5, dager: [{ navn: 1, dager: 10 }], svarer: true }, { nr: k + 1, dato: 8, dager: [{ navn: 1, dager: 14 }], svarer: false },
    ]]]);
  },
  '7 byggherren angrer innsigelsen': () => {
    const s = send(
      start(),
      te(3, (n) => ({ vederlaget: krever(post(1, 100, [])) })),
      bh(5, { vederlaget: svar({ forSent: true }, kr(100, { hvisForSent: 0 })) }),
      bh(7, { vederlaget: svar({}, kr(100)) })
    );
    assert.deepEqual(enige(s, 'vederlaget'), [100]);
  },
  '8 varselet samme dag som kravet, og dagen etter': () => {
    let k = 0;
    const s = send(
      start(),
      te(4, (n) => ((k = n), { fristen: krever(post(1, 14, paa(n))) }))
    );
    const bytt = (dato: number) =>
      te(6, {
        fristen: { bytter: [{ navn: 1, foer: v('p33_6_1', k), naa: epost('p33_6_1') }], viserTil: [] },
        ...datert(dato),
      });
    send(s, bytt(4));
    avvises(s, bytt(5));
  },
  '9 varselet brukes igjen etter et trekk': () => {
    // 59 B: Saken er stengt, og varselet brukes med datoen sin i en ny sak.
    let k = 0;
    const s = send(
      start(),
      te(3, (n) => ((k = n), { varsler: [{ punkt: 'p33_4', gjelder: 0 }] })),
      te(6, { forholdet: 'trekker' })
    );
    assert.deepEqual([ut(s).avsluttet, ut(s).stengt], [true, true]);
    avvises(s, paaberoper(8));
    send(
      nySak(arven(s)),
      paaberoper(8),
      te(9, (n) => ({ fristen: { ...krever(post(1, 14, paa(n))), viserTil: [v('p33_4', k)] } }))
    );
  },
  '10 endringsordren gir andre dager enn sammenfallet': () => {
    const s = send(
      start(),
      te(3, (n) => ({ fristen: krever(post(1, 20, paa(n))) })),
      bh(4, { fristen: svar({}, dager(20)) })
    );
    assert.deepEqual([enige(s, 'fristen'), ut(s).forlengelsen], [[20], []]);
    const etter = sakenEtterOrdren(s, { paaPapir: false, fristen: [{ navn: 1, dager: 15 }] });
    assert.deepEqual(ut(etter).forlengelsen, [{ navn: 1, dager: 15 }]);
    avvises(etter, te(10, { fristen: 'trekker' }));
  },
  '11 et varsel dekker to hindringer, og et nytt varsel etter svaret endrer ingenting (76 D)': () => {
    let k = 0;
    let s = send(
      start(),
      te(3, (n) => ((k = n), { varsler: [{ punkt: 'p33_4', gjelder: 0 }] })),
      te(20, (n) => ({ fristen: krever(post(1, 11, paa(n))) })),
      bh(25, { fristen: svar({ forSent: true }, dager(11, { hvisForSent: 5 })) })
    );
    assert.deepEqual(kravetViserTil(s).fristen, [{ varsel: v('p33_4', k), dato: 3 }]);
    const foer = [ut(s), kravetViserTil(s)];
    s = send(s, te(27, { varsler: [{ punkt: 'p33_4', gjelder: 0 }] }));
    assert.deepEqual([ut(s), kravetViserTil(s)], foer);
    assert.deepEqual(enige(send(s, te(28, { fristen: 'godtar' })), 'fristen'), [5]);
  },
  '12 innsigelsen etter 33.6.2 trenger en forespørsel i et brev (71 B)': () => {
    const krav = te(15, (n) => ({ fristen: krever(post(1, 8, paa(n))) }));
    const forSent = (f: number) => bh(28, { fristen: svar({ svaretForSent: [{ brev: f }] }, dager(8, { hvisSvaretForSent: 0 })) });
    const spurt = send(start(), bh(10, { spoer: true }));
    // Totalentreprenøren sier ikke at kravet svarer på forespørselen. Byggherren kan likevel si at det kom for sent.
    assert.deepEqual(enige(send(send(spurt, krav), forSent(nr), te(29, { fristen: 'godtar' })), 'fristen'), [0]);
    avvises(send(start(), krav), forSent(99));
  },
  '13 datoen for et dokument er ikke etter et krav som har vist til det (punkt 17)': () => {
    let k = 0;
    const s = send(
      start(),
      te(15, (n) => ((k = n), { fristen: { ...krever(post(1, 6, [epost('p33_6_1')])), viserTil: [epost('p33_4')] }, ...datert(1) })),
      te(20, { fristen: krever(post(1, 6, [v('p33_6_1', k)])) }),
      te(21, { forholdet: 'trekker' })
    );
    avvises(s, te(22, datert(19)));
    send(s, te(22, datert(15)));
    // Datoen følger dokumentet til den nye saken, og et nytt krav retter den ikke.
    const krav = (x: Partial<BrevFraTe>) => te(25, { fristen: { ...krever(post(1, 6, [v('p33_6_1', k)])), viserTil: [epost('p33_4')] }, ...x });
    const ny = send(nySak(arven(s)), paaberoper(24));
    send(ny, krav({}));
    avvises(ny, krav(datert(2)));
  },
  '14 avslaget av justeringen, innsigelsene og tilbudet (72 B, 81 A og OV-U115 punkt 5a)': () => {
    let k = 0;
    const s = send(start(), te(3, (n) => ((k = n), {
      vederlaget: krever({ ...post(1, 'justerteEnhetspriser', [v('p34_1_3', n), v('p34_3_3', n)]), saerskilt: true }),
    })));
    const [utgiftene, prisene] = [[v('p34_1_3', k)], [v('p34_3_3', k)]];
    const leddene = (...u: Parameters<typeof form>) => {
      const x = ut(send(s, bh(4, { vederlaget: svar({}, form(...u)) }))).vederlaget.svar![0]!;
      return [...x.hvis.map((h) => h.svar), x.ellers];
    };
    const begrenset = (f: Form, ...etter: Punkt[]): Oppgjoer => ({ begrenset: f, etter });
    assert.deepEqual(leddene('enhetspriser', utgiftene, prisene), [
      begrenset('enhetspriser', 'p34_1_3'), begrenset('justerteEnhetspriser', 'p34_1_3', 'p34_3_3'), begrenset('justerteEnhetspriser', 'p34_3_3'), 'ikkeSagt',
    ]);
    // Krever byggherren et tilbud, sier svaret likevel hva det sene varselet fører til. De kan ikke godkjenne kravets oppgjørsform samtidig.
    assert.deepEqual(leddene('enhetspriser', null, prisene, { berOmTilbud: true }), ['enhetspriser', begrenset('justerteEnhetspriser', 'p34_3_3'), 'ikkeSagt']);
    avvises(s, bh(4, { vederlaget: svar({}, form('justerteEnhetspriser', null, prisene, { berOmTilbud: true })) }));
  },
  '15 forespørselen i et dokument vises, og byggherren kan gjøre innsigelsen om svaret på den (VS-U156 og 83 A)': () => {
    let k = 0;
    const s = send(start(), te(15, (n) => ((k = n), { fristen: krever(post(1, 6, paa(n))), svarerPaa: [{ dokument: 1 }], ...datert(10) })));
    const vist = { sted: { dokument: 1 }, spurt: 10, datoFraBh: null as number | null, krevdFoer: false, annenSak: false, etter: [{ nr: k, dato: 15, dager: [{ navn: 1, dager: 6 }], svarer: true }] };
    assert.deepEqual(opplysningene(s), [vist]);
    const svaret = { fristen: svar({ svaretForSent: [{ dokument: 1 }] }, dager(6, { hvisSvaretForSent: 0 })) };
    // Byggherren oppgir datoen selv. Den endrer ikke datoen totalentreprenøren har oppgitt.
    const etterpaa = send(s, bh(17, { ...svaret, ...datert(9) }));
    assert.deepEqual(opplysningene(etterpaa), [{ ...vist, datoFraBh: 9 }]);
    assert.deepEqual(enige(send(etterpaa, te(18, { fristen: 'godtar' })), 'fristen'), [0]);
    avvises(s, bh(17, svaret));
    avvises(s, bh(17, { ...svaret, ...datert(18) }));
  },
  '16 betongen og armeringen (78 C)': () => {
    let k = 0;
    const krav = send(start(), te(3, (n) => ((k = n), {
      vederlaget: krever(...[120, 80].map((o, i) => ({ ...post(i + 1, o, [{ punkt: 'p34_1_3' as const, sted: { brev: n }, gjelder: i + 1 }]), saerskilt: true }))),
    })));
    const betongen = [{ punkt: 'p34_1_3' as const, sted: { brev: k }, gjelder: 1 }];
    const godtatt = (hvisForSent: Betyr) => enige(send(krav, bh(4, {
      vederlaget: svar({ forSent: true }, kr(120, { hvisForSent }, betongen, 40), kr(80, { hvisForSent: 0 })),
    }), te(5, { vederlaget: 'godtar' })), 'vederlaget');
    assert.deepEqual(godtatt('gjelderIkke'), [40, 0]);
    assert.deepEqual(godtatt(null), [0, 0]);
    avvises(krav, bh(4, { vederlaget: svar({ forSent: true }, kr(120, { hvisForSent: 'gjelderIkke' }), kr(80, { hvisForSent: 'gjelderIkke' })) }));
  },
  '17 to varsler om det samme pålegget (80 A)': () => {
    // Påberopelsen 2.10 er det første varselet, og 4.10 varsler de igjen for å være sikre.
    const [forste, andre] = [paaberoper(2, 'paaleggFraByggherren'), te(4, { varsler: [{ punkt: 'p32_2', gjelder: 0 }] })];
    const saken = send(TOM_SAK, forste, andre, te(5, { forholdet: { paaberoper: { grunn: 'paaleggFraByggherren', dato: 2, varsler: [v('p32_2', forste.nr), v('p32_2', andre.nr)] } } }));
    const svaret = (mot?: Varsel[]) => bh(10, { forholdet: { hvis: [{ innsigelse: { forSent: 'p32_2', ...(mot ? { mot } : {}) }, svar: 'avslaatt' }], ellers: 'godkjent' } as Tilfeller<Standpunkt> });
    // Byggherren kan ikke si at bare det siste varselet kom for sent. Det første er nok, så de har ingen innsigelse.
    avvises(saken, svaret([v('p32_2', andre.nr)]));
    assert.equal(ut(send(saken, bh(10, { forholdet: ett('godkjent' as const) }))).forholdetAvklart, true);
    assert.equal(ut(send(saken, svaret())).forholdetAvklart, false);
    // Innsigelsen gjaldt alle varslene, så den kan også frafalles for det siste, når en ny versjon ikke viser til det.
    const uten = te(11, { forholdet: { paaberoper: { grunn: 'paaleggFraByggherren', dato: 2, varsler: [v('p32_2', forste.nr)] } } });
    const frafaller = bh(12, { omVarsler: [{ varsel: v('p32_2', andre.nr), innsigelse: false }] });
    send(saken, svaret(), uten, frafaller);
    avvises(send(saken, uten), frafaller);
  },
  '18 innsigelsen etter 34.3.3 når byggherren mener at det er regningsarbeid (OV-U115 punkt 23)': () => {
    let k = 0;
    const s = send(start(), te(3, (n) => ((k = n), { vederlaget: krever(post(1, 'justerteEnhetspriser', [v('p34_3_3', n)])) })));
    const svaret = (hvisKravetsForm: Form | null) => bh(4, { vederlaget: svar({}, { ...form('regning', [], [v('p34_3_3', k)]), hvisKravetsForm } as Utfylt) });
    avvises(s, svaret(null));
    send(s, svaret('justerteEnhetspriser'));
    send(s, svaret('enhetspriser'));
    // Det samme gjelder når de også krever et tilbud, og når de avslår oppgjørsformen uten å si hvilken som gjelder.
    for (const godkjenner of ['regning', 'formenAvslaatt'] as const) {
      const medTilbud = (hvisKravetsForm: Form | null) => bh(4, { vederlaget: svar({}, { ...form(godkjenner, [], [v('p34_3_3', k)], { berOmTilbud: true }), hvisKravetsForm } as Utfylt) });
      avvises(s, medTilbud(null));
      send(s, medTilbud('justerteEnhetspriser'));
    }
  },
  '19 kravet i en annen sak enn forespørselen (76 D punkt 4)': () => {
    const gammel = send(start(), bh(5, { spoer: true }), te(10, { forholdet: 'trekker' }));
    let k = 0;
    const s = send(nySak(arven(gammel)), paaberoper(12), te(20, (n) => ((k = n), { fristen: krever(post(1, 14, paa(n))) })));
    assert.deepEqual(opplysningene(s).map((f) => [f.annenSak, f.etter]), [[true, [{ nr: k, dato: 20, dager: [{ navn: 1, dager: 14 }], svarer: false }]]]);
  },
  '20 frafallet er subsidiært når byggherren også mener at det ble varslet for sent (82 B)': () => {
    const svaret = (...hvis: Tilfeller<Standpunkt>['hvis']) => bh(10, { forholdet: { hvis, ellers: 'frafalt' } });
    const forSent = { innsigelse: { forSent: 'p32_2' as const }, svar: 'avslaatt' as const };
    const saken = send(TOM_SAK, paaberoper(2, 'paaleggFraByggherren'));
    // Uten innsigelsen er forholdet avklart. Med den er det ikke det, og godtar totalentreprenøren, er retten tapt.
    assert.equal(ut(send(saken, svaret())).forholdetAvklart, true);
    assert.equal(ut(send(saken, svaret(forSent))).forholdetAvklart, false);
    // Bare byggherrens eget pålegg eller samordning kan frafalles.
    avvises(send(TOM_SAK, paaberoper(2, 'lovEllerGebyr')), svaret(forSent));
  },
  '21 innsigelsene når varselet ikke trengs (83 A)': () => {
    // 32.2: Totalentreprenøren påberoper ikke en endring.
    const forSent = { innsigelse: { forSent: 'p32_2' as const }, svar: 'avslaatt' as const };
    assert.equal(ut(send(TOM_SAK, paaberoper(2), bh(10, { forholdet: { hvis: [forSent], ellers: 'godkjent' } }))).forholdetAvklart, false);
    // 34.1.2: De påberoper en endring. Byggherren har innsigelsen i svaret på kravet, og mot et varsel som likevel er sendt.
    const endring = send(TOM_SAK, paaberoper(2, 'paaleggFraByggherren'));
    const krav = send(endring, te(3, { vederlaget: krever(post(1, 300, [])) }));
    assert.deepEqual(enige(send(krav, bh(4, { vederlaget: svar({ forSent: true }, kr(300, { hvisForSent: 0 })) }), te(5, { vederlaget: 'godtar' })), 'vederlaget'), [0]);
    const varsler = te(3, { varsler: [{ punkt: 'p34_1_2', gjelder: 0 }] });
    send(endring, varsler, bh(4, { omVarsler: [{ varsel: v('p34_1_2', varsler.nr), innsigelse: true }] }));
    // 34.1.3: Kravposten er ikke krevd særskilt. Skriver de beløpet, kan svaret sendes.
    const godtatt = (x: Utfylt) => enige(send(krav, bh(4, { vederlaget: svar({}, x) }), te(5, { vederlaget: 'godtar' })), 'vederlaget');
    assert.deepEqual(godtatt(kr(250, {}, [], 50)), [50]);
    avvises(krav, bh(4, { vederlaget: svar({}, kr(250, {}, [])) }));
    // 34.3.3 gjelder bare enhetspriser, også når totalentreprenøren ikke sier at de er justert. 34.4 gjelder bare regningsarbeid (VS-U167).
    const priser = send(endring, te(3, { vederlaget: krever(post(1, 'enhetspriser', [])) }));
    send(priser, bh(4, { vederlaget: svar({}, form('justerteEnhetspriser', null, [])) }));
    avvises(priser, bh(4, { vederlaget: svar({}, { ...form('enhetspriser', null, null), merknad344: [] }) }));
    const regning = send(endring, te(3, (n) => ({ vederlaget: krever(post(1, 'regning', [v('p34_4', n)])) })));
    avvises(regning, bh(4, { vederlaget: svar({}, form('regning', null, [])) }));
    avvises(krav, bh(4, { vederlaget: svar({}, kr(250, {}, null, null, [], 200)) }));
    avvises(krav, bh(4, { vederlaget: svar({}, { ...kr(300), merknad344: [] }) }));
  },
};
for (const [navn, kjoer] of Object.entries(FORLOEP)) {
  nr = 0;
  kjoer();
  console.log('ok', navn);
}
