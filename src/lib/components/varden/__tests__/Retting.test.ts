/**
 * TEs retting av datoen for et varsel eller et krav lagt til som korrespondanse, i Varden (#1309),
 * med brukerforløpet BF-50 og kjernen i minnet: handlingen ved datoen i tråden, skjemaet og brevet
 * (variant A), datoene i tråden (variant D), stoppene i skjemaet (variant F), datoen som gjelder i
 * svarskjemaet og kravskjemaet, og en lukket sak (variant E). Kontrollene ved kontrollpunktene er
 * forløpets, med kilde (`kontrollerEtter`). Forventningene i visningen viser til U-punktene i
 * bestillingen `docs/domenetabell/brukerforlop/BF-50.md`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, type Demosak } from '#lib/kjernesak/demosak.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  finn,
  kjoerBrukerforloep,
  kontrollpunkt,
  somForloep,
} from '#kjerne/tester/brukerforloep.ts';
import { kontrollerEtter } from '#kjerne/tester/kjoerer.ts';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import Brevtraad from '#lib/components/varden/Brevtraad.svelte';
import Varseldatoer from '#lib/components/varden/Varseldatoer.svelte';
import { brevene, brevITraaden, datolinjene } from '#lib/components/varden/lesing.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';

const paastand = (holder: boolean, melding: string) => expect(holder, melding).toBe(true);
const FORKLARING = 'Varselet ble sendt 16.10.2026, ikke 14.10.2026.';
// Mellomrommet foran nummeret i den frosne tittelen kan være hardt (språkfila).
const TITTEL = /^Sendedatoen for varselet i sak KOE-17$/;

function aapne(punkt: string, side: 'TE' | 'BH') {
  let demosak: Demosak | null = null;
  render(Demoforloep, {
    forloep: finnForloep('BF-50')!,
    punkt,
    onpunkt: () => {},
    onstart: (d: Demosak) => (demosak = d),
  });
  fireEvent.click(demopanel().getByRole('radio', { name: side }));
  return () => demosak!;
}

const versjonVed = (punkt: string) =>
  finnForloep('BF-50')!.kontrollpunkter.find((p) => p.id === punkt)!.versjon;
const nyeRader = (demosak: Demosak, etter: number): Journalrad[] =>
  demosak.journal().filter((r) => r.versjon > etter);
const kvitteringen = () =>
  screen
    .getAllByRole('status')
    .map((e) => e.textContent ?? '')
    .join(' ');
const demopanel = () =>
  within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
/** Teksten med vanlige mellomrom, så forventningen ikke avhenger av de harde i brevteksten. */
const tekst = (e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ');
/** Raden i tråden med teksten, som brevet lagt til uten nummer. */
const raden = async (inneholder: string) => {
  const liste = await screen.findByRole('list', { name: /^Brevene/ });
  const li = [...within(liste).getAllByRole('listitem')].find((x) =>
    tekst(x).includes(inneholder)
  )!;
  return { li: within(li), tekst: tekst(li) };
};
/**
 * Registreringene i høyre kolonne for korrespondansen med teksten i raden, åpnet med tittelen
 * (U-16 i BF-49): «Rett datoen» står ved datoen i «Sendt», ikke i raden.
 */
const registrert = async (inneholder: string) => {
  const liste = await screen.findByRole('list', { name: /^Brevene/ });
  const li = [...within(liste).getAllByRole('listitem')].find((x) =>
    tekst(x).includes(inneholder)
  )!;
  expect(within(li).queryByRole('button', { name: /^Rett datoen/ })).toBeNull();
  await fireEvent.click(li.querySelector('button.tittel')!);
  const ark = await screen.findByRole('region', { name: /^Registreringene av / });
  return { li: within(ark), tekst: tekst(ark), raden: tekst(li) };
};
const VARSELET = 'brev fra totalentreprenøren, sendt 14. oktober 2026 per post';
const tilFristen = async () =>
  fireEvent.click(await screen.findByRole('button', { name: /^Fristforlengelse/ }));
const lesBrevet = (navn: RegExp) =>
  [
    ...within(screen.getByRole('article', { name: navn }))
      .getByTestId('laast-tekst')
      .querySelectorAll('p'),
  ].map(tekst);
const skriv = (verdi: string) =>
  fireEvent.input(screen.getByLabelText(/^Ny dato/), { target: { value: verdi } });
const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Ingen nettverk.'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** En rad i datoene ved varselet, med navnet, datoen og kilden (`Datorader`). */
const datorad =
  (tekst: RegExp) =>
  (_: string, el: Element | null): boolean =>
    !!el?.classList.contains('rad') &&
    tekst.test(el.textContent?.replace(/\s+/g, ' ').trim() ?? '');

describe('TE retter datoen for et varsel eller et krav lagt til, i Varden (BF-50)', () => {
  it('variant A: TE retter varseldatoen ved varselet gjennom brevkontrollen, og kontrollene etter brevet holder (MM-U59 punkt 8, MM-U63, U-1–U-5)', async () => {
    const BF = finn('BF-50');
    const punkt = kontrollpunkt(BF, 'te-har-lagt-til-varselet-og-kravet');
    const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt.id, paastand });
    const demosak = aapne(punkt.id, 'TE');
    bane.journal = async () => demosak().journal();
    await tilFristen();

    // U-1: handlingen står ved datoen for varselet lagt til, i tråden.
    await fireEvent.click(
      (await registrert(VARSELET)).li.getByRole('button', {
        name: /^Rett datoen for varselet etter punkt\s33\.4$/,
      })
    );
    // U-2: skjemaet sier hvilket varsel og brev, og datoen varselet står som sendt.
    const skjema = within(screen.getByRole('form'));
    expect(skjema.getByText('Varselet etter punkt 33.4')).toBeTruthy();
    expect(skjema.getByText(/^Brev fra totalentreprenøren lagt til /)).toBeTruthy();
    expect(skjema.getByText('14. oktober 2026')).toBeTruthy();
    expect(
      skjema.getByLabelText(/^Ny dato for når varselet etter punkt\s33\.4 ble sendt/)
    ).toBeTruthy();

    await skriv('2026-10-16');
    await fireEvent.input(screen.getByRole('textbox', { name: 'Forklaring, Valgfri' }), {
      target: { value: FORKLARING },
    });
    await seBrevet();
    await screen.findByRole('article', { name: TITTEL });
    // U-3: brevet ordrett før sending, med datoen som var oppgitt, henvisningen og den nye datoen, og
    // forklaringen under den faste teksten (D-9). Teksten er kjernens.
    const vist = lesBrevet(TITTEL);
    expect(vist[0]).toBe(
      'Varselet om fristforlengelse etter NS 8407 punkt 33.4 ble lagt til i saken 21. oktober 2026 med 14. oktober 2026 som datoen det ble sendt. Datoen er feil. Varselet ble sendt 16. oktober 2026.'
    );
    expect(vist).toContain(FORKLARING);
    // U-4: «Når du sender» sier at den nye datoen står i saken etter sendingen.
    const kontrollen = screen.getByRole('region', { name: 'Sending' });
    expect(kontrollen.textContent).toContain(
      'Den nye datoen står i saken etter at brevet er sendt.'
    );
    expect(kontrollen.textContent).not.toMatch(/lukket/);

    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send brevet til byggherren' }));
    const foer = versjonVed(punkt.id);
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    const [rad] = nyeRader(demosak(), foer);
    expect(rad.aktor_rolle).toBe('TE');
    k.registrer(BF.steg![5], [rad]);
    await kontrollerEtter(somForloep(BF), 6, k, paastand);

    await vi.waitFor(() =>
      expect(kvitteringen()).toMatch(
        /Brevet er sendt til byggherren\. Varselet etter punkt\s33\.4 står nå som sendt 16\. oktober 2026\./
      )
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    // U-5: datoen står uthevet ved varselet og rettingen står som eget brev.
    const varselet = await registrert(VARSELET);
    expect(varselet.tekst).toContain('Datoen for varselet er 16. oktober 2026, rettet i brev 2.');
    expect(varselet.li.getByText('16. oktober 2026').tagName).toBe('B');
    expect(varselet.tekst.match(/14\. oktober 2026/g)).toHaveLength(1);
    expect(varselet.li.getByRole('button', { name: /^Rett datoen/ })).toBeTruthy();
    expect((await raden('Sendedatoen for varselet')).tekst).toContain(
      'Varselet etter punkt 33.4 i totalentreprenørens brev av 14. oktober 2026 ble sendt 16. oktober 2026, ikke 14. oktober 2026.'
    );
  });

  it('etter to rettinger ser BH den siste først og den tidligere med dato og brev (U-1, U-5, U-11)', async () => {
    aapne('varseldatoen-er-rettet-til-en-tidligere-dato', 'BH');
    await tilFristen();
    const varselet = (await registrert(VARSELET)).tekst;
    expect(varselet).toContain(
      'Datoen for varselet er 10. oktober 2026, rettet i brev 3. Tidligere rettet til 16. oktober 2026 i brev 2.'
    );
    expect(varselet.match(/14\. oktober 2026/g)).toHaveLength(1);
    expect((await raden('ble sendt 16. oktober 2026, ikke 14. oktober 2026')).tekst).toContain(
      'Rettet på nytt i brev 3.'
    );
    expect(screen.queryByRole('button', { name: /^Rett datoen/ })).toBeNull();
    expect(document.querySelector('main')!.textContent).not.toMatch(/nå kom i tide|likevel i tide/);
  });

  it('et tomt felt, datoen som gjelder og en dato etter dagens dato stoppes ved feltet, og en dato før påberopelsen avvises av kjernen under knappen uten at noe skrives (U-9, D-7)', async () => {
    const punkt = 'te-har-lagt-til-varselet-og-kravet';
    const demosak = aapne(punkt, 'TE');
    await tilFristen();
    await fireEvent.click(
      (await registrert(VARSELET)).li.getByRole('button', { name: /^Rett datoen/ })
    );
    const felt = () => screen.getByLabelText(/^Ny dato/);
    await seBrevet();
    expect(felt()).toHaveAccessibleDescription(/Skriv den nye datoen\./);
    await skriv('2026-10-14');
    await seBrevet();
    expect(felt()).toHaveAccessibleDescription(
      /Varselet etter punkt\s33\.4 står allerede som sendt 14\. oktober 2026\. Skriv en annen dato\./
    );
    await skriv('2099-01-01');
    await seBrevet();
    expect(felt()).toHaveAccessibleDescription(/Datoen 1\. januar 2099 er etter dagens dato/);
    expect(screen.queryByRole('article', { name: TITTEL })).toBeNull();

    // Variant F: datoen før påberopelsen, 1. oktober 2026 (VS-U58).
    await skriv('2026-09-28');
    await seBrevet();
    await vi.waitFor(() =>
      expect(document.activeElement?.textContent ?? '').toMatch(
        /28\. september 2026.*1\. oktober 2026/s
      )
    );
    expect(screen.queryByRole('article', { name: TITTEL })).toBeNull();
    expect(nyeRader(demosak(), versjonVed(punkt))).toHaveLength(0);
  });

  it('varselet lagt til åpnes ved siden av rettingen uten brevtekst, med teksten om vedleggene og uten PDF (design-reviewet i #3135)', async () => {
    aapne('te-har-lagt-til-varselet-og-kravet', 'TE');
    await tilFristen();
    await fireEvent.click(
      (await registrert(VARSELET)).li.getByRole('button', { name: /^Rett datoen/ })
    );
    await fireEvent.click(
      within(document.querySelector('.gjelder') as HTMLElement).getByRole('button')
    );
    const panelet = within(document.querySelector('.brevpanel') as HTMLElement);
    expect(
      panelet.getByText('Løsningen har ikke teksten i korrespondansen. Den står i vedleggene.')
    ).toBeTruthy();
    expect(panelet.queryByRole('article')).toBeNull();
    expect(panelet.queryByRole('button', { name: 'Last ned brevet som PDF' })).toBeNull();
    expect(panelet.getByRole('button', { name: 'Lukk brevet' })).toBeTruthy();
  });

  it('svarskjemaet viser datoen som gjelder for varselet, med brevet den kommer fra (U-6)', async () => {
    aapne('kravdatoen-er-rettet', 'BH');
    await tilFristen();
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    // Datoene står som rader i svaret på fristkravet (#3018).
    const varslet = (await screen.findByText('Varslet')).closest('.rad')!;
    expect(within(varslet as HTMLElement).getByText('10. oktober 2026')).toBeTruthy();
    expect(within(varslet as HTMLElement).getByText('rettet i brev 3')).toBeTruthy();
  });

  it('svaret på varselet alene viser datoen som gjelder for varselet, med brevet den kommer fra (U-6)', async () => {
    aapne('varseldatoen-er-rettet-to-ganger', 'BH');
    await tilFristen();
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Svar på varselet om fristforlengelse' })
    );
    expect(
      await screen.findByText('Datoen for varselet er 8. oktober 2026, rettet i brev 6.')
    ).toBeTruthy();
  });

  it('et svar lagt til viser datoen som gjaldt dagen svaret oppgir, uten rettingene sendt etter (U-6, OV-U98)', async () => {
    // BF-50 til fristkravet: varselet er rettet to ganger 21.10.2026.
    const steg = finn('BF-50').steg!.slice(0, 8) as Handling[];
    const k = await kjoer(
      { id: 'bf50-svar-lagt-til', rader: [], start: null, steg, kontroller: [] },
      minnebane({ sakstittel: 'Peleplanen' })
    );
    const u = await k.utledning();
    const krav = u.spor.frist.gjeldendeKrav!.id;
    const varslet = () => screen.getByText('Varslet').closest('.rad') as HTMLElement;
    render(Varseldatoer, { u, spor: 'frist', krav });
    expect(within(varslet()).getByText('10. oktober 2026')).toBeTruthy();
    expect(within(varslet()).getByText('rettet i brev 3')).toBeTruthy();
    cleanup();
    render(Varseldatoer, { u, spor: 'frist', krav, svaretSendt: '2026-10-20' });
    expect(within(varslet()).queryByText('10. oktober 2026')).toBeNull();
    expect(within(varslet()).queryByText(/^rettet i/)).toBeNull();
  });

  it('som rader har en rettet varseldato en egen rad, og kravet står som «Kravet sendt» (#3016)', async () => {
    const steg = finn('BF-50').steg!.slice(0, 8) as Handling[];
    const k = await kjoer(
      { id: 'bf50-rader', rader: [], start: null, steg, kontroller: [] },
      minnebane({ sakstittel: 'Peleplanen' })
    );
    const u = await k.utledning();
    render(Varseldatoer, { u, spor: 'frist', krav: u.spor.frist.gjeldendeKrav!.id });
    const rader = [...document.querySelectorAll('.rad')].map((r) =>
      r.textContent!.replace(/\s+/g, ' ').trim()
    );
    expect(rader).toContainEqual(
      expect.stringMatching(/^Varslet 10\. oktober 2026 rettet i brev 3$/)
    );
    expect(rader).toContainEqual(expect.stringMatching(/^Kravet sendt /));
  });

  it('i fristen står kravet som «Kravet sendt», og tiden måles til varselet når saken har et eget (#3018, #3284, VS-U86 punkt 7 og 10)', async () => {
    const steg = finn('BF-45').steg!.slice(0, 3) as Handling[];
    const k = await kjoer(
      { id: 'bf45-rader', rader: [], start: null, steg, kontroller: [] },
      minnebane({ sakstittel: 'Operatunnelen' })
    );
    const u = await k.utledning();
    render(Varseldatoer, { u, spor: 'frist', krav: u.spor.frist.gjeldendeKrav!.id });
    const rader = [...document.querySelectorAll('.rad')].map((r) =>
      r.textContent!.replace(/\s+/g, ' ').trim()
    );
    expect(rader).toEqual([
      expect.stringMatching(/^Klar over forholdet /),
      expect.stringMatching(/^Varslet .*brev 2$/),
      expect.stringMatching(/^Kravet sendt .*brev 3$/),
      expect.stringMatching(/^Tid til varselet \d+ kalenderdager$/),
    ]);
  });

  it('kravskjemaet viser varseldatoen som gjelder, og lenken til rettingen beholder utkastet (U-10)', async () => {
    aapne('varseldatoen-er-rettet-til-en-tidligere-dato', 'TE');
    await tilFristen();
    await fireEvent.click(
      await screen.findByRole('button', { name: /^Send krav om fristforlengelse/ })
    );
    // #3019: datoen som gjelder, står som raden «Varslet» med brevet som rettet den.
    await screen.findByRole('button', { name: 'Rett datoen i et eget brev' });
    const rader = [...document.querySelectorAll('.datorader .rad')].map((r) =>
      r.textContent!.replace(/\s+/g, ' ').trim()
    );
    // Varselet står i én del i skjemaet, så datoen som gjelder, står én gang (U-6 i BF-20, #2697).
    expect(rader.filter((r) => r.startsWith('Varslet'))).toEqual([
      'Varslet 10. oktober 2026 rettet i brev 3',
    ]);
    expect(
      screen.queryByRole('heading', { name: 'Varsler om fristforlengelse i saken' })
    ).toBeNull();
    const begrunnelse = screen.getByRole('textbox', { name: /^Begrunnelse/ });
    await fireEvent.input(begrunnelse, { target: { value: 'Pelingen tar lengre tid.' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Rett datoen i et eget brev' }));
    expect(await screen.findByLabelText(/^Ny dato/)).toBeTruthy();
    expect(
      within(screen.getByRole('form')).getByText('10. oktober 2026, rettet i brev 3')
    ).toBeTruthy();
    await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
    // Utkastet til kravet står ved siden av utkastet til rettingen.
    const kortet = (await screen.findByText('Krav om fristforlengelse')).closest('section, div')!;
    await fireEvent.click(within(kortet as HTMLElement).getByRole('button', { name: /^Fortsett/ }));
    expect(
      (await screen.findByRole('textbox', { name: /^Begrunnelse/ })) as HTMLTextAreaElement
    ).toHaveProperty('value', 'Pelingen tar lengre tid.');
  });

  it('variant E: i en lukket sak sier «Når du sender» at utfallet ikke endres (U-4, D-8)', async () => {
    aapne('datoen-er-rettet-i-en-lukket-sak', 'TE');
    await tilFristen();
    await fireEvent.click(
      (await registrert(VARSELET)).li.getByRole('button', { name: /^Rett datoen/ })
    );
    await skriv('2026-10-07');
    await seBrevet();
    await screen.findByRole('article', { name: TITTEL });
    expect(screen.getByRole('region', { name: 'Sending' }).textContent).toContain(
      'Saken står lukket. Brevet endrer ikke utfallet.'
    );
  });
});

describe('datoene i svartråden og svarskjemaene (BF-50)', () => {
  it('tråden navngir det ene rettede varselet på begge spors sider når brevet har to varsler (U-5, #2624)', async () => {
    const steg: Handling[] = [
      ...finn('BF-50').steg!.slice(0, 3),
      {
        handling: 'varsel',
        spor: 'frist',
        sendt: '2026-10-14',
        navn: 'V',
        korrespondansetype: 'e_post',
        varsler: [{ hjemmel: '33.4' }, { hjemmel: '34.4', arbeid: 'Grøfta' }],
      },
      { handling: 'retting', gjelder: 'V#varsel1', dato: '2026-10-16' },
    ];
    const k = await kjoer(
      { id: 'bf50-ett-av-to-varsler', rader: [], start: null, steg, kontroller: [] },
      minnebane({ sakstittel: 'Peleplanen' })
    );
    const u = await k.utledning();
    for (const spor of ['frist', 'vederlag'] as const) {
      const tråden = render(Brevtraad, {
        brev: brevITraaden(brevene(u), spor),
        spor,
        datoene: datolinjene(u, []),
        dokumentasjon: [],
        onles: () => {},
      });
      const rad = await raden('e-post fra totalentreprenøren, sendt 14. oktober 2026');
      expect(rad.tekst).toContain(
        'Datoen for varselet om fristforlengelse er 16. oktober 2026, rettet i brev 2.'
      );
      expect(rad.tekst).not.toContain('Datoen for varselet før regningsarbeidet settes i gang');
      tråden.unmount();
    }
  });

  it('svaret viser datoen ved svaret med rettingsbrevet, og varselet viser datoen som gjelder (U-7, MM-U63)', async () => {
    aapne('varseldatoen-er-rettet-etter-svaret', 'BH');
    await tilFristen();
    const svar = await raden('Svar på krav om fristforlengelse');
    expect(svar.tekst).toContain(
      'Da byggherren sendte svaret, var varselet etter punkt 33.4 oppgitt som sendt 8. oktober 2026 (brev 6). Totalentreprenøren rettet datoen i brev 8.'
    );
    expect((await registrert(VARSELET)).tekst).toContain(
      'Datoen for varselet er 7. oktober 2026, rettet i brev'
    );
  });

  it.each([
    [
      'byggherren-kan-svare-paa-forholdet',
      /^Irregulær endring/,
      'Svar på det nye brevet',
      // Datoene i svaret på forholdet står som rader, som i vederlagssvaret (#3067). Varselet er den
      // første versjonen av påberopelsen (VS-U86 punkt 6 og 10), og den rettede datoen gjelder den nye.
      [
        datorad(/^Varslet\s*2\. oktober 2026\s*brev 1$/),
        datorad(/^Påberopelsen sendt\s*23\. oktober 2026\s*rettet i brev \d+$/),
      ],
    ],
    [
      'byggherren-kan-svare-paa-varslene-i-brevet',
      /^Vederlagsjustering/,
      'Svar på varslene',
      [
        /Datoen for varselet er 16\. oktober 2026, rettet i brev \d+\./,
        /Datoen for varselet er 17\. oktober 2026, rettet i brev \d+\./,
      ],
    ],
    [
      'byggherren-kan-svare-bare-paa-varslene-i-kravet',
      /^Vederlagsjustering/,
      'Svar på varselet om regningsarbeid',
      [/Datoen for varselet er 25\. oktober 2026, rettet i brev \d+\./],
    ],
    [
      'byggherren-kan-svare-paa-vederlagskravet',
      /^Vederlagsjustering/,
      'Svar på kravet',
      // I svaret på vederlagskravet står datoene som rader med navn, dato og kilde (#3016).
      [
        datorad(/^Varslet\s*15\. oktober 2026\s*rettet i brev \d+$/),
        datorad(/^Varslet\s*16\. oktober 2026\s*rettet i brev \d+$/),
      ],
    ],
  ] as const)(
    '%s viser den rettede datoen med brevet ved valget (U-6)',
    async (punkt, spor, knapp, datoer) => {
      aapne(punkt, 'BH');
      await fireEvent.click(await screen.findByRole('button', { name: spor }));
      if (punkt === 'byggherren-kan-svare-paa-forholdet') {
        const { tekst } = await registrert('e-post fra totalentreprenøren, sendt 22. oktober 2026');
        expect(tekst).toMatch(/Datoen for påberopelsen er 23\. oktober 2026, rettet i brev \d+\./);
      }
      if (punkt === 'byggherren-kan-svare-paa-varslene-i-brevet') {
        const { tekst } = await registrert('e-post fra totalentreprenøren, sendt 18. oktober 2026');
        expect(tekst).toMatch(
          /Datoen for varselet om justering av enhetsprisene er 16\. oktober 2026, rettet i brev \d+\./
        );
        expect(tekst).toMatch(
          /Datoen for varselet før regningsarbeidet settes i gang er 17\. oktober 2026, rettet i brev \d+\./
        );
      }
      await fireEvent.click(await screen.findByRole('button', { name: knapp }));
      if (punkt === 'byggherren-kan-svare-paa-vederlagskravet') {
        expect(
          screen.getByRole('button', {
            name: 'Godkjenn alle kravpostene med fast sum som tilbudt',
          })
        ).toBeInTheDocument();
        // Tilbudet står i knappen for fast sum (#3016).
        expect(
          screen.getByRole('radio', {
            name: /^Fast sum, totalentreprenørens tilbud, 100\s000\skr$/,
          })
        ).toBeInTheDocument();
      }
      for (const [i, dato] of datoer.entries()) {
        if (punkt === 'byggherren-kan-svare-paa-vederlagskravet' && i === 1)
          await fireEvent.click(await screen.findByRole('button', { name: 'Svar på P2' }));
        expect(await screen.findByText(dato)).toBeInTheDocument();
      }
    }
  );

  it('brevkontrollen og kvitteringen viser endringsordren som omfatter saken (U-4, EO-U49 punkt 68)', async () => {
    aapne('saken-inngaar-i-en-endringsordre', 'TE');
    await tilFristen();
    await fireEvent.click(
      (await registrert(VARSELET)).li.getByRole('button', { name: /^Rett datoen/ })
    );
    await skriv('2026-10-16');
    await seBrevet();
    await screen.findByRole('article', { name: TITTEL });
    expect(screen.getByRole('region', { name: 'Sending' })).toHaveTextContent(
      'Saken inngår i endringsordre EO-03. Brevet endrer ikke utfallet.'
    );
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send brevet til byggherren' }));
    await vi.waitFor(() =>
      expect(kvitteringen()).toContain('Saken inngår i endringsordre EO-03. Utfallet er det samme.')
    );
  });
});
