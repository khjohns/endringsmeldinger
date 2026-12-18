/**
 * TEs korrigering av datoen i Varden (#1615), med brukerforløpene BF-02A, BF-02C og BF-02D og
 * kjernen i minnet. TE velger «Korriger når pålegget ble mottatt» over brevet med datoen, skriver den nye datoen,
 * kontrollerer brevet i brevkontrollen og sender det. Kontrollene ved kontrollpunktene er
 * forløpets, med kilde (`kontrollerEtter`). Forventningene i visningen viser til U-punktene i
 * bestillingen `docs/domenetabell/brukerforlop/BF-02A.md`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { finnForloep, type Demosak, type Startjournal } from '#lib/kjernesak/demosak.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  finn,
  kjoerBrukerforloep,
  kontrollpunkt,
  somForloep,
  startjournal,
} from '#kjerne/tester/brukerforloep.ts';
import { kontrollerEtter } from '#kjerne/tester/kjoerer.ts';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import { FORHOLDET, KORRIGERING } from '../tekster';

const paastand = (holder: boolean, melding: string) => expect(holder, melding).toBe(true);
const FORKLARING = 'Pålegget står i referatet fra byggemøtet 20.09.';

function aapne(forloep: string, punkt: string) {
  let demosak: Demosak | null = null;
  render(Demoforloep, {
    forloep: finnForloep(forloep)!,
    punkt,
    onpunkt: () => {},
    onstart: (d: Demosak) => (demosak = d),
  });
  return () => demosak!;
}

const versjonVed = (forloep: string, punkt: string) =>
  finnForloep(forloep)!.kontrollpunkter.find((p) => p.id === punkt)!.versjon;
const nyeRader = (demosak: Demosak, etter: number): Journalrad[] =>
  demosak.journal().filter((r) => r.versjon > etter);
/** Teksten som bekrefter sendingen. */
const kvitteringen = () =>
  screen
    .getAllByRole('status')
    .map((e) => e.textContent ?? '')
    .join(' ');
const demopanel = () =>
  within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
const traaden = async () =>
  within(await screen.findByRole('list', { name: 'Brevene i saken, nyeste først' }));
/** Raden for brevet med nummeret `n` i tråden. */
const raden = async (n: number) =>
  [...(await traaden()).getAllByRole('listitem')].find(
    // Datolinja begynner med brevnummeret (system.md, «Brevtråden, versjon 2»).
    (li) => li.querySelector(':scope > .rad .nr')?.textContent === `brev ${n}`
  )!;
/** Raden for brevet med nummeret `n`, åpnet: bare det åpne brevet viser datoopplysningen. */
const innlegget = async (n: number) => {
  const les = (await raden(n)).querySelector<HTMLElement>('[data-les]');
  if (les && !les.closest('[aria-current="true"]')) await fireEvent.click(les);
  return within(await raden(n));
};

/**
 * Lenken i verktøylinja over brevet med nummeret `n`, som åpnes først. Tråden har ikke lenken
 * (oppdragsgiver 18.12 i #3087).
 */
async function korrigeringslenken(n = 1) {
  await innlegget(n);
  expect((await traaden()).queryByRole('button', { name: /^Korriger (når|datoen)/ })).toBeNull();
  return screen.getByRole('button', { name: 'Korriger når pålegget ble mottatt' });
}

async function tilForholdet() {
  await fireEvent.click(await screen.findByRole('button', { name: /^Irregulær endring/ }));
}

async function skrivDatoen(dato: string) {
  await fireEvent.input(screen.getByLabelText('Ny dato for når pålegget ble mottatt'), {
    target: { value: dato },
  });
}

/** TE går fra datoen i brevtråden til brevkontrollen. Gir avsnittene i brevet. */
async function teKorrigerer(dato: string, forklaring?: string): Promise<string[]> {
  await tilForholdet();
  await fireEvent.click(await korrigeringslenken());
  await skrivDatoen(dato);
  if (forklaring)
    await fireEvent.input(screen.getByRole('textbox', { name: 'Forklaring, Valgfri' }), {
      target: { value: forklaring },
    });
  await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
  const brev = await screen.findByRole('article', {
    name: 'Korrigering av datoen pålegget ble mottatt i sak KOE-17',
  });
  return [...within(brev).getByTestId('laast-tekst').querySelectorAll('p')].map(
    (p) => p.textContent ?? ''
  );
}

