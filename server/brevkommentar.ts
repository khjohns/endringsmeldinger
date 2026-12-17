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
  /** Dokumentet brevet er lastet opp som, eller `null` for et brev uten dokument. */
  dokument_id: string | null;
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

/** Navnet på løsningen der en tekst i Catenda må nevne den (`docs/sprak.md`, svaret 17.12 i #1444). */
export const PRODUKTNAVN = 'Termino';

/** En lenke i markdown. Parentesene og mellomrommene i adressen kodes, så lenken ikke brytes. */
export const lenke = (tekst: string, adresse: string): string =>
  `[${somTekst(tekst)}](${adresse.replace(/[()\s]/g, (t) => `%${t.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)})`;

/** Omtalen av saken, som lenke til saken i løsningen (K1 i #1444). */
export const sakenILoesningen = (adresse: string): string =>
  lenke(`saken i ${PRODUKTNAVN}`, adresse);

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
  const saken = sakenILoesningen(saksadresse);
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
