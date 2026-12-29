/**
 * Varslene vederlagskravet og de korte brevene kan vise til (VS-U146 punkt 9 til 11), og byggherrens standpunkter til
 * varslene, lest av kjernen som brevet gjør.
 */

import { kravposterI, stedetForVarselet, varselhjemmel } from '#kjerne/spor/vederlag/format.ts';
import { besvarteKravposter, varseletForKravposten } from '#kjerne/spor/vederlag/utledning.ts';
import {
  type Krav,
  type Kravpost,
  type Kravpostvarselhjemmel,
  type Svar,
  type SvarbarVarselhjemmel,
  erSvarbarVarselhjemmel,
  erFristvarselhjemmel,
  type Kravvarselhjemmel,
  VARSELSPOR,
} from '#kjerne/typer.ts';
import {
  innsigelsenGjelderIkke as innsigelsenGjelderIkkeIBrevet,
  sakenFoerBrevet,
  varseletMedId,
  vederlagssvaretIBrevet,
  alleKravene,
} from '#kjerne/utledning/visning.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  fristvarseletSvaretGjelder,
  varseletFoerBrevet as foersteVarselFoerBrevet,
} from '#kjerne/utledning/varslene.ts';
import {
  innsigelserUtenKravpost as innsigelseneUtenKravpost,
  type InnsigelseUtenKravpost,
  standpunkteneTilVarslene,
  uavklarteInnsigelser,
} from '#kjerne/utledning/innsigelser.ts';
import { varseletSvaretGjelder } from '#kjerne/spor/vederlag/kommando.ts';
import { fristvarseletIKravet } from '#kjerne/spor/frist/kommando.ts';
import { punktnavnForFristvarsel } from '#kjerne/innganger/varselvalget.ts';
import { kjentVarsel } from '#kjerne/kommandoer/varselendring.ts';
import { svarkjeden } from '#kjerne/utledning/kontroller.ts';
import type { StandpunktTilVarselet } from '#kjerne/frosset/standpunkt.ts';
import type { TilbudtHandling } from '#kjerne/kommandoer/handlinger.ts';
import { beggeDelene } from './kontekst.svelte.ts';

/** Varslene kravskjemaet og det korte brevet etter punkt 34.1.2 kan velge, og om valget kreves (#3560). */
export {
  type ValgbartIVederlaget,
  type VarselvalgForKravposten,
  varselvalgetForKravposten,
  varsleneHenvisningenKanVelge,
  varsleneMedKunnskapsdato,
  varsleneSomKanVelgesEtter,
  varsleneByttetKanVelge,
} from '#kjerne/innganger/varselvalget.ts';
export { varseletForKravposten } from '#kjerne/spor/vederlag/utledning.ts';
export { vederlagsvarsleneI } from '#kjerne/spor/vederlag/format.ts';

/** Et varsel et krav i saken bygger på eller har bygget på, for de korte brevene om det (VS-U146 punkt 11). */
export interface KjentKravvarsel {
  hjemmel: Kravvarselhjemmel;
  /** Dokumentet eller brevet varselet står i. */
  sted: string;
  /** Datoen totalentreprenøren sist oppga. */
  dato: string;
  /** Det varselet gjelder, med totalentreprenørens egne ord. */
  gjelder: string | null;
  punktnavn: string | null;
  /** Brevet med det første kravet som bygger på varselet. */
  kravbrevet: string;
}

export function kjentKravvarsel(u: Utledning, id: string): KjentKravvarsel | null {
  const kjent = kjentVarsel(u, id);
  if (!kjent) return null;
  const { varsel, paaberopelsen } = kjent;
  if (!erSvarbarVarselhjemmel(varsel.hjemmel)) return null;
  return {
    hjemmel: varsel.hjemmel,
    sted: stedetForVarselet(varsel),
    dato: varsel.henvisning.dato,
    gjelder:
      varsel.hjemmel === '33.4'
        ? null
        : ('gjelder' in varsel && varsel.gjelder) || arbeidetI(u, id) || null,
    punktnavn: varsel.hjemmel === '33.4' ? punktnavnForFristvarsel(u, id) : null,
    kravbrevet: paaberopelsen,
  };
}

