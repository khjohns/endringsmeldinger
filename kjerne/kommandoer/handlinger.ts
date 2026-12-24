/**
 * `handlinger(u, part)`: det brukeren får tilbud om (`pending_actions`). En
 * handling tilbys når forutsetningene for kommandoen holder, så tilbudet og
 * avvisningen leser de samme predikatene (INV-MM-1). Serveren snevrer inn til
 * det parten også er autorisert for (`capabilities`).
 */

import { beggeDelene, varsleneI } from '../utledning/bortfallet.ts';
import {
  forutsetninger,
  noekkel,
  VARSEL_I_SPORET,
  type Handlingsnoekkel,
} from './forutsetninger.ts';
import { akseptenStrider } from '../utledning/aksepten.ts';
import {
  kravversjonenPaaDagen,
  paaberopelsenPaaDagen,
  svaretKunneGodtas,
} from '../utledning/gjeldende.ts';
import { datoenDetBleSendt } from '../utledning/dagene.ts';
import type { Utledning } from '../utledning/typer.ts';
import { ENIGHETSVEI_I_FRISTEN } from '../spor/frist/kommando.ts';
import { ENIGHETSVEI_I_VEDERLAGET, varseletForKunnskapsdatoen } from '../spor/vederlag/kommando.ts';
import { FORBEHOLDET } from '../format/brevet.ts';
import { dokumenterI } from '../format/leser.ts';
import { foerDatoenIPaaberopelsen, kravsperren, varseletsDato } from './nyttelast.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import {
  KRAVSPOR,
  SPOR,
  type Krav,
  type Kravspor,
  type Part,
  type Spor,
  type Standpunkt,
  type Svar,
  type Varselhjemmel,
} from '../typer.ts';
import { varsleneOgKraveneI } from './rettingen.ts';
import { sakenNaa, sakenPaaDagen, type SakenPaaDagen } from '../utledning/rettingen.ts';
import { sakenDaSvaretBleSendt } from '../utledning/slikdensto.ts';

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
  hjemmel: Varselhjemmel | null;
  /** Elementet handlingen viser til. */
  gjelder: string | null;
}

/**
 * Handlingene som kan gjelde saken: hver handling i hvert spor, et svar per varsel i vederlaget
 * og på varselet etter § 33.4 (VS-U79, VS-U96 punkt 30–32), svaret bare på varselet i gjeldende
 * vederlags- og fristkrav (punkt 38), og innlegget. «Ingen krav» tilbys ikke (OV-U7).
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
  for (const spor of KRAVSPOR)
    for (const type of ['varsle', 'sende_varsel'] as const) ut.push({ type, spor });
  for (const type of ['varsle', 'sende_varsel'] as const)
    for (const hjemmel of ['34.1.3', '34.3.3', '34.4'] as const)
      ut.push({ type, spor: 'vederlag', hjemmel });
  const { kravpostvarsler, varsler } = u.spor.vederlag;
  // VS-U96 punkt 32: også varselet om fristforlengelse etter § 33.4.
  for (const v of [
    u.spor.frist.varsler['33.4'],
    varsler['34.1.2'],
    varsler['34.1.3'],
    ...kravpostvarsler,
  ])
    if (v) for (const type of ['svare', 'revidere'] as const) ut.push({ type, gjelder: v.id });
  // VS-U96 punkt 38: svaret bare på varselet i den gjeldende kravversjonen, når kravet selv er
  // varselet.
  for (const spor of KRAVSPOR) {
    const k = u.spor[spor].gjeldendeKrav;
    if (k) for (const type of ['svare', 'revidere'] as const) ut.push({ type, gjelder: k.id });
  }
  for (const [id, e] of Object.entries(u.elementer))
    if (e.art === 'foresporsel') ut.push({ type: 'svare_paa_foresporsel', gjelder: id });
  // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): korrigeringen viser til TEs
  // siste opplysning om datoen.
  for (const o of u.datoopplysninger) ut.push({ type: 'korrigere', gjelder: o.id });
  // VS-U86 punkt 14 (VS-U85): det egne utsagnet viser til det første varselet etter § 34.1.3.
  const varselet = varseletForKunnskapsdatoen(u);
  if (varselet !== undefined) ut.push({ type: 'oppgi_kunnskapsdato', gjelder: varselet });
  // Punkt 8 og 18 i samlevedtaket for retting av sendt brev (MM-U59): rettingen viser til et
  // varsel eller et krav, og forutsetningen avgjør hvilke (D-1 og D-2 i BF-50).
  for (const s of SPOR.flatMap((n) => beggeDelene(u, n)))
    for (const e of varsleneOgKraveneI(s)) ut.push({ type: 'rette_datoen', gjelder: e.id });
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
    // OV-U102, OV-U103: også et krav eller svar utenfor rekken, så et brev som viser til det,
    // som en aksept, får sporet.
    for (const e of [
      ...s.krav,
      ...s.kravUtenforRekken,
      ...s.svar,
      ...s.svarUtenforRekken,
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
  return sporet;
}

function handling(h: Handlingsnoekkel, sporTil: Map<string, Spor>): TilbudtHandling {
  const n = noekkel(h);
  if ('gjelder' in h)
    return {
      noekkel: n,
      type: h.type,
      spor: sporTil.get(h.gjelder) ?? null,
      hjemmel: null,
      gjelder: h.gjelder,
    };
  if (!('spor' in h)) return { noekkel: n, type: h.type, spor: null, hjemmel: null, gjelder: null };
  const hjemmel =
    'hjemmel' in h
      ? h.hjemmel
      : h.type === 'varsle' || h.type === 'sende_varsel'
        ? VARSEL_I_SPORET[h.spor]
        : null;
  return { noekkel: n, type: h.type, spor: h.spor, hjemmel, gjelder: null };
}

/** Handlingene parten får tilbud om, med sporet og det hver gjelder. */
export function tilbudte(u: Utledning, part: Part): TilbudtHandling[] {
  const sporTil = elementenesSpor(u);
  const naa = sakenNaa(u);
  return kandidater(u)
    .filter((h) => forutsetninger(h, part, naa) === null)
    .map((h) => handling(h, sporTil));
}

