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
import type { BestridtUtsagn, Endringsordrepost, StaaendePost } from '../typer.ts';
import { postenISaken, virksommeBestridelser } from './bestridelsen.ts';
import { ikkeTrukket } from './krevdefrister.ts';
import {
  bestridtAvFristkravet,
  bestridtAvKravet,
  dageneEtterSvaret,
  erstattesMed,
  somStaar,
} from './oppgjoeret.ts';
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

/**
 * De bestridte utsagnene det gjeldende fristkravet gjelder, og uten et krav alle om fristen. Dagene i en post
 * bestridelsen er trukket for, står i endringsordren (EO-U96).
 */
const bestridtOmFristen = (u: Utledning): BestridtUtsagn[] => iFristkravet(u, ikkeTrukket(u));

function iFristkravet(u: Utledning, utsagnene: readonly BestridtUtsagn[]): BestridtUtsagn[] {
  const krav = u.spor.frist.gjeldendeKrav;
  return krav
    ? bestridtAvFristkravet(utsagnene, krav)
    : bestridtAvKravet(utsagnene, { spor: 'frist' });
}

const posteneBak = (bestridt: readonly BestridtUtsagn[]): Set<string> =>
  new Set(somStaar(bestridt).map((p) => p.id));

/**
 * Det dagene i saken gjør med postene den bestrider (EO-U73): fristene i dem som ikke teller lenger, og
 * dagene som gjelder i stedet. Uten en post som står bak bestridelsen, er det dagene i saken.
 */
function oppgjoeretISaken(u: Utledning): {
  erstattet: { post: string; fristId: number }[];
  dager: Forlengelse[];
} {
  const dagene = dageneISaken(u);
  const bestridt = bestridtOmFristen(u);
  const poster = somStaar(bestridt);
  if (!dagene || dagene.grunnlag === 'subsidiaert_til_forholdet' || !poster.length)
    return { erstattet: [], dager: forlengelseneISaken(u).tattMed };
  const { staar, endringer } = dageneEtterSvaret(dagene.frister, bestridt);
  const staaende = new Set(staar.map((p) => p.id));
  const blir = endringer.flatMap((e) =>
    e.spor === 'frist' ? [{ ...e.frist, dager: e.blir }] : []
  );
  const iSvaret = new Set(blir.map((f) => f.frist_id));
  return {
    erstattet: poster.flatMap((p) =>
      staaende.has(p.id)
        ? []
        : fristeneI(p).flatMap((fristId) => (iSvaret.has(fristId) ? [{ post: p.id, fristId }] : []))
    ),
    dager: registrerte(blir, dagene.grunnlag),
  };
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
    alle: posteneBak(iFristkravet(u, u.bestridelsen?.utsagn ?? [])),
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
  // EO-U92 og EO-U77 punkt 4: posten gjøres opp i den siste saken som bestred den i samme
  // endringsordre. Et avslag i en senere endringsordre bestrides for seg.
  const gjoeresOppIEnAnnen = (b: BestridtUtsagn, sakId: string, { bestridelsen }: Utledning) =>
    saker.some(
      (s) =>
        s.sakId !== sakId &&
        s.u.bestridelsen?.endringsordre === bestridelsen?.endringsordre &&
        postenISaken(b, s.u) !== null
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
    const bestridt = bestridtOmFristen(u);
    const andres = bestridt.filter((b) => gjoeresOppIEnAnnen(b, sakId, u));
    if (andres.length && andres.length === bestridt.length) continue;
    const oppgjoeret = oppgjoeretISaken(u);
    const iEnAnnenSak = new Set(somStaar(andres).flatMap(fristeneI));
    iSakene.push(...oppgjoeret.dager.filter((f) => !iEnAnnenSak.has(f.fristId)).map(medSaken));
    for (const { post, fristId } of oppgjoeret.erstattet)
      if (!iEnAnnenSak.has(fristId)) erstattetISakene.add(dageneIPosten(post, fristId));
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
