/** Feilene reviewet av fase 2 fant i vederlaget (#3560), hver med forløpet som ga den. */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, PAABEROPELSE, sak, vederlagskrav } from './brevsak.ts';

const FAST = { beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50000 };

type Sak = ReturnType<typeof sak>;
const paaberopt = (): Sak => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
};
const dokument = (s: Sak, sendt: string, hjemmel: string, gjelder?: string) => {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [
      { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel, ...(gjelder ? { gjelder } : {}) },
    ],
    sendt,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const varsel = (rad.data.innhold as { varsel_id: string }[])[0]!.varsel_id;
  return { varsel, dokument: rad.event_id, dato: sendt };
};
const varsle = (s: Sak, ...varsler: Data[]): string[] =>
  (s.send('TE', { type: 'send_varsel', varsler }).data.utsagn as { id: string }[]).map((u) => u.id);

describe('datoene ved spørsmålet om varselet etter punkt 34.1.2 (VS-U164)', () => {
  const datoen = (s: Sak) => datoeneVedVarselet(s.u(), '34.1.2').varselet;
  const SVIKT = {
    ...PAABEROPELSE,
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'medvirkning',
      klar_over_forholdet: '2026-09-01',
    },
  };

  it.each(['kravet', 'et kort brev'])(
    'gir dokumentet %s viser til, også etter en retting',
    (hvor) => {
      const s = sak();
      s.send('TE', SVIKT);
      const d = dokument(s, '2026-09-20', '34.1.2');
      s.send('TE', vederlagskrav([FAST], hvor === 'kravet' ? { viser_til: [d] } : {}));
      if (hvor !== 'kravet') s.send('TE', { type: 'viser_til_varsel', til: [d] });
      expect(datoen(s)).toEqual({ id: d.varsel, dokument: d.dokument, dato: '2026-09-20' });
      s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-18' });
      expect(datoen(s)?.dato).toBe('2026-09-18');
    }
  );

  it('gir det første varselet når saken har flere, også ved en endring', () => {
    const s = paaberopt();
    const [a] = varsle(s, { hjemmel: '34.1.2' });
    varsle(s, { hjemmel: '34.1.2' });
    s.send('TE', vederlagskrav([FAST]));
    expect(datoen(s)?.id).toBe(a);
  });

  it('gir ikke kravet som varsel ved en endring (OV-U15)', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    expect(datoen(s)).toBeNull();
  });
});
