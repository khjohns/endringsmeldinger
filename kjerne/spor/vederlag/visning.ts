/**
 * Visningen i vederlagssporet: byggherrens svar slik visningen viser det, og etiketten for
 * varselet etter § 34.1.2. `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { vederlagetIEnigheten, type PostMedBeloep } from '../../utledning/godtattavslag.ts';
import {
  betingelsenVedVisning,
  enighetenVises,
  slikDenVises,
} from '../../utledning/slikdenvises.ts';
import { posteneUtenFastBeloep } from './tekst.ts';
import { beloep, NULL_OERE, type Oere, tilTall } from '../../regler/beloep.ts';
import { alleKravene, beggeDelene, falletVedEgetTrekk } from '../../utledning/bortfallet.ts';
import { iDetRettedeDokumentet, varseletIDokumentet } from '../../utledning/dokumentene.ts';
import { tidligereSvar } from '../../utledning/innsigelser.ts';
import { byggerPaaVarselet, varseletForSeg } from '../../utledning/varslene.ts';
import { varseloppslag } from '../../format/varselendringer.ts';
import { brevene, muligeVarsler } from '../forhold/utledning.ts';
import { beloepsresultatet, besvarteKravposter, sisteUtgaver } from './utledning.ts';
import type { Vederlagsresultat } from '../../regler/typer.ts';
import {
  enighetenErBetinget,
  varselEtter3412KrevesIkke,
  type Svarbetingelse,
} from '../../utledning/gjeldende.ts';
import { prinsipaltOgSubsidiaert } from '../../utledning/predikater.ts';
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
  stedetForVarselet,
  svarenePaaKravpostene,
  svaretGjelderEtVarsel,
  utregningIVederlaget,
  venterPaaTilbud,
  type FasteBeloep,
} from './format.ts';
import {
  erKravpostvarselhjemmel,
  etterBeregningsregel,
  type Beregningsregel,
  type Formutfall,
  type Krav,
  type Kravpost,
  type Kravpostvarsel,
  type Kravpostvarselhjemmel,
  type MenerOmVarselet,
  type Part,
  type Svar,
  type Vederlagsledd,
} from '../../typer.ts';

type Kravposttilstand =
  | 'trukket'
  | 'bortfalt'
  | 'ubesvart'
  | 'besvart'
  | 'venter_paa_tilbud'
  | 'betinget'
  | 'avgjort';

/** OV-U144, KA-U75 og VS-U146 punkt 12. En ny versjon kan bruke samme post
 * uten at det forrige svaret gjelder den. Et nytt krav etter bortfall starter en ny rekke.
 */
export function tilstandenIVederlaget(u: Utledning) {
  const spor = u.spor.vederlag.gjeldendeKrav ? u.spor.vederlag : u.bortfalt.vederlag;
  const { gjeldendeKrav, sisteSvar, enighet } = spor;
  if (!gjeldendeKrav) return [];
  const fall = u.bortfall[gjeldendeKrav.id];
  const rekke = spor.krav.filter((k) => u.bortfall[k.id]?.utsagn === fall?.utsagn);
  const besvarte =
    sisteSvar && rekke.some((k) => k.id === sisteSvar.gjelder)
      ? besvarteKravposter(u, sisteSvar)
      : [];
  const poster = sisteUtgaver([...rekke.slice(0, -1), gjeldendeKrav]);
  const naa = new Set(kravposterI(gjeldendeKrav).map((p) => p.id));
  const trukket = falletVedEgetTrekk(u, 'vederlag', gjeldendeKrav.id);
  return [...poster.values()].map((post) => {
    const besvart = besvarte.find((p) => p.post.id === post.id) ?? null;
    const svar = !fall && spor.gjeldendeSvar && besvart ? besvart.svar : null;
    const tilstand = (): Kravposttilstand => {
      if (!naa.has(post.id) || trukket) return 'trukket';
      if (fall) return 'bortfalt';
      if (!svar) return 'ubesvart';
      if (!enighet) return 'besvart';
      if (svar.venter) return 'venter_paa_tilbud';
      if (enighetenErBetinget(u, enighet)) return 'betinget';
      return 'avgjort';
    };
    return { post, svar, besvart, tilstand: tilstand() };
  });
}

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
  svar_betinget?: Svarbetingelse;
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

