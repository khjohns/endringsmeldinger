/**
 * Varslene etter § 34.3.3 og § 34.4 for kravpostene i et vederlagskrav TE skriver (VS-U87 punkt
 * 22 og 23, D-19 i BF-14), lest av kjernen som brevet gjør, så skjemaet viser det brevet vil si.
 */

import { kravposterI, varseletPostenViserTil } from '#kjerne/spor/vederlag/format.ts';
import {
  eldreKravFoer,
  kanVaereGlemt,
  kravEtterDatoen,
  varslerFoerKravet,
  varslerSendtTilOgMed,
  kravpostvarslene,
  varseletForKravposten,
} from '#kjerne/spor/vederlag/utledning.ts';
import { varselhjemmel } from '#kjerne/spor/vederlag/format.ts';
import {
  erKravpostvarselhjemmel,
  type Krav,
  type Kravpost,
  type Kravpostvarselhjemmel,
  type Svar,
  type SvarbarVarselhjemmel,
  VARSELSPOR,
} from '#kjerne/typer.ts';
import { kalenderdag, registrertDato } from '#kjerne/format/leser.ts';
import {
  alleKraveneMedEldre,
  innsigelsenGjelderIkke as innsigelsenGjelderIkkeIBrevet,
  kraveneI,
  sakenFoerBrevet,
  slikDenVises,
  varseletMedId,
  vederlagssvaretIBrevet,
} from '#kjerne/utledning/visning.ts';
import { varseletForKunnskapsdatoen } from '#kjerne/spor/vederlag/kommando.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { varseletFoerBrevet as foersteVarselFoerBrevet } from '#kjerne/utledning/varslene.ts';
import {
  innsigelserUtenKravpost as innsigelseneUtenKravpost,
  type InnsigelseUtenKravpost,
  standpunkteneTilVarslene,
  uavklarteInnsigelser,
  varseletGjelderOgsaa3412,
} from '#kjerne/utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '#kjerne/utledning/rettingen.ts';
import { varseletSvaretGjelder } from '#kjerne/spor/vederlag/kommando.ts';
import { fristvarseletIKravet, fristvarseletSvaretGjelder } from '#kjerne/spor/frist/kommando.ts';
import { svarkjeden } from '#kjerne/utledning/kontroller.ts';
import { svaretsVarsel } from '#kjerne/kommandoer/standpunkter.ts';

/** Om vederlagskravet sendt dagen `sendt` gir det særskilte varselet etter § 34.1.3 (#2425). */
export { kravetErDetFoersteVarselet } from '#kjerne/spor/vederlag/kommando.ts';
export { varseletForKravposten } from '#kjerne/spor/vederlag/utledning.ts';
/** MM-U71: opplysningen om kunnskapsdatoen et nytt svar leses med, slik kjernen leser den. */
export { kunnskapsdatoenPaaDagen } from '#kjerne/utledning/dagene.ts';
import type { StandpunktTilVarselet } from '#kjerne/frosset/standpunkt.ts';
import type { TilbudtHandling } from '#kjerne/kommandoer/handlinger.ts';

/** Kravposten i skjemaet: feltene kjernen leser for varselet, og `id` når posten fantes før. */
export type Kravpostutkast = Pick<Kravpost, 'oppgjoersform' | 'justert'> & { id?: string };

/**
 * Varselet en kravpost i skjemaet trenger, slik kravet ville uttrykt det:
 * - `kravet`: kravet er varselet for posten, og TE kan oppgi at det er gitt før (VS-U49, VS-U50).
 *   `velges` er varslene etter samme bestemmelse som ingen kravpost viser til, og som TE velger
 *   mellom for posten (VS-U87 punkt 23, U-7 i BF-37);
 * - `gitt`: et eldre krav er varselet for posten (OV-U120);
 * - `foer`: posten hadde oppgjørsformen i en tidligere versjon. Varselet er `varsel`, eller kravet i
 *   brevet `krav` når kravet selv var varselet (VS-U49).
 * `glemte` er varslene kravposten kan vise til når et krav er varselet, også et eldre krav, og
 * varselet var glemt (VS-U139).
 */
