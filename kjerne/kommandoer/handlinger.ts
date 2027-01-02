/**
 * `handlinger(u, part)`: det brukeren får tilbud om (`pending_actions`). En
 * handling tilbys når forutsetningene for kommandoen holder, så tilbudet og
 * avvisningen leser de samme predikatene (INV-MM-1). Serveren snevrer inn til
 * det parten også er autorisert for (`capabilities`).
 */

import { varseloppslag } from '../format/varselendringer.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { brevene } from '../spor/forhold/utledning.ts';
import { alleKravene, beggeDelene, varsleneI, varslerIKrav } from '../utledning/bortfallet.ts';
import { trukneKravSomVarsler, varslerEtter336 } from '../utledning/varslene.ts';
import {
  forutsetninger,
  noekkel,
  VARSEL_I_SPORET,
  type Handlingsnoekkel,
} from './forutsetninger.ts';
import type { Utledning } from '../utledning/typer.ts';
import { foresporselsvalg } from '../utledning/dokumentene.ts';
import { ENIGHETSVEI_I_FRISTEN } from '../spor/frist/kommando.ts';
import { ENIGHETSVEI_I_VEDERLAGET, varsleneMedKunnskapsdato } from '../spor/vederlag/kommando.ts';
import { varsleneEtterDato } from '../spor/forhold/utledning.ts';
import { FORBEHOLDET } from '../format/brevet.ts';
import { dokumenterI } from '../format/leser.ts';
import { trukketBestridelse } from '../frosset/brevdeler.ts';
import { utsagneneDetGjelder } from '../utledning/oppgjoeret.ts';
import { kravversjonene } from '../utledning/krevdefrister.ts';
import { kravsperren } from './nyttelast.ts';
import type { Kommando } from './kommando.ts';
import type { Avvisning, BestridtUtsagn } from '../typer.ts';
import {
  erFristvarselhjemmel,
  KRAVSPOR,
  SPOR,
  VARSELSPOR,
  type Krav,
  type Kravspor,
  type Part,
  type Spor,
  type Standpunkt,
  type Svar,
  type Varselhjemmel,
  type Fristvarselhjemmel,
} from '../typer.ts';

/**
 * En tilbudt handling med nøkkelen og det den gjelder, så visningen ikke deler nøkkelen
 * (#1703). `spor` er `null` for en handling som gjelder saken som helhet (OV-U16, bindende i
 * OV-U80 og OV-U85), og for en handling som viser til et element uten spor.
 */
export interface TilbudtHandling {
  noekkel: string;
  type: Handlingsnoekkel['type'];
  spor: Spor | null;
  /** Varselet handlingen gjelder: hjemmelen i nøkkelen, ellers varselet i sporet (OV-U5). */
  hjemmel: Varselhjemmel | Fristvarselhjemmel | null;
  /** Elementet handlingen viser til. */
  gjelder: string | null;
}

/**
 * Handlingene som kan gjelde saken: hver handling i hvert spor, et svar per varsel i vederlaget
 * og fristen (VS-U146 punkt 16) og innlegget. «Ingen krav» tilbys ikke (OV-U7).
 */
