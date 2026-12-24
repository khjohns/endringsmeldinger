/**
 * Brevkontrollen og nettleserhistorikken i saken. Kilden er «Forventet» i #3352: et brev bygget av
 * et utkast som er endret etterpå, kan ikke sendes, og Tilbake viser utkastet slik det står.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Part, Spor } from '#kjerne/typer.ts';

const side = $state<{
  route: { id: string };
  url: URL;
  state: Record<string, unknown>;
  params: Record<string, string>;
}>({
  route: { id: '/[prosjektId]/[sakId]' },
  url: new URL('http://localhost/p/s'),
  state: {},
  params: {},
});
let stabel: Record<string, unknown>[] = [{}];
let sted = 0;

vi.mock('$app/state', () => ({ page: side }));
vi.mock('$app/navigation', () => ({
  goto: vi.fn(
    async (_href: string, valg: { state: Record<string, unknown>; replace?: boolean }) => {
      if (!valg.replace) sted += 1;
      stabel = [...stabel.slice(0, sted), valg.state];
      side.state = valg.state;
    }
  ),
}));
const { default: Vardensak } = await import('../Vardensak.svelte');
const { registrerOppsett } = await import('./vardenOppsett.ts');
registrerOppsett();

async function gaa(steg: number) {
  sted = Math.max(0, Math.min(stabel.length - 1, sted + steg));
  side.state = stabel[sted]!;
  flushSync();
}
afterEach(() => {
  stabel = [{}];
  sted = 0;
  side.state = {};
});

async function saken(part: Part, forloep: string, punkt: string, spor: Spor, vent?: Promise<void>) {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: async (...a) => {
      await vent;
      return demosak.send(...a);
    },
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
}
const skriv = (navn: string | RegExp, value: string) =>
  fireEvent.input(screen.getByRole('textbox', { name: navn }), { target: { value } });
const trykk = async (navn: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name: navn }));
const tilSporet = (navn: RegExp) =>
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' })).getByRole(
      'button',
      { name: navn }
    )
  );

async function innleggTilKontrollen(vent?: Promise<void>) {
  await saken('TE', 'BF-01', 'te-har-mottatt-svaret', 'vederlag', vent);
  await trykk('Send innlegg');
  await skriv('Tittel', 'Møtet');
  await skriv('Tekst', 'GAMMEL TEKST');
  await trykk('Se brevet før sending');
  expect(await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeVisible();
}

describe('tilbake i nettleseren etter at utkastet er endret (#3352)', () => {
  it('innlegget: brevkontrollen med den eldre teksten kommer ikke tilbake', async () => {
    await innleggTilKontrollen();
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    await skriv('Tekst', 'NY TEKST');
    for (let i = 0; i < 2; i++) {
      await gaa(-1);
      expect(screen.queryByText('GAMMEL TEKST')).toBeNull();
    }
    expect(screen.getByRole('textbox', { name: 'Tekst' })).toHaveValue('NY TEKST');
  });

  it('svaret: brevkontrollen med det eldre valget kommer ikke tilbake', async () => {
    await saken('BH', 'BF-01', 'bh-har-mottatt-vederlagskravet', 'vederlag');
    const { bhSvarerIVarden } = await import('./vardenOppsett.ts');
    await bhSvarerIVarden();
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    await skriv('Beløpet du godkjenner', '70 000');
    await gaa(-1);
    await gaa(-1);
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Beløpet du godkjenner' })).toHaveValue('70 000');
  });

  it('kravet: brevkontrollen med det eldre beløpet kommer ikke tilbake', async () => {
    await saken('TE', 'BF-01', 'te-har-mottatt-svaret', 'vederlag');
    await trykk('Oppdater kravet');
    await fireEvent.click(await screen.findByRole('button', { name: /^Forbehold/ }));
    await skriv(/Forbehold/, 'GAMMELT FORBEHOLD');
    await trykk('Se brevet før sending');
    expect(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    ).toBeVisible();
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    await skriv(/Forbehold/, 'NYTT FORBEHOLD');
    await gaa(-1);
    await gaa(-1);
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
    expect(screen.getByRole('textbox', { name: /Forbehold/ })).toHaveValue('NYTT FORBEHOLD');
  });

  it('hopp flere steg tilbake og fram viser aldri en eldre brevkontroll', async () => {
    await innleggTilKontrollen();
    await tilSporet(/^Fristforlengelse/);
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    await skriv('Tekst', 'NY TEKST');
    for (const steg of [-3, 1, 2, -2, -9, 2, 9]) {
      await gaa(steg);
      expect(screen.queryByText('GAMMEL TEKST'), `etter ${steg}`).toBeNull();
    }
  });

  it('Tilbake i nettleseren fra skjemaet flytter fokus til overskriften på siden for sporet (#3301)', async () => {
    await saken('TE', 'BF-01', 'te-har-mottatt-svaret', 'vederlag');
    await trykk('Send innlegg');
    screen.getByRole('textbox', { name: 'Tittel' }).focus();
    await gaa(-1);
    await vi.waitFor(() =>
      expect(screen.getByRole('heading', { name: /^Vederlagsjustering/, level: 2 })).toHaveFocus()
    );
  });

  it('Tilbake mens svaret sendes, viser brevet til det er sendt, og så kvitteringen', async () => {
    let lagre!: () => void;
    const vent = new Promise<void>((r) => (lagre = r));
    await saken('BH', 'BF-01', 'bh-har-mottatt-vederlagskravet', 'vederlag', vent);
    const { bhSvarerIVarden } = await import('./vardenOppsett.ts');
    await bhSvarerIVarden();
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await trykk('Send til totalentreprenøren');
    await tilSporet(/^Fristforlengelse/);
    await gaa(-1);
    expect(screen.queryByRole('textbox', { name: 'Beløpet du godkjenner' })).toBeNull();
    expect(screen.getByRole('button', { name: /Sender/ })).toBeVisible();
    lagre();
    await screen.findByText(/er sendt til/);
    expect(screen.queryByRole('radio', { name: 'Deler' })).toBeNull();
  });
});

describe('utkastet kan ikke endres mens brevet sendes (svaret 24.12 i #3344, punkt 2 i «Forventet» i #3352)', () => {
  /** Sendingen venter til `avgjoer` kalles, og feiler når den får en feil. */
  function sendingen() {
    let ferdig!: () => void;
    let feil!: (e: Error) => void;
    const vent = new Promise<void>((r, avvis) => ((ferdig = r), (feil = avvis)));
    return { vent, ferdig, feil };
  }
  async function send(knapp: string) {
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await trykk(knapp);
  }
  const sender = () => screen.getByRole('button', { name: /Sender/ });
  const utkastkortet = () => screen.queryByRole('region', { name: 'Utkast' });

  it('innlegget: Tilbake, kortet og «Send innlegg» viser brevet med «Sender …», og resten av saken kan brukes', async () => {
    const { vent, ferdig } = sendingen();
    await innleggTilKontrollen(vent);
    await send('Send til byggherren');
    await gaa(-1);
    expect(sender()).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Tekst' })).toBeNull();
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    expect(sender()).toBeVisible();
    await tilSporet(/Forholdet/);
    await trykk('Send innlegg');
    expect(sender()).toBeVisible();
    ferdig();
    expect(await screen.findByText(/er sendt til/)).toBeVisible();
    await trykk('Tilbake til saken');
    expect(utkastkortet()).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  });

  it('lenken over brevet går til sporet mens brevet sendes', async () => {
    const { vent, ferdig } = sendingen();
    await innleggTilKontrollen(vent);
    await send('Send til byggherren');
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til vederlagsjusteringen' }));
    expect(utkastkortet()).not.toBeNull();
    ferdig();
    expect(await screen.findByText(/er sendt til/)).toBeVisible();
    expect(utkastkortet()).toBeNull();
  });

  it('et annet utkast kan skrives mens brevet sendes, og står når det er sendt', async () => {
    const { vent, ferdig } = sendingen();
    await innleggTilKontrollen(vent);
    await send('Send til byggherren');
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Oppdater kravet');
    await fireEvent.click(await screen.findByRole('button', { name: /^Forbehold/ }));
    await skriv(/Forbehold/, 'FORBEHOLDET');
    ferdig();
    expect(await screen.findByText(/er sendt til/)).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Forbehold/ })).toHaveValue('FORBEHOLDET');
  });

  it('feiler sendingen etter at parten kom tilbake til brevet, står feilen der, og utkastet kan endres', async () => {
    const { vent, feil } = sendingen();
    await innleggTilKontrollen(vent);
    await send('Send til byggherren');
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    feil(new Error('Serveren svarte ikke.'));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Sender/ })).toBeNull();
    await gaa(-1);
    await trykk('Fortsett utkastet');
    expect(screen.getByRole('textbox', { name: 'Tekst' })).toHaveValue('GAMMEL TEKST');
    await skriv('Tekst', 'NY TEKST');
    expect(screen.getByRole('textbox', { name: 'Tekst' })).toHaveValue('NY TEKST');
  });

  it('feiler sendingen mens parten er på en annen side, står feilen der, og brevet sendes med samme utkast', async () => {
    const { vent, feil } = sendingen();
    await innleggTilKontrollen(vent);
    await send('Send til byggherren');
    await tilSporet(/^Fristforlengelse/);
    feil(new Error('Serveren svarte ikke.'));
    expect(
      await screen.findByText(/^Brevet ble ikke sendt|^Det er usikkert om brevet/)
    ).toBeVisible();
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    expect(screen.getByRole('textbox', { name: 'Tekst' })).toHaveValue('GAMMEL TEKST');
  });

  it('brevkontrollen for et annet brev sier ikke «Sender …»', async () => {
    const { vent, ferdig } = sendingen();
    await innleggTilKontrollen(vent);
    await send('Send til byggherren');
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Oppdater kravet');
    await fireEvent.click(await screen.findByRole('button', { name: /^Forbehold/ }));
    await skriv(/Forbehold/, 'FORBEHOLDET');
    await trykk('Se brevet før sending');
    expect(await screen.findByRole('button', { name: 'Send til byggherren' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Sender/ })).toBeNull();
    ferdig();
    expect(await screen.findByText(/er sendt til/)).toBeVisible();
  });

  it('kvitteringen får fokus når kortet for brevet hadde det', async () => {
    const { vent, ferdig } = sendingen();
    await innleggTilKontrollen(vent);
    await send('Send til byggherren');
    await tilSporet(/^Vederlagsjustering/);
    (await screen.findByRole('button', { name: 'Fortsett utkastet' })).focus();
    ferdig();
    const kvitteringen = await screen.findByText(/er sendt til/);
    await vi.waitFor(() => expect(document.activeElement).toContainElement(kvitteringen));
  });
});
