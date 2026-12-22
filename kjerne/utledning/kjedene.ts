/**
 * Kjedene i rapporten (U-18 i BF-53, #3098): kravene og endringsordrene som gjelder det samme
 * arbeidet, når et utsagn i en endringsordre er bestridt eller erstattet. Ingen regel leser kjedene;
 * arkitekturtesten håndhever det.
 */

import { beloep, NULL_OERE } from '../regler/beloep.ts';
import type { Fristdager } from '../spor/frist/visning.ts';
import type { Kravspor } from '../typer.ts';
import { gruppen, ikkeOpphevet } from './bestridelsen.ts';
import { datoenSomGjelder } from './dagene.ts';
import { gjeldendeKravene, type UtsagnIEndringsordren } from './endringsordre.ts';
import type {
  Differanserad,
  Endringsordrerad,
  Koerad,
  Kravhenvisning,
  Utsagnsnavn,
} from './rapport.ts';
import { krevdPerKrav, kroner, summenAv, type SakITellingen } from './telling.ts';

interface Leddet {
  sak_id: string;
  /**
   * Sakene leddet følger av: kravene som inngår i endringsordren, eller endringsordren kravet
   * bestrider. Tomt for et ledd ingen andre i kjeden går foran.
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
      /** Posten eller avslaget tillegget står ved. */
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
   * Uenigheten for hvert krav som bestrider nå, og ellers tillegget i den siste endringsordren som
   * erstatter. Tomt for fristen.
   */
  regnestykker: Regnestykke[];
}

/** Det kjedene leser av radene og journalene. */
export interface KjedenesGrunnlag {
  koene: readonly SakITellingen[];
  /** Postene og avslagene i alle endringsordrene, etter ID-en. */
  utsagn: ReadonlyMap<string, UtsagnIEndringsordren>;
  navn: ReadonlyMap<string, Utsagnsnavn>;
  kravene: ReadonlyMap<string, Kravhenvisning>;
  koerader: ReadonlyMap<string, Koerad>;
  endringsordrerader: ReadonlyMap<string, Endringsordrerad>;
}

/** Kravene en KOE har i én gruppe der den bestrider, og utsagnene den bestrider i gruppen. */
interface Bestridelse {
  sak: SakITellingen;
  spor: Kravspor;
  bestridt: string[];
  kravene: string[];
}

