/**
 * Varslene vederlagskravet og de korte brevene kan vise til (VS-U146 punkt 9 til 11), og byggherrens standpunkter til
 * varslene, lest av kjernen som brevet gjør.
 */

import { kravposterI, stedetForVarselet, varselhjemmel } from '#kjerne/spor/vederlag/format.ts';
import { varseletForKravposten } from '#kjerne/spor/vederlag/utledning.ts';
import {
  type Krav,
  type Kravpost,
  type Kravpostvarselhjemmel,
  type Svar,
  type SvarbarVarselhjemmel,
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
import { varseletFoerBrevet as foersteVarselFoerBrevet } from '#kjerne/utledning/varslene.ts';
import {
  innsigelserUtenKravpost as innsigelseneUtenKravpost,
  type InnsigelseUtenKravpost,
  standpunkteneTilVarslene,
  uavklarteInnsigelser,
} from '#kjerne/utledning/innsigelser.ts';
import { varseletSvaretGjelder, varsleneMedKunnskapsdato } from '#kjerne/spor/vederlag/kommando.ts';
import { fristvarseletIKravet, fristvarseletSvaretGjelder } from '#kjerne/spor/frist/kommando.ts';
import { svarkjeden } from '#kjerne/utledning/kontroller.ts';
import type { StandpunktTilVarselet } from '#kjerne/frosset/standpunkt.ts';
import type { TilbudtHandling } from '#kjerne/kommandoer/handlinger.ts';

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

/**
 * Det første varselet etter § 34.1.3 i saken som det egne brevet med kunnskapsdatoen kan gjelde (VS-U146 punkt 17,
 * `varsleneMedKunnskapsdato`), eller `null`.
 */
export const foersteVarsel3413 = (u: Utledning): string | null =>
  varsleneMedKunnskapsdato(u)[0] ?? null;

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
  /** Settes ikke lenger: svaret gjelder bare varselet (VS-U146 punkt 16). Faller med skjemaet for varselssvaret (#3560). */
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
    fristvarseletIKravet(u, gjelder)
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
  const p = u;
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
  /** Byggherren må ta stilling til om en innsigelse gjelder posten (VS-U137 punkt 10). */
  uavklart: boolean;
}

/** Varslene i vederlagskravet byggherren kan svare bare på (`varsleneIVederlagskravet`). */
export interface VarsleneIVederlagskravet {
  kravversjon: string;
  poster: VarseletIPosten[];
  forrigeSvar: string | null;
  hovedvarseletFoer?: StandpunktTilVarselet | null;
}

/**
 * Byggherren svarer ikke lenger bare på varslene i et krav (VS-U146 punkt 16), som `lagForSvaretBarePaaVarslene` i
 * kjernen. Faller med skjemaet for varslene i kravet (#3560).
 */
export function varsleneIVederlagskravet(
  u: Utledning,
  gjelder: string
): VarsleneIVederlagskravet | null {
  void u;
  void gjelder;
  return null;
}
