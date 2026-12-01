/**
 * Nedlastingen av et sendt brev som PDF (#1054). Bare et sendt brev kan lastes ned,
 * ikke et utkast (oppdragsgiver 20.10, #1054). Et brev er sendt når det står i
 * journalen. Utkastene ligger utenfor journalen (`server/godkjenning.ts`).
 *
 * PDF-en lages av det frosne leveringsoppdraget med `brevdokument`, samme funksjon som
 * lager filen til Catenda, så nedlastingen og Catenda-kopien har samme innhold
 * (LV-U2). Et registrert brev er sendt utenfor appen og har ingen PDF herfra (LV-U11).
 */

import type { Avhengigheter, Forespoersel, Saksrute, Svar } from './rutetyper.ts';
import { lesekontekst } from './autorisasjon.ts';
import { sql, transaksjon, UUID, type Kontekst, type Pool } from './datalag.ts';
import { feilsvar, ukjenteFelt } from './inngang.ts';
import { utledJournal } from '../kjerne/kommandoer/skriving.ts';
import { lesJournal, lesSaken, SakFinnesIkke, skrevetAvKjernen } from './lager.ts';
import { brevdokument, filnavn, UgjengivbartBrev } from './levering.ts';
import { asciiReserve, attrTegn } from './vedlegg.ts';

const brevFinnesIkke = () => feilsvar(404, 'BREV_FINNES_IKKE', 'Brevet finnes ikke i saken.');

const lastNedBrev = (
  { bruker, prosjekt, side, sakId, ressurs }: Forespoersel,
  avh: Required<Avhengigheter>
) => brevSomPdf(avh.datalag, lesekontekst(bruker, prosjekt.prosjektId, side), sakId, ressurs);

/** Det sendte brevet med hendelsen `ressurs` i saken som PDF, når aktøren i konteksten når saken. */
export async function brevSomPdf(
  datalag: Pool,
  kontekst: Kontekst,
  sakId: string,
  ressurs: string | null
): Promise<Svar> {
  let oppdrag;
  try {
    ({ oppdrag } = await lesSaken(datalag, kontekst, sakId));
  } catch (feil) {
    if (feil instanceof SakFinnesIkke)
      return feilsvar(404, 'SAK_FINNES_IKKE', 'Saken finnes ikke.');
    throw feil;
  }
  const o = oppdrag.find((o) => o.event_id === ressurs);
  if (!o) return brevFinnesIkke();
  if (filnavn(o.innhold) === null)
    return feilsvar(
      409,
      'BREV_SENDT_UTENFOR_APPEN',
      'Brevet er registrert som sendt utenfor appen, så appen har ingen PDF av det.'
    );
  let dokument;
  try {
    dokument = await brevdokument(o.innhold, o.dokumentnoekkel);
  } catch (feil) {
    if (feil instanceof UgjengivbartBrev)
      return feilsvar(409, 'BREV_KAN_IKKE_GJENGIS', `PDF-en kan ikke lages: ${feil.message}`);
    throw feil;
  }
  return [
    200,
    Buffer.from(dokument.innhold),
    {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${asciiReserve(dokument.navn)}"; filename*=UTF-8''${attrTegn(dokument.navn)}`,
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    },
  ];
}

async function registrerBrevlesing(
  { bruker, prosjekt, side, sakId, ressurs, kropp }: Forespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const ukjent = ukjenteFelt(kropp, new Set());
  if (ukjent) return ukjent;
  if (!side || !ressurs || !UUID.test(ressurs)) return brevFinnesIkke();
  const kontekst = lesekontekst(bruker, prosjekt.prosjektId, side);
  return transaksjon(avh.datalag, kontekst, async (foresp) => {
    const journal = await lesJournal(foresp, sakId, false);
    if (!skrevetAvKjernen(journal)) return brevFinnesIkke();
    const brev = utledJournal(journal, avh.kjerne).journal.find(
      (h) => h.art === 'dokument' && h.dokument.id === ressurs
    );
    if (brev?.art !== 'dokument') return brevFinnesIkke();
    if (brev.dokument.avsender !== side.rolle)
      await foresp()
        .input('sak_id', sql.NVarChar(36), sakId)
        .input('event_id', sql.NVarChar(36), ressurs)
        .execute('koe_api.les_brev');
    return [200, { success: true }];
  });
}

export const BREVRUTER: readonly Saksrute[] = [
  {
    metode: 'POST',
    sti: new RegExp('^/api/kjerne/saker/([^/]+)/brev/([^/]+)/lest$'),
    eksempel: (s) => `/api/kjerne/saker/${s}/brev/00000000-0000-4000-8000-000000000000/lest`,
    tilgang: { prosjektrolle: 'viewer', kontraktsrolle: 'kreves' },
    behandle: registrerBrevlesing,
  },
  {
    metode: 'GET',
    sti: new RegExp('^/api/kjerne/saker/([^/]+)/brev/([^/]+)$'),
    eksempel: (s) => `/api/kjerne/saker/${s}/brev/00000000-0000-4000-8000-000000000000`,
    // Lesing som saken (DL-U15): et team for TE eller BH, eller leserolle.
    tilgang: { prosjektrolle: 'viewer', kontraktsrolle: 'lesing' },
    behandle: lastNedBrev,
  },
];
