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

  it('#3017: varselet etter punkt 34.1.2 som gis i brevet, har datoene som rader med virkningen, og totalentreprenøren kan vise til påberopelsen i stedet (VS-U146 punkt 9, VS-U164)', async () => {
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
    await fireEvent.click(within(rad).getByRole('button', { name: 'Varselet er gitt før' }));
    expect(within(rad).getByRole('checkbox', { name: /^Brev 1: Påberopelse/ })).toBeChecked();
    expect(within(rad).getByText('Gitt i brev 1.')).toBeTruthy();
    expect(within(rad).queryByText('Kravet kan tapes hvis varselet kommer for sent.')).toBeNull();
  });

  it('#3017: den særskilte posten med regningsarbeid har både varselet etter punkt 34.1.3 og varselet før regningsarbeidet settes i gang (OV-U152, VS-U146 punkt 9)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
    await fireEvent.click(screen.getByRole('radio', { name: 'Regningsarbeid' }));
    const varslene = screen
      .getAllByText('Gjelder P2')
      .map((p) => p.closest('li')!.querySelector('h4')!.textContent);
    expect(varslene).toEqual([
      'Varsel om særskilt vederlagsjustering',
      'Varsel før regningsarbeidet settes i gang',
    ]);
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
      expect.not.objectContaining({ varsler: expect.anything() }),
      expect.objectContaining({ varsler: [expect.objectContaining({ hjemmel: '34.4' })] }),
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

  it('en ny post med justerte enhetspriser varsles i kravet når saken ikke har et varsel om dem (VS-U50, VS-U146 punkt 9)', async () => {
    await aapneSomTe('te-har-mottatt-svaret');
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
    // VS-U136: enhetsprisen er påkrevd når prisene er justert.
    await skriv('Enhetsprisene i posten', 'Tetting, 1 000 kr per stk.');
    await fireEvent.click(knapp('Ferdig'));
    await fireEvent.click(knapp('Se brevet før sending'));
    const brevet = await screen.findByRole('article', { name: /Krav om vederlagsjustering/ });
    expect(brevet.textContent).toMatch(
      /Totalentreprenøren varsler krav om justering av enhetsprisene for P2 \(punkt\s34\.3\.3 /
    );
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
    // OV-U152: posten har feltene en kravpost har, og beskrivelsen står først.
    expect(document.activeElement).toBe(felt('Beskrivelse av posten'));
    expect(screen.getByText('Særskilt vederlagsjustering')).toBeTruthy();
    await skriv('Beskrivelse av posten', 'Nedsatt produktivitet');
    await fireEvent.click(knapp('Ferdig'));
    expect(screen.queryByRole('group', { name: 'Oppgjørsform' })).toBeNull();
    // #3143: oppgjørsformen er ikke valgt, så posten har «Fyll ut».
    expect(document.activeElement).toBe(knapp('Fyll ut P2'));
    const posten = within(
      screen.getByRole('heading', { level: 4, name: /^P2 Nedsatt produktivitet/ }).closest('li')!
    );
    expect(posten.getByText('Særskilt vederlagsjustering')).toBeTruthy();

    // MM-U32: en oppgjørsform som ikke er valgt, står i oppsummeringen, og lenken åpner valget.
    await fireEvent.click(knapp('Se brevet før sending'));
    const mangler = () =>
      within(screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' }));
    await fireEvent.click(mangler().getByRole('link', { name: 'P2: Velg oppgjørsformen.' }));
    expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Oppgjørsform' }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.click(knapp('Ferdig'));

    // Et tomt beløp ved fast sum står i oppsummeringen, og lenken åpner feltet.
    await fireEvent.click(mangler().getByRole('link', { name: 'P2: Skriv beløpet.' }));
    expect(document.activeElement).toBe(felt('Beløpet du krever'));
    await skriv('Beløpet du krever', '40000');
    await fireEvent.click(knapp('Ferdig'));
    expect(posten.getByText(/^40\s000/)).toBeTruthy();

    await sendBrevet();
    expect(sistSendt(demosak().journal()).kravposter).toEqual([
      expect.not.objectContaining({ saerskilt: expect.anything() }),
      expect.objectContaining({
        saerskilt: 'produktivitet',
        oppgjoersform: 'tilbud',
        beloep: 40000,
        varsler: [expect.objectContaining({ hjemmel: '34.1.3' })],
      }),
    ]);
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

  it('panelet viser den særskilte vederlagsjusteringen som de andre kravpostene, med en strek til den har en oppgjørsform, og ved fast sum et beløp (OV-U152)', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    const raden = () => panelet.getByRole('link', { name: /^P2/ }).closest('li')!;
    expect(raden().textContent).toContain('–');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    expect(raden().textContent).toContain('–');
    await skriv('Beløpet du krever', '40000');
    expect(raden().textContent).not.toContain('–');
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
    await skriv('Beskrivelse av posten', 'Nedsatt produktivitet');
    await fireEvent.click(screen.getByRole('radio', { name: /^Enhetspriser/ }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Kontraktens' }));
    expect(screen.queryByLabelText('Beløpet du krever')).toBeNull();
    await fireEvent.input(screen.getByLabelText(/^Anslag/), { target: { value: '30000' } });
    await fireEvent.click(knapp('Ferdig'));
    expect(screen.getByText('Anslag').parentElement).toHaveTextContent('30 000 kr');
    // #3017 punkt 3: panelet sier ikke at posten gjøres opp etter en beregningsregel.
    expect(screen.queryByText(/beregningsregel/)).toBeNull();

    await sendBrevet();
    const saerskilt = (sistSendt(demosak().journal()).kravposter as Record<string, unknown>[])[1];
    expect(saerskilt).toMatchObject({
      saerskilt: 'produktivitet',
      oppgjoersform: 'enhetspriser',
      anslag: 30000,
    });
    expect(saerskilt).not.toHaveProperty('beloep');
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
    await screen.findByRole('button', { name: 'Endre P2' });
    return () => demosak!;
  }

  it('posten fra forrige krav trekkes i kravet, og trekket kan angres før sending (KA-U83)', async () => {
    const demosak = await reviderKravetIBf44();
    const saerskilt = (sistSendt(demosak().journal()).kravposter as { id: string }[])[1];
    expect(saerskilt).toMatchObject({ saerskilt: 'produktivitet' });
    const trekk = async () => {
      await fireEvent.click(knapp('Endre P2'));
      await fireEvent.click(knapp('Trekk P2'));
    };
    await trekk();
    expect(screen.getByText(/^Kravet i P2 trekkes i dette brevet\./)).toBeTruthy();
    expect(screen.getByText('P2 trekkes.')).toBeTruthy();
    await fireEvent.click(knapp('Angre trekket av P2'));
    expect(knapp('Endre P2')).toBeTruthy();
    await trekk();
    await sendBrevet();
    const innhold = sistSendt(demosak().journal());
    expect(innhold.trekker).toEqual([saerskilt.id]);
    expect(innhold.kravposter).toEqual([expect.objectContaining({ betegnelse: 'P1' })]);
  });

  it('#2698 punkt 6: en ny post i en ny versjon med den særskilte heter betegnelsen kjernen gir den, ikke «Ny» (KA-U53)', async () => {
    await reviderKravetIBf44();
    await fireEvent.click(knapp('Legg til kravpost'));
    expect(screen.getByRole('heading', { name: 'P3', level: 4 })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Ny\b/, level: 4 })).toBeNull();
    // Også når den særskilte trekkes, får posten betegnelsen.
    await fireEvent.click(knapp('Endre P2'));
    await fireEvent.click(knapp('Trekk P2'));
    expect(screen.getByRole('heading', { name: /^P3/, level: 4 })).toBeTruthy();
  });
});

describe('summen av de faste beløpene (#2698 punkt 1)', () => {
  it('summen står bare når en post har fast sum, i skjemaet og i panelet', async () => {
    await aapneSomTe('forholdet-er-godkjent');
    await aapneKravet();
    await skriv('Beskrivelse av posten', 'Omlegging av rør');
    await fireEvent.click(screen.getByRole('radio', { name: /^Enhetspriser/ }));
    const panelet = () => within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(screen.queryByText('Sum faste beløp')).toBeNull();
    expect(panelet().queryByText('Faste beløp')).toBeNull();
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    expect(screen.getByText('Sum faste beløp')).toBeTruthy();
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
    expect(hodet).toHaveTextContent(/oppdaterer kravet i brev \d+ av /);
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
