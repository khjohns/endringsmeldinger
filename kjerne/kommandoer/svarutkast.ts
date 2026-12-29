import { rettidighetenStaarIBrevet } from '../frosset/brevtekst.ts';
import type { Svarinnhold } from '../frosset/byggeklosser.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { innsigelseneISporene } from '../utledning/innsigelser.ts';
import type { SpoersmaalIUtkastet } from '../spor/poster/kommando.ts';
import type { Svarutkast } from './kommando.ts';
import { avvis, type Avvisning, type Krav } from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';

/**
 * For hvert standpunkt i svarutkastet: `false` når det er et standpunkt om at varselet eller kravet
 * om antall dager kom i tide, som ikke står i brevet fordi byggherren ikke har påberopt at det kom
 * for sent før (VS-U108), med innsigelsene fra svarene før lest som når svaret skrives (#2736).
 * Andre standpunkter er `true`; funksjonen avgjør ikke andre utelatelser i brevteksten, som beløpet
 * etter KA-U72.
 */
export function iBrevet(
  svar: Pick<Svarinnhold, 'spor' | 'standpunkter'>,
  p: Utledning,
  svaretGjelder?: string
): boolean[] {
  const innsigelser = innsigelseneISporene(
    p,
    svaretGjelder === undefined
      ? []
      : [{ spor: svar.spor, gjelder: svaretGjelder, standpunkter: svar.standpunkter }]
  );
  return svar.standpunkter.map(
    (s) =>
      (s.art !== 'rettidighet' && s.art !== 'spesifisering') ||
      rettidighetenStaarIBrevet(s, svar.spor, innsigelser)
  );
}

/** Kravversjonen svarutkastet gjelder: det gjeldende kravet i sporet. */
export function kravetUtkastetGjelder(u: Utledning, utkast: Pick<Svarutkast, 'spor'>): Krav {
  const krav = u.spor[utkast.spor].gjeldendeKrav;
  if (!krav) throw new Error(`Svarutkastet gjelder ikke en kravversjon i ${utkast.spor}.`);
  return krav;
}

/**
 * Feltene kontrollen `kontroller` avviser med `UgyldigVurdering`, med grunnen, eller ingen når
 * den godtar svaret. Utkastet leser `ugyldig` av de samme kontrollene som svaret
 * når det sendes (#2156).
 */
export function avvisteFelt(kontroller: () => unknown): Record<string, string> {
  try {
    kontroller();
    return {};
  } catch (e) {
    if (!(e instanceof UgyldigVurdering)) throw e;
    return e.feil;
  }
}

/** Avvisningen av vurderingene med feltene `feil` (`avvisteFelt`), eller `null` uten feil. */
export function avvisteVurderinger(feil: Record<string, string>): Avvisning | null {
  const grunner = Object.entries(feil).map(([felt, grunn]) => `${felt}: ${grunn}`);
  return grunner.length
    ? avvis('UGYLDIG_VURDERING', `Vurderingene kan ikke godtas: ${grunner.join('; ')}.`)
    : null;
}

/**
 * Spørsmålene i `liste` som ikke står i `unntatt` med samme felt og post eller frist, hvert én
 * gang.
 */
export const utenom = <S extends string>(
  liste: SpoersmaalIUtkastet<S>[],
  unntatt: SpoersmaalIUtkastet<S>[]
): SpoersmaalIUtkastet<S>[] =>
  liste.filter((x, i) => {
    const samme = (y: SpoersmaalIUtkastet<S>) =>
      y.spoersmaal === x.spoersmaal && y.gjelder === x.gjelder;
    return !unntatt.some(samme) && liste.findIndex(samme) === i;
  });
