/**
 * Visningen i vederlagssporet: byggherrens svar slik visningen viser det, og etiketten for
 * varselet etter § 34.1.2. `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { vederlagetIEnigheten, type PostMedBeloep } from '../../utledning/godtattavslag.ts';
import { bortfalletISporet } from '../../utledning/bortfallet.ts';
import { enighetenVises, sakenFoerBrevet, slikDenVises } from '../../utledning/slikdenvises.ts';
import { posteneUtenFastBeloep } from './tekst.ts';
import { beloep, NULL_OERE, type Oere, tilTall } from '../../regler/beloep.ts';
import { beloepsresultatet, besvarteKravposter, type tilstandenIVederlaget } from './utledning.ts';
import { svaretSomGjelder } from '../forhold/visning.ts';
import type { Vederlagsresultat } from '../../regler/typer.ts';
import { varselEtter3412KrevesIkke } from '../../utledning/gjeldende.ts';
import type { Utledning } from '../../utledning/typer.ts';
import type {
  EnighetIRapporten,
  Enighetsvirkning,
  Sporssenkning,
  Sporsvisning,
} from '../../utledning/visning.ts';
import {
  beloepeneILeddene,
  fasteBeloepIKravet,
  harKrevdTilbud,
  hovedleddet,
  type Standpunktsvilkaar,
  kravposterI,
  standpunkteneMedVilkaar,
  svarenePaaKravpostene,
  svaretGjelderEtVarsel,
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

/** OV-U155 og #3631. Oversikten viser hovedleddet i brevet. Vilkåret ved summen
 * gjelder bare hvis det er et vilkår for minst ett av beløpene vi legger sammen.
 */
export function oversiktenISvaret(
  svar: Svar,
  tilstander: ReturnType<typeof tilstandenIVederlaget>
) {
  const besvarte = tilstander.flatMap(({ besvart }) =>
    besvart?.krav === svar.gjelder ? [besvart] : []
  );
  const innsigelse = svar.standpunkter.find(
    (x) => x.art === 'rettidighet' && x.hjemmel === '34.1.2' && !x.iTide
  );
  const medHovedledd = posterISvaret(besvarte, svar).map((p) => ({
    ...p,
    linje: hovedleddet(p.svar, !!innsigelse),
  }));
  const poster = medHovedledd.map(({ post, svar: rad, beloepsresultat, linje }) => {
    return {
      gjelder: post.id,
      ...linje,
      beloepsresultat:
        linje.hoved === rad.ledd[0] ? beloepsresultat : beloepsresultatet(svar, post, linje.hoved),
    };
  });
  const { lag, betingetBeloep, betingetAntall, utenFast } = oppsummerKravpostene(
    medHovedledd,
    (p) => p.linje.hoved
  );
  const forbehold: Standpunktsvilkaar[] =
    innsigelse?.art === 'rettidighet' ? [{ vilkaar: '34.1.2', standpunkt: innsigelse }] : [];
  return {
    poster,
    godkjent: lag.beloep,
    vilkaar: betingetBeloep ? forbehold : [],
    utenFast,
    ubetingetAntall: utenFast - betingetAntall,
    betingetAntall,
    vilkaarForAntallet: betingetAntall ? forbehold : [],
    standpunkter: standpunkteneMedVilkaar(
      svar,
      besvarte.map((p) => p.svar)
    ),
  };
}

/** MM-U79 og OV-U155. Postene og standpunktene følger rekkefølgen i det sendte brevet. */
export type Vederlagssvaret = {
  svar: string;
  dokument: string;
  hendelse: string;
  part: Part;
  poster: ReturnType<typeof svarenePaaKravpostene>;
  standpunkter: ReturnType<typeof standpunkteneMedVilkaar>;
} & ({ varsel: string } | { kravversjon: string; eldreKravversjon: boolean });

export function vederlagssvaret(u: Utledning, svar: Svar): Vederlagssvaret {
  if (svar.spor !== 'vederlag') throw new Error(`${svar.id} er ikke et svar på vederlaget`);
  const element = u.elementer[svar.id];
  return {
    svar: svar.id,
    dokument: svar.dokument,
    hendelse: element.hendelse,
    part: element.part,
    ...(svaretGjelderEtVarsel(svar)
      ? { varsel: svar.gjelder }
      : {
          kravversjon: svar.gjelder,
          eldreKravversjon: svar.gjelder !== slikDenVises(u).spor.vederlag.gjeldendeKrav?.id,
        }),
    poster: svarenePaaKravpostene(svar),
    standpunkter: standpunkteneMedVilkaar(svar),
  };
}

