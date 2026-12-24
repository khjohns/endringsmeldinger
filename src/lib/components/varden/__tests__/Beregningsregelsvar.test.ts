/**
 * Byggherrens svar på kravposter etter en beregningsregel i Varden (#1756), med kjernen i minnet.
 * Kildene er BF-14 (D-7, D-14, D-15) og vedtakene der: KA-U66 for at posten ikke har et krevd
 * beløp, KA-U69 og KA-U71 for kravet om tilbud, KA-U64 og VS-U63 for varselet etter punkt 34.4,
 * KA-U68, VS-U4 og VS-U56 for varselet etter punkt 34.3.3 og justeringen. Ordene i skjemaet er
 * design etter prototype v3 og v4 (`#svar`).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, SAK, linje, opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';

// Svikt, så varselet etter punkt 34.1.2 er et spørsmål i svaret (OV-U15).
const grunnforhold = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'grunnforhold',
    klar_over_forholdet: '2026-10-01',
  },
  utdypning: 'Leire der rapporten sa fjell.',
});

const journal = skrevet(grunnforhold, 'TE', {
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      {
        beskrivelse: 'Pumping',
        oppgjoersform: 'regningsarbeid',
        kostnadsoverslag: 150000,
        pns: '21',
      },
      { beskrivelse: 'Spunt', oppgjoersform: 'enhetspriser', justert: true },
    ],
  },
  utdypning: 'Pumpingen og spunten gjøres opp etter en beregningsregel.',
});

/** LV-U109: innsigelsen etter punkt 34.4, uten noen følge. */
const IKKE_VARSLET =
  'Varsel før oppstart punkt 34.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.';
const rutene = (brevet: TilBrevkontrollen) =>
  brevet.avsnitt.flatMap((a) => a.laast.replaceAll('\u00a0', ' ').split('\n'));

async function svarskjemaet() {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  const sendt: TilBrevkontrollen[] = [];
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
  });
  return sendt;
}

const radio = (navn: string | RegExp) => screen.getByRole('radio', { name: navn });
// Varselet etter punkt 34.1.2 og varselet for kravposten har de samme valgene (#2443).
const hovedvarselet = (navn: string) =>
  within(
    document.querySelector<HTMLElement>('fieldset[id$="-itide"]:not([id$="saerskilt-itide"])')!
  ).getByRole('radio', { name: navn });
const kravpostvarselet = (navn: string | RegExp) =>
  screen
    .queryAllByRole('group', { name: /^Ble det varslet uten ugrunnet opphold/ })
    // Varselet for kravposten står i posten, ikke i punktet om varselet etter punkt 34.1.2.
    .filter((g) => g.closest('li'))
    .flatMap((g) => within(g).queryAllByRole('radio', { name: navn }))[0];
