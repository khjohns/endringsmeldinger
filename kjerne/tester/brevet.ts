import { VARSELSPOR, type Varselhjemmel } from '../typer.ts';

/** Typen, sendemåten og beskrivelsen for et brev lagt til i testene som ikke prøver feltene (OV-U79). */
export const SOM_BREV = {
  korrespondansetype: 'brev',
  sendemaate: 'post',
  beskrivelse: 'Brevet ble sendt utenfor løsningen.',
} as const;

/** Et varsel totalentreprenøren har gitt i et dokument lagt til (OV-U150 punkt 2). */
export const varselpunktet = ({
  hjemmel,
  arbeid,
}: {
  hjemmel?: unknown;
  arbeid?: unknown;
}): Record<string, unknown> => ({
  avsender: 'TE',
  art: 'varsel',
  spor: VARSELSPOR[hjemmel as Varselhjemmel],
  hjemmel,
  ...(arbeid === undefined ? {} : { gjelder: arbeid }),
});
