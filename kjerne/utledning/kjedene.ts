/**
 * Kjedene i rapporten (U-18 i BF-53, #3098): kravene og endringsordrene som gjelder det samme
 * arbeidet, når et utsagn i en endringsordre er bestridt eller erstattet. Ingen regel leser kjedene;
 * arkitekturtesten håndhever det.
 */

import type { Fristdager } from '../spor/frist/visning.ts';
import type { Kravspor } from '../typer.ts';
import { gruppen, ikkeOpphevet } from './bestridelsen.ts';
import { datoenSomGjelder } from './dagene.ts';
import { gjeldendeKravene, type UtsagnIEndringsordren } from './endringsordre.ts';
import type { Differanserad, Koerad, Kravhenvisning, Utsagnsnavn } from './rapport.ts';
import { krevdFor, kroner, type SakITellingen, type TilleggetIGruppen } from './telling.ts';

interface Leddet {
  sak_id: string;
  /**
   * Sakene leddet følger av: KOE-ene i kjeden som inngår i endringsordren, eller endringsordren
   * kravet bestrider. Tomt for et ledd ingen andre i kjeden går foran.
   */
  fra: string[];
}

/** Et krav i kjeden: kravet endringsordren svarte på, eller kravet som bestrider. */
export interface Kravledd extends Leddet {
  art: 'krav';
  /** Bare kravene og kravpostene utsagnene i kjeden gjelder. Tomt når kravet ikke er sendt. */
  krav: Kravhenvisning[];
  /** Det krevde for dem i kroner, eller `null` når det er ukjent, eller kjeden gjelder fristen. */
  krevd: number | null;
  /** Dagene per frist når kjeden gjelder fristen. */
  frister: Fristdager[];
}

/** Utsagnene i én endringsordre i kjeden. Om de telles, står i raden for endringsordren. */
export interface Endringsordreledd extends Leddet {
  art: 'endringsordre';
  utsagn: Utsagnsnavn[];
}

export type Regnestykke =
  | ({ art: 'uenighet'; sak_id: string } & Differanserad)
  | {
      art: 'tillegg';
      /** Posten tillegget står ved. */
      ved: string;
      nye: number | null;
      erstattede: number | null;
      tillegg: number | null;
    };

export interface Kjede {
  spor: Kravspor;
  /** I rekkefølgen brevene er sendt, med høyst ett ledd per sak. */
  ledd: (Kravledd | Endringsordreledd)[];
  /**
   * Uenigheten for hvert krav som bestrider nå, og ellers tillegget for hver gruppe der en post som
   * erstatter, ikke selv er erstattet. Tomt for fristen, og når ingen post erstatter noe.
   */
  regnestykker: Regnestykke[];
}

/** Det kjedene leser av radene og journalene. */
export interface KjedenesGrunnlag {
  koene: ReadonlyMap<string, SakITellingen>;
  /** Postene og avslagene i alle endringsordrene, etter ID-en. */
  utsagn: ReadonlyMap<string, UtsagnIEndringsordren>;
  navn: ReadonlyMap<string, Utsagnsnavn>;
  kravene: ReadonlyMap<string, Kravhenvisning>;
  koerader: ReadonlyMap<string, Koerad>;
  /** Datoen for hver endringsordre, etter saken. */
  datoer: ReadonlyMap<string, string | null>;
  /** Etter posten tillegget står ved. */
  tilleggene: ReadonlyMap<string, TilleggetIGruppen>;
}

/** Kravene en KOE har i én gruppe der den bestrider, og utsagnene den bestrider i gruppen. */
interface Bestridelse {
  sak: SakITellingen;
  spor: Kravspor;
  bestridt: string[];
  kravene: string[];
}

function bestridelsene({ koene, utsagn }: KjedenesGrunnlag): Bestridelse[] {
  return [...koene.values()].flatMap((sak) => {
    const kjente = ikkeOpphevet(sak.u).filter((b) => utsagn.has(b.id));
    return [...new Set(kjente.map(gruppen))].map((g) => ({
      sak,
      spor: g === 'frist' ? ('frist' as const) : ('vederlag' as const),
      bestridt: kjente.filter((b) => gruppen(b) === g).map((b) => b.id),
      kravene: gjeldendeKravene(sak.u)
        .filter((k) => gruppen(k) === g)
        .map((k) => k.gjelder),
    }));
  });
}

