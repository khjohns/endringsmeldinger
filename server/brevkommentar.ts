/**
 * Kommentaren på sakens topic i Catenda når et brev er levert eller lagt til (#1444, #1175).
 * Kommentaren sier hvilket brev det er, hvem som sendte eller la det til, og når, og lenker til
 * saken. Den sier ikke status, neste steg eller hvem som skal handle (#1443), og den er ikke
 * kanalen brevet sendes på (OV-U123 punkt 1). Når kommentaren skrives, og hvilke brev som får en,
 * avgjør `koe_api.neste_brevkommentar` (`database/migrasjoner/20261217100000_brevkommentar.sql`).
 *
 * Teksten lages av leveringsoppdraget alene, som er frosset med brevet (LV-U1), så et nytt forsøk
 * skriver samme tekst og finner kommentaren igjen på topicen.
 */

import { norskDato, PARTEN } from '../kjerne/frosset/brevdeler.ts';
import { sql, utenKontekst, type Pool } from './datalag.ts';

export interface Brevkommentarrad {
  /** Leveringsoppdraget, som UUID med små bokstaver. */
  id: string;
  prosjekt_id: string;
  sak_id: string;
  catenda_board_id: string;
  catenda_topic_id: string;
  innhold: Record<string, unknown>;
}

export async function nesteBrevkommentar(
  datalag: Pool,
  naa?: Date
): Promise<Brevkommentarrad | null> {
  const svar = await utenKontekst(datalag)
    .input('naa', sql.DateTime2(3), naa ?? null)
    .execute<Omit<Brevkommentarrad, 'innhold'> & { innhold: string }>(
      'koe_api.neste_brevkommentar'
    );
  const rad = svar.recordset[0];
  return rad ? { ...rad, innhold: JSON.parse(rad.innhold) as Record<string, unknown> } : null;
}

export async function kvitterBrevkommentar(
  datalag: Pool,
  id: string,
  kommentarId: string
): Promise<void> {
  await utenKontekst(datalag)
    .input('leveringsoppdrag_id', sql.UniqueIdentifier, id)
    .input('kommentar_id', sql.NVarChar(100), kommentarId)
    .execute('koe_api.kvitter_brevkommentar');
}

export async function registrerBrevkommentarForsoek(
  datalag: Pool,
  id: string,
  melding: string
): Promise<void> {
  await utenKontekst(datalag)
    .input('leveringsoppdrag_id', sql.UniqueIdentifier, id)
    .input('melding', sql.NVarChar(400), melding.slice(0, 400))
    .execute('koe_api.registrer_brevkommentar_forsoek');
}

/** Tegnene som ellers gir formatering eller en lenke i markdown, står som de er. */
export const somTekst = (t: string): string => t.replace(/[\\`*_[\]<>]/g, '\\$&');

/** Lenken til saken i Solfar, som siste linje i hver kommentar. */
export const sakslenke = (adresse: string): string => `[Åpne saken i Solfar](${adresse})`;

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
 * Kommentaren for brevet i oppdraget. Et brev fra løsningen nevnes med nummeret og tittelen,
 * og med parten som sendte det. Korrespondanse som er lagt til, nevnes med parten som la den til.
 * Datoen er når brevet ble sendt eller lagt til i løsningen.
 */
export function brevkommentartekst(innhold: Record<string, unknown>, saksadresse: string): string {
  const brev = innhold.brev as Oppdragsbrev;
  const d = brev.dokument ?? {};
  const part = PARTEN[brev.avsender.part];
  const dato = norskDato(brev.tidsstempel);
  const [overskrift, linje] =
    brev.brevtekst === null
      ? [
          d.retter ? 'Rettet registrering av korrespondanse' : 'Lagt til korrespondanse',
          `Lagt til av ${part} ${dato}.`,
        ]
      : [
          [d.brevnummer ? `Brev ${d.brevnummer}` : 'Brev', d.brevtittel ?? d.traadtittel]
            .filter(Boolean)
            .join(' · '),
          `Fra ${part}, ${dato}.`,
        ];
  return `**${somTekst(overskrift)}**\n${linje}\n\n${sakslenke(saksadresse)}`;
}
