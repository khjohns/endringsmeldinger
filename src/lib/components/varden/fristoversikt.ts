// BF-45. Kravet, vilkårene for hver frist og begrunnelsen i det sendte brevet.
import { sakensKode } from '#kjerne/format/brevet.ts';
import { datoVedFristkrav } from '#lib/kjernesak/fristsvar.ts';
import { betegnelsen, innholdIFristen, utregningIFristen } from '#kjerne/spor/frist/format.ts';
import type { Fristinnsigelse, Fristrad, Krav } from '#kjerne/typer.ts';
import { alleKravene, slikDenVises } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Fristdato } from '#lib/kjernesak/brevtekst.ts';
import { partstekstene } from './blanketten';
import {
  medForbehold,
  meddeltISaken,
  standpunktene,
  svaretPaaGjeldende,
  type Brevet,
  type Fristtabellen,
} from './lesing';
import { TIDSLINJE } from './tekster';
import type { Fristlinje } from './varsellinjene';
import { varselbrevVedSvaret, type Standpunktliste } from './svarvilkaar';

export type Dagene = Pick<Fristrad, 'innsigelser' | 'alternativer'>;

export interface Fristen {
  id: string;
  nummer: string | null;
  navn: string;
  /** Fristen i fristtabellen, eller `null` når den ikke er registrert (KA-U79). */
  fristId: number | null;
  krevd: number;
  dager: Dagene | null;
  gjelderIkke: readonly Fristinnsigelse[];
  avslag: { begrunnelse: string | null } | null;
}

export interface KravetOgSvaretIFristen {
  kravbrev: Brevet;
  svarbrev: Brevet | null;
  frister: Fristen[];
  felles: Standpunktliste;
  forbehold: boolean;
}

/**
 * Kravet som gjelder i fristen og byggherrens svar på det, eller `null` uten krav. `alle` er brevene i
 * saken (`brevene(u)`).
 */
export function kravetOgSvaretIFristen(
  u: Utledning,
  alle: Brevet[]
): KravetOgSvaretIFristen | null {
  const s = slikDenVises(u).spor.frist;
  const krav = s.gjeldendeKrav;
  if (!krav) return null;
  const brev = (id: string) => alle.find((b) => b.id === id) ?? null;
  const kravbrev = brev(krav.dokument);
  if (!kravbrev) return null;
  const svar = svaretPaaGjeldende(u, 'frist');
  const svarbrev = svar ? brev(svar.dokument) : null;
  const rader = new Map(
    svar ? utregningIFristen(svar.utregning).frister.map((r) => [r.gjelder, r]) : []
  );
  const unntak = new Map<string, Fristinnsigelse[]>();
  const felles: Standpunktliste = { grunner: [], standpunkter: [] };
  if (svar) {
    const { meddelt, perId } = meddeltISaken(u);
    for (const l of standpunktene(svar, u)) {
      if ('standpunkt' in l && !meddelt(l.standpunkt)) continue;
      if ('grunn' in l) {
        const b = brev(l.brev.id);
        if (b) felles.grunner.push({ grunn: l.grunn, brev: b });
      } else if (l.standpunkt.art === 'dager') {
        if (l.standpunkt.gjelderIkke) unntak.set(l.standpunkt.gjelder, l.standpunkt.gjelderIkke);
      } else {
        const p = l.standpunkt;
        felles.standpunkter.push({
          standpunkt: p,
          brev: varselbrevVedSvaret(u, perId.get(p.id), alle),
          vilkaar: l.vilkaar && { vilkaar: l.vilkaar, heller: false },
        });
      }
    }
  }
  // Byggherrens begrunnelse har punktet som nøkkel, og punktet for dagene i en frist er fristen
  // (KA-U46, `temaer` i `kjerne/spor/frist/tekst.ts`).
  const begrunnelse = (frist: string) =>
    (svarbrev?.avsnitt ?? [])
      .flatMap(partstekstene)
      .filter((t) => t.noekkel === frist)
      .flatMap((t) => t.tekst.trim() || [])
      .join('\n\n') || null;
  return {
    kravbrev,
    svarbrev,
    felles,
    frister: innholdIFristen(krav).frister.map((f) => {
      const rad = rader.get(f.id);
      return {
        id: f.id,
        nummer: f.nummer ?? null,
        navn: f.navn,
        fristId: f.frist_id ?? null,
        krevd: f.dager,
        gjelderIkke: unntak.get(f.id) ?? [],
        dager: rad ? { innsigelser: rad.innsigelser, alternativer: rad.alternativer } : null,
        avslag:
          (rad?.subsidiaert_resultat ?? rad?.resultat) === 'avslaatt'
            ? { begrunnelse: begrunnelse(f.id) }
            : null,
      };
    }),
    forbehold: !!svar && !!svarbrev && medForbehold(u, svar, svarbrev),
  };
}

