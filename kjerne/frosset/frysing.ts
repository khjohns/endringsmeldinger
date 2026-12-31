/** Feltene som fryses i kravsvar (MM-U9, MM-U79) og endringsordren i utkastet (GR-U12). */

import { standpunkterISvaret } from '../format/leser.ts';
import { godkjennerForholdet } from '../spor/forhold/format.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { FRYSING, type InnsigelseneISporene } from './standpunkt.ts';
import { gjelderVarslingsplikten, svarplikt3412, type Svarvurdering } from './byggeklosser.ts';
import type { Beslutningsgrunnlag, Krav, Kravspor } from '../typer.ts';
import { godkjennerEndringen } from '../spor/forhold/frysing.ts';

type Data = Record<string, unknown>;

export function frys(
  data: Data,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  harGodtatt = false
): Omit<Beslutningsgrunnlag, 'sammenfall'> {
  const spor = data.spor as Kravspor;
  const standpunkter = standpunkterISvaret(spor, data);
  const regelversjon = regler.versjon;
  const svar = { spor, standpunkter, utregning: (data.utregning ?? {}) as Data };
  if (!standpunkter.some((p) => p.art === 'dager' || p.art === 'beloep')) return { regelversjon };
  const godkjenner = FRYSING[spor].godkjennerHeleKravet(svar);
  return {
    regelversjon,
    godkjenner_hele_kravet: godkjenner,
    ...(godkjenner && harGodtatt ? { maa_godtas_paa_nytt: true } : {}),
    ...(spor === 'vederlag' ? { svarplikt_3412: svarplikt3412(paaberopelse, regler) } : {}),
  };
}

/**
 * Om et svar på forholdet med disse vurderingene blir en endringsordre etter
 * § 32.3 første ledd a når brevet sendes i appen (GR-U12, #351). Vurderingene
 * kontrolleres ikke (`regnUtSvar`): skjemaet viser varselet mens svaret fylles
 * ut, også før § 32.2 er besvart. `endringsordrenFoer` er svaret som alt har gitt endringsordren i saken
 * (`Utledning.endringsordre`, GR-U46). Et resultat kjernen ikke kjenner, gir ingen
 * endringsordre.
 */
export function svaretBlirEndringsordre(
  vurderinger: Svarvurdering,
  kategori: { hovedkategori?: string | null; underkategori?: string | null },
  regler: Regelsett,
  _foer: InnsigelseneISporene,
  endringsordrenFoer: string | null
): boolean {
  if (endringsordrenFoer) return false;
  return godkjennerEndringen({
    sammenfall: godkjennerForholdet(
      vurderinger.resultat,
      vurderinger.grunnlag_varslet_i_tide === false
    ),
    varslingsplikt: gjelderVarslingsplikten({ innhold: kategori }, regler),
    regelversjon: regler.versjon,
  });
}
