/**
 * Et brev lagret i den ordinære formen, med punkter under hvert svar. Leseren leser den, men kjernen
 * skriver den ikke lenger (#3164).
 */

import { rammetekst } from '../frosset/brevhode.ts';
import type { Avsnitt, Brevhode, Journalrad } from '../typer.ts';
import { FRIST_FULLT, type sakMedKrav, svar, VEDERLAG_DELVIS } from './brevsak.ts';

/** Byggherrens svar på vederlaget og fristen, slik det ble lagret, med kravposten i punktet `P1`. */
export function lagretSamletSvar(s: ReturnType<typeof sakMedKrav>): Journalrad {
  const rad = s.send('BH', {
    type: 'brev',
    svar: [
      svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS),
      svar('frist', s.krav('frist'), ...FRIST_FULLT),
    ],
  });
  const [vederlag, frist] = (rad.data.svar as { id: string }[]).map((x) => x.id) as [
    string,
    string,
  ];
  const punkt = (
    gjelder: string,
    navn: string,
    overskrift: string,
    tekst: string,
    rest: Partial<Avsnitt> = {}
  ): Avsnitt => ({
    gjelder,
    punkt: navn,
    overskrift,
    laast: `${overskrift}\n\n${tekst}`,
    ...rest,
  });
  const rader = [
    ['Post', 'Krevd', 'Godkjent'],
    ['P1 Ny fundamentering', '125 000 kr', '100 000 kr'],
  ];
  const brevtekst: Avsnitt[] = [
    punkt(
      vederlag,
      'innledning',
      'Svar på kravet om vederlagsjustering',
      'Byggherren svarer på totalentreprenørens krav om justering av vederlaget.'
    ),
    punkt(
      vederlag,
      'P1',
      '1. P1 Ny fundamentering (punkt 34.1.1)',
      'Byggherren godkjenner oppgjør som fast sum.',
      { utdypning: 'Påslaget for rigg er regnet to ganger.', ledetekst: 'Begrunnelse' }
    ),
    punkt(vederlag, 'oversikt', '2. Beløpene', rader.map((r) => r.join('\t')).join('\n'), {
      oppbygning: { art: 'tabell', rader },
      poster: ['P1'],
    }),
    punkt(
      frist,
      'hindring',
      '3. Hindringen',
      'Byggherren legger til grunn at fremdriften er hindret.'
    ),
    punkt(
      vederlag,
      'forbehold',
      '4. Forbehold',
      'Standpunktene ovenfor gjelder under forutsetning av at forholdet gir grunnlag for kravet.\n\nForbehold for svaret på kravet om vederlagsjustering:',
      { utdypning: 'Byggherrens forbehold for svaret på vederlagskravet.' }
    ),
    {
      gjelder: frist,
      punkt: 'forbehold',
      laast: 'Forbehold for svaret på kravet om fristforlengelse:',
      utdypning: 'Byggherrens forbehold for svaret på fristkravet.',
    },
  ];
  const data = { ...rad.data };
  delete data.blankettramme;
  const {
    brevhode,
    merking,
    deres_ref: deresRef,
  } = data as {
    brevhode?: Brevhode;
    merking: string;
    deres_ref: string[];
  };
  // Raden i journalen er den samme, så saken leses med brevet i den lagrede formen.
  rad.data = {
    ...data,
    brevtekst,
    rammetekst: rammetekst(brevhode, 'BH', merking, deresRef, '5. oktober 2026'),
  };
  return rad;
}
