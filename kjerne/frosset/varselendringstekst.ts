import type { Dokument, Utsagn } from '../typer.ts';
import { KanIkkeUttrykkes, norskDato, type Journalen } from './brevdeler.ts';
import {
  kjenteVarsler,
  kjenteVarslerISpor,
  type VarselMedSted,
} from '../format/varselendringer.ts';
import { stedetForVarselet as stedet, kravposterI } from '../spor/vederlag/format.ts';
import { VARSELENDRINGENES_ORDLYD } from '../spor/forhold/ordlyd.ts';

/** Det korte brevet om varselet (VS-U146 punkt 11). `j` er brevene før det og brevet selv. */
export function varselendringstekst(
  u: Extract<Utsagn, { art: 'bytte_av_varsel' | 'retting_av_varseldato' }>,
  { j, nytt }: { j: Journalen; nytt: Pick<Dokument, 'id'> }
): string {
  const brevene = j.dokumenter.filter((d) => d.id !== nytt.id);
  const kjente = new Map([...kjenteVarslerISpor(brevene, true), ...kjenteVarsler(brevene)]);
  const kjent = (id: string) => {
    const k = kjente.get(id);
    if (!k) throw new KanIkkeUttrykkes(`${id} er ikke et varsel påberopelsen bygger på`);
    return k;
  };
  const omtalt = (v: VarselMedSted) => j.brevet(stedet(v), v.henvisning.dato);
  if (u.art === 'bytte_av_varsel') {
    const krav = brevene
      .flatMap((d) => d.krav)
      .reverse()
      .find(
        (k) =>
          u.poster.includes(k.id) ||
          (k.spor === 'vederlag' && kravposterI(k).some((p) => u.poster.includes(p.id)))
      )!;
    const { dokument } = krav;
    const fra = kjent(u.fra).varsel;
    return VARSELENDRINGENES_ORDLYD.bytte(
      u.til.map(omtalt),
      j.brevet(dokument),
      stedet(fra) === dokument ? null : omtalt(fra),
      fra.hjemmel,
      krav.spor === 'vederlag' ? 'kravposten' : 'påberopelsen'
    );
  }
  const { varsel, oppgittI } = kjent(u.varsel);
  return VARSELENDRINGENES_ORDLYD.retting(
    omtalt(varsel),
    norskDato(u.til),
    j.brevet(oppgittI),
    norskDato(u.fra),
    varsel.hjemmel,
    'gjelder' in varsel ? varsel.gjelder : undefined
  );
}
