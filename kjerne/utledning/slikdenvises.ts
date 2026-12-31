/**
 * Saken slik visningen viser den: det som står, og det som er falt bort, der ikke noe nytt er sendt
 * (GR-U25, KA-U51 designdelen, OV-U144). Ingen regel leser det, og det partene kan gjøre, leses av
 * utledningen selv.
 */

import { GJELDENDE_REGLER, type Regelsett } from '../regler/regelsett.ts';
import { utled } from '../sakstyper/register.ts';
import { erKravspor, type Krav, type Kravspor, type Spor, SPOR } from '../typer.ts';
import {
  bortfalletISporet,
  harInnhold,
  kravetErTrukketForSeg,
  kravetFaltMedInnsigelsen,
  paaberopelsenErTrukket,
} from './bortfallet.ts';
import { betingelsenFraForholdet } from './gjeldende.ts';
import { enighetensVirkning } from './predikater.ts';
import type { Sporutledning, Utledning } from './typer.ts';

/** Saken slik den var da brevet ble laget (MM-U50), eller `null` når dokumentet ikke er i saken. */
export function sakenFoerBrevet(
  u: Utledning,
  dokumentId: string,
  regler: Regelsett = GJELDENDE_REGLER
): Utledning | null {
  const plass = u.journal.findIndex((h) => h.art === 'dokument' && h.dokument.id === dokumentId);
  return plass === -1 ? null : utled(u.journal.slice(0, plass), regler);
}

// GR-U34 punkt 12. Et senere svar på forholdet gjelder ikke krav som har falt bort.
export function forholdetVedVisning(u: Utledning, spor: Kravspor) {
  if (!slikDenVises(u).spor[spor].gjeldendeSvar) return undefined;
  const fall = bortfalletISporet(u, spor);
  const sak = fall ? sakenFoerBrevet(u, fall.dokument)! : u;
  const { forholdsbrev, subsidiaer } = sak.spor[spor];
  return { betingelse: betingelsenFraForholdet(sak, spor), forholdsbrev, grunner: subsidiaer };
}

export const betingelsenVedVisning = (u: Utledning, spor: Kravspor) =>
  forholdetVedVisning(u, spor)?.betingelse;

const VIST = new WeakMap<Utledning, Utledning>();

/** Utledningen med det som er falt bort i sporene der visningen viser det (`visesSomBortfalt`). */
export function slikDenVises(u: Utledning): Utledning {
  let vist = VIST.get(u);
  if (!vist) {
    const spor = { ...u.spor };
    const somBortfalt = SPOR.filter((n) => visesSomBortfalt(u, n));
    for (const n of somBortfalt) spor[n] = medVarslene(u.bortfalt[n], u.spor[n]);
    vist = somBortfalt.length ? { ...u, spor } : u;
    VIST.set(u, vist);
  }
  return vist;
}

/**
 * Kravet som følger opp krav nummer `i` i `krav`. Et nytt krav etter det som er falt bort, begynner en
 * ny rekke (OV-U144 punkt 3), også når det nye er falt bort senere.
 */
export function nesteIRekken(
  { bortfall }: Pick<Utledning, 'bortfall'>,
  krav: readonly Krav[],
  i: number
): Krav | undefined {
  const neste = krav.at(i + 1);
  return neste && bortfall[krav[i].id]?.utsagn === bortfall[neste.id]?.utsagn ? neste : undefined;
}

/** Det som er falt bort, med varslene som står etter et trekk av kravet for seg (KA-U51 punkt 2). */
const medVarslene = (falt: Sporutledning, staar: Sporutledning): Sporutledning => ({
  ...falt,
  varsler: { ...falt.varsler, ...staar.varsler },
  kravpostvarsler: [...falt.kravpostvarsler, ...staar.kravpostvarsler],
  tidligereVarsler: [...falt.tidligereVarsler, ...staar.tidligereVarsler],
  svarPaaVarsler: [...falt.svarPaaVarsler, ...staar.svarPaaVarsler],
  foresporsler: [...falt.foresporsler, ...staar.foresporsler],
});

/**
 * Visningen viser det som er falt bort i sporet: til forholdet er påberopt på nytt, eller til et nytt
 * krav er sendt etter et trekk av kravet i sporet eller en godtatt innsigelse etter punkt 32.2.
 */
export function visesSomBortfalt(u: Utledning, spor: Spor): boolean {
  if (erKravspor(spor) && kravetErTrukketForSeg(u, spor)) return true;
  // Varslene står, så det gjelder også når sporet har et.
  if (erKravspor(spor) && kravetFaltMedInnsigelsen(u, spor)) return true;
  if (harInnhold(u.spor[spor]) || !harInnhold(u.bortfalt[spor])) return false;
  return paaberopelsenErTrukket(u) || u.forholdAvvist;
}

/**
 * Virkningen visningen viser for enigheten i sporet: enigheten om et krav som er falt bort, har ingen
 * virkning (KA-U51 punkt 3, GR-U34 punkt 12).
 */
export const enighetenVises = (
  u: Utledning,
  spor: Spor,
  poster?: readonly string[]
): ReturnType<typeof enighetensVirkning> | 'uten_virkning' =>
  visesSomBortfalt(u, spor)
    ? u.bortfalt[spor].enighet && 'uten_virkning'
    : enighetensVirkning(u, spor, poster);