/** OV-U31 og GR-U34. Vis hele svaret uten innsigelsene, også når bare én post har vilkår.
 * Et tidligere svar kan fortsatt vises etter bortfall, men ingen av postene venter da på tilbud.
 */
function vederlagssvaretISakslisten(
  u: Utledning,
  betingelse: Svarbetingelse | undefined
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
    subsidiaert: !!betingelse || (samlet.beloep === null ? siste !== null : betingetBeloep),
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

export function vederlagetISakslisten(u: Utledning): VederlagetISakslisten {
  const betingelse = betingelsenVedVisning(u, 'vederlag');
  const s = slikDenVises(u).spor.vederlag;
  const enighet = s.enighet && enighetenIVederlaget(u, s.enighet, s.krav);
  return {
    krav: s.gjeldendeKrav ? beloepene(fasteBeloepIKravet(s.gjeldendeKrav)) : null,
    ...(betingelse && { svar_betinget: betingelse }),
    svar: vederlagssvaretISakslisten(u, betingelse),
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
  svar_betinget?: Svarbetingelse;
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
  betingelse: Svarbetingelse | undefined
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
  return {
    svarposter,
    ...(betingelse && { svar_betinget: betingelse }),
    svar: prinsipaltOgSubsidiaert<Vederlagslaget>(betingelse, foerste, siste, (grunn) => ({
      resultat: grunn === 'avvist' ? 'avslaatt' : foerste.resultat,
      beloep: grunn === 'avvist' && foerste.beloep !== null ? 0 : null,
      antall_uten_fast_beloep: 0,
    })),
  };
}

export function vederlagetIRapporten(
  u: Utledning,
  enigheter: readonly EnighetIRapporten[],
  betingelse: Svarbetingelse | undefined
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
    ...vederlagssvaretIRapporten(u, betingelse),
    enigheter: enigheter.flatMap(
      ({ enighet, kravet, virkning }) => enighetenIVederlaget(u, enighet, [kravet], virkning) ?? []
    ),
  };
}

/** Et varsel etter punkt 34.3.3 eller 34.4 som svaret på vederlagskravet ikke gjelder (VS-U189). */
export interface VarselUtenforKravet {
  id: string;
  hjemmel: Kravpostvarselhjemmel;
  /** Brevet eller dokumentet varselet står i, eller brevet med innsigelsen når varselet ikke finnes. */
  sted: string;
  /** Kravpostene med fast sum det gjelder. Tom når ingen kravpost har vist til varselet. */
  poster: Kravpost[];
  /** Uten et varsel i et brev er det ikke noe eget svar å gi (OV-U150 punkt 6). */
  besvares: 'for_seg' | 'innlegg';
  /** Byggherrens innsigelse mot kravposter som ikke har hatt et slikt varsel. */
  innsigelse?: MenerOmVarselet;
}

/**
 * VS-U189: varslene byggherren ikke har svart på etter at kravposten fikk fast sum, og innsigelsene
 * mot kravposter uten et slikt varsel. Et varsel ingen av kravpostene har vist til, er med når det er
 * sendt før et krav med fast sum: saken sier da ikke hvilken kravpost det gjelder.
 */
export function varslerUtenforKravet(u: Utledning): VarselUtenforKravet[] {
  const krav = u.spor.vederlag.gjeldendeKrav;
  const fasteSummer = krav ? kravposterI(krav).filter((p) => !etterBeregningsregel(p)) : [];
  if (!krav || !fasteSummer.length) return [];
  const plass = new Map(u.journal.map((h, i) => [h.id, i]));
  const plassen = (brev: string) => plass.get(brev) ?? -1;
  const oppslag = varseloppslag(brevene(u));
  const kravene = alleKravene(u, 'vederlag').sort(
    (a, b) => plassen(a.dokument) - plassen(b.dokument)
  );
  const svarene = beggeDelene(u, 'vederlag').flatMap((s) => s.svarPaaVarsler);
  const besvartEtter = (id: string, k: Krav) =>
    svarene.some((s) => s.gjelder === id && plassen(s.dokument) > plassen(k.dokument));

  const funnet = new Map<string, VarselUtenforKravet>();
  const ta = (noekkel: string, v: Omit<VarselUtenforKravet, 'poster'>, post?: Kravpost) => {
    const poster = funnet.get(noekkel)?.poster ?? [];
    if (post && !poster.includes(post)) poster.push(post);
    funnet.set(noekkel, { ...v, poster });
  };
  const taVarselet = (
    { id, hjemmel, sted }: Pick<VarselUtenforKravet, 'id' | 'hjemmel' | 'sted'>,
    fikkFastSum: Krav,
    post?: Kravpost
  ) => {
    if (besvartEtter(id, fikkFastSum)) return;
    if (byggerPaaVarselet(u, krav, { id, hjemmel, dokument: sted })) return;
    const besvares = varseletForSeg(u, 'vederlag', id) ? 'for_seg' : 'innlegg';
    ta(id, { id, hjemmel, sted, besvares }, post);
  };

  const medSted = (v: Kravpostvarsel) => ({
    id: v.id,
    hjemmel: v.hjemmel,
    sted: stedetForVarselet(iDetRettedeDokumentet(u, v)),
  });
  const varsleneTil = (k: Krav) =>
    kravposterI(k).flatMap((p) => oppslag.historikkForPost(p, k.dokument));
  const brukte = new Set(u.spor.vederlag.krav.flatMap(varsleneTil).map((v) => v.id));
  // VS-U146 punkt 16: varslene i et krav som er trukket for seg, kan besvares for seg.
  const trukne = u.bortfalt.vederlag.krav.filter((k) => falletVedEgetTrekk(u, 'vederlag', k.id));
  const mulige = [
    ...trukne.flatMap(varsleneTil).map(medSted),
    ...muligeVarsler(u).flatMap(({ art, hjemmel, valg, sted }) =>
      art === 'varsel' && hjemmel
        ? [
            {
              id: valg.varsel,
              hjemmel,
              sted: 'dokument' in sted ? sted.dokument : sted.hendelse,
            },
          ]
        : []
    ),
  ];
  const foerKravet = new Set<string>();
  for (const { id, hjemmel, sted } of mulige) {
    if (!erKravpostvarselhjemmel(hjemmel) || brukte.has(id) || u.bortfall[id]) continue;
    const v = { id, hjemmel, sted };
    // En retting av dokumentet etter kravet flytter ikke varselet til etter kravet.
    const sendtI =
      u.dokumentene.find((d) =>
        varseletIDokumentet({ ...v, henvisning: { dokument: d.id, dato: d.sendt } }, d)
      )?.id ?? v.sted;
    const foerste = kravene.find(
      (k) =>
        plassen(k.dokument) > plassen(sendtI) &&
        kravposterI(k).some((p) => !etterBeregningsregel(p))
    );
    if (!foerste) continue;
    foerKravet.add(v.hjemmel);
    taVarselet(v, foerste);
  }

  const tidligere = tidligereSvar(u);
  for (const post of fasteSummer) {
    const varslene: Kravpostvarsel[] = [];
    let fikkFastSum: Krav | undefined;
    for (const k of kravene) {
      const p = kravposterI(k).find((x) => x.id === post.id);
      if (!p) continue;
      varslene.push(...oppslag.historikkForPost(p, k.dokument));
      fikkFastSum = etterBeregningsregel(p) ? undefined : (fikkFastSum ?? k);
    }
    for (const { id, hjemmel, sted } of varslene.map(medSted))
      if (erKravpostvarselhjemmel(hjemmel)) taVarselet({ id, hjemmel, sted }, fikkFastSum!, post);
    for (const hjemmel of ['34.3.3', '34.4'] as const) {
      const siste = tidligere
        .filter(({ standpunkt: p }) => p.gjelder === post.id && p.hjemmel === hjemmel)
        .at(-1);
      if (siste?.standpunkt.art !== 'rettidighet' || siste.standpunkt.iTide) continue;
      if (foerKravet.has(hjemmel) || varslene.some((v) => v.hjemmel === hjemmel)) continue;
      const { dokument: sted, standpunkt } = siste;
      const innsigelse = standpunkt.mener ?? 'for_sent';
      ta(
        `${sted} ${hjemmel} ${innsigelse}`,
        { id: standpunkt.id, hjemmel, sted, besvares: 'innlegg', innsigelse },
        post
      );
    }
  }
  return [...funnet.values()].sort((a, b) => plassen(a.sted) - plassen(b.sted));
}