const aapne = (post: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Svar på ${post}` }));
const ferdig = () => fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
const seBrevet = async () => {
  return fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
};
const forutsetningene = (gruppe: string) => {
  const id = screen.getByRole('group', { name: gruppe }).getAttribute('aria-describedby');
  return id ? document.getElementById(id.split(' ')[0]!)?.textContent?.replace(/\s+/g, ' ') : null;
};

afterEach(cleanup);

describe('svaret på en kravpost etter en beregningsregel (#1756)', () => {
  it('skjemaet svarer på kravet, og kravposten har regelen og overslaget, ingen spørsmål om beløpet og ikke fast sum (KA-U66, OV-U115 punkt 1 og 5)', async () => {
    await svarskjemaet();
    expect(screen.queryByText(/følger en beregningsregel/)).toBeNull();
    expect(
      screen.getByText(
        'Totalentreprenøren krever regningsarbeid, kostnadsoverslag 150 000 kr · PNS 21'
      )
    ).toBeInTheDocument();
    // Formen totalentreprenøren krever, er merket i knappen, og navnet sier det (#3016).
    const formen = screen.getByRole('group', { name: 'Oppgjørsform' });
    const formene = within(formen).getAllByRole('radio');
    expect(formene).toHaveLength(2);
    expect(formene[0]).toHaveAccessibleName('Regningsarbeid, krevd av totalentreprenøren');
    expect(formene[0].closest('label')).toHaveTextContent(/^Regningsarbeid\s*krevd$/);
    expect(formene[1]).toHaveAccessibleName('Enhetspriser');
    expect(screen.queryByRole('group', { name: 'Hvor mye av beløpet godkjenner du?' })).toBeNull();
  });

  it('en kravpost med justerte enhetspriser har linjen om kravet, fordi knappen bare sier «Enhetspriser» (#3016)', async () => {
    await svarskjemaet();
    await aapne('P2');
    expect(screen.getByText('Totalentreprenøren krever justerte enhetspriser')).toBeInTheDocument();
    expect(radio(/^Enhetspriser, krevd/)).toBeInTheDocument();
  });

  it('kravet om tilbud står bare når BH ikke godkjenner regelen, og alene er det svaret på oppgjørsformen (KA-U71, svar 3 A 10.11)', async () => {
    const sendt = await svarskjemaet();
    const tilbud = () =>
      screen.queryByRole('checkbox', {
        name: /^Krev spesifisert tilbud for P1/,
      });
    expect(tilbud()).toBeInTheDocument();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    expect(tilbud()).toBeNull();
    await fireEvent.click(radio('Enhetspriser'));
    await fireEvent.click(tilbud()!);
    await ferdig();
    // «Ferdig» åpner P2, den neste ubesvarte posten (#2862); P1 står som en besvart leselinje.
    expect(
      screen.getByRole('button', { name: 'Endre svaret på P1' }).closest('li')!.textContent
    ).toContain('Mener enhetspriser, krever spesifisert tilbud');
    await fireEvent.click(radio(/^Enhetspriser, krevd/));
    // To svar står som knapperad (#3016).
    expect(kravpostvarselet('Ja')!.closest('.spor')).not.toBeNull();
    expect(radio('Godtar justeringen').closest('.spor')).not.toBeNull();
    await fireEvent.click(kravpostvarselet('Ja')!);
    await fireEvent.click(radio('Godtar justeringen'));
    await fireEvent.click(hovedvarselet('Ja'));
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.avsnitt.map((a) => a.laast).join(' ')).toContain(
      'Byggherren krever at totalentreprenøren gir et spesifisert tilbud'
    );
  });

  it('kravet om spesifisert tilbud står rett under oppgjørsformen uten egen overskrift, og navnet har posten og punktet (KA-U69, KA-U71, #3016)', async () => {
    await svarskjemaet();
    const formen = screen.getAllByRole('group', { name: 'Oppgjørsform' })[0]!;
    const tilbud = within(formen).getByRole('checkbox', {
      name: /^Krev spesifisert tilbud for P1 pkt\.\s34\.2\.1$/,
    });
    expect(tilbud).not.toBeChecked();
    // Punktet står dempet ved teksten; posten står bare for skjermleseren.
    expect(tilbud.closest('label')!.querySelector('.hjemmel')).toHaveTextContent(
      /^pkt\.\s34\.2\.1$/
    );
    expect(tilbud.closest('label')!.querySelector('.visually-hidden')).toHaveTextContent('for P1');
    expect(screen.queryByRole('group', { name: /^Spesifisert tilbud/ })).toBeNull();
  });

  it('punkt 34.4 er en setning, og med kravet som varselet for P1 gir lenken innsigelsen i brevet om at totalentreprenøren ikke varslet før arbeidet ble igangsatt (VS-U63, LV-U109)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    expect(screen.getByText('Ingen innsigelse.')).toBeInTheDocument();
    // #3338: kravposten og setningen beskriver knappen, som er lik for hver kravpost.
    expect(
      screen.getByRole('button', {
        name: 'Totalentreprenøren varslet ikke før arbeidet ble igangsatt',
      })
    ).toHaveAccessibleDescription(/^P1 .+ Ingen innsigelse\.$/);
    expect(kravpostvarselet('Ja')).toBeUndefined();
    await fireEvent.click(
      screen.getByRole('button', {
        name: 'Totalentreprenøren varslet ikke før arbeidet ble igangsatt',
      })
    );
    expect(
      screen.getByText(
        'Du gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.'
      )
    ).toBeInTheDocument();
    await ferdig();
    await fireEvent.click(radio('Regningsarbeid'));
    await fireEvent.click(hovedvarselet('Ja'));
    await seBrevet();
    expect(rutene(sendt[0]!)).toContain(IKKE_VARSLET);
  });

  it('mener BH enhetspriser for regningsarbeidet, kan BH likevel gjøre gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt (oppdragsgiver 23.11 i #2171, LV-U109)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio('Enhetspriser'));
    await fireEvent.click(
      screen.getByRole('button', {
        name: 'Totalentreprenøren varslet ikke før arbeidet ble igangsatt',
      })
    );
    await ferdig();
    await fireEvent.click(radio('Regningsarbeid'));
    await fireEvent.click(hovedvarselet('Ja'));
    await seBrevet();
    expect(rutene(sendt[0]!)).toContain(IKKE_VARSLET);
  });

  it('godkjenner BH justerte enhetspriser, må justeringen besvares, mens svaret på varselet er valgfritt (arbeidsvalg A i #2025)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    await ferdig();
    await fireEvent.click(radio(/^Enhetspriser, krevd/));
    await fireEvent.click(hovedvarselet('Ja'));
    await seBrevet();
    expect(sendt).toHaveLength(0);
    const mangler = screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(
      within(mangler)
        .getAllByRole('link')
        .map((a) => a.textContent)
    ).toEqual(['P2: Velg om du godtar justeringen av enhetsprisene.']);
    expect(
      screen.getByRole('group', {
        name: 'Ble det varslet uten ugrunnet opphold?, Valgfri',
      })
    ).toBeTruthy();
  });

  it('mener BH en annen regel, er varselet etter punkt 34.3.3 og justeringen valgfrie og står subsidiært, med lenke til standpunktet (VS-U56, VS-U4)', async () => {
    await svarskjemaet();
    await aapne('P2');
    await fireEvent.click(radio('Regningsarbeid'));
    // Innsigelsen rammer bare P2, og setningen sier det (#3024).
    const setningen = 'Svarene under om P2 er subsidiære.';
    expect(screen.getAllByText(setningen)).toHaveLength(1);
    const varselet = 'Ble det varslet uten ugrunnet opphold?, Valgfri';
    const justeringen = 'Justeringen av enhetsprisene (punkt\u00a034.3.2), Valgfri';
    expect(forutsetningene(varselet)).toBe(
      'Gjelder hvis standpunktet ditt til oppgjørsformen ikke fører frem'
    );
    const foran = screen.getByRole('group', { name: varselet })
      .previousElementSibling as HTMLElement;
    // Lista ligger bak ordet «Subsidiært» (#3024).
    await fireEvent.click(within(foran).getByRole('button', { name: 'Subsidiært' }));
    expect(
      within(foran).getByRole('link', {
        name: 'standpunktet ditt til oppgjørsformen',
      })
    ).toHaveAttribute('href', expect.stringMatching(/-form-P2$/));
    await fireEvent.click(kravpostvarselet('Nei, justeringen begrenses')!);
    expect(screen.getAllByText(setningen)).toHaveLength(2);
    const liste = document.getElementById(
      screen.getByRole('group', { name: justeringen }).getAttribute('aria-describedby')!
    )!;
    expect([...liste.querySelectorAll('li')].map((li) => li.textContent?.trim())).toEqual([
      'standpunktet ditt til oppgjørsformen ikke fører frem',
      'innsigelsen om at varselet etter punkt\u00a034.3.3 kom for sent ikke fører frem',
    ]);
    // Justeringen står i et lag lenger ned enn varselet, men ordet er det samme (#3024).
    expect(liste.parentElement!.querySelector('button')!.textContent?.trim()).toBe('Subsidiært');
    expect(screen.getByRole('form').textContent).not.toMatch(/[Vv]idere subsidiært/);
  });

  it('et valgfritt svar på varselet etter punkt 34.3.3 kan fjernes med «Fjern svaret», og fokus går til valget som var gjort (oppdragsgiver 17.11 i #2137, U-19 i BF-14)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    await ferdig();
    await fireEvent.click(radio('Regningsarbeid'));
    const gruppe = screen.getByRole('group', {
      name: 'Ble det varslet uten ugrunnet opphold?, Valgfri',
    });
    const fjern = () => within(gruppe).queryByRole('button', { name: /^Fjern svaret/ });
    expect(fjern()).toBeNull();
    // Kontrollsak: spørsmålet om oppgjørsformen er ikke valgfritt og har ingen knapp.
    expect(
      within(radio('Regningsarbeid').closest('fieldset')!).queryByRole('button', {
        name: /^Fjern svaret/,
      })
    ).toBeNull();
    await fireEvent.click(
      within(gruppe).getByRole('radio', {
        name: 'Nei, justeringen begrenses',
      })
    );
    expect(fjern()).toHaveAccessibleName(
      'Fjern svaret på «Ble det varslet uten ugrunnet opphold?»'
    );
    await fireEvent.click(fjern()!);
    expect(
      within(gruppe)
        .getAllByRole('radio')
        .filter((r) => (r as HTMLInputElement).checked)
    ).toEqual([]);
    expect(fjern()).toBeNull();
    await vi.waitFor(() =>
      expect(
        within(gruppe).getByRole('radio', {
          name: 'Nei, justeringen begrenses',
        })
      ).toHaveFocus()
    );
    // Brevet har ikke noe standpunkt til varselet etter punkt 34.3.3.
    await fireEvent.click(hovedvarselet('Ja'));
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.avsnitt.map((a) => a.laast).join(' ')).not.toMatch(
      /varselet om justering av enhetsprisene/
    );
  });
});
