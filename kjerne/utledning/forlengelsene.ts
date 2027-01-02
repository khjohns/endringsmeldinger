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
import { fristnoekkel, innholdIFristen } from '../spor/frist/format.ts';
import type { BestridtUtsagn, Endringsordrepost, StaaendePost } from '../typer.ts';
import { endretAv, postenISaken, sistBestridt, virksommeBestridelser } from './bestridelsen.ts';
import { alleKravene } from './bortfallet.ts';
import { bestridtAvKravet, dageneEtterSvaret, erstattesMed, somStaar } from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';

type MedSaken = Forlengelse & { sakId: string };

/** Dagene i en post i en sendt endringsordre. */
export type Postdager = MedSaken & {
  /** Sakene der kravet sier hva dagene skal bli, også når bestridelsen er opphevet (EO-U76 punkt 4). */
  erstattesAv: string[];
  /** Sakene som bestrider posten nå (EO-U76 punkt 1). */
  bestridtAv: string[];
};

/** En frist der ny frist ikke vises ved kravet i saken. `null` er alle fristene. */
export interface UtenNyFrist {
  sakId: string;
  fristId: number | null;
}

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
  utenNyFrist: UtenNyFrist[];
}

const fristeneI = (p: StaaendePost | Endringsordrepost): number[] =>
  p.spor === 'frist' ? p.frister.flatMap((f) => f.frist_id ?? []) : [];

const dageneIPosten = (id: string, fristId: number): string => `${id} ${fristId}`;

const bestridtOmFristen = (u: Utledning): BestridtUtsagn[] =>
  bestridtAvKravet(u.bestridelsen?.utsagn ?? [], { spor: 'frist' });

const posteneBak = (bestridt: readonly BestridtUtsagn[]): Set<string> =>
  new Set(somStaar(bestridt).map((p) => p.id));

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

/** ID-ene til postene bak det bestridte utsagnet, eller ID-en til et avslag uten en post bak seg. */
const posteneI = (b: BestridtUtsagn): string[] =>
  b.staar?.length ? b.staar.map((p) => p.id) : [b.id];

/** Fristene hver post gjelder. For et avslag uten post er det fristene i kravet som ble avslått. */
function fristenePerPost(saker: readonly { u: Utledning }[]): ReadonlyMap<string, Set<string>> {
  const kravene = new Map(
    saker.flatMap(({ u }) => alleKravene(u, 'frist')).map((k) => [k.id, innholdIFristen(k).frister])
  );
  const perPost = new Map<string, Set<string>>();
  for (const { u } of saker)
    for (const h of u.journal)
      for (const x of h.art === 'dokument' ? h.dokument.utsagn : []) {
        const fristene =
          x.art === 'avslag'
            ? kravene.get(x.gjelder)
            : x.art === 'post' && x.spor === 'frist'
              ? x.frister
              : undefined;
        if (fristene) perPost.set(x.id, new Set(fristene.map(fristnoekkel)));
      }
  return perPost;
}

/**
 * Saken som avgjør dagene i hver post, slik at posten telles én gang (EO-U73, EO-U77 punkt 4):
 * den siste saken som bestred posten, når den bestrider posten nå, når en ny endringsordre har gjort
 * opp posten der (EO-U92), eller når byggherrens svar endrer den. Ellers gjelder den forrige.
 * `null` når dagene i posten står. Saken fullmakten regnes i, går foran for postene den bestrider.
 */
function sakenSomAvgjoer(
  saker: readonly { sakId: string; u: Utledning }[],
  verdsettes: string | undefined
): ReadonlyMap<string, string | null> {
  const bestridt = saker
    .flatMap(({ sakId, u }) => {
      const utsagnene = bestridtOmFristen(u);
      const { gjeldendeKrav: krav, gjeldendeSvar: svar } = u.spor.frist;
      const grunnlag = dageneISaken(u)?.grunnlag;
      const endret =
        krav && svar && grunnlag && grunnlag !== 'subsidiaert_til_forholdet'
          ? endretAv(utsagnene, krav, svar)
          : [];
      return utsagnene.flatMap((b) => {
        const endrer = endret.includes(b);
        return sakId === verdsettes || endrer || postenISaken(b, u)
          ? [{ sakId, b, endrer, sist: sistBestridt(u, b) }]
          : [];
      });
    })
    .sort(
      (a, b) =>
        Number(a.sakId === verdsettes) - Number(b.sakId === verdsettes) ||
        (a.sist < b.sist ? -1 : a.sist > b.sist ? 1 : 0)
    );
  return new Map(
    bestridt.flatMap(({ sakId, b, endrer }) =>
      posteneI(b).map((id) => [id, endrer || sakId === verdsettes ? sakId : null] as const)
    )
  );
}

/**
 * Fristene der ny frist ikke vises ved kravet: en sendt endringsordre har svart på det, eller posten
 * saken har bestridt, er erstattet uten at kravet er besvart. Det gjelder fristene i posten og i den nye.
 */
