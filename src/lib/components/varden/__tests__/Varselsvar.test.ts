/**
 * Byggherrens svar på et varsel i vederlaget som står alene (G-9 i BF-14, #2177, G-7 i BF-37,
 * #2447), med kjernen i minnet. Svaret er et vanlig svar i vederlaget med varselet som `gjelder`
 * (VS-U79), med standpunktene etter VS-U77 punkt 30, 31 og 33.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  MERKING,
  SAK,
  linje,
  opprettet,
  medGrunnlag,
  medVederlagssvar,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Varselsvar from '#lib/components/varden/Varselsvar.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import { brevene } from '#lib/components/varden/lesing.ts';
import { TIDSLINJE, TRAADEN } from '#lib/components/varden/tekster/index.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';

const medVarsel = (hjemmel: '34.3.3' | '34.4') =>
  skrevet(medGrunnlag, 'TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel, arbeid: 'Graving ved kum 4' }],
  });
const varselI = (journal: Journalrad[]) => {
  const { kravpostvarsler, varsler } = utledJournal(journal, KJERNE).spor.vederlag;
  return (kravpostvarsler.at(-1) ?? varsler['34.1.2'] ?? varsler['34.1.3'])!.id;
};

/** Forholdet er svikt, så punkt 34.1.2 krever varsel (OV-U89 punkt 13). */
const medSvikt = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'grunnforhold',
    klar_over_forholdet: '2026-09-25',
  },
  utdypning: 'Fjell der grunnundersøkelsen viste løsmasser.',
});
const medVarselOmVederlaget = (hjemmel: '34.1.2' | '34.1.3', grunnlag = medSvikt) =>
  skrevet(grunnlag, 'TE', { type: 'send_varsel', varsler: [{ hjemmel }] });

const kjernesakFor = (journal: Journalrad[]) =>
  lagKjernesak({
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

async function svarskjemaet(journal: Journalrad[], onforholdet?: () => void) {
  const kjernesak = kjernesakFor(journal);
  await kjernesak.last();
  const u = kjernesak.utledning!;
  const sendt: TilBrevkontrollen[] = [];
  render(Varselsvar, {
    kjernesak,
    u,
    varselet: varseletSvaretPaa(u, varselI(journal))!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
    ...(onforholdet ? { onforholdet } : {}),
  });
  return sendt;
}

const radio = (navn: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: navn }));
const seBrevet = async () => {
  return fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
};
const svaret = (k: TilBrevkontrollen) =>
  k.kommando as {
    type: string;
    erstatter?: string;
    svar: Record<string, unknown>[] | Record<string, unknown>;
  };

afterEach(cleanup);

it.each([
  ['34.1.2', () => medVarselOmVederlaget('34.1.2'), 'Nei, kravet er tapt'],
  ['34.1.3', () => medVarselOmVederlaget('34.1.3'), 'Nei, påløpte utgifter er tapt'],
  ['34.3.3', () => medVarsel('34.3.3'), 'Nei, justeringen begrenses'],
] as const)(
  'varselet etter punkt %s som står alene har vilkåret i spørsmålet og virkningen i nei-svaret, i en knapperad (#3022)',
  async (_hjemmel, journal, nei) => {
    await svarskjemaet(journal());
    const gruppe = screen.getByRole('radio', { name: nei }).closest('fieldset')!;
    expect(gruppe).toHaveAccessibleName(/^Ble det varslet uten ugrunnet opphold\?/);
    expect(gruppe).toHaveClass('knapperad');
    const [ja, neiSvaret] = within(gruppe).getAllByRole('radio');
    expect(ja).toHaveAccessibleName('Ja');
    expect(neiSvaret).toHaveAccessibleName(nei);
  }
);

it('det første særskilte varselet kan besvares også etter punkt 34.1.2 (VS-U100)', async () => {
  const sendt = await svarskjemaet(medVarselOmVederlaget('34.1.3'));
  expect(
    screen.getByText(/Varselet gjelder også som varsel om vederlagsjustering/)
  ).toBeInTheDocument();
  await fireEvent.click(screen.getByRole('radio', { name: 'Nei, kravet er tapt' }));
  // Varselet etter punkt 34.1.3 har «Nei, påløpte utgifter er tapt», og «Ja» står i samme gruppe.
  const saerskilt = screen
    .getByRole('radio', { name: 'Nei, påløpte utgifter er tapt' })
    .closest('fieldset')!;
  await fireEvent.click(within(saerskilt).getByRole('radio', { name: 'Ja' }));
  await seBrevet();
  expect(sendt).toHaveLength(1);
  expect(svaret(sendt[0]!)).toMatchObject({
    type: 'brev',
    svar: [{ vurderinger: { hovedkrav_varslet_i_tide: false, varslet_i_tide: true } }],
  });
});

it('VS-U110: et nytt svar med «Kom i tide» sendes når innsigelsen etter punkt 34.1.2 står og gjentas (Codex-reviewet)', async () => {
  const journal = medVarselOmVederlaget('34.1.3');
  const besvart = skrevet(journal, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: varselI(journal),
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { hovedkrav_varslet_i_tide: false, varslet_i_tide: true },
        resultat: {},
      },
    ],
  });
  const sendt = await svarskjemaet(besvart);
  await radio('Ja');
  await seBrevet();
  expect(screen.queryByText(/Ingenting å sende/)).toBeNull();
  expect(sendt).toHaveLength(1);
  expect(svaret(sendt[0]!)).toMatchObject({
    type: 'revisjon',
    svar: { vurderinger: { hovedkrav_varslet_i_tide: false, varslet_i_tide: true } },
  });
});

