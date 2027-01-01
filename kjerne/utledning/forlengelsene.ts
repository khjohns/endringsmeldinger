/**
 * Dagene i sakene i prosjektet, etter hva de brukes til: fristdatoen og fullmakten (EO-U77, #3505).
 * Dagene i én sak står i `spor/frist/utledning.ts`.
 */

import {
  dageneISaken,
  forlengelseneISaken,
  registrerte,
  type Forlengelse,
} from '../spor/frist/utledning.ts';
import type { BestridtUtsagn, StaaendePost } from '../typer.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { alleKravene } from './bortfallet.ts';
import { virksommeBestridelser } from './bestridelsen.ts';
import { bestridtAvKravet, dageneEtterSvaret, somStaar } from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';

type MedSaken = Forlengelse & { sakId: string };

/** En sak der fristkravet og dagene i en post gjelder det samme (KA-U77, EO-U73 ledd 2). */
export interface SakenIPosten {
  sakId: string;
  /** `svart`: posten svarer på kravet i saken. `bestridt`: saken bestrider posten, som står til det er svart. */
  art: 'svart' | 'bestridt';
  /** Dagene er også gitt for noe annet enn kravet i saken, og kan ikke deles. */
  felles: boolean;
}

/** Dagene i en post i en sendt endringsordre, med sakene den gjelder. */
export type Postdager = MedSaken & { gjelder: SakenIPosten[] };

/** Dagene i sakene i prosjektet, etter hva de brukes til (EO-U77). */
export interface ForlengelseneISakene {
  /** Dagene som flytter fristdatoen: postene i de sendte endringsordrene (EO-U77 punkt 1). */
  iEndringsordrene: Postdager[];
  /**
   * Dagene fullmakten i en annen sak regner med (EO-U77 punkt 4): postene i de sendte
   * endringsordrene, og dagene som er godkjent eller avtalt, og ikke står i en endringsordre ennå.
   */
  forFullmakten: MedSaken[];
  /** Dagene som er godkjent eller avtalt, og ikke står i en endringsordre ennå (EO-U77 punkt 2). */
  ikkeIEndringsordre: MedSaken[];
  /** Dagene byggherren bare har godkjent subsidiært, uten enighet. */
  ikkeTattMed: MedSaken[];
}

const fristeneI = (p: StaaendePost): number[] =>
  p.spor === 'frist' ? p.frister.flatMap((f) => f.frist_id ?? []) : [];

const dageneIPosten = (id: string, fristId: number): string => `${id} ${fristId}`;

const bestridtOmFristen = (u: Utledning): BestridtUtsagn[] =>
  bestridtAvKravet(u.bestridelsen?.utsagn ?? [], { spor: 'frist' });

/**
 * Det dagene i saken gjør med postene den bestrider (EO-U73): postene som ikke teller lenger, og
 * dagene som gjelder i stedet. Uten en post som står bak bestridelsen, er det dagene i saken.
 */
function oppgjoeretISaken(u: Utledning): { erstattet: StaaendePost[]; dager: Forlengelse[] } {
  const dagene = dageneISaken(u);
  const bestridt = bestridtOmFristen(u);
  const poster = somStaar(bestridt);
  if (!dagene || dagene.grunnlag === 'subsidiaert_til_forholdet' || !poster.length)
    return { erstattet: [], dager: forlengelseneISaken(u).tattMed };
  const { staar, endringer } = dageneEtterSvaret(dagene.frister, bestridt);
  const staaende = new Set(staar.map((p) => p.id));
  return {
    erstattet: poster.filter((p) => !staaende.has(p.id)),
    dager: registrerte(
      endringer.flatMap((e) => (e.spor === 'frist' ? [{ ...e.frist, dager: e.blir }] : [])),
      dagene.grunnlag
    ),
  };
}

/** Et utsagn om en frist i en endringsordre: kravene det svarer på, og utsagnene det bygger på. */
interface Posten {
  frister: ReadonlySet<number> | null;
  gjelder: readonly string[];
  byggerPaa: readonly string[];
}
interface Kravsaken {
  sakId: string;
  /** Fristkravene i saken, med fristene i hvert. */
  krav: ReadonlyMap<string, ReadonlySet<number>>;
  /** Utsagnene saken bestrider, og postene som står bak dem. */
  bestrider: ReadonlySet<string>;
}

const fristeneTil = (frister: readonly { frist_id?: number }[]): Set<number> =>
  new Set(frister.flatMap((f) => f.frist_id ?? []));

function kravsaken(sakId: string, u: Utledning): Kravsaken {
  const bestridt = bestridtOmFristen(u);
  return {
    sakId,
    krav: new Map(
      alleKravene(u, 'frist').map((k) => [k.id, fristeneTil(innholdIFristen(k).frister)])
    ),
    bestrider: new Set([...bestridt, ...somStaar(bestridt)].map((x) => x.id)),
  };
}

/**
 * Sakene dagene for fristen i posten `id` gjelder. En ny post bygger på utsagnene den erstatter
 * (EO-U59 regel 1), og et avslag på postene kravet bestred (EO-U73 ledd 1).
 */
