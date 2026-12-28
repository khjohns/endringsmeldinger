/**
 * Visningen i vederlagssporet: byggherrens svar slik visningen viser det, og etiketten for
 * varselet etter § 34.1.2. `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { vederlagetIEnigheten, type PostMedBeloep } from '../../utledning/godtattavslag.ts';
import { enighetenVises, slikDenVises } from '../../utledning/slikdenvises.ts';
import { postlisten, type Paaberopt, type Vederlagspost } from './frysing.ts';
import { posteneUtenFastBeloep } from './tekst.ts';
import { beloep, NULL_OERE, type Oere, tilTall } from '../../regler/beloep.ts';
import { besvarteKravposter } from './utledning.ts';
import type { Vederlagsresultat } from '../../regler/typer.ts';
import { varselEtter3412KrevesIkke } from '../../utledning/gjeldende.ts';
import { standpunktetErSubsidiaert } from '../../utledning/predikater.ts';
import type { Utledning } from '../../utledning/typer.ts';
import type {
  EnighetIRapporten,
  Enighetsvirkning,
  Sporssenkning,
  Sporsvisning,
} from '../../utledning/visning.ts';
import {
  beloepeneILagene,
  fasteBeloepIKravet,
  fasteBeloepISvaret,
  harKrevdTilbud,
  kravposterI,
  utregningIVederlaget,
  venterPaaTilbud,
  type FasteBeloep,
} from './format.ts';
import {
  etterBeregningsregel,
  type Beregningsregel,
  type Formutfall,
  type Part,
  type Svar,
  type Vederlagsledd,
} from '../../typer.ts';
import { lagFraForholdet } from '../forhold/frysing.ts';

/**
 * Byggherrens svar på vederlaget slik visningen viser det (svarene i #1047 24.10): postene
 * og påberopelsene med lagene brevet ga dem (`postlisten`), brevet og parten. `eldreKravversjon` skiller svaret på
 * en eldre kravversjon fra kravet som venter på svar (MM-U24, MM-U9).
 */
