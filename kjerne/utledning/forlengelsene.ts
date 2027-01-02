/**
 * Dagene i sakene i prosjektet: dem som flytter fristdatoen, og dem som vises for seg (EO-U77, #3505).
 * Dagene i én sak står i `spor/frist/utledning.ts`.
 */

import { forlengelseneISaken, registrerte, type Forlengelse } from '../spor/frist/utledning.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import type { BestridtUtsagn, Endringsordrepost, StaaendePost } from '../typer.ts';
import { virksommeBestridelser } from './bestridelsen.ts';
import {
  bestridtAvFristen,
  bestridtAvFristkravet,
  bestridtAvKravet,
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

/** Dagene i sakene i prosjektet (EO-U77). */
export interface ForlengelseneISakene {
  /** Dagene som flytter fristdatoen: postene i de sendte endringsordrene (EO-U77 punkt 1). */
  iEndringsordrene: Postdager[];
  /** Dagene som er godkjent eller avtalt, og ikke står i en endringsordre ennå (EO-U77 punkt 2). */
  ikkeIEndringsordre: MedSaken[];
  /** Dagene byggherren bare har godkjent subsidiært, uten enighet. */
  ikkeTattMed: MedSaken[];
  utenNyFrist: UtenNyFrist[];
}

const fristeneI = (p: StaaendePost | Endringsordrepost): number[] =>
  p.spor === 'frist' ? p.frister.flatMap((f) => f.frist_id ?? []) : [];

const dageneIPosten = (id: string, fristId: number): string => `${id} ${fristId}`;

/** De bestridte utsagnene det gjeldende fristkravet gjelder. Uten et krav er det alle om fristen (EO-U76 punkt 4). */
function bestridtOmFristen(u: Utledning): BestridtUtsagn[] {
  const krav = u.spor.frist.gjeldendeKrav;
  const bestridt = u.bestridelsen?.utsagn ?? [];
  return krav
    ? bestridtAvFristkravet(bestridt, krav)
    : bestridtAvKravet(bestridt, { spor: 'frist' });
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

/** Dagene i sakene i prosjektet som kjernen forstår. En post som er erstattet, teller ikke (EO-U59 regel 1). */
export function forlengelseneISakene(
  saker: readonly { sakId: string; u: Utledning }[]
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
  const iEndringsordrene = sendt.flatMap(({ sakId, post }) =>
    post.spor === 'frist' && !erstattet.has(post.id)
      ? registrerte(post.frister, 'i_endringsordre').map((f) => ({
          ...f,
          sakId,
          erstattesAv: bestridelsene.flatMap((s) =>
            s.krevd.has(dageneIPosten(post.id, f.fristId)) ? [s.sakId] : []
          ),
          bestridtAv: bestridelsene.flatMap((s) => (s.virksomme.has(post.id) ? [s.sakId] : [])),
        }))
      : []
  );
  const iSakene = saker.map(({ sakId, u }) => {
    const { tattMed, ikkeTattMed } = forlengelseneISaken(u);
    const medSaken = (f: Forlengelse): MedSaken => ({ ...f, sakId });
    return { tattMed: tattMed.map(medSaken), ikkeTattMed: ikkeTattMed.map(medSaken) };
  });
  return {
    iEndringsordrene,
    ikkeIEndringsordre: iSakene.flatMap((s) => s.tattMed),
    ikkeTattMed: iSakene.flatMap((s) => s.ikkeTattMed),
    utenNyFrist: fristeneUtenNyFrist(saker, sendt),
  };
}
