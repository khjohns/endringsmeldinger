/**
 * Datoen TE ble klar over at utgiftene etter punkt 34.1.3 annet ledd ville påløpe, i Varden
 * (#2012), med brukerforløpet BF-48 og kjernen i minnet: datoen i vederlagskravet (variant B),
 * det egne brevet som oppgir eller endrer den (variant D), varselet lagt til som korrespondanse
 * (variant C, BF-48C), det egne brevet i en lukket sak (variant E, BF-48E), datoen i tråden og i
 * svarskjemaet.
 * Kontrollene ved kontrollpunktene er forløpets, med kilde (`kontrollerEtter`). Forventningene i
 * visningen viser til U-punktene i bestillingen `docs/domenetabell/brukerforlop/BF-48.md`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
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

const paastand = (holder: boolean, melding: string) => expect(holder, melding).toBe(true);
const FORKLARING = 'Peleriggen sto stille i uke 41.';
const FELTET = /^Når ble totalentreprenøren klar over at utgiftene ville påløpe\?/;
// Mellomrommet foran nummeret i den frosne tittelen kan være hardt (språkfila).
const TITTEL = /^Når utgiftene etter punkt\s34\.1\.3 ble kjent i sak KOE-17$/;

function aapne(punkt: string, forloep: Startjournal = finnForloep('BF-48')!) {
  let demosak: Demosak | null = null;
  render(Demoforloep, {
    forloep,
    punkt,
    onpunkt: () => {},
    onstart: (d: Demosak) => (demosak = d),
  });
  return () => demosak!;
}

const versjonVed = (punkt: string, id = 'BF-48') =>
  finnForloep(id)!.kontrollpunkter.find((p) => p.id === punkt)!.versjon;
const nyeRader = (demosak: Demosak, etter: number): Journalrad[] =>
  demosak.journal().filter((r) => r.versjon > etter);
const kvitteringen = () =>
  screen
    .getAllByRole('status')
    .map((e) => e.textContent ?? '')
    .join(' ');
const demopanel = () =>
  within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
const traaden = async () => within(await screen.findByRole('list', { name: /^Brevene/ }));
/**
 * Teksten i raden for brevet med nummeret `n` i tråden, med mellomrommene samlet. Brevet åpnes
 * først, fordi bare det åpne brevet viser datoopplysningen (system.md, «Brevtråden, versjon 2»).
 */
/**
 * Handlingen `navn` i verktøylinja over brevet med nummeret `n`, som åpnes først. Raden har ikke
 * handlingen (oppdragsgiver 18.12 i #3087).
 */
async function datolenken(n: number, navn: string) {
  const brevet = await innlegget(n);
  expect(brevet.li.queryByRole('button', { name: navn })).toBeNull();
  return screen.getByRole('button', { name: navn });
}

const innlegget = async (n: number) => {
  const raden = async () =>
    [...(await traaden()).getAllByRole('listitem')].find(
      (x) => x.querySelector(':scope > .rad .nr')?.textContent === `brev ${n}`
    )!;
  const les = (await raden()).querySelector<HTMLElement>('[data-les]');
  if (les && !les.closest('[aria-current="true"]')) await fireEvent.click(les);
  const li = await raden();
  return { li: within(li), tekst: li.textContent!.replace(/\s+/g, ' ') };
};
const tilVederlaget = async () =>
  fireEvent.click(await screen.findByRole('button', { name: /^Vederlagsjustering/ }));
