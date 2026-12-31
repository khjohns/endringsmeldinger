/**
 * Varslene i ett brev som rader, i varselskjemaet i vederlaget (BF-37): én rad per varsel, med arbeidet etter § 34.3.3 og § 34.4 og datoen
 * etter § 34.1.3 (#3137). Kjernen tilbyr bestemmelsene og avviser det den ikke godtar
 * (`varselfeil`).
 */

import type { Kommando, Varselposten } from '#kjerne/kommandoer/kommando.ts';
import type { Kravpostvarselhjemmel, Varselhjemmel } from '#kjerne/typer.ts';
import { definert } from './kommandoer';
import type { Utgiftene } from '#lib/kjernesak/vederlagskrav.ts';
import type { Mangel } from './mangler';
import { VEDERLAGSVARSEL } from './tekster';

export const UTGIFTENE = ['produktivitet', 'rigg_og_drift'] as const satisfies Utgiftene[];

/**
 * Ett varsel i brevet. `klarOver` er datoen etter § 34.1.3 annet ledd (U-1 i BF-48, VS-U86).
 */
export interface Varselrad<H extends Varselhjemmel = Varselhjemmel> {
  noekkel: string;
  hjemmel: H;
  arbeid: string;
  klarOver: string;
  /** Typen utgifter varselet etter § 34.1.3 gjelder, og hva det gjelder med TEs egne ord (VS-U146 punkt 8). */
  utgifter: Utgiftene | null;
  gjelder: string;
  sammeAarsak?: boolean | null;
}

/** Radene i brevet, med telleren for nøklene til nye rader. */
export interface Varselradene<H extends Varselhjemmel = Varselhjemmel> {
  rader: Varselrad<H>[];
  nye: number;
}

export const tommeRader = <H extends Varselhjemmel>(): Varselradene<H> => ({
  rader: [],
  nye: 0,
});

/** VS-U96 punkt 27: varselet etter § 34.3.3 og § 34.4 har en beskrivelse (VS-U105). */
export const harArbeid = (h: Varselhjemmel): h is Kravpostvarselhjemmel =>
  h === '34.3.3' || h === '34.4';

/** U-9 i BF-37: det som står under navnet i en lukket rad og i oppsummeringen, eller `null`. */
export function underlinjen(r: Varselrad): string | null {
  if (harArbeid(r.hjemmel)) return r.arbeid.trim() || VEDERLAGSVARSEL.beskrivelse[r.hjemmel].oppgi;
  if (r.hjemmel === '34.1.3') return r.gjelder.trim() || VEDERLAGSVARSEL.utgifter.mangler;
  if (r.hjemmel === '34.1.2') return VEDERLAGSVARSEL.gjelderHele;
  return null;
}

/** En ny rad med bestemmelsen. */
export function nyVarselrad<H extends Varselhjemmel>(v: Varselradene<H>, hjemmel: H): Varselrad<H> {
  v.nye += 1;
  return {
    noekkel: `varsel-${v.nye}`,
    hjemmel,
    arbeid: '',
    klarOver: '',
    utgifter: null,
    gjelder: '',
  };
}

/**
 * Bestemmelsene raden kan få: de kjernen tilbyr, uten en bestemmelse som bare kan gis én gang i
 * brevet og som en annen rad alt har (SK-12, `varselfeil` i kjernen). Bestemmelsen raden har, står
 * alltid, på plassen sin i `rekkefoelge`.
 */
export function hjemlerForRaden<H extends Varselhjemmel>(
  v: Varselradene<H>,
  rad: Varselrad<H> | null,
  tilbudt: readonly H[],
  rekkefoelge: readonly H[]
): H[] {
  const valgbare = tilbudt.filter(
    (h) =>
      h === rad?.hjemmel ||
      harArbeid(h) ||
      h === '34.1.3' ||
      !v.rader.some((r) => r !== rad && r.hjemmel === h)
  );
  return rad && !valgbare.includes(rad.hjemmel)
    ? rekkefoelge.filter((h) => h === rad.hjemmel || valgbare.includes(h))
    : valgbare;
}

/**
 * Varselet slik kommandoen bærer det: arbeidet bare etter § 34.3.3 og § 34.4, og datoen bare
 * etter § 34.1.3 (`varselfeil` i kjernen).
 */
