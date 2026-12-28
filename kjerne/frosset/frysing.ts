/**
 * Det et svar fryser når brevet sendes (MM-U9, MM-U11 (opphevet av MM-U50), GR-U12): standpunktene i
 * formen de lagres i, og beslutningsgrunnlaget av dem. Skrivingen og predikatet
 * for et svarutkast på forholdet (#351) bruker de samme funksjonene. Modulen
 * når ikke utledningen, så klienten kan bruke predikatet uten skrivestien.
 */

import { standpunkterISvaret } from '../format/leser.ts';
import { Uforstaatt } from '../format/skjema.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import {
  innsigelserSvaretLesesMed,
  sammenfallet,
  tierOmUavklart,
  virkninger,
  INGEN_INNSIGELSER,
  type InnsigelseneISporene,
} from './standpunkt.ts';
import {
  gjelderVarslingsplikten,
  hjemmelenGjelder,
  type Svarinnhold,
  type Svarvurdering,
} from './byggeklosser.ts';
import { beslutningslinje } from './linje.ts';
import type { Beslutningsgrunnlag, Krav, Spor } from '../typer.ts';
import { forholdsstandpunkter, godkjennerEndringen } from '../spor/forhold/frysing.ts';

type Data = Record<string, unknown>;

/**
 * Brevet frosset når det sendes (MM-U9, MM-U11 (opphevet av MM-U50)). For forholdet fryses også om
 * § 32.2 gjaldt kategorien i kravversjonen (GR-U12). `forskyvning` er `lagFraForholdet`
 * for svaret på forholdet brevteksten setter foran sporet, og 0 for forholdet selv. `kravet` er
 * kravet svaret gjelder, som linjen navngir kravpostene i. `foer` er byggherrens innsigelser mot
 * varslene som står før brevet (`innsigelseneFoer`). Svaret leses med innsigelsene der som det
 * ikke sier noe om, og virkningen fryses med svaret (VS-U81). `uavklart` er innsigelsene byggherren
 * må ta stilling til for en annen kravpost. Tier svaret om en av dem, godkjenner det ikke hele kravet
 * (VS-U137 punkt 8).
 */
export function beslutningsgrunnlag(
  svar: Svarinnhold,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number,
  kravet?: Krav | null,
  foer: InnsigelseneISporene = INGEN_INNSIGELSER,
  harGodtatt = false,
  godkjentVedSending?: boolean
): Beslutningsgrunnlag {
  const staar = innsigelserSvaretLesesMed(svar, kravet, foer[svar.spor]);
  const v = virkninger(svar, paaberopelse, regler, forskyvning, staar);
  // MM-U79: sammenfallStemmer kontrollerer den lagrede godkjenningen mot standpunktene.
  const godkjenner =
    godkjentVedSending ??
    (sammenfallet(svar, v, staar) && !tierOmUavklart(svar, kravet, foer.uavklart));
  return {
    regelversjon: regler.versjon,
    virkninger: v,
    linje: beslutningslinje(svar, v, paaberopelse, forskyvning, kravet, staar, foer.uavklart),
    sammenfall: godkjenner && !harGodtatt,
    ...(svar.standpunkter.some((p) => p.art === 'beloep' || p.art === 'dager')
      ? {
          godkjenner_hele_kravet: godkjenner,
          ...(godkjenner && harGodtatt ? { maa_godtas_paa_nytt: true as const } : {}),
        }
      : {}),
    ...(svar.standpunkter.some((p) => p.art === 'beloep')
      ? { svarplikt_3412: hjemmelenGjelder('34.1.2', paaberopelse, regler) }
      : {}),
    innsigelser_lest_med: staar,
    ...(svar.spor === 'forhold'
      ? { varslingsplikt: gjelderVarslingsplikten(paaberopelse, regler) }
      : {}),
  };
}

/**
 * Brevet frosset i et svar i formen det lagres i (MM-U9, MM-U11 (opphevet av MM-U50), GR-U12).
 * `paaberopelse` er kravet et svar på påberopelsen gjelder, ellers gjeldende
 * påberopelse. `forskyvning` er lagene svaret på forholdet opptar foran sporet
 * (`lagFraForholdet`), og `kravet` kravet svaret gjelder. `foer` er byggherrens innsigelser mot
 * varslene som står før brevet (`beslutningsgrunnlag`). Kaster
 * `Uforstaatt` når standpunktene ikke kan leses.
 */
export function frys(
  svar: Data,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number,
  kravet?: Krav | null,
  foer: InnsigelseneISporene = INGEN_INNSIGELSER,
  harGodtatt = false
) {
  const spor = svar.spor as Spor;
  const innhold = {
    spor,
    standpunkter: standpunkterISvaret(spor, svar),
    utregning: (svar.utregning ?? {}) as Data,
  };
  return beslutningsgrunnlag(innhold, paaberopelse, regler, forskyvning, kravet, foer, harGodtatt);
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
  foer: InnsigelseneISporene,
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
    return godkjennerEndringen(frys(svar, krav, regler, 0, krav, foer));
  } catch (feil) {
    if (feil instanceof Uforstaatt) return false;
    throw feil;
  }
}
