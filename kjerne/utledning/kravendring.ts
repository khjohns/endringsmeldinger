import { type Spor, VARSELSPOR } from '../typer.ts';
import { varsleneEtterDato } from '../spor/forhold/utledning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { alleKravene } from './bortfallet.ts';
import type { Utledning } from './typer.ts';
import { varsleneForVederlagskravet } from './varslene.ts';

export interface Kravendring {
  spor: Spor;
  varsel: boolean;
  hva: 'endret' | 'ny_dato' | 'trukket' | 'falt_bort';
}

type Besvart = { spor: Spor; gjelder: string };

function endretIKortBrev(u: Utledning, versjon: number, { spor, gjelder }: Besvart) {
  const krav = u.spor[spor].gjeldendeKrav;
  const poster = new Set<string>();
  const varsler = new Set([gjelder]);
  if (krav?.id === gjelder) {
    if (spor === 'forhold') {
      poster.add(krav.id);
      for (const v of varsleneEtterDato(u, krav)) varsler.add(v.id);
    }
    if (spor === 'vederlag') {
      for (const post of kravposterI(krav)) {
        poster.add(post.id);
        for (const v of post.varsler ?? []) varsler.add(v.id);
      }
      for (const v of varsleneForVederlagskravet(u, krav)) {
        varsler.add(v.id);
        if (v.varsel) varsler.add(v.varsel);
      }
    }
  }

  let hva: 'endret' | 'ny_dato' | null = null;
  for (const h of u.journal) {
    if (h.versjon <= versjon || h.art !== 'dokument' || h.dokument.avsender !== 'TE') continue;
    for (const x of h.dokument.utsagn) {
      switch (x.art) {
        case 'korrigering':
          if (spor === 'forhold') hva = 'ny_dato';
          break;
        case 'retting_av_varseldato':
          if (varsler.has(x.varsel)) hva = 'ny_dato';
          break;
        case 'kunnskapsdato':
          if (varsler.has(x.gjelder)) hva = 'ny_dato';
          break;
        case 'bytte_av_varsel':
        case 'viser_til_varsel': {
          const iKravet =
            x.art === 'bytte_av_varsel'
              ? x.poster.some((id) => poster.has(id))
              : x.gjelder === gjelder;
          if (
            iKravet ||
            x.til.some(
              (v) =>
                VARSELSPOR[v.hjemmel] === spor &&
                (v.id === gjelder || v.henvisning.element === gjelder)
            )
          )
            hva = 'endret';
          break;
        }
      }
    }
  }
  return hva;
}

/** Første berørte svar siden framleggingen, også når en retting er gjort om (GFK-U49, GFK-U50). */
export function kravendringen(
  u: Utledning,
  versjon: number,
  svar: readonly Besvart[]
): Kravendring | null {
  for (const { spor, gjelder } of svar) {
    const sporet = u.spor[spor];
    const varsel = !alleKravene(u, spor).some((k) => k.id === gjelder);
    const bortfall = u.bortfall[gjelder];
    if (bortfall && bortfall.versjon > versjon) {
      const trukket = bortfall.art === 'trekk' && bortfall.spor === spor;
      return { spor, varsel, hva: trukket ? 'trukket' : 'falt_bort' };
    }
    if (sporet.gjeldendeKrav?.id !== gjelder && sporet.krav.some((k) => k.id === gjelder))
      return { spor, varsel, hva: 'endret' };
    const hva = endretIKortBrev(u, versjon, { spor, gjelder });
    if (hva) return { spor, varsel, hva };
  }
  return null;
}