export const varselposten = (r: Omit<Varselrad, 'noekkel'>) =>
  definert({
    hjemmel: r.hjemmel,
    arbeid: harArbeid(r.hjemmel) ? r.arbeid.trim() || undefined : undefined,
    klar_over_utgiftene: r.hjemmel === '34.1.3' ? r.klarOver || undefined : undefined,
    gjelder: r.hjemmel === '34.1.3' ? r.gjelder.trim() || undefined : undefined,
    utgifter: r.hjemmel === '34.1.3' ? (r.utgifter ?? undefined) : undefined,
  }) as Varselposten;

export type KunnskapsdatoEtterBrevet = (k: Kommando, brevetsDato: string) => boolean;

/**
 * Om kunnskapsdatoen i raden `r` er etter dagen brevet sendes, med kjernens predikat
 * (`kunnskapsdatoEtterBrevet` i lesepunktet, VS-U83). Samme dag går; dagen etter avvises, som ved
 * sendingen.
 */
export function kunnskapsdatoEtterBrevetIRaden(
  r: Varselrad,
  sendes: string,
  etterBrevet: KunnskapsdatoEtterBrevet
): boolean {
  if (r.hjemmel !== '34.1.3' || !r.klarOver) return false;
  const kommando: Kommando = {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.1.3', klar_over_utgiftene: r.klarOver }],
  };
  return etterBrevet(kommando, sendes);
}

/** Det skjemaet sier når det mangler noe i radene. */
export interface Radtekstene {
  /** Ingen rad. */
  ingen: string;
  /** Kjernen tilbyr ikke bestemmelsen nå. */
  kanIkke: string;
  /** Arbeidet mangler (VS-U87 punkt 27). */
  arbeidMangler: (h: Kravpostvarselhjemmel) => string;
  /** Datoen etter § 34.1.3 er etter datoen brevet sendes (U-6 i BF-48). */
  etterBrevet: (valgt: string, sendes: string) => string;
}

/**
 * Det som mangler i radene, med feltet (MM-U32): minst ett varsel, en bestemmelse kjernen tilbyr
 * (D-2 i BF-37), arbeidet etter § 34.3.3 og § 34.4 i et brev fra løsningen (VS-U87 punkt 27), og en
 * dato etter § 34.1.3 som ikke er senere enn brevet (U-6 i BF-48, VS-U83). Feltet er
 * `<prefiks>-<felt>-<nøkkelen>`, som komponenten `Varselrader` gir feltene, og `post` er raden.
 */
export function manglerIRadene<H extends Varselhjemmel>(
  v: Varselradene<H>,
  {
    prefiks,
    navnet,
    sendes,
    tilbudt,
    etterBrevet,
    tekstene,
  }: {
    prefiks: string;
    navnet: (r: Varselrad<H>) => string;
    sendes: string;
    tilbudt: readonly H[];
    etterBrevet: KunnskapsdatoEtterBrevet;
    tekstene: Radtekstene;
  }
): Mangel[] {
  const ut: Mangel[] = [];
  if (!v.rader.length)
    ut.push({
      felt: `${prefiks}-legg-til`,
      post: null,
      tekst: tekstene.ingen,
      ved: tekstene.ingen,
    });
  for (const r of v.rader) {
    const legg = (felt: string, t: string) =>
      ut.push({
        felt: `${prefiks}-${felt}-${r.noekkel}`,
        post: r.noekkel,
        tekst: `${navnet(r)}: ${t}`,
        ved: t,
      });
    if (!tilbudt.includes(r.hjemmel)) legg('hjemmel', tekstene.kanIkke);
    if (harArbeid(r.hjemmel) && !r.arbeid.trim()) legg('arbeid', tekstene.arbeidMangler(r.hjemmel));
    if (r.hjemmel === '34.1.3' && !r.utgifter) legg('utgifter', VEDERLAGSVARSEL.utgifter.velg);
    if (r.hjemmel === '34.1.3' && !r.gjelder.trim())
      legg('gjelder', VEDERLAGSVARSEL.utgifter.mangler);
    if (kunnskapsdatoEtterBrevetIRaden(r, sendes, etterBrevet))
      legg('klar-over', tekstene.etterBrevet(r.klarOver, sendes));
  }
  return ut;
}