/** Det utsagnet erstatter. Et avslag erstatter ingenting (EO-U73 ledd 1). */
const erstatter = (x: UtsagnIEndringsordren): string[] =>
  x.art === 'post' ? (x.erstatter ?? []) : [];

const unike = (ider: readonly string[]): string[] => [...new Set(ider)];

type Node = string | Bestridelse;

/**
 * Utsagnene og bestridelsene som henger sammen: et utsagn med det som erstatter det, og en
 * bestridelse med utsagnene den bestrider og utsagnene som svarer på kravene i den. Utsagn som
 * bestrides samlet, står derfor i samme kjede.
 */
function sammenhengende(grunnlag: KjedenesGrunnlag): Node[][] {
  const alle = bestridelsene(grunnlag);
  const naboer = new Map<Node, Set<Node>>();
  const koble = (a: Node, b: Node) => {
    naboer.set(a, (naboer.get(a) ?? new Set()).add(b));
    naboer.set(b, (naboer.get(b) ?? new Set()).add(a));
  };
  const medKravet = new Map(alle.flatMap((b) => b.kravene.map((k) => [k, b] as const)));
  for (const b of alle) for (const id of b.bestridt) koble(b, id);
  for (const x of grunnlag.utsagn.values()) {
    for (const id of erstatter(x)) if (grunnlag.utsagn.has(id)) koble(x.id, id);
    for (const k of [x.gjelder].flat()) {
      const b = medKravet.get(k);
      if (b) koble(x.id, b);
    }
  }
  const besoekt = new Set<Node>();
  return [...naboer.keys()].flatMap((start) => {
    if (besoekt.has(start)) return [];
    // Løkken går også over nodene som legges til underveis.
    const gruppe = new Set([start]);
    for (const node of gruppe) {
      besoekt.add(node);
      for (const n of naboer.get(node)!) gruppe.add(n);
    }
    return [[...gruppe]];
  });
}

/** Et ledd før det er plassert, med datoen brevet ble sendt. */
interface Uplassert {
  ledd: Kravledd | Endringsordreledd;
  /** Endringsordrene leddet erstatter utsagn i. */
  erstatter?: string[];
  dato: string | null;
}

/**
 * Leddene etter datoen, med hvert brev etter dem det svarer på og erstatter utsagn i, også når en
 * dato er ukjent.
 */
function iRekkefoelge(uplasserte: readonly Uplassert[]): Kjede['ledd'] {
  const igjen = [...uplasserte];
  const ut: Kjede['ledd'] = [];
  while (igjen.length) {
    const venter = new Set(igjen.map((x) => x.ledd.sak_id));
    const klare = igjen.filter(
      ({ ledd, erstatter = [] }) => ![...ledd.fra, ...erstatter].some((sak) => venter.has(sak))
    );
    const neste = klare.reduce((a, b) => ((b.dato ?? '') < (a.dato ?? '') ? b : a));
    igjen.splice(igjen.indexOf(neste), 1);
    ut.push(neste.ledd);
  }
  return ut;
}

function kravleddet(
  sakId: string,
  kravene: readonly string[],
  bestridelser: readonly Bestridelse[],
  spor: Kravspor,
  grunnlag: KjedenesGrunnlag
): Uplassert {
  const { u } = grunnlag.koene.get(sakId)!;
  const krav = u.spor[spor].gjeldendeKrav ?? u.spor.forhold.gjeldendeKrav;
  return {
    ledd: {
      art: 'krav',
      sak_id: sakId,
      fra: unike(
        bestridelser.flatMap((b) => b.bestridt.map((id) => grunnlag.navn.get(id)!.sak_id))
      ),
      krav: kravene.map((k) => grunnlag.kravene.get(k)!),
      krevd: kroner(krevdFor(u, kravene)),
      frister: spor === 'frist' ? (grunnlag.koerader.get(sakId)!.frist.krav?.frister ?? []) : [],
    },
    dato: krav && datoenSomGjelder(u, krav),
  };
}

