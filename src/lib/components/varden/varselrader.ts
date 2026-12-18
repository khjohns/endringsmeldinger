/**
 * Varslene i ett brev som rader, felles for varselskjemaet i vederlaget (BF-37) og korrespondansen
 * lagt til (U-5 i BF-49, #2455): én rad per varsel, med arbeidet etter § 34.3.3 og § 34.4 og datoen
 * etter § 34.1.3 (#3137). Kjernen tilbyr bestemmelsene og avviser det den ikke godtar
 * (`varselfeil`).
 */

import type { Kommando, Varselposten } from '#kjerne/kommandoer/kommando.ts';
import type { Kravpostvarselhjemmel, Varselhjemmel } from '#kjerne/typer.ts';
import { definert } from './kommandoer';
import type { Mangel } from './mangler';
import { dato, OPPGITT, VEDERLAGSVARSEL } from './tekster';

/**
 * Ett varsel i brevet. `hjemmel` er `null` til parten har valgt den, i korrespondansen lagt til
 * (#3137). `klarOver` er datoen etter § 34.1.3 annet ledd (U-1 i BF-48, VS-U86).
 */
export interface Varselrad<H extends Varselhjemmel | null = Varselhjemmel> {
  noekkel: string;
  hjemmel: H;
  arbeid: string;
  klarOver: string;
}

/** Radene i brevet, med telleren for nøklene til nye rader. */
export interface Varselradene<H extends Varselhjemmel | null = Varselhjemmel> {
  rader: Varselrad<H>[];
  nye: number;
}

export const tommeRader = <H extends Varselhjemmel | null>(): Varselradene<H> => ({
  rader: [],
  nye: 0,
});

/** VS-U96 punkt 27: varselet etter § 34.3.3 og § 34.4 har en beskrivelse (VS-U105). */
export const harArbeid = (h: Varselhjemmel | null): h is Kravpostvarselhjemmel =>
  h === '34.3.3' || h === '34.4';

/** U-9 i BF-37: det som står under navnet i en lukket rad og i oppsummeringen, eller `null`. */
export function underlinjen(
  r: Varselrad<Varselhjemmel | null>,
  registreres: boolean
): string | null {
  if (harArbeid(r.hjemmel))
    return (
      r.arbeid.trim() ||
      VEDERLAGSVARSEL.beskrivelse[r.hjemmel][registreres ? 'ikkeOppgitt' : 'oppgi']
    );
  if (r.hjemmel === '34.1.3')
    return r.klarOver
      ? `${OPPGITT.klar_over_utgiftene} ${dato(r.klarOver)}`
      : VEDERLAGSVARSEL.gjelderSaerskilt;
  if (r.hjemmel === '34.1.2') return VEDERLAGSVARSEL.gjelderHele;
  return null;
}

/** En ny rad med bestemmelsen. */
export function nyVarselrad<H extends Varselhjemmel | null>(
  v: Varselradene<H>,
  hjemmel: H
): Varselrad<H> {
  v.nye += 1;
  return { noekkel: `varsel-${v.nye}`, hjemmel, arbeid: '', klarOver: '' };
}

/**
 * Bestemmelsene raden kan få: de kjernen tilbyr, uten en bestemmelse som bare kan gis én gang i
 * brevet og som en annen rad alt har (SK-12, `varselfeil` i kjernen). Bestemmelsen raden har, står
 * alltid, på plassen sin i `rekkefoelge`.
 */
export function hjemlerForRaden<H extends Varselhjemmel | null>(
  v: Varselradene<H>,
  rad: Varselrad<H> | null,
  tilbudt: readonly H[],
  rekkefoelge: readonly H[]
): H[] {
  const valgbare = tilbudt.filter(
    (h) => h === rad?.hjemmel || harArbeid(h) || !v.rader.some((r) => r !== rad && r.hjemmel === h)
  );
  return rad && !valgbare.includes(rad.hjemmel)
    ? rekkefoelge.filter((h) => h === rad.hjemmel || valgbare.includes(h))
    : valgbare;
}

