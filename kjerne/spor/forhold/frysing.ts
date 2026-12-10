/**
 * Frysingen av svaret på forholdet: standpunktene i svaret, lagene de opptar foran vederlag og
 * frist, om svaret avklarer forholdet eller blir en endringsordre, og kontrollen av byggherrens
 * vurderinger (B-13). `frosset/standpunkt.ts` slår opp her gjennom `FRYSING`, og
 * `frosset/utregning.ts` gjennom `UTREGNING` (#1783).
 */

import type { Subsidiaergrunn } from '../../regler/forhold.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import { kontrollerForholdet } from '../../regler/svarkontroll.ts';
import { HJEMMEL } from '../../format/format.ts';
import {
  avvisUkjenteFelt,
  innsigelserLestMedILagene,
  standpunktet,
  virkningerIForholdetOgFristen,
  type Svarinnhold,
  type Svarsfrysing,
  type Svarsutregning,
  type Svarvurdering,
  type TaustVarsel,
  type VarselIKravet,
} from '../../frosset/byggeklosser.ts';
import { kategori } from './format.ts';
import type { Beslutningsgrunnlag, Krav } from '../../typer.ts';

type Data = Record<string, unknown>;

/**
 * Standpunktene i et svar på forholdet (§ 32.2 og § 32.3). `varselet` er det rettidigheten
 * etter § 32.2 gjelder (VS-U86 punkt 6 og 10).
 */
export function forholdsstandpunkter(
  v: Svarvurdering,
  varselet: string,
  nyId: () => string
): Data[] {
  const ut: Data[] = [];
  if (typeof v.grunnlag_varslet_i_tide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder: varselet,
      hjemmel: HJEMMEL.forhold,
      i_tide: v.grunnlag_varslet_i_tide,
    });
  ut.push({ id: nyId(), art: 'forhold', resultat: v.resultat });
  return ut;
}

/** Virkningene i brevet om forholdet og innsigelsene svaret ble lest med (MM-U69, VS-U119). */
export type Forholdsbrevet = Pick<Beslutningsgrunnlag, 'virkninger' | 'innsigelser_lest_med'>;

/**
 * MM-U13: preklusjonen etter § 32.2 står i det første laget, uttrykt i svaret eller lest med fra et
 * svar før når et svar lagt til ikke sier noe om varselet (VS-U119, VS-U96 punkt 9 og 12).
 */
function preklusjonenStaarPrinsipalt(b: Forholdsbrevet): boolean {
  return (
    b.virkninger.some((p) => p.art === 'rettidighet' && p.virkning === 1) ||
    innsigelserLestMedILagene(b.virkninger, b.innsigelser_lest_med).some(
      (x) => x.hjemmel === '32.2' && x.lag === 1
    )
  );
}

/**
 * Hvorfor svarene på vederlag og frist er subsidiære til svaret på påberopelsen, etter
 * standpunktene i brevet om forholdet (vedtaket 05.10, MM-U9). Utledningen og
 * brevteksten (A2) leser det samme.
 */
export function grunnerFraForholdet(svar: Svarinnhold, b: Forholdsbrevet): Subsidiaergrunn[] {
  const ut: Subsidiaergrunn[] = [];
  if (preklusjonenStaarPrinsipalt(b)) ut.push('prekludert');
  if (standpunktet(svar, 'forhold')?.resultat === 'avslaatt') ut.push('avslaatt');
  return ut;
}

/**
 * GR-U7: byggherren har godkjent forholdet uten virksom preklusjon etter § 32.2,
 * eller frafalt pålegget. Leses av standpunktene og virkningen i brevet om
 * forholdet, ikke av et utfall.
 */
export function forholdetErAvklart(svar: Svarinnhold, b: Forholdsbrevet): boolean {
  const resultat = standpunktet(svar, 'forhold')?.resultat;
  return (
    !preklusjonPaaberopt(svar, b) && (resultat === 'godkjent' || resultat === 'paalegg_frafalt')
  );
}

/**
 * MM-U13: byggherren påberoper prinsipalt preklusjon etter § 32.2 i svaret på
 * forholdet.
 * Rettidigheten i forholdet er alltid etter § 32.2 (`HJEMMEL`).
 */
export function preklusjonPaaberopt(svar: Svarinnhold, b: Forholdsbrevet): boolean {
  return svar.spor === 'forhold' && preklusjonenStaarPrinsipalt(b);
}

/**
 * OV-U32, OV-U33: lagene standpunktene i svaret på forholdet opptar foran vederlag og
 * frist i brevet, ett for preklusjonen etter § 32.2 og ett for avslaget. Et frafall
 * flytter ikke lagene (GR-U7). Linjen leser det herfra; brevteksten skriver ett ledd for
 * hver av de samme grunnene (`grunnerFraForholdet`).
 */
export const lagFraForholdet = (g: Svarinnhold | undefined, b: Forholdsbrevet): number =>
  g ? grunnerFraForholdet(g, b).length : 0;

/**
 * Et svar på forholdet i et brev sendt i appen er en endringsordre etter § 32.3
 * første ledd a: svaret godkjenner hele kravet uten påberopt preklusjon
 * (sammenfall, GR-U10), og § 32.2 gjaldt kategorien (GR-U11, GR-U12). Leses av
 * det frosne beslutningsgrunnlaget.
 */
export function blirEndringsordre(b: Beslutningsgrunnlag): boolean {
  return b.sammenfall && b.varslingsplikt === true;
}

/** Et svar lagt til som ikke sier noe om varselet etter § 32.2 (VS-U119). */
function tausOmVarselet(svar: Svarinnhold, _krav: unknown, lagtTil: boolean): TaustVarsel[] {
  return lagtTil && !svar.standpunkter.some((s) => s.art === 'rettidighet')
    ? [{ gjelder: null, hjemmel: '32.2' }]
    : [];
}

export const FRYSING_I_FORHOLDET = {
  virkninger: virkningerIForholdetOgFristen,
  tausOmVarselet,
  utfall: () => ({}),
  godkjennerHeleKravet: (svar) => standpunktet(svar, 'forhold')?.resultat === 'godkjent',
  vilkaar: null,
} satisfies Svarsfrysing;

// ---------- Utregningen av svaret (B-13) ----------

/**
 * Forholdet har ingen utregning, bare kontrollen av vurderingene (§ 32.2 og § 32.3). `lagtTil` er
 * et svar lagt til (`kontrollerForholdet`).
 */
function regnUtForhold(
  v: Svarvurdering,
  krav: Krav,
  regler: Regelsett,
  lagtTil: boolean,
  staar: readonly VarselIKravet[]
): Record<string, unknown> {
  avvisUkjenteFelt(v, FORHOLDSVURDERINGER, 'forholdet');
  const { hovedkategori, underkategori } = kategori(krav);
  const innsigelsenStaar = staar.some((x) => x.hjemmel === '32.2');
  kontrollerForholdet(v, hovedkategori, underkategori, regler, lagtTil, innsigelsenStaar);
  return {};
}

/** Feltene kjernen leser i vurderingene i svaret på forholdet (`kontrollerForholdet`, `standpunkter`). */
const FORHOLDSVURDERINGER = new Set<string>(['resultat', 'grunnlag_varslet_i_tide']);

export const UTREGNING_I_FORHOLDET = {
  regnUt: (v, { krav, lagtTil, staar }, regler) => regnUtForhold(v, krav, regler, lagtTil, staar),
  utenforOmfanget: () => null,
} satisfies Svarsutregning;