/**
 * Handlingstypene korrespondansen kan legges til som (OV-U80, OV-U98): krav, svar, nytt svar,
 * aksept, varsel og dokumentasjon. Trekket, forespørselen, begrunnelsen og innlegget legges til
 * som dokumentasjon (OV-U113, D-6 i BF-03).
 */
const LAGT_TIL: ReadonlySet<Handlingsnoekkel['type']> = new Set([
  'krav',
  'svare',
  'revidere',
  'godta',
  'varsle',
  'registrere_brev',
]);

/**
 * G-1 i BF-49: kategoriene parten får tilbud om for korrespondanse sendt `sendt` av `avsender`, én
 * handling per kategori og varsel, også varselet etter § 32.2 (D-6). Tilbudet leser de samme
 * forutsetningene og datokontrollene for varselet og kravet som avvisningen (D-3, INV-MM-1,
 * VS-U122, #2926). Korrespondanse motparten sendte, legges bare til som dokumentasjon (D-1).
 */
export function tilbudteLagtTil(
  u: Utledning,
  part: Part,
  sendt: string,
  avsender: Part,
  regler: Regelsett
): TilbudtHandling[] {
  const sporTil = elementenesSpor(u);
  const paaDagen = sakenPaaDagen(u, sendt);
  const kravFoerPaaberopelsen = foerDatoenIPaaberopelsen(sendt, u) !== null;
  const kandidatene: Handlingsnoekkel[] =
    avsender === part
      ? [
          ...kandidater(u).filter((h) => LAGT_TIL.has(h.type)),
          { type: 'varsle', spor: 'forhold', hjemmel: '32.2' },
        ]
      : [{ type: 'registrere_brev' }];
  /** Saken svaret på kravet i sporet prøves mot, som i `sakenForKommandoen`. */
  const saken = (h: Handlingsnoekkel) =>
    (h.type === 'svare' || h.type === 'revidere') && 'spor' in h
      ? sakenDaSvaretBleSendt(paaDagen, h.spor)
      : paaDagen;
  return kandidatene
    .map((h) => handling(h, sporTil))
    .filter(
      (h, i) =>
        forutsetninger(kandidatene[i]!, part, saken(kandidatene[i]!)) === null &&
        (h.type !== 'varsle' || varseletsDato(h.hjemmel!, sendt, u, regler) === null) &&
        (h.type !== 'krav' || !kravFoerPaaberopelsen) &&
        (h.type !== 'godta' || svarSomKanGodtas(u, h.spor!, sendt)) &&
        ((h.type !== 'svare' && h.type !== 'revidere') || kravversjonGjaldt(paaDagen, h.spor!))
    );
}

/**
 * D-9 i BF-49, OV-U98: et svar i sporet kunne godtas på dagen `dag` (`svaretKunneGodtas`), og en aksept
 * av det strider ikke mot journalen (GR-U8, GR-U9). Utledningen leser det samme
 * (`registreringenStrider` og `akseptenStrider`).
 */
const svarSomKanGodtas = (u: Utledning, spor: Spor, dag: string): boolean => {
  const utenVirkning = (id: string | null) => u.utenVirkning.some((x) => x.element === id);
  return [...u.spor[spor].svar, ...u.spor[spor].svarUtenforRekken].some(
    (s) => svaretKunneGodtas(u, s, dag) && akseptenStrider(s, s.id, u, utenVirkning) === null
  );
};

/**
 * D-7 i BF-49, OV-U98: en kravversjon i sporet var gjeldende på dagen, og påberopelsen var
 * sendt, som `registreringenStrider` og `kontrollerSvar` krever av et svar lagt til.
 */