export function kandidater(u: Utledning): Handlingsnoekkel[] {
  const ut: Handlingsnoekkel[] = [];
  for (const spor of SPOR)
    for (const type of ['krav', 'trekke', 'godta', 'svare', 'revidere'] as const)
      ut.push({ type, spor });
  ut.push(
    { type: 'sende_foresporsel', spor: 'frist' },
    { type: 'registrere_brev' },
    { type: 'sende_innlegg' }
  );
  for (const spor of KRAVSPOR) ut.push({ type: 'sende_varsel', spor });
  for (const hjemmel of ['34.1.3', '34.3.3', '34.4'] as const)
    ut.push({ type: 'sende_varsel', spor: 'vederlag', hjemmel });
  // Ett trukket krav kan være varsel etter både 33.4, 33.6.1 og 33.6.2.
  for (const v of [
    ...varsleneI(u.spor.frist),
    ...varsleneI(u.spor.vederlag),
    ...varslerIKrav(u),
    ...KRAVSPOR.flatMap((spor) => trukneKravSomVarsler(u, spor)),
    ...varslerEtter336(u),
  ])
    for (const type of ['svare', 'revidere'] as const)
      ut.push({
        type,
        gjelder: v.id,
        ...(erFristvarselhjemmel(v.hjemmel) ? { hjemmel: v.hjemmel } : {}),
      });
  for (const { valg } of foresporselsvalg(u))
    ut.push({ type: 'svare_paa_foresporsel', gjelder: valg.element });
  // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): korrigeringen viser til TEs
  // siste opplysning om datoen.
  for (const o of u.datoopplysninger) ut.push({ type: 'korrigere', gjelder: o.id });
  for (const { id } of varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav))
    ut.push({ type: 'bytte_varsel', gjelder: id });

  const krav = u.spor.vederlag.gjeldendeKrav;
  if (krav)
    for (const id of new Set(kravposterI(krav).flatMap((p) => (p.varsler ?? []).map((v) => v.id))))
      ut.push({ type: 'bytte_varsel', gjelder: id });
  for (const id of varseloppslag(brevene(u)).kjente.keys())
    ut.push({ type: 'rette_varseldato', gjelder: id });
  ut.push({ type: 'vise_til_varsel' }, { type: 'vise_til_varsel', spor: 'frist' });
  for (const gjelder of varsleneMedKunnskapsdato(u))
    ut.push({ type: 'oppgi_kunnskapsdato', gjelder });
  return ut;
}

/**
 * Sporet hvert krav, svar, varsel, hver forespørsel og hver opplysning om datoen hører til. Også
 * sporene et brev hører til i visningen (`brevene` i Varden), gjennom lesepunktet i
 * `#lib/kjernesak/kontekst.svelte.ts` (#1663).
 */
export function elementenesSpor(u: Utledning): Map<string, Spor> {
  const sporet = new Map<string, Spor>();
  for (const [spor, s] of SPOR.flatMap((n) => beggeDelene(u, n).map((x) => [n, x] as const))) {
    for (const e of [
      ...s.krav,
      ...s.svar,
      // VS-U79, VS-U96 punkt 32: svaret på et varsel som står alene.
      ...s.svarPaaVarsler,
      ...varsleneI(s),
    ])
      sporet.set(e.id, spor);
    for (const f of s.foresporsler) {
      sporet.set(f.foresporsel, spor);
      if (f.svar) sporet.set(f.svar, spor);
    }
  }
  // Korrigeringen gjelder datoen i et krav i forholdet (MM-U59, `spor/forhold/utledning.ts`).
  for (const o of u.datoopplysninger) sporet.set(o.id, 'forhold');
  for (const [id, { varsel }] of varseloppslag(brevene(u)).kjente)
    sporet.set(id, VARSELSPOR[varsel.hjemmel]);
  return sporet;
}

function handling(h: Handlingsnoekkel, sporTil: Map<string, Spor>): TilbudtHandling {
  const n = noekkel(h);
  if ('gjelder' in h)
    return {
      noekkel: n,
      type: h.type,
      spor: sporTil.get(h.gjelder) ?? null,
      hjemmel: 'hjemmel' in h ? (h.hjemmel ?? null) : null,
      gjelder: h.gjelder,
    };
  if (!('spor' in h)) {
    // U13, VS-U164
    const spor = h.type === 'vise_til_varsel' ? 'vederlag' : null;
    return { noekkel: n, type: h.type, spor, hjemmel: null, gjelder: null };
  }
  const hjemmel =
    'hjemmel' in h ? h.hjemmel : h.type === 'sende_varsel' ? VARSEL_I_SPORET[h.spor] : null;
  return { noekkel: n, type: h.type, spor: h.spor, hjemmel, gjelder: null };
}