function bestridelsene({ koene, utsagn }: KjedenesGrunnlag): Bestridelse[] {
  return koene.flatMap((sak) => {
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
    for (const id of x.erstatter ?? []) if (grunnlag.utsagn.has(id)) koble(x.id, id);
    for (const k of [x.gjelder].flat()) {
      const b = medKravet.get(k);
      if (b) koble(x.id, b);
    }
  }
  const besoekt = new Set<Node>();
  return [...naboer.keys()].flatMap((start) => {
    if (besoekt.has(start)) return [];
    besoekt.add(start);
    const gruppe = [start];
    for (const node of gruppe)
      for (const n of naboer.get(node)!)
        if (!besoekt.has(n)) {
          besoekt.add(n);
          gruppe.push(n);
        }
    return [gruppe];
  });
}

/** Et ledd før det er plassert, med datoen brevet ble sendt. */
interface Uplassert {
  ledd: Kravledd | Endringsordreledd;
  dato: string | null;
}

/** Leddene etter datoen, med hvert brev etter dem det svarer på, også når en dato er ukjent. */
function iRekkefoelge(uplasserte: readonly Uplassert[]): Kjede['ledd'] {
  const igjen = [...uplasserte];
  const ut: Kjede['ledd'] = [];
  while (igjen.length) {
    const venter = new Set(igjen.map((x) => x.ledd.sak_id));
    const klare = igjen.filter((x) => !x.ledd.fra.some((sak) => venter.has(sak)));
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
  const { u } = grunnlag.koene.find((s) => s.sakId === sakId)!;
  const krevd = krevdPerKrav(u);
  const krav = u.spor[spor].gjeldendeKrav ?? u.spor.forhold.gjeldendeKrav;
  return {
    ledd: {
      art: 'krav',
      sak_id: sakId,
      fra: unike(
        bestridelser.flatMap((b) => b.bestridt.map((id) => grunnlag.navn.get(id)!.sak_id))
      ),
      krav: kravene.flatMap((k) => grunnlag.kravene.get(k) ?? []),
      krevd:
        spor === 'vederlag' && kravene.length
          ? kroner(summenAv(kravene.map((k) => krevd.get(k) ?? null)))
          : null,
      frister: spor === 'frist' ? (grunnlag.koerader.get(sakId)!.frist.krav?.frister ?? []) : [],
    },
    dato: krav && datoenSomGjelder(u, krav),
  };
}

function regnestykkene(
  ledd: Kjede['ledd'],
  utsagnene: ReadonlySet<string>,
  { koerader, endringsordrerader }: KjedenesGrunnlag
): Regnestykke[] {
  const uenighetene = ledd.flatMap((l) =>
    (koerader.get(l.sak_id)?.bestrider?.differansene ?? [])
      .filter((d) => d.bestridt.some((id) => utsagnene.has(id)))
      .map((d) => ({ art: 'uenighet' as const, sak_id: l.sak_id, ...d }))
  );
  if (uenighetene.length) return uenighetene;
  const siste = ledd
    .flatMap((l) => endringsordrerader.get(l.sak_id) ?? [])
    .map((r) => [...r.poster, ...r.avslag].filter((x) => utsagnene.has(x.id)))
    .filter((rader) => rader.some((x) => x.erstatter.length))
    .at(-1);
  return (siste ?? []).flatMap(({ id, tillegg }) => {
    if (!tillegg) return [];
    const kjent = tillegg.beloep !== null;
    const erstattede = tillegg.erstattet.reduce(
      (sum, x) => sum + (x.beloep === null ? NULL_OERE : beloep(x.beloep)!),
      NULL_OERE
    );
    return [
      {
        art: 'tillegg' as const,
        ved: id,
        nye: kjent ? kroner(erstattede + beloep(tillegg.beloep)!) : null,
        erstattede: kjent ? kroner(erstattede) : null,
        tillegg: tillegg.beloep,
      },
    ];
  });
}

export function kjedene(grunnlag: KjedenesGrunnlag): Kjede[] {
  const { utsagn, navn, kravene, endringsordrerader } = grunnlag;
  return sammenhengende(grunnlag).map((gruppe) => {
    const ider = new Set(gruppe.filter((n) => typeof n === 'string'));
    const bestridelser = gruppe.filter((n) => typeof n !== 'string');
    const { spor } = bestridelser[0];
    const sakene = [...ider].map((id) => navn.get(id)!.sak_id);
    const besvarte = (id: string) =>
      [utsagn.get(id)!.gjelder].flat().flatMap((k) => (kravene.has(k) ? [k] : []));
    const kravIKoe = new Map<string, Set<string>>();
    for (const b of bestridelser)
      kravIKoe.set(b.sak.sakId, new Set([...(kravIKoe.get(b.sak.sakId) ?? []), ...b.kravene]));
    for (const k of [...ider].flatMap(besvarte)) {
      const sakId = kravene.get(k)!.sak_id;
      kravIKoe.set(sakId, (kravIKoe.get(sakId) ?? new Set()).add(k));
    }
    const ledd = iRekkefoelge([
      ...[...kravIKoe].map(([sakId, krav]) =>
        kravleddet(
          sakId,
          [...krav],
          bestridelser.filter((b) => b.sak.sakId === sakId),
          spor,
          grunnlag
        )
      ),
      ...unike(sakene).map((sakId): Uplassert => {
        const iBrevet = [...utsagn.keys()].filter(
          (id) => ider.has(id) && navn.get(id)!.sak_id === sakId
        );
        return {
          ledd: {
            art: 'endringsordre',
            sak_id: sakId,
            fra: unike(iBrevet.flatMap(besvarte).map((k) => kravene.get(k)!.sak_id)),
            utsagn: iBrevet.map((id) => navn.get(id)!),
          },
          dato: endringsordrerader.get(sakId)!.dato,
        };
      }),
    ]);
    return {
      spor,
      ledd,
      regnestykker: spor === 'vederlag' ? regnestykkene(ledd, ider, grunnlag) : [],
    };
  });
}
