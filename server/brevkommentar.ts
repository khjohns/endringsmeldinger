/**
 * Kommentaren på sakens topic i Catenda når et brev er levert eller lagt til (#1444, #1175).
 * Kommentaren sier hvilket brev det er, hvem som sendte eller la det til, og når, og lenker til
 * saken. Den sier ikke status, neste steg eller hvem som skal handle (#1443), og den er ikke
 * kanalen brevet sendes på (OV-U123 punkt 1). Når kommentaren skrives, og hvilke brev som får en,
 * avgjør triggeren `koe.leveringsoppdrag_levering` og `koe_api.hent_jobb`.
 *
 * Teksten lages av leveringsoppdraget alene, som er frosset med brevet (LV-U1), så et nytt forsøk
 * skriver samme tekst og finner kommentaren igjen på topicen.
 */

import { norskDato, PARTEN } from '../kjerne/frosset/brevdeler.ts';
import { lenke, PRODUKTNAVN, somTekst } from './catendatekst.ts';

interface Oppdragsbrev {
  tidsstempel: string;
  avsender: { part: 'TE' | 'BH' };
  brevtekst: unknown[] | null;
  dokument?: {
    brevtittel?: string;
    traadtittel?: string;
    brevnummer?: number;
    retter?: string;
  };
}

/**
 * Kommentaren for brevet i oppdraget (K1 i #1444). Et brev fra løsningen nevnes med nummeret og
 * tittelen, som lenke til dokumentet i Catenda når den finnes, og med parten som sendte det.
 * Korrespondanse som er lagt til, nevnes med parten som la den til. Datoen er når brevet ble
 * sendt eller lagt til i løsningen.
 */
export function brevkommentartekst(
  innhold: Record<string, unknown>,
  saksadresse: string,
  dokumentadresse: string | null = null
): string {
  const brev = innhold.brev as Oppdragsbrev;
  const d = brev.dokument ?? {};
  const part = PARTEN[brev.avsender.part];
  const dato = norskDato(brev.tidsstempel);
  const saken = lenke(`saken i ${PRODUKTNAVN}`, saksadresse);
  if (brev.brevtekst === null) {
    const overskrift = d.retter
      ? 'Rettet registrering av korrespondanse'
      : 'Lagt til korrespondanse';
    return `**${overskrift}**\nLagt til i ${saken} av ${part} ${dato}.`;
  }
  const tittel = [d.brevnummer ? `Brev ${d.brevnummer}` : 'Brev', d.brevtittel ?? d.traadtittel]
    .filter(Boolean)
    .join(' · ');
  const overskrift = dokumentadresse ? lenke(tittel, dokumentadresse) : somTekst(tittel);
  return `**${overskrift}**\nSendt fra ${saken} av ${part} ${dato}.`;
}
