import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';
import { PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';

const dato = '2026-09-19';

function medBytte(foersteDato?: string) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  function varsel(sendt: string) {
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [
        { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.1.3', gjelder: 'Graving' },
      ],
      sendt,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    const id = (d.data.innhold as { varsel_id: string }[])[0]!.varsel_id;
    return { dokument: d.event_id, dato: sendt, varsel: id };
  }
  const a = varsel('2026-09-20');
  const b = varsel('2026-09-21');
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        saerskilt: 'produktivitet',
        oppgjoersform: 'tilbud',
        beloep: 100,
        varsler: [
          { hjemmel: '34.1.3', ...a, ...(foersteDato && { klar_over_utgiftene: foersteDato }) },
        ],
      },
    ])
  );
  const fra = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  s.send('TE', { type: 'bytte_av_varsel', fra, til: [b] });
  return { s, a, id: b.varsel };
}

function kontrollerSvaret(s: ReturnType<typeof sak>, id: string, forventet: string) {
  const svar = vederlagssvar(s, {
    P1: {
      aksepterer: true,
      vurdering: 'delvis',
      godkjent_beloep: 60,
      saerskilt_varslet_i_tide: true,
    },
  });
  s.send('BH', { type: 'brev', svar: [svar] });
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.forstaatt).toBe(true);
  const svaret = u.spor.vederlag.gjeldendeSvar!;
  expect(u.varsleneVedSvaret[svaret.id]).toContainEqual(
    expect.objectContaining({ varsel: id, kunnskapsdato: forventet })
  );
}

it('etter byttet følger kunnskapsdatoen i eget brev det nye varselet ved svaret (VS-U146 nr. 17)', () => {
  const { s, id } = medBytte();
  s.send('TE', { type: 'kunnskapsdato', gjelder: id, klar_over_utgiftene: dato });
  kontrollerSvaret(s, id, dato);
});

it.each([dato, '2026-09-18'])(
  'bytte tilbake til første varsel bevarer siste kunnskapsdato %s (VS-U146 nr. 11 og 17, MM-U59)',
  (siste) => {
    const { s, a, id } = medBytte(dato);
    if (siste !== dato)
      s.send('TE', { type: 'kunnskapsdato', gjelder: a.varsel, klar_over_utgiftene: siste });
    const brev = s.send('TE', { type: 'bytte_av_varsel', fra: id, til: [a] });
    // Varselet har med den opprinnelige datoen også når TE siden har rettet den.
    expect(brev.data.utsagn).toMatchObject([
      { art: 'bytte_av_varsel', til: [{ id: a.varsel, klar_over_utgiftene: dato }] },
    ]);
    kontrollerSvaret(s, a.varsel, siste);
  }
);

it('gjenlesing stopper når byttet oppgir en kunnskapsdato etter brevet (VS-U146 nr. 17, MM-U43)', () => {
  const { s, id } = medBytte();
  const journal = structuredClone(s.journal);
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(true);
  // Kommandoen tar ikke imot en ny kunnskapsdato i byttet. Prøv selve brevformatet.
  type Bytte = { til: { id: string; klar_over_utgiftene?: string }[] };
  const byttet = (journal.at(-1)!.data.utsagn as Bytte[])[0]!;
  expect(byttet.til[0]!.id).toBe(id);
  byttet.til[0]!.klar_over_utgiftene = '2026-12-01';
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});

it('et bytte kan ikke oppgi en ny kunnskapsdato selv om dagen er før brevet (VS-U146 nr. 17, MM-U59)', () => {
  const { s, a, id } = medBytte(dato);
  s.send('TE', { type: 'bytte_av_varsel', fra: id, til: [a] });
  const journal = structuredClone(s.journal);
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(true);
  const [bytte] = journal.at(-1)!.data.utsagn as { til: { klar_over_utgiftene: string }[] }[];
  expect(bytte!.til[0]!.klar_over_utgiftene).toBe(dato);
  bytte!.til[0]!.klar_over_utgiftene = '2026-09-17';
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});