export type Varselet =
  | { art: 'kravet'; hjemmel: Kravpostvarselhjemmel; velges?: Kravpostvarsel[] }
  | {
      art: 'gitt';
      hjemmel: Kravpostvarselhjemmel;
      varsel: string;
      dokument: string;
      glemte?: Kravpostvarsel[];
    }
  | {
      art: 'foer';
      hjemmel: Kravpostvarselhjemmel;
      krav: string;
      varsel: string | null;
      glemte?: Kravpostvarsel[];
    };

/** Om TE kan oppgi i skjemaet hvor varselet for kravposten er gitt (VS-U50, VS-U139). */
export const varseletKanOppgis = (vs: Varselet | null | undefined): vs is Varselet =>
  !!vs && (vs.art === 'kravet' || vs.glemte !== undefined);

/**
 * Varselet hver kravpost trenger, i rekkefølgen i skjemaet, eller `null` når den ikke trenger et.
 * `krav` er kravversjonene kravet prøves mot, for et krav lagt til sendt før det siste de sendt før
 * det (OV-U118, `kravversjoneneKravetProevesMot`). `sendt` er dagen et krav som legges til, ble
 * sendt, og `null` for et krav fra løsningen, som sendes dagen `iDag` (OV-U120, OV-U104).
 */
export function varslenePerKravpost(
  u: Utledning,
  krav: readonly Krav[],
  poster: readonly Kravpostutkast[],
  sendt: string | null,
  iDag = registrertDato({ registrert: new Date().toISOString() })
): (Varselet | null)[] {
  const lest = poster.map((p, i) => ({ ...p, id: p.id ?? `ny-${i}` }));
  // Uten `varsel` sier kjernen om kravet ville vært varselet, før TE oppgir noe for posten.
  // Kravene sendt før leses som kommandoen og brevet leser dem: på dagen et krav lagt til ble
  // sendt, og nå for et krav fra løsningen, som sendes dagen `iDag` (OV-U104, A1 i #2509).
  const paaDagen = sakenPaaDagen(u, sendt);
  const eldreKrav = eldreKravFoer(paaDagen, sendt ?? iDag);
  const rekken = kravEtterDatoen(paaDagen, krav);
  const etter = kravpostvarslene({ innhold: { kravposter: lest } }, rekken, eldreKrav);
  const ubrukte = varslerUtenKravpost(u, sendt);
  const alleKravene = alleKraveneMedEldre(u, 'vederlag');
  // Bare for et krav fra løsningen: skjemaet for et krav lagt til gjengir et brev som er sendt.
  const glemte = (varselet: Krav | undefined, hjemmel: Kravpostvarselhjemmel) => {
    if (sendt !== null || !varselet || !kanVaereGlemt(hjemmel)) return {};
    const foer = new Set(varslerFoerKravet(paaDagen, varselet).map((v) => v.id));
    return { glemte: varsleneISaken(u).filter((v) => v.hjemmel === hjemmel && foer.has(v.id)) };
  };
  return lest.map((p) => {
    const hjemmel = varselhjemmel(p);
    if (hjemmel === null) return null;
    const v = etter[p.id];
    if (v?.art === 'kravet') {
      const velges = ubrukte.filter((x) => x.hjemmel === hjemmel);
      return { art: 'kravet', hjemmel, ...(velges.length ? { velges } : {}) };
    }
    if (v?.art === 'gitt')
      return {
        art: 'gitt',
        hjemmel,
        varsel: v.varsel,
        dokument: dokumentet(u, v.varsel),
        ...glemte(
          alleKravene.find((k) => k.id === v.varsel),
          hjemmel
        ),
      };
    // Posten hadde oppgjørsformen før, så varselet er det som gjelder for den siste versjonen med den.
    const siste = rekken.findLast((k) =>
      kravposterI(k).some((q) => q.id === p.id && varselhjemmel(q) === hjemmel)
    );
    if (!siste) return null;
    const varsel = varseletForKravposten(paaDagen, siste, p.id);
    const iKravet = alleKravene.find((k) => k.id === varsel);
    return {
      art: 'foer',
      hjemmel,
      krav: (iKravet ?? siste).dokument,
      varsel: iKravet ? null : (varsel ?? null),
      ...glemte(iKravet, hjemmel),
    };
  });
}

