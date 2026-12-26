/** Innholdet i vedleggene ved et krav og ved et brev i saken, så samme fil lastet opp på nytt er samme vedlegg (#2100, VS-U73). */

import type { Dokument } from '../typer.ts';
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
