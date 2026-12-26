/**
 * Byggherrens svar på påberopelsen av forholdet i Varden (BF-08, #2009), i kjernens format.
 * Svaret har standpunktet til varselet etter punkt 32.2 der det gjelder, og til forholdet.
 */

import { gjelderVarslingsplikten } from '#kjerne/frosset/byggeklosser.ts';
import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
import {
  BEGRUNNELSESPUNKTENE,
  begrunnelseskravet,
  erByggherrensPaalegg,
  gyldigeResultater,
} from '#kjerne/regler/forhold.ts';
import type { Regelsett } from '#kjerne/regler/regelsett.ts';
import type { Forholdsresultat } from '#kjerne/regler/typer.ts';
import { kategori } from '#kjerne/spor/forhold/format.ts';
import {
  forholdstilfellet,
  harRisikoen,
  type Forholdstilfelle,
} from '#kjerne/spor/forhold/tekst.ts';
import { svaretBlirEndringsordre } from '#kjerne/frosset/frysing.ts';
import type { Krav, Svar } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { innsigelseneFoerSvaret } from '#lib/kjernesak/forholdssvar.ts';
import { definert, svarbrevet } from './kommandoer';
import { FORHOLDSSVAR } from './tekster';

/** Det BH har valgt i skjemaet. `null` er ikke besvart; ingenting er forhåndsvalgt. */
export interface Forholdssvarvalg {
  /** Gjør BH gjeldende at varselet etter punkt 32.2 kom for sent? */
  forSent: boolean | null;
  /** Varselet og spørsmålet `forSent` svarer på (`foelgVarselspoersmaalet`). */
  varselspoersmaal?: string;
  resultat: Forholdsresultat | null;
  /** Begrunnelsen per punkt i brevet, med punktet som nøkkel (LV-U71). */
  begrunnelser: Record<string, string>;
  /** Byggherrens tekst for hele svaret, under «Forbehold» sist i brevet. */
  forbehold: string;
  /** Svaret et nytt svar ble fylt ut fra og erstatter (HF-U29, U-13 i BF-08). */
  erstatter?: string;
}

export const tomtForholdssvar = (): Forholdssvarvalg => ({
  forSent: null,
  resultat: null,
  begrunnelser: {},
  forbehold: '',
});

/** Byggherren har verken valgt eller skrevet noe i svaret. */
export const erTomtForholdssvar = (v: Forholdssvarvalg): boolean =>
  v.forSent === null &&
  v.resultat === null &&
  !v.erstatter &&
  ![v.forbehold, ...Object.values(v.begrunnelser)].some((x) => x?.trim());

/**
 * Valgene for et nytt svar, fylt ut med standpunktene i svaret det erstatter (HF-U29, U-13 i
 * BF-08), unntatt standpunktene i `velgesPaaNytt` (`varsleneSomVelgesPaaNytt`). Begrunnelsene og forbeholdet skrives på nytt, som i vederlaget og fristen.
 */
export function valgFraForholdssvaret(
  svar: Svar,
  velgesPaaNytt: ReadonlySet<string>
): Forholdssvarvalg {
  const varselet = svar.standpunkter.find((s) => s.art === 'rettidighet' && s.hjemmel === '32.2');
  const forholdet = svar.standpunkter.find((s) => s.art === 'forhold');
  return {
    ...tomtForholdssvar(),
    forSent: varselet?.art === 'rettidighet' && !velgesPaaNytt.has('32.2') ? !varselet.iTide : null,
    resultat: forholdet?.art === 'forhold' ? forholdet.resultat : null,
    erstatter: svar.id,
  };
}

/** Forholdet slik skjemaet trenger det, lest av påberopelsen med kjernens regler. */
export interface Forholdet {
  /** Punkt 32.2 gjelder forholdet, så svaret har punktet om varselet. */
  varslingsplikt: boolean;
  /** Svikt og andre forhold, der svaret sier om byggherren har risikoen (LV-U41). */
  risiko: boolean;
  /** GR-U18: pålegget er byggherrens eget, så frafall er et valg. */
  byggherrensPaalegg: boolean;
  /** Valgene kjernen godtar for forholdet (`gyldigeResultater`). */
  resultater: Forholdsresultat[];
}

export function forholdet(krav: Krav, regler: Regelsett): Forholdet {
  const { hovedkategori, underkategori } = kategori(krav);
  return {
    varslingsplikt: gjelderVarslingsplikten(krav, regler),
    risiko: harRisikoen(krav),
    byggherrensPaalegg: erByggherrensPaalegg(hovedkategori, underkategori),
    resultater: gyldigeResultater(hovedkategori, underkategori),
  };
}

/**
 * D-7: punktene der én av dem må ha en begrunnelse (`begrunnelseskravet` i kjernen), og
 * hvorfor, eller `null` når begrunnelsen er valgfri.
 */
export function begrunnelsenKreves(
  f: Forholdet,
  v: Pick<Forholdssvarvalg, 'forSent' | 'resultat'>
): { punktene: readonly string[]; grunn: string; mangler: string } | null {
  const krav = begrunnelseskravet(vurderingene(v, f.varslingsplikt), f.varslingsplikt);
  if (!krav) return null;
  return {
    punktene: BEGRUNNELSESPUNKTENE[krav],
    grunn: krav === 'for_sent' ? FORHOLDSSVAR.krevesForSent : FORHOLDSSVAR.krevesAvslag,
    mangler: FORHOLDSSVAR.manglerBegrunnelse,
  };
}

