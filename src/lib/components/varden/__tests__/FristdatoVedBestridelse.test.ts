import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { FRISTTABELLEN, kjoer } from '#kjerne/tester/kjoerer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, linje } from '#lib/kjernesak/__tests__/provejournal.ts';
import Fristsvar from '../Fristsvar.svelte';
import KravetOgSvaretIFristen from '../KravetOgSvaretIFristen.svelte';
import { kravetOgSvaretIFristen } from '../fristoversikt';
import { brevene, fristtabellen } from '../lesing';

afterEach(cleanup);

async function bestridtFrist(medSvar: boolean) {
  const sakskode = { kode: 'eo', loepenummer: 1 } as const;
  const eo = minnebane({ sakskode, tom: true });
  const sak = minnebane();
  await kjoer(
    {
      id: 'FT-97',
      rader: [],
      start: null,
      kontroller: [],
      steg: [
        {
          handling: 'utstede_endringsordre',
          sak: 'EO-1',
          sakstittel: 'Peling',
          omfatter: [],
          beskrivelse: 'Peler i akse D.',
          poster: [
            {
              spor: 'frist',
              gjelder: [],
              frister: [{ frist_id: 1, dager: 10 }],
              omtale: 'Pelingen.',
              navn: 'F1',
            },
          ],
        },
        {
          handling: 'krav',
          spor: 'forhold',
          underkategori: 'endringsordre',
          navn: 'K-g1',
          bestrider: { sak: 'EO-1', utsagn: ['F1'] },
        },
        { handling: 'krav', spor: 'frist', navn: 'K-f1', frister: [{ frist_id: 1, dager: 14 }] },
        ...(medSvar
          ? [
              {
                handling: 'brev',
                navn: 'S1',
                svar: [
                  { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
                  {
                    spor: 'frist',
                    navn: 'S-f1',
                    varsel_i_tide: true,
                    spesifisering_i_tide: true,
                    hindring: true,
                    dager: 12,
                  },
                ],
              },
            ]
          : []),
      ],
    },
    sak,
    { saker: [eo] }
  );
  const journal = await sak.journal();
  const kjernesak = lagKjernesak({
    sakId: sak.sakId,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: {
        ...MERKING,
        kontraktsfrister: FRISTTABELLEN,
        fristdatoer: [
          {
            fristId: 1,
            dato: '2027-03-01',
            dagmulktbelagt: false,
            forlengelser: [
              {
                sakId: eo.sakId,
                sakskode,
                dager: 10,
                gjelder: [{ sakId: sak.sakId, art: 'bestridt', felles: false }],
              },
              { sakId: 'annen-sak', sakskode: null, dager: 4, gjelder: [] },
            ],
          },
        ],
      },
    }),
  });
  await kjernesak.last();
  const u = kjernesak.utledning!;
  expect(u.bestridelsen?.endringsordre).toBe(eo.sakId);
  expect(kjernesak.fristdatoer[0]?.gjeldende).toBe('2027-03-15');
  return { kjernesak, u };
}

describe('10 dager i EO-1 erstattes, og 4 andre dager står (FT-97, EO-U73 ledd 2, EO-U77 punkt 1)', () => {
  it('BF-45 viser ny frist for kravet på 14 dager og svaret på 12 dager', async () => {
    const { kjernesak, u } = await bestridtFrist(true);
    const alle = brevene(u);
    render(KravetOgSvaretIFristen, {
      u,
      alle,
      k: kravetOgSvaretIFristen(u, alle)!,
      fristtabell: fristtabellen(kjernesak),
    });
    const rader = within(screen.getByRole('list', { name: 'Overtakelse' })).getAllByRole(
      'listitem'
    );
    expect(rader).toHaveLength(2);
    expect.soft(rader[0]).toHaveTextContent(/14 dager.*ny frist 19\. mars 2027/);
    expect.soft(rader[1]).toHaveTextContent(/12 dager.*ny frist 17\. mars 2027/);
  });

  it('BF-52 U-14 viser gjeldende frist og datoen ved 14 dager i svarskjemaets tidslinje', async () => {
    const { kjernesak, u } = await bestridtFrist(false);
    render(Fristsvar, { kjernesak, u, onbrevkontroll: () => {}, onforkast: () => {} });
    const tidslinje = within(screen.getByRole('region', { name: 'Tidslinje' }));
    const frister = tidslinje.getByRole('list', { name: 'Fristene i kontrakten' });
    expect(frister).toHaveTextContent('15. mars 2027');
    expect(frister).toHaveTextContent(/fra 10 dager til 14 dager.*19\. mars 2027/);
  });
});
