/**
 * Virkningen av standpunktene i ett svar. `frysing.ts` setter sammen
 * beslutningsgrunnlaget av virkningene når brevet sendes. Klienten og serveren regner med de
 * samme funksjonene; serveren sammenlikner (B-13, 2.5 i modellforslaget).
 *
 * Reglene regner virkningene bare når brevet skrives. Etter det leses de fra
 * beslutningsgrunnlaget (MM-U9). Visningen kan regne dem igjen med dagens regler
 * for å vise at regelen er endret, men ingen regel leser det.
 *
 * Svarets egne standpunkter skilles fra om hele svaret er subsidiært til
 * forholdet. Det siste er en relasjon mellom brevene som utledes ved lesing
 * (vedtaket 05.10), og vilkåret i enighetsgrunnlaget (GR-U7).
 */

import type { Regelsett } from '../regler/regelsett.ts';
import {
  type Svarinnhold,
  type Svarsfrysing,
  type VarselIKravet,
  innsigelserSomTies,
  iSporet,
} from './byggeklosser.ts';
import { FRYSING_I_FORHOLDET } from '../spor/forhold/frysing.ts';
import {
  FRYSING_I_VEDERLAGET,
  standpunkteneGodkjennerVederlaget,
} from '../spor/vederlag/frysing.ts';
import { FRYSING_I_FRISTEN } from '../spor/frist/frysing.ts';
import type {
  Enighetsgrunnlag,
  FoerstGitt,
  MenerOmVarselet,
  Innsigelseshjemmel,
  Krav,
  Spor,
  Standpunktsvirkning,
  Svar,
  Utfall,
} from '../typer.ts';

/**
 * Virkningen av hvert standpunkt i svaret etter regelsettet, regnet når brevet
 * skrives. `påberopelse` er kravet et svar på påberopelsen gjelder. Laget er et nummer fra 1.
 * Hver grunn med virkning åpner et nytt lag for standpunktene etter den (OV-U32), også
 * påberopelsene av rettidighet i fristen (KA-U85). `forskyvning` er lagene
 * svaret på forholdet opptar foran sporet (`lagFraForholdet`). `staar` er innsigelsene fra
 * svarene før som svaret leses med (`innsigelserSvaretLesesMed`, VS-U81).
 */
export function virkninger(
  svar: Svarinnhold,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number,
  staar: readonly VarselIKravet[]
): Standpunktsvirkning[] {
  return frysingI(svar.spor).virkninger(svar, paaberopelse, regler, forskyvning, staar);
}

/**
 * Byggherrens siste standpunkt til et varsel i svarene på vederlaget: varselet for en kravpost, eller
 * varselet etter § 34.1.2 eller § 34.1.3 (`gjelder` er varselet).
 */
export interface StandpunktTilVarselet {
  gjelder: string;
  hjemmel: Innsigelseshjemmel;
  iTide: boolean;
  /** Brevet standpunktet står i. */
  dokument: string;
}

/**
 * Byggherrens innsigelse mot varselet eller kravposten `gjelder` etter `hjemmel` som står før brevet,
 * med brevet den først ble gjort gjeldende i (`innsigelseneFoer` i utledningen, #2750).
 */
export interface InnsigelseFoer {
  gjelder: string;
  hjemmel: Innsigelseshjemmel;
  dokument: string;
}

