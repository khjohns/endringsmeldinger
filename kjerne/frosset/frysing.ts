/**
 * Det et svar fryser når brevet sendes (MM-U9, MM-U11 (opphevet av MM-U50), GR-U12): standpunktene i
 * formen de lagres i, og beslutningsgrunnlaget av dem. Skrivingen og predikatet
 * for et svarutkast på forholdet (#351) bruker de samme funksjonene. Modulen
 * når ikke utledningen, så klienten kan bruke predikatet uten skrivestien.
 */

import { standpunkterISvaret } from '../format/leser.ts';
import { Uforstaatt } from '../format/skjema.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { virkninger, godkjennerHeleKravet, type InnsigelseneISporene } from './standpunkt.ts';
import { FRYSING_I_VEDERLAGET } from '../spor/vederlag/frysing.ts';
import {
  gjelderVarslingsplikten,
  svarplikt3412,
  type Svarinnhold,
  type Svarvurdering,
} from './byggeklosser.ts';
import { dageneFraStandpunktene } from '../spor/frist/frysing.ts';
import { beslutningslinje } from './linje.ts';
import type { Beslutningsgrunnlag, Krav, Spor } from '../typer.ts';
import { forholdsstandpunkter, godkjennerEndringen } from '../spor/forhold/frysing.ts';

type Data = Record<string, unknown>;

/** MM-U79: bare svar på krav har en godkjenning og en svarplikt. */
export function frysVederlag(
  data: Data,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  harGodtatt: boolean
): Beslutningsgrunnlag {
  const svar = {
    spor: 'vederlag' as const,
    standpunkter: standpunkterISvaret('vederlag', data),
    utregning: data.utregning as Data,
  };
  const regelversjon = regler.versjon;
  if (!svar.standpunkter.some((p) => p.art === 'beloep'))
    return { regelversjon, sammenfall: false };
  const godkjenner = FRYSING_I_VEDERLAGET.godkjennerHeleKravet(svar);
  return {
    regelversjon,
    sammenfall: godkjenner && !harGodtatt,
    godkjenner_hele_kravet: godkjenner,
    ...(godkjenner && harGodtatt ? { maa_godtas_paa_nytt: true } : {}),
    svarplikt_3412: svarplikt3412(paaberopelse, regler),
  };
}

/** Fristen leser lagene fra forholdet til #3629. */
export function beslutningsgrunnlag(
  svar: Svarinnhold,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number,
  kravet?: Krav | null,
  harGodtatt = false
) {
  const v = virkninger(svar, paaberopelse, regler, forskyvning);
  const godkjenner = godkjennerHeleKravet(svar, v);
  return {
    regelversjon: regler.versjon,
    virkninger: v,
    ...(svar.spor === 'frist'
      ? { linje: beslutningslinje(svar, v, paaberopelse, forskyvning, kravet) }
      : {}),
    sammenfall: godkjenner && !harGodtatt,
    ...(svar.standpunkter.some((p) => p.art === 'dager')
      ? {
          godkjenner_hele_kravet: godkjenner,
          ...(godkjenner && harGodtatt ? { maa_godtas_paa_nytt: true as const } : {}),
        }
      : {}),
    ...(svar.spor === 'forhold'
      ? { varslingsplikt: gjelderVarslingsplikten(paaberopelse, regler) }
      : {}),
  };
}

/**
 * Brevet frosset i et svar i formen det lagres i (MM-U9, MM-U11 (opphevet av MM-U50), GR-U12).
 * `paaberopelse` er kravet et svar på påberopelsen gjelder, ellers gjeldende
 * påberopelse. `forskyvning` er lagene svaret på forholdet opptar foran sporet
 * (`lagFraForholdet`), og `kravet` kravet svaret gjelder.
 */
export function frys(
  svar: Data,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number,
  kravet?: Krav | null,
  harGodtatt = false
) {
  const spor = svar.spor as Spor;
  const standpunkter = standpunkterISvaret(spor, svar);
  // Beslutningslinjen må vise til brevets egne standpunkter, også under forhåndsvisning.
  const utregning =
    spor === 'frist' && kravet && standpunkter.some((p) => p.art === 'dager')
      ? dageneFraStandpunktene(standpunkter, kravet)
      : ((svar.utregning ?? {}) as Data);
  const innhold = { spor, standpunkter, utregning };
  return beslutningsgrunnlag(innhold, paaberopelse, regler, forskyvning, kravet, harGodtatt);
}

/**
 * Om et svar på forholdet med disse vurderingene blir en endringsordre etter
 * § 32.3 første ledd a når brevet sendes i appen (GR-U12, #351). Standpunktene
 * og beslutningsgrunnlaget lages som når brevet skrives, og sammensetningen er
 * den utledningen leser. Kategorien har kjernens koder (#335). Vurderingene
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
  const krav: Krav = {
    id: 'utkast',
    spor: 'forhold',
    dokument: 'utkast',
    erstatter: null,
    innhold: { ...kategori },
  };
  let n = 0;
  const svar = {
    spor: 'forhold',
    standpunkter: forholdsstandpunkter(vurderinger, krav.id, () => `standpunkt-${++n}`),
  };
  try {
    return godkjennerEndringen(frys(svar, krav, regler, 0, krav));
  } catch (feil) {
    if (feil instanceof Uforstaatt) return false;
    throw feil;
  }
}
