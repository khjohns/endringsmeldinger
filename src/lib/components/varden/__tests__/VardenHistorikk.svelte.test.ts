/**
 * Brevkontrollen og nettleserhistorikken i saken. Kilden er «Forventet» i #3352: et brev bygget av
 * et utkast som er endret etterpå, kan ikke sendes, og Tilbake viser utkastet slik det står.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { ApiError } from '#lib/api/client.ts';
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

async function saken(
  part: Part,
  forloep: string,
  punkt: string,
  spor: Spor,
  vent?: Promise<void>,
  onsend?: (kommandoId: string) => void
) {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: async (...a) => {
      onsend?.(a[2]);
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

async function innleggTilKontrollen(vent?: Promise<void>, onsend?: (id: string) => void) {
  await saken('TE', 'BF-01', 'te-har-mottatt-svaret', 'vederlag', vent, onsend);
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
});

// Kilde: svaret 2.1.2027 (8 A i #3670) og #3352, punkt 2 i «Forventet».
describe('parten blir i brevet til serveren har svart', () => {
  afterEach(() => vi.useRealTimers());
  /** Sendingen venter til `ferdig` eller `feil` kalles. */
  function sendingen() {
    let ferdig!: () => void;
    let feil!: (e: Error) => void;
    const vent = new Promise<void>((r, avvis) => ((ferdig = r), (feil = avvis)));
    return { vent, ferdig, feil };
  }
  async function send(knapp = 'Send til byggherren') {
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    screen.getByRole('button', { name: knapp }).focus();
    await trykk(knapp);
  }
  const sender = () => screen.getByRole('button', { name: /Sender/ });
  const sporet = (navn: RegExp) =>
    within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' })).getByRole(
      'button',
      { name: navn }
    );
  const teksten = () => screen.getByRole('textbox', { name: 'Tekst' });

  it.each([
    ['et annet spor', () => tilSporet(/^Fristforlengelse/)],
    ['sporet brevet står i', () => tilSporet(/^Vederlagsjustering/)],
    ['Tilbake i nettleseren', () => gaa(-1)],
    ['to steg tilbake i nettleseren', () => gaa(-2)],
  ])('%s fører ikke ut av brevet mens det sendes, og så kommer kvitteringen', async (_, ut) => {
    const { vent, ferdig } = sendingen();
    await innleggTilKontrollen(vent);
    await send();
    await ut();
    expect(sender()).toBeVisible();
    expect(screen.getByText('GAMMEL TEKST')).toBeVisible();
    expect(screen.queryByRole('link', { name: /^Tilbake til/ })).toBeNull();
    ferdig();
    expect(await screen.findByText(/er sendt til/)).toBeVisible();
    await trykk('Tilbake til saken');
    expect(screen.queryByRole('region', { name: 'Utkast' })).toBeNull();
  });

  it('svaret: valgene kan ikke endres med Tilbake mens brevet sendes', async () => {
    const { vent, ferdig } = sendingen();
    await saken('BH', 'BF-01', 'bh-har-mottatt-vederlagskravet', 'vederlag', vent);
    const { bhSvarerIVarden } = await import('./vardenOppsett.ts');
    await bhSvarerIVarden();
    await send('Send til totalentreprenøren');
    await gaa(-1);
    expect(screen.queryByRole('textbox', { name: 'Beløpet du godkjenner' })).toBeNull();
    expect(sender()).toBeVisible();
    ferdig();
    await screen.findByText(/er sendt til/);
    expect(screen.queryByRole('radio', { name: 'Deler' })).toBeNull();
  });

  it('avvises brevet, står grunnen i brevet, og Tilbake viser utkastet, som kan endres', async () => {
    const { vent, feil } = sendingen();
    await innleggTilKontrollen(vent);
    await send();
    await gaa(-1);
    feil(new ApiError(422, 'Teksten er for lang.', { rule: 'FOR_LANG' }));
    expect(await screen.findByText('Teksten er for lang.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Sender/ })).toBeNull();
    await gaa(-1);
    expect(teksten()).toHaveValue('GAMMEL TEKST');
    await skriv('Tekst', 'NY TEKST');
    expect(teksten()).toHaveValue('NY TEKST');
  });

  it('svarer ikke serveren på 30 sekunder, er utfallet ukjent, og parten kan gå videre eller sende det samme brevet igjen', async () => {
    const idene: string[] = [];
    await innleggTilKontrollen(new Promise(() => {}), (id) => idene.push(id));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await send();
    await vi.advanceTimersByTimeAsync(29_000);
    await tilSporet(/^Fristforlengelse/);
    expect(sender()).toBeVisible();
    await vi.advanceTimersByTimeAsync(1_500);
    expect(screen.getByRole('alert')).toHaveTextContent('Vi vet ikke om brevet ble sendt');
    await trykk('Prøv å sende igjen');
    expect(idene).toEqual([idene[0], idene[0]]);
    await vi.advanceTimersByTimeAsync(30_500);
    await tilSporet(/^Fristforlengelse/);
    expect(screen.queryByText('GAMMEL TEKST')).toBeNull();
    await tilSporet(/^Vederlagsjustering/);
    await trykk('Fortsett utkastet');
    expect(teksten()).toHaveValue('GAMMEL TEKST');
  });

  it('fokus blir på knappen mens brevet sendes, sendingen er en statusmelding, og sporene sier at de ikke kan velges', async () => {
    const { vent, ferdig } = sendingen();
    await innleggTilKontrollen(vent);
    const meldt = () => screen.getAllByRole('status').map((x) => x.textContent?.trim());
    expect(meldt()).not.toContain('Sender …');
    await send();
    expect(sender()).toHaveFocus();
    expect(meldt()).toContain('Sender …');
    expect(sporet(/^Fristforlengelse/)).toHaveAttribute('aria-disabled', 'true');
    ferdig();
    await screen.findByText(/er sendt til/);
    expect(sporet(/^Fristforlengelse/)).not.toHaveAttribute('aria-disabled');
    await vi.waitFor(() => expect(document.body).not.toHaveFocus());
  });

  it('sporene i toppen, som vises på en smal skjerm, sier også at de ikke kan velges', async () => {
    const { vindusbredde } = await import('./vardenOppsett.ts');
    vindusbredde(1000);
    await innleggTilKontrollen(new Promise(() => {}));
    await send();
    const sporene = [...document.querySelectorAll('.sporrad button')];
    expect(sporene).toHaveLength(3);
    for (const k of sporene) expect(k).toHaveAttribute('aria-disabled', 'true');
  });
});