async function sendKorrigeringen() {
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
  await fireEvent.click(screen.getByRole('button', { name: 'Send korrigeringen til byggherren' }));
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Ingen nettverk.'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('TE korrigerer datoen i Varden (BF-02A, BF-02C, BF-02D)', () => {
  it('BF-02A: TE korrigerer ved datoen gjennom brevkontrollen, og kontrollene etter korrigeringen holder (MM-U59 punkt 10–11, U-1–U-4)', async () => {
    const BF = finn('BF-02A');
    const punkt = kontrollpunkt(BF, 'te-har-mottatt-svaret');
    const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt.id, paastand });
    const demosak = aapne('BF-02A', punkt.id);
    bane.journal = async () => demosak().journal();

    const vist = await teKorrigerer('2026-09-20', FORKLARING);
    // U-3, D-1: brevet ordrett før sending, med henvisningen til brevet med opplysningen, og
    // forklaringen under den vedtatte teksten (MM-U53).
    expect(vist[0]).toBe(
      'Totalentreprenøren oppgir nå at pålegget ble mottatt 20. september 2026. I brev K201-KOE-017-01 av 1. oktober 2026 oppga totalentreprenøren 15. september 2026.'
    );
    const brevet = screen.getByRole('article', {
      name: 'Korrigering av datoen pålegget ble mottatt i sak KOE-17',
    });
    expect(within(brevet).getByText(FORKLARING)).toBeTruthy();
    const kontrollen = screen.getByRole('region', { name: 'Sending' });
    expect(within(kontrollen).getByText('Viser til')).toBeTruthy();
    expect(kontrollen.textContent).toMatch(/Svaret i brev 2 står som før\./);

    await sendKorrigeringen();
    const foer = versjonVed('BF-02A', punkt.id);
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    const [rad] = nyeRader(demosak(), foer);
    expect(rad.aktor_rolle).toBe('TE');
    const frosset = rad.data.brevtekst as { laast: string; utdypning?: string }[];
    expect(frosset[0].laast).toBe(vist[0]);
    expect(frosset[0].utdypning).toBe(FORKLARING);
    k.registrer(BF.steg![2], [rad]);
    await kontrollerEtter(somForloep(BF), 3, k, paastand);

    // U-4: kvitteringen sier hvilken dato som står i saken (oppdragsgiver 01.12).
    await vi.waitFor(() =>
      expect(kvitteringen()).toMatch(
        /Det står nå i saken at pålegget ble mottatt 20\. september 2026\./
      )
    );
    expect(kvitteringen()).not.toMatch(/står som de ble sendt/);
    // U-1: handlingen står ved den siste opplysningen, ikke ved den første.
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    const foerste = await innlegget(1);
    expect(screen.queryByRole('button', { name: /^Korriger når/ })).toBeNull();
    expect(
      foerste.getByText(/15\. september 2026 ifølge totalentreprenøren\. Korrigert i brev 3\./)
    ).toBeTruthy();
    expect(await korrigeringslenken(3)).toHaveAttribute('data-datohandling');
    // U-5: ved svaret står TEs siste opplysning da svaret ble sendt, uten å si hva svaret mente
    // (designdelen i MM-U59; oppdragsgiver 16.11 i #2093: «A: linje etter korrigering»).
    const svaret = (await innlegget(2)).getByRole('heading').closest('li')!.textContent!;
    expect(svaret.replace(/\s+/g, ' ')).toContain(
      'Da byggherren sendte svaret, hadde totalentreprenøren oppgitt 15. september 2026 som datoen pålegget ble mottatt (brev 1). Totalentreprenøren korrigerte datoen i brev 3.'
    );
    expect(svaret).not.toMatch(/gjaldt|20\. september 2026/);
  });

  it('uten en senere korrigering står ingen linje om opplysningen ved svaret (oppdragsgiver 16.11 i #2093: «A: linje etter korrigering»)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await tilForholdet();
    expect((await innlegget(2)).getByRole('heading').closest('li')!.textContent).not.toMatch(
      /opplysning|Da byggherren sendte svaret/
    );
  });

  it('BF-02A: BH ser den nye og den tidligere datoen, at svaret står som det ble sendt, og ingenting om at varselet nå kom i tide (U-5, U-6, MM-U50)', async () => {
    aapne('BF-02A', 'korrigeringen-er-sendt');
    await fireEvent.click(demopanel().getByRole('radio', { name: 'BH' }));
    await tilForholdet();
    const korrigeringen = await innlegget(3);
    expect(
      korrigeringen.getByText(
        /20\. september 2026 ifølge totalentreprenøren\. Korrigerer datoen i brev 1, som var 15\. september 2026\./
      )
    ).toBeTruthy();
    expect(
      korrigeringen.getByText(
        'Svaret i brev 2 står som før. Byggherren kan ta stilling til den nye datoen i et senere svar.'
      )
    ).toBeTruthy();
    expect(korrigeringen.queryByText(/venter/)).toBeNull();
    expect(screen.queryByRole('button', { name: /^Korriger når/ })).toBeNull();
    // MM-U50: påberopelsen står, og visningen sier ikke at varselet nå kom i tide.
    expect(
      within(screen.getByRole('region', { name: 'Påberopelsen og svaret' })).getByText(
        /varselet etter punkt 32\.2 i brev 1 kom for sent/
      )
    ).toBeTruthy();
    expect(document.querySelector('main')!.textContent).not.toMatch(
      /nå kom i tide|likevel i tide|varslet i tide|godkjenner at varselet/
    );
    // G-7: begge opplysningene står i tråden, ved brevet de ble oppgitt i (U-8 i BF-44: oversikten
    // har ikke en egen tidslinje).
    expect(
      (await innlegget(1)).getByText(/15\. september 2026 ifølge totalentreprenøren\./)
    ).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Tidslinje/ })).toBeNull();
  });

  it('en uendret dato, en dato etter dagens dato og et tomt felt stoppes i skjemaet med det som hindrer, og brevet vises ikke (U-3, D-4)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await tilForholdet();
    await fireEvent.click(await korrigeringslenken());
    const se = () => fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    const felt = () => screen.getByLabelText('Ny dato for når pålegget ble mottatt');

    await se();
    expect(felt()).toHaveAccessibleDescription(/Skriv datoen pålegget ble mottatt\./);
    await skrivDatoen('2026-09-15');
    await se();
    expect(felt()).toHaveAccessibleDescription(
      /Datoen er den samme som i brev 1, 15\. september 2026\./
    );
    expect(felt()).toHaveAttribute('aria-invalid', 'true');
    await skrivDatoen('2999-01-01');
    await se();
    expect(felt()).toHaveAccessibleDescription(/Datoen er etter dagens dato\./);
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('datoen og forklaringen står når TE går tilbake fra brevkontrollen, og «Forkast utkast» tømmer dem etter dialogen (U-3, #2119)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await teKorrigerer('2026-09-20', FORKLARING);
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til utkastet' }));
    expect(screen.getByLabelText('Ny dato for når pålegget ble mottatt')).toHaveValue('2026-09-20');
    expect(screen.getByRole('textbox', { name: 'Forklaring, Valgfri' })).toHaveValue(FORKLARING);
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    const dialogen = within(screen.getByRole('dialog', { name: 'Forkaste utkastet?' }));
    expect(
      dialogen.getByText(
        'Datoen og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.'
      )
    ).toBeTruthy();
    await fireEvent.click(dialogen.getByRole('button', { name: 'Forkast utkast' }));
    await vi.waitFor(() => expect(kvitteringen()).toMatch(/Utkastet er forkastet/));
    await fireEvent.click(await korrigeringslenken());
    expect(screen.getByLabelText('Ny dato for når pålegget ble mottatt')).toHaveValue('');
  });

  it('skjemaet har utkastkortet og sier hvilken opplysning som korrigeres, og at den nye datoen står i saken etter sendingen (U-2, svaret på S-4b i BF-10; oppdragsgiver 01.12)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await tilForholdet();
    await fireEvent.click(await korrigeringslenken());
    const skjema = within(screen.getByRole('form'));
    expect(skjema.getByRole('heading', { level: 2 }).textContent).toMatch(/^Korrigering av datoen/);
    // Stempelet står i panelet på stor skjerm og ved tittelen på smal (#2947).
    expect(screen.getByText('Utkast · ikke sendt')).toBeTruthy();
    expect(skjema.getByText(/^Brev \d+$/)).toBeTruthy();
    expect(
      skjema.getByText('15. september 2026, oppgitt som datoen pålegget ble mottatt')
    ).toBeTruthy();
    expect(
      skjema.getByText('Den nye datoen står i saken etter at korrigeringen er sendt.')
    ).toBeTruthy();
    // Brevet står ikke ved siden av mens TE skriver (S-4b A).
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('brevet datoen er oppgitt i, åpnes ved siden av med verktøylinja fra sporsiden, og «Lukk brevet» gir panelet tilbake (oppdragsgiver 18.12 i #3066)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await tilForholdet();
    await fireEvent.click(await korrigeringslenken());
    const lenken = within(document.querySelector('.gjelder') as HTMLElement).getByRole('button');
    expect(lenken.getAttribute('aria-expanded')).toBe('false');
    await fireEvent.click(lenken);
    const brevet = within(screen.getByRole('region', { name: 'Brevet' }));
    expect(brevet.getByRole('article')).toBeTruthy();
    expect(brevet.getByRole('button', { name: 'Neste oppføring' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Tidslinje/ })).toBeNull();
    await fireEvent.click(brevet.getByRole('button', { name: 'Lukk brevet' }));
    expect(screen.queryByRole('region', { name: 'Brevet' })).toBeNull();
    await waitFor(() => expect(lenken).toHaveFocus());
  });

  it('korrigeringen har ikke hilsenen, som de andre skjemaene (#3020 punkt 5)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await tilForholdet();
    await fireEvent.click(await korrigeringslenken());
    expect(within(screen.getByRole('form')).queryByText('Med vennlig hilsen')).toBeNull();
  });

  it('«Se brevet før sending» står nederst i skjemaet og ikke i panelet, og steget «Kontroller og send» gjør det samme (#3065)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await tilForholdet();
    await fireEvent.click(await korrigeringslenken());
    expect(screen.getAllByRole('button', { name: 'Se brevet før sending' })).toHaveLength(1);
    expect(
      within(screen.getByRole('form')).getByRole('button', { name: 'Se brevet før sending' })
    ).toBeTruthy();
    // Steget med et tomt datofelt stopper i skjemaet, som knappen (U-3).
    await fireEvent.click(screen.getByRole('button', { name: /Kontroller og send/ }));
    expect(
      screen.getByLabelText('Ny dato for når pålegget ble mottatt')
    ).toHaveAccessibleDescription(/Skriv datoen pålegget ble mottatt\./);
  });

  it('korrigeringen står i verktøylinja over brevet, ikke i en liste med handlinger (U-1, #1615, #3087)', async () => {
    aapne('BF-02A', 'te-har-mottatt-svaret');
    await tilForholdet();
    await screen.findByRole('list', { name: 'Brevene i saken, nyeste først' });
    const rader = [...document.querySelectorAll('[data-handling]')].map((r) => r.textContent);
    expect(rader.length).toBeGreaterThan(0);
    expect(rader.filter((t) => /Korriger|Handlingen korrigere/.test(t ?? ''))).toEqual([]);
  });

  it('BF-02C: TE korrigerer i stedet for å sende en ny versjon, og kontrollene etter korrigeringen holder (MM-U59, LV-U54)', async () => {
    const BF = finn('BF-02C');
    const punkt = kontrollpunkt(BF, 'te-vil-sende-ny-versjon');
    const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt.id, paastand });
    const demosak = aapne('BF-02C', punkt.id);
    bane.journal = async () => demosak().journal();
    await teKorrigerer('2026-09-20');
    await sendKorrigeringen();
    const foer = versjonVed('BF-02C', punkt.id);
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    k.registrer(BF.steg![2], nyeRader(demosak(), foer));
    await kontrollerEtter(somForloep(BF), 3, k, paastand);
  });

  it('BF-02D: i den lukkede saken står korrigeringen ved datoen med at den ikke endrer utfallet, og kvitteringen sier at saken står lukket (MM-U51, GR-U27, U-6)', async () => {
    const BF = finn('BF-02D');
    const punkt = kontrollpunkt(BF, 'saken-er-lukket');
    const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt.id, paastand });
    const demosak = aapne('BF-02D', punkt.id);
    bane.journal = async () => demosak().journal();
    await tilForholdet();
    expect(
      (await innlegget(1)).getByText(
        /Saken står lukket\. Korrigeringen endrer ikke utfallet\. Byggherren kan ta stilling til den nye datoen i et innlegg\./
      )
    ).toBeTruthy();
    await teKorrigerer('2026-09-20');
    expect(screen.getByRole('region', { name: 'Sending' }).textContent).toMatch(
      /Saken står lukket\. Korrigeringen endrer ikke utfallet/
    );
    await sendKorrigeringen();
    const foer = versjonVed('BF-02D', punkt.id);
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    k.registrer(BF.steg![3], nyeRader(demosak(), foer));
    await kontrollerEtter(somForloep(BF), 4, k, paastand);
    await vi.waitFor(() =>
      expect(kvitteringen()).toMatch(/Saken står lukket\. Utfallet er det samme\./)
    );
    // Teksten om den lukkede saken står én gang ved korrigeringen.
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    expect((await innlegget(4)).getAllByText(/^Saken står lukket\. Korrigeringen/)).toHaveLength(1);
  });

  it('i en åpen sak uten svar fra byggherren har korrigeringen ingen tekst om svaret, og kvitteringen nevner ikke et svar (U-2, U-4)', () => {
    expect(FORHOLDET.korrigeringenStaar(false, null)).toBeNull();
    expect(KORRIGERING.kvittering('2026-09-20', 'paalegg_mottatt', false)).toBe(
      'Korrigeringen er sendt til byggherren. Det står nå i saken at pålegget ble mottatt 20. september 2026.'
    );
  });
});

