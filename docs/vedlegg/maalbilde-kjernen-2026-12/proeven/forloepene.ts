/** Forløpene i maalbildet.md, kjørt i prøven. Datoene er dager i oktober. Forventningene er vedtakene. */
import assert from 'node:assert/strict';
import {
  arven,
  kanSendes,
  nySak,
  opplysningene,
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
const hode = (dato: number) => ({ nr: ++nr, dato, foerstGitt: [], datoer: [], spurtI: [] });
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
const v = (punkt: Punkt, brev: number): Varsel => ({ punkt, sted: { brev }, gjelder: 0 });
/** Varselet i e-posten, dokument 1. */
const epost = (punkt: Punkt, gjelder = 0): Varsel => ({ punkt, sted: { dokument: 1 }, gjelder });
/** Datoen totalentreprenøren oppgir for e-posten. */
const datert = (dato: number) => ({ datoer: [{ nr: 1, dato }] });
const post = (navn: number, oppgjoer: Oppgjoer, varsler: Varsel[]): Kravpost => ({
  navn,
  oppgjoer,
  saerskilt: false,
  varsler,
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
        varsler: grunn === 'sviktEllerAnnet' ? [] : [v('p32_2', n)],
      },
    },
  }));
const paa = (n: number) => [v('p33_4', n), v('p33_6_1', n)];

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
      te(3, (n) => ({ vederlaget: krever(post(1, 100, [v('p34_1_2', n)])) })),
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
      te(3, (n) => ({ fristen: krever(post(1, 20, paa(n))) })),
      bh(4, { fristen: [ett<Oppgjoer>(10)] })
    );
    assert.equal(enige(s, 'fristen'), null);
  },
  '4 innsigelse bare for overtakelsen': () => {
    let s = send(
      start(),
      te(3, (n) => ({ fristen: krever(post(1, 14, paa(n)), post(2, 5, paa(n))) })),
      bh(4, { fristen: [ett<Oppgjoer>(14, ['p33_4', 0], ['p33_6_1', 6]), ett<Oppgjoer>(5)] })
    );
    s = send(s, te(5, { fristen: 'godtar' }));
    assert.deepEqual(enige(s, 'fristen'), [0, 5]);
  },
  '5 bytter varsel etter svaret, og godtar': () => {
    let k = 0;
    let s = send(
      start(),
      te(3, (n) => ((k = n), { vederlaget: krever(post(1, 100, [v('p34_1_2', n)])) })),
      bh(4, { vederlaget: [ett<Oppgjoer>(100, ['p34_1_2', 0])] })
    );
    const foer = ut(s);
    s = send(
      s,
      te(5, {
        vederlaget: { viserTil: [{ navn: 1, foer: v('p34_1_2', k), naa: epost('p34_1_2') }] },
        ...datert(1),
      })
    );
    assert.deepEqual(ut(s), foer);
    assert.deepEqual(enige(send(s, te(6, { vederlaget: 'godtar' })), 'vederlaget'), [0]);
  },
  '6 krever flere dager enn i svaret på forespørselen': () => {
    // 58: forespørselen gjelder varselet i e-posten, og dagene bygger på det.
    let k = 0;
    const varselet = epost('p33_4');
    const s = send(
      start(),
      bh(3, { spoer: varselet }),
      te(5, (n) => ((k = n), { fristen: krever(post(1, 10, [varselet, v('p33_6_1', n)])), ...datert(1) })),
      te(8, (n) => ({
        fristen: krever(post(1, 14, [varselet, v('p33_6_1', k), v('p33_6_1', n)])),
      }))
    );
    // 67 B: Løsningen hindrer ikke innsigelsen, og viser når totalentreprenøren svarte og med hvor mange dager.
    send(s, bh(9, { fristen: [ett<Oppgjoer>(14, ['p33_6_1', 8])] }));
    assert.deepEqual(
      opplysningene(s).map((f) => [f.spurt, f.svar, f.fristene]),
      [[3, { nr: k, dato: 5, dager: [{ navn: 1, dager: 10 }] }, [1]]]
    );
  },
  '7 byggherren angrer innsigelsen': () => {
    const s = send(
      start(),
      te(3, (n) => ({ vederlaget: krever(post(1, 100, [v('p34_1_2', n)])) })),
      bh(5, { vederlaget: [ett<Oppgjoer>(100, ['p34_1_2', 0])] }),
      bh(7, { vederlaget: [ett<Oppgjoer>(100)] })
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
        fristen: { viserTil: [{ navn: 1, foer: v('p33_4', k), naa: epost('p33_4') }] },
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
      te(9, (n) => ({ fristen: krever(post(1, 14, [v('p33_4', k), v('p33_6_1', n)])) }))
    );
  },
  '10 endringsordren gir andre dager enn sammenfallet': () => {
    const s = send(
      start(),
      te(3, (n) => ({ fristen: krever(post(1, 20, paa(n))) })),
      bh(4, { fristen: [ett<Oppgjoer>(20)] })
    );
    assert.deepEqual([enige(s, 'fristen'), ut(s).forlengelsen], [[20], []]);
    const etter = sakenEtterOrdren(s, { paaPapir: false, fristen: [{ navn: 1, dager: 15 }] });
    assert.deepEqual(ut(etter).forlengelsen, [{ navn: 1, dager: 15 }]);
    avvises(etter, te(10, { fristen: 'trekker' }));
  },
  '11 byggherren fordeler dagene på varslene (68 A)': () => {
    const stein = epost('p33_4', 1);
    const vinter = epost('p33_4', 2);
    const s = send(
      start(),
      bh(10, { spoer: stein }),
      te(15, (n) => ({ fristen: krever(post(1, 11, [stein, vinter, v('p33_6_1', n)])), ...datert(1) }))
    );
    const deler = (a: number, b: number): Oppgjoer => ({
      deler: [
        { varsel: stein, tall: a },
        { varsel: vinter, tall: b },
      ],
    });
    const svar = (ja: Oppgjoer, ellers: Oppgjoer) =>
      bh(17, {
        fristen: [
          { hvis: [{ innsigelse: { forSent: 'p33_6_2', bareMot: [stein] }, svar: ja }], ellers },
        ],
      });
    send(s, svar(deler(0, 5), deler(6, 5)));
    avvises(s, svar(deler(0, 5), 11));
    avvises(s, svar(deler(0, 3), deler(6, 5)));
  },
  '12 innsigelsen etter 33.6.2 når kravet bygger på et annet varsel (71 B)': () => {
    const stein = epost('p33_4', 1);
    const vinter = epost('p33_4', 2);
    const krav = (dato: number, varselet: Varsel, x: Partial<BrevFraTe> = {}) =>
      te(dato, (n) => ({ fristen: krever(post(1, 8, [varselet, v('p33_6_1', n)])), ...x }));
    const deler = (a: number, b: number): Oppgjoer => ({
      deler: [
        { varsel: stein, tall: a },
        { varsel: vinter, tall: b },
      ],
    });
    const forSent = (ja: Oppgjoer, ellers: Oppgjoer) =>
      bh(28, {
        fristen: [
          { hvis: [{ innsigelse: { forSent: 'p33_6_2', bareMot: [stein] }, svar: ja }], ellers },
        ],
      });
    const spurt = send(start(), bh(10, { spoer: stein }));
    // Byggherren mener at alle dagene bygger på varselet de spurte om. Det er det samme om varselet er byttet.
    for (const s of [
      send(spurt, krav(15, vinter, datert(1))),
      send(spurt, krav(15, stein, datert(1)), krav(16, vinter)),
    ]) {
      const svart = send(s, forSent(deler(0, 0), deler(8, 0)), te(29, { fristen: 'godtar' }));
      assert.deepEqual(enige(svart, 'fristen'), [0]);
      avvises(s, forSent(0, 8));
    }
    // Uten en forespørsel i et brev kan de ikke det.
    avvises(send(start(), krav(15, vinter, datert(1))), forSent(deler(0, 0), deler(8, 0)));
  },
  '13 datoen for et dokument er ikke etter et krav som har bygd på det (punkt 17)': () => {
    let k = 0;
    const stein = epost('p33_4');
    const s = send(
      start(),
      te(15, (n) => ((k = n), { fristen: krever(post(1, 6, [stein, epost('p33_6_1')])), ...datert(1) })),
      te(20, { fristen: krever(post(1, 6, [stein, v('p33_6_1', k)])) }),
      te(21, { forholdet: 'trekker' })
    );
    avvises(s, te(22, datert(19)));
    send(s, te(22, datert(15)));
    // Datoen følger dokumentet til den nye saken, og et nytt krav retter den ikke.
    const krav = (x: Partial<BrevFraTe>) =>
      te(25, { fristen: krever(post(1, 6, [stein, v('p33_6_1', k)])), ...x });
    const ny = send(nySak(arven(s)), paaberoper(24));
    send(ny, krav({}));
    avvises(ny, krav(datert(2)));
  },
  '14 avslaget av justeringen og innsigelsene (72 B)': () => {
    const krav = (saerskilt: boolean) =>
      send(
        start(),
        te(3, (n) => ({
          vederlaget: krever({
            ...post(1, 'justerteEnhetspriser', [v('p34_1_2', n), v('p34_3_3', n)]),
            ...(saerskilt && {
              saerskilt,
              varsler: [v('p34_1_2', n), v('p34_1_3', n), v('p34_3_3', n)],
            }),
          }),
        }))
      );
    const begrenset = (...etter: Punkt[]): Oppgjoer => ({ begrenset: 'justerteEnhetspriser', etter });
    const avslaget = { innsigelse: 'ingenJustering' as const, svar: 0 };
    const sen = (forSent: Punkt, svar: Oppgjoer) => ({ innsigelse: { forSent }, svar });
    const svar = (ellers: Oppgjoer, ...hvis: Tilfeller<Oppgjoer>['hvis']) =>
      bh(4, { vederlaget: [{ hvis, ellers }] });
    const s = krav(false);
    const prisene = sen('p34_3_3', begrenset('p34_3_3'));
    const svart = send(s, svar('ikkeSagt', avslaget, prisene), te(5, { vederlaget: 'godtar' }));
    assert.deepEqual(enige(svart, 'vederlaget'), [0]);
    avvises(s, svar('justerteEnhetspriser', avslaget, prisene));
    avvises(s, svar('ikkeSagt', avslaget));
    avvises(s, svar('ikkeSagt', prisene));
    avvises(s, svar(0, sen('p34_3_3', 0)));
    // VS-U158: etter innsigelsen etter 34.1.2, og foran dem etter 34.1.3 og 34.3.3.
    const alle = krav(true);
    const utgiftene = sen('p34_1_3', begrenset('p34_1_3', 'p34_3_3'));
    send(alle, svar('ikkeSagt', sen('p34_1_2', 0), avslaget, utgiftene, prisene));
    avvises(alle, svar('ikkeSagt', utgiftene, avslaget, prisene));
    avvises(alle, svar('ikkeSagt', avslaget, sen('p34_1_2', 0), prisene));
  },
  '15 forespørselen i et dokument vises, og gir ikke innsigelsen (VS-U156)': () => {
    let k = 0;
    const s = send(
      start(),
      te(
        15,
        (n) => (
          (k = n),
          {
            fristen: krever(post(1, 6, paa(n))),
            spurtI: [{ dokument: 1, varsel: v('p33_4', n) }],
            ...datert(10),
          }
        )
      )
    );
    assert.deepEqual(opplysningene(s), [
      {
        sted: { dokument: 1 },
        spurt: 10,
        varsel: v('p33_4', k),
        svar: { nr: k, dato: 15, dager: [{ navn: 1, dager: 6 }] },
        fristene: [1],
      },
    ]);
    const innsigelse = { forSent: 'p33_6_2' as const, bareMot: [v('p33_4', k)] };
    avvises(s, bh(17, { fristen: [{ hvis: [{ innsigelse, svar: 0 }], ellers: 6 }] }));
  },
};
for (const [navn, kjoer] of Object.entries(FORLOEP)) {
  nr = 0;
  kjoer();
  console.log('ok', navn);
}
