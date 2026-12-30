/**
 * Grunnene i svaret på forholdet, endringsordren og kontrollen av byggherrens
 * vurderinger (B-13). `frosset/standpunkt.ts` slår opp her gjennom `FRYSING`, og
 * `frosset/utregning.ts` gjennom `UTREGNING` (#1783).
 */

import type { Subsidiaergrunn } from '../../regler/forhold.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import { kontrollerForholdet } from '../../regler/svarkontroll.ts';
import {
  avvisUkjenteFelt,
  type Svarsfrysing,
  type Svarsutregning,
  type Svarvurdering,
} from '../../frosset/byggeklosser.ts';
import { kategori } from './format.ts';
import type { Beslutningsgrunnlag, Krav, Svar, SvarPaaForholdet } from '../../typer.ts';

type Svarvalg = Svar | ({ spor: 'forhold' } & SvarPaaForholdet);

/** MM-U13, VS-U167. Innsigelsen i svaret gjelder uavhengig av varslingsplikten. */
export const preklusjonPaaberopt = (s: Svarvalg): boolean =>
  s.spor === 'forhold' && !!s.innsigelser?.length;

/** GR-U7. Bare et prinsipalt frafall avklarer forholdet. */
export const frafaller = (s: Svar): boolean =>
  s.spor === 'forhold' && s.godkjenner.resultat === 'frafalt' && !preklusjonPaaberopt(s);

export const avslaarForholdet = (s: Svarvalg): boolean =>
  s.spor === 'forhold' && s.godkjenner.resultat === 'avslaatt';

/** OV-U32. Grunnene i brevet om forholdet, i brevets rekkefølge. */
export function grunnerFraForholdet(svar: Svarvalg): Subsidiaergrunn[] {
  const ut: Subsidiaergrunn[] = [];
  if (preklusjonPaaberopt(svar)) ut.push('prekludert');
  if (avslaarForholdet(svar)) ut.push('avslaatt');
  return ut;
}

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

export const FRYSING_I_FORHOLDET = {
  utfall: () => ({}),
  vilkaar: null,
} satisfies Omit<Svarsfrysing, 'godkjennerHeleKravet'>;

// ---------- Utregningen av svaret (B-13) ----------

/** Forholdet har ingen utregning, bare kontrollen av vurderingene (§ 32.2 og § 32.3). */
function regnUtForhold(v: Svarvurdering, krav: Krav, regler: Regelsett): Record<string, unknown> {
  avvisUkjenteFelt(v, FORHOLDSVURDERINGER, 'forholdet');
  const { hovedkategori, underkategori } = kategori(krav);
  kontrollerForholdet(v, hovedkategori, underkategori, regler);
  return {};
}

/** Feltene kjernen leser i vurderingene i svaret på forholdet (`kontrollerForholdet`). */
const FORHOLDSVURDERINGER = new Set<string>([
  'resultat',
  'grunnlag_varslet_i_tide',
  'mener_om_varselet',
]);

export const UTREGNING_I_FORHOLDET = {
  regnUt: (v, { krav }, regler) => regnUtForhold(v, krav, regler),
  utenforOmfanget: () => null,
} satisfies Svarsutregning;