/** Brevet med varselet: et registrert varsel, eller et krav utenfor rekken (OV-U120). */
const dokumentet = (u: Utledning, varsel: string) =>
  varseletMedId(u, 'vederlag', varsel)?.dokument ??
  slikDenVises(u).spor.vederlag.kravUtenforRekken.find((k) => k.id === varsel)?.dokument ??
  varsel;

/** Et varsel etter § 34.3.3 eller § 34.4 i saken, med brevet det står i. */
export interface Kravpostvarsel {
  id: string;
  hjemmel: Kravpostvarselhjemmel;
  dokument: string;
  /** VS-U87 punkt 27: arbeidet varselet gjelder, slik TE skrev det. */
  arbeid?: string;
}

/** Varslene etter § 34.3.3 og § 34.4 et krav kan vise til, i rekkefølgen i journalen (VS-U48, VS-U52). */
export const varsleneISaken = (u: Utledning): Kravpostvarsel[] =>
  u.spor.vederlag.kravpostvarsler.flatMap((v) =>
    v.hjemmel === '34.3.3' || v.hjemmel === '34.4'
      ? [{ id: v.id, hjemmel: v.hjemmel, dokument: v.dokument, arbeid: v.arbeid }]
      : []
  );

/** Arbeidet varselet `id` etter § 34.3.3 eller § 34.4 gjelder (VS-U87 punkt 27), eller `undefined`. */
export const arbeidetI = (u: Utledning, id: string): string | undefined =>
  varseletMedId(u, 'vederlag', id)?.arbeid;

/**
 * VS-U114: varslene i saken et krav kan vise til. For et krav lagt til, sendt dagen `sendt`, bare
 * varslene sendt samme dag eller før etter TEs rettinger, som kjernen leser dem
 * (`varslerSendtTilOgMed`, MM-U70).
 */
export function varsleneKravetKanViseTil(
  u: Utledning,
  sendt: string | null = null
): Kravpostvarsel[] {
  const dag = sendt === null ? null : kalenderdag(sendt);
  return varslerSendtTilOgMed(u, varsleneISaken(u), dag);
}

/**
 * Varslene i saken som ingen kravpost i et krav som står, viser til, så skjemaet kan si at saken har dem
 * (U-12 i BF-14, oppdragsgiver 09.11) og spørre hvilket varsel en kravpost gjelder (VS-U87
 * punkt 23), blant dem et krav sendt dagen `sendt` kan vise til (`varsleneKravetKanViseTil`).
 */
export function varslerUtenKravpost(u: Utledning, sendt: string | null = null): Kravpostvarsel[] {
  const brukt = new Set(kraveneI(u.spor.vederlag).flatMap(kravposterI).map(varseletPostenViserTil));
  return varsleneKravetKanViseTil(u, sendt).filter((v) => !brukt.has(v.id));
}

/**
 * Brevet med varselet etter § 34.1.2 eller § 34.1.3 som et nytt krav følger etter
 * (OV-U5, OV-U89, VS-U98), eller `null` når det nye kravet er varselet.
 */
export function varseletFoerKravet(u: Utledning, hjemmel: '34.1.2' | '34.1.3'): string | null {
  const varsel = foersteVarselFoerBrevet(sakenNaa(u), hjemmel);
  return varsel === undefined ? null : (u.elementer[varsel]?.hendelse ?? null);
}

/**
 * VS-U98: posten i det gjeldende kravet med varselet som også er det første etter § 34.1.2, som
 * indeksen til kravposten eller den særskilte. `null` når varselet er gitt etter § 34.1.2, eller når
 * kravet er varselet.
 */
