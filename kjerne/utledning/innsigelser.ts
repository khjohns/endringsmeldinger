/** VS-U178 og MM-U60 punkt 7. Bare det som er meddelt i sendte brev. */
import { standpunktsfelt } from '../format/blanketten.ts';
import { dokumenterI, registrertDato } from '../format/leser.ts';
import {
  erStandpunktTilVarsel,
  type Innsigelseshjemmel,
  type Krav,
  type Kravpost,
  type Svar,
  type Standpunkt,
  type Svarhenvisning,
} from '../typer.ts';
import { beggeDelene } from './bortfallet.ts';
import { svareneTil } from './foresporsler.ts';
import {
  betegnelsen,
  innholdIFristen,
  rammerFristen,
  utregningIFristen,
} from '../spor/frist/format.ts';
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
  /** Frister som den uttrykkelige innsigelsen ikke gjaldt. */
  unntatteFrister?: readonly string[];
  /** TEs egne begrunnelser etter 33.6.2 annet ledd, én gang per svar. */
  begrunnelser?: readonly string[];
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
  const krav = new Map<string, Krav>();
  for (const d of dokumenterI(u.journal)) {
    for (const k of d.krav) krav.set(k.id, k);
    if (d.avsender !== 'BH' || !d.svar.length) continue;
    const iBrevet: TidligereSvar[] = [];
    for (const svar of d.svar) {
      const varsler = u.varsleneVedSvaret[svar.id] ?? [];
      const grunnlag = krav.get(svar.gjelder);
      const alle = grunnlag?.spor === 'vederlag' ? kravposterI(grunnlag) : [];
      for (const p of svar.standpunkter) {
        if (!(erStandpunktTilVarsel(p) || p.art === 'ikke_svar')) continue;
        const post = alle.find((x) => x.id === p.gjelder);
        if (p.art !== 'ikke_svar' && p.iTide) {
          // Et ja i skjemaet kan ha vært taust da brevet ble sendt (MM-U60 punkt 7).
          const punkt = p.art === 'spesifisering' ? 'spesifisering' : p.hjemmel;
          const felt = standpunktsfelt(d, svar.id, punkt, post?.betegnelse);
          if (
            felt === 0 ||
            (felt === undefined &&
              !meddeles(p, tidligere, svar.spor === 'vederlag' && svaretGjelderEtVarsel(svar)))
          )
            continue;
        }
        const hoved = p.hjemmel === '34.1.2' && !svaretGjelderEtVarsel(svar);
        const unntatt =
          hoved && !p.iTide ? alle.filter((x) => utenInnsigelseMotPosten(svar, x)) : [];
        const unntatteFrister =
          grunnlag?.spor === 'frist' && p.art !== 'ikke_svar' && !p.iTide
            ? (utregningIFristen(svar.utregning).frister ?? []).flatMap((rad) => {
                if (rammerFristen(rad, p)) return [];
                const frist = innholdIFristen(grunnlag).frister.find((x) => x.id === rad.gjelder);
                return frist ? [betegnelsen(frist)] : [];
              })
            : [];
        const begrunnelser =
          p.art === 'ikke_svar'
            ? [
                ...svareneTil(
                  beggeDelene(u, 'frist').flatMap((del) => del.foresporsler),
                  p.foresporsler
                ),
              ].filter((id) => id !== null)
            : [];
        iBrevet.push({
          ...(unntatteFrister.length && { unntatteFrister }),
          ...(begrunnelser.length && { begrunnelser }),
          poster: hoved
            ? alle.filter((x) => !unntatt.includes(x)).map((x) => x.betegnelse)
            : post
              ? [post.betegnelse]
              : [],
          ...(post && { postnavn: post.betegnelse + ' ' + post.beskrivelse }),
          utenInnsigelse:
            unntatt.length && (standpunktsfelt(d, svar.id, '34.1.2') ?? 0) > 1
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
      if (!valg)
        feil.push({
          hendelse: d.id,
          grunn: 'Ugyldig henvisning til et tidligere svar, innlegg eller dokumentpunkt.',
        });
    }
  return feil;
}
