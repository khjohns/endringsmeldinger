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
import { virksommeBestridelser } from './bestridelsen.ts';
import { bestridtAvKravet, dageneEtterSvaret, somStaar } from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';

type MedSaken = Forlengelse & { sakId: string };

/** Dagene i en post i en sendt endringsordre. */
export type Postdager = MedSaken & {
  /**
   * ID-ene til fristkravene posten svarer på, så kravene i utsagnene den erstatter, ledd for ledd
   * (EO-U59 regel 1). Dagene er svaret på kravene og kommer ikke i tillegg til dem (KA-U77).
   */
  gjelder: string[][];
};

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

type Posten = { id: string; gjelder: string | string[]; erstatter?: string[] };

/** Kravene `post` svarer på, og kravene i utsagnene den erstatter, ledd for ledd. */
function kravene(post: Posten, utsagnene: ReadonlyMap<string, Posten>): string[][] {
  const ledd: string[][] = [];
  const lest = new Set<string>();
  for (let naa = [post]; naa.length; ) {
    ledd.push([...new Set(naa.flatMap((p) => p.gjelder))]);
    const foer = new Set(naa.flatMap((p) => p.erstatter ?? []).filter((id) => !lest.has(id)));
    for (const id of foer) lest.add(id);
    naa = [...foer].flatMap((id) => utsagnene.get(id) ?? []);
  }
  return ledd;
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
  const utsagnene = new Map<string, Posten>();
  const sendt = saker.flatMap(({ sakId, u }) =>
    u.journal.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.flatMap((post) => {
            if (post.art === 'post' || post.art === 'avslag') utsagnene.set(post.id, post);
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
          dager: { ...f, sakId, gjelder: kravene(post, utsagnene) },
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
