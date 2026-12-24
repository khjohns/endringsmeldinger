/**
 * TEs krav om vederlagsjustering i Varden (BF-14, økt 3 i #1663), med brukerforløpet BF-01 og
 * kjernen i minnet. Forventningene viser til D- og U-punktene i bestillingen
 * `docs/domenetabell/brukerforlop/BF-14.md` og til vedtakene der. Brevteksten er kjernens; her
 * prøves at skjemaet sender det TE fyller ut, og at det som mangler, står ved feltet.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, type Demosak } from '#lib/kjernesak/demosak.ts';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import type { Journalrad } from '#kjerne/typer.ts';

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Ingen nettverk.'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function aapneSomTe(punkt: string) {
  let demosak: Demosak | null = null;
  render(Demoforloep, {
    forloep: finnForloep('BF-01')!,
    punkt,
    onpunkt: () => {},
    onstart: (d: Demosak) => (demosak = d),
  });
  const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
  await fireEvent.click(panel.getByRole('radio', { name: 'TE' }));
  await fireEvent.click(await screen.findByRole('button', { name: /^Vederlagsjustering/ }));
  return () => demosak!;
}

const knapp = (name: string | RegExp) => screen.getByRole('button', { name });

/** Det første kravet er hovedvalget i et vederlagsspor uten varsel eller krav (U-1 i BF-51). */
const aapneKravet = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Send krav om vederlagsjustering' }));
const felt = (name: string) => screen.getByLabelText(name, { exact: true }) as HTMLInputElement;
const skriv = (name: string, value: string) => fireEvent.input(felt(name), { target: { value } });

/** Det siste kravet i journalen, slik kjernen lagret det. */
const sistSendt = (j: Journalrad[]) =>
  (j.findLast((r) => 'krav' in r.data)!.data as { krav: Record<string, unknown>[] }).krav[0];

async function sendBrevet() {
  await fireEvent.click(knapp('Se brevet før sending'));
  await fireEvent.click(
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
  );
  await fireEvent.click(knapp('Send til byggherren'));
  await screen.findByText('Brevet er sendt til byggherren.');
}

/** Forbeholdet i vederlagskravet er foldet sammen til TE åpner det (#2910). */
const aapneForbeholdet = async () => {
  const knappen = screen.queryByRole('button', { name: /^Forbehold/ });
  if (knappen?.getAttribute('aria-expanded') === 'false') await fireEvent.click(knappen);
};