export function regnesOgsaaEtter3412(u: Utledning): number | 'saerskilt' | null {
  const varsel = foersteVarselFoerBrevet(sakenNaa(u), '34.1.2');
  const { varsler, gjeldendeKrav } = u.spor.vederlag;
  if (varsel === undefined || !gjeldendeKrav) return null;
  if (varsler['34.1.3']?.id === varsel) return 'saerskilt';
  const i = kravposterI(gjeldendeKrav).findIndex((p) => varseletPostenViserTil(p) === varsel);
  return i < 0 ? null : i;
}

/** Varselet kravposten trenger, etter oppgjørsformen (`varselhjemmel` i kjernen), eller `null`. */
export const varselhjemmelFor = (post: Kravpost): Kravpostvarselhjemmel | null =>
  varselhjemmel(post);

/**
 * Byggherrens siste standpunkt til varselet kravposten trenger, i svarene før dette, slik kjernen
 * leser det (`standpunkteneTilVarslene`, VS-U77 punkt 8–12), eller `null`. For et svar lagt til,
 * sendt på dagen `sendt`, er det svarene før den dagen, og samme dag i journalens rekkefølge, som
 * kjernen leser svaret med (VS-U80, VS-U81).
 */
export const varseletFoer = (
  u: Utledning,
  post: Kravpost,
  sendt: string | null = null
): StandpunktTilVarselet | null => {
  const hjemmel = varselhjemmel(post);
  return (
    standpunkteneTilVarslene(sakenPaaDagen(u, sendt)).find(
      (x) => x.gjelder === post.id && x.hjemmel === hjemmel
    ) ?? null
  );
};

/**
 * Byggherrens innsigelser mot varslene for kravpostene som et svar sendt `sendt` leses med, som
 * kjernen regner svaret med (VS-U80, VS-U81). `null` er et svar fra løsningen.
 */
export const innsigelseneSomStaar = (u: Utledning, sendt: string | null) =>
  standpunkteneTilVarslene(sakenPaaDagen(u, sendt)).filter((x) => !x.iTide);

/** Det innsigelsen gjaldt: bare varselet, kravposten med et annet varsel, eller en annen kravpost. */
export type InnsigelsenGjaldt = 'varselet' | 'annet_varsel' | 'annen_kravpost';

/** Innsigelsen byggherren må ta stilling til om gjelder kravposten (VS-U137 punkt 5). */
export interface UavklartInnsigelse {
  gjaldt: InnsigelsenGjaldt;
  dokument: string;
  /** Brevet med varselet kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
  /** Navnet på kravpostene den er gjort gjeldende for. */
  kravposter: string[];
}

/** `UavklartInnsigelse` for hver kravpost den gjelder, for et svar sendt `sendt` (`innsigelseneSomStaar`). */
export const uavklarteForPostene = (
  u: Utledning,
  sendt: string | null = null
): Map<string, UavklartInnsigelse> =>
  new Map(
    uavklarteInnsigelser(sakenPaaDagen(u, sendt), 'vederlag')
      .filter((x) => erKravpostvarselhjemmel(x.hjemmel))
      .map(({ gjelder, dokument, gjortGjeldendeFor, annetVarsel }) => [
        gjelder,
        {
          dokument,
          annetVarsel,
          gjaldt: annetVarsel
            ? 'annet_varsel'
            : gjortGjeldendeFor.length && !gjortGjeldendeFor.includes(gjelder)
              ? 'annen_kravpost'
              : 'varselet',
          kravposter: gjortGjeldendeFor.map((id) => navnet(kravpostenIBrevet(u, id, dokument))),
        },
      ])
  );

/**
 * Kravposten `id` slik den sto i kravet svaret i brevet `dokument` gjaldt, eller i den siste
 * kravversjonen med den når byggherren først senere sa at innsigelsen også gjelder den.
 */
function kravpostenIBrevet(u: Utledning, id: string, dokument: string): Kravpost {
  const svaret = vederlagssvaretIBrevet(u, dokument);
  const kravene = alleKraveneMedEldre(u, 'vederlag');
  const posten = (k: Krav | undefined) => k && kravposterI(k).find((p) => p.id === id);
  return (
    posten(kravene.find((k) => k.id === svaret?.gjelder)) ??
    posten(kravene.findLast((k) => !!posten(k)))!
  );
}