/** Kravpostene i det gjeldende kravet som bygger på varselet `id`. */
export const kravposteneMedVarselet = (u: Utledning, id: string): Kravpost[] => {
  const krav = u.spor.vederlag.gjeldendeKrav;
  return krav ? medVarselet(krav, id) : [];
};
const medVarselet = (krav: Krav, id: string) =>
  kravposterI(krav).filter((p) => p.varsler?.some((v) => v.id === id));

/**
 * Svaret gjaldt varselet `id` da det ble sendt (VS-U146 punkt 11).
 */
export function svaretGjelderVarselet(u: Utledning, svar: Svar, id: string): boolean {
  return u.varsleneVedSvaret[svar.id]?.some((v) => v.varsel === id || v.varselId === id) ?? false;
}

/**
 * Svaret gjelder et annet varsel enn det `poster` bygger på når varselet `fra` byttes til `til`
 * (`ValgbartIVederlaget.valg.varsel`). Byttes det tilbake til varselet svaret gjelder, er det ingen forskjell.
 */
export function svaretGjelderEtAnnetVarsel(
  u: Utledning,
  svar: Svar,
  til: string | null,
  poster: readonly string[]
): boolean {
  return besvarteKravposter(u, svar).some(
    ({ post }) =>
      poster.includes(post.id) && !post.varsler?.some((v) => (v.henvisning.element ?? v.id) === til)
  );
}

/** Arbeidet varselet `id` etter § 34.3.3 eller § 34.4 gjelder (VS-U87 punkt 27), eller `undefined`. */
export const arbeidetI = (u: Utledning, id: string): string | undefined =>
  varseletMedId(u, 'vederlag', id)?.arbeid;

/**
 * Brevet med varselet etter § 34.1.2 eller § 34.1.3 som et nytt krav følger etter
 * (VS-U146 punkt 9, VS-U164), eller `null` når det nye kravet er varselet.
 */
export function varseletFoerKravet(u: Utledning, hjemmel: '34.1.2' | '34.1.3'): string | null {
  const varsel = foersteVarselFoerBrevet(u, hjemmel);
  return varsel === undefined ? null : (u.elementer[varsel]?.hendelse ?? null);
}

/** Varselet kravposten trenger, etter oppgjørsformen (`varselhjemmel` i kjernen), eller `null`. */
export const varselhjemmelFor = (post: Kravpost): Kravpostvarselhjemmel | null =>
  varselhjemmel(post);

/**
 * Byggherrens siste standpunkt til varselet kravposten trenger, i svarene før dette, slik kjernen
 * leser det (`standpunkteneTilVarslene`, VS-U77 punkt 8–12), eller `null`.
 */
export const varseletFoer = (u: Utledning, post: Kravpost): StandpunktTilVarselet | null => {
  const hjemmel = varselhjemmel(post);
  return (
    standpunkteneTilVarslene(u).find((x) => x.gjelder === post.id && x.hjemmel === hjemmel) ?? null
  );
};

/**
 * Byggherrens innsigelser mot varslene for kravpostene som et nytt svar leses med, som kjernen
 * regner svaret med (VS-U80, VS-U81).
 */
export const innsigelseneSomStaar = (u: Utledning) =>
  standpunkteneTilVarslene(u).filter((x) => !x.iTide);

/**
 * Kravposten `id` slik den sto i kravet svaret i brevet `dokument` gjaldt, eller i den siste
 * kravversjonen med den når byggherren først senere sa at innsigelsen også gjelder den.
 */
function kravpostenIBrevet(u: Utledning, id: string, dokument: string): Kravpost {
  const svaret = vederlagssvaretIBrevet(u, dokument);
  const kravene = alleKravene(u, 'vederlag');
  const posten = (k: Krav | undefined) => k && kravposterI(k).find((p) => p.id === id);
  return (
    posten(kravene.find((k) => k.id === svaret?.gjelder)) ??
    posten(kravene.findLast((k) => !!posten(k)))!
  );
}