it('panelet sier at svaret gir opp innsigelsen etter punkt 34.1.2, også når det særskilte varselet kom for sent (#3454, VS-U100, VS-U137 punkt 12)', async () => {
  const journal = medVarselOmVederlaget('34.1.3');
  const besvart = skrevet(journal, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: varselI(journal),
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { hovedkrav_varslet_i_tide: false, varslet_i_tide: true },
        resultat: {},
      },
    ],
  });
  await svarskjemaet(besvart);
  const panelet = screen.getByRole('region', { name: 'Punktene i brevet' });
  expect(panelet).not.toHaveTextContent('Du gir opp innsigelsen');
  await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
  await radio('Nei, påløpte utgifter er tapt');
  expect(panelet).toHaveTextContent(
    /Du gir opp innsigelsen i brev \d+ om at varselet etter punkt 34.1.2 kom for sent/
  );
});

describe('informasjonsflaten i svaret på varselet mens forholdet er ubesvart (GR-U44, U-9 i BF-08)', () => {
  it('«Gå til forholdet» i flaten åpner forholdet (Gemini-reviewet)', async () => {
    const tilForholdet = vi.fn();
    await svarskjemaet(medVarsel('34.3.3'), tilForholdet);
    expect(screen.getByText('Det er ikke registrert svar på påberopelsen.')).toBeVisible();
    await fireEvent.click(screen.getByRole('button', { name: 'Gå til forholdet' }));
    expect(tilForholdet).toHaveBeenCalledOnce();
  });
});

describe('svaret på varselet etter punkt 34.3.3 som står alene (VS-U77 punkt 30, VS-U79)', () => {
  it('justeringen må besvares før brevet lages, og svaret gjelder varselet uten resultat', async () => {
    const journal = medVarsel('34.3.3');
    const sendt = await svarskjemaet(journal);
    expect(
      screen.getByRole('heading', { name: /Svar på varsel om justering av enhetsprisene/ })
    ).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Velg om du godtar justeringen av enhetsprisene.' })
    ).toBeInTheDocument();
    await radio('Godtar justeringen');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'brev',
      svar: [
        {
          spor: 'vederlag',
          gjelder: varselI(journal),
          vurderinger: { godtar_justering: true },
          resultat: {},
        },
      ],
    });
  });

  it('med innsigelsen mot varselet står justeringen subsidiært, med ordet «Subsidiært» og setningen under innsigelsen (VS-U4, VS-U77 punkt 30, #3024)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.3.3'));
    const ordet = () => screen.queryByRole('button', { name: 'Subsidiært' });
    const setningen = () => screen.queryByText('Svarene under er subsidiære.');
    // Som i utfyllingen for kravposten regnes et ubesvart varsel som innsigelse (`lagIVederlaget`),
    // men setningen står bare under et svar som er gitt.
    expect(ordet()).toBeInTheDocument();
    expect(setningen()).toBeNull();
    await radio('Ja');
    expect(ordet()).toBeNull();
    expect(setningen()).toBeNull();
    await radio('Nei, justeringen begrenses');
    expect(setningen()).toBeInTheDocument();
    await fireEvent.click(ordet()!);
    expect(
      screen.getByRole('link', {
        name: /^innsigelsen om at varselet etter punkt.34\.3\.3 kom for sent$/,
      })
    ).toBeInTheDocument();
    await radio('Bestrider justeringen');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!).svar).toMatchObject([
      { vurderinger: { varslet_i_tide: false, godtar_justering: false } },
    ]);
  });

  it('«Kom i tide» sendes uttrykkelig (svar 3 A i VS-U77)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.3.3'));
    await radio('Ja');
    await radio('Godtar justeringen');
    await seBrevet();
    expect(svaret(sendt[0]!).svar).toMatchObject([
      { vurderinger: { varslet_i_tide: true, godtar_justering: true } },
    ]);
  });
});

describe('svaret på varselet etter et avslag av forholdet (OV-U32, VS-U4)', () => {
  it('panelet har punktet «Forholdet» foran, og lagene etter det, som brevet', async () => {
    const g = utledJournal(medGrunnlag, KJERNE).spor.forhold.gjeldendeKrav!.id;
    const avslaatt = skrevet(medGrunnlag, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'forhold',
          gjelder: g,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
          resultat: {},
          utdypning: 'Svaret på forholdet.',
        },
      ],
    });
    await svarskjemaet(
      skrevet(avslaatt, 'TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving ved kum 4' }],
      })
    );
    await radio('Nei, justeringen begrenses');
    await radio('Bestrider justeringen');
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panelet.getByText(/Forholdet/)).toBeInTheDocument();
    expect(
      panelet.getByText(/^Hvis avslaget av forholdet i brev.2 ikke fører frem$/)
    ).toBeInTheDocument();
    expect(
      panelet.getByText(/^Hvis heller ikke innsigelsen om at varselet etter punkt.34\.3\.3/)
    ).toBeInTheDocument();
  });

  it('«Gjelder hvis» har avslaget av forholdet foran laget det gjelder, også før spørsmålene er besvart (Codex-reviewet)', async () => {
    const g = utledJournal(medGrunnlag, KJERNE).spor.forhold.gjeldendeKrav!.id;
    const avslaatt = skrevet(medGrunnlag, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'forhold',
          gjelder: g,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
          resultat: {},
          utdypning: 'Svaret på forholdet.',
        },
      ],
    });
    await svarskjemaet(
      skrevet(avslaatt, 'TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving ved kum 4' }],
      })
    );
    const vilkaaret = (sp: string) =>
      document.querySelector(`[id$="-${sp}-forutsetninger"]`)?.textContent ?? '';
    // Ubesvart regnes varselet som innsigelse, og justeringen står i laget etter det.
    expect(vilkaaret('varsel')).toMatch(/avslaget av forholdet i brev.2/);
    expect(vilkaaret('justering')).toMatch(/innsigelsen om at varselet/);
    await radio('Ja');
    expect(vilkaaret('justering')).toMatch(/avslaget av forholdet i brev.2/);
  });

  it('innsigelsen etter punkt 32.2 fra svaret på forholdet åpner siden for forholdet (U-16 i BF-20, #1412)', async () => {
    const g = utledJournal(medGrunnlag, KJERNE).spor.forhold.gjeldendeKrav!.id;
    const forSent = skrevet(medGrunnlag, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'forhold',
          gjelder: g,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: false },
          resultat: {},
          utdypning: 'Svaret på forholdet.',
        },
      ],
    });
    const onforholdet = vi.fn();
    await svarskjemaet(
      skrevet(forSent, 'TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving ved kum 4' }],
      }),
      onforholdet
    );
    await fireEvent.click(screen.getAllByRole('button', { name: 'Subsidiært' })[0]!);
    await fireEvent.click(
      screen.getAllByRole('button', {
        name: /^innsigelsen om at varselet etter punkt.32\.2 kom for sent \(brev.2\)$/,
      })[0]!
    );
    expect(onforholdet).toHaveBeenCalledOnce();
  });
});