/** Dagene en sendt endringsordre i samme kontrakt forlenger fristen med (EO-U77 punkt 1). */
export type Forlengelsen = Pick<
  NonNullable<Fristdato['forlengelser']>[number],
  'sakId' | 'sakskode' | 'dager'
>;

/** Dager i en annen sak som ikke er med i datoen, med grunnen (EO-U77 punkt 2). */
export type DagerUtenforDatoen = NonNullable<Fristdato['utenforDatoen']>[number];

/** Saken dagene står i, med koden, eller ID-en før saken har fått en kode. */
export const sakensNavn = (f: Pick<Forlengelsen, 'sakId' | 'sakskode'>): string =>
  f.sakskode ? sakensKode(f.sakskode) : f.sakId;

/** Én linje per endringsordre, med dagene i postene samlet. */
const perEndringsordre = (poster: readonly Forlengelsen[]): Forlengelsen[] => [
  ...poster
    .reduce((m, { sakId, sakskode, dager }) => {
      const foer = m.get(sakId)?.dager ?? 0;
      return m.set(sakId, { sakId, sakskode, dager: foer + dager });
    }, new Map<string, Forlengelsen>())
    .values(),
];

/** Gjeldende frist for en frist i fristtabellen (D-9, KA-U77). */
export type GjeldendeFrist =
  | {
      art: 'kjent';
      dato: string;
      iKontrakten: string;
      forlengelser: readonly Forlengelsen[];
      utenfor: readonly DagerUtenforDatoen[];
    }
  /** En sak kjernen ikke forstår, kan ha forlenget fristen (MM-U2). */
  | { art: 'ukjent'; iKontrakten: string; utenfor: readonly DagerUtenforDatoen[] }
  /** Fristen er ikke registrert, eller fristtabellen kunne ikke hentes. */
  | null;

/**
 * Gjeldende frist: datoen i kontrakten med dagene i de sendte endringsordrene, og dagene som ikke er
 * med i den, uten saken siden viser (EO-U77, KA-U77, HF-U5). De står i fristtabellen fra lesepunktet (`fristdatoer` i `src/lib/kjernesak/kontekst.svelte.ts`).
 */
export function gjeldendeFrist(fristId: number | null, { datoer }: Fristtabellen): GjeldendeFrist {
  const d = fristId === null ? undefined : datoer.find((x) => x.fristId === fristId);
  if (!d) return null;
  const utenfor = d.utenforDatoenIAndreSaker;
  if (d.gjeldende === null) return { art: 'ukjent', iKontrakten: d.dato, utenfor };
  return {
    art: 'kjent',
    dato: d.gjeldende,
    iKontrakten: d.dato,
    forlengelser: perEndringsordre(d.forlengelserIAndreSaker),
    utenfor,
  };
}

/** Det største antallet dager i kravet og svaret, som skalaen er felles for (U-2). */
export const stoerstAntall = (k: KravetOgSvaretIFristen): number =>
  Math.max(
    0,
    ...k.frister.flatMap((f) => [f.krevd, ...(f.dager?.alternativer.map((l) => l.dager) ?? [])])
  );

/** Dagene i hvert krav i fristen, etter brevet med kravet, i rekkefølgen i brevet (U-12). */
export function kravdagene(
  u: Utledning
): Map<string, { nummer: string | null; navn: string; dager: number }[]> {
  return new Map(
    alleKravene(u, 'frist').map((k) => [
      k.dokument,
      innholdIFristen(k).frister.map((f) => ({
        nummer: f.nummer ?? null,
        navn: f.navn,
        dager: f.dager,
      })),
    ])
  );
}

/**
 * U-14: fristene i kravet i byggherrens skjema, med fristen som gjelder som dato og det som er krevd
 * under. En frist som ikke er registrert, eller der fristen som gjelder er ukjent, står ikke.
 */
export const fristlinjeneIKravet = (
  krav: Krav,
  tabell: Fristtabellen,
  u: Pick<Utledning, 'bestridelsen' | 'bortfalt' | 'spor'>
): Fristlinje[] =>
  innholdIFristen(krav).frister.flatMap((f) => {
    const d = tabell.datoer.find((d) => d.fristId === f.frist_id);
    if (!d?.gjeldende) return [];
    const ny = datoVedFristkrav(d, u, f.dager);
    return ny?.nyDato
      ? [
          {
            noekkel: f.id,
            naar: d.gjeldende,
            hva: betegnelsen(f),
            kilde: TIDSLINJE.krevdForlenget(f.dager, ny.nyDato, ny.erstatter),
            krevd: false,
          },
        ]
      : [];
  });