/** Teksten med vanlige mellomrom, så forventningen ikke avhenger av de harde i brevteksten. */
const tekst = (e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ');
const lesBrevet = (navn: RegExp) =>
  [
    ...within(screen.getByRole('article', { name: navn }))
      .getByTestId('laast-tekst')
      .querySelectorAll('p'),
  ].map(tekst);
const skriv = (etikett: string | RegExp, verdi: string) =>
  fireEvent.input(screen.getByLabelText(etikett), { target: { value: verdi } });

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Ingen nettverk.'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Forbeholdet i vederlagskravet er foldet sammen til TE åpner det (#2910). */
const aapneForbeholdet = async () => {
  const knappen = screen.queryByRole('button', { name: /^Forbehold/ });
  if (knappen?.getAttribute('aria-expanded') === 'false') await fireEvent.click(knappen);
};

describe('TE oppgir datoen etter punkt 34.1.3 i Varden (BF-48)', () => {
  it('variant D: TE oppgir datoen ved varselet gjennom brevkontrollen, og kontrollene etter brevet holder (VS-U86 punkt 14, VS-U82, U-4, U-5, U-7)', async () => {
    const BF = finn('BF-48');
    const punkt = kontrollpunkt(BF, 'te-har-mottatt-svaret');
    const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt.id, paastand });
    const demosak = aapne(punkt.id);
    bane.journal = async () => demosak().journal();
    await tilVederlaget();

    // U-4: meldingen ved varselet sier hvilke utgifter datoen gjelder (U-7 i BF-52). Den åpner
    // brevet og setter fokus på handlingen i verktøylinja over det (oppdragsgiver 18.12 i #3087).
    const varselet = await innlegget(3);
    const meldingen = varselet.li.getByRole('button', {
      name: 'Totalentreprenøren har ikke oppgitt når utgiftene ved nedsatt produktivitet eller forstyrrelser på annet arbeid ble kjent.',
    });
    expect(varselet.li.queryByRole('button', { name: 'Oppgi når utgiftene ble kjent' })).toBeNull();
    await fireEvent.click(meldingen);
    const lenken = screen.getByRole('button', { name: 'Oppgi når utgiftene ble kjent' });
    await vi.waitFor(() => expect(document.activeElement).toBe(lenken));
    await fireEvent.click(lenken);
    // U-5: skjemaet sier hvilket varsel opplysningen gjelder, og at datoen ikke er oppgitt.
    const skjema = within(screen.getByRole('form'));
    expect(
      skjema.getByText('Varselet etter punkt 34.1.3 i brev 3 av 1. oktober 2026')
    ).toBeTruthy();
    expect(skjema.getByText('Ikke oppgitt')).toBeTruthy();
    expect(skjema.getByText('Den nye datoen står i saken etter at brevet er sendt.')).toBeTruthy();

    await skriv(FELTET, '2026-09-28');
    await fireEvent.input(screen.getByRole('textbox', { name: 'Forklaring, Valgfri' }), {
      target: { value: FORKLARING },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    await screen.findByRole('article', { name: TITTEL });
    // U-5, G-6: brevet ordrett før sending, med varselet det gjelder, og forklaringen under
    // den faste teksten (D-5, MM-U53).
    const vist = lesBrevet(TITTEL);
    expect(vist[0]).toBe(
      'Totalentreprenøren oppgir nå å ha blitt klar over at utgiftene ville påløpe 28. september 2026. Opplysningen gjelder varselet om særskilt justering for nedsatt produktivitet eller forstyrrelser etter NS 8407 punkt 34.1.3 tredje ledd i brev K201-KOE-017-03 av 1. oktober 2026.'
    );
    expect(vist).toContain(FORKLARING);
    const kontrollen = screen.getByRole('region', { name: 'Sending' });
    expect(within(kontrollen).getByText('Viser til')).toBeTruthy();
    expect(kontrollen.textContent).toMatch(/Svaret i brev 4 endres ikke\./);

    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send brevet til byggherren' }));
    const foer = versjonVed(punkt.id);
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    const [rad] = nyeRader(demosak(), foer);
    expect(rad.aktor_rolle).toBe('TE');
    k.registrer(BF.steg![5], [rad]);
    await kontrollerEtter(somForloep(BF), 6, k, paastand);

    // U-7: kvitteringen sier hvilken dato som står i saken (oppdragsgiver 01.12).
    await vi.waitFor(() =>
      expect(kvitteringen()).toMatch(
        /Det står nå i saken at totalentreprenøren ble klar over at utgiftene ville påløpe 28\. september 2026\./
      )
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    // U-4, U-7: handlingen står ved den siste opplysningen, og varselet viser til den.
    const brevet = await innlegget(5);
    expect(brevet.tekst).toContain(
      'Klar over utgiftene ved produktivitetstap 28. september 2026, ifølge totalentreprenøren.'
    );
    expect(await datolenken(5, 'Endre når utgiftene ble kjent')).toBeTruthy();
    // #3108: varselet har ingen linje om datoen når den ikke er endret.
    const varselNaa = await innlegget(3);
    expect(screen.queryByRole('button', { name: /utgiftene ble kjent/ })).toBeNull();
    expect(varselNaa.tekst).not.toMatch(/Klar over utgiftene|Brevet oppgir ikke/);
    // U-8: ved svaret står at datoen ikke var oppgitt da svaret ble sendt.
    expect((await innlegget(4)).tekst).toContain(
      'Da byggherren sendte svaret, hadde totalentreprenøren ikke oppgitt når utgiftene ble kjent. Totalentreprenøren oppga datoen i brev 5.'
    );
  });

  it('variant D: BH ser den siste og den tidligere datoen med brevet, at svaret står, og ingenting om at varselet nå kom i tide (U-7, U-8, MM-U50)', async () => {
    aapne('datoen-er-endret');
    await fireEvent.click(demopanel().getByRole('radio', { name: 'BH' }));
    await tilVederlaget();
    const siste = await innlegget(6);
    expect(siste.tekst).toContain(
      'Klar over utgiftene ved produktivitetstap 25. september 2026, ifølge totalentreprenøren. Endrer datoen i brev 5, som var 28. september 2026.'
    );
    expect(siste.tekst).toContain(
      'Svaret i brev 4 endres ikke. Byggherren kan ta stilling til datoen i et senere svar.'
    );
    expect((await innlegget(5)).tekst).toContain(
      'Klar over utgiftene ved produktivitetstap 28. september 2026, ifølge totalentreprenøren. Datoen var ikke oppgitt før. Endret i brev 6.'
    );
    expect((await innlegget(3)).tekst).not.toMatch(/Klar over utgiftene|siste opplysning/);
    expect(screen.queryByRole('button', { name: /datoen|utgiftene ble kjent/ })).toBeNull();
    expect(document.querySelector('main')!.textContent).not.toMatch(
      /nå kom i tide|likevel i tide|venter på/
    );
  });

  it('en uendret dato, en dato etter dagens dato og et tomt felt stoppes i skjemaet med det som hindrer, og brevet vises ikke (U-6, D-6)', async () => {
    aapne('datoen-er-oppgitt');
    await tilVederlaget();
    await fireEvent.click(await datolenken(5, 'Endre når utgiftene ble kjent'));
    const se = () => fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    const felt = () => screen.getByLabelText(FELTET);
    await se();
    expect(felt()).toHaveAccessibleDescription(
      /Skriv datoen totalentreprenøren ble klar over at utgiftene ville påløpe\./
    );
    await skriv(FELTET, '2026-09-28');
    await se();
    expect(felt()).toHaveAccessibleDescription(
      /Datoen er den samme som i brev 5, 28\. september 2026\. Skriv en annen dato\./
    );
    expect(felt()).toHaveAttribute('aria-invalid', 'true');
    await skriv(FELTET, '2999-01-01');
    await se();
    expect(felt()).toHaveAccessibleDescription(/Datoen 1\. januar 2999 er etter dagens dato, /);
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('handlingen for datoen står i verktøylinja over varselet, ikke i en liste med handlinger (U-4, #3087)', async () => {
    aapne('te-har-mottatt-svaret');
    await tilVederlaget();
    await screen.findByRole('list', { name: 'Brevene, nyeste først' });
    const rader = [...document.querySelectorAll('[data-handling]')].map((r) => r.textContent);
    expect(rader.length).toBeGreaterThan(0);
    expect(
      rader.filter((t) => /datoen|utgiftene ble kjent|oppgi_kunnskapsdato/.test(t ?? ''))
    ).toEqual([]);
  });

  it('svarskjemaet sier at datoen ikke er oppgitt, når kravet har den særskilte posten (U-9)', async () => {
    aapne('bh-har-mottatt-kravet');
    await fireEvent.click(demopanel().getByRole('radio', { name: 'BH' }));
    await tilVederlaget();
    // Byggherren ser meldingen som tekst, uten lenken i verktøylinja (#3087).
    const varselet = await innlegget(3);
    expect(varselet.tekst).toContain(
      'Totalentreprenøren har ikke oppgitt når utgiftene ved nedsatt produktivitet eller forstyrrelser på annet arbeid ble kjent.'
    );
    expect(varselet.li.queryByRole('button', { name: /har ikke oppgitt/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /utgiftene ble kjent/ })).toBeNull();
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    const kortet = within(screen.getByText('Varselet etter punkt 34.1.3').closest('section')!);
    expect(
      kortet.getByText('Totalentreprenøren har ikke oppgitt når utgiftene ble kjent.')
    ).toBeTruthy();
  });
});

describe('datoen i vederlagskravet (BF-48 variant B)', () => {
  async function kravMedPosten() {
    aapne('te-skal-kreve-vederlaget');
    await tilVederlaget();
    // Det første kravet er hovedvalget i et spor uten varsel eller krav (U-1 i BF-51).
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Send krav om vederlagsjustering' })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Fjern posten' }));
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til særskilt vederlagsjustering' })
    );
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.input(screen.getByRole('textbox', { name: 'Beløpet du krever' }), {
      target: { value: '40000' },
    });
  }

  it('feltet står ved varselet når kravet gir det, er valgfritt, og datoen står i tidslinja og i brevet etter varselet (U-1, U-2, U-3, VS-U86 punkt 12)', async () => {
    await kravMedPosten();
    const felt = screen.getByLabelText(FELTET);
    expect(felt.closest('li')!.id).toMatch(/varsel-34\.1\.3$/);
    expect(screen.getByText(FELTET).closest('label')!.textContent).toMatch(/Valgfri/);
    await skriv(FELTET, '2026-09-28');
    expect(
      within(screen.getByRole('region', { name: /Tidslinje/ })).getByText(
        'Klar over utgiftene ved produktivitetstap'
      )
    ).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    const brevet = await screen.findByRole('article', { name: /^Krav om vederlagsjustering/ });
    expect(tekst(brevet)).toContain(
      'Totalentreprenøren varsler særskilt krav om justering av vederlaget for økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid (punkt 34.1.3 annet og tredje ledd). Totalentreprenøren oppgir å ha blitt klar over at utgiftene ville påløpe 28. september 2026.'
    );
  });

  it('uten datoen sier brevet ingenting om den (U-1, punkt 13 i VS-U86)', async () => {
    await kravMedPosten();
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    const brevet = await screen.findByRole('article', { name: /^Krav om vederlagsjustering/ });
    expect(tekst(brevet)).not.toMatch(/klar over at utgiftene/);
  });

  it('en dato etter datoen brevet sendes, stoppes ved feltet med begge datoene (U-6, VS-U83)', async () => {
    await kravMedPosten();
    await skriv(FELTET, '2999-01-01');
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(screen.getByLabelText(FELTET)).toHaveAccessibleDescription(
      /Datoen 1\. januar 2999 er etter datoen brevet sendes, /
    );
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('i en ny versjon står datoen fast ved varselet, og lenken til det egne brevet beholder utkastet (U-10, D-2, VS-U85)', async () => {
    aapne('datoen-er-endret');
    await tilVederlaget();
    await fireEvent.click(await screen.findByRole('button', { name: /^Oppdater kravet/ }));
    expect(screen.queryByLabelText(FELTET)).toBeNull();
    expect(
      screen.getByText(
        'Klar over utgiftene ved produktivitetstap 25. september 2026, oppgitt i brev 6.'
      )
    ).toBeTruthy();
    await aapneForbeholdet();
    await fireEvent.input(screen.getByRole('textbox', { name: /Forbehold/ }), {
      target: { value: 'Forbeholdet står.' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Endre datoen i et eget brev' }));
    expect(await screen.findByText('25. september 2026, i brev 6')).toBeTruthy();
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til vederlagsjusteringen' }));
    await fireEvent.click(await screen.findByRole('button', { name: /^Oppdater kravet/ }));
    await aapneForbeholdet();
    expect(screen.getByRole('textbox', { name: /Forbehold/ })).toHaveValue('Forbeholdet står.');
  });
});

describe('varselet lagt til som korrespondanse (BF-48 variant C, BF-48C)', () => {
  it('TE legger til e-posten med datoen, og datoen står ved varselet som den siste opplysningen (VS-U86 punkt 12, U-1, U-4, U-6, U-7)', async () => {
    const BF = finn('BF-48C');
    const punkt = kontrollpunkt(BF, 'te-skal-legge-til-varselet');
    const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt.id, paastand });
    const demosak = aapne(punkt.id, finnForloep('BF-48C')!);
    bane.journal = async () => demosak().journal();
    await tilVederlaget();
    await fireEvent.click(await screen.findByRole('button', { name: 'Legg til korrespondanse' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'E-post' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Totalentreprenøren' }));
    await skriv('Datoen det ble sendt', '2026-09-30');
    // Kontrollsummen i demoruta regnes i nettleseren; jsdom har ikke en som tar fila.
    vi.spyOn(crypto.subtle, 'digest').mockResolvedValue(new ArrayBuffer(32));
    const fil = new File(['%PDF-1.4'], 'varsel.pdf', { type: 'application/pdf' });
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [fil] },
    });
    await fireEvent.click(screen.getByRole('radio', { name: 'Varsel' }));
    // #3137: varslene i korrespondansen står som rader.
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til et varsel' }));
    await fireEvent.click(
      screen.getByRole('radio', { name: /^Varsel om særskilt vederlagsjustering/ })
    );
    await skriv('Kort beskrivelse av korrespondansen', 'E-post med særskilt varsel');
    // U-6, VS-U83: en dato etter datoen e-posten ble sendt, stoppes ved feltet.
    await skriv(FELTET, '2026-10-01');
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til' }));
    expect(screen.getByLabelText(FELTET)).toHaveAccessibleDescription(
      /Datoen 1\. oktober 2026 er etter datoen korrespondansen ble sendt, 30\. september 2026\./
    );
    const foer = versjonVed(punkt.id, 'BF-48C');
    expect(nyeRader(demosak(), foer)).toHaveLength(0);

    await skriv(FELTET, '2026-09-28');
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til' }));
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    const [rad] = nyeRader(demosak(), foer);
    expect(rad.aktor_rolle).toBe('TE');
    k.registrer(BF.steg![2], [rad]);
    await kontrollerEtter(somForloep(BF), 3, k, paastand);

    // U-4, U-7: handlingen for det egne brevet står i verktøylinja over varselet. Datoen står
    // ikke i raden, fordi den ikke er endret (#3108). Over raden står forslaget til kravet (U-10 i BF-37).
    const raden = (await traaden()).getAllByRole('listitem').find((li) => !li.matches('.tom'))!;
    expect(tekst(raden)).not.toContain('Klar over utgiftene');
    const les = raden.querySelector<HTMLElement>('[data-les]');
    if (les && !les.closest('[aria-current="true"]')) await fireEvent.click(les);
    expect(screen.getByRole('button', { name: 'Endre når utgiftene ble kjent' })).toBeTruthy();
  });
});

describe('det egne brevet i en lukket sak (BF-48 variant E, BF-48E)', () => {
  it('TE oppgir datoen etter at avslaget er godtatt, og skjemaet, brevkontrollen og kvitteringen sier at saken står lukket (VS-U84, GR-U27)', async () => {
    const BF = finn('BF-48E');
    const punkt = kontrollpunkt(BF, 'saken-er-lukket');
    const { k, bane } = await kjoerBrukerforloep(BF, { til: punkt.id, paastand });
    const demosak = aapne(punkt.id, finnForloep('BF-48E')!);
    bane.journal = async () => demosak().journal();
    await tilVederlaget();
    await fireEvent.click(await datolenken(2, 'Oppgi når utgiftene ble kjent'));
    const skjema = within(screen.getByRole('form'));
    expect(skjema.getByText('Saken står lukket. Brevet endrer ikke utfallet.')).toBeTruthy();
    await skriv(FELTET, '2026-09-28');
    await fireEvent.input(screen.getByRole('textbox', { name: 'Forklaring, Valgfri' }), {
      target: { value: 'Utgiftene ble kjent da peleriggen sto stille.' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    await screen.findByRole('article', { name: TITTEL });
    expect(screen.getByRole('region', { name: 'Sending' }).textContent).toContain(
      'Saken står lukket. Brevet endrer ikke utfallet. Byggherren kan ta stilling til datoen i et innlegg.'
    );
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send brevet til byggherren' }));
    const foer = versjonVed(punkt.id, 'BF-48E');
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    const [rad] = nyeRader(demosak(), foer);
    k.registrer(BF.steg![4], [rad]);
    await kontrollerEtter(somForloep(BF), 5, k, paastand);
    await vi.waitFor(() =>
      expect(kvitteringen()).toMatch(/Saken står lukket\. Utfallet er det samme\./)
    );
  });
});

describe('det egne brevet etter at påberopelsen er trukket (BF-48E med trekket, #2514)', () => {
  it('TE oppgir datoen etter trekket, og skjemaet, brevkontrollen og kvitteringen sier at saken står lukket (GR-U27, GR-U5, VS-U84)', async () => {
    // BF-48E med trekket av påberopelsen i stedet for avslaget og aksepten.
    const BF = finn('BF-48E');
    const steg = (h: string, spor: string) =>
      BF.steg!.find((x) => x.handling === h && 'spor' in x && x.spor === spor)!;
    const sj = await startjournal({
      ...BF,
      id: 'BF-48E-trekk',
      steg: [
        steg('krav', 'forhold'),
        steg('krav', 'vederlag'),
        { handling: 'trekk', spor: 'forhold' },
      ],
      kontrollpunkter: [
        {
          id: 'paaberopelsen-er-trukket',
          etter: 3,
          beskrivelse: 'Totalentreprenøren har trukket påberopelsen.',
          kontroller: [],
          forstaaelse: [],
        },
      ],
    } as typeof BF);
    const demosak = aapne('paaberopelsen-er-trukket', sj);
    await tilVederlaget();
    await fireEvent.click(await datolenken(2, 'Oppgi når utgiftene ble kjent'));
    const skjema = within(screen.getByRole('form'));
    expect(skjema.getByText('Saken står lukket. Brevet endrer ikke utfallet.')).toBeTruthy();
    await skriv(FELTET, '2026-09-28');
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    await screen.findByRole('article', { name: TITTEL });
    expect(screen.getByRole('region', { name: 'Sending' }).textContent).toContain(
      'Saken står lukket. Brevet endrer ikke utfallet.'
    );
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send brevet til byggherren' }));
    const foer = sj.kontrollpunkter[0]!.versjon;
    await vi.waitFor(() => expect(nyeRader(demosak(), foer)).toHaveLength(1));
    await vi.waitFor(() =>
      expect(kvitteringen()).toMatch(/Saken står lukket\. Utfallet er det samme\./)
    );
  });
});

describe('meldingen under det egne brevet er den som gjaldt da det ble sendt (#2523, MM-U50)', () => {
  /** Forløpet med stegene i `steg` (nummer i forløpet `fra`) og et kontrollpunkt etter det siste. */
  async function forloepet(
    fra: string,
    steg: (number | 'trekk' | 'vederlagssvar')[]
  ): Promise<Startjournal> {
    const BF = finn(fra);
    const vederlagssvar = { ...finn('BF-48').steg![3]!, navn: 'D-svar-vederlag' };
    return startjournal({
      ...BF,
      id: `${fra}-${steg.join('-')}`,
      steg: steg.map((n) => {
        if (n === 'trekk') return { handling: 'trekk', spor: 'forhold' };
        if (n === 'vederlagssvar') return vederlagssvar;
        return BF.steg![n - 1];
      }),
      kontrollpunkter: [
        { id: 'slutt', etter: steg.length, beskrivelse: '', kontroller: [], forstaaelse: [] },
      ],
    } as typeof BF);
  }

  it('brevet sendt før TE godtok avslaget, sier at svaret står (MM-U50, GR-U27, VS-U84)', async () => {
    // BF-48E med svar på vederlaget i brev 4, kunnskapsdatoen i brev 5 og aksepten i brev 6.
    aapne('slutt', await forloepet('BF-48E', [1, 2, 3, 'vederlagssvar', 5, 4]));
    await tilVederlaget();
    const brevet = (await innlegget(5)).tekst;
    expect(brevet).toContain(
      'Svaret i brev 4 endres ikke. Byggherren kan ta stilling til datoen i et senere svar.'
    );
    expect(brevet).not.toContain('Saken står lukket');
    // Kontrollsak: brevet etter aksepten står i den lukkede saken.
    cleanup();
    aapne('slutt', await forloepet('BF-48E', [1, 2, 3, 'vederlagssvar', 4, 5]));
    await tilVederlaget();
    expect((await innlegget(6)).tekst).toContain(
      'Saken står lukket. Brevet endrer ikke utfallet. Byggherren kan ta stilling til datoen i et innlegg.'
    );
  });

  it('brevet sendt før TE trakk påberopelsen, sier at svaret står (MM-U50, GR-U5)', async () => {
    // BF-48: svaret på vederlaget i brev 4, datoene i brev 5 og 6, trekket i brev 7.
    aapne('slutt', await forloepet('BF-48', [1, 2, 3, 4, 5, 6, 'trekk']));
    await tilVederlaget();
    const brevet = (await innlegget(6)).tekst;
    expect(brevet).not.toContain('Saken står lukket');
    expect(brevet).toContain(
      'Svaret i brev 4 endres ikke. Byggherren kan ta stilling til datoen i et senere svar.'
    );
    // Kontrollsak: brevet etter trekket står i den lukkede saken (GR-U27).
    cleanup();
    aapne('slutt', await forloepet('BF-48', [1, 2, 3, 4, 'trekk', 5]));
    await tilVederlaget();
    expect((await innlegget(6)).tekst).toContain('Saken står lukket. Brevet endrer ikke utfallet.');
  });
});