/**
 * Varselet slik kommandoen bærer det: arbeidet bare etter § 34.3.3 og § 34.4, og datoen bare
 * etter § 34.1.3 (`varselfeil` i kjernen).
 */
export const varselposten = (r: Pick<Varselrad, 'hjemmel' | 'arbeid' | 'klarOver'>) =>
  definert({
    hjemmel: r.hjemmel,
    arbeid: harArbeid(r.hjemmel) ? r.arbeid.trim() || undefined : undefined,
    klar_over_utgiftene: r.hjemmel === '34.1.3' ? r.klarOver || undefined : undefined,
  }) as Varselposten;

export type KunnskapsdatoEtterBrevet = (k: Kommando, brevetsDato: string) => boolean;

/**
 * Om kunnskapsdatoen i raden `r` er etter datoen brevet sendes eller ble sendt, med kjernens
 * predikat (`kunnskapsdatoEtterBrevet` i lesepunktet, VS-U83) og datoen visningen oppgir.
 * `utenfor` er satt for et varsel sendt utenfor løsningen. `etterBrevet` er `null` før saken er
 * lastet. Samme dag går; dagen etter avvises, som ved sendingen.
 */
export function kunnskapsdatoEtterBrevetIRaden(
  r: Varselrad<Varselhjemmel | null>,
  v: { utenfor: unknown },
  sendes: string | null,
  etterBrevet: KunnskapsdatoEtterBrevet | null
): boolean {
  if (r.hjemmel !== '34.1.3' || !r.klarOver || !sendes || !etterBrevet) return false;
  const varsler = [{ hjemmel: '34.1.3' as const, klar_over_utgiftene: r.klarOver }];
  const kommando = (
    v.utenfor ? { type: 'varsel', varsler, sendt: sendes } : { type: 'send_varsel', varsler }
  ) as Kommando;
  return etterBrevet(kommando, sendes);
}

/** Det skjemaet sier når det mangler noe i radene. */
export interface Radtekstene {
  /** Ingen rad. */
  ingen: string;
  /** Parten har ikke valgt bestemmelsen i raden. */
  velg: string;
  /** Kjernen tilbyr ikke bestemmelsen slik varselet gis nå. */
  kanIkke: string;
  /** Arbeidet mangler i et varsel fra løsningen (VS-U87 punkt 27). */
  arbeidMangler: (h: Kravpostvarselhjemmel) => string;
  /** Datoen etter § 34.1.3 er etter datoen brevet sendes eller ble sendt (U-6 i BF-48). */
  etterBrevet: (valgt: string, sendes: string) => string;
}

/**
 * Det som mangler i radene, med feltet (MM-U32): minst ett varsel, en bestemmelse kjernen tilbyr
 * (D-2 i BF-37), arbeidet etter § 34.3.3 og § 34.4 i et brev fra løsningen (VS-U87 punkt 27), og en
 * dato etter § 34.1.3 som ikke er senere enn brevet (U-6 i BF-48, VS-U83). Feltet er
 * `<prefiks>-<felt>-<nøkkelen>`, som komponenten `Varselrader` gir feltene, og `post` er raden.
 */
export function manglerIRadene<H extends Varselhjemmel | null>(
  v: Varselradene<H> & { utenfor: unknown },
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
    sendes: string | null;
    tilbudt: readonly H[];
    etterBrevet: KunnskapsdatoEtterBrevet | null;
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
    if (r.hjemmel === null) {
      legg('hjemmel', tekstene.velg);
      continue;
    }
    if (!tilbudt.includes(r.hjemmel)) legg('hjemmel', tekstene.kanIkke);
    if (!v.utenfor && harArbeid(r.hjemmel) && !r.arbeid.trim())
      legg('arbeid', tekstene.arbeidMangler(r.hjemmel));
    if (kunnskapsdatoEtterBrevetIRaden(r, v, sendes, etterBrevet) && sendes)
      legg('klar-over', tekstene.etterBrevet(r.klarOver, sendes));
  }
  return ut;
}