const fristeneUtenNyFrist = (
  saker: readonly { sakId: string; u: Utledning }[],
  sendt: readonly { post: Endringsordrepost }[]
): UtenNyFrist[] =>
  saker.flatMap(({ sakId, u }): UtenNyFrist[] => {
    if (u.inngaarIEndringsordre) return [{ sakId, fristId: null }];
    const bestridt = new Set(erstattesMed(bestridtOmFristen(u)));
    const nye = sendt.filter(({ post }) => post.erstatter?.some((id) => bestridt.has(id)));
    const erstattet = new Set(nye.flatMap(({ post }) => post.erstatter ?? []));
    const fristene = [
      ...somStaar(bestridtOmFristen(u))
        .filter((p) => erstattet.has(p.id))
        .flatMap(fristeneI),
      ...nye.flatMap(({ post }) => fristeneI(post)),
    ];
    return [...new Set(fristene)].map((fristId) => ({ sakId, fristId }));
  });

/**
 * Dagene i sakene i prosjektet som kjernen forstår. En post som er erstattet, teller ikke (EO-U59
 * regel 1). `verdsettes` er saken fullmakten regnes i. Dagene i den er ikke med, og heller ikke
 * postene den bestrider, for svaret sier hva de dagene skal bli (EO-U73 ledd 2).
 */
export function forlengelseneISakene(
  saker: readonly { sakId: string; u: Utledning }[],
  verdsettes?: string
): ForlengelseneISakene {
  const sendt = saker.flatMap(({ sakId, u }) =>
    u.journal.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.flatMap((post) => (post.art === 'post' ? [{ sakId, post }] : []))
        : []
    )
  );
  const bestridelsene = saker.map(({ sakId, u }) => ({
    sakId,
    alle: posteneBak(bestridtOmFristen(u)),
    virksomme: posteneBak(bestridtAvKravet(virksommeBestridelser(u), { spor: 'frist' })),
  }));
  const erstattet = new Set(sendt.flatMap(({ post }) => post.erstatter ?? []));
  const postene = sendt.flatMap(({ sakId, post }) =>
    post.spor === 'frist' && !erstattet.has(post.id)
      ? registrerte(post.frister, 'i_endringsordre').map((f) => ({
          i: dageneIPosten(post.id, f.fristId),
          dager: {
            ...f,
            sakId,
            erstattesAv: bestridelsene.flatMap((s) => (s.alle.has(post.id) ? [s.sakId] : [])),
            bestridtAv: bestridelsene.flatMap((s) => (s.virksomme.has(post.id) ? [s.sakId] : [])),
          },
        }))
      : []
  );
  const ikkeIEndringsordre: MedSaken[] = [];
  const ikkeTattMed: MedSaken[] = [];
  const iSakene: MedSaken[] = [];
  const erstattetISakene = new Set<string>();
  const avgjoer = sakenSomAvgjoer(saker, verdsettes);
  const fristeneTil = fristenePerPost(saker);
  for (const { sakId, u } of saker) {
    const bestridt = bestridtOmFristen(u);
    const poster = [...new Set(bestridt.flatMap(posteneI))];
    if (sakId === verdsettes) {
      for (const p of somStaar(bestridt))
        for (const fristId of fristeneI(p)) erstattetISakene.add(dageneIPosten(p.id, fristId));
      continue;
    }
    const medSaken = (f: Forlengelse): MedSaken => ({ ...f, sakId });
    const iSaken = forlengelseneISaken(u);
    ikkeIEndringsordre.push(...iSaken.tattMed.map(medSaken));
    ikkeTattMed.push(...iSaken.ikkeTattMed.map(medSaken));
    const avgjoeres = (id: string) => avgjoer.get(id) === sakId;
    /**
     * Dagene for fristen avgjøres i saken: for alle postene med fristen, siden dagene gjelder dem
     * samlet (EO-U73), eller for en av postene når ingen av dem har fristen.
     */
    const avgjoeresHer = (fristId: number): boolean => {
      const noekkel = fristnoekkel({ frist_id: fristId, navn: '' });
      const medFristen = poster.filter((id) => fristeneTil.get(id)?.has(noekkel));
      return medFristen.length ? medFristen.every(avgjoeres) : poster.some(avgjoeres);
    };
    const oppgjoeret = oppgjoeretISaken(u);
    iSakene.push(
      ...oppgjoeret.dager.filter((f) => !poster.length || avgjoeresHer(f.fristId)).map(medSaken)
    );
    for (const p of oppgjoeret.erstattet)
      for (const fristId of fristeneI(p))
        if (avgjoeresHer(fristId)) erstattetISakene.add(dageneIPosten(p.id, fristId));
  }
  return {
    iEndringsordrene: postene.map((p) => p.dager),
    forFullmakten: [
      ...postene.flatMap((p) => (erstattetISakene.has(p.i) ? [] : [p.dager])),
      ...iSakene,
    ],
    ikkeIEndringsordre,
    ikkeTattMed,
    utenNyFrist: fristeneUtenNyFrist(saker, sendt),
  };
}
