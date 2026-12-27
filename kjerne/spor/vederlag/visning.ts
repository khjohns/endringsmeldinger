/**
 * Visningen i vederlagssporet: byggherrens svar slik visningen viser det, og etiketten for
 * varselet etter § 34.1.2. `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { vederlagetIEnigheten, type PostMedBeloep } from '../../utledning/godtattavslag.ts';
import { enighetenVises, slikDenVises } from '../../utledning/slikdenvises.ts';
import { postlisten, type Paaberopt, type Vederlagspost } from './frysing.ts';
import { posteneUtenFastBeloep } from './tekst.ts';
import { beloep, NULL_OERE, type Oere, tilTall } from '../../regler/beloep.ts';
import { girIkkeOppgjoer } from '../../regler/vederlag.ts';
import type { Vederlagsresultat } from '../../regler/typer.ts';
import { varselEtter3412KrevesIkke } from '../../utledning/gjeldende.ts';
import { lageneISvaret, standpunktetErSubsidiaert } from '../../utledning/predikater.ts';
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
  kravposterI,
  utregningIVederlaget,
  venterPaaTilbud,
  type FasteBeloep,
} from './format.ts';
import {
  etterBeregningsregel,
  type Beregningsregel,
  type Formutfall,
  type Krav,
  type Part,
  type Svar,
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
 * Det byggherren godkjenner i ett lag i svaret på vederlaget. `antall_uten_fast_beloep` er kravpostene med en godkjent
 * oppgjørsform uten beløp. De to andre gruppene er betegnelsene på kravposter som heller ikke har et beløp i laget,
 * og hver kravpost står i bare én av dem.
 */
export interface Vederlagslaget extends Beloepene {
  resultat: Vederlagsresultat;
  /** Byggherren krever et tilbud for kravposten (OV-U115 punkt 5a). */
  venter_paa_tilbud?: string[];
  /** Byggherren avslår oppgjørsformen, uten å mene en annen eller kreve tilbud. */
  avslaatt_oppgjoersform?: string[];
}

/** Kravet, svaret og enighetene om vederlaget i rapporten (#3098, U-6 og U-7 i BF-53). */
export interface VederlagetIRapporten {
  /** `uten_fast_beloep` er oppgjørsformen for hver kravpost uten fast beløp, i kravets rekkefølge. */
  krav: (Beloepene & { uten_fast_beloep: Beregningsregel[] }) | null;
  /**
   * Det byggherren godkjenner prinsipalt, og om ingen påberopelse fører fram. Avviser byggherren
   * forholdet, er det prinsipale at vederlaget avslås. `subsidiaert` er `null` når svaret ikke har
   * et subsidiært standpunkt.
   */
  svar: { prinsipalt: Vederlagslaget; subsidiaert: Vederlagslaget | null } | null;
  /**
   * De registrerte enighetene, om det gjeldende svaret først. `virkning` er `null` for en enighet om
   * et eldre svar, der løsningen ikke avgjør om den står (OV-U110).
   */
  enigheter: (BeloepeneIEnigheten & { virkning: Enighetsvirkning | null })[];
}

/** Kravpostene i ett lag i svaret: summen av de faste beløpene, og de som ikke har et (`Vederlagslaget`). */
function kravposteneILaget(svar: Svar, krav: Krav, lag: 0 | -1): Omit<Vederlagslaget, 'resultat'> {
  const faste: Oere[] = [];
  const venter: string[] = [];
  const avslaatt: string[] = [];
  let uten = 0;
  for (const p of utregningIVederlaget(svar.utregning).poster) {
    const iLaget = p.lag.at(lag);
    const post = kravposterI(krav).find((x) => x.id === p.gjelder)!;
    if (iLaget?.beloep != null) faste.push(beloep(iLaget.beloep)!);
    else if (venterPaaTilbud(svar, post.id)) venter.push(post.betegnelse);
    else if (girIkkeOppgjoer(iLaget?.oppgjoer)) avslaatt.push(post.betegnelse);
    else uten++;
  }
  return {
    ...beloepene({
      sum: faste.length ? faste.reduce((a, b) => a + b, NULL_OERE) : null,
      utenFastBeloep: uten,
    }),
    ...(venter.length ? { venter_paa_tilbud: venter } : {}),
    ...(avslaatt.length ? { avslaatt_oppgjoersform: avslaatt } : {}),
  };
}

function vederlagssvaretIRapporten(u: Utledning): VederlagetIRapporten['svar'] {
  const { gjeldendeSvar: svar, krav: kravene } = slikDenVises(u).spor.vederlag;
  const krav = kravene.find((k) => k.id === svar?.gjelder);
  if (!krav || !svar?.standpunkter.some((s) => s.art === 'beloep')) return null;
  const { resultat, subsidiaert_resultat: iSisteLag } = utregningIVederlaget(svar.utregning);
  return lageneISvaret<Vederlagslaget>(
    u,
    'vederlag',
    { resultat, ...kravposteneILaget(svar, krav, 0) },
    iSisteLag ? { resultat: iSisteLag, ...kravposteneILaget(svar, krav, -1) } : null,
    { resultat: 'avslaatt', beloep: 0, antall_uten_fast_beloep: 0 }
  );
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
    svar: vederlagssvaretIRapporten(u),
    enigheter: enigheter.flatMap(
      ({ enighet, kravet, virkning }) => enighetenIVederlaget(u, enighet, [kravet], virkning) ?? []
    ),
  };
}
