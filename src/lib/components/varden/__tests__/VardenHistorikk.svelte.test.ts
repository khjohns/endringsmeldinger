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

  it('Tilbake til skjemaet mens svaret sendes, viser kvitteringen og ikke et tomt skjema når brevet er sendt', async () => {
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
    expect(screen.getByRole('textbox', { name: 'Beløpet du godkjenner' })).toHaveValue('60 000');
    lagre();
    await screen.findByText(/er sendt til/);
    expect(screen.queryByRole('radio', { name: 'Deler' })).toBeNull();
  });
});
