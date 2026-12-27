import type { Spor } from '../typer.ts';
import { varsleneEtterDato } from '../spor/forhold/utledning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { alleKravene, varseletMedId } from './bortfallet.ts';
import { varselEtter3412KrevesIkke } from './gjeldende.ts';
import { avsluttetAvTe } from './predikater.ts';
import type { Utledning } from './typer.ts';
import { byggerPaaVarselet, trukneKravSomVarsler, varsleneForVederlagskravet } from './varslene.ts';

export interface Kravendring {
  spor: Spor;
  /** Svaret gjelder et varsel og ikke et krav eller påberopelsen. */
  varsel: boolean;
  hva: 'endret' | 'ny_dato' | 'trukket' | 'falt_bort';
}

type Besvart = { spor: Spor; gjelder: string };

/** ID-ene til kravpostene og varslene svaret bygger på. Et brev brukt etter to bestemmelser er to varsler (VS-U146 punkt 8). */
function grunnlaget(u: Utledning, { spor, gjelder }: Besvart) {
  const krav = u.spor[spor].gjeldendeKrav;
  if (krav?.id !== gjelder) return { poster: [], varsler: [gjelder] };
  switch (spor) {
    case 'forhold':
      return { poster: [krav.id], varsler: varsleneEtterDato(u, krav).map((v) => v.id) };
    case 'vederlag': {
      const poster = kravposterI(krav);
      return {
        poster: poster.map((p) => p.id),
        varsler: [
          ...poster.flatMap((p) => (p.varsler ?? []).map((v) => v.id)),
          ...varsleneForVederlagskravet(u, krav).map((v) =>
            v.kilde === 'dokument' ? v.id : (v.varsel ?? v.id)
          ),
        ],
      };
    }
    case 'frist':
      return { poster: [], varsler: [] };
  }
}

/** Varselet svaret gjelder for seg, også når det er et trukket krav. */
function varseletForSeg(u: Utledning, { spor, gjelder }: Besvart) {
  const trukket = trukneKravSomVarsler(u).find((k) => k.id === gjelder);
  return (
    varseletMedId(u, spor, gjelder) ??
    (spor === 'vederlag' && trukket
      ? { id: gjelder, hjemmel: '34.1.2' as const, dokument: trukket.dokument }
      : undefined)
  );
}

/** Varselet etter punkt 33.4 og 34.1.2 vurderes mot når totalentreprenøren ble klar over forholdet (#3631). */
function vurderesMotKlarOver(u: Utledning, svar: Besvart): boolean {
  if (u.spor[svar.spor].gjeldendeKrav?.id === svar.gjelder)
    return svar.spor === 'frist' || (svar.spor === 'vederlag' && !varselEtter3412KrevesIkke(u));
  const hjemmel = varseletForSeg(u, svar)?.hjemmel;
  return hjemmel === '33.4' || hjemmel === '34.1.2';
}

/** Det totalentreprenøren sist har endret i et kort brev etter `versjon`, også når endringen er gjort om. */
function endretIKortBrev(u: Utledning, versjon: number, svar: Besvart) {
  const grunnlag = grunnlaget(u, svar);
  const poster = new Set(grunnlag.poster);
  const varsler = new Set(grunnlag.varsler);
  // Et bytte i et krav som siden er trukket, teller ikke (#3631).
  const staaende = new Set(
    svar.spor === 'vederlag' ? u.spor.vederlag.krav.flatMap(kravposterI).map((p) => p.id) : []
  );
  const klarOverTeller = vurderesMotKlarOver(u, svar);
  let hva: 'endret' | 'ny_dato' | null = null;
  for (const h of u.journal) {
    if (h.versjon <= versjon || h.art !== 'dokument' || h.dokument.avsender !== 'TE') continue;
    for (const x of h.dokument.utsagn) {
      switch (x.art) {
        case 'korrigering':
          if (svar.spor === 'forhold' || (x.felt === 'klar_over_forholdet' && klarOverTeller))
            hva = 'ny_dato';
          break;
        case 'retting_av_varseldato':
          if (varsler.has(x.varsel)) hva = 'ny_dato';
          break;
        case 'kunnskapsdato':
          if (varsler.has(x.gjelder)) hva = 'ny_dato';
          break;
        case 'bytte_av_varsel':
          if (
            x.poster.some((id) => poster.has(id)) ||
            (x.til.some((v) => v.id === svar.gjelder) && x.poster.some((id) => staaende.has(id)))
          )
            hva = 'endret';
          break;
        case 'viser_til_varsel':
          if (x.gjelder === svar.gjelder) hva = 'endret';
          break;
      }
    }
  }
  return hva;
}

/** Om et krav sendt etter `versjon`, eller det gjeldende, bygger på varselet svaret gjelder for seg (VS-U146 punkt 16). */
function etKravByggerPaaVarselet(u: Utledning, versjon: number, { spor, gjelder }: Besvart) {
  if (spor === 'forhold') return false;
  const varsel = varseletForSeg(u, { spor, gjelder });
  if (!varsel) return false;
  const nye = new Set(
    u.journal.flatMap((h) => (h.art === 'dokument' && h.versjon > versjon ? [h.dokument.id] : []))
  );
  // Bare det gjeldende kravet har varslene slik de er etter byttene (VS-U146 punkt 11).
  const { krav, gjeldendeKrav } = u.spor[spor];
  return [
    ...krav.filter((k) => nye.has(k.dokument)),
    ...(gjeldendeKrav ? [gjeldendeKrav] : []),
  ].some((k) => byggerPaaVarselet(u, k, varsel));
}

/** Første berørte svar siden framleggingen, også når en retting er gjort om (GFK-U49, GFK-U50). */
export function kravendringen(
  u: Utledning,
  versjon: number,
  svarene: readonly Besvart[]
): Kravendring | null {
  for (const svar of svarene) {
    const { spor, gjelder } = svar;
    const bortfall = u.bortfall[gjelder];
    const falt = !!bortfall && bortfall.versjon > versjon;
    const erKrav = (!bortfall || falt) && alleKravene(u, spor).some((k) => k.id === gjelder);
    const varsel = !erKrav;
    if (falt) {
      const trukket = bortfall.art === 'trekk' && bortfall.spor === spor;
      return { spor, varsel, hva: trukket ? 'trukket' : 'falt_bort' };
    }
    if (avsluttetAvTe(u)) return { spor, varsel, hva: 'falt_bort' };
    const erstattet = erKrav && u.spor[spor].gjeldendeKrav?.id !== gjelder;
    if (erstattet || (!erKrav && etKravByggerPaaVarselet(u, versjon, svar)))
      return { spor, varsel, hva: 'endret' };
    const hva = endretIKortBrev(u, versjon, svar);
    if (hva) return { spor, varsel, hva };
  }
  return null;
}
