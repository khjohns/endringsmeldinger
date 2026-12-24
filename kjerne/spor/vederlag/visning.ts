/**
 * Visningen i vederlagssporet: byggherrens svar slik visningen viser det, og etiketten for
 * varselet etter § 34.1.2. `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { vederlagsavslaget, type PostMedBeloep } from '../../utledning/godtattavslag.ts';
import { enighetenVises, slikDenVises } from '../../utledning/slikdenvises.ts';
import { postlisten, type Paaberopt, type Vederlagspost } from './frysing.ts';
import { posteneUtenFastBeloep } from './tekst.ts';
import { beloep, NULL_OERE, tilTall } from '../../regler/beloep.ts';
import type { Vederlagsresultat } from '../../regler/typer.ts';
import { datoenSomGjelder } from '../../utledning/dagene.ts';
import { varselEtter3412KrevesIkke } from '../../utledning/gjeldende.ts';
import {
  lageneISvaret,
  standpunktetErSubsidiaert,
  vurdertVedRegistreringen,
} from '../../utledning/predikater.ts';
import type { Utledning } from '../../utledning/typer.ts';
import { sakenNaa, type SakenPaaDagen } from '../../utledning/rettingen.ts';
import type {
  EnighetIRapporten,
  Enighetsvirkning,
  Sporssenkning,
  Sporsvisning,
} from '../../utledning/visning.ts';
import { sisteRettingFor } from '../../utledning/rettingen.ts';
import {
  beloepeneILagene,
  fasteBeloepIKravet,
  fasteBeloepISvaret,
  kravposterI,
  produktivitetspostI,
  utregningIVederlaget,
  type FasteBeloep,
} from './format.ts';
import { etterBeregningsregel, type Beregningsregel, type Part, type Svar } from '../../typer.ts';
import type { VarselIEtEldreKrav } from '../../frosset/standpunkt.ts';
import { varslerIEldreKrav } from './utledning.ts';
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
 * datoen som gjelder for det på dagen `p`, så byggherren ser hvilket brev som er varselet for posten
 * (D-15, U-15, A2 og A3 i #2509).
 */
export function varseleneIEldreKrav(p: SakenPaaDagen): VarseletIEtEldreKrav[] {
  const u = p.saken;
  return varslerIEldreKrav(p).map((v) => {
    const krav = slikDenVises(u).spor.vederlag.kravUtenforRekken.find(
      (k) => k.dokument === v.dokument
    )!;
    const retting = sisteRettingFor(p.rettinger, krav.id);
    return {
      ...v,
      sendt: datoenSomGjelder({ journal: u.journal, rettinger: [...p.rettinger] }, krav),
      ...(retting ? { rettetIDokument: retting.dokument } : {}),
    };
  });
}

export const VISNING_I_VEDERLAGET = {
  // OV-U15: der TE krever endring, kreves det ikke varsel etter § 34.1.2 (§ 34.1.1).
  varseletikett: (u) => (varselEtter3412KrevesIkke(sakenNaa(u)) ? 'varsel_kreves_ikke' : null),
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
  enighet: (BeloepeneIEnigheten & { virkning: Enighetsvirkning }) | null;
}

/** Det partene er enige om i vederlaget. */
export interface BeloepeneIEnigheten {
  beloep: number | null;
  uten_fast_beloep: string[];
  /**
   * Bare når kravet mot det bestridte i en endringsordre er avslått: postene som står som før
   * (EO-U73 ledd 1). `beloep` er `null` når hele kravet er avslått.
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
  return {
    resultat: poster[0]!.resultat,
    ...beloepene(fasteBeloepISvaret(svar)),
    subsidiaert: poster.some((p) => standpunktetErSubsidiaert(saken, 'vederlag', p.id)),
  };
}

function beloepeneIEnigheten(
  u: Utledning,
  enighet: EnighetIRapporten['enighet'],
  krav: Utledning['spor']['vederlag']['krav']
): BeloepeneIEnigheten {
  const { utfall } = enighet.grunnlag;
  const avslaget = vederlagsavslaget(u, enighet);
  return {
    beloep: avslaget?.heleKravet ? null : (utfall.beloep ?? null),
    uten_fast_beloep: posteneUtenFastBeloep(utfall.uten_fast_beloep ?? [], krav),
    ...(avslaget && { avslaatt: avslaget.staar }),
  };
}

export function vederlagetISakslisten(u: Utledning): VederlagetISakslisten {
  const s = slikDenVises(u).spor.vederlag;
  const virkning = enighetenVises(u, 'vederlag');
  return {
    krav: s.gjeldendeKrav ? beloepene(fasteBeloepIKravet(s.gjeldendeKrav)) : null,
    svar: vederlagssvaretISakslisten(u),
    enighet:
      s.enighet && virkning
        ? {
            ...beloepeneIEnigheten(u, s.enighet, s.krav),
            virkning,
          }
        : null,
  };
}

/** Det byggherren godkjenner i ett lag i svaret på vederlaget. */
export type Vederlagslaget = Beloepene & { resultat: Vederlagsresultat };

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

/** Beløpene postene i svaret har i ett lag: summen av de faste, og antallet uten fast beløp. */
function beloepeneILaget(svar: Svar, lag: 0 | -1): Beloepene {
  const iLaget = [...beloepeneILagene(svar.utregning).values()].map((l) => l.at(lag) ?? null);
  const faste = iLaget.flatMap((b) => (b === null ? [] : [beloep(b)!]));
  return beloepene({
    sum: faste.length ? faste.reduce((a, b) => a + b, NULL_OERE) : null,
    utenFastBeloep: iLaget.length - faste.length,
  });
}

function vederlagssvaretIRapporten(u: Utledning): VederlagetIRapporten['svar'] {
  const svar = slikDenVises(u).spor.vederlag.gjeldendeSvar;
  if (!svar?.standpunkter.some((s) => s.art === 'beloep')) return null;
  const { resultat, subsidiaert_resultat: iSisteLag } = utregningIVederlaget(svar.utregning);
  return lageneISvaret<Vederlagslaget>(
    u,
    'vederlag',
    { resultat, ...beloepeneILaget(svar, 0) },
    iSisteLag ? { resultat: iSisteLag, ...beloepeneILaget(svar, -1) } : null,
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
      uten_fast_beloep: [...kravposterI(krav), produktivitetspostI(krav)].flatMap((p) =>
        p && etterBeregningsregel(p) ? [p.oppgjoersform] : []
      ),
    },
    svar: vederlagssvaretIRapporten(u),
    enigheter: enigheter.map(({ enighet, virkning, svar, kravet }) => ({
      virkning,
      ...beloepeneIEnigheten(u, enighet, [kravet]),
      // MM-U45 punkt 2: utfallet har 0 når ingen av postene har et fast beløp.
      ...(beloepeneILaget(svar, 0).beloep === null ? { beloep: null } : {}),
    })),
  };
}
