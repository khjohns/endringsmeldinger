/** Dokumentet med varselet rettes, så varselet blir punkt 2 (VS-U182, #3658). */
import { randomUUID } from 'node:crypto';
import type { Varselhjemmel } from '../typer.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import { type Data, FRISTKRAV, justert, PAABEROPELSE, sak, vederlagskrav } from './brevsak.ts';
import { paaberopt, type Sak } from './omleggingsforloep.ts';

export const SENDT = '2026-09-20';
export const DOKUMENTET = 'totalentreprenørens brev av 20. september 2026';

interface Lagt {
  hendelse: string;
  punkt: string;
  valg: { dokument: string; varsel: string; dato: string };
}

/** Med `retter` kommer et annet punkt først i dokumentet, og varselet er punkt 2. */
export function varselIDokument(
  s: Sak,
  hjemmel: Varselhjemmel,
  { retter, sendt = SENDT }: { retter?: Lagt; sendt?: string } = {}
): Lagt {
  const arbeid = hjemmel.startsWith('34') ? 'Graving' : undefined;
  const punktet = {
    ...varselpunktet({ hjemmel, arbeid }),
    ...(hjemmel === '34.1.3' ? { utgifter: 'produktivitet' } : {}),
  };
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: retter
      ? [
          { avsender: 'TE', art: 'annet', gjelder: 'Framdriften' },
          { ...punktet, id: retter.punkt },
        ]
      : [punktet],
    sendt,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
    ...(retter ? { retter: retter.hendelse } : {}),
  });
  const punkt = (rad.data.innhold as { id: string; varsel_id: string }[]).at(-1)!;
  return {
    hendelse: rad.event_id,
    punkt: punkt.id,
    valg: { dokument: rad.event_id, varsel: punkt.varsel_id, dato: sendt },
  };
}

const POST: Partial<Record<Varselhjemmel, Data>> = {
  '34.1.3': { saerskilt: 'produktivitet', oppgjoersform: 'tilbud', beloep: 80000 },
  '34.3.3': justert('Graving'),
  '34.4': { oppgjoersform: 'regningsarbeid' },
};

/** Saken der påberopelsen eller kravet bygger på varselet etter `hjemmel` i et dokument med ett punkt. */
export function medVarselet(hjemmel: Varselhjemmel) {
  const s = hjemmel === '32.2' ? sak() : paaberopt();
  const varsel = varselIDokument(s, hjemmel);
  const { valg } = varsel;
  const post = { beskrivelse: 'Graving', ...POST[hjemmel] };
  s.send(
    'TE',
    hjemmel === '32.2'
      ? { ...PAABEROPELSE, varsler: [valg] }
      : hjemmel === '33.4'
        ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [valg] } }
        : hjemmel === '34.1.2'
          ? vederlagskrav([{ ...post, oppgjoersform: 'tilbud', beloep: 50000 }], {
              viser_til: [valg],
            })
          : vederlagskrav([{ ...post, varsler: [{ hjemmel, ...valg }] }])
  );
  return { s, varsel };
}