describe('TE krever vederlag med kravposter i Varden (BF-14)', () => {
  it('viser postene før varslene i skjemaet uten brevets numre, og brevet har varselet før posten i delen med nummer (U-15 i BF-14, svar 2 A i #2697)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await fireEvent.click(knapp('Ferdig'));

    // Skjemaet kan nå lage brevet, og numrene kommer ikke til underveis.
    const posten = screen.getByRole('heading', { level: 3, name: 'Vederlagsjustering' });
    const varslene = screen.getByRole('heading', { level: 3, name: 'Varslene' });
    expect(
      posten.compareDocumentPosition(varslene) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.queryAllByRole('heading', { level: 3, name: /^\d+\./ })).toEqual([]);
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panelet.getByRole('link', { name: 'Vederlagsjustering' })).toBeVisible();
    expect(panelet.getByRole('link', { name: 'Varslene' })).toBeVisible();
    expect(panelet.queryByText(/^\d+\./)).toBeNull();

    await fireEvent.click(knapp('Se brevet før sending'));
    const brevet = await screen.findByRole('article', { name: /^Krav om vederlagsjustering/ });
    expect(
      within(brevet)
        .getAllByRole('heading', { level: 3 })
        .map((t) => t.textContent)
    ).toEqual([
      expect.stringMatching(/^\s*1\s+Forholdet\s*$/u),
      expect.stringMatching(/^\s*2\s+Vederlagsjustering\s*$/u),
      'For Veidekke Entreprenør AS',
    ]);
    // Kravet har ett varsel, og det står først i delen med kravet.
    expect(brevet.textContent!.replace(/\s+/g, ' ')).toMatch(
      /2 Vederlagsjustering Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34\.1\.2\. .*P1 Omlegging av rør/
    );
  });

  it('#2185: tabellhodet vises først når en kravpost er ferdig', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    const postene = screen.getByRole('region', { name: /Vederlagsjustering.*pkt\./ });
    expect(postene.querySelector('.kolonner')).toBeNull();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await fireEvent.click(knapp('Ferdig'));
    expect(postene.querySelector('.kolonner')).toBeInTheDocument();
  });

  it('linja ved posten nevner varselet ved navnet og sier at det gis i dette brevet (språkfila, «Navnet på et varsel», #1901)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
    expect(
      screen.getByText(/^Varsel før regningsarbeidet settes i gang, gis i dette brevet\./)
    ).toBeTruthy();
  });

  it('#3017: oppgjørsformen er en knapperad med bare navnene, og forklaringen står ved feltet valget åpner', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    const raden = screen.getByRole('group', { name: 'Oppgjørsform' });
    expect(raden).toHaveClass('knapperad');
    expect(
      within(raden)
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Fast sum', 'Enhetspriser', 'Regningsarbeid']);
    await fireEvent.click(screen.getByRole('radio', { name: 'Fast sum' }));
    expect(felt('Beløpet du krever')).toHaveAccessibleDescription(
      'Beløpet er et tilbud byggherren kan godkjenne.'
    );
    await fireEvent.click(screen.getByRole('radio', { name: 'Enhetspriser' }));
    expect(screen.queryByText(/utførte mengder|krevd beløp/)).toBeNull();
    await fireEvent.click(screen.getByRole('radio', { name: 'Regningsarbeid' }));
    expect(screen.queryByText(/etter punkt 30|krevd beløp/)).toBeNull();
    expect(felt('Kostnadsoverslag, Valgfri')).toHaveAccessibleDescription(
      'En opplysning, ikke et tilbud. Varsle byggherren hvis overslaget ser ut til å bli overskredet.'
    );
  });

  it('#3017: skjemaet har ikke setningene om kravpostene og varslene, og «eks. mva.» står bare under «Vederlagsjustering»', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    const skjema = screen.getByRole('form');
    expect(skjema).not.toHaveTextContent('Del kravet i kravposter');
    expect(skjema).not.toHaveTextContent('Dette er det første kravet');
    expect(skjema).not.toHaveTextContent('Et varsel uten krav sender du');
    expect(skjema).not.toHaveTextContent('Varslene kravet trenger');
    expect(screen.getAllByText(/eks\. mva\./i).map((e) => e.textContent)).toEqual([
      'Beløpene er eks. mva.',
    ]);
  });

  it('#3017: varselet etter punkt 34.1.2 som gis i brevet, har datoene som rader med virkningen, og lenken «Varselet er gitt før» med navnet på varselet', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    const rad = screen
      .getByRole('heading', { level: 4, name: 'Varsel om vederlagsjustering' })
      .closest('li')!;
    expect(within(rad).getAllByText('Gis i dette brevet.')).toHaveLength(1);
    const datoene = within(rad.querySelector('dl')!);
    expect(datoene.getByText('Klar over forholdet')).toBeTruthy();
    expect(datoene.getByText('Varsles').nextElementSibling).toHaveTextContent(/^\d+\. \w+ \d{4}$/);
    expect(datoene.getByText('Tid brukt').nextElementSibling).toHaveTextContent(
      /^\d+ kalenderdager$/
    );
    expect(within(rad).getByText('Kravet kan tapes hvis varselet kommer for sent.')).toBeTruthy();
    expect(rad).not.toHaveTextContent('etter at totalentreprenøren ble klar over');
    expect(
      within(rad).getByRole('button', {
        name: 'Varselet er gitt før',
        description: 'Varsel om vederlagsjustering',
      })
    ).toBeTruthy();
  });

  it('#3017: den særskilte posten med regningsarbeid sier at arbeidet skal varsles før det settes i gang, fordi skjemaet ikke har varselet etter punkt 34.4 for posten (OV-U106)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
    const seksjonen = within(
      screen.getByRole('region', {
        name: /^Særskilt vederlagsjustering pkt\.\s34\.1\.3\sannet\sledd$/,
      })
    );
    await fireEvent.click(seksjonen.getByRole('radio', { name: 'Regningsarbeid' }));
    expect(
      seksjonen.getByText('Regningsarbeid skal varsles før arbeidet settes i gang.')
    ).toBeTruthy();
  });

  it('det første kravet begynner med én åpen kravpost, og det som mangler, står øverst og ved feltet (MM-U32, D-1)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    expect(await screen.findByRole('heading', { name: 'P1', level: 4 })).toBeTruthy();
    await fireEvent.click(knapp('Se brevet før sending'));
    const mangler = within(
      screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' })
    );
    expect(mangler.getByRole('link', { name: 'P1: Beskriv posten.' })).toBeTruthy();
    expect(mangler.getByRole('link', { name: 'P1: Velg oppgjørsformen.' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  });

  it('TE sender fast sum og regningsarbeid med PNS, og kravet bærer oppgjørsformen, beløpet og overslaget per post (D-1, D-3, D-5, KA-U61, KA-U66)', async () => {
    const demosak = await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await skriv('PNS, Valgfri', '31');
    await fireEvent.click(knapp('Ferdig'));
    await fireEvent.click(knapp('Legg til kravpost'));
    await skriv('Beskrivelse av posten', 'Ekstra graving');
    await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
    await skriv('Kostnadsoverslag, Valgfri', '150000');
    await fireEvent.click(knapp('Ferdig'));

    const panel = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panel.getByText('Faste beløp').nextElementSibling).toHaveTextContent('210 000 kr');
    expect(panel.getByText('Anslag og overslag, ikke krevd').nextElementSibling).toHaveTextContent(
      '150 000 kr'
    );
    expect(screen.getByText('Overslag').parentElement).toHaveTextContent('150 000 kr');

    // U-5: panelet skiller de faste beløpene fra overslaget, og sier hva som er tilbud.
    expect(
      screen.getByText(
        'Kravet for P1 er et tilbud etter punkt 34.2.1. Byggherren kan godkjenne beløpet.'
      )
    ).toBeTruthy();
    // VS-U48 og VS-U49: kravet regnes også som varselet etter § 34.4 for P2, som ikke har stått i
    // saken før. Ordene står i språkfila, «Varselet i kravet».
    const raden = screen.getByText('Gjelder P2').closest('li')!;
    expect(within(raden).getByText('Gis i dette brevet.')).toBeTruthy();

    await sendBrevet();
    const innhold = sistSendt(demosak().journal());
    expect(innhold.kravposter).toEqual([
      expect.objectContaining({
        betegnelse: 'P1',
        oppgjoersform: 'tilbud',
        beloep: 210000,
        pns: '31',
      }),
      expect.objectContaining({
        betegnelse: 'P2',
        oppgjoersform: 'regningsarbeid',
        kostnadsoverslag: 150000,
      }),
    ]);
    expect(innhold.kravposter).toEqual([
      expect.not.objectContaining({ varsel: expect.anything() }),
      expect.not.objectContaining({ varsel: expect.anything() }),
    ]);
  });

  it('den nye versjonen har postene fra forrige krav, og et trekk står i kravet og kan angres før sending (D-4, D-18, KA-U56, KA-U75)', async () => {
    const demosak = await aapneSomTe('te-har-mottatt-svaret');
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater kravet' }));
    // KA-U56: P1 fra brev 3 står uten at TE gjør noe.
    expect(await screen.findByRole('button', { name: 'Endre P1' })).toBeTruthy();
    await fireEvent.click(knapp('Endre P1'));
    await fireEvent.click(knapp('Trekk P1'));
    expect(screen.getByText(/Kravet i P1 trekkes i dette brevet/)).toBeTruthy();
    // F-6: trekket angres, og posten står igjen.
    await fireEvent.click(knapp('Angre trekket av P1'));
    expect(screen.queryByText(/Kravet i P1 trekkes/)).toBeNull();

    await fireEvent.click(knapp('Endre P1'));
    await fireEvent.click(knapp('Trekk P1'));
    await fireEvent.click(knapp('Legg til kravpost'));
    await skriv('Beskrivelse av posten', 'Tetting av gjennomføringer');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '45000');
    await fireEvent.click(knapp('Ferdig'));
    await sendBrevet();
    const innhold = sistSendt(demosak().journal());
    expect((innhold.trekker as string[]).length).toBe(1);
    expect(innhold.kravposter).toEqual([expect.objectContaining({ betegnelse: 'P2' })]);

    // KA-U75: P1 kan tas med igjen i neste brev, med samme betegnelse.
    await fireEvent.click(knapp('Tilbake til saken'));
    // Før byggherrens svar står «Oppdater kravet» ved kravet (#2477).
    await fireEvent.click(
      await screen.findByText((_, e) => e?.getAttribute('data-handling') === 'krav:vederlag')
    );
    await fireEvent.click(await screen.findByRole('button', { name: /^Ta med igjen P1/ }));
    expect(
      screen.getByRole('heading', { name: 'P1 Kravposten i bevis-saken', level: 4 })
    ).toBeTruthy();
  });

  it('etter et trekk tas kravposten med igjen i stedet for den tomme skjemaet åpner med, og kravet kan sendes (OV-U144 punkt 3, KA-U75)', async () => {
    const demosak = await aapneSomTe('te-har-mottatt-svaret');
    await fireEvent.click(await screen.findByRole('button', { name: /^Trekk kravet/ }));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await screen.findByText('Brevet er sendt til byggherren.');
    await fireEvent.click(knapp('Tilbake til saken'));
    await aapneKravet();
    await fireEvent.click(await screen.findByRole('button', { name: /^Ta med igjen P1/ }));
    await fireEvent.click(knapp('Ferdig'));
    await fireEvent.click(knapp('Se brevet før sending'));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    expect(screen.queryByText('Forrige brev')).toBeNull();
    expect(screen.queryByText('Viser til')).toBeNull();
    await fireEvent.click(knapp('Send til byggherren'));
    await screen.findByText('Brevet er sendt til byggherren.');
    expect(sistSendt(demosak().journal()).kravposter).toEqual([
      expect.objectContaining({ betegnelse: 'P1' }),
    ]);
  });

  it('for en ny post med justerte enhetspriser kan TE oppgi at varselet er gitt i et dokument, og dokumentet legges ved kravet (VS-U50, VS-U51, VS-U53, D-19)', async () => {
    const demosak = await aapneSomTe('te-har-mottatt-svaret');
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater kravet' }));
    await fireEvent.click(knapp('Legg til kravpost'));
    await skriv('Beskrivelse av posten', 'Tetting av gjennomføringer');
    await fireEvent.click(screen.getByRole('radio', { name: /^Enhetspriser/ }));
    // #3082 punkt 5: «Kontraktens» og «Justerte» i knapperaden, med henvisningen ved etiketten.
    const prisene = screen.getByRole('group', { name: /^Enhetsprisene/ });
    expect(prisene.querySelector('legend')).toHaveTextContent('Enhetsprisene, pkt. 34.3.2');
    expect(
      within(prisene)
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Kontraktens', 'Justerte']);
    await fireEvent.click(within(prisene).getByRole('radio', { name: 'Justerte' }));
    await fireEvent.click(knapp('Ferdig'));
    await fireEvent.click(knapp('Varselet er gitt før'));

    // D-19, OV-U79: kravet sendes ikke uten typen, datoen, dokumentet og beskrivelsen.
    await fireEvent.click(knapp('Se brevet før sending'));
    const mangler = within(
      screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' })
    );
    expect(
      mangler.getByRole('link', { name: 'P2: Oppgi datoen varselet ble sendt.' })
    ).toBeTruthy();
    expect(
      mangler.getByRole('link', { name: 'P2: Legg ved dokumentet du varslet i.' })
    ).toBeTruthy();
    expect(mangler.getByRole('link', { name: 'P2: Beskriv varselet.' })).toBeTruthy();

    // VS-U72: opplysningen fra kapittel B står ved dokumentet, uansett type.
    expect(
      screen.getByText(/^Etter kapittel B i kontraktsgrunnlaget skal varsel om endring sendes/)
    ).toBeTruthy();
    const gitt = within(screen.getByRole('group', { name: 'Hvordan ble varselet gitt?' }));
    await fireEvent.click(gitt.getByRole('radio', { name: 'E-post' }));
    await skriv('Datoen det ble sendt', '2026-09-28');
    await skriv('Kort beskrivelse av varselet', 'Varsel om justerte enhetspriser.');
    const fil = new File(['%PDF-1.4'], 'varsel.pdf', { type: 'application/pdf' });
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [fil] },
    });
    await screen.findByText('varsel.pdf');
    await fireEvent.click(knapp('Se brevet før sending'));
    const brevet = await screen.findByRole('article', { name: /Krav om vederlagsjustering/ });
    expect(brevet.textContent).toMatch(
      /Totalentreprenøren varslet i totalentreprenørens e-post av 28\.\s+september\s+2026 krav om justering av enhetsprisene for P2 \(punkt\u00a034\.3\.3 første ledd\)\. Brevet er vedlagt\./
    );
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await screen.findByText('Brevet er sendt til byggherren.');
    const [, p2] = sistSendt(demosak().journal()).kravposter as {
      varsel?: { art: string; varsel?: unknown };
    }[];
    expect(p2.varsel?.art).toBe('gitt');
    expect(typeof p2.varsel?.varsel).toBe('string');
    // OV-U79: beskrivelsen av varselet som er lagt til, står i saken (krav fra #2074 i #807).
    await fireEvent.click(knapp('Tilbake til saken'));
    const varselet = await screen.findByRole('heading', {
      level: 4,
      name: /^Varsel om justerte enhetspriser\./,
    });
    // OV-U85: datoen TE oppga at varselet ble sendt, står ved det.
    expect(varselet.closest('li')).toHaveTextContent(/28\. september 2026/);
  });

  it('var det forrige kravet varselet for regningsarbeidet, kan neste versjon vise til en tidligere e-post som var glemt, og valget kan angres (VS-U139, IM-66)', async () => {
    const demosak = await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Lensing');
    await fireEvent.click(screen.getByRole('radio', { name: 'Regningsarbeid' }));
    await sendBrevet();
    const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
    await fireEvent.click(panel.getByRole('radio', { name: 'BH' }));
    await fireEvent.click(panel.getByRole('radio', { name: 'TE' }));
    const sporet = await screen.findByRole('button', { name: /^Vederlagsjustering/ });
    await fireEvent.click(sporet);
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater kravet' }));
    const raden = () => document.querySelector<HTMLElement>('li[id*="varselrad-"]')!;
    expect(raden()).toHaveTextContent(/Gitt med kravet i brev/);
    await fireEvent.click(
      within(raden()).getByRole('button', { name: 'Varselet ble gitt tidligere' })
    );
    expect(raden()).not.toHaveTextContent(/Gitt med kravet i brev/);
    await fireEvent.click(within(raden()).getByRole('button', { name: 'Angre' }));
    expect(raden()).toHaveTextContent(/Gitt med kravet i brev/);
    await fireEvent.click(
      within(raden()).getByRole('button', { name: 'Varselet ble gitt tidligere' })
    );
    const gitt = within(screen.getByRole('group', { name: 'Hvordan ble varselet gitt?' }));
    await fireEvent.click(gitt.getByRole('radio', { name: 'E-post' }));
    await skriv('Datoen det ble sendt', '2026-09-28');
    await skriv('Kort beskrivelse av varselet', 'Varsel om lensing.');
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], 'varsel.pdf', { type: 'application/pdf' })] },
    });
    await screen.findByText('varsel.pdf');
    await fireEvent.click(knapp('Se brevet før sending'));
    const brevet = await screen.findByRole('article', { name: /Krav om vederlagsjustering/ });
    expect(brevet.textContent).toMatch(
      /varslet i totalentreprenørens e-post av 28\.\s+september\s+2026 at arbeidet i P1 utføres som regningsarbeid/
    );
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await screen.findByText('Brevet er sendt til byggherren.');
    expect(sistSendt(demosak().journal()).kravposter).toEqual([
      expect.objectContaining({ varsel: expect.objectContaining({ art: 'gitt' }) }),
    ]);
  });

  it('panelet «Punktene» markerer punktet for avsnittet du står i, når dokumentet eller et indre element ruller og i bunnen, og hver kravpost er en lenke til kravposten (U-15 i BF-14, #1827)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    const panelet = within(
      screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!
    );
    const lenke = (navn: string) => panelet.getByRole('link', { name: navn });
    const avsnitt = (navn: string) => document.querySelector(lenke(navn).getAttribute('href')!)!;
    const merket = () =>
      panelet
        .getAllByRole('link')
        .filter((a) => a.getAttribute('aria-current') === 'location')
        .map((a) => a.textContent);
    // Avsnittene er under linja 30 % ned i vinduet, bortsett fra dem som er rullet forbi.
    const toppen = (forbi: string[]) => {
      for (const navn of ['Vederlagsjustering', 'Varslene', 'Forbehold'])
        vi.spyOn(avsnitt(navn), 'getBoundingClientRect').mockReturnValue({
          top: forbi.includes(navn) ? 0 : window.innerHeight,
        } as DOMRect);
    };
    // Et indre element som ruller, teller som dokumentet.
    const rulleflate = avsnitt('Vederlagsjustering').parentElement!;
    const rull = async () => {
      await fireEvent.scroll(rulleflate);
      await new Promise((ferdig) => requestAnimationFrame(ferdig));
    };
    toppen([]);
    await rull();
    expect(merket()).toEqual(['Vederlagsjustering']);
    // Saksruta ruller dokumentet (#1630).
    toppen(['Vederlagsjustering', 'Varslene']);
    await fireEvent.scroll(document);
    await new Promise((ferdig) => requestAnimationFrame(ferdig));
    expect(merket()).toEqual(['Varslene']);
    toppen(['Vederlagsjustering']);
    await rull();
    expect(merket()).toEqual(['Vederlagsjustering']);
    toppen(['Vederlagsjustering', 'Varslene']);
    await rull();
    expect(merket()).toEqual(['Varslene']);
    // En annen flate i bunnen, som brevet ved siden av, flytter ikke markeringen.
    const annen = document.createElement('div');
    document.body.append(annen);
    for (const [felt, verdi] of [
      ['scrollTop', 600],
      ['clientHeight', 400],
      ['scrollHeight', 1000],
    ] as const)
      Object.defineProperty(annen, felt, { configurable: true, value: verdi });
    await fireEvent.scroll(annen);
    await new Promise((ferdig) => requestAnimationFrame(ferdig));
    expect(merket()).toEqual(['Varslene']);
    annen.remove();
    // Et klikk i panelet som ikke ruller, markerer punktet det fører til.
    window.location.hash = lenke('Forbehold').getAttribute('href')!;
    await fireEvent(window, new HashChangeEvent('hashchange'));
    expect(merket()).toEqual(['Forbehold']);
    window.location.hash = '';
    toppen(['Vederlagsjustering', 'Varslene']);
    await rull();
    expect(merket()).toEqual(['Varslene']);
    // I bunnen er det siste punktet markert, også når det ikke når linja.
    for (const [felt, verdi] of [
      ['scrollTop', 600],
      ['clientHeight', 400],
      ['scrollHeight', 1000],
    ] as const)
      Object.defineProperty(rulleflate, felt, { configurable: true, value: verdi });
    await rull();
    expect(merket()).toEqual(['Forbehold']);
    const p1 = panelet.getByRole('link', { name: /^P1/ });
    expect(document.querySelector(p1.getAttribute('href')!)?.classList.contains('post')).toBe(true);
  });

  it('den særskilte vederlagsjusteringen står åpen når den legges til, og som en leselinje med «Endre» etter «Ferdig» (system.md «Én leselinje til du åpner», #1827 punkt 2)', async () => {
    const demosak = await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await fireEvent.click(knapp('Ferdig'));

    await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
    const seksjonen = within(
      screen.getByRole('region', {
        name: /^Særskilt vederlagsjustering pkt\.\s34\.1\.3\sannet\sledd$/,
      })
    );
    // OV-U106: posten har en oppgjørsform som en kravpost, og valget står først.
    expect(document.activeElement).toBe(seksjonen.getByRole('group', { name: 'Oppgjørsform' }));
    await fireEvent.click(seksjonen.getByRole('button', { name: 'Ferdig' }));
    expect(seksjonen.queryByRole('group', { name: 'Oppgjørsform' })).toBeNull();
    // #3143: oppgjørsformen er ikke valgt, så posten har «Fyll ut».
    expect(document.activeElement).toBe(knapp('Fyll ut særskilt vederlagsjustering'));

    // MM-U32: en oppgjørsform som ikke er valgt, står i oppsummeringen, og lenken åpner valget.
    await fireEvent.click(knapp('Se brevet før sending'));
    const mangler = () =>
      within(screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' }));
    await fireEvent.click(mangler().getByRole('link', { name: /^Særskilt vederlagsjustering/ }));
    expect(document.activeElement).toBe(seksjonen.getByRole('group', { name: 'Oppgjørsform' }));
    await fireEvent.click(seksjonen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.click(seksjonen.getByRole('button', { name: 'Ferdig' }));

    // Et tomt beløp ved fast sum står i oppsummeringen, og lenken åpner feltet.
    await fireEvent.click(mangler().getByRole('link', { name: /^Særskilt vederlagsjustering/ }));
    expect(document.activeElement).toBe(seksjonen.getByLabelText('Beløpet du krever'));
    await fireEvent.input(seksjonen.getByLabelText('Beløpet du krever'), {
      target: { value: '40000' },
    });
    await fireEvent.click(seksjonen.getByRole('button', { name: 'Ferdig' }));
    expect(seksjonen.getByText(/^40\s000/)).toBeTruthy();

    await sendBrevet();
    expect(sistSendt(demosak().journal()).saerskilt).toEqual({
      produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 },
    });
  });

  it('beløpet du krever får sifrene gruppert når feltet mister fokus, og kravet har det samme beløpet (#2708)', async () => {
    const demosak = await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '1210000');
    await fireEvent.blur(felt('Beløpet du krever'));
    expect(felt('Beløpet du krever').value).toBe('1\u00a0210\u00a0000');
    await fireEvent.click(knapp('Ferdig'));
    await sendBrevet();
    expect(sistSendt(demosak().journal()).kravposter).toEqual([
      expect.objectContaining({ oppgjoersform: 'tilbud', beloep: 1210000 }),
    ]);
  });

  it('panelet viser «Ikke ferdig» for den særskilte vederlagsjusteringen til den har en oppgjørsform, og ved fast sum et beløp, ikke en strek (#2701, arbeidsvalget 05.12)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    const raden = () =>
      panelet.getByRole('link', { name: 'Særskilt vederlagsjustering' }).closest('li')!;
    expect(raden().textContent).toContain('Ikke ferdig');
    const seksjonen = within(
      screen.getByRole('region', {
        name: /^Særskilt vederlagsjustering pkt\.\s34\.1\.3\sannet\sledd$/,
      })
    );
    await fireEvent.click(seksjonen.getByRole('radio', { name: /^Fast sum/ }));
    expect(raden().textContent).toContain('Ikke ferdig');
    await fireEvent.input(seksjonen.getByLabelText('Beløpet du krever'), {
      target: { value: '40000' },
    });
    expect(raden().textContent).not.toContain('Ikke ferdig');
    expect(raden().textContent).toMatch(/40\s000/);
  });

  it('den særskilte vederlagsjusteringen etter en beregningsregel sendes med anslaget og uten beløp, og panelet har ikke setningen om beregningsregelen (OV-U106, #3017)', async () => {
    const demosak = await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await fireEvent.click(knapp('Ferdig'));

    await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
    const seksjonen = within(
      screen.getByRole('region', {
        name: /^Særskilt vederlagsjustering pkt\.\s34\.1\.3\sannet\sledd$/,
      })
    );
    await fireEvent.click(seksjonen.getByRole('radio', { name: /^Enhetspriser/ }));
    expect(seksjonen.queryByLabelText('Beløpet du krever')).toBeNull();
    await fireEvent.input(seksjonen.getByLabelText(/^Anslag/), { target: { value: '30000' } });
    await fireEvent.click(seksjonen.getByRole('button', { name: 'Ferdig' }));
    expect(seksjonen.getByText('Anslag').parentElement).toHaveTextContent('30 000 kr');
    // #3017 punkt 3: panelet sier ikke at posten gjøres opp etter en beregningsregel.
    expect(screen.queryByText(/beregningsregel/)).toBeNull();

    await sendBrevet();
    expect(sistSendt(demosak().journal()).saerskilt).toEqual({
      produktivitet: { oppgjoersform: 'enhetspriser', anslag: 30000 },
    });
  });

  it('brevkontrollen for kravet viser overskriftene i punktene som overskrifter (#1824, kommentaren 6833409907)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await skriv('Beløpet du krever', '210 000');
    await fireEvent.click(knapp('Ferdig'));
    // Feltet og punktet har overskriften som navn, så feltet finnes på rollen (#2138).
    await aapneForbeholdet();
    await fireEvent.input(screen.getByRole('textbox', { name: 'Forbehold, Valgfri' }), {
      target: { value: 'Forbeholdet om grunnforholdene.' },
    });
    await fireEvent.click(knapp('Se brevet før sending'));
    const brevet = await screen.findByRole('article', { name: /Krav om vederlagsjustering/ });
    const overskrifter = within(brevet)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(overskrifter).toEqual(
      expect.arrayContaining([expect.stringMatching(/Vederlagsjustering$/)])
    );
    // Forbeholdet står én gang, i punktet sitt, og ikke i tillegg under det siste avsnittet.
    expect(within(brevet).getAllByText(/Forbeholdet om grunnforholdene\./)).toHaveLength(1);
  });
});

