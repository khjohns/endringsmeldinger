/** Felles oppsett for Varden-testene: demoforløpet BF-01 og hjelperne som flere testfiler bruker. */
import { afterEach, beforeEach, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, type Demosak } from '#lib/kjernesak/demosak.ts';
import { type Journalrad } from '#kjerne/typer.ts';
import { finn } from '#kjerne/tester/brukerforloep.ts';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';

export const BF = finn('BF-01');
export const START = finnForloep('BF-01')!;
export const paastand = (holder: boolean, melding: string) => expect(holder, melding).toBe(true);
export const BEGRUNNELSE = 'Varselet kom for sent. Subsidiært godtas 60 000 kr.';

export const versjonVed = (punkt: string) =>
  START.kontrollpunkter.find((p) => p.id === punkt)!.versjon;
export const nyeRader = (demosak: Demosak, etter: number): Journalrad[] =>
  demosak.journal().filter((r) => r.versjon > etter);

export function aapne(punkt: string) {
  let demosak: Demosak | null = null;
  render(Demoforloep, {
    forloep: START,
    punkt,
    onpunkt: () => {},
    onstart: (d: Demosak) => (demosak = d),
  });
  return () => demosak!;
}

export const demopanel = () =>
  within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));

/** BH svarer i Varden som i steg 4, og kommer til brevkontrollen. Gir teksten som vises. */
export async function bhSvarerIVarden(): Promise<string[]> {
  await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Nei, kravet er tapt' }));
  // #2190: varselet kan begrunnes under punktet før spørsmålene om vederlaget er besvart.
  const varselpunktet = screen
    .getByRole('group', { name: 'Ble det varslet uten ugrunnet opphold?' })
    .closest('section')!;
  await fireEvent.input(
    within(varselpunktet).getByRole('textbox', { name: /Varselet om vederlagsjustering/ }),
    {
      target: { value: BEGRUNNELSE },
    }
  );
  await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Deler' }));
  await fireEvent.input(await screen.findByRole('textbox', { name: 'Beløpet du godkjenner' }), {
    target: { value: '60 000' },
  });
  const tittel = within(varselpunktet).getByRole('heading').textContent!;
  // Svar A i #2719: seksjonene i svarskjemaet har ikke brevets nummer.
  expect(tittel).toMatch(/^Varselet om vederlagsjustering/);
  // Panelet har overskriften fra skjemaet, med henvisningen dempet ved siden av (#3016, #3021).
  const punktet = within(screen.getByRole('region', { name: 'Punktene i brevet' })).getByText(
    tittel
  );
  expect(punktet).toBeVisible();
  expect(punktet.nextElementSibling?.textContent).toMatch(/^pkt\.\s34\.1\.2$/);
  await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
  return avsnittene(
    await screen.findByRole('article', { name: 'Svar på krav om vederlagsjustering i sak KOE-17' })
  );
}

/**
 * Avsnittene i brevteksten slik de står i brevet på skjermen, uten ledeteksten over partens tekst,
 * som visningen setter og brevteksten ikke har (V4 i brevform C).
 */
export const avsnittene = (brev: HTMLElement) =>
  [...within(brev).getByTestId('laast-tekst').querySelectorAll('h3, p:not(.ledetekst)')].map(
    (p) => p.textContent ?? ''
  );

export async function sendBrevet(knapp: string) {
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
  await fireEvent.click(screen.getByRole('button', { name: knapp }));
}

/**
 * Lar `matchMedia` svare som i et vindu med bredden, for uttrykk med `min-width` og `max-width` i
 * px. Et annet uttrykk kaster, så testen ikke stille svarer usant på det.
 */
export function vindusbredde(bredde: number) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.split(' and ').every((del) => {
      const m = /^\((min|max)-width: (\d+)px\)$/.exec(del.trim());
      if (!m) throw new Error(`vindusbredde kjenner ikke medieuttrykket ${q}`);
      return m[1] === 'min' ? bredde >= Number(m[2]) : bredde <= Number(m[2]);
    }),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

export function registrerOppsett() {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Ingen nettverk.'))));
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}

/**
 * OV-U45: svarer «nei» på spørsmålet om svaret utenfor løsningen når skjemaet stiller det, så en
 * test av noe annet i svaret kan se brevet. Testene av spørsmålet står i `SvaretUtenfor.test.ts`.
 */
export async function svarNeiUtenfor() {
  const nei = screen.queryByRole('radio', { name: /^Nei, ikke på brev/ });
  if (nei instanceof HTMLInputElement && !nei.checked) await fireEvent.click(nei);
}
