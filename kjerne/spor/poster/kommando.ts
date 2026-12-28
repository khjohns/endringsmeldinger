/** Spørsmål, vilkår og kontroller i svarskjemaene. Bare forholdet og fristen har lag. */

import type { Hjemmel, Standpunktsart, Virkning } from '../../typer.ts';

/** Et spørsmål i utkastet: feltet i vurderingene, og posten eller fristen det gjelder. */
export type SpoersmaalIUtkastet<S extends string> = { spoersmaal: S; gjelder?: string };

/** Spørsmålene og kontrollene før sending, også for ufullstendige svar. */
export interface SpoersmaalISvaret<S extends string> {
  /**
   * Spørsmålene regelen stiller i utkastet, besvart eller ikke, i rekkefølgen den stiller dem
   * (#2156, #2279). `ubesvart` er de av dem som er ubesvart og påkrevd. Et spørsmål som ikke
   * står her, stilles ikke for kravet, og skjemaet viser det ikke.
   */
  stilt: SpoersmaalIUtkastet<S>[];
  /**
   * Spørsmålene regelen krever svar på før svaret kan sendes, og som er ubesvart i utkastet, i
   * rekkefølgen regelen stiller dem (#2025). Et spørsmål er feltet i vurderingene, også en verdi
   * som kreves av et annet svar, som dagene eller beløpet ved en delvis godkjenning. Er lista
   * tom, avviser kjernen ikke svaret i sporet for et manglende svar; et svar på forholdet i samme
   * brev kontrolleres for seg. En verdi som er gitt, men ikke kan
   * godtas, står ikke her. `gjelder` er posten eller fristen spørsmålet gjelder, og mangler for
   * et spørsmål om hele kravet. Et spørsmål som ikke er påkrevd, som varselet etter § 34.3.3,
   * står ikke her (VS-U57).
   */
  ubesvart: SpoersmaalIUtkastet<S>[];
  /**
   * Svarene i utkastet kontrollen kjernen gjør når svaret sendes, ikke godtar, i rekkefølgen
   * kontrollen fører dem (#2156): en verdi som er gitt, men som kjernen avviser, som flere dager
   * enn de krevde. Et ubesvart spørsmål står i `ubesvart`, ikke her. Kjernen avviser også andre
   * feil enn dem som står her, og et svar på forholdet i samme brev kontrolleres for seg.
   */
  ugyldig: SpoersmaalIUtkastet<S>[];
  /**
   * Spørsmålene i `stilt` svaret kan sendes uten slik det ellers er fylt ut (VS-U57, #2821), som en
   * innsigelse mot et varsel som ikke er ventet (VS-U167). Uten verdi i fristen.
   */
  valgfri?: SpoersmaalIUtkastet<S>[];
}

/** Standpunktene og vilkårene som vises mens svarene fylles ut. */
export interface Svarskjema<
  F,
  S extends string,
  P extends object = object,
> extends SpoersmaalISvaret<S> {
  standpunkter: (P & {
    art: Standpunktsart;
    hjemmel?: Hjemmel;
    /** Posten standpunktet gjelder (KA-U57 (c) og (d)). */
    gjelder?: string;
    /** Spørsmålet er besvart i utkastet. */
    besvart: boolean;
    /**
     * `false` når standpunktet om rettidighet ikke står i brevet etter VS-U108 (`iBrevet`). Andre
     * standpunkter er alltid `true`, også et brevteksten utelater av andre grunner (KA-U72).
     */
    iBrevet: boolean;
    /** Grunnene fra forholdet i brevets rekkefølge, så innsigelsene i sporet (S2-A i #1400). */
    forutsetninger: F[];
  })[];
}

/** Forholdet og fristen viser også plasseringen i brevet. */
export type Utkastlag<F, S extends string, P extends object = object> = Svarskjema<
  F,
  S,
  P & { virkning: Virkning; etikett: string | null }
>;