describe('en post i panelet «Punktene i brevet» åpner posten og flytter fokus dit (#2944)', () => {
  const panelet = () =>
    within(screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!);

  it('klikk på P2 med to lukkede poster åpner P2 med fokus i beskrivelsen, og lenken hopper ikke til ankeret', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(knapp('Ferdig'));
    await fireEvent.click(knapp('Legg til kravpost'));
    await skriv('Beskrivelse av posten', 'Tetting av gjennomføringer');
    await fireEvent.click(knapp('Ferdig'));
    expect(screen.queryByLabelText('Beskrivelse av posten', { exact: true })).toBeNull();

    const lenken = panelet().getByRole('link', { name: /^P2/ });
    expect(await fireEvent.click(lenken)).toBe(false);
    await vi.waitFor(() => expect(felt('Beskrivelse av posten')).toHaveFocus());
    expect(felt('Beskrivelse av posten').value).toBe('Tetting av gjennomføringer');
    // #3143: P1 har ingen oppgjørsform, så posten har «Fyll ut».
    expect(screen.getByRole('button', { name: 'Fyll ut P1' })).toBeInTheDocument();
  });

  it('en trukket post åpnes ikke, og fokus står på «Angre» for posten', async () => {
    await aapneSomTe('te-har-mottatt-svaret');
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater kravet' }));
    await fireEvent.click(await screen.findByRole('button', { name: 'Endre P1' }));
    await fireEvent.click(knapp('Trekk P1'));

    // Trekket gir fokus til «Angre»; fokus flyttes bort, så klikket i panelet må flytte det tilbake.
    knapp('Legg til kravpost').focus();
    await fireEvent.click(panelet().getByRole('link', { name: /^P1/ }));
    await vi.waitFor(() => expect(knapp('Angre trekket av P1')).toHaveFocus());
    expect(screen.queryByLabelText('Beskrivelse av posten', { exact: true })).toBeNull();
  });
});

