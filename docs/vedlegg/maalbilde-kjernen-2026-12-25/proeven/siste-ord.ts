/**
 * Alternativ 4: siste ord. Utfallet for hver ting er det siste hver part har sagt om den i et brev,
 * og hva det viser til. Det er ingen tilstand som føres fra brev til brev. Brevet bærer det det tar
 * opp fra et registrert dokument, så funksjonen har ikke registrerte dokumenter i signaturen.
 */

import { linjene, type Stilling } from './linjene.ts';
import {
  type Brev,
  dagene,
  type DokId,
  type Innsigelse,
  omfatter,
  type Part,
  type Post,
  type Postutfall,
  type Slag,
  type TattOpp,
  type Utfall,
  type Utsagn,
  type Varsel,
  varselet,
} from './typer.ts';

declare const kontrollert: unique symbol;
/** Et brev `sendBrevet` (`sending.ts`) har kontrollert, med det det tar opp. Bare det gir utfall. */
export type SendtBrev = Brev & {
  readonly tarOpp: readonly TattOpp[];
  readonly [kontrollert]: true;
};

/** Ett utsagn i utfallet: hvor det står, og nummeret i rekken. Alt i ett brev har samme nummer. */
interface Ord<A extends Utsagn = Utsagn> {
  nr: number;
  dok: DokId;
  dag: string;
  part: Part;
  u: A;
}
type Art = Utsagn['art'];
type Med<A extends Art> = Extract<Utsagn, { art: A }>;

/** Det brevet tar opp, står rett foran brevet i rekken (punkt 10). */
const ordene = (brev: readonly SendtBrev[]): Ord[] =>
  brev.flatMap((b, i) => [
    ...b.tarOpp.flatMap((d) =>
      d.utsagn.map((u) => ({ nr: 2 * i, dok: d.dokument, dag: d.dag, part: d.part, u }))
    ),
    ...b.utsagn.map((u) => ({ nr: 2 * i + 1, dok: b.id, dag: b.dag, part: b.part, u })),
  ]);

const av = <A extends Art>(ord: readonly Ord[], ...arter: A[]): Ord<Med<A>>[] =>
  ord.filter((o) => (arter as Art[]).includes(o.u.art)) as unknown as Ord<Med<A>>[];
const siste = <T>(xs: readonly T[], f: (x: T) => boolean = () => true): T | undefined =>
  xs.filter(f).at(-1);
/** Totalentreprenørens utsagn etter dagen de sa det, og så rekken: et krav tatt opp har sin egen dag. */
const etterDagen = <T extends Ord>(xs: readonly T[]): T[] =>
  [...xs].sort((a, b) => a.dag.localeCompare(b.dag) || a.nr - b.nr);

function forholdet(ord: readonly Ord[]) {
  const paaberopelsen = siste(av(ord, 'paaberoper', 'trekker_paaberopelsen'));
  const trukketNr = siste(av(ord, 'trekker_paaberopelsen'))?.nr ?? -1;
  const paaberopt = paaberopelsen?.u.art === 'paaberoper' ? paaberopelsen : undefined;
  /** Avslaget totalentreprenøren har godtatt, når ingen har sagt noe om forholdet etterpå. */
  const godtatt = siste(av(ord, 'godtar_avslaget'));
  const sisteSvar = siste(av(ord, 'svarer_forholdet'));
  const avslaget =
    paaberopt && godtatt && godtatt.nr > paaberopt.nr && godtatt.u.svar === sisteSvar?.dok
      ? sisteSvar
      : null;
  const stillingen = (slag: Slag): Utfall['forholdet'][Slag] => {
    if (avslaget && (avslaget.u.for ?? slag) === slag) return 'avslaatt';
    if (paaberopt?.u.art === 'paaberoper' && paaberopt.u.endringsordre) return 'endringsordre';
    if (!paaberopt) return 'ubesvart';
    // Punkt 4: svaret gjelder versjonen det viser til, og teller når det var den siste da svaret ble
    // sendt. Et frafalt pålegg er frafalt også i en ny versjon.
    const versjonen = (nr: number) => siste(av(ord, 'paaberoper'), (p) => p.nr < nr)?.dok;
    const s = siste(
      av(ord, 'svarer_forholdet'),
      ({ u, nr }) => (u.for ?? slag) === slag && (u.svar === 'frafalt' || u.paa === versjonen(nr))
    );
    return s && (s.u.svar === 'frafalt' || s.u.paa === paaberopt.dok) ? s.u.svar : 'ubesvart';
  };
  return {
    paaberopt,
    varsler: paaberopt?.u.art === 'paaberoper' ? (paaberopt.u.varsler ?? []) : [],
    trukketNr,
    vederlag: stillingen('vederlag'),
    frist: stillingen('frist'),
    avslagetGodtatt: !!avslaget,
  };
}

