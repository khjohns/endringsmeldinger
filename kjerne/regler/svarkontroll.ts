/**
 * Kontrollene av byggherrens vurderinger i svaret før utregningen (B-13): det svaret kan
 * inneholde etter kategorien og standpunktene. Funksjonene tar kategoriene som tekst og ikke
 * kravet, så `regler/` ikke når `frosset/`. Hver kontroll kaster `UgyldigVurdering`. Kontrollene
 * for vederlaget står i `vederlag.ts` (#1783).
 */

import { UgyldigVurdering } from './feil.ts';
import { kanFrafalle } from './forhold.ts';
import { mangler } from './typer.ts';
import type { Regelsett } from './regelsett.ts';

/**
 * § 32.3 c og § 32.2: svaret på forholdet i kategorien i kravet. Et svar lagt til (`lagtTil`) kan
 * la være å si noe om varselet etter § 32.2 (VS-U119). Står byggherrens innsigelse etter § 32.2 fra
 * et svar før (`innsigelsenStaar`), leses et slikt svar med den (VS-U96 punkt 9), som om varselet
 * kom for sent.
 */
export function kontrollerForholdet(
  v: { resultat?: unknown; grunnlag_varslet_i_tide?: unknown },
  hovedkategori: string | null,
  underkategori: string | null,
  regler: Regelsett,
  lagtTil: boolean,
  innsigelsenStaar: boolean
): void {
  const feil: Record<string, string> = {};
  const resultater = regler.gyldigeForholdsresultater(hovedkategori, underkategori);
  if (!resultater.includes(v.resultat as never))
    feil.resultat = `«${String(v.resultat)}» kan ikke velges i denne kategorien (punkt 32.3 første ledd c)`;
  const iTide = v.grunnlag_varslet_i_tide;
  const varslingsplikt = regler.gjelderVarslingsplikten(hovedkategori, underkategori);
  if (varslingsplikt) {
    if (typeof iTide !== 'boolean' && !(lagtTil && mangler(iTide)))
      feil.grunnlag_varslet_i_tide = 'mangler (punkt 32.2)';
  } else if (iTide !== undefined) {
    feil.grunnlag_varslet_i_tide = 'gjelder bare punkt 32.2';
  }
  const lestMed = lagtTil && mangler(iTide) && innsigelsenStaar;
  if (
    v.resultat === 'paalegg_frafalt' &&
    !feil.resultat &&
    !kanFrafalle({ varslingsplikt, resultater }, iTide === false || lestMed)
  )
    feil.grunnlag_varslet_i_tide = lestMed
      ? 'frafall kan ikke kombineres med innsigelsen fra et svar før om at grunnlaget er varslet for sent, som svaret leses med'
      : 'frafall kan ikke kombineres med at grunnlaget er varslet for sent';
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

/**
 * D-5: dagene byggherren måtte forstå er påkrevd når kravet er spesifisert for sent etter
 * § 33.6.1, og ubesvart (`kontrollerSpesifiseringen`, #2025). Et svar lagt til (`lagtTil`) kan la
 * være å oppgi dem (VS-U88 punkt 11).
 */
export const maatteForstaaUbesvart = (
  v: { spesifisert_krav_ok?: unknown; dager_maatte_forstaa?: unknown },
  lagtTil: boolean
): boolean => !lagtTil && v.spesifisert_krav_ok === false && mangler(v.dager_maatte_forstaa);

/**
 * VS-U4: når spesifiseringen kom for sent, oppgir byggherren dagene byggherren måtte forstå at
 * TE hadde krav på, høyst de vurderte og de krevde (arbeidsvalget i #479). Et svar lagt til
 * (`lagtTil`) kan la være å oppgi dem (VS-U88 punkt 11). Gir dagene, eller `null`.
 */
export function kontrollerSpesifiseringen(
  v: {
    spesifisert_krav_ok?: unknown;
    dager_maatte_forstaa?: unknown;
    dager?: unknown;
  },
  lagtTil = false
): number | null {
  const d = v.dager_maatte_forstaa;
  if (v.spesifisert_krav_ok !== false) {
    if (d != null)
      throw new UgyldigVurdering({
        dager_maatte_forstaa: 'gjelder bare når kravet er spesifisert for sent (punkt 33.6.1)',
      });
    return null;
  }
  const feil = (grunn: string) => new UgyldigVurdering({ dager_maatte_forstaa: grunn });
  if (maatteForstaaUbesvart(v, lagtTil)) throw feil('mangler (punkt 33.6.1)');
  if (mangler(d)) return null;
  if (typeof d !== 'number' || !Number.isInteger(d) || d < 0)
    throw feil('er ikke et helt antall dager');
  // `kontroller` i `regler/frist.ts` har kontrollert at de vurderte dagene er høyst de krevde.
  if (d > (v.dager as number))
    throw feil('er flere enn dagene byggherren godkjenner om kravet kom i tide');
  return d;
}