describe('svaret på varselet etter punkt 34.4 som står alene (VS-U77 punkt 31)', () => {
  it('uten innsigelse er det ikke noe å sende, og skjemaet sier at byggherren ikke trenger å svare', async () => {
    const sendt = await svarskjemaet(medVarsel('34.4'));
    // BF-14, «Byggherrens svar»: «Ingen innsigelse», med en lenke til innsigelsen (S-16).
    expect(screen.getAllByText(/Ingen innsigelse\./).length).toBeGreaterThan(0);
    expect(screen.queryByRole('group', { name: /Justeringen/ })).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: /^Ingenting å sende\. Varselet krever ikke svar\./ })
    ).toBeInTheDocument();
  });

  it('lenken gir innsigelsen om at totalentreprenøren ikke varslet før arbeidet ble igangsatt (VS-U77 punkt 31, LV-U109)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.4'));
    await fireEvent.click(
      screen.getByRole('button', {
        name: 'Totalentreprenøren varslet ikke før arbeidet ble igangsatt',
      })
    );
    expect(
      screen.getByText(
        /Du gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt\./
      )
    ).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!).svar).toMatchObject([{ vurderinger: { varslet_i_tide: false } }]);
  });

  it('et nytt svar erstatter det forrige, gjentar innsigelsen som står og kan gi den opp (VS-U77 punkt 31 og 33)', async () => {
    const varslet = medVarsel('34.4');
    const varsel = varselI(varslet);
    const journal = skrevet(varslet, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'vederlag',
          gjelder: varsel,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    const forrige = utledJournal(journal, KJERNE).spor.vederlag.svarPaaVarsler[0]!.id;
    const sendt = await svarskjemaet(journal);
    expect(
      screen.getByText(
        /at totalentreprenøren ikke varslet før arbeidet ble igangsatt\. Svaret gjentar innsigelsen\./
      )
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'revisjon',
      erstatter: forrige,
      svar: { gjelder: varsel, vurderinger: { varslet_i_tide: true } },
    });
  });
});

describe('svaret på varselet i Varden (G-9 i BF-14)', () => {
  it('byggherren svarer fra varselet i vederlaget, og skjemaet åpnes med brevtittelen for svaret på varselet', async () => {
    const kjernesak = kjernesakFor(medVarsel('34.3.3'));
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Svar på varselet om justering av enhetsprisene' })
    );
    expect(
      await screen.findByRole('heading', { name: /^Svar på varsel om justering av enhetsprisene/ })
    ).toBeInTheDocument();
    await radio('Godtar justeringen');
    await seBrevet();
    expect(
      await screen.findByRole('button', { name: 'Send til totalentreprenøren' })
    ).toBeInTheDocument();
    // VS-U77 punkt 30 og 31: svaret gir ingen enighet (Codex-reviewet).
    expect(screen.queryByText(/Partene er enige uten at/)).toBeNull();
  });
});

describe('innsigelsen fra svaret på varselet i svaret på kravposten (VS-U77 punkt 31 og 34, MM-U50)', () => {
  it('svaret på kravposten gjengir innsigelsen etter punkt 34.4 slik brevet dekker den, uten å skille mellom ikke gitt og for sent (LV-U109)', async () => {
    const varslet = medVarsel('34.4');
    const varsel = varselI(varslet);
    const journal = skrevet(
      skrevet(varslet, 'BH', {
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: varsel,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { varslet_i_tide: false },
            resultat: {},
          },
        ],
      }),
      'TE',
      {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            {
              beskrivelse: 'Pumping',
              oppgjoersform: 'regningsarbeid',
              varsel: { art: 'gitt', varsel },
            },
          ],
        },
      }
    );
    const kjernesak = kjernesakFor(journal);
    await kjernesak.last();
    render(Vederlagssvar, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
    });
    expect(await screen.findByText(/^Du har gjort gjeldende i brev/)).toHaveTextContent(
      /at totalentreprenøren ikke varslet før arbeidet ble igangsatt\.$/
    );
    expect(screen.getByRole('group', { name: 'Gjelder innsigelsen P1?' })).toBeInTheDocument();
  });
});

