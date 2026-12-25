/** De ti forløpene i maalbildet.md, kjørt i prøven. Datoene er dager i oktober. Forventningene er vedtakene. */
import assert from 'node:assert/strict';
import {
  arven,
  kanSendes,
  nySak,
  sakenEtter,
  sakenEtterOrdren,
  TOM_SAK,
  type Sak,
} from './kansendes.ts';
import type {
  Brev,
  BrevFraBh,
  BrevFraTe,
  Grunn,
  Kravpost,
  Punkt,
  Tilfeller,
  Oppgjoer,
  Varsel,
} from './typer.ts';
import { utfallet } from './utfall.ts';

let nr = 0;
const hode = (dato: number) => ({ nr: ++nr, dato, foerstGitt: [] });
const te = (dato: number, x: Partial<BrevFraTe> | ((nr: number) => Partial<BrevFraTe>)): Brev => {
  const h = hode(dato);
  return {
    ...h,
    fra: 'TE',
    forholdet: null,
    vederlaget: null,
    fristen: null,
    varsler: [],
    begrunner: [],
    ...(typeof x === 'function' ? x(h.nr) : x),
  };
};
const bh = (dato: number, x: Partial<BrevFraBh>): Brev => ({
  ...hode(dato),
  fra: 'BH',
  forholdet: null,
  vederlaget: null,
  fristen: null,
  omVarsler: [],
  spoer: null,
  ...x,
});
const v = (punkt: Punkt, brev: number, dato: number): Varsel => ({
  punkt,
  sted: { brev },
  dato,
  gjelder: 0,
});
const epost = (punkt: Punkt, dato: number): Varsel => ({
  punkt,
  sted: { dokument: 1 },
  dato,
  gjelder: 0,
});
const post = (navn: number, oppgjoer: Oppgjoer, varsler: Varsel[]): Kravpost => ({
  navn,
  oppgjoer,
  saerskilt: false,
  varsler,
  svarte: [],
  bygdePaa: [],
});
const krever = (...k: Kravpost[]) => ({ krever: k, trekkerKravposter: [] });
const ett = <A>(ellers: A, ...hvis: [Punkt, A][]): Tilfeller<A> => ({
  hvis: hvis.map(([forSent, svar]) => ({ innsigelse: { forSent }, svar })),
  ellers,
});
const paaberoper = (dato: number, grunn: Grunn = 'sviktEllerAnnet') =>
  te(dato, (n) => ({
    forholdet: {
      paaberoper: {
        grunn,
        dato,
        varsler: grunn === 'sviktEllerAnnet' ? [] : [v('p32_2', n, dato)],
      },
    },
  }));
const paa = (n: number, dato: number) => [v('p33_4', n, dato), v('p33_6_1', n, dato)];

const send = (s: Sak, ...brev: Brev[]) =>
  brev.reduce(
    (x, b) => (
      assert(kanSendes(x, b), `brev ${b.nr} den ${b.dato}. skulle vært tatt imot`),
      sakenEtter(x, b)
    ),
    s
  );
const avvises = (s: Sak, b: Brev) =>
  assert(!kanSendes(s, b), `brev ${b.nr} den ${b.dato}. skulle vært avvist`);
const ut = (s: Sak) => utfallet(s.stillingen, s.begynt);
const enige = (s: Sak, slag: 'vederlaget' | 'fristen') =>
  ut(s)[slag].sammenfall?.map((p) => p.oppgjoer) ?? null;
const start = () => send(TOM_SAK, paaberoper(1), bh(2, { forholdet: ett('godkjent' as const) }));

