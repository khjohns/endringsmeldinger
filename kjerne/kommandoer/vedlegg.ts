/**
 * Innholdet i vedleggene ved et krav og ved et dokument i saken, så samme fil lastet opp på nytt
 * er samme vedlegg (#2100, VS-U73), og samme brev som et krav i saken legges ikke til som varsel
 * etter samme bestemmelse (VS-U74).
 */

import { omtalen } from '../frosset/brevdeler.ts';
import { gjeldendeRegistreringer } from '../utledning/registreringen.ts';
import type { Utledning } from '../utledning/typer.ts';
import { kravSomVarsler } from '../utledning/varslene.ts';
import { avvis, VARSELSPOR, type Avvisning, type Dokument, type Domenehendelse } from '../typer.ts';
import type { Kommando } from './kommando.ts';
import type { Vedleggsoppslag } from './skriving.ts';

/** Vedlegget som ID, som skiller ett vedlegg fra et annet: en UUID er den samme med store og små bokstaver. */
export const vedleggsnoekkel = (id: string): string => id.toLowerCase();

/** Innholdet i vedlegget, med ID-en for et vedlegg mellomlageret ikke har. */
export function innholdetIVedlegget(id: string, oppslag: Vedleggsoppslag): string {
  const noekkel = vedleggsnoekkel(id);
  return oppslag.get(noekkel)?.innhold_sha256 ?? `id:${noekkel}`;
}

/** Innholdet i vedleggene (`innholdetIVedlegget`). */
export const innholdetIVedleggene = (ider: readonly string[], oppslag: Vedleggsoppslag) =>
  new Set(ider.map((id) => innholdetIVedlegget(id, oppslag)));

/** Innholdet i vedleggene ved dokumentet. */
export const innholdetIDokumentet = (d: Pick<Dokument, 'dokumentasjon'>) =>
  new Set(d.dokumentasjon.map((v) => v.innhold_sha256));

/**
 * Dokumentet har de samme vedleggene, på innholdet. Hele dokumentet sammenliknes, fordi ett
 * vedlegg kan ligge ved to brev.
 */
export function sammeDokument(
  d: Pick<Dokument, 'dokumentasjon'>,
  vedlagte: ReadonlySet<string>
): boolean {
  const innholdet = innholdetIDokumentet(d);
  return innholdet.size === vedlagte.size && [...innholdet].every((x) => vedlagte.has(x));
}

export type Brevet = Extract<Domenehendelse, { art: 'dokument' }>;

/** Brevene totalentreprenøren har lagt til i saken, uten en registrering som er rettet. */
export function brevLagtTil({
  lest,
  u,
}: {
  lest: readonly Domenehendelse[];
  u: Utledning;
}): Brevet[] {
  const gjeldende = new Set(gjeldendeRegistreringer(u).map((d) => d.id));
  return lest.filter(
    (h): h is Brevet => h.art === 'dokument' && h.dokument.lagtTilAv === 'TE' && gjeldende.has(h.id)
  );
}

/** Brevet slik avvisningen omtaler det, med et mellomrom foran, eller tomt. */
export function somOmtalt(h: Brevet): string {
  const omtale = omtalen(h.dokument);
  return omtale ? ` som ${omtale}` : '';
}

/** OV-U84: varselet, «etter punkt 33.4», velges for registreringen `h` i stedet for å registreres på nytt. */
export const brevetMedVarseletStaarISaken = (h: Brevet, varselet: string): Avvisning =>
  avvis(
    'VARSEL_REGISTRERT',
    `Brevet med varselet står alt i saken${somOmtalt(h)}. Velg varselet ${varselet} for det brevet i stedet for å legge det ved kravet på nytt.`
  );

/** Bestemmelsene der et krav gjelder som varselet (VS-U74). */
const KRAVET_ER_VARSEL = ['33.4', '34.1.2', '34.1.3'] as const;
const kravetErVarsel = (h: string): h is (typeof KRAVET_ER_VARSEL)[number] =>
  (KRAVET_ER_VARSEL as readonly string[]).includes(h);

/**
 * VS-U74: brevet med et av varslene etter punkt 33.4, 34.1.2 eller 34.1.3 står alt i saken som et
 * krav totalentreprenøren har lagt til i sporet som gjelder som varselet etter bestemmelsen
 * (`kravSomVarsler`). Et varsel lagt til før kravet står (VS-U73).
 */
export function kravetErVarselet(
  k: Extract<Kommando, { type: 'varsel' }>,
  { lest, u }: { lest: readonly Domenehendelse[]; u: Utledning },
  oppslag: Vedleggsoppslag
): Avvisning | null {
  const hjemlene = k.varsler.map((v) => v.hjemmel).filter(kravetErVarsel);
  if (!hjemlene.length) return null;
  const vedlagte = innholdetIVedleggene(k.dokumentasjon, oppslag);
  if (!vedlagte.size) return null;
  // Brevet er sendt utenfor løsningen og lagt til, og en registrering som er rettet, står ikke.
  const gjeldende = new Set(gjeldendeRegistreringer(u).map((d) => d.id));
  const brevene = new Map(
    lest.flatMap((h) =>
      h.art === 'dokument' && h.dokument.avsender === 'TE' && gjeldende.has(h.id)
        ? [[h.id, h.dokument] as const]
        : []
    )
  );
  for (const hjemmel of hjemlene) {
    const kravet = kravSomVarsler(hjemmel, u.spor[VARSELSPOR[hjemmel]], () => true).find((kr) => {
      const d = brevene.get(kr.dokument);
      return d !== undefined && sammeDokument(d, vedlagte);
    });
    if (kravet)
      return avvis(
        'KRAVET_ER_VARSELET',
        `Brevet står alt i saken som krav, og kravet gjelder som varselet etter punkt ${hjemmel}. Det samme brevet kan ikke legges til som varsel etter punkt ${hjemmel}. Har totalentreprenøren sendt et eget varsel før kravet, kan det brevet legges til.`
      );
  }
  return null;
}