describe('flere varsler etter samme bestemmelse (VS-U77 punkt 27 og 33)', () => {
  it('handlingene står ved brevet med varselet og har en kort tekst (oppdragsgiver 27.11 i #2500)', async () => {
    const journal = skrevet(medVarsel('34.3.3'), 'TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving ved kum 4' }],
    });
    const kjernesak = kjernesakFor(journal);
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    expect(
      await screen.findAllByRole('button', {
        name: 'Svar på varselet om justering av enhetsprisene',
      })
    ).toHaveLength(2);
  });
});

describe('lenken i «Gjelder hvis» når innsigelsen står (Codex-reviewet)', () => {
  it('lenken fører til setningen med innsigelsen som gjentas', async () => {
    const varslet = medVarsel('34.3.3');
    const varsel = varselI(varslet);
    await svarskjemaet(
      skrevet(varslet, 'BH', {
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: varsel,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { varslet_i_tide: false, godtar_justering: false },
            resultat: {},
          },
        ],
      })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Subsidiært' }));
    const lenken = screen.getByRole('link', { name: /^innsigelsen om at varselet etter punkt/ });
    const maal = document.getElementById(lenken.getAttribute('href')!.slice(1));
    expect(maal?.textContent).toMatch(/Svaret gjentar innsigelsen\./);
  });
});

describe('brevet med varselet etter punkt 34.3.3 og 34.4 heter som varselet (#2360, prototype v4)', () => {
  it.each([
    ['34.3.3', 'Varsel om justering av enhetsprisene', 'Varsel om justering av enhetsprisene'],
    ['34.4', 'Varsel før regningsarbeidet settes i gang', 'Varsel om regningsarbeid'],
  ] as const)(
    'varselet etter punkt %s heter «%s» i tidslinja og «%s» i brevtråden (oppdragsgiver 18.12 i #3092)',
    (hjemmel, iTidslinja, iTraaden) => {
      const brevet = brevene(utledJournal(medVarsel(hjemmel), KJERNE)).at(-1)!;
      expect(TIDSLINJE.hva(brevet)).toBe(iTidslinja);
      expect(TRAADEN.hva(brevet)).toBe(iTraaden);
    }
  );

  it('to varsler fra totalentreprenøren samme dag har hver sin tittel i brevtråden (#3092)', async () => {
    const journal = skrevet(medVarsel('34.3.3'), 'TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Graving ved kum 4' }],
    });
    const kjernesak = kjernesakFor(journal);
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    const traaden = (await screen.findAllByRole('list')).find((l) =>
      l.classList.contains('traad')
    )!;
    const titler = [...traaden.querySelectorAll('.tittel')].map((t) => t.textContent?.trim());
    expect(titler).toEqual(['Varsel om regningsarbeid', 'Varsel om justering av enhetsprisene']);
  });

  it('varselet etter punkt 34.1.3 heter «Varsel om særskilt vederlagsjustering»', () => {
    const journal = skrevet(medGrunnlag, 'TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.3' }],
    });
    expect(TRAADEN.hva(brevene(utledJournal(journal, KJERNE)).at(-1)!)).toBe(
      'Varsel om særskilt vederlagsjustering'
    );
  });

  it('varselet etter punkt 34.1.2 heter fortsatt «Varsel om vederlagsjustering»', () => {
    const journal = skrevet(medGrunnlag, 'TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.2' }],
    });
    expect(TIDSLINJE.hva(brevene(utledJournal(journal, KJERNE)).at(-1)!)).toBe(
      'Varsel om vederlagsjustering'
    );
  });
});

describe('handlingen står ved hvert varsel som står alene (#2360 punkt 1, U-16 i BF-44)', () => {
  it('svaret på varselet etter punkt 34.4 i brev 3 står ved brev 3, ikke under «Andre handlinger»', async () => {
    const journal = skrevet(medVarsel('34.3.3'), 'TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Graving ved kum 4' }],
    });
    const kjernesak = kjernesakFor(journal);
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    const ved = async (tittel: string, knapp: string) => {
      const rad = (await screen.findAllByRole('listitem')).find((li) =>
        within(li).queryByText(tittel)
      )!;
      return within(rad).getByRole('button', { name: knapp });
    };
    expect(
      await ved(
        'Varsel om justering av enhetsprisene',
        'Svar på varselet om justering av enhetsprisene'
      )
    ).toBeInTheDocument();
    expect(
      await ved('Varsel om regningsarbeid', 'Svar på varselet om regningsarbeid')
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Svar på varselet om regningsarbeid' })
    ).toHaveLength(1);
  });
});

describe('svaret på varselet etter punkt 34.1.2 når saken gjelder en endring (OV-U89 punkt 13)', () => {
  it.each([
    ['34.1.2', 0],
    ['34.1.3', 1],
  ] as const)(
    'varselet etter punkt %s gir %i knapp for svaret i vederlaget; punkt 34.1.2 krever ikke varsel ved en endring',
    async (hjemmel, antall) => {
      const kjernesak = kjernesakFor(medVarselOmVederlaget(hjemmel, medGrunnlag));
      await kjernesak.last();
      render(Vardensak, { kjernesak, spor: 'vederlag' });
      await screen.findAllByRole('listitem');
      expect(screen.queryAllByRole('button', { name: /^Svar på varsel/ })).toHaveLength(antall);
    }
  );
});

