/**
 * Visningen i vederlagssporet: byggherrens svar slik visningen viser det, og etiketten for
 * varselet etter § 34.1.2. `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { postlisten, type Paaberopt, type Vederlagspost } from './frysing.ts';
import { tilTall } from '../../regler/beloep.ts';
import type { Vederlagsresultat } from '../../regler/typer.ts';
import {
  datoenSomGjelder,
  enighetensVirkning,
  standpunktetErSubsidiaert,
  varselEtter3412KrevesIkke,
  varseletFoerBrevet,
  vurdertVedRegistreringen,
  type Utledning,
} from '../../utledning/utled.ts';
import type { Enighetsvirkning, Sporssenkning, Sporsvisning } from '../../utledning/visning.ts';
import { sisteRettingFor } from '../../utledning/rettingen.ts';
import {
  beloepeneILagene,
  fasteBeloepIKravet,
  fasteBeloepISvaret,
  kravposterI,
  varselhjemmel,
  type FasteBeloep,
} from './format.ts';
import { dokumenterI, erRegistrert } from '../../format/leser.ts';
import {
  VARSELSPOR,
  type Krav,
  type Kravpostvarselhjemmel,
  type Part,
  type Svar,
  type Varselhjemmel,
} from '../../typer.ts';
import type { VarselIEtEldreKrav } from '../../frosset/standpunkt.ts';
import { varseletForKravposten, varslerIEldreKrav } from './utledning.ts';
import { lagFraForholdet } from '../forhold/frysing.ts';

/**
 * Byggherrens svar på vederlaget slik visningen viser det (svarene i #1047 24.10): postene
 * og påberopelsene med lagene brevet ga dem (`postlisten`), brevet og parten. Et registrert
 * svar er appens vurdering ved registreringen (MM-U17 (opphevet av MM-U50)). `eldreKravversjon` skiller svaret på
 * en eldre kravversjon fra kravet som venter på svar (MM-U24, MM-U9).
 */
export interface Vederlagssvaret {
  svar: string;
  dokument: string;
  hendelse: string;
  part: Part;
  kravversjon: string;
  eldreKravversjon: boolean;
  vurdertVedRegistreringen: boolean;
  poster: Vederlagspost[];
  paaberopt: Paaberopt[];
}

/**
 * Lagene svaret på forholdet opptok foran sporet da brevet med `svar` ble sendt
 * (`Svarberegning.forholdssvaret`, OV-U32). 0 for forholdet selv.
 */
export function forskyvningIBrevet(svar: Svar, u: Utledning): number {
  const id = u.svar[svar.id].forholdssvaret;
  if (id === null) return 0;
  const kilde = u.svar[id].svar;
  return lagFraForholdet(kilde, kilde.beslutningsgrunnlag.virkninger);
}

export function vederlagssvaret(u: Utledning, svar: Svar): Vederlagssvaret {
  if (svar.spor !== 'vederlag') throw new Error(`${svar.id} er ikke et svar på vederlaget`);
  const element = u.elementer[svar.id];
  return {
    svar: svar.id,
    dokument: svar.dokument,
    hendelse: element.hendelse,
    part: element.part,
    kravversjon: svar.gjelder,
    eldreKravversjon: svar.gjelder !== u.spor.vederlag.gjeldendeKrav?.id,
    vurdertVedRegistreringen: vurdertVedRegistreringen(u, svar.id),
    ...postlisten(svar, svar.beslutningsgrunnlag.virkninger, forskyvningIBrevet(svar, u)),
  };
}

/**
 * Laget der svaret godtar justeringen etter § 34.3.2 for hver kravpost, fra 1. En justering ingen
 * innsigelse rammer, står i det første (OV-U32).
 */
function justeringenGodtattI(svar: Svar): Map<string, number> {
  const virkning = new Map(
    svar.beslutningsgrunnlag.virkninger.map((v) => [v.standpunkt, v.virkning])
  );
  return new Map(
    svar.standpunkter.flatMap((s) => {
      const v = virkning.get(s.id);
      if (s.art !== 'justering' || !s.godtar || v === undefined || v === 'uten_virkning') return [];
      return [[s.gjelder, v === 'upaavirket' ? 1 : v] as const];
    })
  );
}