const navnet = (p: Kravpost) => `${p.betegnelse} ${p.beskrivelse}`;

const gjelderIkkePerUtledning = new WeakMap<
  Utledning,
  Map<string, ReturnType<typeof innsigelsenGjelderIkkeIBrevet>>
>();

/** `innsigelsenGjelderIkke` i kjernen, lest én gang per brev, fordi hver kravpost slår opp i den. */
export function innsigelsenGjelderIkke(
  u: Utledning,
  dokument: string
): ReturnType<typeof innsigelsenGjelderIkkeIBrevet> {
  const brevene = gjelderIkkePerUtledning.get(u) ?? new Map();
  gjelderIkkePerUtledning.set(u, brevene);
  const lest = brevene.get(dokument) ?? innsigelsenGjelderIkkeIBrevet(u, dokument);
  brevene.set(dokument, lest);
  return lest;
}

/** Hvorfor en innsigelse ikke står mot kravposten den gjaldt, med brevet det følger av. */
export interface Aarsaken {
  art:
    | 'fjernet'
    | 'ikke_med'
    | 'annet_varsel'
    | 'annen_oppgjoersform'
    | 'ingen_kravpost'
    | 'gitt_opp'
    | 'gitt_opp_i_flere_brev';
  dokument: string;
}

/**
 * Det som har skjedd med kravposten `id` i det gjeldende kravet, eller `null` når den fortsatt viser
 * til varselet. Kravposten er fjernet i en ny versjon av kravet, eller ikke med i et nytt krav etter
 * et trekk.
 */
function aarsaken(
  u: Utledning,
  id: string,
  { hjemmel, varsel }: Pick<InnsigelseUtenKravpost, 'hjemmel' | 'varsel'>
): Aarsaken | null {
  const { krav } = u.spor.vederlag;
  const gjeldendeKrav = u.spor.vederlag.gjeldendeKrav!;
  const naa = kravposterI(gjeldendeKrav).find((p) => p.id === id);
  if (!naa) {
    const siste = krav.findLastIndex((k) => kravposterI(k).some((p) => p.id === id));
    const { dokument } = krav[siste + 1];
    return { art: siste < 0 ? 'ikke_med' : 'fjernet', dokument };
  }
  if (varselhjemmel(naa) !== hjemmel) {
    const siste = krav.findLastIndex((k) =>
      kravposterI(k).some((p) => p.id === id && varselhjemmel(p) === hjemmel)
    );
    return { art: 'annen_oppgjoersform', dokument: krav[siste + 1].dokument };
  }
  const gjelder = varseletForKravposten(sakenNaa(u), gjeldendeKrav, id);
  if (gjelder === undefined || gjelder === varsel) return null;
  const somKrav = alleKraveneMedEldre(u, 'vederlag').find((k) => k.id === gjelder);
  return { art: 'annet_varsel', dokument: somKrav?.dokument ?? dokumentet(u, gjelder) };
}

/**
 * Innsigelsene som ikke står mot noen kravpost, og dem byggherren må ta stilling til for en annen
 * kravpost, for tidslinja (VS-U137 punkt 5), med kravpostene de er gjort gjeldende for
 * (`kravpostenIBrevet`), og det som har skjedd med dem.
 */