export interface Vederlagssvaret {
  svar: string;
  dokument: string;
  hendelse: string;
  part: Part;
  kravversjon: string;
  eldreKravversjon: boolean;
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
  return lagFraForholdet(kilde, kilde.beslutningsgrunnlag);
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
    eldreKravversjon: svar.gjelder !== slikDenVises(u).spor.vederlag.gjeldendeKrav?.id,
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

export const VISNING_I_VEDERLAGET = {
  // OV-U15: der TE krever endring, kreves det ikke varsel etter § 34.1.2 (§ 34.1.1).
  varseletikett: (u) => (varselEtter3412KrevesIkke(u) ? 'varsel_kreves_ikke' : null),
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
  svar:
    | (Beloepene & {
        resultat: Vederlagsresultat;
        subsidiaert: boolean;
        /**
         * Betegnelsene på kravpostene i kravet som gjelder, der byggherren har bedt om tilbud
         * (OV-U115 punkt 5a og 25). Feltet mangler når ingen venter.
         */
        venter_paa_tilbud?: string[];
      })
    | null;
  /**
   * `uten_fast_beloep` er betegnelsene på kravpostene uten fast beløp i det første laget, som
   * `beloep` ikke regner med (OV-U73, svar 6 A i #1663).
   */
  enighet: (BeloepeneIEnigheten & { virkning: Enighetsvirkning }) | null;
}

/** Det partene er enige om i vederlaget. */
export interface BeloepeneIEnigheten {
  beloep: number | null;
  uten_fast_beloep: string[];
  /** Oppgjøret for hver post uten fast sum, med betegnelsen til posten. */
  oppgjoersformer?: { post: string; oppgjoer: Formutfall }[];
  /** Betegnelsene på kravpostene som venter på tilbud, og som enigheten ikke gjelder (OV-U115 punkt 25). */
  venter_paa_tilbud?: string[];
  /**
   * Bare når kravet mot det bestridte i en endringsordre er avslått: postene som står som før
   * (EO-U73 ledd 1). `beloep` er `null` når ingen av de andre postene har et fast beløp.
   */
  avslaatt?: PostMedBeloep[];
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
  const saken = slikDenVises(u);
  const svar = saken.spor.vederlag.gjeldendeSvar;
  const poster = (svar?.standpunkter ?? []).filter((p) => p.art === 'beloep');
  if (!svar || !poster.length) return null;
  const { gjeldendeKrav, gjeldendeSvar } = u.spor.vederlag;
  const venter =
    gjeldendeKrav && gjeldendeSvar?.gjelder === gjeldendeKrav.id
      ? kravposterI(gjeldendeKrav).filter((p) => venterPaaTilbud(gjeldendeSvar, p.id))
      : [];
  return {
    ...(venter.length ? { venter_paa_tilbud: venter.map((p) => p.betegnelse) } : {}),
    resultat: poster[0]!.resultat,
    ...beloepene(fasteBeloepISvaret(svar)),
    subsidiaert: poster.some((p) => standpunktetErSubsidiaert(saken, 'vederlag', p.id)),
  };
}

/** Enigheten om kravpostene som ikke venter på tilbud, eller `null` når alle venter. */
function enighetenIVederlaget(
  u: Utledning,
  enighet: EnighetIRapporten['enighet'],
  krav: Utledning['spor']['vederlag']['krav'],
  virkning?: Enighetsvirkning | null
): (BeloepeneIEnigheten & { virkning: Enighetsvirkning | null }) | null {
  const svar = u.svar[enighet.grunnlag.svar].svar;
  const poster = kravposterI(krav.find((k) => k.id === svar.gjelder)!);
  const venter = poster.filter((p) => venterPaaTilbud(svar, p.id));
  if (venter.length === poster.length) return null;
  const avgjorte = poster.filter((p) => !venter.includes(p)).map((p) => p.id);
  const { beloep: beloepet, avslaatt } = vederlagetIEnigheten(u, enighet);
  const { uten_fast_beloep: uten = [], oppgjoersformer } = enighet.grunnlag.utfall;
  const erGjeldende = slikDenVises(u).spor.vederlag.enighet === enighet;
  return {
    virkning:
      virkning !== undefined
        ? virkning
        : erGjeldende
          ? enighetenVises(u, 'vederlag', avgjorte)
          : null,
    ...(venter.length ? { venter_paa_tilbud: venter.map((p) => p.betegnelse) } : {}),
    beloep: beloepet,
    uten_fast_beloep: posteneUtenFastBeloep(uten, krav),
    ...(oppgjoersformer && {
      oppgjoersformer: oppgjoersformer.map(({ gjelder, oppgjoer }) => ({
        post: posteneUtenFastBeloep([gjelder], krav)[0]!,
        oppgjoer,
      })),
    }),
    ...(avslaatt && { avslaatt }),
  };
}

export function vederlagetISakslisten(u: Utledning): VederlagetISakslisten {
  const s = slikDenVises(u).spor.vederlag;
  const enighet = s.enighet && enighetenIVederlaget(u, s.enighet, s.krav);
  return {
    krav: s.gjeldendeKrav ? beloepene(fasteBeloepIKravet(s.gjeldendeKrav)) : null,
    svar: vederlagssvaretISakslisten(u),
    enighet: enighet?.virkning ? { ...enighet, virkning: enighet.virkning } : null,
  };
}

/**
 * Summen i rapporten og regnearket. Bare godkjente oppgjørsformer uten beløp teller i
 * `antall_uten_fast_beloep`. Et tapt krav om fast sum bidrar med null i summen (VS-U164).
 */
export interface Vederlagslaget extends Beloepene {
  resultat: Vederlagsresultat;
  /** Byggherren krever et tilbud for kravposten (OV-U115 punkt 5a). */
  venter_paa_tilbud?: string[];
  /** Byggherren avslår oppgjørsformen, uten å mene en annen eller kreve tilbud. */
  avslaatt_oppgjoersform?: string[];
  avslaatt_justering?: string[];
  uavklart_oppgjoersform?: string[];
  /** Tilbud kreves bare hvis innsigelsen om tap ikke fører frem (#3560, svar 8 A). */
  betinget_tilbud?: string[];
  tapt?: string[];
}

/** Kravet, svaret og enighetene om vederlaget i rapporten (#3098, U-6 og U-7 i BF-53). */
export interface VederlagetIRapporten {
  /** `uten_fast_beloep` er oppgjørsformen for hver kravpost uten fast beløp, i kravets rekkefølge. */
  krav: (Beloepene & { uten_fast_beloep: Beregningsregel[] }) | null;
  /** GR-U34 og GR-U48. Forbeholdet gjelder hele svaret. */
  svar_betinget?: 'ubesvart' | 'avvist';
  /** VS-U165. Summene alene viser ikke hva hvert vilkår betyr for den enkelte posten. */
  svarposter?: { post: string; ledd: Vederlagsledd[]; venter: boolean; betinget_tilbud: boolean }[];
  /** Summene med og uten innsigelsene, etter leddene i hver kravpost. */
  svar: { prinsipalt: Vederlagslaget; subsidiaert: Vederlagslaget | null } | null;
  /**
   * De registrerte enighetene, om det gjeldende svaret først. `virkning` er `null` for en enighet om
   * et eldre svar, der løsningen ikke avgjør om den står (OV-U110).
   */
  enigheter: (BeloepeneIEnigheten & { virkning: Enighetsvirkning | null })[];
}

function oppsummerKravpostene(
  poster: (ReturnType<typeof besvarteKravposter>[number] & { betingetTilbud: boolean })[],
  ledd: 0 | -1,
  resultat: Vederlagsresultat
): Vederlagslaget {
  const faste: Oere[] = [];
  const venter: string[] = [];
  const avslaatt: string[] = [];
  const tilbud: string[] = [];
  const justering: string[] = [];
  const uavklart: string[] = [];
  const tapt: string[] = [];
  let uten = 0;
  for (const { post, svar, betingetTilbud } of poster) {
    const { betegnelse } = post;
    const valgt = svar.ledd.at(ledd)!;
    if (svar.venter) venter.push(betegnelse);
    else if (svar.tapt && ledd === 0) {
      tapt.push(betegnelse);
      if ('beloep' in svar.godtatt) faste.push(NULL_OERE);
    } else if (betingetTilbud) tilbud.push(betegnelse);
    else if (valgt.beloep !== undefined) faste.push(beloep(valgt.beloep)!);
    else if (valgt.foererFram.includes('avslag')) justering.push(betegnelse);
    else if (valgt.oppgjoer.form === 'ikke_sagt') uavklart.push(betegnelse);
    else if (valgt.oppgjoer.form === 'avslaatt') avslaatt.push(betegnelse);
    else uten++;
  }
  return {
    resultat,
    ...beloepene({
      sum: faste.length ? faste.reduce((a, b) => a + b, NULL_OERE) : null,
      utenFastBeloep: uten,
    }),
    ...(venter.length ? { venter_paa_tilbud: venter } : {}),
    ...(avslaatt.length ? { avslaatt_oppgjoersform: avslaatt } : {}),
    ...(tilbud.length ? { betinget_tilbud: tilbud } : {}),
    ...(justering.length ? { avslaatt_justering: justering } : {}),
    ...(uavklart.length ? { uavklart_oppgjoersform: uavklart } : {}),
    ...(tapt.length ? { tapt } : {}),
  };
}

function vederlagssvaretIRapporten(
  u: Utledning
): Pick<VederlagetIRapporten, 'svar' | 'svar_betinget' | 'svarposter'> {
  const svar = u.spor.vederlag.gjeldendeSvar;
  if (!svar) return { svar: null };
  const poster = besvarteKravposter(u, svar).map((p) => ({
    ...p,
    betingetTilbud: p.svar.tapt && harKrevdTilbud(svar, p.post.id),
  }));
  const { resultat, subsidiaert_resultat: sisteResultat } = utregningIVederlaget(svar.utregning);
  const foerste = oppsummerKravpostene(poster, 0, resultat);
  const siste = sisteResultat ? oppsummerKravpostene(poster, -1, sisteResultat) : null;
  const svarposter = poster.map(({ post, svar, betingetTilbud }) => ({
    post: post.betegnelse,
    ledd: svar.ledd,
    venter: svar.venter,
    betinget_tilbud: betingetTilbud,
  }));
  if (u.forholdAvklart) return { svarposter, svar: { prinsipalt: foerste, subsidiaert: siste } };
  const besvart = u.spor.forhold.gjeldendeSvar !== null;
  return {
    svarposter,
    svar_betinget: besvart ? 'avvist' : 'ubesvart',
    svar: {
      prinsipalt: {
        resultat: besvart ? 'avslaatt' : resultat,
        beloep: besvart && foerste.beloep !== null ? 0 : null,
        antall_uten_fast_beloep: 0,
      },
      subsidiaert: siste ?? foerste,
    },
  };
}

export function vederlagetIRapporten(
  u: Utledning,
  enigheter: readonly EnighetIRapporten[]
): VederlagetIRapporten {
  const s = slikDenVises(u).spor.vederlag;
  const krav = s.gjeldendeKrav;
  return {
    krav: krav && {
      ...beloepene(fasteBeloepIKravet(krav)),
      uten_fast_beloep: kravposterI(krav).flatMap((p) =>
        etterBeregningsregel(p) ? [p.oppgjoersform] : []
      ),
    },
    ...vederlagssvaretIRapporten(u),
    enigheter: enigheter.flatMap(
      ({ enighet, kravet, virkning }) => enighetenIVederlaget(u, enighet, [kravet], virkning) ?? []
    ),
  };
}