function regnestykkene(
  ledd: Kjede['ledd'],
  utsagnene: ReadonlySet<string>,
  { koerader, utsagn, tilleggene }: KjedenesGrunnlag
): Regnestykke[] {
  const uenighetene = ledd.flatMap((l) =>
    (koerader.get(l.sak_id)?.bestrider?.differansene ?? [])
      .filter((d) => d.bestridt.some((id) => utsagnene.has(id)))
      .map((d) => ({ art: 'uenighet' as const, sak_id: l.sak_id, ...d }))
  );
  if (uenighetene.length) return uenighetene;
  const erstattet = new Set([...utsagnene].flatMap((id) => erstatter(utsagn.get(id)!)));
  // Gruppen er alt som erstatter de samme utsagnene (EO-U61), og tillegget står bare ved ett av dem.
  const staar = (t: TilleggetIGruppen) =>
    [...utsagnene].some(
      (id) => !erstattet.has(id) && erstatter(utsagn.get(id)!).some((e) => t.erstattet.includes(e))
    );
  const navnene = ledd.flatMap((l) => (l.art === 'endringsordre' ? l.utsagn : []));
  return navnene.flatMap(({ id }) => {
    const t = tilleggene.get(id);
    if (!t || !staar(t)) return [];
    return [
      {
        art: 'tillegg' as const,
        ved: id,
        nye: kroner(t.nye),
        erstattede: kroner(t.erstattede),
        tillegg: kroner(t.tillegg),
      },
    ];
  });
}

export function kjedene(grunnlag: KjedenesGrunnlag): Kjede[] {
  const { utsagn, navn, kravene, datoer } = grunnlag;
  return sammenhengende(grunnlag).flatMap((gruppe) => {
    const ider = new Set(gruppe.filter((n) => typeof n === 'string'));
    const bestridelser = gruppe.filter((n) => typeof n !== 'string');
    const besvarte = (id: string) =>
      [utsagn.get(id)!.gjelder].flat().flatMap((k) => (kravene.has(k) ? [k] : []));
    const kravIKjeden = unike([
      ...bestridelser.flatMap((b) => b.kravene),
      ...[...ider].flatMap(besvarte),
    ]);
    // Et avslag har ikke sporet, og en KOE kjernen ikke forstår, er ikke med i gruppen.
    const [spor] = [
      ...bestridelser.map((b) => b.spor),
      ...[...ider].flatMap((id) => {
        const x = utsagn.get(id)!;
        return x.art === 'post' ? [x.spor] : [];
      }),
      ...kravIKjeden.map((k) => kravene.get(k)!.spor),
    ];
    if (!spor) return [];
    // En KOE som bestrider, har et ledd også før kravet er sendt.
    const koene = unike([
      ...bestridelser.map((b) => b.sak.sakId),
      ...kravIKjeden.map((k) => kravene.get(k)!.sak_id),
    ]);
    const ledd = iRekkefoelge([
      ...koene.map((sakId) =>
        kravleddet(
          sakId,
          kravIKjeden.filter((k) => kravene.get(k)!.sak_id === sakId),
          bestridelser.filter((b) => b.sak.sakId === sakId),
          spor,
          grunnlag
        )
      ),
      ...unike([...ider].map((id) => navn.get(id)!.sak_id)).map((sakId): Uplassert => {
        const iBrevet = [...navn.values()].filter((n) => ider.has(n.id) && n.sak_id === sakId);
        return {
          ledd: {
            art: 'endringsordre',
            sak_id: sakId,
            fra: koene.filter((k) => grunnlag.koene.get(k)!.u.inngaarIEndringsordre?.sak === sakId),
            utsagn: iBrevet,
          },
          erstatter: iBrevet.flatMap((n) =>
            erstatter(utsagn.get(n.id)!).flatMap((id) => navn.get(id)?.sak_id ?? [])
          ),
          dato: datoer.get(sakId)!,
        };
      }),
    ]);
    return [
      {
        spor,
        ledd,
        regnestykker: spor === 'vederlag' ? regnestykkene(ledd, ider, grunnlag) : [],
      },
    ];
  });
}
