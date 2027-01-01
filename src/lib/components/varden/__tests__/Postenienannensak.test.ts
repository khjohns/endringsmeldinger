/**
 * Serveren avviser kravet fordi en annen sak har bestridt den samme posten etter at brevet ble laget
 * (#3325, EO-U92, EO-U76 punkt 4). Totalentreprenøren går tilbake til skjemaet og ser grunnen.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { minnebane, type Bane } from '#kjerne/tester/bane.ts';
import { FRISTTABELLEN, kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { ApiError } from '#lib/api/client.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING } from '#lib/kjernesak/__tests__/provejournal.ts';
import Vardensak from '../Vardensak.svelte';
import { HOVEDLINJER, MOTTATT } from '../tekster';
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

const AVKRYSNINGEN = { name: 'Jeg har kontrollert brevet' };
const kryssAv = async () => fireEvent.click(await screen.findByRole('checkbox', AVKRYSNINGEN));

/**
 * Totalentreprenøren har kontrollert kravet om fristforlengelse, og serveren avviser det. `feiler` er
 * saken som ikke kan hentes etter avvisningen, og sendingen og hentingen venter på `sending` og
 * `henting`.
 */
async function kontrollertKrav({
  rule,
  feiler = null,
  nyVersjon = true,
  sending,
  henting,
}: {
  rule: string;
  feiler?: string | null;
  /** Saken får også en ny hendelse når kontrakten blir inaktiv. */
  nyVersjon?: boolean;
  sending?: Promise<void>;
  henting?: Promise<void>;
}) {
  const grunnen = GRUNNENE[rule]!;
  const inaktiv = rule === 'KONTRAKT_INAKTIV';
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
  const send = vi.fn(async () => {
    await sending;
    // Den andre saken bestrider posten etter at brevet ble laget.
    if (rule === 'UTSAGNET_ER_BESTRIDT' || feiler === 'KOE-3') await k.send(bestridelsen('KOE-3'));
    if (inaktiv && nyVersjon)
      await k.send({ ...bestridelsen('KOE-2'), navn: 'K2-g2', bestrider: undefined });
    avvist = true;
    throw new ApiError(inaktiv ? 409 : 400, grunnen, {
      success: false,
      ...(inaktiv ? { error: rule } : { error: 'REGELBRUDD', rule }),
      message: grunnen,
    });
  });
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
      if (avvist) await henting;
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
        kontrakt_aktiv: !(avvist && inaktiv),
        merking: { ...MERKING, sakskode: koe2.sakskode!, kontraktsfrister: FRISTTABELLEN },
      };
    },
    send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'frist' });

  await trykk('Send krav om fristforlengelse');
  await fireEvent.click(screen.getByRole('radio', { name: /^2 Overtakelse/ }));
  await fireEvent.input(screen.getByLabelText('Antall dager du krever'), {
    target: { value: '16' },
  });
  await fireEvent.input(screen.getByRole('textbox', { name: 'Begrunnelse' }), {
    target: { value: BEGRUNNELSEN },
  });
  await trykk('Ferdig');
  await trykk(HOVEDLINJER.seBrevet);
  await kryssAv();
  return { kjernesak, send, avvisningen: `Brevet ble ikke sendt. ${grunnen}` };
}

const BEGRUNNELSEN = 'Pelingen forsinker overtakelsen.';

/** Et løfte testen avgjør. */
function port() {
  let aapne!: () => void;
  const vent = new Promise<void>((r) => (aapne = r));
  return { vent, aapne };
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));

it.each([
  ['sakene hentes på nytt', 'UTSAGNET_ER_BESTRIDT', null],
  ['saken selv ikke kan hentes på nytt', 'UTSAGNET_ER_BESTRIDT', 'KOE-2'],
  ['den andre saken ikke kan hentes på nytt', 'UTSAGNET_ER_BESTRIDT', 'KOE-3'],
  ['endringsordren ikke kan hentes på nytt', 'UTSAGNET_ER_BESTRIDT', 'EO-1'],
  ['teksten er endret, og saken selv ikke kan hentes på nytt', 'ANNEN_BREVTEKST', 'KOE-2'],
  ['teksten er endret, og endringsordren ikke kan hentes på nytt', 'ANNEN_BREVTEKST', 'EO-1'],
])(
  'serverens grunn står i skjemaet, og brevkontrollen er lukket, når %s',
  async (_, rule, feiler) => {
    const { avvisningen } = await kontrollertKrav({ rule, feiler });
    await trykk('Send til byggherren');

    expect(await screen.findByText(avvisningen)).toBeVisible();
    expect(screen.queryByRole('checkbox', AVKRYSNINGEN)).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Begrunnelse' })).toHaveValue(BEGRUNNELSEN);
  }
);