/** HF-U29 punkt 8 i vederlaget, med HF-U31, HF-U32 og HF-U33. */
const SENKNING_I_VEDERLAGET: Sporssenkning = {
  godkjentILagene: (svar) => beloepeneILagene(svar.utregning),
  // HF-U32, HF-U33: justeringen er ikke lenger godtatt, eller godtatt bare i et senere lag.
  justeringIkkeGodtatt: (ny, tidligere) => {
    const naa = justeringenGodtattI(ny);
    return [...justeringenGodtattI(tidligere)].flatMap(([gjelder, lag]) =>
      (naa.get(gjelder) ?? Infinity) > lag ? [gjelder] : []
    );
  },
  // Punkt 34.3.3 annet ledd gjelder en kravpost med enhetspriser.
  bestemmelse: (gjelder, krav) =>
    kravposterI(krav).some((p) => gjelder.includes(p.id) && p.oppgjoersform === 'enhetspriser')
      ? '34.3.3'
      : null,
};

/**
 * Varselet i et eldre krav for en kravpost, med datoen som gjelder for det eldre kravet etter TEs
 * rettinger (MM-U63, A4 i #2509).
 */
export interface VarseletIEtEldreKrav extends VarselIEtEldreKrav {
  sendt: string | null;
  rettetIDokument?: string;
}

/**
 * OV-U120, G-18 i BF-49: kravpostene som har et krav utenfor rekken som varsel, med brevet og
 * datoen som gjelder for det, så byggherren ser hvilket brev som er varselet for posten (D-15, U-15).
 */
export function varseleneIEldreKrav(u: Utledning): VarseletIEtEldreKrav[] {
  return varslerIEldreKrav(u).map((v) => {
    const krav = u.spor.vederlag.kravUtenforRekken.find((k) => k.dokument === v.dokument)!;
    const retting = sisteRettingFor(u.rettinger, krav.id);
    return {
      ...v,
      sendt: datoenSomGjelder(u, krav),
      ...(retting ? { rettetIDokument: retting.dokument } : {}),
    };
  });
}

/**
 * Hvordan varselet er gitt: sendt fra løsningen, lagt til som korrespondanse sendt utenfor
 * (OV-U80), eller gitt med kravet (OV-U5, VS-U48).
 */
export type VarseletErGitt = 'sendt' | 'lagt_til' | 'kravet';

/** Et varsel om vederlagsjustering i saken, med brevet og datoen (G-1 i BF-52, G-10 i BF-51). */
export interface VarseletIVederlaget {
  /** Varselet, eller kravversjonen som er varselet. */
  id: string;
  hjemmel: '34.1.2' | '34.1.3' | Kravpostvarselhjemmel;
  /** Brevet varselet står i. */
  dokument: string;
  gitt: VarseletErGitt;
  /** Dagen som gjelder etter TEs rettinger (`datoenSomGjelder`). */
  sendt: string | null;
  /** VS-U87 punkt 27: arbeidet, slik TE skrev det i varselet eller i kravposten. */
  arbeid?: string;
  /** Kravposten kravet er varselet for (VS-U87 punkt 22). */
  kravpost?: string;
}

/**
 * Varslene om vederlagsjustering i saken, i rekkefølgen de ble sendt: hvert varsel sendt eller lagt
 * til, kravet som er varselet etter § 34.1.2 og § 34.1.3 (`varseletFoerBrevet`, OV-U5, OV-U24), og
 * kravet som er varselet for en kravpost etter § 34.3.3 eller § 34.4 (`varseletForKravposten`,
 * VS-U48, VS-U87 punkt 22, OV-U120).
 */
export function varsleneIVederlaget(u: Utledning): VarseletIVederlaget[] {
  const s = u.spor.vederlag;
  const dokumenter = new Map([...dokumenterI(u.journal)].map((d, plass) => [d.id, { d, plass }]));
  const krav = new Map([...s.krav, ...s.kravUtenforRekken].map((k) => [k.id, k]));
  const iKravet = (k: Krav): Pick<VarseletIVederlaget, 'id' | 'dokument' | 'gitt' | 'sendt'> => ({
    id: k.id,
    dokument: k.dokument,
    gitt: 'kravet',
    sendt: datoenSomGjelder(u, k),
  });
  const egne = [s.varsler['34.1.2'], s.varsler['34.1.3'], ...s.kravpostvarsler].flatMap(
    (v): VarseletIVederlaget[] =>
      v && iVederlaget(v.hjemmel)
        ? [
            {
              id: v.id,
              hjemmel: v.hjemmel,
              dokument: v.dokument,
              gitt: erRegistrert(dokumenter.get(v.dokument)!.d.opplysninger) ? 'lagt_til' : 'sendt',
              sendt: datoenSomGjelder(u, v),
              ...(v.arbeid ? { arbeid: v.arbeid } : {}),
            },
          ]
        : []
  );
  const sporetsVarsler = (['34.1.2', '34.1.3'] as const).flatMap((hjemmel) => {
    const k = krav.get(varseletFoerBrevet(u, hjemmel) ?? '');
    return k ? [{ ...iKravet(k), hjemmel }] : [];
  });
  const forKravpostene = [...krav.values()].flatMap((k) =>
    kravposterI(k).flatMap((p): VarseletIVederlaget[] => {
      const hjemmel = varselhjemmel(p);
      return hjemmel && varseletForKravposten(u, k, p.id) === k.id
        ? [{ ...iKravet(k), hjemmel, arbeid: p.beskrivelse, kravpost: p.id }]
        : [];
    })
  );
  const plass = (v: VarseletIVederlaget) => dokumenter.get(v.dokument)!.plass;
  return [...egne, ...sporetsVarsler, ...forKravpostene].sort(
    (a, b) => (a.sendt ?? '').localeCompare(b.sendt ?? '') || plass(a) - plass(b)
  );
}

