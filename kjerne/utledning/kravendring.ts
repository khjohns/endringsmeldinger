import type { Svarvurdering } from '../frosset/byggeklosser.ts';
import { henvisningenErRettet } from './innsigelser.ts';
import type { Spor, Svarhenvisning } from '../typer.ts';
import { sisteDatoopplysning, varsleneEtterDato } from '../spor/forhold/utledning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { alleKravene } from './bortfallet.ts';
import { foresporselsrelasjon } from './foresporsler.ts';
import { avsluttetAvTe } from './predikater.ts';
import type { Utledning } from './typer.ts';
import {
  byggerPaaVarselet,
  fristvarseletSvaretGjelder,
  varseletForSeg,
  varselIdEtter3412,
  varsleneForFristkravet,
  varsleneForVederlagskravet,
} from './varslene.ts';

export interface Kravendring {
  spor: Spor;
  /** Svaret gjelder et varsel og ikke et krav eller påberopelsen. */
  varsel: boolean;
  hva: 'endret' | 'ny_dato' | 'trukket' | 'falt_bort' | 'godtatt_svar';
}

type Besvart = {
  spor: Spor;
  gjelder: string;
  erstatter?: string;
  vurderinger: Svarvurdering;
  henvisninger?: readonly Svarhenvisning[];
};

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
          ...varsleneForVederlagskravet(u, krav).map(varselIdEtter3412),
        ],
      };
    }
    case 'frist':
      return { poster: [], varsler: varsleneForFristkravet(u, krav).map((v) => v.id) };
  }
}

/** Det uttrykkelige valget ved framleggingen (VS-U178). */
function vurderesMotKlarOver(svar: Besvart, hjemmel?: string): boolean {
  if (hjemmel) return hjemmel === '33.4' || hjemmel === '34.1.2';
  if (svar.spor === 'frist') return typeof svar.vurderinger.frist_varsel_ok === 'boolean';
  return svar.spor === 'vederlag' && typeof svar.vurderinger.hovedkrav_varslet_i_tide === 'boolean';
}

/** Også et bytte til mottaksdato kan fjerne kunnskapsdatoen (MM-U59 punkt 10, #3631). */
function endrerKunnskapsdatoen(u: Utledning, dokument: string): boolean {
  const i = u.datoopplysninger.findIndex((d) => d.dokument === dokument);
  if (i < 0) return false;
  return (
    u.datoopplysninger[i]!.felt === 'klar_over_forholdet' ||
    sisteDatoopplysning(
      { datoopplysninger: u.datoopplysninger.slice(0, i) },
      'klar_over_forholdet'
    ) !== null
  );
}

/** Et krav som har vist til varselet etter framleggingen, stopper svaret selv om kravet senere trekkes (#3631). */
function endretIBrev(u: Utledning, versjon: number, svar: Besvart, erKrav: boolean) {
  const varsel = erKrav
    ? undefined
    : svar.spor === 'frist'
      ? fristvarseletSvaretGjelder(u, svar.gjelder, svar.vurderinger)
      : varseletForSeg(u, svar.spor, svar.gjelder);
  const grunnlag = grunnlaget(u, svar);
  const poster = new Set(grunnlag.poster);
  const varsler = new Set(grunnlag.varsler);
  // GFK-U53. Når TE svarer på en av de vurderte forespørslene, kan
  // standpunktet etter 33.6.2 få et annet grunnlag selv om kravet står.
  const foresporsler =
    erKrav && svar.spor === 'frist'
      ? foresporselsrelasjon(u, svar.vurderinger.foresporsler)?.foresporsler
      : undefined;
  const klarOverTeller = vurderesMotKlarOver(svar, varsel?.hjemmel);
  let hva: 'endret' | 'ny_dato' | null = null;
  for (const h of u.journal) {
    if (h.versjon <= versjon || h.art !== 'dokument' || h.dokument.avsender !== 'TE') continue;
    if (klarOverTeller && endrerKunnskapsdatoen(u, h.dokument.id)) hva = 'ny_dato';
    // Les kravet slik det ble sendt, før eventuelle bytter.
    if (
      varsel &&
      h.dokument.krav.some((k) => k.spor === svar.spor && byggerPaaVarselet(u, k, varsel))
    )
      return 'endret';
    for (const x of h.dokument.utsagn) {
      switch (x.art) {
        case 'aksept':
          if (x.gjelder === svar.erstatter) return 'godtatt_svar';
          break;
        case 'foresporselssvar':
          if (foresporsler?.some((f) => x.svarer_paa.some((h) => h.element === f.element)))
            return 'endret';
          break;
        case 'korrigering':
          if (svar.spor === 'forhold') hva = 'ny_dato';
          break;
        case 'retting_av_varseldato':
          if (varsler.has(x.varsel)) hva = 'ny_dato';
          break;
        case 'kunnskapsdato':
          if (varsler.has(x.gjelder)) hva = 'ny_dato';
          break;
        case 'bytte_av_varsel':
          if (x.poster.some((id) => poster.has(id)) || x.til.some((v) => v.id === svar.gjelder))
            hva = 'endret';
          break;
        case 'viser_til_varsel':
          if (x.gjelder === svar.gjelder) hva = 'endret';
          if (varsel?.hjemmel === '34.1.2') {
            const krav = alleKravene(u, 'vederlag').find((k) => k.id === x.gjelder);
            if (krav && byggerPaaVarselet(u, krav, varsel)) return 'endret';
          }
          break;
      }
    }
  }
  return hva;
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
    if (erstattet || svar.henvisninger?.some((valg) => henvisningenErRettet(u, valg)))
      return { spor, varsel, hva: 'endret' };
    const hva = endretIBrev(u, versjon, svar, erKrav);
    if (hva) return { spor, varsel, hva };
  }
  return null;
}