describe('begrunnelsen under punktet i svarskjemaet (#2359, WCAG 2.4.6 og 2.5.3)', () => {
  it('etiketten sier «Begrunnelse», og navnet sier hvilket punkt den gjelder', async () => {
    await svarskjemaet(medVarsel('34.3.3'));
    await radio('Godtar justeringen');
    const felt = screen.getByRole('textbox', {
      name: /^Begrunnelse, .*Justering av enhetsprisene/,
    });
    const synlig = document.querySelector(`label[for="${felt.id}"]`)!.cloneNode(true) as Element;
    synlig.querySelectorAll('.visually-hidden').forEach((e) => e.remove());
    expect(synlig.textContent).toMatch(/^Begrunnelse\s*Valgfri$/);
  });
});

describe('tittelen på utkastet (#3020 punkt 2)', () => {
  it('har ikke saksnummeret', async () => {
    await svarskjemaet(medVarsel('34.3.3'));
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Svar på varsel om justering av enhetsprisene',
      })
    ).toBeInTheDocument();
  });
});

describe('punktene heter det samme før og etter at brevet kan lages (#2359 punkt 3)', () => {
  it('overskriftene i skjemaet og panelet er ordene i brevet, uten nummeret også når brevet finnes (svar A i #2719)', async () => {
    await svarskjemaet(medVarsel('34.3.3'));
    const navnene = () =>
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent!.trim());
    const foer = navnene();
    const forbeholdet = screen.getByRole('textbox', { name: /^Forbehold/ });
    const etiketten = () =>
      document.getElementById(forbeholdet.getAttribute('aria-labelledby')!)!.textContent!;
    const forbeholdFoer = etiketten();
    expect(screen.queryByRole('textbox', { name: /^Begrunnelse/ }), 'kontrollsak').toBeNull();
    await radio('Ja');
    await radio('Godtar justeringen');
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(
      screen.getAllByRole('textbox', { name: /^Begrunnelse/ }).length,
      'brevet er laget'
    ).toBeGreaterThan(0);
    expect(panelet.queryByText(/^\d+\./)).toBeNull();
    expect(navnene()).toEqual(foer);
    expect(etiketten()).toBe(forbeholdFoer);
  });
});

describe('svaret på et varsel lagt til mellom to krav (VS-U65, F-8 i BF-14)', () => {
  const mellom = skrevet(medVederlagssvar, 'TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving ved kum 4' }],
  });

  it('svarene på kravpostene fra forrige brev står i et kort i høyre kolonne uten «Endre», og kommandoen gjelder bare varselet', async () => {
    const sendt = await svarskjemaet(mellom);
    const svarene = screen.getByRole('region', { name: /^Svarene på kravet i brev/ });
    expect(within(svarene).getByText('250 000 kr')).toBeInTheDocument();
    expect(within(svarene).getAllByRole('listitem').length).toBeGreaterThan(0);
    expect(within(svarene).queryByRole('button', { name: /Endre|Svar på/ })).toBeNull();
    // Uten tilbudt handling er det ingen lenke til et nytt svar på kravet.
    expect(within(svarene).queryByRole('button', { name: 'Nytt svar på kravet' })).toBeNull();
    expect(within(svarene).queryByText(/vil endre dem/)).toBeNull();
    await radio('Ja');
    await radio('Godtar justeringen');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const k = svaret(sendt[0]!);
    expect(k.svar).toHaveLength(1);
    expect((k.svar as Record<string, unknown>[])[0]).toMatchObject({ gjelder: varselI(mellom) });
  });

  it('et varsel fra før det første kravet står alene, uten svarene på kravet (#2358, Codex-reviewet)', async () => {
    const steg: Handling[] = [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Pålegget.',
      },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.3.3', arbeid: 'Spunt', navn: 'V-1' },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ oppgjoersform: 'tilbud', belop: 100000 }],
      },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            kravposter: [{ post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 }],
          },
        ],
      },
    ];
    const k = await kjoer(
      { id: 'foer', rader: [], start: null, steg, kontroller: [] },
      minnebane()
    );
    await svarskjemaet(await k.bane.journal());
    expect(screen.queryByRole('region', { name: /^Svarene på kravet/ })).toBeNull();
  });

  it('et varsel mellom første og andre kravversjon viser svaret på den andre (#2358, /code-review)', async () => {
    const krav = (navn: string, post?: string): Handling => ({
      handling: 'krav',
      spor: 'vederlag',
      navn,
      kravposter: [{ post, oppgjoersform: 'tilbud', belop: 100000 }],
    });
    const steg: Handling[] = [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Pålegget.',
      },
      krav('K-v1'),
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.3.3', arbeid: 'Spunt', navn: 'V-1' },
      krav('K-v2', 'P1'),
      {
        handling: 'brev',
        navn: 'D5',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v2',
            kravposter: [{ post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 }],
          },
        ],
      },
    ];
    const k = await kjoer({ id: 'v2', rader: [], start: null, steg, kontroller: [] }, minnebane());
    await svarskjemaet(await k.bane.journal());
    expect(screen.getByRole('region', { name: /^Svarene på kravet i brev 5/ })).toBeInTheDocument();
  });

  it('uten forrige svar på kravet står ingen svar i høyre kolonne', async () => {
    await svarskjemaet(medVarsel('34.3.3'));
    expect(screen.queryByRole('region', { name: /^Svarene på kravet/ })).toBeNull();
  });

  it('i Varden åpner lenken det nye svaret på kravet, med det forrige svaret i brevet før (#2365)', async () => {
    const kjernesak = kjernesakFor(mellom);
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Svar på varselet om justering av enhetsprisene' })
    );
    const lenke = await screen.findByRole('button', { name: 'Nytt svar på kravet' });
    expect(
      screen.getByText(/Du sender et nytt svar på kravet hvis du vil endre dem\./)
    ).toBeInTheDocument();
    await fireEvent.click(lenke);
    expect(
      await screen.findByRole('button', { name: 'Se brevet før sending' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/ikke tilgjengelig ennå/)).toBeNull();
  });
});