const iVederlaget = (h: Varselhjemmel): h is VarseletIVederlaget['hjemmel'] =>
  VARSELSPOR[h] === 'vederlag';

export const VISNING_I_VEDERLAGET = {
  // OV-U15: der TE krever endring, kreves det ikke varsel etter § 34.1.2 (§ 34.1.1).
  varseletikett: (u) => (varselEtter3412KrevesIkke(u, null) ? 'varsel_kreves_ikke' : null),
  paaleggFrafalt: () => false,
  kravetErEtterspurt: () => false,
  senkning: SENKNING_I_VEDERLAGET,
} satisfies Sporsvisning;

/**
 * `beloep` er summen av de faste beløpene i kroner, eller `null` når ingen post har et fast
 * beløp, og `antall_uten_fast_beloep` er kravpostene summen ikke regner med (`FasteBeloep`,
 * arbeidsvalget 12.11 i #1779).
 */
export interface Beloepene {
  beloep: number | null;
  antall_uten_fast_beloep: number;
}

/** Kravet, svaret og enigheten om vederlaget i sakslisten (#1022). */
export interface VederlagetISakslisten {
  krav: Beloepene | null;
  /** Beløpet er det byggherren godkjenner om ingen påberopelse fører fram (OV-U31). */
  svar: (Beloepene & { resultat: Vederlagsresultat; subsidiaert: boolean }) | null;
  /**
   * `uten_fast_beloep` er betegnelsene på kravpostene uten fast beløp i det første laget, som
   * `beloep` ikke regner med (OV-U73, svar 6 A i #1663).
   */
  enighet: { beloep: number | null; uten_fast_beloep: string[]; virkning: Enighetsvirkning } | null;
}

const beloepene = (b: FasteBeloep): Beloepene => ({
  beloep: b.sum === null ? null : tilTall(b.sum),
  antall_uten_fast_beloep: b.utenFastBeloep,
});

/**
 * Byggherrens gjeldende svar på vederlaget, med resultatet i det første standpunktet til et
 * beløp. Subsidiært når et av standpunktene til beløpene er det (`standpunktetErSubsidiaert`).
 */
function vederlagssvaretISakslisten(u: Utledning): VederlagetISakslisten['svar'] {
  const svar = u.spor.vederlag.gjeldendeSvar;
  const poster = (svar?.standpunkter ?? []).filter((p) => p.art === 'beloep');
  if (!svar || !poster.length) return null;
  return {
    resultat: poster[0]!.resultat,
    ...beloepene(fasteBeloepISvaret(svar)),
    subsidiaert: poster.some((p) => standpunktetErSubsidiaert(u, 'vederlag', p.id)),
  };
}

export function vederlagetISakslisten(u: Utledning): VederlagetISakslisten {
  const s = u.spor.vederlag;
  const virkning = enighetensVirkning(u, 'vederlag');
  return {
    krav: s.gjeldendeKrav ? beloepene(fasteBeloepIKravet(s.gjeldendeKrav)) : null,
    svar: vederlagssvaretISakslisten(u),
    enighet:
      s.enighet && virkning
        ? {
            beloep: s.enighet.grunnlag.utfall.beloep ?? null,
            uten_fast_beloep: (s.enighet.grunnlag.utfall.uten_fast_beloep ?? []).map(
              (id) =>
                s.krav.flatMap((k) => kravposterI(k)).find((p) => p.id === id)?.betegnelse ?? id
            ),
            virkning,
          }
        : null,
  };
}
