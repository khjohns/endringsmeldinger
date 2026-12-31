/**
 * Kontrollene av byggherrens vurderinger i svaret før utregningen (B-13): det svaret kan
 * inneholde etter kategorien og standpunktene. Funksjonene tar kategoriene som tekst og ikke
 * kravet, så `regler/` ikke når `frosset/`. Hver kontroll kaster `UgyldigVurdering`. Kontrollene
 * for vederlaget står i `vederlag.ts` (#1783).
 */

import { UgyldigVurdering } from './feil.ts';
import { mangler } from './typer.ts';
import type { Regelsett } from './regelsett.ts';
import { MENER_OM_VARSELET } from '../typer.ts';

/**
 * § 32.3 c og § 32.2: svaret på forholdet i kategorien i kravet. Byggherren må svare på om varselet
 * kom i tide der varslingsplikten gjelder, og kan gjøre innsigelsen i alle kategoriene (VS-U167).
 */
export function kontrollerForholdet(
  v: { resultat?: unknown; grunnlag_varslet_i_tide?: unknown; mener_om_varselet?: unknown },
  hovedkategori: string | null,
  underkategori: string | null,
  regler: Regelsett
): void {
  const feil: Record<string, string> = {};
  const resultater = regler.gyldigeForholdsresultater(hovedkategori, underkategori);
  if (!resultater.includes(v.resultat as never))
    feil.resultat = `«${String(v.resultat)}» kan ikke velges i denne kategorien (punkt 32.3 første ledd c)`;
  const iTide = v.grunnlag_varslet_i_tide;
  const paakrevd = regler.gjelderVarslingsplikten(hovedkategori, underkategori);
  if (typeof iTide !== 'boolean' && (paakrevd || iTide !== undefined))
    feil.grunnlag_varslet_i_tide = 'mangler (punkt 32.2)';
  const mener = v.mener_om_varselet;
  if (mener !== undefined) {
    if (iTide !== false)
      feil.mener_om_varselet = 'gjelder bare når byggherren har en innsigelse etter punkt 32.2';
    else if (!MENER_OM_VARSELET.some((m) => m === mener))
      feil.mener_om_varselet = `«${String(mener)}» kan ikke velges (punkt 32.2)`;
  }
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

/**
 * D-5: dagene byggherren måtte forstå er påkrevd når kravet er spesifisert for sent etter
 * § 33.6.1, og ubesvart (`kontrollerSpesifiseringen`, #2025).
 */
export const maatteForstaaUbesvart = (v: {
  spesifisert_krav_ok?: unknown;
  dager_maatte_forstaa?: unknown;
}): boolean => v.spesifisert_krav_ok === false && mangler(v.dager_maatte_forstaa);

/**
 * VS-U4: når spesifiseringen kom for sent, oppgir byggherren dagene byggherren måtte forstå at
 * TE hadde krav på, høyst de vurderte og de krevde (arbeidsvalget i #479). Gir dagene, eller `null`.
 */
export function kontrollerSpesifiseringen(v: {
  spesifisert_krav_ok?: unknown;
  dager_maatte_forstaa?: unknown;
  dager?: unknown;
}): number | null {
  const d = v.dager_maatte_forstaa;
  if (v.spesifisert_krav_ok !== false) {
    if (d != null)
      throw new UgyldigVurdering({
        dager_maatte_forstaa: 'gjelder bare når kravet er spesifisert for sent (punkt 33.6.1)',
      });
    return null;
  }
  const feil = (grunn: string) => new UgyldigVurdering({ dager_maatte_forstaa: grunn });
  if (maatteForstaaUbesvart(v)) throw feil('mangler (punkt 33.6.1)');
  if (typeof d !== 'number' || !Number.isInteger(d) || d < 0)
    throw feil('er ikke et helt antall dager');
  // `kontroller` i `regler/frist.ts` har kontrollert at de vurderte dagene er høyst de krevde.
  if (d > (v.dager as number))
    throw feil('er flere enn dagene byggherren godkjenner om kravet kom i tide');
  return d;
}

export function kontrollerAntallVedTap(tall: unknown): asserts tall is number | undefined {
  if (tall !== undefined && (typeof tall !== 'number' || !Number.isInteger(tall) || tall < 0))
    throw new UgyldigVurdering({ hvis_tapt: 'må være et helt antall dager, minst 0' });
}

/** VS-U169. Ved tap gjelder ett tall, også når begge innsigelsene fører frem. */
export function kontrollerTapstallet(
  tall: unknown,
  tap: boolean,
  begrenset: number | null,
  ellers: number,
  hindret: boolean
): void {
  if (tall === undefined) return;
  const feil = (grunn: string) => new UgyldigVurdering({ hvis_tapt: grunn });
  if (!tap) throw feil('gjelder bare ved tap etter punkt 33.4 eller 33.6.2');
  kontrollerAntallVedTap(tall);
  if (!hindret && tall > 0) throw feil('må være 0 når fremdriften ikke er hindret');
  if (tall > (begrenset ?? ellers))
    throw feil(
      begrenset === null
        ? 'er flere enn dagene byggherren ellers godkjenner'
        : 'er flere enn dagene byggherren måtte forstå etter punkt 33.6.1'
    );
}
