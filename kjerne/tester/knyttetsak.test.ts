/**
 * Saken totalentreprenøren opprettet fra en annen sak (#3671). Kildene er GR-U40 punkt 9 og 10 og
 * VS-U146 punkt 20: sakene viser til hverandre, den nye viser hva som er trukket eller godtatt, med
 * datoen, og den nye saken endrer ikke krav, svar eller enigheter i den gamle. Skrivingen og
 * lesingen mot SQL Server står i `server/tester/ny_sak.test.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { henvisningsrad } from '../kommandoer/henvisning.ts';
import { tilbudte } from '../kommandoer/handlinger.ts';
import { opprettelse } from '../kommandoer/opprettelse.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad } from '../typer.ts';
import { saksavslutningen, visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { PAABEROPELSE, SAK, sak, sakMedKrav, svar, TREKKET } from './brevsak.ts';

const NY_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
const NY_RAD = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c7d';
const KOMMANDO = { type: 'opprett_sak', sakstittel: 'Ny peling' };

const nySakFra = (journal: Journalrad[], fraSak = NY_SAK): Journalrad =>
  henvisningsrad(
    {
      sakId: SAK,
      versjon: journal.at(-1)!.versjon,
      eventId: randomUUID(),
      tidspunkt: new Date('2026-10-25T10:00:00Z'),
      aktoerId: 'te',
      part: 'TE',
      teamId: null,
    },
    { art: 'ny_sak_opprettet', fraSak, fraHendelse: NY_RAD },
    KJERNE
  );

function avslaatt() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
    ],
  });
  return s;
}

function avslagetGodtatt() {
  const s = avslaatt();
  s.send('TE', {
    type: 'aksept',
    spor: 'forhold',
    svar: s.u().spor.forhold.sisteSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });
  return s;
}

function trukket() {
  const s = sakMedKrav();
  s.send('TE', TREKKET);
  return s;
}

describe('opprettelsen fra en annen sak (GR-U40 punkt 9)', () => {
  it('lagrer saken den nye kommer fra i `sak_opprettet`', () => {
    expect(
      opprettelse(KOMMANDO, 'TE', { sakId: NY_SAK, sakstype: 'krav_om_endringsordre' })
    ).toMatchObject({
      godtatt: true,
      data: {
        sakstittel: 'Ny peling',
        sakstype: 'krav_om_endringsordre',
        opprettet_fra_sak: NY_SAK,
      },
    });
  });

  it('er frivillig: uten en annen sak har raden ikke feltet', () => {
    const utfall = opprettelse(KOMMANDO, 'TE');
    expect(utfall.godtatt && Object.keys(utfall.data)).toEqual(['sakstittel', 'sakstype']);
  });

  it.each(['endringsordre', null] as const)(
    'avviser en sak med sakstypen %s, som ikke har noen påberopelse',
    (sakstype) => {
      expect(opprettelse(KOMMANDO, 'TE', { sakId: NY_SAK, sakstype })).toMatchObject({
        godtatt: false,
        avvisning: { regel: 'FEIL_SAKSTYPE' },
      });
    }
  );

  it('feltet kan ikke stå i kommandoen, for da ville den gamle saken ikke fått henvisningsraden', () => {
    expect(opprettelse({ ...KOMMANDO, opprettet_fra_sak: NY_SAK }, 'TE')).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'UGYLDIG_FORM' },
    });
  });

  it('en sak som er opprettet fra seg selv, leses ikke (MM-U2)', () => {
    const [opprettet] = sak().journal;
    const fra = (id: string) =>
      lesJournal(
        [{ ...opprettet, data: { ...opprettet.data, opprettet_fra_sak: id } }],
        KJERNE.leserformat
      )[0].art;
    expect(fra(NY_SAK)).toBe('sak');
    expect(fra(opprettet.sak_id)).toBe('ukjent');
  });
});

describe('den gamle saken når en ny er opprettet fra den (GR-U40 punkt 10)', () => {
  it.each([
    ['åpen', sakMedKrav],
    ['trukket', trukket],
    ['avsluttet med et godtatt avslag', avslagetGodtatt],
  ])('er saken %s, er utledningen, visningen og handlingene som før', (_hva, lag) => {
    const { journal } = lag();
    const foer = utledJournal(journal, KJERNE);
    const etter = utledJournal([...journal, nySakFra(journal)], KJERNE);
    expect(etter.forstaatt).toBe(true);
    expect({ ...etter, versjon: foer.versjon, journal: foer.journal }).toEqual(foer);
    // Radene i journalen vises for seg, så de er ikke med.
    const utenRadene = ({ status, spor, merknader }: ReturnType<typeof visning>) => ({
      status,
      spor,
      merknader,
    });
    expect(utenRadene(visning(etter, KJERNE.regler, []))).toEqual(
      utenRadene(visning(foer, KJERNE.regler, []))
    );
    for (const part of ['TE', 'BH'] as const)
      expect(tilbudte(etter, part)).toEqual(tilbudte(foer, part));
  });

  it('kan ha flere nye saker', () => {
    const { journal } = trukket();
    const en = [...journal, nySakFra(journal)];
    const to = [...en, nySakFra(en, '7f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d21')];
    expect(utledJournal(to, KJERNE).begrensninger).toEqual([]);
  });

  it('henvisningen har ingen utsagn', () => {
    const { journal } = trukket();
    const rad = nySakFra(journal);
    const [lest] = lesJournal(
      [{ ...rad, data: { ...rad.data, utsagn: ['x'] } }],
      KJERNE.leserformat
    );
    expect(lest.art).toBe('ukjent');
  });
});

describe('hva som er trukket eller godtatt, med datoen (VS-U146 punkt 20)', () => {
  const dagen = (journal: Journalrad[]) => journal.at(-1)!.tidsstempel.slice(0, 10);

  it('påberopelsen som er trukket, med dagen trekket ble sendt', () => {
    const s = trukket();
    expect(saksavslutningen(s.u())).toEqual({
      betegnelse: 'paaberopelsen_trukket',
      dato: dagen(s.journal),
    });
  });

  it('avslaget på forholdet som er godtatt, med dagen godtakelsen ble sendt', () => {
    const s = avslagetGodtatt();
    expect(saksavslutningen(s.u())).toEqual({
      betegnelse: 'avslaget_paa_forholdet_godtatt',
      dato: dagen(s.journal),
    });
  });

  it('datoen er brevets, ikke henvisningsradens, når den nye saken er opprettet etterpå', () => {
    const s = trukket();
    const dato = dagen(s.journal);
    expect(
      saksavslutningen(utledJournal([...s.journal, nySakFra(s.journal)], KJERNE))
    ).toMatchObject({ dato });
  });

  it('ingenting når saken er åpen, også når forholdet er avslått og avslaget ikke er godtatt', () => {
    expect(saksavslutningen(sakMedKrav().u())).toBeNull();
    expect(saksavslutningen(avslaatt().u())).toBeNull();
  });

  it('ingenting når saken ikke er forstått (MM-U2)', () => {
    const { journal } = trukket();
    const ukjent = { ...nySakFra(journal), event_type: 'noe_nytt' };
    expect(saksavslutningen(utledJournal([...journal, ukjent], KJERNE))).toBeNull();
  });
});
