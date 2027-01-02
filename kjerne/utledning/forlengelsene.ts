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
import { innholdIFristen } from '../spor/frist/format.ts';
import type { BestridtUtsagn, Endringsordrepost, StaaendePost } from '../typer.ts';
import { postenISaken, virksommeBestridelser } from './bestridelsen.ts';
import { ikkeTrukket } from './krevdefrister.ts';
import {
  bestridtAvFristen,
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

/** De bestridte utsagnene det gjeldende fristkravet gjelder, og uten et krav alle om fristen. */
function bestridtOmFristen(u: Utledning): BestridtUtsagn[] {
  const krav = u.spor.frist.gjeldendeKrav;
  return krav
    ? bestridtAvFristkravet(u.bestridelsen?.utsagn ?? [], krav)
    : bestridtAvKravet(ikkeTrukket(u), { spor: 'frist' });
}

const posteneBak = (bestridt: readonly BestridtUtsagn[]): Set<string> =>
  new Set(somStaar(bestridt).map((p) => p.id));

/** Dagene for fristen `fristId` i postene som har den. */
const dageneForFristen = (poster: readonly StaaendePost[], fristId: number | undefined): string[] =>
  poster.flatMap((p) =>
    fristId !== undefined && fristeneI(p).includes(fristId) ? [dageneIPosten(p.id, fristId)] : []
  );

/** Dagene i postene som det gjeldende kravet sier hva skal bli, og uten et krav alle saken bestrider. */
function dageneIKravet(u: Utledning): string[] {
  const krav = u.spor.frist.gjeldendeKrav;
  const bestridt = u.bestridelsen?.utsagn ?? [];
  return krav
    ? innholdIFristen(krav).frister.flatMap((f) =>
        dageneForFristen(somStaar(bestridtAvFristen(bestridt, f)), f.frist_id)
      )
    : somStaar(bestridtOmFristen(u)).flatMap((p) =>
        fristeneI(p).map((fristId) => dageneIPosten(p.id, fristId))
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
 * dagene den krever endret, for svaret sier hva de skal bli (EO-U73 ledd 2).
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
    krevd: new Set(dageneIKravet(u)),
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
            erstattesAv: bestridelsene.flatMap((s) =>
              s.krevd.has(dageneIPosten(post.id, f.fristId)) ? [s.sakId] : []
            ),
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
      for (const i of dageneIKravet(u)) erstattetISakene.add(i);
      continue;
    }
    const medSaken = (f: Forlengelse): MedSaken => ({ ...f, sakId });
    const iSaken = forlengelseneISaken(u);
    ikkeIEndringsordre.push(...iSaken.tattMed.map(medSaken));
    ikkeTattMed.push(...iSaken.ikkeTattMed.map(medSaken));
    const dagene = dageneISaken(u);
    if (!dagene || dagene.grunnlag === 'subsidiaert_til_forholdet') continue;
    const bestridt = u.bestridelsen?.utsagn ?? [];
    const mine = dagene.frister.filter(
      (f) => !bestridtAvFristen(bestridt, f).some((b) => gjoeresOppIEnAnnen(b, sakId, u))
    );
    const { endringer } = dageneEtterSvaret(mine, bestridt);
    iSakene.push(
      ...registrerte(
        endringer.map((e) => ({ ...e.frist, dager: e.blir })),
        dagene.grunnlag
      ).map(medSaken)
    );
    for (const { staar, frist } of endringer)
      for (const i of dageneForFristen(staar, frist.frist_id)) erstattetISakene.add(i);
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