/** Vurderingene i svaret slik kjernen leser dem. Varselet er med bare der punkt 32.2 gjelder. */
const vurderingene = (v: Pick<Forholdssvarvalg, 'forSent' | 'resultat'>, varslingsplikt: boolean) =>
  definert({
    grunnlag_varslet_i_tide: varslingsplikt && v.forSent !== null ? !v.forSent : undefined,
    resultat: v.resultat ?? undefined,
  });

/**
 * BHs svar på gjeldende versjon av påberopelsen (D-1), eller `null` når saken ikke har en. Punktet om varselet er med bare der punkt 32.2
 * gjelder.
 */
export function forholdssvaret(
  v: Forholdssvarvalg,
  u: Utledning,
  regler: Regelsett,
  punktene: readonly string[] = []
): { type: 'brev'; svar: Svarutkast[] } | null {
  const krav = u.spor.forhold.gjeldendeKrav;
  if (!krav) return null;
  return svarbrevet(
    'forhold',
    krav,
    vurderingene(v, gjelderVarslingsplikten(krav, regler)),
    { paaberopelse: krav },
    v,
    regler,
    punktene
  );
}

/**
 * Tilfellet i kjernen for svaret med valgene (`forholdstilfellet`), som skjemaet setter ordene etter (D-2,
 * GR-U12, GR-U46).
 */
export function tilfellet(
  v: { forSent: boolean | null; resultat: Forholdsresultat },
  krav: Krav,
  regler: Regelsett,
  u: Utledning
): Forholdstilfelle {
  const varslingsplikt = gjelderVarslingsplikten(krav, regler);
  return forholdstilfellet(v.resultat, {
    endringsordre: svaretBlirEndringsordre(
      vurderingene(v, varslingsplikt),
      kategori(krav),
      regler,
      innsigelseneFoerSvaret(u),
      null
    ),
    endringsordrenStaar: u.endringsordre !== null,
    varslingsplikt,
    risiko: harRisikoen(krav),
  });
}

/** Svaret på forholdet i panelet, med kontraktens ord (D-2). */
export const SVARTEKSTEN: Record<Forholdstilfelle, string> = {
  frafall: FORHOLDSSVAR.frafaller,
  endringsordre: FORHOLDSSVAR.enigEndringsordre,
  endringsordren_staar: FORHOLDSSVAR.enigEndringsordrenStaar,
  enig_i_endring: FORHOLDSSVAR.enigIEndring,
  har_risikoen: FORHOLDSSVAR.harRisikoen,
  enig_31_3: FORHOLDSSVAR.enigEndringsordre313,
  avslag_endringsordre: FORHOLDSSVAR.avslaarEndringsordre,
  har_ikke_risikoen: FORHOLDSSVAR.harIkkeRisikoen,
  avslag: FORHOLDSSVAR.avslaarForholdet,
};

const ENIG = { tekst: FORHOLDSSVAR.enig };
const AVSLAAR = { tekst: FORHOLDSSVAR.avslaar };
/**
 * Svaret på forholdet i knapperaden (U-4, #3082): «Enig», «Avslår» eller «Frafaller pålegget».
 * Gjør «Enig» svaret til en endringsordre, eller står endringsordren, sier teksten under det.
 */
export const SVARKNAPPEN: Record<
  Forholdstilfelle,
  { tekst: string; merke?: string; lest?: string }
> = {
  frafall: { tekst: FORHOLDSSVAR.frafaller },
  endringsordre: {
    tekst: FORHOLDSSVAR.enig,
    merke: FORHOLDSSVAR.endringsordreMerke,
    lest: FORHOLDSSVAR.enigEndringsordre,
  },
  endringsordren_staar: {
    tekst: FORHOLDSSVAR.enig,
    merke: FORHOLDSSVAR.endringsordrenStaarMerke,
    lest: FORHOLDSSVAR.enigEndringsordrenStaar,
  },
  enig_i_endring: ENIG,
  har_risikoen: ENIG,
  enig_31_3: ENIG,
  avslag_endringsordre: AVSLAAR,
  har_ikke_risikoen: AVSLAAR,
  avslag: AVSLAAR,
};

/** Linjen i hovedlinjene for standpunktet til forholdet, i du-form (U-7). */
export const FORHOLDSLINJEN: Record<Forholdstilfelle, string> = {
  frafall: FORHOLDSSVAR.linjeFrafall,
  endringsordre: FORHOLDSSVAR.linjeEndringsordre,
  endringsordren_staar: FORHOLDSSVAR.linjeEndringsordrenStaar,
  enig_i_endring: FORHOLDSSVAR.linjeEnigIEndring,
  har_risikoen: FORHOLDSSVAR.harRisikoen,
  enig_31_3: FORHOLDSSVAR.linjeEnig313,
  avslag_endringsordre: FORHOLDSSVAR.linjeAvslag,
  har_ikke_risikoen: FORHOLDSSVAR.harIkkeRisikoen,
  avslag: FORHOLDSSVAR.linjeAvslaarForholdet,
};