describe('«Forkast utkast» i kravskjemaet (system.md «Forkast utkast», #2119)', () => {
  it('spør i dialogen, og «Behold utkastet» lar kravposten stå', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await screen.findByRole('heading', { name: 'P1', level: 4 });
    await fireEvent.click(
      within(screen.getByRole('form')).getByRole('button', { name: 'Forkast utkast' })
    );
    const dialogen = within(screen.getByRole('dialog', { name: 'Forkaste utkastet?' }));
    expect(
      dialogen.getByText('Utkastet slettes med kravpostene og forbeholdet. Det kan ikke gjøres om.')
    ).toBeTruthy();
    await fireEvent.click(dialogen.getByRole('button', { name: 'Behold utkastet' }));
    expect(screen.getByRole('heading', { name: 'P1', level: 4 })).toBeTruthy();

    await fireEvent.click(
      within(screen.getByRole('form')).getByRole('button', { name: 'Forkast utkast' })
    );
    await fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Forkaste utkastet?' })).getByRole('button', {
        name: 'Forkast utkast',
      })
    );
    await vi.waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'P1', level: 4 })).toBeNull()
    );
  });
});

describe('trekket av den særskilte vederlagsjusteringen (KA-U83, kravet i #1663)', () => {
  async function reviderKravetIBf44() {
    let demosak: Demosak | null = null;
    render(Demoforloep, {
      forloep: finnForloep('BF-44')!,
      punkt: 'te-har-mottatt-svaret',
      onpunkt: () => {},
      onstart: (d: Demosak) => (demosak = d),
    });
    const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
    await fireEvent.click(panel.getByRole('radio', { name: 'TE' }));
    await fireEvent.click(await screen.findByRole('button', { name: /^Vederlagsjustering/ }));
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater kravet' }));
    await screen.findByRole('heading', {
      name: /^(?:\d+\. )?Særskilt vederlagsjustering$/,
      level: 3,
    });
    return () => demosak!;
  }

  it('posten fra forrige krav trekkes i kravet, og trekket kan angres før sending (KA-U83)', async () => {
    const demosak = await reviderKravetIBf44();
    await fireEvent.click(knapp('Trekk den særskilte vederlagsjusteringen'));
    expect(
      screen.getByText(/^Kravet i den særskilte vederlagsjusteringen trekkes i dette brevet\./)
    ).toBeTruthy();
    // Panelet begynner setningen med stor forbokstav når posten er den eneste som trekkes.
    expect(screen.getByText('Den særskilte vederlagsjusteringen trekkes.')).toBeTruthy();
    await fireEvent.click(knapp('Angre trekket av den særskilte vederlagsjusteringen'));
    expect(
      screen.getByRole('heading', { name: /^(?:\d+\. )?Særskilt vederlagsjustering$/, level: 3 })
    ).toBeTruthy();
    await fireEvent.click(knapp('Trekk den særskilte vederlagsjusteringen'));
    await sendBrevet();
    const innhold = sistSendt(demosak().journal());
    expect(innhold.trekker_saerskilt).toEqual(['produktivitet']);
    expect(innhold.saerskilt).toBeUndefined();
  });

  it('#2698 punkt 6: en ny post i en ny versjon med den særskilte heter betegnelsen kjernen gir den, ikke «Ny» (KA-U53)', async () => {
    await reviderKravetIBf44();
    await fireEvent.click(knapp('Legg til kravpost'));
    expect(screen.getByRole('heading', { name: 'P2', level: 4 })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Ny\b/, level: 4 })).toBeNull();
    // Også når den særskilte trekkes, får posten betegnelsen.
    await fireEvent.click(knapp('Trekk den særskilte vederlagsjusteringen'));
    expect(screen.getByRole('heading', { name: 'P2', level: 4 })).toBeTruthy();
  });
});

