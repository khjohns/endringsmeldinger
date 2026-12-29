/**
 * Frysingen av svaret på forholdet: standpunktene i svaret, grunnene som gjelder for kravene, om svaret avklarer forholdet eller blir en endringsordre, og kontrollen av byggherrens
 * vurderinger (B-13). `frosset/standpunkt.ts` slår opp her gjennom `FRYSING`, og
 * `frosset/utregning.ts` gjennom `UTREGNING` (#1783).
 */

import type { Subsidiaergrunn } from '../../regler/forhold.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import { kontrollerForholdet } from '../../regler/svarkontroll.ts';
import {
  avvisUkjenteFelt,
  standpunktet,
  type Svarinnhold,
  type Svarsfrysing,
  type Svarsutregning,
  type Svarvurdering,
} from '../../frosset/byggeklosser.ts';
import { godkjennerForholdet, kategori } from './format.ts';
import type { Beslutningsgrunnlag, Krav, Svar } from '../../typer.ts';

/**
 * Hvorfor svarene på vederlag og frist er subsidiære til svaret på påberopelsen, etter
 * standpunktene i brevet om forholdet (vedtaket 05.10, MM-U9). Utledningen og
 * brevteksten (A2) leser det samme.
 */
export function grunnerFraForholdet(svar: Svarinnhold): Subsidiaergrunn[] {
  const ut: Subsidiaergrunn[] = [];
  if (preklusjonPaaberopt(svar)) ut.push('prekludert');
  if (standpunktet(svar, 'forhold')?.resultat === 'avslaatt') ut.push('avslaatt');
  return ut;
}

/**
 * GR-U7: byggherren har godkjent forholdet uten virksom preklusjon etter § 32.2,
 * eller frafalt pålegget. Leses av standpunktene i brevet om forholdet.
 */
export function forholdetErAvklart(svar: Svarinnhold): boolean {
  const resultat = standpunktet(svar, 'forhold')?.resultat;
  return !preklusjonPaaberopt(svar) && (resultat === 'godkjent' || resultat === 'paalegg_frafalt');
}

/**
 * MM-U13: byggherren påberoper prinsipalt preklusjon etter § 32.2 i svaret på
 * forholdet.
 * Rettidigheten i forholdet er alltid etter § 32.2 (`HJEMMEL`).
 */
export const preklusjonPaaberopt: (svar: Svarinnhold, grunnlag?: Beslutningsgrunnlag) => boolean = (
  svar
) => {
  return svar.spor === 'forhold' && standpunktet(svar, 'rettidighet')?.iTide === false;
};

/**
 * Et svar på forholdet i et brev sendt i appen er en endringsordre etter § 32.3
 * første ledd a: svaret godkjenner hele kravet uten påberopt preklusjon
 * (sammenfall, GR-U10), og § 32.2 gjaldt kategorien (GR-U11, GR-U12). Leses av
 * det frosne beslutningsgrunnlaget. Et nytt svar er ikke en ny endringsordre når byggherren alt har gitt en
 * i saken (GR-U46), så bare det første av svarene er det (`endringsordrenI`).
 */
export function godkjennerEndringen(b: Beslutningsgrunnlag): boolean {
  return b.sammenfall && b.varslingsplikt === true;
}

/** Svaret som ga endringsordren, eller `null`. `svarene` er svarene på forholdet i rekkefølgen i journalen. */
export const endringsordrenI = (svarene: readonly Svar[]): Svar | null =>
  svarene.find((s) => godkjennerEndringen(s.beslutningsgrunnlag)) ?? null;

export function standpunkteneGodkjennerForholdet(svar: Svarinnhold): boolean {
  return godkjennerForholdet(standpunktet(svar, 'forhold')?.resultat, preklusjonPaaberopt(svar));
}

export const FRYSING_I_FORHOLDET = {
  utfall: () => ({}),
  godkjennerHeleKravet: standpunkteneGodkjennerForholdet,
  vilkaar: null,
} satisfies Svarsfrysing;

// ---------- Utregningen av svaret (B-13) ----------

/** Forholdet har ingen utregning, bare kontrollen av vurderingene (§ 32.2 og § 32.3). */
function regnUtForhold(v: Svarvurdering, krav: Krav, regler: Regelsett): Record<string, unknown> {
  avvisUkjenteFelt(v, FORHOLDSVURDERINGER, 'forholdet');
  const { hovedkategori, underkategori } = kategori(krav);
  kontrollerForholdet(v, hovedkategori, underkategori, regler);
  return {};
}

/** Feltene kjernen leser i vurderingene i svaret på forholdet (`kontrollerForholdet`, `standpunkter`). */
const FORHOLDSVURDERINGER = new Set<string>([
  'resultat',
  'grunnlag_varslet_i_tide',
  'mener_om_varselet',
]);

export const UTREGNING_I_FORHOLDET = {
  regnUt: (v, { krav }, regler) => regnUtForhold(v, krav, regler),
  utenforOmfanget: () => null,
} satisfies Svarsutregning;