describe('svarene fra forrige brev bruker ordene brevet brukte om varselet (MM-U50, VS-U65)', () => {
  it('et nytt svar som ga opp innsigelsen etter punkt 34.3.3, står som «Gir opp innsigelsen»', async () => {
    const post = { post: 'P1', godtar_justering: true };
    const steg: Handling[] = [
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        navn: 'K-g1',
        utdypning: 'Pålegget.',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ oppgjoersform: 'enhetspriser', justert: true }],
      },
      {
        handling: 'brev',
        navn: 'D3',
        svar: [
          { spor: 'vederlag', navn: 'S-v1', kravposter: [{ ...post, varslet_i_tide: false }] },
        ],
      },
      {
        handling: 'revisjon',
        spor: 'vederlag',
        navn: 'S-v2',
        kravposter: [{ ...post, varslet_i_tide: true }],
      },
      { handling: 'varsel', spor: 'vederlag', hjemmel: '34.4', arbeid: 'Pumping', navn: 'V-1' },
    ];
    const k = await kjoer(
      { id: 'mellom', rader: [], start: null, steg, kontroller: [] },
      minnebane()
    );
    await svarskjemaet(await k.bane.journal());
    const svarene = screen.getByRole('region', { name: /^Svarene på kravet i brev/ });
    expect(
      within(svarene).getByText(/^Gir opp innsigelsen om at varselet etter punkt.34\.3\.3/)
    ).toBeInTheDocument();
  });
});

describe('svaret på varselet etter punkt 34.1.2 eller 34.1.3 som står alene (VS-U87 punkt 32, #2447)', () => {
  it.each([
    ['34.1.2', 'Svar på varsel om vederlagsjustering'],
    ['34.1.3', 'Svar på varsel om særskilt vederlagsjustering'],
  ] as const)(
    'svaret på varselet etter punkt %s må si om varselet kom i tide, og har ikke justeringen',
    async (hjemmel, tittel) => {
      const journal = medVarselOmVederlaget(hjemmel);
      const sendt = await svarskjemaet(journal);
      expect(screen.getByRole('heading', { name: new RegExp(tittel) })).toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: 'Godtar justeringen' })).toBeNull();
      await seBrevet();
      expect(sendt).toHaveLength(0);
      expect(
        screen.getByRole('link', { name: 'Velg om varselet ble gitt uten ugrunnet opphold.' })
      ).toBeInTheDocument();
      await radio(hjemmel === '34.1.3' ? 'Nei, påløpte utgifter er tapt' : 'Nei, kravet er tapt');
      await seBrevet();
      expect(sendt).toHaveLength(1);
      expect(svaret(sendt[0]!)).toMatchObject({
        type: 'brev',
        svar: [
          {
            spor: 'vederlag',
            gjelder: varselI(journal),
            vurderinger: { varslet_i_tide: false },
            resultat: {},
          },
        ],
      });
      expect(
        (svaret(sendt[0]!).svar as Record<string, unknown>[])[0]!.vurderinger
      ).not.toHaveProperty('godtar_justering');
    }
  );

  it('VS-U110: «Kom i tide» uten en påberopelse å gi opp sendes ikke, og skjemaet sier at byggherren ikke trenger å svare', async () => {
    const sendt = await svarskjemaet(medVarselOmVederlaget('34.1.2'));
    await radio('Ja');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: /^Ingenting å sende\. Byggherren trenger ikke svare/ })
    ).toBeInTheDocument();
  });

  it('kontrollsak: gjelder saken en endring, tilbys standpunktet til varselet etter punkt 34.1.3 (OV-U89 punkt 13 gjelder bare punkt 34.1.2)', async () => {
    const sendt = await svarskjemaet(medVarselOmVederlaget('34.1.3', medGrunnlag));
    await radio('Nei, påløpte utgifter er tapt');
    await seBrevet();
    expect(svaret(sendt[0]!).svar).toMatchObject([{ vurderinger: { varslet_i_tide: false } }]);
  });

  it('et nytt svar på varselet etter punkt 34.1.2 gjentar innsigelsen til byggherren gir den opp (VS-U87 punkt 33)', async () => {
    const journal = medVarselOmVederlaget('34.1.2');
    const varselet = varselI(journal);
    const besvart = skrevet(journal, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'vederlag',
          gjelder: varselet,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    const sendt = await svarskjemaet(besvart);
    expect(
      screen.getByText(/at varselet kom for sent\. Svaret gjentar innsigelsen\.$/)
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    await seBrevet();
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'revisjon',
      svar: { gjelder: varselet, vurderinger: { varslet_i_tide: true } },
    });
  });
});