export const innsigelserUtenKravpost = (u: Utledning) =>
  innsigelseneUtenKravpost(sakenNaa(u)).flatMap(({ poster, viserTil, uavklartFor, ...i }) => {
    // Et svar på et varsel som står alene, gjelder varselet og ingen kravpost.
    const besvart = vederlagssvaretIBrevet(u, i.dokument)?.gjelder;
    const gjaldtVarselet = alleKraveneMedEldre(u, 'vederlag').every((k) => k.id !== besvart);
    const uavklarte = uavklarteForPostene(u);
    const naa = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const betegnelsen = (id: string) => naa.find((p) => p.id === id)!.betegnelse;
    const kravposter = (gjaldtVarselet ? [] : poster)
      .map((id) => kravpostenIBrevet(u, id, i.dokument))
      .map((p) => ({
        betegnelse: p.betegnelse,
        navn: navnet(p),
        aarsak: aarsaken(u, p.id, i),
      }));
    // Innsigelsen mot varselet er vist der en annen innsigelse mot det samme varselet står.
    if (!kravposter.length && viserTil.some((x) => x.gittOppI === null)) return [];
    return {
      ...i,
      kravposter,
      gittOppFor: viserTil.flatMap(({ post, gittOppI }) =>
        gittOppI === null ? [] : { betegnelse: betegnelsen(post), dokument: gittOppI }
      ),
      uavklartFor: uavklartFor.map((id) => ({
        post: betegnelsen(id),
        annetVarsel: uavklarte.get(id)?.gjaldt === 'annet_varsel',
      })),
    };
  });

/** U-15 i BF-49, OV-U120: kravpostene et eldre krav er varselet for, med brevet og datoen. */
export { varseleneIEldreKrav } from '#kjerne/spor/vederlag/visning.ts';

/**
 * Det første varselet etter § 34.1.3 i saken, registrert eller et krav, også et krav utenfor
 * rekken, som det egne brevet med kunnskapsdatoen viser til (VS-U85, `varseletFoerBrevet` i
 * kjernen), eller `null`.
 */
export const foersteVarsel3413 = (u: Utledning): string | null =>
  varseletForKunnskapsdatoen(u) ?? null;

/**
 * Byggherrens standpunkt til varselet for kravposten slik det sto før brevet `dokument`, som
 * brevet leste det (MM-U50).
 */
export function varseletFoerBrevet(
  u: Utledning,
  post: Kravpost,
  dokument: string
): StandpunktTilVarselet | null {
  const foer = sakenFoerBrevet(u, dokument);
  if (!foer) throw new Error(`Brevet ${dokument} er ikke i saken`);
  return varseletFoer(foer, post);
}

/**
 * Varselet et svar som står alene gjelder: i vederlaget (VS-U79, VS-U87 punkt 30–32) eller
 * varselet om fristforlengelse etter § 33.4 i fristen (VS-U96 punkt 32).
 */
export interface VarseletAlene {
  id: string;
  hjemmel: SvarbarVarselhjemmel;
  /** Byggherrens siste standpunkt til varselet i svarene på det, slik kjernen leser det. */
  foer: Pick<StandpunktTilVarselet, 'iTide' | 'dokument'> | null;
  /** `undefined` når svaret ikke kan ta stilling etter § 34.1.2 (VS-U100). */
  hovedvarseletFoer?: StandpunktTilVarselet | null;
  /** Byggherrens forrige svar på varselet, som et nytt svar erstatter (VS-U96 punkt 33). */
  forrigeSvar: string | null;
  /** VS-U87 punkt 27: arbeidet varselet gjelder (U-8 i BF-37). */
  arbeid: string | undefined;
  /**
   * Kravversjonen svaret bare på varselet gjelder, når kravet selv er varselet (VS-U96 punkt 38),
   * ellers `null`.
   */
  kravversjon: string | null;
}

type Kjedesvar = Pick<Svar, 'spor' | 'gjelder' | 'bareVarselet'>;

/** Om svaret `s` er i samme kjede som `nytt`, som kjernen leser den (`svarkjeden`, VS-U96 punkt 33). */
const iKjeden = (nytt: Kjedesvar) => (s: Kjedesvar) => svarkjeden(s) === svarkjeden(nytt);

/**
 * Om svaret `s` er i kjeden av svar et nytt svar på varselet hører til (VS-U96 punkt 33 og 38).
 */
export const iKjedenTil = (varselet: Pick<VarseletAlene, 'id' | 'hjemmel' | 'kravversjon'>) =>
  iKjeden({
    spor: VARSELSPOR[varselet.hjemmel],
    gjelder: varselet.kravversjon ?? varselet.id,
    bareVarselet: varselet.kravversjon !== null,
  });

