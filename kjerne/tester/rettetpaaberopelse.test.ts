/** Dokumentet med varselet påberopelsen bygger på, er rettet med riktig fil (VS-U177, OV-U150 punkt 2 og 3). */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { varsleneSomKanVelges } from '../spor/forhold/visning.ts';
import type { Varselhjemmel } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import { type Data, PAABEROPELSE, sak, vedlagt } from './brevsak.ts';
import { type Sak, tekst } from './omleggingsforloep.ts';

const SENDT = '2026-09-20';

/** Totalentreprenøren legger til et dokument med varselet, eller retter det med en ny fil. */
function dokument(
  s: Sak,
  hjemmel: Varselhjemmel,
  filnavn: string,
  rettet?: { hendelse: string; punkt: string }
) {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [{ ...varselpunktet({ hjemmel }), ...(rettet ? { id: rettet.punkt } : {}) }],
    sendt: SENDT,
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
    ...(rettet ? { retter: rettet.hendelse } : {}),
  });
  (rad.data.dokumentasjon as { filnavn: string }[])[0]!.filnavn = filnavn;
  const punkt = (rad.data.innhold as { id: string; varsel_id: string }[])[0]!;
  return {
    hendelse: rad.event_id,
    punkt: punkt.id,
    valg: { dokument: rad.event_id, varsel: punkt.varsel_id, dato: SENDT },
  };
}
const paaberopelsen = (valg: Data, utdypning = 'Første versjon.', rest: Data = {}) => ({
  ...PAABEROPELSE,
  utdypning,
  varsler: [valg],
  ...rest,
});
const varselet = (rad: { data: Data }) =>
  (rad.data.krav as { varsler: { id: string; henvisning: Data }[] }[])[0]!.varsler[0]!;

describe('en ny versjon av påberopelsen etter at dokumentet er rettet (VS-U177)', () => {
  it.each(['32.2', '33.4'] as const)(
    'varselet etter punkt %s: den rettede fila legges ved, og varselet, datoen og den første påberopelsen er de samme',
    (hjemmel) => {
      const s = sak();
      const feil = dokument(s, hjemmel, 'feil-fil.pdf');
      const foerste = s.send('TE', paaberopelsen(feil.valg));
      const foer = structuredClone(foerste.data);
      expect(vedlagt(foerste)).toEqual(['1 feil-fil.pdf']);
      const riktig = dokument(s, hjemmel, 'riktig-fil.pdf', feil);

      expect(
        varsleneSomKanVelges(s.u()).filter((v) => v.valg.varsel === feil.valg.varsel)
      ).toMatchObject([
        {
          valg: riktig.valg,
          sted: { dokument: riktig.hendelse },
          dato: SENDT,
          brukt: { id: varselet(foerste).id },
        },
      ]);

      const antall = s.journal.length;
      for (const valg of [feil.valg, riktig.valg]) {
        s.journal.length = antall;
        const ny = s.send('TE', paaberopelsen(valg, 'Andre versjon.'));
        expect(vedlagt(ny)).toEqual(['1 riktig-fil.pdf']);
        expect(tekst(ny)).toContain('20. september 2026');
        expect(varselet(ny)).toEqual({
          ...varselet(foerste),
          henvisning: { ...varselet(foerste).henvisning, dokument: riktig.hendelse },
        });
        expect(s.u().begrensninger).toEqual([]);
        expect(foerste.data).toEqual(foer);
      }
    }
  );

  it('andre vedlegg fra den forrige versjonen følger ikke med (BF-10 U-8)', () => {
    const s = sak();
    const feil = dokument(s, '32.2', 'feil-fil.pdf');
    const annet = randomUUID();
    const foerste = s.send(
      'TE',
      paaberopelsen(feil.valg, 'Første versjon.', { dokumentasjon: [annet] })
    );
    expect(vedlagt(foerste)).toEqual([`1 ${annet}.pdf`, '2 feil-fil.pdf']);
    dokument(s, '32.2', 'riktig-fil.pdf', feil);
    expect(vedlagt(s.send('TE', paaberopelsen(feil.valg, 'Andre versjon.')))).toEqual([
      '1 riktig-fil.pdf',
    ]);
  });

  it('datoen kan rettes og varselet byttes tilbake til det rettede dokumentet (VS-U146 punkt 11)', () => {
    const s = sak();
    const feil = dokument(s, '32.2', 'feil-fil.pdf');
    const annet = dokument(s, '32.2', 'annet.pdf');
    s.send('TE', paaberopelsen(feil.valg));
    const riktig = dokument(s, '32.2', 'riktig-fil.pdf', feil);
    s.send('TE', { type: 'bytte_av_varsel', fra: feil.valg.varsel, til: [annet.valg] });
    const tilbake = s.send('TE', {
      type: 'bytte_av_varsel',
      fra: annet.valg.varsel,
      til: [riktig.valg],
    });
    expect(JSON.stringify(tilbake.data.utsagn)).toContain(riktig.hendelse);
    s.send('TE', { type: 'retting_av_varseldato', varsel: feil.valg.varsel, til: '2026-09-19' });
    const ny = s.send(
      'TE',
      paaberopelsen({ ...riktig.valg, dato: '2026-09-19' }, 'Andre versjon.')
    );
    expect(vedlagt(ny)).toEqual(['1 riktig-fil.pdf']);
    expect(varselet(ny).henvisning).toEqual({ dokument: riktig.hendelse, dato: '2026-09-19' });
    expect(s.u().begrensninger).toEqual([]);
  });

  it('en lagret påberopelse som viser til det kjente varselet i et dokument som ikke er en retting, er ikke forstått (MM-U2)', () => {
    const s = sak();
    const foerste = dokument(s, '32.2', 'varsel.pdf');
    s.send('TE', paaberopelsen(foerste.valg));
    const annet = dokument(s, '32.2', 'annet.pdf');
    s.send('TE', paaberopelsen(foerste.valg, 'Andre versjon.'));
    const journal = structuredClone(s.journal);
    const siste = journal.at(-1)!;
    siste.data.krav = JSON.parse(
      JSON.stringify(siste.data.krav).replaceAll(foerste.hendelse, annet.hendelse)
    ) as Data;
    expect(
      utledJournal(journal, KJERNE)
        .begrensninger.map((b) => b.grunn)
        .join()
    ).toContain('i et annet dokument enn før');
  });
});