function sakeneIPosten(
  id: string,
  fristId: number,
  utsagnene: ReadonlyMap<string, Posten>,
  saker: readonly Kravsaken[]
): SakenIPosten[] {
  const kravene = new Map(saker.flatMap((s) => [...s.krav]));
  /** Det saken til hvert krav bestrider. */
  const staarMot = new Map(
    saker.flatMap((s) => [...s.krav.keys()].map((k) => [k, s.bestrider] as const))
  );
  const svarerPaa = (x: string): string[] =>
    (utsagnene.get(x)?.gjelder ?? []).filter((k) => kravene.get(k)?.has(fristId) ?? true);
  const byggerPaa = (x: string): string[] =>
    (utsagnene.get(x)?.byggerPaa ?? []).filter((y) => {
      const u = utsagnene.get(y);
      return u && (u.frister ? u.frister.has(fristId) : svarerPaa(y).length > 0);
    });
  const alle = new Set([id]);
  for (const x of alle) for (const y of byggerPaa(x)) alle.add(y);
  return saker.flatMap(({ sakId, krav, bestrider }) => {
    const svart = [...alle].some((x) => svarerPaa(x).some((k) => krav.has(k)));
    if (!svart && ![...alle].some((x) => bestrider.has(x))) return [];
    const bareSaken = (x: string): boolean => {
      if (bestrider.has(x)) return true;
      const gjelder = svarerPaa(x);
      const foer = byggerPaa(x);
      if (!foer.every(bareSaken)) return false;
      if (gjelder.some((k) => krav.has(k))) return gjelder.every((k) => krav.has(k));
      // Et krav i en annen sak må stå mot det posten bygger på. Ellers har det egne dager.
      return foer.length > 0 && gjelder.every((k) => foer.some((y) => staarMot.get(k)?.has(y)));
    };
    return [{ sakId, art: svart ? 'svart' : 'bestridt', felles: !bareSaken(id) }];
  });
}

/**
 * Dagene i sakene i prosjektet som kjernen forstår. En post som er erstattet, teller ikke (EO-U59
 * regel 1). `verdsettes` er saken fullmakten regnes i. Dagene i den er ikke med, og heller ikke
 * postene den bestrider, for svaret sier hva de dagene skal bli (EO-U73 ledd 2).
 */
export function forlengelseneISakene(
  saker: readonly { sakId: string; u: Utledning }[],
  verdsettes?: string
): ForlengelseneISakene {
  const kravsaker = saker.map(({ sakId, u }) => kravsaken(sakId, u));
  const utsagnene = new Map<string, Posten>();
  const sendt = saker.flatMap(({ sakId, u }) =>
    u.journal.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.flatMap((post) => {
            if (post.art === 'post')
              utsagnene.set(post.id, {
                frister: post.spor === 'frist' ? fristeneTil(post.frister) : new Set(),
                gjelder: post.gjelder,
                byggerPaa: post.erstatter ?? [],
              });
            if (post.art === 'avslag')
              utsagnene.set(post.id, {
                frister: null,
                gjelder: [post.gjelder],
                byggerPaa: [...(kravsaker.find((s) => s.krav.has(post.gjelder))?.bestrider ?? [])],
              });
            return post.art === 'post' ? [{ sakId, post }] : [];
          })
        : []
    )
  );
  const erstattet = new Set(sendt.flatMap(({ post }) => post.erstatter ?? []));
  const postene = sendt.flatMap(({ sakId, post }) =>
    post.spor === 'frist' && !erstattet.has(post.id)
      ? registrerte(post.frister, 'i_endringsordre').map((f) => ({
          i: dageneIPosten(post.id, f.fristId),
          dager: { ...f, sakId, gjelder: sakeneIPosten(post.id, f.fristId, utsagnene, kravsaker) },
        }))
      : []
  );
  const ikkeIEndringsordre: MedSaken[] = [];
  const ikkeTattMed: MedSaken[] = [];
  const iSakene: MedSaken[] = [];
  const erstattetISakene = new Set<string>();
  // EO-U74 og EO-U76: en annen sak kan bestride posten når bestridelsen i den første er opphevet.
  const bestrides = new Map(
    saker.flatMap(({ sakId, u }) =>
      somStaar(bestridtAvKravet(virksommeBestridelser(u), { spor: 'frist' })).map(
        (p) => [p.id, sakId] as const
      )
    )
  );
  for (const { sakId, u } of saker) {
    if (sakId === verdsettes) {
      for (const p of somStaar(bestridtOmFristen(u)))
        for (const fristId of fristeneI(p)) erstattetISakene.add(dageneIPosten(p.id, fristId));
      continue;
    }
    const medSaken = (f: Forlengelse): MedSaken => ({ ...f, sakId });
    const iSaken = forlengelseneISaken(u);
    ikkeIEndringsordre.push(...iSaken.tattMed.map(medSaken));
    ikkeTattMed.push(...iSaken.ikkeTattMed.map(medSaken));
    const oppgjoeret = oppgjoeretISaken(u);
    const iEnAnnenSak = new Set(
      somStaar(bestridtOmFristen(u))
        .filter((p) => (bestrides.get(p.id) ?? sakId) !== sakId)
        .flatMap(fristeneI)
    );
    iSakene.push(...oppgjoeret.dager.filter((f) => !iEnAnnenSak.has(f.fristId)).map(medSaken));
    for (const p of oppgjoeret.erstattet)
      for (const fristId of fristeneI(p))
        if (!iEnAnnenSak.has(fristId)) erstattetISakene.add(dageneIPosten(p.id, fristId));
  }
  return {
    iEndringsordrene: postene.map((p) => p.dager),
    forFullmakten: [
      ...postene.flatMap((p) => (erstattetISakene.has(p.i) ? [] : [p.dager])),
      ...iSakene,
    ],
    ikkeIEndringsordre,
    ikkeTattMed,
  };
}
