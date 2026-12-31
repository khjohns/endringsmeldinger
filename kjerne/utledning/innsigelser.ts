/** VS-U178 og MM-U60 punkt 7. Bare det som er meddelt i sendte brev. */
import { henvisningene } from '../format/blanketten.ts';
import { dokumenterI, registrertDato } from '../format/leser.ts';
import {
  erStandpunktTilVarsel,
  type Innsigelseshjemmel,
  type Kravpost,
  type Svar,
  type Standpunkt,
  type Svarhenvisning,
} from '../typer.ts';
import { kravposterI, svaretGjelderEtVarsel } from '../spor/vederlag/format.ts';
import type { Utledning, VarseletVedSvaret } from './typer.ts';

type Rettidighet = Extract<Standpunkt, { art: 'rettidighet' }>;
export const utenforInnsigelsen = (s: Rettidighet, varsel: string): boolean =>
  !!s.motVarslene?.length && !s.motVarslene.includes(varsel);

export interface TidligereSvar {
  dokument: string;
  dato: string;
  svar: Svar;
  standpunkt: Extract<Standpunkt, { art: 'rettidighet' | 'spesifisering' | 'ikke_svar' }>;
  varsler: readonly VarseletVedSvaret[];
  /** Omfanget i den besvarte kravversjonen, også når den senere er trukket. */
  poster: readonly string[];
  postnavn?: string;
  utenInnsigelse: readonly string[];
}

export function harHattInnsigelse(
  svar: readonly TidligereSvar[],
  hjemmel: Innsigelseshjemmel
): boolean {
  return svar.some(
    ({ standpunkt: p }) => p.hjemmel === hjemmel && (p.art === 'ikke_svar' || !p.iTide)
  );
}

/** Også brevets og utkastets regel. Et internt ja uten tidligere protest er taust. */
export function meddeles(p: Standpunkt, svar: readonly TidligereSvar[], forSeg = false) {
  return (
    !erStandpunktTilVarsel(p) ||
    !p.iTide ||
    (forSeg && p.hjemmel === '34.3.3') ||
    harHattInnsigelse(svar, p.hjemmel)
  );
}

/** VS-U146 punkt 15. Ved delvis protest etter 34.1.2 er noen poster uttrykkelig unntatt. */
export function utenInnsigelseMotPosten(svar: Svar, post: Kravpost) {
  return svar.standpunkter.some(
    (y) => y.art === 'beloep' && y.gjelder === post.id && y.hvisForSent === 'gjelder_ikke'
  );
}

export function tidligereSvar(u: Utledning): TidligereSvar[] {
  const tidligere: TidligereSvar[] = [];
  const krav = new Map<string, readonly Kravpost[]>();
  for (const d of dokumenterI(u.journal)) {
    for (const k of d.krav) if (k.spor === 'vederlag') krav.set(k.id, kravposterI(k));
    if (d.avsender !== 'BH' || !d.svar.length) continue;
    const iBrevet: TidligereSvar[] = [];
    for (const svar of d.svar) {
      const varsler = u.varsleneVedSvaret[svar.id] ?? [];
      for (const p of svar.standpunkter) {
        if (
          !(erStandpunktTilVarsel(p) || p.art === 'ikke_svar') ||
          !meddeles(p, tidligere, svar.spor === 'vederlag' && svaretGjelderEtVarsel(svar))
        )
          continue;
        const alle = krav.get(svar.gjelder) ?? [];
        const post = alle.find((x) => x.id === p.gjelder);
        const hoved = p.hjemmel === '34.1.2' && !svaretGjelderEtVarsel(svar);
        const unntatt =
          hoved && !p.iTide ? alle.filter((x) => utenInnsigelseMotPosten(svar, x)) : [];
        iBrevet.push({
          poster: hoved
            ? alle.filter((x) => !unntatt.includes(x)).map((x) => x.betegnelse)
            : post
              ? [post.betegnelse]
              : [],
          ...(post && { postnavn: post.betegnelse + ' ' + post.beskrivelse }),
          utenInnsigelse:
            unntatt.length && harHattInnsigelse(tidligere, '34.1.2')
              ? unntatt.map((x) => x.betegnelse)
              : [],
          dokument: d.id,
          dato: registrertDato(d),
          svar,
          // Uten et særskilt valg er innsigelsen at varselet kom for sent (VS-U146 punkt 14).
          standpunkt:
            p.art === 'rettidighet' && !p.iTide && !p.mener ? { ...p, mener: 'for_sent' } : p,
          varsler: varsler.filter(
            (v) =>
              v.hjemmel === p.hjemmel &&
              (!v.post || v.post === p.gjelder) &&
              (p.art !== 'rettidighet' || !utenforInnsigelsen(p, v.varselId ?? v.varsel))
          ),
        });
      }
    }
    tidligere.push(...iBrevet);
  }
  return tidligere;
}

