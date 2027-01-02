/**
 * Det totalentreprenøren har sagt om postene og avslagene saken bestrider, og om
 * bestridelsen er over (EO-U76, EO-U93 til EO-U97).
 */

import { dokumenterI } from '../format/leser.ts';
import { KRAVSPOR, type BestridtUtsagn, type Krav } from '../typer.ts';
import { alleKravene } from './bortfallet.ts';
import { gjelderSammePost, utsagneneDetGjelder } from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';

/** Et krav, et trekk eller en aksept: postene det gjelder, og dem som er bestridt etterpå. */
interface OmPostene {
  gjelder: BestridtUtsagn[];
  bestridt: BestridtUtsagn[];
}

/**
 * Det totalentreprenøren har sagt om postene, i rekkefølgen i journalen. Byggherrens svar er ikke med
 * (EO-U93). Etter at saken inngår i en ny endringsordre, kommer det ikke mer (EO-U49 punkt 12).
 */
function sagtOmPostene(u: Utledning, alle: readonly BestridtUtsagn[]): OmPostene[] {
  const krevdI = (krav: readonly Krav[]) =>
    krav.flatMap((k) => utsagneneDetGjelder(alle, { krav: k }));

  /** Kravene som faller bort med trekket eller med innsigelsen etter punkt 32.2 (EO-U94, EO-U95). */
  const bortfallet = (utsagn: string): OmPostene => ({
    gjelder: krevdI(
      KRAVSPOR.flatMap((n) => alleKravene(u, n)).filter((k) => u.bortfall[k.id]?.utsagn === utsagn)
    ),
    bestridt: [],
  });

  const aksepten = (id: string): OmPostene[] => {
    const svar = u.svar[id]?.svar;
    const krav = svar && alleKravene(u, svar.spor).find((k) => k.id === svar.gjelder);
    if (!krav) return [];
    const gjelder = utsagneneDetGjelder(alle, { krav });
    const avslaatt = utsagneneDetGjelder(alle, { krav, avslag: svar });
    return [{ gjelder, bestridt: gjelder.filter((b) => !avslaatt.includes(b)) }];
  };

  // En post som er ute av kravet, er trukket (EO-U76 punkt 1, EO-U97).
  const kravet = (k: Krav): OmPostene => {
    const versjonene = alleKravene(u, k.spor);
    const tidligere = versjonene.slice(
      0,
      versjonene.findIndex((x) => x.id === k.id)
    );
    return { gjelder: krevdI(tidligere), bestridt: krevdI([k]) };
  };

  return [...dokumenterI(u.journal)].flatMap((d) => [
    ...d.utsagn.flatMap((x) => [
      bortfallet(x.id),
      ...(x.art === 'aksept' ? aksepten(x.gjelder) : []),
      // EO-U95, EO-U96.
      ...(x.art === 'trekk_av_bestridelse'
        ? [{ gjelder: alle.filter((b) => x.utsagn.includes(b.id)), bestridt: [] }]
        : []),
    ]),
    ...d.krav.map(kravet),
  ]);
}

/** Utsagnene der bestridelsen er over, til totalentreprenøren bestrider dem igjen (EO-U76, EO-U93 til EO-U97). */
export function erOver(u: Utledning, alle: readonly BestridtUtsagn[]): ReadonlySet<BestridtUtsagn> {
  const over = new Set<BestridtUtsagn>();
  for (const { gjelder, bestridt } of sagtOmPostene(u, alle)) {
    for (const b of alle) {
      if (gjelder.some((x) => gjelderSammePost(b, x))) over.add(b);
      if (bestridt.some((x) => gjelderSammePost(b, x))) over.delete(b);
    }
  }
  return over;
}
