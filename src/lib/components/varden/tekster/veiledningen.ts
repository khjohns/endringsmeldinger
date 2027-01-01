import { PARTEN } from '#kjerne/frosset/brevdeler.ts';
import { dager } from '#kjerne/frosset/tekst.ts';
import type { Part } from '#kjerne/typer.ts';
import { dagensDato, dato, haerdet, kalenderdager } from './format';

/** Veiledningen ved kravet og svaret i brevtråden, lik for sporene (#3417). */
export const VEILEDNINGEN = haerdet({
  utsagn: (hva: 'krav' | 'svar', d: string, oppgittAv?: Part) => {
    const n = kalenderdager(d, dagensDato());
    const siden = n < 0 ? '' : n === 0 ? ' (i dag)' : ` (for ${dager(n)} siden)`;
    const navn = hva === 'krav' ? 'Kravet' : 'Svaret';
    return oppgittAv
      ? `${navn} er fra ${dato(d)}${siden} ifølge ${PARTEN[oppgittAv]}.`
      : `${navn} ble sendt ${dato(d)}${siden}.`;
  },
  sentSvar:
    'Mener totalentreprenøren at byggherren svarte for sent, må totalentreprenøren si fra skriftlig uten ugrunnet opphold etter å ha mottatt svaret. Ellers regnes svaret som gitt i tide (punkt 5).',
  innleggOmSvaret: 'Skriv innlegg om svaret',
  innleggOmKravet: 'Svar på kravet i et innlegg',
});
