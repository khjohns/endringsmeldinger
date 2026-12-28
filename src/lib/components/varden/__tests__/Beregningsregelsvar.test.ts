/**
 * Byggherrens svar på kravposter etter en beregningsregel i Varden (#1756), med kjernen i minnet.
 * Kildene er BF-14 (D-7, D-14, D-15) og vedtakene der: KA-U66 for at posten ikke har et krevd
 * beløp, KA-U69 og KA-U71 for kravet om tilbud, VS-U146 for varselet etter punkt 34.4 og 34.3.3, og
 * VS-U148, VS-U158 og VS-U160 for justeringen. Ordene i skjemaet er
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
      {
        beskrivelse: 'Spunt',
        oppgjoersform: 'enhetspriser',
        justert: true,
        enhetspris: '100 kr per enhet',
      },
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
/** Svarer på spørsmålet om varselet i gruppen med id-en som slutter på `slutt`. */
const omVarselet = (slutt: string) =>
  document.querySelector<HTMLElement>(`fieldset[id$="-${slutt}"]`)!;
const svarPaaVarselet = (slutt: string, navn: string) =>
  fireEvent.click(within(omVarselet(slutt)).getByRole('radio', { name: navn }));
const hovedvarselet = (navn: string) => svarPaaVarselet('itide', navn);
const aapne = (post: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Svar på ${post}` }));
const ferdig = () => fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
const seBrevet = async () => {
  return fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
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
    expect(formene).toHaveLength(4);
    expect(formene[0]).toHaveAccessibleName('Regningsarbeid, krevd av totalentreprenøren');
    expect(formene[0].closest('label')).toHaveTextContent(/^Regningsarbeid\s*krevd$/);
    expect(formene[1]).toHaveAccessibleName('Avslår');
    expect(formene[2]).toHaveAccessibleName('Enhetspriser');
    expect(formene[3]).toHaveAccessibleName('Justerte enhetspriser');
    expect(screen.queryByRole('group', { name: 'Hvor mye av beløpet godkjenner du?' })).toBeNull();
  });

  it('regningsarbeid kan avslås uten alternativ eller tilbud (#3631, 8117672758, VS-U146 punkt 15)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio('Avslår'));
    await svarPaaVarselet('varsel-P1', 'Ingen innsigelse');
    await ferdig();
    await fireEvent.click(radio(/^Justerte enhetspriser, krevd/));
    await svarPaaVarselet('varsel-P2', 'Ingen innsigelse');
    await hovedvarselet('Ingen innsigelse');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const tekst = rutene(sendt[0]!).join(' ');
    expect(tekst).toContain('Byggherren godtar ikke regningsarbeid');
    expect(tekst).not.toMatch(/krever at totalentreprenøren gir|mener at P1/);
  });

  it('en kravpost med justerte enhetspriser har linjen om kravet, og den krevde formen i knappen er «Justerte enhetspriser» (#3016, VS-U148)', async () => {
    await svarskjemaet();
    await aapne('P2');
    expect(screen.getByText('Totalentreprenøren krever justerte enhetspriser')).toBeInTheDocument();
    expect(radio(/^Justerte enhetspriser, krevd/)).toBeInTheDocument();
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
    await svarPaaVarselet('varsel-P1', 'Ingen innsigelse');
    await ferdig();
    // «Ferdig» åpner P2, den neste ubesvarte posten (#2862); P1 står som en besvart leselinje.
    expect(
      screen.getByRole('button', { name: 'Endre svaret på P1' }).closest('li')!.textContent
    ).toContain('Mener enhetspriser, krever spesifisert tilbud');
    await fireEvent.click(radio(/^Justerte enhetspriser, krevd/));
    await svarPaaVarselet('varsel-P2', 'Ingen innsigelse');
    await hovedvarselet('Ingen innsigelse');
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

  it('punkt 34.4 er et spørsmål med de fire svarene, og «Varselet kom for sent» gir innsigelsen i brevet om at totalentreprenøren ikke varslet før arbeidet ble igangsatt (VS-U146 punkt 14, LV-U109)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    const valgene = within(omVarselet('varsel-P1')).getAllByRole('radio');
    expect(valgene.map((x) => x.closest('label')!.textContent!.trim())).toEqual([
      'Ingen innsigelse',
      'Kom for sent',
      'Mangler',
      'Begge',
    ]);
    for (const x of valgene) expect(x).not.toBeChecked();
    await svarPaaVarselet('varsel-P1', 'Varselet kom for sent');
    await ferdig();
    await fireEvent.click(radio('Regningsarbeid'));
    await svarPaaVarselet('varsel-P2', 'Ingen innsigelse');
    await hovedvarselet('Ingen innsigelse');
    await seBrevet();
    expect(rutene(sendt[0]!)).toContain(IKKE_VARSLET);
  });

  it('kravposten beskriver lenken som legger til en innsigelse, som er lik for hver kravpost (#3338, VS-U167)', async () => {
    await svarskjemaet();
    expect(
      screen.getByRole('button', {
        name: 'Legg til innsigelse mot varselet etter punkt\u00a034.1.3',
      })
    ).toHaveAccessibleDescription(/^P1\b/);
  });

  it('mener BH enhetspriser for regningsarbeidet, kan BH likevel gjøre gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt (oppdragsgiver 23.11 i #2171, LV-U109)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio('Enhetspriser'));
    await svarPaaVarselet('varsel-P1', 'Varselet kom for sent');
    await ferdig();
    await fireEvent.click(radio('Regningsarbeid'));
    await svarPaaVarselet('varsel-P2', 'Ingen innsigelse');
    await hovedvarselet('Ingen innsigelse');
    await seBrevet();
    expect(rutene(sendt[0]!)).toContain(IKKE_VARSLET);
  });

  it('godkjenner BH justerte enhetspriser, må varselet etter punkt 34.3.3 besvares, og skjemaet spør ikke om justeringen (VS-U146 punkt 12, VS-U148)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    await svarPaaVarselet('varsel-P1', 'Ingen innsigelse');
    await ferdig();
    await fireEvent.click(radio(/^Justerte enhetspriser, krevd/));
    await hovedvarselet('Ingen innsigelse');
    expect(screen.queryByRole('group', { name: /^Skal enhetsprisene justeres/ })).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    const mangler = screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(
      within(mangler)
        .getAllByRole('link')
        .map((a) => a.textContent)
    ).toEqual(['P2: Svar på om du har en innsigelse mot varselet etter punkt\u00a034.3.3.']);
  });

  it('en annen regel gir vilkår med lenke til oppgjørsformen for P2, og innsigelsen krever svar om justeringen (VS-U160, VS-U146 punkt 12, #3631)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    await svarPaaVarselet('varsel-P1', 'Ingen innsigelse');
    await ferdig();
    await fireEvent.click(radio('Regningsarbeid'));
    await hovedvarselet('Ingen innsigelse');
    expect(screen.getByRole('form').textContent).not.toMatch(/subsidiær/i);
    const varselet = omVarselet('varsel-P2');
    const liste = document.getElementById(varselet.getAttribute('aria-describedby')!)!;
    expect(liste.textContent!.replace(/\s+/g, ' ')).toBe(
      'Gjelder hvis standpunktet ditt til oppgjørsformen ikke fører frem'
    );
    const foran = varselet.previousElementSibling as HTMLElement;
    expect(liste).not.toBeVisible();
    await fireEvent.click(within(foran).getByRole('button', { name: 'Gjelder hvis' }));
    expect(
      within(foran).getByRole('link', {
        name: 'standpunktet ditt til oppgjørsformen',
      })
    ).toHaveAttribute('href', expect.stringMatching(/-form-P2$/));
    expect(liste).toBeVisible();
    const lenke = within(foran).getByRole('link');
    expect(document.getElementById(lenke.getAttribute('href')!.slice(1))).toHaveAccessibleName(
      'Oppgjørsform'
    );
    const justeringen = 'Skal enhetsprisene justeres hvis enhetspriser likevel gjelder?';
    expect(screen.getByRole('group', { name: `${justeringen}, Valgfri` })).toBeInTheDocument();
    await svarPaaVarselet('varsel-P2', 'Varselet kom for sent');
    expect(screen.getByRole('form').textContent).not.toMatch(/subsidiær/i);
    expect(screen.getByRole('group', { name: justeringen })).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    const mangler = screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    const tilJustering = within(mangler).getByRole('link');
    expect(tilJustering).toHaveAttribute('href', expect.stringMatching(/-justering-P2$/));
    await fireEvent.click(
      within(screen.getByRole('group', { name: justeringen })).getByRole('radio', { name: 'Ja' })
    );
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const tekst = rutene(sendt[0]!).join(' ');
    expect(tekst).toContain('34.3.3');
    expect(tekst).toContain('måtte forstå');
    expect(tekst).not.toMatch(/subsidiær/i);
  });

  it('et valgfritt svar på varselet kan fjernes med «Fjern svaret», og fokus går til valget som var gjort (oppdragsgiver 17.11 i #2137, VS-U167)', async () => {
    const sendt = await svarskjemaet();
    await fireEvent.click(radio(/^Regningsarbeid, krevd/));
    await svarPaaVarselet('varsel-P1', 'Ingen innsigelse');
    await fireEvent.click(
      screen.getByRole('button', {
        name: 'Legg til innsigelse mot varselet etter punkt\u00a034.1.3',
      })
    );
    const gruppe = omVarselet('saerskilt-P1');
    const fjern = () => within(gruppe).queryByRole('button', { name: /^Fjern svaret/ });
    expect(fjern()).toBeNull();
    // Kontrollsak: spørsmålet om oppgjørsformen er ikke valgfritt og har ingen knapp.
    expect(
      within(radio(/^Regningsarbeid, krevd/).closest('fieldset')!).queryByRole('button', {
        name: /^Fjern svaret/,
      })
    ).toBeNull();
    await svarPaaVarselet('saerskilt-P1', 'Varselet kom for sent');
    expect(fjern()).toHaveAccessibleName(
      'Fjern svaret på «Har du en innsigelse mot varselet om særskilt vederlagsjustering (punkt\u00a034.1.3)?»'
    );
    await fireEvent.click(fjern()!);
    expect(
      within(gruppe)
        .getAllByRole('radio')
        .filter((r) => (r as HTMLInputElement).checked)
    ).toEqual([]);
    expect(fjern()).toBeNull();
    await vi.waitFor(() =>
      expect(within(gruppe).getByRole('radio', { name: 'Varselet kom for sent' })).toHaveFocus()
    );
    // Brevet har ikke noe standpunkt til varselet etter punkt 34.1.3.
    await ferdig();
    await fireEvent.click(radio('Regningsarbeid'));
    await svarPaaVarselet('varsel-P2', 'Ingen innsigelse');
    await hovedvarselet('Ingen innsigelse');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.avsnitt.map((a) => a.laast).join(' ')).not.toMatch(/34\.1\.3/);
  });
});
