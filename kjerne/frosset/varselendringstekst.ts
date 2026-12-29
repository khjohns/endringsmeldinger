import type { Dokument, Utsagn } from '../typer.ts';
import { KanIkkeUttrykkes, norskDato, type Journalen } from './brevdeler.ts';
import { varseloppslag, type VarselMedSted } from '../format/varselendringer.ts';
import { stedetForVarselet as stedet, kravposterI } from '../spor/vederlag/format.ts';
import { utgiftstypeFoer } from '../spor/vederlag/tekst.ts';
import { VEDERLAGET_I_BLANKETTEN as VEDERLAG } from '../spor/vederlag/ordlyd.ts';
import { VARSELENDRINGENES_ORDLYD } from '../spor/forhold/ordlyd.ts';

/** Det korte brevet om varselet (VS-U146 punkt 11). `j` er brevene før det og brevet selv. */
export function varselendringstekst(
  u: Extract<Utsagn, { art: 'bytte_av_varsel' | 'retting_av_varseldato' }>,
  { j, nytt }: { j: Journalen; nytt: Pick<Dokument, 'id'> }
): string {
  const brevene = j.dokumenter.filter((d) => d.id !== nytt.id);
  const kjente = varseloppslag(brevene).kjente;
  const kjent = (id: string) => {
    const k = kjente.get(id);
    if (!k) throw new KanIkkeUttrykkes(`${id} er ikke et varsel påberopelsen bygger på`);
    return k;
  };
  const omtalt = (v: VarselMedSted) =>
    (v.hjemmel === '32.2' || v.hjemmel === '33.4') && 'dokument' in v.henvisning
      ? j.varselIDokument(v).tekst
      : j.brevet(stedet(v), v.henvisning.dato);
  const medArbeidet = (v: VarselMedSted) => {
    const omtale = VARSELENDRINGENES_ORDLYD.varselet(
      omtalt(v),
      'gjelder' in v ? v.gjelder : undefined
    );
    if (!('utgifter' in v) || !v.utgifter) return omtale;
    const opprinnelig = utgiftstypeFoer(v, j);
    return opprinnelig && opprinnelig !== v.utgifter
      ? omtale + VEDERLAG.andreUtgifterIHenv(opprinnelig)
      : omtale;
  };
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
    const utgifter = u.til.flatMap((v) =>
      'utgifter' in v && v.utgifter && utgiftstypeFoer(v, j) !== v.utgifter ? [v.utgifter] : []
    )[0];
    const bytte = VARSELENDRINGENES_ORDLYD.bytte(
      u.til.map(medArbeidet),
      j.brevet(dokument),
      stedet(fra) === dokument ? null : medArbeidet(fra),
      fra.hjemmel,
      krav.spor === 'vederlag'
        ? VARSELENDRINGENES_ORDLYD.kravpostene(
            kravposterI(krav)
              .filter((p) => u.poster.includes(p.id))
              .map((p) => p.betegnelse)
          )
        : undefined,
      'gjelder' in fra ? fra.gjelder : undefined
    );
    return utgifter ? bytte + VEDERLAG.kravpostenGjelderUtgiftene(utgifter) : bytte;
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