/** Handlingene parten får tilbud om, med sporet og det hver gjelder. */
export function tilbudte(u: Utledning, part: Part): TilbudtHandling[] {
  const sporTil = elementenesSpor(u);
  return kandidater(u)
    .filter((h) => forutsetninger(h, part, u) === null)
    .map((h) => handling(h, sporTil));
}

export function handlinger(u: Utledning, part: Part): string[] {
  return [...new Set(tilbudte(u, part).map((h) => h.noekkel))];
}

/**
 * KA-U92: det TE kan gjøre når partene er enige om byggherrens forrige svar i et kravspor: sende
 * `innhold` som en ny kravversjon, trekke kravet, eller vente på et nytt svar fra byggherren. Da
 * sier `grunn` det i svaret eller saken som er til hinder. `innhold` har formen til et lagret krav.
 */
export type Enighetsvei =
  | { art: 'nytt_krav'; innhold: Record<string, unknown> }
  | { art: 'trekk' }
  | { art: 'nytt_svar'; grunn: Nyttsvargrunn };

type Nyttsvargrunn = 'innsigelse' | 'uten_tall' | 'blir_null' | 'forbehold' | 'sperret';

/** Det som er sporets eget i veien til enighet (`veienEtterSvaret`). */
export interface Sporsenighetsvei {
  /** Beløpet eller dagene byggherren godkjente for hver post, ett tall per ledd eller alternativ. */
  tallene: (utregning: Record<string, unknown>) => ReadonlyMap<string, readonly (number | null)[]>;
  /** Byggherren har en innsigelse, for eksempel at varselet kom for sent. */
  innsigelse: (s: Standpunkt) => boolean;
  /**
   * Innholdet i det nye kravet, eller `null` når det gjeldende kravet alt er det byggherren
   * godkjente. `godkjent` er postene med et tall over 0, `besvart` kravversjonen svaret gjelder, og
   * `krav` kravversjonene i sporet. `bestridt` er det saken bestrider i en endringsordre. `trekk`
   * når det byggherren godkjente, er det som alt står.
   */
  kravet: (
    godkjent: ReadonlyMap<string, number>,
    besvart: Krav,
    krav: readonly Krav[],
    bestridt: readonly BestridtUtsagn[]
  ) => Record<string, unknown> | 'trekk' | null;
}

const ENIGHETSVEI: Record<Kravspor, Sporsenighetsvei> = {
  vederlag: ENIGHETSVEI_I_VEDERLAGET,
  frist: ENIGHETSVEI_I_FRISTEN,
};

/**
 * `Enighetsvei` etter det siste svaret i sporet, uten det i saken som er til hinder. Når en post skal
 * bli 0 (EO-U73 ledd 2), må byggherren svare på nytt, fordi et trekk lar posten stå.
 */
function veienEtterSvaret(
  { tallene, innsigelse, kravet }: Sporsenighetsvei,
  svar: Svar,
  krav: readonly Krav[],
  bestridt: readonly BestridtUtsagn[]
): Enighetsvei | null {
  const nyttSvar = (grunn: Nyttsvargrunn) => ({ art: 'nytt_svar', grunn }) as const;
  if (svar.standpunkter.some((s) => (s.art === 'beloep' || s.art === 'dager') && s.blirNull))
    return nyttSvar('blir_null');
  const godkjenteTall = [...tallene(svar.utregning)];
  if (godkjenteTall.every(([, tall]) => tall.every((n) => n === 0))) return { art: 'trekk' };
  if (svar.standpunkter.some(innsigelse)) return nyttSvar('innsigelse');
  const godkjent = new Map<string, number>();
  for (const [id, [prinsipalt]] of godkjenteTall) {
    if (prinsipalt === null) return nyttSvar('uten_tall');
    if (prinsipalt > 0) godkjent.set(id, prinsipalt);
  }
  const innhold = kravet(godkjent, krav.find((k) => k.id === svar.gjelder)!, krav, bestridt);
  if (innhold === 'trekk') return { art: 'trekk' };
  return innhold && { art: 'nytt_krav', innhold };
}

