/** Stridene et brev har med journalen før det (MM-U43 punkt 6). */

import { erVarselsvar } from '../format/leser.ts';
import { fristvarseletsHjemmel } from '../spor/frist/format.ts';
import { varseletForSeg, varslerEtter336 } from './varslene.ts';
import type { Dokument, Krav, Svar, Utsagn as Utsagnet } from '../typer.ts';
import { akseptenStrider } from './aksepten.ts';
import { kontrollerI } from './kontroller.ts';
import type { Utledning } from './typer.ts';

/** Utsagnene som kan endre utfallet (KA-U11). */
const ENDRER_UTFALLET = new Set<string>(['aksept', 'trekk', 'varsel']);

/** Utsagnene som viser til varslene en påberopelse eller et vederlagskrav bygger på, og prøves mot dem
 * (`avvikIVarslene`, `avvikIVederlagsvarslene`). */
const GJELDER_VARSLENE = new Set<string>([
  'bytte_av_varsel',
  'retting_av_varseldato',
  'viser_til_varsel',
]);

/**
 * Brevet kan stride mot journalen før det: det har et krav, et svar eller et utsagn som kan endre
 * utfallet, eller gjelder varslene. Andre brev utleder ikke saken på nytt (#400).
 */
export const kanStride = (d: Dokument): boolean =>
  d.krav.length > 0 ||
  d.svar.length > 0 ||
  d.utsagn.some((x) => ENDRER_UTFALLET.has(x.art) || GJELDER_VARSLENE.has(x.art));

/**
 * MM-U43 punkt 6: grunnene til at brevet ikke kan forstås i samsvar med journalen før det: noe som
 * endrer utfallet når saken inngår i en sendt endringsordre (OV-U144 punkt 1), et svar på et krav som er
 * falt bort, eller en aksept av det, og en aksept av et frafall (GR-U9) eller av et svar partene er
 * enige om (GR-U8). Kontrollen gjelder ikke vilkårene for å sende, så en strengere forutsetning senere
 * gjør ikke et eldre brev uforstått.
 */
export const strid = (d: Dokument, u: Utledning): string[] =>
  [
    ...d.krav.map((k) => kravetStrider(k, u)),
    ...d.svar.map((s) => svaretStrider(s, u)),
    ...d.utsagn.map((x) => utsagnetStrider(x, u)),
  ].filter((x) => x !== null);

const sperret = (u: Utledning): string | null =>
  u.inngaarIEndringsordre
    ? 'saken inngår i en endringsordre byggherren har sendt (EO-U49 punkt 12)'
    : null;

function kravetStrider(k: Krav, u: Utledning): string | null {
  const l = sperret(u);
  if (l) return `en kravversjon etter at ${l}`;
  const poster = kontrollerI(k.spor).kravet(k, u.spor[k.spor].krav, u.bortfalt[k.spor].krav);
  return poster ? `en kravversjon som ${poster}` : null;
}

function svaretStrider(s: Svar, u: Utledning): string | null {
  const l = sperret(u);
  if (l) return `et svar etter at ${l}`;
  if (erVarselsvar(s)) {
    const falt = u.bortfall[s.gjelder];
    if (s.spor === 'frist' && !s.bareVarselet) {
      const hjemmel = fristvarseletsHjemmel(s);
      if (hjemmel === '33.6.1' || hjemmel === '33.6.2')
        return !u.spor.frist.gjeldendeKrav &&
          varslerEtter336(u).some((v) => v.id === s.gjelder && v.hjemmel === hjemmel)
          ? null
          : 'et eget svar uten et fritt varsel etter punkt ' + hjemmel;
      return varseletForSeg(u, 'frist', s.gjelder)?.hjemmel === '33.4'
        ? null
        : 'et svar uten et eget varsel etter punkt 33.4';
    }
    if (s.spor === 'vederlag' && (falt?.art !== 'trekk' || falt.spor === 'vederlag')) return null;
  }
  return u.bortfall[s.gjelder] ? 'et svar på et krav etter at det er falt bort (OV-U144)' : null;
}

function utsagnetStrider(x: Utsagnet, u: Utledning): string | null {
  // VS-U146 punkt 7: en stengt sak tar ikke imot et bytte (EO-U49 punkt 12), men en rettet dato.
  if (!ENDRER_UTFALLET.has(x.art) && x.art !== 'bytte_av_varsel' && x.art !== 'viser_til_varsel')
    return null;
  const l = sperret(u);
  if (l) return `${x.art} etter at ${l}`;
  return x.art === 'aksept' ? akseptenStrider(u.svar[x.gjelder]?.svar, x.gjelder, u) : null;
}