it.each([
  ['har fått en ny versjon', true],
  ['har den samme versjonen', false],
])(
  'er kontrakten blitt inaktiv, og saken %s, står serverens grunn over utkastet, som kan leses og ikke sendes (DL-U17 punkt 10)',
  async (_, nyVersjon) => {
    const { kjernesak, avvisningen } = await kontrollertKrav({
      rule: 'KONTRAKT_INAKTIV',
      nyVersjon,
    });
    await trykk('Send til byggherren');

    expect(await screen.findByText(avvisningen)).toBeVisible();
    expect(kjernesak.kontraktAktiv).toBe(false);
    expect(screen.queryByRole('checkbox', AVKRYSNINGEN)).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Begrunnelse' })).toBeNull();
    expect(screen.getByText(BEGRUNNELSEN)).toBeVisible();
  }
);

it('går avsenderen ut av brevet og tilbake mens saken hentes etter avvisningen, står serverens grunn i skjemaet når hentingen feiler', async () => {
  const henting = port();
  const { kjernesak, send, avvisningen } = await kontrollertKrav({
    rule: 'ANNEN_BREVTEKST',
    feiler: 'KOE-2',
    henting: henting.vent,
  });
  await trykk('Send til byggherren');
  await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
  await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
  await trykk('Fortsett utkastet');
  expect(kjernesak.sender, 'kontrollsak: saken hentes fortsatt').toBe(true);
  henting.aapne();

  expect(await screen.findByText(avvisningen)).toBeVisible();
  expect(screen.queryByRole('checkbox', AVKRYSNINGEN)).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Begrunnelse' })).toHaveValue(BEGRUNNELSEN);
});

it.each([
  ['blir i brevet', false],
  ['går ut av brevet og tilbake mens det sendes', true],
])(
  'lages det samme brevet på nytt etter avvisningen, må avsenderen kontrollere det igjen når avsenderen %s (LV-U2)',
  async (_, gaarUt) => {
    const sending = port();
    const { send } = await kontrollertKrav({ rule: 'ANNEN_BREVTEKST', sending: sending.vent });
    await trykk('Send til byggherren');
    if (gaarUt) {
      await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
      await trykk('Fortsett utkastet');
    }
    sending.aapne();

    expect(await screen.findByRole('alert')).toHaveTextContent(GRUNNENE.ANNEN_BREVTEKST!);
    expect(screen.getByRole('checkbox', AVKRYSNINGEN)).not.toBeChecked();
    await trykk('Send til byggherren');
    expect(send, 'brevet er ikke kontrollert på nytt').toHaveBeenCalledOnce();
    await kryssAv();
    await trykk('Send til byggherren');
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
  }
);

/** Avsenderen går ut av kravet mens det sendes, og kontrollerer et innlegg. */
async function sendKravetOgKontrollerInnlegget() {
  await trykk('Send til byggherren');
  await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
  await trykk('Send innlegg');
  await fireEvent.input(screen.getByRole('textbox', { name: 'Tittel' }), {
    target: { value: 'Møtet' },
  });
  await fireEvent.input(screen.getByRole('textbox', { name: 'Tekst' }), {
    target: { value: 'Vi viser til møtet.' },
  });
  await trykk(HOVEDLINJER.seBrevet);
  await kryssAv();
}

it('et annet brev får ikke grunnen til kravet som ble avvist mens det sto i brevkontrollen (DL-U17 punkt 10)', async () => {
  const sending = port();
  const { kjernesak, send, avvisningen } = await kontrollertKrav({
    rule: 'KONTRAKT_INAKTIV',
    sending: sending.vent,
  });
  await sendKravetOgKontrollerInnlegget();
  sending.aapne();
  await vi.waitFor(() => expect(kjernesak.sender).toBe(false));
  expect(await screen.findByText(avvisningen), 'kontrollsak: kravet er avvist').toBeVisible();
  await trykk('Send til byggherren');

  expect(await screen.findByText(MOTTATT.sakenEndret)).toBeVisible();
  expect(screen.queryByText(avvisningen)).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Tekst' })).toHaveValue('Vi viser til møtet.');
  expect(send, 'innlegget er ikke sendt').toHaveBeenCalledOnce();
});

it('avvisningen av kravet står ikke over innlegget når avsenderen har sendt det med et usikkert utfall', async () => {
  const sending = port();
  const { kjernesak, send, avvisningen } = await kontrollertKrav({
    rule: 'KONTRAKT_INAKTIV',
    nyVersjon: false,
    sending: sending.vent,
  });
  await sendKravetOgKontrollerInnlegget();
  sending.aapne();
  await vi.waitFor(() => expect(kjernesak.sender).toBe(false));
  expect(await screen.findByText(avvisningen), 'kontrollsak: kravet er avvist').toBeVisible();
  send.mockRejectedValue(new ApiError(0, 'Nettbrudd.'));
  await trykk('Send til byggherren');

  expect(await screen.findByRole('button', { name: 'Prøv å sende igjen' })).toBeVisible();
  expect(screen.queryByText(avvisningen)).toBeNull();
});
