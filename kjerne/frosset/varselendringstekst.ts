import type { Dokument, Utsagn, VarselIPaaberopelsen } from '../typer.ts';
import { KanIkkeUttrykkes, norskDato, type Journalen } from './brevdeler.ts';
import { kjenteVarsler } from '../format/varselendringer.ts';
import { stedet } from '../spor/forhold/format.ts';
import { VARSELENDRINGENES_ORDLYD } from '../spor/forhold/ordlyd.ts';

/** Det korte brevet om varselet (VS-U146 punkt 11). `j` er brevene før det og brevet selv. */
export function varselendringstekst(
  u: Extract<Utsagn, { art: 'bytte_av_varsel' | 'retting_av_varseldato' }>,
  { j, nytt }: { j: Journalen; nytt: Pick<Dokument, 'id'> }
): string {
  const kjente = kjenteVarsler(j.dokumenter.filter((d) => d.id !== nytt.id));
  const kjent = (id: string) => {
    const k = kjente.get(id);
    if (!k) throw new KanIkkeUttrykkes(`${id} er ikke et varsel påberopelsen bygger på`);
    return k;
  };
  const omtalt = (v: VarselIPaaberopelsen) => j.brevet(stedet(v), v.henvisning.dato);
  if (u.art === 'bytte_av_varsel') {
    const { dokument } = j.krav(u.poster[0]!);
    const fra = kjent(u.fra).varsel;
    return VARSELENDRINGENES_ORDLYD.bytte(
      u.til.map(omtalt),
      j.brevet(dokument),
      stedet(fra) === dokument ? null : omtalt(fra)
    );
  }
  const { varsel, oppgittI } = kjent(u.varsel);
  return VARSELENDRINGENES_ORDLYD.retting(
    omtalt(varsel),
    norskDato(u.til),
    j.brevet(oppgittI),
    norskDato(u.fra)
  );
}