/** Om svaret `s` er i kjeden av svar bare på varslene i vederlagskravet `kravversjon`. */
export const iKjedenTilVarslene = (kravversjon: string) =>
  iKjeden({ spor: 'vederlag', gjelder: kravversjon, bareVarselet: true });

/** Bestemmelsen for varselet `gjelder`, når byggherren kan svare på det alene, ellers `null`. */
export const hjemmelenForVarselet = (u: Utledning, gjelder: string) =>
  (
    varseletSvaretGjelder(u, gjelder) ??
    fristvarseletSvaretGjelder(u, gjelder) ??
    fristvarseletIKravet(sakenNaa(u), gjelder)
  )?.hjemmel ?? null;

/**
 * Varselet `gjelder` byggherren kan svare på alene, eller `null` (`varseletSvaretGjelder` og
 * `fristvarseletSvaretGjelder`).
 */
export function varseletSvaretPaa(u: Utledning, gjelder: string): VarseletAlene | null {
  const v = varseletSvaretGjelder(u, gjelder);
  if (!v) return fristvarseletSvaretPaa(u, gjelder);
  return {
    ...v,
    hovedvarseletFoer: varseletGjelderOgsaa3412(sakenNaa(u), v.id, v.hjemmel)
      ? standpunktTilHovedvarseletFoer(u, null)
      : undefined,
    foer:
      standpunkteneTilVarslene(sakenNaa(u), 'vederlag', v.id).find(
        (x) => x.gjelder === v.id && x.hjemmel === v.hjemmel
      ) ?? null,
    forrigeSvar: u.spor.vederlag.svarPaaVarsler.findLast((s) => s.gjelder === v.id)?.id ?? null,
    arbeid: arbeidetI(u, v.id),
    kravversjon: null,
  };
}

/**
 * Varslene som står alene i brevet med varselet `gjelder`, i brevets rekkefølge og i samme spor, når
 * kjernen tilbyr byggherrens første svar på flere av dem (M-5 i BF-37, svaret 27.11 i #2451, VS-U96
 * punkt 33). Ellers `null`, og svaret på varselet har sitt eget skjema. `nr` er nummeret varselet
 * har i brevet (U-6 i BF-37).
 */
export function varsleneIBrevet(
  u: Utledning,
  tilbudte: readonly Pick<TilbudtHandling, 'type' | 'gjelder'>[],
  gjelder: string
): (VarseletAlene & { nr: number })[] | null {
  const svarbare = new Set(
    tilbudte.flatMap((h) => (h.type === 'svare' && h.gjelder ? [h.gjelder] : []))
  );
  const rad = u.journal.find(
    (r) => r.art === 'dokument' && r.dokument.utsagn.some((x) => x.id === gjelder)
  );
  if (rad?.art !== 'dokument') return null;
  // Byggherrens første svar på et varsel som står alene (VS-U96 punkt 32 og 33).
  const foersteSvar = rad.dokument.utsagn.flatMap((x, i) => {
    const v = svarbare.has(x.id) ? varseletSvaretPaa(u, x.id) : null;
    return v && v.kravversjon === null && v.forrigeSvar === null ? [{ ...v, nr: i + 1 }] : [];
  });
  const det = foersteSvar.find((v) => v.id === gjelder);
  const varslene = det
    ? foersteSvar.filter((v) => VARSELSPOR[v.hjemmel] === VARSELSPOR[det.hjemmel])
    : [];
  return varslene.length > 1 ? varslene : null;
}

/**
 * Varselet etter § 33.4 i fristen, med byggherrens standpunkt til det før et nytt svar, som kjernen
 * leser det (`standpunkteneTilVarslene`, VS-U96 punkt 33 og 34, OV-U123): varselet som står
 * alene (punkt 32), eller varselet i kravversjonen `gjelder` når kravet selv er varselet (punkt 38).
 * `forrigeSvar` er det siste svaret i kjeden, som revisjonen erstatter (`kontrollerSvarkjedene`).
 */