/** Varslene `ting` bygger på: de i kravet, til byggherren har svart på dem i et kort brev (punkt 18). */
function varslene(
  ord: readonly Ord[],
  ting: string,
  fra: number,
  egne: readonly Varsel[]
): readonly Varsel[] {
  let gjelder = egne;
  for (const b of av(ord, 'bygger_paa').filter((o) => o.u.ting === ting && o.nr > fra)) {
    const nye = b.u.varsler.filter((v) => !gjelder.some((g) => g.id === v.id));
    const besvart = nye.every((v) =>
      av(ord, 'om_innsigelsen').some(
        (o) =>
          o.nr > b.nr &&
          o.u.innsigelse === varselet(v) &&
          (ting === 'forholdet' || omfatter(o.u.for, ting))
      )
    );
    if (besvart) gjelder = b.u.varsler;
  }
  return gjelder;
}

function posten(
  ord: readonly Ord[],
  post: Post,
  f: ReturnType<typeof forholdet>,
  stengt: boolean
): Postutfall {
  const omPosten = (o: Ord) =>
    ('post' in o.u && typeof o.u.post === 'object' && o.u.post.id === post.id) ||
    (o.u.art === 'trekker_alt' && o.u.slag === post.slag) ||
    o.u.art === 'trekker_paaberopelsen';
  const omPostenSagt = ord.filter(omPosten);
  const fraTE = etterDagen(
    av(omPostenSagt, 'krever', 'trekker', 'trekker_alt', 'trekker_paaberopelsen', 'godtar')
  );
  // Punkt 13: er påberopelsen trukket, må kravet sendes på nytt.
  const etterTrekket = <A extends Ord>(xs: A[]) => xs.filter((o) => o.nr > f.trukketNr);
  const kravene = etterTrekket(av(fraTE, 'krever'));
  const svarene = etterTrekket(av(omPostenSagt, 'svarer'));
  const [sisteFraTE, sisteSvar] = [fraTE.at(-1), svarene.at(-1)];
  const godtar =
    sisteFraTE?.u.art === 'godtar' && sisteFraTE.u.svar === sisteSvar?.dok ? sisteFraTE.u : null;
  const trukket = !!sisteFraTE && sisteFraTE.u.art.startsWith('trekker');
  const sisteKrav = kravene.at(-1);
  const krav = godtar ? kravene.find((k) => k.dok === sisteSvar!.u.krav) : sisteKrav;
  const slag = post.slag;
  const hvisForholdet = !['godkjent', 'frafalt', 'endringsordre'].includes(f[slag]);
  const tomt: Postutfall = {
    krav: null,
    krevd: null,
    trukket,
    svar: null,
    linjer: [],
    godtatt: false,
    sammenfall: false,
    formen: false,
    hvisForholdet,
    iSummen: false,
    nyereKrav: null,
    varsler: [],
  };
  if (trukket || !krav) return tomt;

  const varsler = [
    ...varslene(ord, post.id, krav.nr, krav.u.varsler),
    ...(slag === 'frist' ? [dagene(krav.dok)] : []),
    ...(f.paaberopt ? varslene(ord, 'forholdet', f.paaberopt.nr, f.varsler) : []),
  ];
  const svar = godtar ? sisteSvar : siste(svarene, (s) => s.u.krav === krav.dok);
  const resten = { krav: krav.dok, krevd: krav.u.beloep, varsler: varsler.map((v) => v.id) };
  const nyereKrav = sisteKrav && sisteKrav !== krav ? sisteKrav.dok : null;
  if (!svar) return { ...tomt, ...resten, nyereKrav };

  const stillinger = new Map<Innsigelse, Stilling>();
  for (const i of new Set([...varsler.map(varselet), ...svar.u.linjer.flatMap((l) => l.hvis)])) {
    const omDen = siste(av(ord, 'om_innsigelsen'), (o) => o.u.innsigelse === i && omfatter(o.u.for, post.id));
    // Et beløp for at varselet kom for sent, er også en innsigelse mot varselet, og den følger varselet
    // til neste svar (punkt 19). Fremdriften og andre forutsetninger er en del av svaret (punkt 20).
    const nevner = (s: Ord<Med<'svarer'>>) => s.u.linjer.some((l) => l.hvis.includes(i));
    const iSvaret = (i.startsWith('varsel:') ? siste(av(omPostenSagt, 'svarer'), nevner)?.nr : nevner(svar) ? svar.nr : -1) ?? -1;
    if (iSvaret < 0 && !omDen?.u.staar) continue;
    const gjort = Math.max(iSvaret, omDen?.u.staar ? omDen.nr : -1);
    if (omDen && !omDen.u.staar && omDen.nr >= gjort) stillinger.set(i, 'frafalt');
    else {
      const godtatt = siste(
        av(ord, 'godtar_innsigelsen'),
        (o) => o.u.innsigelse === i && omfatter(o.u.for, post.id)
      );
      stillinger.set(i, godtatt && godtatt.nr > gjort ? 'godtatt' : 'aapen');
    }
  }
  const linjer = linjene(svar.u.linjer, stillinger, varsler, godtar ? (godtar.hvis ?? [[]]) : []);
  const [en] = linjer;
  const aapen = linjer.length !== 1 || en.hvis.length > 0 || en.hvisIkke.length > 0;
  const formen = !!krav.u.form && krav.u.form === svar.u.form;
  const heltGodkjent = !nyereKrav && en?.beloep !== null && en?.beloep === krav.u.beloep;
  const sammenfall = !aapen && en.beloep !== null && (en.godtatt || heltGodkjent);
  return {
    ...tomt,
    ...resten,
    svar: svar.dok,
    linjer,
    godtatt: !!godtar || linjer.some((l) => l.godtatt),
    sammenfall,
    formen,
    iSummen: sammenfall && !hvisForholdet && slag === 'vederlag' && !stengt,
    nyereKrav,
  };
}