/** En innsigelse byggherren må ta stilling til om gjelder varselet eller kravposten `gjelder`. */
export interface UavklartFoer extends InnsigelseFoer {
  /** Brevet med varselet kravet eller kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
}

/** VS-U146 punkt 12–14. Første kilde og det som er gjort gjeldende siden siste frafall. */
export interface Innsigelseskilde {
  hjemmel: Innsigelseshjemmel;
  gitt: FoerstGitt;
  foerst: MenerOmVarselet;
  ment: MenerOmVarselet;
  svar: string;
}

/**
 * Innsigelsene som står før brevet i hvert spor (`innsigelseneFoer`), og `uavklart`: innsigelsene byggherren
 * tar stilling til om også gjelder en annen kravpost eller et annet varsel (`innsigelserBrevetKanSvarePaa`).
 */
export interface InnsigelseneISporene extends Readonly<Record<Spor, readonly InnsigelseFoer[]>> {
  readonly kilder: readonly Innsigelseskilde[];
  readonly uavklart: readonly UavklartFoer[];
}

/** Innsigelsene for et dokument uten svar. */
export const INGEN_INNSIGELSER: InnsigelseneISporene = {
  forhold: [],
  vederlag: [],
  frist: [],
  kilder: [],
  uavklart: [],
};

/**
 * Et standpunkt i første lag avviser kravet uavhengig av beløpet eller dagene: en preklusjon
 * eller «ingen hindring». En begrensning etter § 33.6.1 eller § 34.1.3 avviser aldri hele kravet
 * (VS-U88 punkt 1, VS-U5).
 */
function avvisesPrinsipalt(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  staar: readonly VarselIKravet[] = []
): boolean {
  // I vederlaget følger utfallet av leddene for hver kravpost (OV-U155).
  if (svar.spor === 'vederlag') return false;
  // VS-U104: et svar bare på varselet kan leses med innsigelsen etter § 34.1.2 mot det.
  if (staar.some((x) => avviserHeleKravet(x.hjemmel))) return true;
  return v.some((p) => {
    if (p.virkning !== 1) return false;
    const s = svar.standpunkter.find((x) => x.id === p.standpunkt);
    // Innsigelsene etter § 34.3.3 og § 34.4 rammer bare kravposten (KA-U64, VS-U56).
    return (
      (s?.art === 'hindring' && !s.oppfylt) ||
      (s?.art === 'rettidighet' && !s.iTide && avviserHeleKravet(s.hjemmel))
    );
  });
}

const avviserHeleKravet = (hjemmel: Innsigelseshjemmel): boolean =>
  hjemmel === '34.1.2' || (hjemmel !== '33.6.1' && !hjemmel.startsWith('34'));

/** Det svaret gir i sporet når standpunktene har denne virkningen. */
function utfall(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  staar: readonly VarselIKravet[]
): Utfall {
  return frysingI(svar.spor).utfall(svar, v, avvisesPrinsipalt(svar, v, staar));
}

/**
 * Svaret godkjenner hele kravet i sporet, så standpunktene faller sammen
 * (GR-U7). For forholdet er det en godkjenning uten påberopt preklusjon
 * (GR-U10).
 */
export function godkjennerHeleKravet(svar: Svarinnhold, v: Standpunktsvirkning[]): boolean {
  if (avvisesPrinsipalt(svar, v)) return false;
  return frysingI(svar.spor).godkjennerHeleKravet(svar, v);
}

/** Frysingen i sporet (`iSporet`). */
const frysingI = (spor: Spor): Svarsfrysing => iSporet(FRYSING, spor);

/** Frysingen i hvert spor. */
const FRYSING: Record<Spor, Svarsfrysing> = {
  forhold: FRYSING_I_FORHOLDET,
  vederlag: FRYSING_I_VEDERLAGET,
  frist: FRYSING_I_FRISTEN,
};

/**
 * VS-U80, VS-U81: varslene svaret ikke sier noe om, der byggherrens innsigelse fra svarene før
 * (`foer`) står. Svaret leses med dem, og virkningen fryses med svaret. `krav` er kravet svaret
 * gjelder, og mangler for et svar på et varsel som står alene.  */
export function innsigelserSvaretLesesMed(
  svar: Svarinnhold,
  krav: Krav | null | undefined,
  foer: readonly InnsigelseFoer[]
): VarselIKravet[] {
  return innsigelserSomTies(frysingI(svar.spor).tausOmVarselet?.(svar, krav) ?? [], foer);
}

/**
 * VS-U137 punkt 8: svaret sier ikke noe om varselet for en kravpost byggherren må ta stilling til
 * (`uavklart`), så den er fortsatt ikke avklart.
 */
export function tierOmUavklart(
  svar: Svarinnhold,
  krav: Krav | null | undefined,
  uavklart: readonly InnsigelseFoer[]
): boolean {
  return innsigelserSvaretLesesMed(svar, krav, uavklart).length > 0;
}

/**
 * Sammenfallet i svaret, også med innsigelsene fra svarene før som svaret leses med (`staar`,
 * VS-U77 punkt 9 og 12, OV-U115 punkt 25, VS-U81).
 */
export function sammenfallet(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  staar: readonly VarselIKravet[]
): boolean {
  return godkjennerHeleKravet(svar, v) && staar.length === 0;
}

/**
 * MM-U43 punkt 8: sammenfallet i beslutningsgrunnlaget stemmer med standpunktene og
 * virkningene i samme brev. Leses av det frosne brevet, ikke av dagens regler, og ikke av
 * svarene før: et svar uten sammenfall som godkjenner hele kravet, godtas når det ikke sier
 * noe om et varsel i `krav` (#2316).
 */
export function sammenfallStemmer(svar: Svar, krav: Krav | undefined): boolean {
  const { sammenfall, virkninger } = svar.beslutningsgrunnlag;
  if (svar.spor === 'vederlag' && svar.beslutningsgrunnlag.godkjenner_hele_kravet !== undefined) {
    const godkjent = standpunkteneGodkjennerVederlaget(svar);
    return (
      svar.beslutningsgrunnlag.godkjenner_hele_kravet === godkjent &&
      sammenfall === (godkjent && !svar.beslutningsgrunnlag.maa_godtas_paa_nytt)
    );
  }
  const godkjenner = godkjennerHeleKravet(svar, virkninger);
  if (svar.beslutningsgrunnlag.godkjenner_hele_kravet === true && !sammenfall) return godkjenner;
  if (sammenfall || !godkjenner) return sammenfall === godkjenner;
  const lestMed = svar.beslutningsgrunnlag.innsigelser_lest_med.length;
  const taus =
    krav === undefined ? 0 : (frysingI(svar.spor).tausOmVarselet?.(svar, krav) ?? []).length;
  return lestMed + taus > 0;
}

/** Enigheten om svaret slik brevet uttrykte det (MM-U9; KA-U10, MM-U3 og MM-U11, opphevet av MM-U50). */
export function enighetsgrunnlag(svar: Svar, kilde: Enighetsgrunnlag['kilde']): Enighetsgrunnlag {
  const { regelversjon, virkninger } = svar.beslutningsgrunnlag;
  return {
    spor: svar.spor,
    svar: svar.id,
    kilde,
    regelversjon,
    virkninger,
    utfall: utfall(svar, virkninger, svar.beslutningsgrunnlag.innsigelser_lest_med),
    vilkaar: frysingI(svar.spor).vilkaar,
  };
}

/**
 * Virkningen hvert standpunkt har, utenom standpunkter uten virkning. Et standpunkt som
 * mangler, er uten virkning. Et upåvirket standpunkt har samme virkning som et i første lag:
 * ingen innsigelse i sporet rammer det (OV-U32, OV-U33).
 */
function medVirkning(v: Standpunktsvirkning[]): Map<string, number> {
  return new Map(
    v.flatMap((p) =>
      p.virkning === 'uten_virkning'
        ? []
        : [[p.standpunkt, p.virkning === 'upaavirket' ? 1 : p.virkning] as const]
    )
  );
}

/** Et standpunkt har en annen virkning i `a` enn i `b`. Brukes bare av visningen (MM-U9). */
export function ulikeVirkninger(a: Standpunktsvirkning[], b: Standpunktsvirkning[]): boolean {
  const [x, y] = [medVirkning(a), medVirkning(b)];
  return x.size !== y.size || [...x].some(([id, virkning]) => y.get(id) !== virkning);
}
