import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { sak, PAABEROPELSE, vederlagskrav, vederlagssvar, laast } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';

it('bytter og retter varselet uten å endre det sendte svaret (VS-U146 punkt 11 og 17)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const dokument = (dato: string) => {
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [
        { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.4', gjelder: 'Graving' },
      ],
      sendt: dato,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    return {
      dokument: d.event_id,
      varsel: (d.data.innhold as { varsel_id: string }[])[0]!.varsel_id,
      dato,
    };
  };
  const a = dokument('2026-09-20');
  const b = dokument('2026-09-21');
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', ...a }],
      },
    ])
  );
  const krav = s.u().spor.vederlag.gjeldendeKrav!;
  const fra = kravposterI(krav)[0]!.varsler![0]!.id;
  const svar = vederlagssvar(s, {
    P1: { aksepterer: false, oensket_oppgjoersform: 'enhetspriser', varslet_i_tide: false },
  });
  s.send('BH', { type: 'brev', svar: [svar] });
  const svaret = s.u().spor.vederlag.gjeldendeSvar!;
  const bytt = (dato: string) => ({ type: 'bytte_av_varsel', fra, til: [{ ...b, dato }] });
  expect(s.avvist('TE', bytt('2026-12-01'))).toBe('VARSEL_ETTER_KRAVET');
  const rad = s.send('TE', bytt(b.dato));
  expect(laast(rad).join(' ')).toContain('34.4');
  expect(s.u().forstaatt).toBe(true);
  const naa = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!;
  expect(naa.id).toBe(b.varsel);
  expect(s.u().spor.vederlag.gjeldendeSvar!.id).toBe(svaret.id);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: svaret.id,
    regelversjon: KJERNE.regler.versjon,
  });
  const rett = (til: string) => ({ type: 'retting_av_varseldato', varsel: naa.id, til });
  expect(s.avvist('TE', rett('2026-12-01'))).toBe('VARSEL_ETTER_KRAVET');
  s.send('TE', rett('2026-09-19'));
  expect(s.u().forstaatt).toBe(true);
  expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.henvisning.dato).toBe(
    '2026-09-19'
  );
});