const navnet = (p: Kravpost) => `${p.betegnelse} ${p.beskrivelse}`;

/** Navnet på kravposten `id` slik det sto (`kravpostenIBrevet`). */
export const navnetIBrevet = (u: Utledning, id: string, dokument: string): string =>
  navnet(kravpostenIBrevet(u, id, dokument));

/** Betegnelsen på kravposten `id`, eller `null` når den ikke er en kravpost. */
export const betegnelsenPaa = (u: Utledning, id: string): string | null =>
  alleKravene(u, 'vederlag')
    .flatMap(kravposterI)
    .find((p) => p.id === id)?.betegnelse ?? null;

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
  const naavaerende = varseletForKravposten(naa, hjemmel);
  return naavaerende === undefined || naavaerende.id === varsel
    ? null
    : { art: 'annet_varsel', dokument: stedetForVarselet(naavaerende) };
}

/**
 * Innsigelsene som ikke står mot noen kravpost, og dem byggherren må ta stilling til for en annen
 * kravpost, for tidslinja (VS-U137 punkt 5), med kravpostene de er gjort gjeldende for
 * (`kravpostenIBrevet`), og det som har skjedd med dem.
 */
export const innsigelserUtenKravpost = (u: Utledning) =>
  innsigelseneUtenKravpost(u).flatMap(({ poster, viserTil, uavklartFor, ...i }) => {
    // Et svar på et varsel som står alene, gjelder varselet og ingen kravpost.
    const besvart = vederlagssvaretIBrevet(u, i.dokument)?.gjelder;
    const gjaldtVarselet = alleKravene(u, 'vederlag').every((k) => k.id !== besvart);
    const naa = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const uavklarte = uavklarteInnsigelser(u, 'vederlag');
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
        annetVarsel: uavklarte.some((x) => x.gjelder === id && x.annetVarsel !== null),
      })),
    };
  });

/** Utgiftene et varsel eller en særskilt kravpost etter § 34.1.3 gjelder. */
export type Utgiftene = NonNullable<Kravpost['saerskilt']>;

/** Typen utgifter varselet `id` etter § 34.1.3 gjelder. Uten en type gjelder det nedsatt produktivitet, som i kjernen. */
export const utgifteneIVarselet = (u: Utledning, id: string): Utgiftene =>
  varseletMedId(u, 'vederlag', id)?.utgifter ??
  [u.spor.vederlag.gjeldendeKrav, ...alleKravene(u, 'vederlag')]
    .flatMap((k) => (k ? medVarselet(k, id) : []))
    .find((p) => p.saerskilt)?.saerskilt ??
  'produktivitet';

/**
 * Det varselet `id` gjelder: betegnelsene på kravpostene som bygger på det i det gjeldende kravet, eller i det siste
 * kravet som hadde noen, og totalentreprenørens egne ord.
 */
export function detVarseletGjelder(
  u: Utledning,
  id: string
): { poster: string[]; gjelder: string | null } {
  const poster = [u.spor.vederlag.gjeldendeKrav, ...alleKravene(u, 'vederlag').toReversed()]
    .map((k) => (k ? medVarselet(k, id) : []))
    .find((x) => x.length);
  return {
    poster: (poster ?? []).map((p) => p.betegnelse),
    gjelder: kjentKravvarsel(u, id)?.gjelder ?? varseletMedId(u, 'vederlag', id)?.gjelder ?? null,
  };
}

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
 * i fristen (VS-U146 punkt 16).
 */
