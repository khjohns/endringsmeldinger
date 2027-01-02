/**
 * TEs nye versjon av påberopelsen i Varden (BF-10), med brukerforløpene BF-04 og BF-02C og
 * kjernen i minnet, og primærhandlingen i «Det du kan gjøre nå» (#1649). Forventningene viser
 * til U- og D-punktene i bestillingen `docs/domenetabell/brukerforlop/BF-10.md`, til BF-02A U-7
 * og til vedtakene der.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak, type Demosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Part } from '#kjerne/typer.ts';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import Vardensak from '../Vardensak.svelte';
import { HANDLINGENE } from '../tekster';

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

afterEach(() => vi.restoreAllMocks());

async function vis(
  forloep: string,
  punkt: string,
  part: Part,
  spor: 'forhold' | 'vederlag' | 'frist',
  nySakLenke?: string
) {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor, nySakLenke });
  // På sidene for sporene står handlingen ved brevet og trekket nederst (U-16 i BF-44, U-6 i
  // BF-45, #1898, #1906, #1927, #2477), så forventningene gjelder hele arbeidet.
  await screen.findByRole('list', {
    name: spor === 'forhold' ? 'Brevene i saken, nyeste først' : 'Brevene, nyeste først',
  });
  return within(screen.getByRole('main'));
}

const tilForholdet = async () =>
  fireEvent.click(await screen.findByRole('button', { name: /^Irregulær endring/ }));
const teksten = () => screen.getByRole('textbox', { name: 'Begrunnelse' });
const laastTekst = async (tittel: RegExp) =>
  [
    ...within(await screen.findByRole('article', { name: tittel }))
      .getByTestId('laast-tekst')
      .querySelectorAll('p'),
  ].map((p) => p.textContent ?? '');

/** jsdom har ikke den modale dialogen. */
function medDialog() {
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
    this: HTMLDialogElement
  ) {
    this.setAttribute('open', '');
  });
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (
    this: HTMLDialogElement
  ) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  });
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Ingen nettverk.'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('TE oppdaterer påberopelsen i Varden (BF-10)', () => {
  it('etter svaret skriver TE i brevet i midten med svaret åpent til høyre, og bekreftelsen viser hva brevet erstatter og viser til (U-1–U-5, D-1, D-3–D-5, D-8)', async () => {
    const demosak = aapne('BF-02C', 'te-vil-sende-ny-versjon');
    await tilForholdet();
    // U-1: primærhandlingen etter svaret (#1649).
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));

    // #2178 og skissen «Utkastet som brev»: brevets tittel står i arket. På bred skjerm står
    // stempelet i panelet med stegviseren, ikke i arket (system.md, `Panelramme`, #2946).
    const skjema = within(screen.getByRole('form'));
    expect(skjema.getByRole('heading', { name: /^Påberopelse av / })).toBeTruthy();
    expect(skjema.getByText('Brev 3')).toBeTruthy();
    expect(skjema.queryByText('Utkast · ikke sendt')).toBeNull();
    expect(screen.getAllByText('Utkast · ikke sendt')).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/synlig for teamet/i);
    // Brevet oppdaterer påberopelsen, ikke et krav, og byggherrens svar er ikke et tilbud
    // (språkfila, «Brev, ikke versjon»; påminnelsen om tilbudet i MM-U34 punkt 1 gjelder kravene).
    // Svaret kan ikke godtas her når den nye påberopelsen er sendt (MM-U34 punkt 2).
    // #3020: linja under tittelen sier hvilket brev den nye påberopelsen erstatter.
    expect(document.querySelector('.gjelder')).toHaveTextContent(
      /^oppdaterer påberopelsen i brev 1 av /
    );
    // Påminnelsen står ved knappen, ikke i hodet (oppdragsgiver 17.12 i #3064), og knappen står
    // nederst i arket (#3065).
    const paaminnelsen = skjema.getByText(
      /^Gjeldende svar på påberopelsen er brev 2\. Du kan ikke godta det svaret her etter at du har sendt brevet\.$/
    );
    const knappen = skjema.getByRole('button', { name: 'Se brevet før sending' });
    expect(paaminnelsen.parentElement).toContainElement(knappen);
    expect(screen.getAllByRole('button', { name: 'Se brevet før sending' })).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/Oppdaterer kravet|tilbud/);
    // S-3 B: teksten står slik den sist ble sendt, i ett felt, uten hjelpetekst.
    expect((teksten() as HTMLTextAreaElement).value).not.toBe('');
    expect(teksten().getAttribute('aria-describedby')).toBeNull();

    // Til høyre: svaret åpent i verktøylinja og arket fra sporsiden, og panelet og tidslinja står
    // ikke der mens brevet er åpent (oppdragsgiver 18.12 i #3066).
    const brevet = within(screen.getByRole('region', { name: 'Brevet' }));
    expect(brevet.getByRole('heading', { name: /^Brev 2/ })).toBeTruthy();
    expect(brevet.getByRole('region', { name: 'Brev 2 slik det ble sendt' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Tidslinje/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Les svaret/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: /Hovedlinjene/ })).toBeNull();

    // Pilen blar til påberopelsen, og lenken under tittelen åpner den også.
    await fireEvent.click(brevet.getByRole('button', { name: 'Forrige oppføring' }));
    expect(brevet.getByRole('region', { name: 'Brev 1 slik det ble sendt' })).toBeTruthy();
    const lenken = within(document.querySelector('.gjelder') as HTMLElement).getByRole('button', {
      name: 'brev 1',
    });
    expect(lenken.getAttribute('aria-expanded')).toBe('true');

    // «Lukk brevet» i verktøylinja gir panelet og tidslinja tilbake, og fokus går til lenken.
    await fireEvent.click(brevet.getByRole('button', { name: 'Lukk brevet' }));
    expect(screen.queryByRole('region', { name: 'Brevet' })).toBeNull();
    expect(screen.getByRole('region', { name: /Tidslinje/ })).toBeTruthy();
    // Kolonnene går tilbake til skjemaets oppsett når brevet er lukket (/code-review i #3135).
    expect(screen.getByRole('form').closest('.flate')).not.toHaveClass('leser');
    await fireEvent.click(lenken);
    expect(
      within(screen.getByRole('region', { name: 'Brevet' })).getByRole('region', {
        name: 'Brev 1 slik det ble sendt',
      })
    ).toBeTruthy();

    await fireEvent.input(teksten(), {
      target: { value: 'Vi fastholder at pålegget er en endring.' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    // U-4, D-4 (LV-U56): brevet ordrett, med den låste delen og datoen.
    const vist = await laastTekst(/Påberopelse av irregulær endring/);
    expect(vist.join(' ')).toMatch(/Pålegget ble mottatt 15\. september 2026 /);
    expect(vist.join(' ')).not.toMatch(/erstatter/);
    // Teksten TE skrev står i avsnittene kjernen lager, slik brevet sendes (LV-U2, #1856).
    expect(
      within(screen.getByRole('article', { name: /Påberopelse av irregulær endring/ })).getByText(
        'Vi fastholder at pålegget er en endring.'
      )
    ).toBeTruthy();
    const kontrollen = within(screen.getByRole('region', { name: 'Sending' }));
    expect(kontrollen.getByText('Kontroller og send')).toHaveAttribute('aria-current', 'step');
    // U-3, D-5: mottakeren og brevrelasjonene. Datoen står i brevet, og korrigeringen på
    // oversikten, ikke i bekreftelsen (oppdragsgiver 06.11 og 07.11, PR 1650).
    expect(kontrollen.queryByText('Fra')).toBeNull();
    // #1173, #2701: mottakeren er organisasjonen i brevhodet demoruta gir.
    expect(kontrollen.getByText('Mottaker').nextElementSibling?.textContent).toBe('Oslobygg KF');
    // Rekkefølgen, ikke hva brevene sier i forhold til hverandre, og uten eier på TEs eget brev
    // (oppdragsgiver 07.11, PR 1650; språkfila, «Brev, ikke versjon»).
    expect(kontrollen.queryByText('Erstatter')).toBeNull();
    expect(kontrollen.getByText('Forrige brev').nextElementSibling?.textContent).toBe(
      'Påberopelsen i brev 1'
    );
    expect(kontrollen.getByText('Viser til').nextElementSibling?.textContent).toBe(
      'Byggherrens svar i brev 2'
    );
    // Brevnummeret i «Forrige brev» viser brevet der utkastet står, med «Tilbake til utkastet»
    // (system.md, «Det samme utenfor tråden»).
    await fireEvent.click(kontrollen.getByRole('button', { name: 'brev 1' }));
    expect(screen.getByRole('region', { name: 'Brev 1 slik det ble sendt' })).toBeTruthy();
    expect(screen.queryByText('Vi fastholder at pålegget er en endring.')).toBeNull();
    // LV-U87 punkt 3: avsenderen godkjenner bare brevet som vises.
    expect(kontrollen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
    expect(kontrollen.queryByRole('button', { name: 'Send til byggherren' })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til utkastet' }));
    expect(screen.getByText('Vi fastholder at pålegget er en endring.')).toBeTruthy();
    expect(kontrollen.queryByRole('heading', { name: 'Når du sender' })).toBeNull();
    expect(kontrollen.queryByText(/Pålegget mottatt/)).toBeNull();
    expect(kontrollen.queryByRole('button', { name: /Korriger datoen/ })).toBeNull();

    const foer = demosak().journal().length;
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    const kvittering = await screen.findByText(/Brevet er sendt til byggherren/);
    // #2188 punkt 4: brevet beholder plassen og får journalens tidspunkt i stempelet.
    expect(kvittering.closest('[role="status"]')).not.toBeNull();
    expect(screen.getByTestId('stempel')).toHaveTextContent(/Sendt .+ kl\. \d{2}\.\d{2}/);
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    expect(screen.queryByText(/Brevet er sendt til byggherren/)).toBeNull();
    const ny = demosak().journal().slice(foer);
    expect(ny).toHaveLength(1);
    // D-1, D-3: en ny kravversjon med samme dato og kategori.
    expect(JSON.stringify(ny[0])).toMatch(/"paalegg_mottatt":"2026-09-15"/);
    expect(JSON.stringify(ny[0])).toMatch(/Vi fastholder at pålegget er en endring\./);
  });

  it('«Forkast utkast» står nederst i utkastet og bekreftes i en dialog, der «Behold utkastet» lar teksten stå (oppdragsgiver 06.11 og 07.11, PR 1650)', async () => {
    medDialog();
    aapne('BF-02C', 'te-vil-sende-ny-versjon');
    await tilForholdet();
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));
    await fireEvent.input(teksten(), { target: { value: 'Utkastet mitt.' } });
    const forkast = within(screen.getByRole('form')).getByRole('button', {
      name: 'Forkast utkast',
    });

    await fireEvent.click(forkast);
    const dialogen = within(screen.getByRole('dialog', { name: 'Forkaste utkastet?' }));
    await fireEvent.click(dialogen.getByRole('button', { name: 'Behold utkastet' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(forkast);
    expect((teksten() as HTMLTextAreaElement).value).toBe('Utkastet mitt.');

    await fireEvent.click(forkast);
    await fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Forkast utkast' })
    );
    expect(screen.queryByRole('textbox', { name: 'Begrunnelse' })).toBeNull();
  });

  it('uten begrunnelse står beskjeden ved feltet og fokus flyttes dit, med knappen aktiv (oppdragsgiver 07.11, PR 1650, MM-U32)', async () => {
    aapne('BF-02C', 'te-vil-sende-ny-versjon');
    await tilForholdet();
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));
    await fireEvent.input(teksten(), { target: { value: '  ' } });
    const knappen = screen.getByRole('button', { name: 'Se brevet før sending' });
    expect(knappen.getAttribute('aria-disabled')).toBeNull();

    await fireEvent.click(knappen);
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
    expect(teksten()).toBe(document.activeElement);
    expect(teksten().getAttribute('aria-invalid')).toBe('true');
    expect(teksten()).toHaveAccessibleDescription('Skriv en begrunnelse for å gå videre.');
    // Beskjeden står rett under feltet (oppdragsgiver 07.11, PR 1650).
    expect(teksten().nextElementSibling?.textContent).toBe('Skriv en begrunnelse for å gå videre.');

    await fireEvent.input(teksten(), { target: { value: 'Vi fastholder kravet.' } });
    expect(teksten().getAttribute('aria-invalid')).toBeNull();
  });

  it('brevet med den nye versjonen står uten datoen i brevtråden når den gjentar TEs siste opplysning (MM-U59 punkt 10, oppdragsgiver 18.12 i #3108)', async () => {
    aapne('BF-02C', 'te-vil-sende-ny-versjon');
    await tilForholdet();
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await screen.findByText(/Brevet er sendt til byggherren/);
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    const traaden = within(
      await screen.findByRole('list', { name: 'Brevene i saken, nyeste først' })
    );
    // Tråden står nyest først, så den nye versjonen er den første påberopelsen.
    const nyVersjon = traaden
      .getAllByRole('heading', { name: /^Påberopelse av irregulær endring/ })
      .at(0)!
      .closest('li')!;
    expect(nyVersjon.textContent).not.toMatch(/Pålegget mottatt/);
  });

  it('BF-02C steg 2C: datoen står ikke i arbeidsflaten; TE korrigerer den fra oversikten, teksten står når TE kommer tilbake, og den nye versjonen har den korrigerte datoen (BF-02A U-7, #1617)', async () => {
    const demosak = aapne('BF-02C', 'te-vil-sende-ny-versjon');
    await tilForholdet();
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));
    // Arbeidsflaten har bare det TE skriver (oppdragsgiver 06.11, PR 1650).
    const skjema = within(screen.getByRole('form'));
    expect(skjema.queryByText(/15\. september 2026/)).toBeNull();
    expect(skjema.queryByRole('button', { name: /Korriger datoen/ })).toBeNull();
    await fireEvent.input(teksten(), { target: { value: 'Utkastet mitt.' } });
    // TE går tilbake til oversikten, åpner påberopelsen og korrigerer datoen fra verktøylinja over
    // brevet (oppdragsgiver 18.12 i #3087).
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til forholdet' }));
    const paaberopelsen = within(
      await screen.findByRole('list', { name: 'Brevene i saken, nyeste først' })
    )
      .getAllByRole('heading', { name: /^Påberopelse av irregulær endring/ })
      .at(-1)!
      .closest('li')!;
    const les = paaberopelsen.querySelector<HTMLElement>('[data-les]')!;
    if (!les.closest('[aria-current="true"]')) await fireEvent.click(les);
    await fireEvent.click(
      screen.getByRole('button', { name: 'Korriger når pålegget ble mottatt' })
    );
    await fireEvent.input(screen.getByLabelText('Ny dato for når pålegget ble mottatt'), {
      target: { value: '2026-09-20' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(
      screen.getByRole('button', { name: 'Send korrigeringen til byggherren' })
    );
    await screen.findByText(/Korrigeringen er sendt til byggherren/);

    await tilForholdet();
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));
    // U-2: ingen av veiene kaster det TE har skrevet.
    expect((teksten() as HTMLTextAreaElement).value).toBe('Utkastet mitt.');
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    const vist = await laastTekst(/Påberopelse av irregulær endring/);
    // LV-U56: den korrigerte datoen og den tidligere med brevet.
    expect(vist.join(' ')).toMatch(/Pålegget ble mottatt 20\. september 2026\./);
    expect(vist.join(' ')).toMatch(/15\. september 2026 i brev 1 av/);
    const foer = demosak().journal().length;
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await screen.findByText(/Brevet er sendt til byggherren/);
    expect(JSON.stringify(demosak().journal().slice(foer))).toMatch(
      /"paalegg_mottatt":"2026-09-20"/
    );
  });

  it('før svaret heter handlingen også «Oppdater påberopelse» og står ved påberopelsen, uten primærhandling (U-1, #1649, oppdragsgiver 07.11, #2477)', async () => {
    const kortet = await vis('BF-05', 'paaberopelsen-er-sendt', 'TE', 'forhold');
    const oppdater = kortet.getByRole('button', { name: 'Oppdater påberopelse' });
    expect(within(oppdater.closest('li')!).getByRole('heading', { level: 4 }).textContent).toMatch(
      /^Påberopelse av /
    );
    expect(
      kortet.queryAllByRole('button').filter((k) => k.className.includes('primaer'))
    ).toHaveLength(0);
    await fireEvent.click(kortet.getByRole('button', { name: /^Oppdater påberopelse/ }));
    expect(screen.getByRole('textbox', { name: 'Begrunnelse' })).toBeTruthy();
    // Før svaret er påberopelsen det eneste brevet til høyre, og den er åpen.
    expect(
      within(screen.getByRole('form')).getByRole('heading', { name: /^Påberopelse av / })
    ).toBeTruthy();
    const brevet = within(screen.getByRole('region', { name: 'Brevet' }));
    expect(brevet.getByRole('region', { name: 'Brev 1 slik det ble sendt' })).toBeTruthy();
    expect(brevet.getByRole('button', { name: 'Neste oppføring' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Se brevet før sending' })).toBeTruthy();
    expect(screen.queryByText(/Si hva du mener om svaret/)).toBeNull();
  });
});

describe('veien til en ny sak (BF-10 U-2, GR-U22, OV-U57)', () => {
  it('TE finner «Opprett ny sak» under kortet med handlingene, og den står verken i arbeidsflaten eller bekreftelsen (oppdragsgiver 06.11, PR 1650)', async () => {
    await vis('BF-04', 'forholdet-er-avslaatt', 'TE', 'forhold', '/demo/ny');
    const veien = screen
      .getByRole('link', { name: /^Opprett ny sak/ })
      .closest('.annen') as HTMLElement;
    expect(veien.closest('[role="list"], ul')).toBeNull();
    expect(veien.textContent).toMatch(/^Annen hjemmel eller endringsordre\?/);
    const lenken = within(veien).getByRole('link', { name: /^Opprett ny sak/ });
    expect(lenken.getAttribute('href')).toBe('/demo/ny');
    expect(lenken.getAttribute('target')).toBe('_blank');
    expect(lenken.textContent).toMatch(/åpnes i ny fane/);
    expect(
      within(
        screen.getByRole('region', {
          name: 'Manglende medvirkning eller leveranser fra byggherren',
        })
      ).queryByRole('link', { name: /ny sak/i })
    ).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Oppdater påberopelse' }));
    expect(screen.queryByRole('link', { name: /ny sak/i })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    expect(screen.queryByRole('link', { name: /ny sak/i })).toBeNull();
  });

  it('innsigelsen om at svaret kom for sent er ikke en handling på oversikten, selv om kjernen tilbyr den (oppdragsgiver 06.11, PR 1650)', async () => {
    const kortet = await vis('BF-04', 'forholdet-er-avslaatt', 'TE', 'forhold');
    expect(
      kortet.queryAllByRole('button').filter((b) => /kom for sent/.test(b.textContent ?? ''))
    ).toEqual([]);
    expect(kortet.getByRole('button', { name: /^Godta avslaget/ })).toBeTruthy();
  });

  it('veien står bare i forholdssporet, ikke i vederlagssporet, selv om TE kan sende en ny versjon av påberopelsen (U-2)', async () => {
    await vis('BF-04', 'te-har-mottatt-svaret', 'TE', 'vederlag', '/demo/ny');
    expect(screen.queryByRole('link', { name: /ny sak/i })).toBeNull();
  });

  it('BH ser ikke veien, fordi BH ikke kan sende en ny versjon av påberopelsen', async () => {
    await vis('BF-04', 'forholdet-er-avslaatt', 'BH', 'forhold', '/demo/ny');
    expect(screen.queryByRole('link', { name: /ny sak/i })).toBeNull();
  });
});

describe('primærhandlingen i «Det du kan gjøre nå» (#1649)', () => {
  it('BH: «Svar på påberopelsen» er primær når påberopelsen ikke er besvart', async () => {
    const kortet = await vis('BF-05', 'paaberopelsen-er-sendt', 'BH', 'forhold');
    const knapper = kortet.getAllByRole('button').filter((k) => k.className.includes('primaer'));
    expect(knapper.map((k) => k.textContent?.trim())).toEqual(['Svar på påberopelsen']);
  });

  it('BH: «Send nytt svar» står ved byggherrens svar uten hjelpetekst, og bare der (U-16 i BF-44)', async () => {
    await vis('BF-02A', 'korrigeringen-er-sendt', 'BH', 'forhold');
    const knappen = screen.getByRole('button', { name: 'Send nytt svar' });
    const raden = knappen.closest('li')!;
    expect(raden.querySelector('h4')?.textContent).toMatch(/^Svar på forholdet/);
    expect(knappen).not.toHaveAttribute('aria-describedby');
    expect(screen.getAllByRole('button', { name: /Send nytt svar/ })).toHaveLength(1);
  });

  it('BH: etter korrigeringen har kortet ingen primærhandling', async () => {
    const kortet = await vis('BF-02A', 'korrigeringen-er-sendt', 'BH', 'forhold');
    expect(
      kortet.queryAllByRole('button').filter((k) => k.className.includes('primaer'))
    ).toHaveLength(0);
  });

  it('i fristsporet uten varsel eller krav åpner hovedvalget «Send krav om fristforlengelse» kravskjemaet for fristen (G-3 i BF-20, #1636, U-1 i BF-51)', async () => {
    await vis('BF-04', 'forholdet-er-avslaatt', 'TE', 'frist');
    await fireEvent.click(screen.getByRole('button', { name: 'Send krav om fristforlengelse' }));
    expect(
      within(screen.getByRole('form')).getByRole('heading', { name: /^Krav om fristforlengelse/ })
    ).toBeTruthy();
    expect(screen.queryByText(HANDLINGENE.ikkeBygget)).toBeNull();
  });

  it('i demoruta er «Oppdater kravet» primær etter svaret og åpner kravskjemaet for vederlaget (#1636, BF-14)', async () => {
    const kortet = await vis('BF-04', 'te-har-mottatt-svaret', 'TE', 'vederlag');
    await fireEvent.click(kortet.getByRole('button', { name: 'Oppdater kravet' }));
    expect(
      await screen.findByRole('heading', { name: /^(?:\d+\. )?Vederlagsjustering$/, level: 3 })
    ).toBeTruthy();
    expect(screen.queryByText(HANDLINGENE.ikkeBygget)).toBeNull();
  });
});

describe('vedlegg til den nye versjonen av påberopelsen (BF-10, #1653)', () => {
  async function aapneUtkastet() {
    const demosak = lagDemosak(finnForloep('BF-02C')!, 'te-vil-sende-ny-versjon', 'TE');
    const lastOppVedlegg = vi.fn(demosak.lastOppVedlegg);
    const slettVedlegg = vi.fn(demosak.slettVedlegg);
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
      lastOppVedlegg,
      slettVedlegg,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'forhold' });
    await oppdater();
    return { demosak, lastOppVedlegg, slettVedlegg };
  }
  const oppdater = async () =>
    fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));
  const velgFil = (...navn: string[]) =>
    fireEvent.change(screen.getByLabelText(/^Vedlegg/, { selector: 'input' }), {
      target: { files: navn.map((n) => new File(['%PDF-1.4'], n, { type: 'application/pdf' })) },
    });
  const skjema = () => within(screen.getByRole('form'));
  const lastOpp = async (navn: string) => {
    await velgFil(navn);
    // Vent på filnavnet i utkastet før vi slår opp knappen (#3638).
    const utkast = skjema();
    await utkast.findByText(navn);
    utkast.getByRole('button', { name: `Fjern ${navn}` });
  };
  const seBrevet = () =>
    fireEvent.click(skjema().getByRole('button', { name: 'Se brevet før sending' }));
  const send = async () => {
    const sending = within(await screen.findByRole('region', { name: 'Sending' }));
    await fireEvent.click(sending.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(sending.getByRole('button', { name: 'Send til byggherren' }));
    await screen.findByText(/Brevet er sendt til byggherren/);
  };
  const forkast = async () => {
    await fireEvent.click(skjema().getByRole('button', { name: 'Forkast utkast' }));
    const dialogen = within(screen.getByRole('dialog', { name: 'Forkaste utkastet?' }));
    expect(
      dialogen.getByText('Begrunnelsen og vedleggene i utkastet slettes. Det kan ikke gjøres om.')
    ).toBeTruthy();
    await fireEvent.click(dialogen.getByRole('button', { name: 'Forkast utkast' }));
  };

  it('vedlegget står i brevkontrollen, i utkastet når TE går tilbake, og i brevet som sendes; den neste versjonen starter uten vedlegg, og det sendte brevet beholder sitt (U-8, VS-U38)', async () => {
    const { demosak, slettVedlegg } = await aapneUtkastet();
    expect(screen.queryByText(/De tidligere vedleggene/)).toBeNull();
    await lastOpp('pålegget.pdf');
    await seBrevet();
    const brevet = await screen.findByRole('article', { name: /^Påberopelse av/ });
    expect(brevet).toHaveTextContent('pålegget.pdf');
    await fireEvent.click(screen.getByRole('link', { name: /Tilbake til utkastet/ }));
    expect(skjema().getByRole('button', { name: 'Fjern pålegget.pdf' })).toBeTruthy();
    await seBrevet();
    await send();
    const dokumentene = () =>
      demosak
        .journal()
        .filter((r) => r.event_type === 'dokument_registrert')
        .map((r) => JSON.stringify(r));
    const sendt = dokumentene().at(-1)!;
    expect(sendt).toContain('pålegget.pdf');

    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    await oppdater();
    expect(screen.queryByRole('button', { name: /^Fjern / })).toBeNull();
    expect(
      screen.getByText(/^Legg ved det som er nytt\. De tidligere vedleggene står i brev 3\. /)
    ).toBeTruthy();
    await fireEvent.input(teksten(), { target: { value: 'Ny begrunnelse.' } });
    await seBrevet();
    const neste = await screen.findByRole('article', { name: /^Påberopelse av/ });
    expect(neste).not.toHaveTextContent('pålegget.pdf');
    expect(dokumentene().at(-1)).toBe(sendt);

    // Brev 4 har også vedlegg, så brev 5 viser til begge brevene.
    await fireEvent.click(screen.getByRole('link', { name: /Tilbake til utkastet/ }));
    await lastOpp('tegning.pdf');
    await seBrevet();
    await send();
    await fireEvent.click(screen.getByRole('button', { name: 'Tilbake til saken' }));
    await oppdater();
    expect(screen.getByText(/ De tidligere vedleggene står i brev 3 og brev 4\. /)).toBeTruthy();
    expect(slettVedlegg).not.toHaveBeenCalled();
  });

  it('«Forkast utkast» sletter vedleggene i utkastet, og «Fjern» sletter vedlegget som fjernes (#1653)', async () => {
    medDialog();
    const { lastOppVedlegg, slettVedlegg } = await aapneUtkastet();
    for (const navn of ['a.pdf', 'b.pdf', 'c.pdf']) await lastOpp(navn);
    const [a, b, c] = await Promise.all(
      lastOppVedlegg.mock.results.map(async (r) => (await r.value).vedlegg_id)
    );
    await fireEvent.click(skjema().getByRole('button', { name: 'Fjern b.pdf' }));
    expect(slettVedlegg.mock.calls.map(([, id]) => id)).toEqual([b]);
    await forkast();
    expect(slettVedlegg.mock.calls.map(([, id]) => id)).toEqual([b, a, c]);
    await oppdater();
    expect(screen.queryByRole('button', { name: /^Fjern / })).toBeNull();
  });

  it('brevkontrollen venter på opplastingen og sier hvorfor, også når TE har vært på oversikten, og et vedlegg som er lastet opp etter at utkastet er forkastet, slettes (MM-U32, #1653)', async () => {
    medDialog();
    const { demosak, lastOppVedlegg, slettVedlegg } = await aapneUtkastet();
    let ferdig = () => {};
    lastOppVedlegg.mockImplementation(async (...arg) => {
      await new Promise<void>((r) => (ferdig = r));
      return demosak.lastOppVedlegg(...arg);
    });
    await velgFil('sen.pdf', 'neste.pdf');
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til forholdet' }));
    await oppdater();
    expect(screen.getByText('Laster opp sen.pdf …')).toBeTruthy();
    await fireEvent.submit(screen.getByRole('form'));
    expect(screen.getByText('Vent til vedleggene er lastet opp.')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
    await forkast();
    await oppdater();
    ferdig();
    await vi.waitFor(() => expect(slettVedlegg).toHaveBeenCalledTimes(1));
    // Den andre fila er valgt i utkastet som er forkastet, så den lastes ikke opp i det nye.
    await new Promise((r) => setTimeout(r));
    expect(lastOppVedlegg).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /^Fjern / })).toBeNull();
    expect(screen.queryByText(/ble ikke lastet opp/)).toBeNull();
  });

  it('feilen fra en opplasting og vedlegget som ble lastet opp mens TE var på oversikten, står i utkastet når TE kommer tilbake (#1653)', async () => {
    const { demosak, lastOppVedlegg } = await aapneUtkastet();
    let avvis = () => {};
    lastOppVedlegg
      .mockImplementation(demosak.lastOppVedlegg)
      .mockImplementationOnce(
        () => new Promise((_, nei) => (avvis = () => nei(new Error('Filen er tom.'))))
      );
    await velgFil('tom.pdf', 'hel.pdf');
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til forholdet' }));
    avvis();
    await vi.waitFor(() => expect(lastOppVedlegg).toHaveBeenCalledTimes(2));
    await oppdater();
    expect(await screen.findByText('tom.pdf ble ikke lastet opp. Filen er tom.')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Fjern hel.pdf' })).toBeTruthy();
    expect(screen.queryByText(/^Laster opp/)).toBeNull();
  });
});