export interface ValgtHenvisning extends Svarhenvisning {
  svarId: string;
  dato: string;
  registrert?: string;
  punkt?: number;
  tidligere?: TidligereSvar;
}

/** En senere retting gjelder for neste svar, også når det allerede er lagt fram. */
export function henvisningenErRettet(u: Utledning, valg: Svarhenvisning, foer = Infinity): boolean {
  const rettet = u.dokumentene.find((x) => x.id === valg.hendelse)?.rettetAv;
  return !!rettet && u.journal.some((h) => h.id === rettet && h.versjon < foer);
}

/** Samme kontroll når brevet skrives og leses. Versjonen avgrenser også to brev samme dag. */
export function kildeneTilSvaret(
  u: Utledning,
  tidligere: readonly TidligereSvar[],
  svar: Svar,
  dato: string
): ValgtHenvisning[] | null {
  const kilder: ValgtHenvisning[] = [];
  if (!svar.henvisninger) return kilder;
  const grense = u.journal.find((h) => h.id === svar.dokument)?.versjon ?? Infinity;
  for (const valg of svar.henvisninger) {
    const { hendelse, element, hjemmel } = valg;
    const h = u.journal.find((x) => x.id === hendelse);
    if (
      !h ||
      h.versjon >= grense ||
      kilder.some((k) => k.hendelse === hendelse && k.element === element && k.hjemmel === hjemmel)
    )
      return null;
    if (
      !svar.standpunkter.some(
        (p) =>
          (erStandpunktTilVarsel(p) || p.art === 'ikke_svar') &&
          p.hjemmel === hjemmel &&
          (p.art === 'ikke_svar' || !p.iTide)
      )
    )
      return null;
    const kilde = { ...valg, svarId: svar.id };
    if (h.art === 'lagt_til') {
      const d = h.lagtTil;
      const nr = d.innhold.findIndex((x) => x.id === element);
      const punkt = d.innhold[nr];
      if (
        !punkt ||
        (punkt.art !== 'svar' && punkt.art !== 'annet') ||
        punkt.avsender !== 'BH' ||
        (punkt.spor && punkt.spor !== svar.spor) ||
        (punkt.hjemmel && punkt.hjemmel !== hjemmel) ||
        henvisningenErRettet(u, valg, grense) ||
        d.sendt > dato
      )
        return null;
      kilder.push({
        ...kilde,
        dato: d.sendt,
        registrert: registrertDato(d),
        punkt: d.innhold.length > 1 ? nr + 1 : undefined,
      });
    } else {
      if (h.art !== 'dokument' || h.dokument.avsender !== 'BH' || registrertDato(h.dokument) > dato)
        return null;
      const sagt = tidligere.find(
        (x) =>
          x.dokument === hendelse &&
          x.standpunkt.id === element &&
          x.standpunkt.hjemmel === hjemmel &&
          x.svar.spor === svar.spor
      );
      if (!sagt && !h.dokument.utsagn.some((x) => x.art === 'innlegg' && x.id === element))
        return null;
      kilder.push({ ...kilde, dato: registrertDato(h.dokument), tidligere: sagt });
    }
  }
  return kilder;
}

export function ugyldigeSvarhenvisninger(u: Utledning) {
  const feil: { hendelse: string; grunn: string }[] = [];
  let tidligere: TidligereSvar[] | undefined;
  for (const d of dokumenterI(u.journal))
    for (const s of d.svar) {
      if (!s.henvisninger) continue;
      const valg = kildeneTilSvaret(u, (tidligere ??= tidligereSvar(u)), s, registrertDato(d));
      // Ved skriving utledes svaret før det har fått brevtekst. Etter sending skal
      // også et ellers gyldig valg vise til samme punkt som står i brevet (MM-U50).
      const skrevet = d.brevtekst && henvisningene(d.brevtekst);
      if (
        !valg ||
        (skrevet &&
          valg.some(
            (x) =>
              !skrevet.some(
                ({ kilde }) => kilde.dokument === x.hendelse && kilde.element === x.element
              )
          ))
      )
        feil.push({
          hendelse: d.id,
          grunn: 'Ugyldig henvisning til et tidligere svar, innlegg eller dokumentpunkt.',
        });
    }
  return feil;
}
