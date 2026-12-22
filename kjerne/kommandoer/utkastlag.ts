/**
 * Lagene i svarutkastet slik brevet regner dem, felles for sporene med lag i utkastet (#1400,
 * #1778, M-8 i BF-20). Står for seg selv så `kommandoer/lag.ts` kan slå opp i sporene uten at
 * sporene importerer den tilbake.
 */

import { rettidighetenStaarIBrevet } from '../frosset/brevtekst.ts';
import { etikett } from '../frosset/ordlyd.ts';
import { innsigelserLestMedILagene, laget, type Svarinnhold } from '../frosset/byggeklosser.ts';
import { innsigelserSvaretLesesMed, virkninger } from '../frosset/standpunkt.ts';

import { UgyldigVurdering } from '../regler/feil.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { grunnerFraForholdet } from '../spor/forhold/frysing.ts';
import { innsigelseneFoer, innsigelseneISporene } from '../utledning/innsigelser.ts';
import type { SpoersmaalIUtkastet } from '../spor/poster/kommando.ts';
import type { Svarutkast } from './kommando.ts';
import {
  avvis,
  type Avvisning,
  type Krav,
  type Standpunkt,
  type Standpunktsvirkning,
  type Virkning,
} from '../typer.ts';
import { kravversjonenPaaDagen, svaretPaaForholdetPaaDagen } from '../utledning/gjeldende.ts';
import type { SakenPaaDagen } from '../utledning/rettingen.ts';

/**
 * Lagene i svarutkastet i et spor, regnet som brevet regner dem (OV-U32, OV-U33, S1-A i #1400).
 * Grunnene fra svaret på forholdet står foran sporet, og `virkning`, `lag` og `etikett` for hvert
 * standpunkt er flyttet ned med dem. Svaret på forholdet og påberopelsen er de som gjaldt dagen
 * svaret ble sendt, som når svaret
 * fryses og kontrolleres (#2057, #2011). Svaret leses med innsigelsene fra svarene før som det
 * ikke sier noe om, som når det fryses (VS-U81, VS-U119), mot kravversjonen `krav` svaret gjelder.
 */
export function lageneIUtkastet(
  svar: Svarinnhold,
  krav: Krav,
  p: SakenPaaDagen,
  regler: Regelsett
) {
  const g = svaretPaaForholdetPaaDagen(p);
  const grunner = g ? grunnerFraForholdet(g, g.beslutningsgrunnlag) : [];
  const paaberopelse = kravversjonenPaaDagen(p, 'forhold');
  // VS-U119: et svar lagt til (`p.dag`) leses også med innsigelsen mot varselet for hele kravet.
  const staar = innsigelserSvaretLesesMed(
    svar,
    krav,
    innsigelseneFoer(p, svar.spor, krav.id),
    p.dag === null ? null : { paaberopelse, regler }
  );
  const virket: Standpunktsvirkning[] = virkninger(
    svar,
    paaberopelse,
    regler,
    grunner.length,
    staar
  );
  const virkning = virket.map(
    ({ virkning: vi }): Virkning => (typeof vi === 'number' ? vi + grunner.length : vi)
  );
  const lag = virkning.map((vi) => laget(vi));
  const flereLag = lag.some((l) => l !== null && l > 1);
  return {
    grunner,
    virkning,
    lag,
    etikett: lag.map((l) => (l !== null && flereLag ? etikett(l) : null)),
    iBrevet: iBrevet(svar, p, krav.id),
    // VS-U119, VS-U120: innsigelsene mot varslene svaret leses med, i laget de står i.
    lestMed: innsigelserLestMedILagene(virket, staar, svar.standpunkter).map((x) => ({
      hjemmel: x.hjemmel,
      lag: x.lag + grunner.length,
    })),
  };
}

/**
 * For hvert standpunkt i svarutkastet: `false` når det er et standpunkt om at varselet eller kravet
 * om antall dager kom i tide, som ikke står i brevet fordi byggherren ikke har påberopt at det kom
 * for sent før (VS-U108), med innsigelsene fra svarene før lest som når svaret skrives (#2736).
 * Andre standpunkter er `true`; funksjonen avgjør ikke andre utelatelser i brevteksten, som beløpet
 * etter KA-U72.
 */
export function iBrevet(
  svar: Pick<Svarinnhold, 'spor' | 'standpunkter'>,
  p: SakenPaaDagen,
  svaretGjelder?: string
): boolean[] {
  const innsigelser = innsigelseneISporene(
    p,
    svaretGjelder === undefined ? [] : [{ spor: svar.spor, gjelder: svaretGjelder }]
  );
  return svar.standpunkter.map(
    (s) =>
      (s.art !== 'rettidighet' && s.art !== 'spesifisering') ||
      rettidighetenStaarIBrevet(s, svar.spor, innsigelser)
  );
}

/**
 * Kravversjonen svarutkastet gjelder: det gjeldende kravet for et svar fra løsningen, og for et svar
 * lagt til kravversjonen i `gjelder`, som kontrollen av svaret leser (OV-U98, D-7 i BF-49).
 */
export function kravetUtkastetGjelder(
  { saken, dag }: SakenPaaDagen,
  utkast: Pick<Svarutkast, 'spor' | 'gjelder'>
): Krav {
  const sporet = saken.spor[utkast.spor];
  const krav =
    dag === null ? sporet.gjeldendeKrav : sporet.krav.find((k) => k.id === utkast.gjelder);
  if (!krav) throw new Error(`Svarutkastet gjelder ikke en kravversjon i ${utkast.spor}.`);
  return krav;
}

/**
 * Forutsetningene for hvert standpunkt i skjemaets form (OV-U32): grunnene fra forholdet, det
 * innsigelsene svaret leses med i et tidligere lag rammer det med (`lestMed`, VS-U119), alle
 * standpunktene eller de `rammer` gir (VS-U120), og det
 * hvert standpunkt i et tidligere lag rammer standpunktet med, etter sporets `rammer`. Brevet har
 * bare laget rett foran (`svarlagene.ts` i visningen). Et standpunkt uten lag har ingen.
 */
export function forutsetningene<F>(
  standpunkter: readonly Standpunkt[],
  lag: readonly (number | null)[],
  grunner: readonly F[],
  rammer: (s: Standpunkt, t: Standpunkt) => F | null,
  lestMed: readonly {
    lag: number;
    forutsetning: F;
    rammer?: (t: Standpunkt) => boolean;
  }[] = []
): F[][] {
  return standpunkter.map((t, i) => {
    const l = lag[i]!;
    if (l === null) return [];
    return [
      ...grunner,
      ...lestMed.flatMap((x) => (x.lag < l && (!x.rammer || x.rammer(t)) ? [x.forutsetning] : [])),
      ...standpunkter.flatMap((s, j) => {
        const lj = lag[j]!;
        const f = lj !== null && lj < l ? rammer(s, t) : null;
        return f === null ? [] : [f];
      }),
    ];
  });
}

/**
 * Feltene kontrollen `kontroller` avviser med `UgyldigVurdering`, med grunnen, eller ingen når
 * den godtar svaret. Lagene i et svarutkast leser `ugyldig` av de samme kontrollene som svaret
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