/**
 * KA-U92: det TE kan gjøre når partene er enige om byggherrens siste svar i sporet etter at TE har
 * sendt en ny kravversjon, eller `null` når det ikke er noe slikt svar. Tekst under «Forbehold» i
 * svarbrevet er et vilkår, og teksten tolkes ikke. Kan ikke kravet sendes eller trekkes, for
 * eksempel fordi en forseringssak viser til avslaget (KA-U51 punkt 9), sender byggherren et nytt svar.
 * `iEnAnnenSak` er `sperrenForPosten` med sakene kalleren har lest (EO-U76 punkt 4).
 */
export function enighetsveien(
  u: Utledning,
  spor: Kravspor,
  iEnAnnenSak: (k: Kommando) => Avvisning | null
): (Enighetsvei & { svar: string }) | null {
  const { gjeldendeKrav, gjeldendeSvar, sisteSvar } = u.spor[spor];
  if (!gjeldendeKrav || gjeldendeSvar || !sisteSvar) return null;
  if (forutsetninger({ type: 'krav', spor }, 'TE', u) !== null) return null;
  const vei = veienEtterSvaret(
    ENIGHETSVEI[spor],
    sisteSvar,
    kravversjonene(u.spor[spor]),
    u.bestridelsen?.utsagn ?? []
  );
  const nyttSvar = (grunn: Nyttsvargrunn) =>
    ({ art: 'nytt_svar', grunn, svar: sisteSvar.id }) as const;
  if (vei?.art !== 'trekk' && bestridelsenErTrukketEtter(u, sisteSvar)) return nyttSvar('sperret');
  if (vei === null) return null;
  if (vei.art === 'trekk' && forutsetninger({ type: 'trekke', spor }, 'TE', u) !== null)
    return nyttSvar('sperret');
  if (vei.art === 'nytt_krav') {
    if (harForbehold(u, sisteSvar)) return nyttSvar('forbehold');
    // EO-U73 ledd 3: et lavere krav enn posten bekreftes når det sendes, og er ikke sperret.
    const kravet = {
      type: 'krav',
      spor,
      innhold: vei.innhold,
      bekrefter_lavere_krav: true,
    } as const;
    if ((kravsperren(kravet, u) ?? iEnAnnenSak(kravet)) !== null) return nyttSvar('sperret');
  }
  return { ...vei, svar: sisteSvar.id };
}

/**
 * Totalentreprenøren har trukket bestridelsen av et utsagn `svar` gjelder, etter svaret. Byggherren må
 * svare på nytt (EO-U96).
 */
function bestridelsenErTrukketEtter(u: Utledning, svar: Svar): boolean {
  const krav = alleKravene(u, svar.spor).find((k) => k.id === svar.gjelder);
  if (!krav) return false;
  const gjelder = utsagneneDetGjelder(u.bestridelsen?.utsagn ?? [], { krav, svar });
  const dokumentene = [...dokumenterI(u.journal)];
  return dokumentene
    .slice(dokumentene.findIndex((d) => d.id === svar.dokument) + 1)
    .some((d) => trukketBestridelse(d).some((id) => gjelder.some((b) => b.id === id)));
}

/** Svaret har punktet «Forbehold» i brevet, som gjelder hele svaret (KA-U87 punkt 1, LV-U81). */
const harForbehold = (u: Utledning, svar: Svar): boolean =>
  [...dokumenterI(u.journal)].some(
    (d) =>
      d.id === svar.dokument &&
      !!d.brevtekst?.some((a) => a.punkt === FORBEHOLDET && a.gjelder === svar.id)
  );