describe('svaret på varselet om fristforlengelse etter punkt 33.4 som står alene (VS-U96 punkt 32, #2456)', () => {
  const medFristvarsel = () =>
    skrevet(medGrunnlag, 'TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const fristvarselI = (journal: Journalrad[]) =>
    utledJournal(journal, KJERNE).spor.frist.varsler['33.4']!.id;
  async function fristskjemaet(journal: Journalrad[]) {
    const kjernesak = kjernesakFor(journal);
    await kjernesak.last();
    const u = kjernesak.utledning!;
    const sendt: TilBrevkontrollen[] = [];
    render(Varselsvar, {
      kjernesak,
      u,
      varselet: varseletSvaretPaa(u, fristvarselI(journal))!,
      onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
      onforkast: () => {},
    });
    return sendt;
  }

  it('svaret må si om varselet kom i tide, og er et svar i fristen på varselet uten resultat (svaret `varslet_i_tide` i #2456)', async () => {
    const journal = medFristvarsel();
    const sendt = await fristskjemaet(journal);
    // Kravene til skjemaet i #2456: tittelen og punktet.
    expect(
      screen.getByRole('heading', { name: /^Svar på varsel om fristforlengelse/ })
    ).toBeInTheDocument();
    // Henvisningen står dempet ved overskriften, ikke i parentes i den (#3067).
    expect(
      screen.getByRole('region', { name: /^Varselet om fristforlengelse pkt\.\s33\.4$/ })
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Godtar justeringen' })).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Velg om varselet ble gitt uten ugrunnet opphold.' })
    ).toBeInTheDocument();
    await radio('Nei, kravet er tapt');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'brev',
      svar: [
        {
          spor: 'frist',
          gjelder: fristvarselI(journal),
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    // Kjernen avviser en akseptfrist i svaret på varselet (`AKSEPTFRIST_IKKE_TILLATT`).
    expect((svaret(sendt[0]!).svar as Record<string, unknown>[])[0]).not.toHaveProperty(
      'akseptfrist'
    );
  });

  it('VS-U110: «Kom i tide» uten en påberopelse å gi opp sendes ikke, og skjemaet sier at byggherren ikke trenger å svare', async () => {
    const sendt = await fristskjemaet(medFristvarsel());
    await radio('Ja');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: /^Ingenting å sende\. Byggherren trenger ikke svare/ })
    ).toBeInTheDocument();
  });

  it('et nytt svar erstatter det forrige, gjentar innsigelsen og kan gi den opp (VS-U96 punkt 33 og 34)', async () => {
    const journal = medFristvarsel();
    const varselet = fristvarselI(journal);
    const besvart = skrevet(journal, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'frist',
          gjelder: varselet,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    const forrige = utledJournal(besvart, KJERNE).spor.frist.svarPaaVarsler[0]!.id;
    const sendt = await fristskjemaet(besvart);
    expect(
      screen.getByText(/at varselet kom for sent\. Svaret gjentar innsigelsen\.$/)
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    await seBrevet();
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'revisjon',
      erstatter: forrige,
      svar: { spor: 'frist', gjelder: varselet, vurderinger: { varslet_i_tide: true } },
    });
  });

  it('en innsigelse som er gjentatt i et nytt svar, står med brevet den først ble gjort gjeldende i (VS-U96 punkt 33, `rettidighetIVarselet`, Gemini-reviewet)', async () => {
    const journal = medFristvarsel();
    const varselet = fristvarselI(journal);
    const svaret = {
      spor: 'frist',
      gjelder: varselet,
      regelversjon: KJERNE.regler.versjon,
      vurderinger: { varslet_i_tide: false },
      resultat: {},
    };
    const brev3 = skrevet(journal, 'BH', { type: 'brev', svar: [svaret] });
    const foerste = utledJournal(brev3, KJERNE).spor.frist.svarPaaVarsler[0]!.id;
    const brev4 = skrevet(brev3, 'BH', {
      type: 'revisjon',
      erstatter: foerste,
      svar: { ...svaret, utdypning: 'Varselet kom fem uker etter pålegget.' },
    });
    await fristskjemaet(brev4);
    expect(
      screen.getByText(/^Du har gjort gjeldende i brev 3 av .+ at varselet kom for sent\./)
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    expect(screen.getAllByText(/gir opp innsigelsen i brev 3 /).length).toBeGreaterThan(0);
  });

  it('tidslinja kaller svaret bare på varselet «Svar på varselet om fristforlengelse», ikke svaret på kravet (VS-U96 punkt 39, #2481)', () => {
    const journal = medFristvarsel();
    const besvart = skrevet(journal, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'frist',
          gjelder: fristvarselI(journal),
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    const brevet = brevene(utledJournal(besvart, KJERNE)).at(-1)!;
    expect(TIDSLINJE.hva(brevet)).toBe('Svar på varselet om fristforlengelse');
    expect(TRAADEN.hva(brevet)).toBe('Svar på varsel om fristforlengelse');
  });

  it('i Varden står svaret ved varselet i fristen og åpner skjemaet, ikke «Svar på kravet» (kravene i #2456)', async () => {
    const kjernesak = kjernesakFor(medFristvarsel());
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'frist' });
    expect(screen.queryByRole('button', { name: 'Svar på kravet' })).toBeNull();
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Svar på varselet om fristforlengelse' })
    );
    expect(
      await screen.findByRole('heading', { name: /^Svar på varsel om fristforlengelse/ })
    ).toBeInTheDocument();
    await radio('Nei, kravet er tapt');
    await seBrevet();
    expect(
      await screen.findByRole('button', { name: 'Send til totalentreprenøren' })
    ).toBeInTheDocument();
  });
});

