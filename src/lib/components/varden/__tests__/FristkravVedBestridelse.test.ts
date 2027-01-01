import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { FRISTTABELLEN, kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  linje,
  medFristvarsel,
  medGrunnlag,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Fristdato } from '#lib/kjernesak/brevtekst.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Fristkrav from '../Fristkrav.svelte';
import { startvalg } from '../fristkrav';
import { reaktiv } from './reaktiv.svelte.ts';

type Lesingen = NonNullable<Parameters<typeof lagKjernesak>[0]['lesSak']>;

afterEach(cleanup);

async function vis(
  journal: Journalrad[],
  forlengelser: Fristdato['forlengelser'] = [],
  varsel = false,
  saker: Awaited<ReturnType<Lesingen>>[] = []
) {
  const kjernesak = lagKjernesak({
    sakId: journal[0]!.sak_id,
    prosjektId: 'p-1',
    part: 'TE',
    lesSak: async (id) => saker.find((s) => s.sakId === id)!,
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'TE',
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
        fristdatoer: [{ fristId: 1, dato: '2027-03-01', dagmulktbelagt: false, forlengelser }],
      },
    }),
  });
  await kjernesak.last();
  const u = kjernesak.utledning!;
  expect(u.forstaatt).toBe(true);
  const brev: TilBrevkontrollen[] = [];
  render(Fristkrav, {
    kjernesak,
    u,
    valg: varsel ? reaktiv({ ...startvalg(u), hva: 'varsel' as const }) : null,
    onbrevkontroll: (b: TilBrevkontrollen) => brev.push(b),
    onforkast: () => {},
  });
  return brev;
}

const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
const dager = (value: string) =>
  fireEvent.input(screen.getByLabelText('Antall dager du krever'), { target: { value } });
async function overtakelse() {
  await fireEvent.click(screen.getByRole('radio', { name: /^2 Overtakelse/ }));
  await fireEvent.input(screen.getByRole('textbox', { name: 'Begrunnelse' }), {
    target: { value: 'Pelingen forsinker overtakelsen.' },
  });
}

describe('Datoen i fristkravet mot en endringsordre (#3513, FT-97, EO-U73 ledd 2, EO-U77 punkt 1)', () => {
  it.each([
    { bestrider: true, andre: 0, dato: '15. mars 2027' },
    { bestrider: true, andre: 4, dato: '19. mars 2027' },
    { bestrider: false, andre: 0, dato: '25. mars 2027' },
  ])(
    '10 dager i EO-1, bestrider $bestrider, $andre i tillegg og krav på 14 gir $dato',
    async ({ bestrider, andre, dato }) => {
      const eo = minnebane({ sakskode: { kode: 'eo', loepenummer: 1 }, tom: true });
      const sak = minnebane();
      const k = await kjoer(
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
              ...(bestrider ? { bestrider: { sak: 'EO-1', utsagn: ['F1'] } } : {}),
            },
          ],
        },
        sak,
        { saker: [eo] }
      );
      expect((await k.utledning()).bestridelsen?.endringsordre ?? null).toBe(
        bestrider ? eo.sakId : null
      );
      const brev = await vis(
        await sak.journal(),
        [
          {
            sakId: eo.sakId,
            sakskode: eo.sakskode!,
            dager: 10,
            erstattesAv: bestrider ? [(await sak.journal())[0]!.sak_id] : [],
            bestridtAv: bestrider ? [(await sak.journal())[0]!.sak_id] : [],
          },
          ...(andre
            ? [
                {
                  sakId: 'annen-sak',
                  sakskode: null,
                  dager: andre,
                  erstattesAv: [],
                  bestridtAv: [],
                },
              ]
            : []),
        ],
        false,
        [
          {
            sakId: eo.sakId,
            tittel: 'Peling',
            sakskode: eo.sakskode!,
            versjon: 3,
            journal: await eo.journal(),
          },
        ]
      );
      await overtakelse();
      await dager('14');
      expect.soft(screen.getByText(/^Ny dato: /)).toHaveTextContent('Ny dato: ' + dato);
      const tidslinja = within(screen.getByRole('region', { name: 'Tidslinje' }));
      expect
        .soft(tidslinja.getByRole('list', { name: 'Fristene i kontrakten' }))
        .toHaveTextContent(dato);
      await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
      const rad = screen.getByRole('listitem', { name: '2 Overtakelse' });
      expect.soft(rad).toHaveTextContent('Ny dato' + dato);
      await seBrevet();
      expect(brev[0]?.kommando).toMatchObject({
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ frist_id: 1, dager: 14 }] },
      });
    }
  );
});

it.each(['-3', '2,5'])(
  'skjemaet avviser %s dager, men godtar 14 for samme frist (BF-20 D-1, VS-U88 punkt 12)',
  async (ugyldig) => {
    const brev = await vis(medGrunnlag);
    await overtakelse();
    await dager(ugyldig);
    await seBrevet();
    expect(brev).toHaveLength(0);
    expect(screen.getByLabelText('Antall dager du krever')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Skriv et helt antall dager.')).toBeVisible();
    await dager('14');
    await seBrevet();
    expect(brev[0]?.kommando).toMatchObject({
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ frist_id: 1, dager: 14 }] },
    });
  }
);

describe('Nytt varsel om fristforlengelse i en åpen sak (VS-U163 punkt 1)', () => {
  const samme = /samme årsak|årsaken.*den samme/i;
  const sendVarsel = async (brev: TilBrevkontrollen[]) => {
    await seBrevet();
    expect(brev[0]?.kommando).toMatchObject({
      type: 'send_varsel',
      varsler: [{ hjemmel: '33.4' }],
    });
  };

  it('første varsel spør ikke om samme årsak', async () => {
    const brev = await vis(medGrunnlag, [], true);
    expect(screen.queryByText(samme)).not.toBeInTheDocument();
    await sendVarsel(brev);
  });

  it.each([
    { svar: /^Ja/, ny: false },
    { svar: /^Nei/, ny: true },
  ])(
    'ved et nytt varsel foreslås ny sak bare ved en ny årsak ($ny), og TE kan fortsatt varsle i saken',
    async ({ svar, ny }) => {
      const brev = await vis(medFristvarsel, [], true);
      const valg = screen.getByRole('group', { name: samme });
      await fireEvent.click(within(valg).getByRole('radio', { name: svar }));
      if (ny) expect(screen.getByText(/ny sak/i)).toBeVisible();
      else expect(screen.queryByText(/ny sak/i)).not.toBeInTheDocument();
      await sendVarsel(brev);
    }
  );
});
