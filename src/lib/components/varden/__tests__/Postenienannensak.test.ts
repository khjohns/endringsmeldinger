/**
 * Serveren avviser kravet fordi en annen sak har bestridt den samme posten etter at brevet ble laget
 * (#3325, EO-U92, EO-U76 punkt 4). Totalentreprenøren går tilbake til skjemaet og ser grunnen.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { minnebane, type Bane } from '#kjerne/tester/bane.ts';
import { FRISTTABELLEN, kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { ApiError } from '#lib/api/client.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING } from '#lib/kjernesak/__tests__/provejournal.ts';
import Vardensak from '../Vardensak.svelte';
import { HOVEDLINJER } from '../tekster';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();
afterEach(cleanup);

const bestridelsen = (sak: string): Handling => ({
  handling: 'krav',
  sak,
  spor: 'forhold',
  navn: `${sak}-g`,
  underkategori: 'endringsordre',
  bestrider: { sak: 'EO-1', utsagn: ['F1'] },
});
const STEG: Handling[] = [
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
  bestridelsen('KOE-2'),
  {
    handling: 'krav',
    sak: 'KOE-2',
    spor: 'frist',
    navn: 'K2-f',
    frister: [{ frist_id: 1, dager: 20 }],
  },
  { handling: 'trekk', sak: 'KOE-2', spor: 'frist' },
];

const trykk = async (navn: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole('button', { name: navn }))[0]!);

const GRUNNEN =
  'Post F1 i endringsordre EO-1 er bestridt i sak KOE-3 («Saken KOE-3»). Kravet kan ikke sendes så lenge posten er bestridt der.';

const GRUNNENE: Record<string, string> = {
  UTSAGNET_ER_BESTRIDT: GRUNNEN,
  ANNEN_BREVTEKST: 'Brevet er endret siden du kontrollerte det.',
  KONTRAKT_INAKTIV: 'Kontrakten er ikke aktiv.',
};

it.each([
  ['sakene hentes på nytt', 'UTSAGNET_ER_BESTRIDT', null],
  ['saken selv ikke kan hentes på nytt', 'UTSAGNET_ER_BESTRIDT', 'KOE-2'],
  ['den andre saken ikke kan hentes på nytt', 'UTSAGNET_ER_BESTRIDT', 'KOE-3'],
  ['endringsordren ikke kan hentes på nytt', 'UTSAGNET_ER_BESTRIDT', 'EO-1'],
  ['teksten er endret, og saken selv ikke kan hentes på nytt', 'ANNEN_BREVTEKST', 'KOE-2'],
  ['teksten er endret, og endringsordren ikke kan hentes på nytt', 'ANNEN_BREVTEKST', 'EO-1'],
  ['kontrakten er inaktiv, og saken har fått en ny versjon', 'KONTRAKT_INAKTIV', null],
])(
  'serverens grunn står i skjemaet, og brevkontrollen er lukket, når %s',
  async (_, rule, feiler) => {
    const grunnen = GRUNNENE[rule]!;
    const konsollen = vi.spyOn(console, 'error').mockImplementation(() => {});
    let avvist = false;
    const ellerFeil = (sakId: string) => {
      if (avvist && k.kodeFor(sakId) === feiler) throw new ApiError(503, 'Serveren svarte ikke.');
    };
    const bane = (kode: 'eo' | 'koe', loepenummer: number) =>
      minnebane({
        sakstittel: `Saken ${kode.toUpperCase()}-${loepenummer}`,
        sakskode: { kode, loepenummer },
        tom: kode === 'eo',
      });
    const k = await kjoer(
      { id: 'posten', rader: [], start: null, kontroller: [], steg: STEG },
      minnebane(),
      { saker: [bane('eo', 1), bane('koe', 2), bane('koe', 3)] }
    );
    const koe2 = k.sak('KOE-2');
    const kjernesak = lagKjernesak({
      sakId: koe2.sakId,
      prosjektId: 'p-1',
      part: 'TE',
      lesSak: async (id) => {
        ellerFeil(id);
        const annen = [...k.saker.values()].find((b: Bane) => b.sakId === id)!;
        const journal = await annen.journal();
        return {
          sakId: id,
          tittel: null,
          sakskode: annen.sakskode!,
          versjon: journal.length,
          journal,
        };
      },
      hent: async () => {
        ellerFeil(koe2.sakId);
        const journal = await koe2.journal();
        return {
          versjon: journal.length,
          part: 'TE',
          visning: null as never,
          journal: journal.map(linje),
          leveringsoppdrag: [],
          catenda_lenke: null,
          sakskode: null,
          kontraktsforkortelse: null,
          kan_foreslaa_sakskode: false,
          merking: { ...MERKING, sakskode: koe2.sakskode!, kontraktsfrister: FRISTTABELLEN },
        };
      },
      send: async () => {
        // Den andre saken bestrider posten etter at brevet ble laget.
        await k.send(bestridelsen('KOE-3'));
        const inaktiv = rule === 'KONTRAKT_INAKTIV';
        if (inaktiv)
          await k.send({ ...bestridelsen('KOE-2'), navn: 'K2-g2', bestrider: undefined });
        avvist = true;
        const message = grunnen;
        throw new ApiError(inaktiv ? 409 : 400, message, {
          success: false,
          ...(inaktiv ? { error: rule } : { error: 'REGELBRUDD', rule }),
          message,
        });
      },
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'frist' });

    await trykk('Send krav om fristforlengelse');
    await fireEvent.click(screen.getByRole('radio', { name: /^2 Overtakelse/ }));
    await fireEvent.input(screen.getByLabelText('Antall dager du krever'), {
      target: { value: '16' },
    });
    await fireEvent.input(screen.getByRole('textbox', { name: 'Begrunnelse' }), {
      target: { value: 'Pelingen forsinker overtakelsen.' },
    });
    await trykk('Ferdig');
    await trykk(HOVEDLINJER.seBrevet);
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await trykk('Send til byggherren');

    expect(await screen.findByText(`Brevet ble ikke sendt. ${grunnen}`)).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Begrunnelse' })).toHaveValue(
      'Pelingen forsinker overtakelsen.'
    );
    konsollen.mockRestore();
  }
);