const kravversjonGjaldt = (p: SakenPaaDagen, spor: Spor): boolean =>
  kravversjonenPaaDagen(p, spor) !== null &&
  (spor === 'forhold' || paaberopelsenPaaDagen(p) !== null);

export function handlinger(u: Utledning, part: Part): string[] {
  return tilbudte(u, part).map((h) => h.noekkel);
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
  /** Beløpet eller dagene byggherren godkjente for hver post, ett tall per lag. */
  tallene: (utregning: Record<string, unknown>) => ReadonlyMap<string, readonly (number | null)[]>;
  /** Byggherren har en innsigelse, for eksempel at varselet kom for sent. */
  innsigelse: (s: Standpunkt) => boolean;
  /**
   * Innholdet i det nye kravet, eller `null` når det gjeldende kravet alt er det byggherren
   * godkjente. `godkjent` er postene med et tall over 0, `besvart` kravversjonen svaret gjelder, og
   * `krav` kravversjonene i sporet.
   */
  kravet: (
    godkjent: ReadonlyMap<string, number>,
    besvart: Krav,
    krav: readonly Krav[]
  ) => Record<string, unknown> | null;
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
  krav: readonly Krav[]
): Enighetsvei | null {
  const nyttSvar = (grunn: Nyttsvargrunn) => ({ art: 'nytt_svar', grunn }) as const;
  if (svar.standpunkter.some((s) => (s.art === 'beloep' || s.art === 'dager') && s.blirNull))
    return nyttSvar('blir_null');
  const lagene = [...tallene(svar.utregning)];
  // VS-U120: et lag uten beløp, foran 0 kr i det siste, er begrensningen fra et svar før.
  if (lagene.every(([, tall]) => tall.every((n) => !n) && tall.at(-1) === 0))
    return { art: 'trekk' };
  if (svar.standpunkter.some(innsigelse) || svar.beslutningsgrunnlag.innsigelser_lest_med.length)
    return nyttSvar('innsigelse');
  const godkjent = new Map<string, number>();
  for (const [id, [prinsipalt]] of lagene) {
    if (prinsipalt === null) return nyttSvar('uten_tall');
    if (prinsipalt > 0) godkjent.set(id, prinsipalt);
  }
  const innhold = kravet(godkjent, krav.find((k) => k.id === svar.gjelder)!, krav);
  return innhold && { art: 'nytt_krav', innhold };
}

/**
 * KA-U92: det TE kan gjøre når partene er enige om byggherrens siste svar i sporet etter at TE har
 * sendt en ny kravversjon, eller `null` når det ikke er noe slikt svar. Tekst under «Forbehold» i
 * svarbrevet er et vilkår, og teksten tolkes ikke. Kan ikke kravet sendes eller trekkes, for
 * eksempel fordi en forseringssak viser til avslaget (KA-U51 punkt 9), sender byggherren et nytt svar.
 */
export function enighetsveien(
  u: Utledning,
  spor: Kravspor
): (Enighetsvei & { svar: string }) | null {
  const { krav, gjeldendeKrav, gjeldendeSvar, sisteSvar } = u.spor[spor];
  const naa = sakenNaa(u);
  if (!gjeldendeKrav || gjeldendeSvar || !sisteSvar) return null;
  if (forutsetninger({ type: 'krav', spor }, 'TE', naa) !== null) return null;
  const vei = veienEtterSvaret(ENIGHETSVEI[spor], sisteSvar, krav);
  if (vei === null) return null;
  const nyttSvar = (grunn: Nyttsvargrunn) =>
    ({ art: 'nytt_svar', grunn, svar: sisteSvar.id }) as const;
  if (vei.art === 'trekk' && forutsetninger({ type: 'trekke', spor }, 'TE', naa) !== null)
    return nyttSvar('sperret');
  if (vei.art === 'nytt_krav') {
    if (harForbehold(u, sisteSvar)) return nyttSvar('forbehold');
    const dag = datoenDetBleSendt(u, gjeldendeKrav) ?? '';
    // EO-U73 ledd 3: et lavere krav enn posten bekreftes når det sendes, og er ikke sperret.
    const kravet = {
      type: 'krav',
      spor,
      innhold: vei.innhold,
      bekrefter_lavere_krav: true,
    } as const;
    if (kravsperren(kravet, naa, dag) !== null) return nyttSvar('sperret');
  }
  return { ...vei, svar: sisteSvar.id };
}

/** Svaret har punktet «Forbehold» i brevet, som gjelder hele svaret (KA-U87 punkt 1, LV-U81). */
const harForbehold = (u: Utledning, svar: Svar): boolean =>
  [...dokumenterI(u.journal)].some(
    (d) =>
      d.id === svar.dokument &&
      !!d.brevtekst?.some((a) => a.punkt === FORBEHOLDET && a.gjelder === svar.id)
  );
