/**
 * Flere varsler i ett dokument (OV-U150 punkt 2, VS-U146 punkt 8). Lista erstatter den gamle
 * merknaden for saken (OV-U150 punkt 4, tidligere OV-U19), også når dokumentet rettes bort.
 */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import { PAABEROPELSE, sak } from './brevsak.ts';

const forholdet = varselpunktet({ hjemmel: '32.2' });
const fristen = varselpunktet({ hjemmel: '33.4' });
const dokument = () => ({
  type: 'registrert_brev',
  sendt: '2026-10-01',
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
  innhold: [forholdet],
});

it('samme dokument kan inneholde varsel etter både 32.2 og 33.4', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const ett = dokument();
  const to = { ...ett, innhold: [forholdet, fristen] };
  expect(s.avvist('TE', ett)).toBeNull();
  expect(s.avvist('TE', to)).toBeNull();
  s.send('TE', to);
  expect(s.u().dokumentene[0].innhold.map((p) => p.hjemmel)).toEqual(['32.2', '33.4']);
});

it('dokumentet i feil sak går ut av lista uten å gi den gamle merknaden for saken', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const rad = s.send('TE', dokument());
  const foer = visning(s.u(), KJERNE.regler);
  expect(foer.dokumentene.map((d) => d.id)).toEqual([rad.event_id]);
  expect(foer.merknader).not.toContain('brev_utenfor_appen');
  s.send('TE', { type: 'ikke_i_saken', retter: rad.event_id });
  const etter = visning(s.u(), KJERNE.regler);
  expect(etter.dokumentene).toEqual([]);
  expect(etter.merknader).not.toContain('brev_utenfor_appen');
});