/** HF-U32 og HF-U33. Bare vilkårene for justeringen i samme kravpost teller. */
function godtatteJusteringer(svar: Svar) {
  return new Map(
    standpunkteneMedVilkaar(svar).flatMap(({ x, foran }) =>
      x.art === 'justering' && x.godtar ? [[x.gjelder, foran] as const] : []
    )
  );
}

/** HF-U29 punkt 8 i vederlaget, med HF-U31, HF-U32 og HF-U33. */
const SENKNING_I_VEDERLAGET: Sporssenkning = {
  godkjenteTall: (svar) => beloepeneILeddene(svar.utregning),
  justeringIkkeGodtatt: (ny, tidligere) => {
    const naa = godtatteJusteringer(ny);
    return [...godtatteJusteringer(tidligere)].flatMap(([gjelder, foer]) => {
      const vilkaar = naa.get(gjelder);
      return !vilkaar || vilkaar.length > foer.length ? [gjelder] : [];
    });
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
  /** Beløpet er det byggherren godkjenner om ingen påberopelse fører fram (OV-U31).
   * Antallet gjelder godkjente oppgjørsformer uten fast beløp. Ventende poster står for seg. */
  svar:
    | (Beloepene & {
        resultat: Vederlagsresultat;
        /** Gjelder summen når det finnes beløp, ellers svaret på oppgjørsformen. */
        subsidiaert: boolean;
        /**
         * Betegnelsene på kravpostene i kravet som gjelder, der byggherren har bedt om tilbud
         * (OV-U115 punkt 5a og 25). Feltet mangler når ingen venter.
         */
        venter_paa_tilbud?: string[];
      })
    | null;
  /**
   * `uten_fast_beloep` er betegnelsene på kravpostene uten fast beløp i det første leddet, som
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

// Etter eget trekk eller godtatt innsigelse kan forholdet få nye svar (VS-U168, GR-U34 punkt 12).
export function forholdVedVederlaget(u: Utledning): Utledning {
  const fall = bortfalletISporet(u, 'vederlag');
  return fall?.spor === 'vederlag' || fall?.art === 'godtatt_innsigelse'
    ? sakenFoerBrevet(u, fall.dokument)!
    : u;
}

/** OV-U31 og GR-U34. Vis hele svaret uten innsigelsene, også når bare én post har vilkår.
 * Et tidligere svar kan fortsatt vises etter bortfall, men ingen av postene venter da på tilbud.
 */
function vederlagssvaretISakslisten(
  u: Utledning,
  forhold: Utledning
): VederlagetISakslisten['svar'] {
  const svar = slikDenVises(u).spor.vederlag.gjeldendeSvar;
  if (!svar) return null;
  const { foerste, siste, betingetBeloep } = svarsummer(u, svar);
  const samlet = siste ?? foerste;
  const venter = samlet.venter_paa_tilbud;
  return {
    ...(venter && { venter_paa_tilbud: venter }),
    resultat: samlet.resultat,
    beloep: samlet.beloep,
    antall_uten_fast_beloep: samlet.antall_uten_fast_beloep,
    subsidiaert:
      !forhold.forholdAvklart || (samlet.beloep === null ? siste !== null : betingetBeloep),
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
    ...(venter.length && !u.bortfall[svar.gjelder]
      ? { venter_paa_tilbud: venter.map((p) => p.betegnelse) }
      : {}),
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

export function vederlagetISakslisten(
  u: Utledning,
  forhold = forholdVedVederlaget(u)
): VederlagetISakslisten {
  const s = slikDenVises(u).spor.vederlag;
  const enighet = s.enighet && enighetenIVederlaget(u, s.enighet, s.krav);
  return {
    krav: s.gjeldendeKrav ? beloepene(fasteBeloepIKravet(s.gjeldendeKrav)) : null,
    svar: vederlagssvaretISakslisten(u, forhold),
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

function posterISvaret(
  besvarte: ReturnType<typeof besvarteKravposter>,
  svar: Svar,
  gjeldende?: string
) {
  return besvarte.map((p) => ({
    ...p,
    venterNaa: p.svar.venter && svar.gjelder === gjeldende,
    betingetTilbud: p.svar.tapt && harKrevdTilbud(svar, p.post.id),
  }));
}

function oppsummerKravpostene<T extends ReturnType<typeof posterISvaret>[number]>(
  poster: T[],
  velg: (post: T) => Vederlagsledd
) {
  let betingetBeloep = false;
  let betingetAntall = 0;
  const faste: Oere[] = [];
  const venter: string[] = [];
  const avslaatt: string[] = [];
  const tilbud: string[] = [];
  const justering: string[] = [];
  const uavklart: string[] = [];
  const tapt: string[] = [];
  let uten = 0;
  for (const p of poster) {
    const { post, svar, betingetTilbud, venterNaa } = p;
    const { betegnelse } = post;
    const valgt = velg(p);
    if (svar.venter) {
      if (venterNaa) venter.push(betegnelse);
    } else if (valgt.oppgjoer?.form === 'tapt') {
      tapt.push(betegnelse);
      if ('beloep' in svar.godtatt) faste.push(NULL_OERE);
    } else if (betingetTilbud) tilbud.push(betegnelse);
    else if (valgt.beloep !== undefined) {
      faste.push(beloep(valgt.beloep)!);
      if (valgt.foererIkkeFram.length) betingetBeloep = true;
    } else if (valgt.oppgjoer.form === 'ikke_sagt') uavklart.push(betegnelse);
    else if (valgt.oppgjoer.form === 'avslaatt') avslaatt.push(betegnelse);
    else {
      // Excel viser kontraktens enhetspriser særskilt. I kortet inngår de i antallet (VS-U158).
      if (valgt.oppgjoer.form === 'enhetspriser' && valgt.foererFram.includes('avslag'))
        justering.push(betegnelse);
      else uten++;
      if (valgt.foererIkkeFram.includes('34.1.2')) betingetAntall++;
    }
  }
  const lag = {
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
  return { lag, betingetBeloep, betingetAntall, utenFast: uten + justering.length };
}

function svarsummer(u: Utledning, svar: Svar) {
  const poster = posterISvaret(
    besvarteKravposter(u, svar),
    svar,
    u.spor.vederlag.gjeldendeKrav?.id
  );
  const { resultat, subsidiaert_resultat: sisteResultat } = utregningIVederlaget(svar.utregning);
  const foerste = oppsummerKravpostene(poster, (p) => p.svar.ledd[0]!);
  const siste = sisteResultat && oppsummerKravpostene(poster, (p) => p.svar.ledd.at(-1)!);
  return {
    poster,
    foerste: { resultat, ...foerste.lag },
    siste: siste && sisteResultat ? { resultat: sisteResultat, ...siste.lag } : null,
    betingetBeloep: siste?.betingetBeloep ?? false,
  };
}

function vederlagssvaretIRapporten(
  u: Utledning,
  forhold: Utledning
): Pick<VederlagetIRapporten, 'svar' | 'svar_betinget' | 'svarposter'> {
  const svar = slikDenVises(u).spor.vederlag.gjeldendeSvar;
  if (!svar) return { svar: null };
  const { poster, foerste, siste } = svarsummer(u, svar);
  const svarposter = poster.map(({ post, svar, betingetTilbud, venterNaa }) => ({
    post: post.betegnelse,
    ledd: svar.ledd,
    venter: venterNaa,
    betinget_tilbud: betingetTilbud,
  }));
  if (forhold.forholdAvklart)
    return { svarposter, svar: { prinsipalt: foerste, subsidiaert: siste } };
  const besvart = svaretSomGjelder(forhold) !== null;
  return {
    svarposter,
    svar_betinget: besvart ? 'avvist' : 'ubesvart',
    svar: {
      prinsipalt: {
        resultat: besvart ? 'avslaatt' : foerste.resultat,
        beloep: besvart && foerste.beloep !== null ? 0 : null,
        antall_uten_fast_beloep: 0,
      },
      subsidiaert: siste ?? foerste,
    },
  };
}

export function vederlagetIRapporten(
  u: Utledning,
  enigheter: readonly EnighetIRapporten[],
  forhold: Utledning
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
    ...vederlagssvaretIRapporten(u, forhold),
    enigheter: enigheter.flatMap(
      ({ enighet, kravet, virkning }) => enighetenIVederlaget(u, enighet, [kravet], virkning) ?? []
    ),
  };
}
