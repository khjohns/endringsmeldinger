/** Det som er meddelt i sendte brev, ved spørsmålene i svarskjemaene (VS-U178). */
import { innsigelsesnoekkel } from '#kjerne/innganger/blankett.ts';
import type { Innsigelseshjemmel, Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  endredeVarselstandpunkter,
  tidligereSvar,
  type TidligereSvar,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { partstekstene } from './blanketten';
import {
  brevene,
  brevetMedDatoen,
  svaretGjaldt,
  type Brevet,
  type Brevref,
  type Svargjenstand,
} from './lesing';

export interface SvarISkjemaet extends TidligereSvar {
  brev: Brevref;
  varsler: readonly (TidligereSvar['varsler'][number] & { brev: Brevref | null })[];
  varselbrev: readonly Brevref[];
  begrunnelsesbrev?: readonly Brevref[];
  /** Kravet, påberopelsen eller varselet svaret gjaldt, og brevet det står i. */
  gjaldt: Svargjenstand;
  /** Byggherrens begrunnelse i brevet. `forPosten` når feltet gjaldt hele kravposten. */
  begrunnelse: { tekst: string; forPosten: boolean } | null;
}

/** Feltet «Vis til» setter inn i (VS-U180). */
export interface Begrunnelsesfeltet {
  id: string;
  tekst: string;
  skriv: (tekst: string) => void;
}

/** Begrunnelsen byggherren skrev ved standpunktet, lest av det sendte brevet (MM-U50). */
function begrunnelsen(brev: Brevet, { svar, standpunkt, poster, postnavn }: TidligereSvar) {
  const tekster = (brev.avsnitt ?? []).filter((a) => a.gjelder === svar.id).flatMap(partstekstene);
  const med = (noekkel: string) =>
    tekster
      .filter((t) => t.noekkel === noekkel)
      .flatMap((t) => t.tekst.trim() || [])
      .join('\n\n');
  if (!postnavn) {
    const tekst = med(standpunkt.art === 'spesifisering' ? standpunkt.art : standpunkt.hjemmel);
    return tekst ? { tekst, forPosten: false } : null;
  }
  const egen = med(innsigelsesnoekkel(poster[0]!, standpunkt.hjemmel));
  const tekst = egen || med(poster[0]!);
  return tekst ? { tekst, forPosten: !egen } : null;
}

export function svarISkjemaet(u: Utledning): SvarISkjemaet[] {
  const tidligere = tidligereSvar(u);
  if (!tidligere.length) return [];
  const alle = new Map(brevene(u).map((b) => [b.id, b]));
  return tidligere.map((x) => {
    const brev = alle.get(x.dokument)!;
    // Et varsel i et dokument har datoen det hadde da byggherren svarte (MM-U50).
    const varsler = x.varsler.map((v) => {
      const b = v.dokument ? alle.get(v.dokument) : undefined;
      return { ...v, brev: b && v.sendt ? brevetMedDatoen(b, v.sendt) : (b ?? null) };
    });
    return {
      ...x,
      brev,
      gjaldt: svaretGjaldt(u, x),
      begrunnelse: begrunnelsen(brev, x),
      begrunnelsesbrev: x.begrunnelser?.flatMap((id) => alle.get(u.elementer[id]!.hendelse) ?? []),
      varsler,
      varselbrev: varsler.flatMap((v) => v.brev ?? []),
    };
  });
}

/** Svarene i sporet før svaret i brevet `dokument`, eller alle når kravet ikke er besvart. */
export function svareneFoer(u: Utledning, spor: Spor, dokument: string | null): SvarISkjemaet[] {
  const plass = (id: string) =>
    u.journal.findIndex((h) => h.art === 'dokument' && h.dokument.id === id);
  const naa = dokument === null ? Infinity : plass(dokument);
  return svarISkjemaet(u).filter((x) => x.svar.spor === spor && plass(x.dokument) < naa);
}

/** Et standpunkt om et varsel i en liste, med kravposten når det gjelder én. */
export interface Varselstandpunktet {
  hjemmel: Innsigelseshjemmel;
  post?: string;
}

/**
 * Hvert tidligere svar står ved standpunktet etter samme bestemmelse og for samme kravpost.
 * `resten` er svarene uten et slikt standpunkt, samlet etter bestemmelsen, så ingen blir borte.
 */
export function fordelSvarene(
  standpunktene: readonly (Varselstandpunktet | undefined)[],
  svar: readonly SvarISkjemaet[]
): { ved: SvarISkjemaet[][]; resten: SvarISkjemaet[][] } {
  const ved: SvarISkjemaet[][] = standpunktene.map(() => []);
  const resten = new Map<string, SvarISkjemaet[]>();
  for (const x of svar) {
    const { hjemmel } = x.standpunkt;
    const i = standpunktene.findIndex(
      (s) =>
        s?.hjemmel === hjemmel &&
        (s.post === undefined || (x.postnavn !== undefined && x.poster.includes(s.post)))
    );
    if (i >= 0) ved[i]!.push(x);
    else resten.set(hjemmel, [...(resten.get(hjemmel) ?? []), x]);
  }
  return { ved, resten: [...resten.values()] };
}

/**
 * Setningen satt inn én gang. Står `motsatt`, varianten fra før svaret ble endret, uendret i teksten,
 * byttes den ut. En setning byggherren har skrevet om, røres ikke.
 */
export function medSetningen(tekst: string, setning: string, motsatt?: string) {
  if (tekst.includes(setning)) return tekst;
  if (motsatt && tekst.includes(motsatt)) return tekst.replace(motsatt, () => setning);
  const foer = tekst.trimEnd();
  return foer ? `${foer} ${setning}` : setning;
}

/** Også svar om et annet varsel eller krav hører til spørsmålet etter samme bestemmelse. */
export const svarEtter = (svar: readonly SvarISkjemaet[], hjemmel: Innsigelseshjemmel | null) =>
  svar.filter((x) => x.standpunkt.hjemmel === hjemmel);

/** Spørsmål som ikke fylles ut fra forrige svar. Kjernen avgjør hvilke som er endret. */
export const varsleneSomVelgesPaaNytt = (u: Utledning, spor: Spor, dokument: string): Set<string> =>
  new Set(
    endredeVarselstandpunkter(u, spor, dokument).map(({ hjemmel, post }) =>
      post === null ? hjemmel : hjemmel === '34.1.3' ? `34.1.3:${post}` : post
    )
  );

/** Et valg i utkastet gjelder samme varsel og de samme meddelte svarene (`foelgVarselspoersmaalet`). */
export function innsigelsespoersmaalet(
  varsel: string | undefined,
  svar: readonly TidligereSvar[]
): string {
  return `${varsel} ${svar.length ? JSON.stringify(svar.map((x) => [x.dokument, x.standpunkt.id])) : 'i tide'}`;
}