export function utfallet(brev: readonly SendtBrev[]): Utfall {
  const ord = ordene(brev);
  const f = forholdet(ord);
  const ordren = siste(av(ord, 'endringsordre'));
  const postene = new Map<string, Post>();
  for (const o of ord) if ('post' in o.u && typeof o.u.post === 'object') postene.set(o.u.post.id, o.u.post);
  const poster = Object.fromEntries(
    [...postene.values()].map((p) => [p.id, posten(ord, p, f, !!ordren)])
  );
  const verdier = Object.values(poster);
  const trukket = !f.paaberopt && f.trukketNr >= 0;
  return {
    forholdet: { vederlag: f.vederlag, frist: f.frist },
    paaberopt: f.paaberopt?.dok ?? null,
    avslagetGodtatt: f.avslagetGodtatt,
    avsluttet: trukket || (f.avslagetGodtatt && verdier.every((p) => p.trukket)),
    poster,
    sum: verdier.reduce((s, p) => s + (p.iSummen ? p.linjer[0].beloep! : 0), 0),
    fristene: Object.fromEntries((ordren?.u.dager ?? []).map((d) => [d.post.id, d.dager])),
    stengt: !!ordren,
  };
}

/**
 * Kravpostene byggherren må si om innsigelsen gjelder, før svaret sendes (punkt 19): innsigelsen eller
 * frafallet gjaldt bare noen av postene, og posten er ny.
 */
export function maaAvklares(brev: readonly SendtBrev[], post: string, i: Innsigelse): boolean {
  const ord = ordene(brev);
  const om = av(ord, 'om_innsigelsen').filter((o) => o.u.innsigelse === i);
  const sisteOm = siste(om);
  if (!sisteOm || omfatter(sisteOm.u.for, post)) return false;
  const foerstKrevd = av(ord, 'krever').find((o) => o.u.post.id === post);
  return !!foerstKrevd && foerstKrevd.nr > sisteOm.nr;
}

/** Varslene byggherren blir spurt om før svaret (punkt 23): de de ikke har sagt noe om. */
export function ubesvarteVarsler(brev: readonly SendtBrev[], post: string): string[] {
  const ord = ordene(brev);
  return (utfallet(brev).poster[post]?.varsler ?? []).filter(
    (v) =>
      !av(ord, 'om_innsigelsen').some(
        (o) => o.u.innsigelse === varselet(v) && omfatter(o.u.for, post)
      )
  );
}