export interface VarseletAlene {
  id: string;
  hjemmel: SvarbarVarselhjemmel;
  /** Byggherrens siste standpunkt til varselet i svarene på det, slik kjernen leser det. */
  foer: Pick<StandpunktTilVarselet, 'iTide' | 'dokument'> | null;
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

export const svarsporet = (hjemmel: SvarbarVarselhjemmel) =>
  erFristvarselhjemmel(hjemmel) ? 'frist' : VARSELSPOR[hjemmel];

/** Flere tilbud kan ha samme handlingsnøkkel. Bruk kjernens svarkjede også i skjemaene. */
export function skjemahandling(h: TilbudtHandling): TilbudtHandling {
  if (
    !(h.type === 'svare' || h.type === 'revidere') ||
    !h.gjelder ||
    !h.hjemmel ||
    !erFristvarselhjemmel(h.hjemmel)
  )
    return h;
  const kjede = svarkjeden({ spor: 'frist', gjelder: h.gjelder, bareVarselet: false }, h.hjemmel);
  return { ...h, noekkel: `${h.type}:${kjede}` };
}

export function iKjedenTil(varselet: Pick<VarseletAlene, 'id' | 'hjemmel' | 'kravversjon'>) {
  const kjede = svarkjeden(
    {
      spor: svarsporet(varselet.hjemmel),
      gjelder: varselet.kravversjon ?? varselet.id,
      bareVarselet: varselet.kravversjon !== null,
    },
    varselet.hjemmel
  );
  return (s: Svar) => svarkjeden(s) === kjede;
}

// Tilbudet angir hvilket av varslene i det samme kravet svaret gjelder.
function fristvarselet(u: Utledning, gjelder: string, hjemmel?: TilbudtHandling['hjemmel']) {
  return hjemmel && erFristvarselhjemmel(hjemmel)
    ? { id: gjelder, hjemmel }
    : fristvarseletSvaretGjelder(u, gjelder);
}

/** Bestemmelsen for varselet `gjelder`, når byggherren kan svare på det alene, ellers `null`. */
export const hjemmelenForVarselet = (
  u: Utledning,
  gjelder: string,
  hjemmel?: TilbudtHandling['hjemmel']
) =>
  (
    varseletSvaretGjelder(u, gjelder) ??
    fristvarselet(u, gjelder, hjemmel) ??
    fristvarseletIKravet(u, gjelder)
  )?.hjemmel ?? null;

/**
 * Varselet `gjelder` byggherren kan svare på alene, eller `null` (`varseletSvaretGjelder` og
 * `fristvarseletSvaretGjelder`).
 */
export function varseletSvaretPaa(
  u: Utledning,
  gjelder: string,
  hjemmel?: TilbudtHandling['hjemmel']
): VarseletAlene | null {
  const v = varseletSvaretGjelder(u, gjelder);
  if (!v) return fristvarseletSvaretPaa(u, gjelder, hjemmel);
  return {
    ...v,
    foer:
      standpunkteneTilVarslene(u, 'vederlag', v.id).find(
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
    const v = x.art === 'varsel' && svarbare.has(x.id) ? varseletSvaretPaa(u, x.id) : null;
    return v && v.kravversjon === null && v.forrigeSvar === null ? [{ ...v, nr: i + 1 }] : [];
  });
  const det = foersteSvar.find((v) => v.id === gjelder);
  const varslene = det
    ? foersteSvar.filter((v) => svarsporet(v.hjemmel) === svarsporet(det.hjemmel))
    : [];
  return varslene.length > 1 ? varslene : null;
}

/** Et trukket krav kan ha flere egne svarkjeder (VS-U146 punkt 16). */
function fristvarseletSvaretPaa(
  u: Utledning,
  gjelder: string,
  hjemmel?: TilbudtHandling['hjemmel']
): VarseletAlene | null {
  const alene = fristvarselet(u, gjelder, hjemmel);
  const v = alene ?? fristvarseletIKravet(u, gjelder);
  if (!v) return null;
  const varselet = { ...v, kravversjon: alene ? null : gjelder };
  const forrige = beggeDelene(u, 'frist')
    .flatMap((s) => s.svarPaaVarsler)
    .findLast(iKjedenTil(varselet));
  return {
    ...varselet,
    foer: standpunkteneTilVarslene(u, 'frist', v.id).find((x) => x.hjemmel === v.hjemmel) ?? null,
    forrigeSvar: forrige?.id ?? null,
    arbeid: undefined,
  };
}