describe('meldingen under korrigeringen er den som gjaldt da den ble sendt (#2523, MM-U50)', () => {
  /** BF-02-forløpet med stegene i `steg` (nummer i BF-02D) og et kontrollpunkt etter det siste. */
  async function forloepet(steg: (number | 'trekk')[], fra = 'BF-02D'): Promise<Startjournal> {
    const BF = finn(fra);
    return startjournal({
      ...BF,
      id: `${fra}-${steg.join('-')}`,
      steg: steg.map((n) =>
        n === 'trekk' ? { handling: 'trekk', spor: 'forhold' } : BF.steg![n - 1]
      ),
      kontrollpunkter: [
        { id: 'slutt', etter: steg.length, beskrivelse: '', kontroller: [], forstaaelse: [] },
      ],
    } as typeof BF);
  }
  function vis(sj: Startjournal) {
    render(Demoforloep, { forloep: sj, punkt: 'slutt', onpunkt: () => {}, onstart: () => {} });
  }

  it('korrigeringen sendt før TE godtok avslaget, sier at svaret står (MM-U50, GR-U27)', async () => {
    // BF-02D: avslaget i brev 2, korrigeringen i brev 3 mens saken er åpen, aksepten i brev 4.
    vis(await forloepet([1, 2, 4, 3]));
    await tilForholdet();
    const korrigeringen = await innlegget(3);
    expect(
      korrigeringen.getByText(
        'Svaret i brev 2 står som før. Byggherren kan ta stilling til den nye datoen i et senere svar.'
      )
    ).toBeTruthy();
    expect(korrigeringen.queryByText(/^Saken står lukket/)).toBeNull();
    // Kontrollsak: korrigeringen etter aksepten står i den lukkede saken.
    cleanup();
    vis(await forloepet([1, 2, 3, 4]));
    await tilForholdet();
    expect((await innlegget(4)).getByText(/^Saken står lukket\. Korrigeringen/)).toBeTruthy();
  });

  it('korrigeringen sendt før TE trakk påberopelsen, sier at svaret står (MM-U50, GR-U5)', async () => {
    // BF-02A: svaret i brev 2, korrigeringen i brev 3 mens saken er åpen, trekket i brev 4.
    vis(await forloepet([1, 2, 3, 'trekk'], 'BF-02A'));
    await tilForholdet();
    const korrigeringen = await innlegget(3);
    expect(korrigeringen.queryByText(/^Saken står lukket/)).toBeNull();
    expect(
      korrigeringen.getByText(
        'Svaret i brev 2 står som før. Byggherren kan ta stilling til den nye datoen i et senere svar.'
      )
    ).toBeTruthy();
    // MM-U68: etter trekket avvises korrigeringen, så den lukkede saken har ingen korrigering
    // etter trekket. Korrigeringen i en sak lukket av et godtatt avslag prøves over (GR-U27).
  });
});