describe('summen av de faste beløpene (#2698 punkt 1)', () => {
  it('summen står bare når en post har fast sum, i skjemaet og i panelet', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Enhetspriser/ }));
    const panelet = () => within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(screen.queryByText('Sum faste beløp i kravpostene')).toBeNull();
    expect(panelet().queryByText('Faste beløp')).toBeNull();
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    expect(screen.getByText('Sum faste beløp i kravpostene')).toBeTruthy();
    expect(panelet().getByText('Faste beløp')).toBeTruthy();
  });
});

describe('totalentreprenørens standpunkt til svaret står i forbeholdet sist (LV-U95, #2720)', () => {
  const STANDPUNKTET = 'Totalentreprenøren avslår tilbudet i svaret.';

  it('en ny versjon har ikke feltet for standpunktet, teksten i forbeholdet står sist i brevet, og brevkontrollen sier at svaret ikke kan godtas etter sendingen (MM-U34 punkt 1)', async () => {
    const demosak = await aapneSomTe('te-har-mottatt-svaret');
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater kravet' }));
    expect(screen.queryByRole('textbox', { name: /standpunkt/i })).toBeNull();
    await aapneForbeholdet();
    const feltet = screen.getByRole('textbox', { name: /^Forbehold/ });
    expect(feltet).toHaveAccessibleDescription(
      'Skriv forbehold som ikke står andre steder i skjemaet.'
    );
    const hodet = screen
      .getByRole('heading', { level: 2, name: /^Krav om vederlagsjustering/ })
      .closest('header')!;
    // #3020: en ny versjon erstatter kravet, og hodet nevner ikke svaret.
    expect(hodet).toHaveTextContent(/erstatter brev \d+ av /);
    expect(hodet).not.toHaveTextContent(/Gjeldende svar/);
    await fireEvent.input(feltet, { target: { value: ` ${STANDPUNKTET} ` } });

    await fireEvent.click(knapp('Se brevet før sending'));
    const brevet = await screen.findByRole('article', { name: /^Krav om vederlagsjustering/ });
    const tekst = brevet.textContent!;
    expect(tekst.indexOf(STANDPUNKTET), 'standpunktet står etter kravpostene').toBeGreaterThan(
      tekst.indexOf('P1')
    );
    expect(tekst.indexOf(STANDPUNKTET), 'under «Forbehold»').toBeGreaterThan(
      tekst.lastIndexOf('Forbehold')
    );
    expect(brevet.textContent).not.toMatch(/fremgår av/);
    // Påminnelsen står i brevkontrollen, under «Når du sender» (U-20 i BF-14).
    expect(
      screen.getByText(
        /^Du kan ikke godta svaret i brev \d+ etter at brevet er sendt\. Vil du godta svaret, bruker du «Godta svaret» i stedet\.$/
      )
    ).toBeTruthy();
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await screen.findByText('Brevet er sendt til byggherren.');
    const rad = demosak()
      .journal()
      .findLast((r) => 'krav' in r.data)!;
    expect(JSON.stringify(rad)).toContain(STANDPUNKTET);
    expect(JSON.stringify(rad)).not.toContain('"innledning":"Totalentreprenøren');
  });

  it('brevkontrollen sier fra når den nye versjonen har beløpet byggherren godkjente, også subsidiært (KA-U90, U-20 i BF-14)', async () => {
    await aapneSomTe('te-har-mottatt-svaret');
    await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater kravet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Endre P1' }));
    await skriv('Beløpet du krever', '60 000');
    await fireEvent.click(knapp('Ferdig'));
    await fireEvent.click(knapp('Se brevet før sending'));
    expect(
      await screen.findByText(/^Kravet har samme beløp som byggherren godkjente i brev \d+\.$/)
    ).toBeTruthy();
  });

  it('i et første krav nevner hjelpeteksten ikke noe svar (kontrollsak)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await aapneForbeholdet();
    expect(screen.getByRole('textbox', { name: /^Forbehold/ })).toHaveAccessibleDescription(
      'Skriv forbehold som ikke står andre steder i skjemaet.'
    );
  });
});