const FORLOEP: Record<string, () => void> = {
  '1 godkjenner alt etter en godtakelse': () => {
    let s = send(
      start(),
      te(3, (n) => ({ vederlaget: krever(post(1, 100, [v('p34_1_2', n, 3)])) })),
      bh(4, { vederlaget: [ett<Oppgjoer>(60)] }),
      te(5, { vederlaget: 'godtar' }),
      bh(6, { vederlaget: [ett<Oppgjoer>(100)] })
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
        forholdet: ett<'avslaatt' | 'godkjent'>('godkjent', ['p32_2', 'avslaatt']),
        vederlaget: [ett<Oppgjoer>(100)],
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
      te(3, (n) => ({ fristen: krever(post(1, 20, paa(n, 3))) })),
      bh(4, { fristen: [ett<Oppgjoer>(10)] })
    );
    assert.equal(enige(s, 'fristen'), null);
  },
  '4 innsigelse bare for overtakelsen': () => {
    let s = send(
      start(),
      te(3, (n) => ({ fristen: krever(post(1, 14, paa(n, 3)), post(2, 5, paa(n, 3))) })),
      bh(4, { fristen: [ett<Oppgjoer>(14, ['p33_4', 0], ['p33_6_1', 6]), ett<Oppgjoer>(5)] })
    );
    s = send(s, te(5, { fristen: 'godtar' }));
    assert.deepEqual(enige(s, 'fristen'), [0, 5]);
  },
  '5 bytter varsel etter svaret, og godtar': () => {
    let k = 0;
    let s = send(
      start(),
      te(3, (n) => ((k = n), { vederlaget: krever(post(1, 100, [v('p34_1_2', n, 3)])) })),
      bh(4, { vederlaget: [ett<Oppgjoer>(100, ['p34_1_2', 0])] })
    );
    const foer = ut(s);
    s = send(
      s,
      te(5, {
        vederlaget: { viserTil: [{ navn: 1, foer: v('p34_1_2', k, 3), naa: epost('p34_1_2', 1) }] },
      })
    );
    assert.deepEqual(ut(s), foer);
    assert.deepEqual(enige(send(s, te(6, { vederlaget: 'godtar' })), 'vederlaget'), [0]);
  },
  '6 krever flere dager enn i svaret på forespørselen': () => {
    // 58: forespørselen gjelder varselet i e-posten, og dagene bygger på det.
    let k = 0;
    const varselet = epost('p33_4', 1);
    const s = send(
      start(),
      bh(3, { spoer: varselet }),
      te(5, (n) => ((k = n), { fristen: krever(post(1, 10, [varselet, v('p33_6_1', n, 5)])) })),
      te(8, (n) => ({
        fristen: krever(post(1, 14, [varselet, v('p33_6_1', k, 5), v('p33_6_1', n, 8)])),
      }))
    );
    avvises(s, bh(9, { fristen: [ett<Oppgjoer>(14, ['p33_6_1', 8])] }));
    send(s, bh(9, { fristen: [ett<Oppgjoer>(14, ['p33_6_1', 10])] }));
  },
  '7 byggherren angrer innsigelsen': () => {
    const s = send(
      start(),
      te(3, (n) => ({ vederlaget: krever(post(1, 100, [v('p34_1_2', n, 3)])) })),
      bh(5, { vederlaget: [ett<Oppgjoer>(100, ['p34_1_2', 0])] }),
      bh(7, { vederlaget: [ett<Oppgjoer>(100)] })
    );
    assert.deepEqual(enige(s, 'vederlaget'), [100]);
  },
  '8 varselet samme dag som kravet, og dagen etter': () => {
    let k = 0;
    const s = send(
      start(),
      te(4, (n) => ((k = n), { fristen: krever(post(1, 14, paa(n, 4))) }))
    );
    const bytt = (dato: number) =>
      te(6, {
        fristen: { viserTil: [{ navn: 1, foer: v('p33_4', k, 4), naa: epost('p33_4', dato) }] },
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
    const iDenGamle: Varsel = { ...v('p33_4', k, 3), sted: { annenSak: k } };
    send(
      nySak(arven(s)),
      paaberoper(8),
      te(9, (n) => ({ fristen: krever(post(1, 14, [iDenGamle, v('p33_6_1', n, 9)])) }))
    );
  },
  '10 endringsordren gir andre dager enn sammenfallet': () => {
    const s = send(
      start(),
      te(3, (n) => ({ fristen: krever(post(1, 20, paa(n, 3))) })),
      bh(4, { fristen: [ett<Oppgjoer>(20)] })
    );
    assert.deepEqual([enige(s, 'fristen'), ut(s).forlengelsen], [[20], []]);
    const etter = sakenEtterOrdren(s, { paaPapir: false, fristen: [{ navn: 1, dager: 15 }] });
    assert.deepEqual(ut(etter).forlengelsen, [{ navn: 1, dager: 15 }]);
    avvises(etter, te(10, { fristen: 'trekker' }));
  },
  '11 bare dagene for vinterarbeid ble krevd før forespørselen (60 A)': () => {
    const stein = { ...epost('p33_4', 1), gjelder: 1 };
    const vinter = { ...epost('p33_4', 1), gjelder: 2 };
    const krevd = epost('p33_6_1', 1);
    const krav = (gjaldt: Varsel | null) =>
      te(15, (n) => ({
        fristen: krever({
          ...post(1, 11, [stein, vinter, krevd, v('p33_6_1', n, 15)]),
          svarte: [{ varsel: stein, tall: 6 }],
          bygdePaa: gjaldt ? [{ varsel: krevd, gjaldt }] : [],
        }),
      }));
    const spurt = send(start(), bh(10, { spoer: stein }));
    const svar = (dager: number) => bh(17, { fristen: [ett<Oppgjoer>(11, ['p33_6_1', dager])] });
    // De 6 dagene for stein er vernet.
    avvises(send(spurt, krav(vinter)), svar(5));
    send(spurt, krav(vinter), svar(6));
    send(spurt, krav(stein), svar(0));
    avvises(spurt, krav(null));
  },
};
for (const [navn, kjoer] of Object.entries(FORLOEP)) {
  nr = 0;
  kjoer();
  console.log('ok', navn);
}
