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
  virkningeneISvaret,
  iSporet,
  type Svarinnhold,
  type Svarsfrysing,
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
} from '../typer.ts';

/**
 * Virkningen av hvert standpunkt i svaret etter regelsettet, regnet når brevet
 * skrives. `påberopelse` er kravet et svar på påberopelsen gjelder. Laget er et nummer fra 1.
 * Hver grunn med virkning åpner et nytt lag for standpunktene etter den (OV-U32), også
 * påberopelsene av rettidighet i fristen (KA-U85). `forskyvning` er lagene
 * svaret på forholdet opptar foran sporet (`lagFraForholdet`).
 */
export function virkninger(
  svar: Svarinnhold,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number
): Standpunktsvirkning[] {
  if (svar.spor === 'vederlag') throw new Error('Vederlaget har ikke lag');
  return iSporet(FRYSING, svar.spor).virkninger(svar, paaberopelse, regler, forskyvning);
}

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
  /** Grunnen til innsigelsen etter 33.4 er endret siden første brev. */
  endretGrunn?: true;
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
 * Preklusjon og manglende hindring i første lag avviser kravet. En begrensning
 * etter § 33.6.1 avviser aldri hele kravet (VS-U88 punkt 1).
 */
function avvisesPrinsipalt(svar: Svarinnhold, v: Standpunktsvirkning[]): boolean {
  return v.some((p) => {
    if (p.virkning !== 1) return false;
    const s = svar.standpunkter.find((x) => x.id === p.standpunkt);
    return (s?.art === 'hindring' && !s.oppfylt) || (s?.art === 'rettidighet' && !s.iTide);
  });
}

const FRYSING: Record<Exclude<Spor, 'vederlag'>, Svarsfrysing> = {
  forhold: FRYSING_I_FORHOLDET,
  frist: FRYSING_I_FRISTEN,
};

export function godkjennerHeleKravet(svar: Svarinnhold, v: Standpunktsvirkning[]): boolean {
  return (
    svar.spor !== 'vederlag' &&
    (svar.spor === 'frist' || !avvisesPrinsipalt(svar, v)) &&
    FRYSING[svar.spor].godkjennerHeleKravet(svar, v)
  );
}

/** MM-U79: godkjenningen kontrolleres mot standpunktene i brevet. */
export function sammenfallStemmer(svar: Svar): boolean {
  const { sammenfall } = svar.beslutningsgrunnlag;
  if (svar.spor === 'vederlag') {
    if (svar.beslutningsgrunnlag.godkjenner_hele_kravet === undefined) return !sammenfall;
    const godkjent = standpunkteneGodkjennerVederlaget(svar);
    return (
      svar.beslutningsgrunnlag.godkjenner_hele_kravet === godkjent &&
      sammenfall === (godkjent && !svar.beslutningsgrunnlag.maa_godtas_paa_nytt)
    );
  }
  const { virkninger } = svar.beslutningsgrunnlag;
  if (!virkninger) return false;
  const godkjenner = godkjennerHeleKravet(svar, virkninger);
  if (svar.beslutningsgrunnlag.godkjenner_hele_kravet === true && !sammenfall) return godkjenner;
  return sammenfall === godkjenner;
}

export function enighetsgrunnlag(svar: Svar, kilde: Enighetsgrunnlag['kilde']): Enighetsgrunnlag {
  const { regelversjon } = svar.beslutningsgrunnlag;
  const innhold = { spor: svar.spor, svar: svar.id, kilde, regelversjon };
  if (svar.spor === 'vederlag')
    return {
      ...innhold,
      utfall: FRYSING_I_VEDERLAGET.utfall(svar),
      vilkaar: FRYSING_I_VEDERLAGET.vilkaar,
    };
  const virkninger = virkningeneISvaret(svar);
  const frysing = FRYSING[svar.spor];
  return {
    ...innhold,
    virkninger,
    utfall: frysing.utfall(svar, virkninger, avvisesPrinsipalt(svar, virkninger)),
    vilkaar: frysing.vilkaar,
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