describe('svaret bare på varselet når fristkravet selv er varselet etter punkt 33.4 (VS-U96 punkt 38, K2 i #2456)', () => {
  /** Fristkravet uten varsel før: kravet er varselet etter § 33.4 (VS-U96 punkt 7). */
  const medFristkravet = () =>
    skrevet(medGrunnlag, 'TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
      utdypning: 'Pelingen tar fire uker lenger.',
    });
  const kravetI = (journal: Journalrad[]) =>
    utledJournal(journal, KJERNE).spor.frist.gjeldendeKrav!.id;
  async function skjemaet(journal: Journalrad[]) {
    const kjernesak = kjernesakFor(journal);
    await kjernesak.last();
    const u = kjernesak.utledning!;
    const sendt: TilBrevkontrollen[] = [];
    render(Varselsvar, {
      kjernesak,
      u,
      varselet: varseletSvaretPaa(u, kravetI(journal))!,
      onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
      onforkast: () => {},
    });
    return sendt;
  }

  it('svaret har kravversjonen i `gjelder` og `bare_varselet`, og kjernen godtar det (svaret på spørsmål 3 i #2456)', async () => {
    const journal = medFristkravet();
    const sendt = await skjemaet(journal);
    expect(
      screen.getByRole('heading', { name: /^Svar på varsel om fristforlengelse/ })
    ).toBeInTheDocument();
    await radio('Nei, kravet er tapt');
    await seBrevet();
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'brev',
      svar: [
        {
          spor: 'frist',
          gjelder: kravetI(journal),
          bare_varselet: true,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    const besvart = skrevet(journal, 'BH', svaret(sendt[0]!));
    expect(utledJournal(besvart, KJERNE).spor.frist.svarPaaVarsler).toHaveLength(1);
  });

  it('et nytt svar erstatter det forrige svaret bare på varselet og gjentar innsigelsen (VS-U96 punkt 33, 34 og 38)', async () => {
    const journal = medFristkravet();
    const krav = kravetI(journal);
    const besvart = skrevet(journal, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'frist',
          gjelder: krav,
          bare_varselet: true,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    const forrige = utledJournal(besvart, KJERNE).spor.frist.svarPaaVarsler[0]!.id;
    const sendt = await skjemaet(besvart);
    expect(
      screen.getByText(/at varselet kom for sent\. Svaret gjentar innsigelsen\.$/)
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    await seBrevet();
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'revisjon',
      erstatter: forrige,
      svar: {
        spor: 'frist',
        gjelder: krav,
        bare_varselet: true,
        vurderinger: { varslet_i_tide: true },
      },
    });
    expect(() => skrevet(besvart, 'BH', svaret(sendt[0]!))).not.toThrow();
  });

  it('tidslinja kaller svaret «Svar på varselet om fristforlengelse» (VS-U96 punkt 39, #2481)', () => {
    const journal = medFristkravet();
    const besvart = skrevet(journal, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'frist',
          gjelder: kravetI(journal),
          bare_varselet: true,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    expect(TIDSLINJE.hva(brevene(utledJournal(besvart, KJERNE)).at(-1)!)).toBe(
      'Svar på varselet om fristforlengelse'
    );
  });
});

describe('mangler i samme svar vises ved feltet og øverst (MM-U32, #2821)', () => {
  it('svaret på varselet etter punkt 34.1.3 viser «Velg om varselet kom i tide» ved varselet', async () => {
    const journal = medVarselOmVederlaget('34.1.3');
    const sendt = await svarskjemaet(journal);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    // Øverst i skjemaet (oppsummeringen) og ved feltet.
    expect(
      screen.getByRole('link', { name: 'Velg om varselet ble gitt uten ugrunnet opphold.' })
    ).toBeInTheDocument();
    expect(screen.getAllByText('Velg om varselet ble gitt uten ugrunnet opphold.').length).toBe(2);
  });
});

describe('valgfri og mangler leses fra kjernen (#2821)', () => {
  it('et besvart påkrevd spørsmål etter punkt 34.1.2 viser ikke «Valgfri» eller «Fjern»', async () => {
    const journal = medVarselOmVederlaget('34.1.2');
    await svarskjemaet(journal);
    await radio('Nei, kravet er tapt');
    await seBrevet();
    // «Valgfri» kan stå ved et annet felt (f.eks. begrunnelse); det påkrevde spørsmålet
    // om rettidigheten skal ikke bære det. Sjekk at spørsmålet «Kom varselet i tide?»
    // ikke er merket valgfri.
    const gruppe = screen.getByRole('group', { name: /^Ble det varslet/ });
    expect(gruppe.textContent).not.toMatch(/Valgfri/);
    expect(screen.queryByRole('button', { name: 'Fjern' })).toBeNull();
  });

  it('justeringen etter punkt 34.3.3 er påkrevd og viser ikke «Valgfri» når den er besvart', async () => {
    const journal = medVarsel('34.3.3');
    await svarskjemaet(journal);
    await radio('Godtar justeringen');
    const gruppe = screen.getByRole('group', { name: /Godtar du justeringen av enhetsprisene/ });
    expect(gruppe.textContent).not.toMatch(/Valgfri/);
  });

  it('et ubesvart svar etter punkt 34.4 viser én mangel, ikke «Velg om varselet kom i tide»', async () => {
    const journal = medVarsel('34.4');
    const sendt = await svarskjemaet(journal);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.queryByText('Velg om varselet ble gitt uten ugrunnet opphold.')).toBeNull();
    expect(
      screen.getByRole('link', {
        name: 'Ingenting å sende. Varselet krever ikke svar. Gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt, eller forkast utkastet.',
      })
    ).toBeInTheDocument();
  });

  it('svar på varselet etter punkt 34.4 med «i tide» uten stående innsigelse viser ikke teksten for VS-U110', async () => {
    // Etter § 34.4 tilbys ikke «i tide» som valg (VS-U63); svaret på varselet etter § 34.4
    // uten innsigelse viser «Ingenting å sende», se testen over. VS-U110-teksten hører til
    // hjemlene der «i tide» er et reelt valg (#2821).
    const journal = medVarsel('34.4');
    const sendt = await svarskjemaet(journal);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.queryByText(/Ingenting å sende\. Byggherren trenger ikke svare/)).toBeNull();
  });
});
