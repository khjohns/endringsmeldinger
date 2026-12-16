/**
 * Henvisningsraden (#2998, punkt 2 i anbefalingen 12.12 i #1423): kjernen leser den i journalen
 * til saken den står i, og en rad den ikke forstår, eller en virkning den ikke kjenner, gjør
 * saken ikke forstått (MM-U2). Skrivingen mot SQL Server står i `server/tester/henvisning.test.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { henvisningsrad } from '../kommandoer/henvisning.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { lesSak, minnebuffer } from '../utledning/buffer.ts';
import type { Henvisning, Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { PAABEROPELSE, SAK, sak } from './brevsak.ts';

const EO_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
const EO_RAD = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c7d';
const HENVISNING: Henvisning = {
  art: 'inngaar_i_endringsordre',
  fraSak: EO_SAK,
  fraHendelse: EO_RAD,
};

function medPaaberopelse() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
}

function radFor(journal: Journalrad[], h: Henvisning = HENVISNING): Journalrad {
  return henvisningsrad(
    {
      sakId: SAK,
      versjon: journal.at(-1)!.versjon,
      eventId: randomUUID(),
      tidspunkt: new Date('2026-10-05T10:00:00Z'),
      aktoerId: 'bh',
      part: 'BH',
      teamId: null,
    },
    h,
    KJERNE
  );
}

describe('henvisningsraden i kjernen (#2998)', () => {
  it('leses som en henvisning med arten, saken og raden den viser til, og øker saksversjonen med én', () => {
    const { journal } = medPaaberopelse();
    const rad = radFor(journal);
    expect(rad.versjon).toBe(journal.at(-1)!.versjon + 1);
    expect(rad.event_type).toBe('henvisning_fra_sak');
    expect(rad.data).toEqual({
      art: 'inngaar_i_endringsordre',
      fra_sak: EO_SAK,
      fra_hendelse: EO_RAD,
    });
    const [lest] = lesJournal([rad], KJERNE.leserformat);
    expect(lest).toMatchObject({ art: 'henvisning', henvisning: HENVISNING });
  });

  it.each([
    ['et ukjent felt', { ekstra: 'x' }],
    ['en ukjent art', { art: 'omfatter_endringsordre' }],
    ['uten saken den viser til', { fra_sak: undefined }],
    ['uten raden den viser til', { fra_hendelse: undefined }],
    ['saken den står i', { fra_sak: SAK }],
  ])('blir ukjent med %s (MM-U2)', (_hva, endring: Record<string, unknown>) => {
    const { journal } = medPaaberopelse();
    const rad = radFor(journal);
    const data = JSON.parse(JSON.stringify({ ...rad.data, ...endring })) as Record<string, unknown>;
    const [lest] = lesJournal([{ ...rad, data }], KJERNE.leserformat);
    expect(lest.art).toBe('ukjent');
  });

  it('kontrollsak: saken er forstått uten henvisningsraden', () => {
    expect(utledJournal(medPaaberopelse().journal, KJERNE).forstaatt).toBe(true);
  });

  it('gjør KOE-saken ikke forstått, fordi virkningen av at saken inngår i en endringsordre ikke er bygget (MM-U2, #2999)', () => {
    const { journal } = medPaaberopelse();
    const rad = radFor(journal);
    const u = utledJournal([...journal, rad], KJERNE);
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger).toContainEqual({
      hendelse: rad.event_id,
      grunn: 'kjernen kjenner ikke virkningen av henvisningen inngaar_i_endringsordre i en KOE-sak',
    });
  });

  it('gjør bufferen for saken ugyldig, fordi saksversjonen øker (tillegget 11.11 i #1423, punkt 2)', async () => {
    const { journal } = medPaaberopelse();
    const lager = minnebuffer();
    expect((await lesSak(SAK, journal, lager, KJERNE)).kilde).toBe('utledet');
    // Kontrollsak: uten ny rad gjelder bufferen.
    expect((await lesSak(SAK, journal, lager, KJERNE)).kilde).toBe('buffer');
    const etter = await lesSak(SAK, [...journal, radFor(journal)], lager, KJERNE);
    expect(etter.kilde).toBe('stoppet');
  });
});