function fristvarseletSvaretPaa(u: Utledning, gjelder: string): VarseletAlene | null {
  const alene = fristvarseletSvaretGjelder(u, gjelder);
  const p = sakenNaa(u);
  const v = alene ?? fristvarseletIKravet(p, gjelder);
  if (!v) return null;
  const forrige = u.spor.frist.svarPaaVarsler
    .filter(iKjeden({ spor: 'frist', gjelder, bareVarselet: !alene }))
    .at(-1);
  return {
    ...v,
    foer: standpunkteneTilVarslene(p, 'frist', v.id).find((x) => x.hjemmel === '33.4') ?? null,
    forrigeSvar: forrige?.id ?? null,
    arbeid: undefined,
    kravversjon: alene ? null : gjelder,
  };
}

/** En kravpost i vederlagskravet der kravet selv er varselet (VS-U96 punkt 38). */
export interface VarseletIPosten {
  post: Kravpost;
  hjemmel: Kravpostvarselhjemmel;
  /** Byggherrens siste standpunkt til varselet for posten, slik kjernen leser det. */
  foer: StandpunktTilVarselet | null;
}

/** Varslene i vederlagskravet byggherren kan svare bare på (`varsleneIVederlagskravet`). */
export interface VarsleneIVederlagskravet {
  kravversjon: string;
  poster: VarseletIPosten[];
  forrigeSvar: string | null;
  /** `undefined` når svaret ikke kan ta stilling etter § 34.1.2 (VS-U138). */
  hovedvarseletFoer?: StandpunktTilVarselet | null;
  /** `undefined` når svaret ikke kan ta stilling etter § 34.1.3 (VS-U138). */
  saerskiltFoer?: StandpunktTilVarselet | null;
  /** Kravet som er varselet etter § 34.1.3. */
  saerskiltvarsel: string | undefined;
}

export function standpunktTilHovedvarseletFoer(
  u: Utledning,
  sendt: string | null
): StandpunktTilVarselet | null {
  const varselet = foersteVarselFoerBrevet(sakenPaaDagen(u, sendt), '34.1.2');
  return (
    standpunkteneTilVarslene(sakenPaaDagen(u, sendt)).find(
      (x) => x.hjemmel === '34.1.2' && x.gjelder === varselet
    ) ?? null
  );
}

/**
 * Kravpostene i vederlagskravet `gjelder` byggherren kan svare bare på varselet for, i rekkefølgen
 * i kravet, og det forrige svaret bare på varselet, som et nytt svar erstatter (VS-U96 punkt 33 og
 * 38, `svaretsVarsel` i kjernen), og standpunktene til varslene etter § 34.1.2 og § 34.1.3 når kravet er
 * varselet (VS-U138). `null` når kravet ikke er varselet.
 */
export function varsleneIVederlagskravet(
  u: Utledning,
  gjelder: string
): VarsleneIVederlagskravet | null {
  const v = svaretsVarsel(sakenNaa(u), { spor: 'vederlag', gjelder, bare_varselet: true });
  const krav = u.spor.vederlag.krav.find((k) => k.id === gjelder);
  if (!v || !('poster' in v) || !krav) return null;
  const foer = standpunkteneTilVarslene(sakenNaa(u));
  const poster = kravposterI(krav).flatMap((post) => {
    const p = v.poster.find((x) => x.id === post.id);
    return p
      ? [
          {
            post,
            hjemmel: p.hjemmel,
            foer: foer.find((x) => x.gjelder === post.id && x.hjemmel === p.hjemmel) ?? null,
          },
        ]
      : [];
  });
  const varseletFoer = (hjemmel: '34.1.2' | '34.1.3') =>
    v.varslene.some((x) => x.hjemmel === hjemmel)
      ? (foer.find((x) => x.hjemmel === hjemmel) ?? null)
      : undefined;
  return {
    kravversjon: gjelder,
    poster,
    hovedvarseletFoer: varseletFoer('34.1.2'),
    saerskiltFoer: varseletFoer('34.1.3'),
    saerskiltvarsel: v.varslene.find((x) => x.hjemmel === '34.1.3')?.varsel,
    forrigeSvar: u.spor.vederlag.svarPaaVarsler.findLast(iKjedenTilVarslene(gjelder))?.id ?? null,
  };
}
