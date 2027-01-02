/**
 * Byggherrens svar på et varsel i vederlaget som står alene (G-9 i BF-14, #2177, G-7 i BF-37,
 * #2447), med kjernen i minnet. Svaret er et vanlig svar i vederlaget med varselet som `gjelder`
 * (VS-U79), med innsigelsen etter VS-U146 punkt 12, 14 og 16.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { svar, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  FAST,
  forhold,
  godta,
  paaberopt,
  postene,
  REGNING,
  svarVederlag,
  varsle,
} from '#kjerne/tester/omleggingsforloep.ts';
import type { Journalrad, Part } from '#kjerne/typer.ts';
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
import { visSaken } from './dokumentsak';
import { merkInnlogget, utkastlager } from '../lagredeutkast';
import { brevene } from '#lib/components/varden/lesing.ts';
import { TIDSLINJE, TRAADEN } from '#lib/components/varden/tekster/index.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { historikklinjene, historikkradene } from './svarhistorikken';

const medVarsel = (hjemmel: '34.3.3' | '34.4') =>
  skrevet(medGrunnlag, 'TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel, arbeid: 'Graving ved kum 4' }],
  });
const varselI = (journal: Journalrad[]) => {
  const { kravpostvarsler, varsler } = utledJournal(journal, KJERNE).spor.vederlag;
  return (kravpostvarsler.at(-1) ?? varsler['34.1.2'] ?? varsler['34.1.3'])!.id;
};

/** Varselet etter punkt 34.1.3 sier hvilke utgifter det gjelder (VS-U146 punkt 8, V6). */
const varselet = (hjemmel: '34.1.2' | '34.1.3') =>
  hjemmel === '34.1.3' ? { hjemmel, gjelder: 'rigg, drift og kapitalytelser' } : { hjemmel };

/** Forholdet er svikt, så punkt 34.1.2 krever varsel (VS-U146 V5). */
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
  skrevet(grunnlag, 'TE', { type: 'send_varsel', varsler: [varselet(hjemmel)] });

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

const SPOERSMAALET = /^Har du en innsigelse mot varselet\?/;
const brevteksten = (k: TilBrevkontrollen) => k.avsnitt.map((a) => a.laast).join('\n');
const INGENTING =
  /^Ingenting å sende\. Har du ingen innsigelse mot varselet, trenger du ikke svare på det\./;
const MANGLER = /^Svar på om du har en innsigelse mot varselet etter punkt\s\d/;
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
  ['34.1.2', () => medVarselOmVederlaget('34.1.2')],
  ['34.1.3', () => medVarselOmVederlaget('34.1.3')],
  ['34.3.3', () => medVarsel('34.3.3')],
  ['34.4', () => medVarsel('34.4')],
] as const)(
  'svaret på varselet etter punkt %s spør om byggherren har en innsigelse, og byggherren kan også mene at varselet mangler (VS-U146 punkt 12, 14 og 16)',
  async (_hjemmel, journal) => {
    await svarskjemaet(journal());
    const gruppe = screen.getByRole('group', { name: SPOERSMAALET });
    expect(
      within(gruppe)
        .getAllByRole('radio')
        .map((x) => x.closest('label')!.textContent!.trim())
    ).toEqual([
      'Ingen innsigelse',
      'Varselet kom for sent',
      'Varselet mangler',
      'Varselet mangler, og kom uansett for sent',
    ]);
    for (const svar of within(gruppe).getAllByRole('radio')) expect(svar).not.toBeChecked();
  }
);

it('varselet etter punkt 34.1.3 gjelder bare den bestemmelsen, også når det er det første varselet (VS-U146 punkt 8)', async () => {
  const sendt = await svarskjemaet(medVarselOmVederlaget('34.1.3'));
  expect(screen.getAllByRole('group', { name: SPOERSMAALET })).toHaveLength(1);
  await radio('Varselet kom for sent');
  await seBrevet();
  expect((svaret(sendt[0]!).svar as Record<string, unknown>[])[0]!.vurderinger).toEqual({
    varslet_i_tide: false,
  });
});

it('panelet viser det nye standpunktet uten innsigelse (#3454, VS-U178)', async () => {
  const journal = medVarselOmVederlaget('34.1.3');
  await svarskjemaet(
    skrevet(journal, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'vederlag',
          gjelder: varselI(journal),
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    })
  );
  const panelet = screen.getByRole('region', { name: 'Punktene i brevet' });
  expect(panelet).not.toHaveTextContent('Du gir opp innsigelsen');
  await radio('Ingen innsigelse');
  expect(panelet).toHaveTextContent(/Du har ingen innsigelse mot varselet etter punkt 34.1.3/);
});

describe('informasjonsflaten i svaret på varselet mens forholdet er ubesvart (GR-U47, U-9 i BF-08)', () => {
  it('«Gå til forholdet» i flaten åpner forholdet (Gemini-reviewet)', async () => {
    const tilForholdet = vi.fn();
    await svarskjemaet(medVarsel('34.3.3'), tilForholdet);
    expect(screen.getByText('Det er ikke registrert svar på påberopelsen.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Vis til et tidligere svar' })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Gå til forholdet' }));
    expect(tilForholdet).toHaveBeenCalledOnce();
  });
});

describe('svaret på varselet etter punkt 34.3.3 som står alene (VS-U146 V7, VS-U79)', () => {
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

  it('med innsigelsen mot varselet står justeringen subsidiært, med ordet «Subsidiært» og setningen under innsigelsen (VS-U4, VS-U146 V7, #3024)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.3.3'));
    const ordet = () => screen.queryByRole('button', { name: 'Subsidiært' });
    const setningen = () => screen.queryByText('Svarene under er subsidiære.');
    // Som i utfyllingen for kravposten regnes et ubesvart varsel som innsigelse (`vederlagsutkastet`),
    // men setningen står bare under et svar som er gitt.
    expect(ordet()).toBeInTheDocument();
    expect(setningen()).toBeNull();
    await radio('Ingen innsigelse');
    expect(ordet()).toBeNull();
    expect(setningen()).toBeNull();
    await radio('Varselet kom for sent');
    expect(setningen()).toBeInTheDocument();
    await fireEvent.click(ordet()!);
    expect(
      screen.getByRole('link', {
        name: /^innsigelsen om at varselet etter punkt.34\.3\.3 kom for sent$/,
      })
    ).toBeInTheDocument();
    await radio('Godtar justeringen');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!).svar).toMatchObject([
      { vurderinger: { varslet_i_tide: false, godtar_justering: true } },
    ]);
  });

  it.each([
    ['Varselet kom for sent', 'kom for sent'],
    ['Varselet mangler', 'mangler'],
  ])(
    'godtar byggherren justeringen, gjelder svaret hvis innsigelsen «%s» ikke fører frem (VS-U146 punkt 14)',
    async (svar, feilen) => {
      await svarskjemaet(medVarsel('34.3.3'));
      await radio(svar);
      await radio('Godtar justeringen');
      await fireEvent.click(screen.getByRole('button', { name: 'Subsidiært' }));
      expect(
        screen.getByRole('link', {
          name: new RegExp(`^innsigelsen om at varselet etter punkt.34\\.3\\.3 ${feilen}$`),
        })
      ).toBeInTheDocument();
    }
  );

  it('avslår byggherren justeringen, går avslaget foran innsigelsen mot varselet (VS-U158)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.3.3'));
    await radio('Varselet kom for sent');
    await radio('Bestrider justeringen');
    expect(screen.queryByText('Svarene under er subsidiære.')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Subsidiært' }));
    const lenken = screen.getByRole('link', { name: 'avslaget på justeringen av enhetsprisene' });
    expect(document.getElementById(lenken.getAttribute('href')!.slice(1))).not.toBeNull();
    await seBrevet();
    expect(svaret(sendt[0]!).svar).toMatchObject([
      { vurderinger: { varslet_i_tide: false, godtar_justering: false } },
    ]);
  });

  it('eget svar etter punkt 34.3.3 meddeler også «Ingen innsigelse» uten tidligere innsigelse (VS-U178)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.3.3'));
    await radio('Ingen innsigelse');
    await radio('Godtar justeringen');
    await seBrevet();
    expect(svaret(sendt[0]!).svar).toMatchObject([
      { vurderinger: { varslet_i_tide: true, godtar_justering: true } },
    ]);
    const brevet = brevteksten(sendt[0]!);
    expect(brevet).toMatch(/juster/);
    expect(brevet).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(brevet).not.toMatch(/ugrunnet opphold|i tide|for sent|gir opp|frafall/);
  });
});

describe('svaret på varselet etter et avslag av forholdet (OV-U32, VS-U4)', () => {
  it('panelet har punktet «Forholdet» foran vilkårene, som brevet', async () => {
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
    await radio('Varselet kom for sent');
    await radio('Bestrider justeringen');
    const panelet = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panelet.getByText(/Forholdet/)).toBeInTheDocument();
    expect(
      panelet.getByText(/^Hvis avslaget av forholdet i brev.2 ikke fører frem$/)
    ).toBeInTheDocument();
    expect(
      panelet.getByText(/^Hvis heller ikke avslaget på justeringen av enhetsprisene fører frem$/)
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
    await radio('Ingen innsigelse');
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
        name: /^innsigelsen mot varselet etter punkt.32\.2 \(brev.2\)$/,
      })[0]!
    );
    expect(onforholdet).toHaveBeenCalledOnce();
  });
});

const INNSIGELSEN_MOT_GRAVING =
  'Brev 3 av 16. oktober 2026: For sent. Varselet i brev 2 om «Graving ved kum 4».';

describe('svaret på varselet etter punkt 34.4 som står alene (VS-U146 punkt 16)', () => {
  it('uten innsigelse er det ikke noe å sende, og skjemaet sier at byggherren ikke trenger å svare (VS-U146 punkt 16)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.4'));
    expect(screen.queryByRole('group', { name: /justeringen/i })).toBeNull();
    await radio('Ingen innsigelse');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getByRole('link', { name: INGENTING })).toBeInTheDocument();
  });

  it('innsigelsen sier i brevet at totalentreprenøren ikke varslet før arbeidet ble igangsatt (VS-U146 punkt 12, LV-U109)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.4'));
    await radio('Varselet kom for sent');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(brevteksten(sendt[0]!)).toMatch(/ikke varslet før arbeidet ble igangsatt/);
    expect(svaret(sendt[0]!).svar).toMatchObject([{ vurderinger: { varslet_i_tide: false } }]);
  });

  it('et nytt svar uten innsigelse erstatter det forrige, som fremdeles vises (VS-U178)', async () => {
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
    expect(screen.getByText(INNSIGELSEN_MOT_GRAVING)).toBeInTheDocument();
    await radio('Ingen innsigelse');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'revisjon',
      erstatter: forrige,
      svar: { gjelder: varsel, vurderinger: { varslet_i_tide: true } },
    });
    const brevet = brevteksten(sendt[0]!).replace(/\s+/g, ' ');
    expect(brevet).toContain('Byggherrens forrige svar står i brev 3 av 16. oktober 2026.');
    expect(brevet.match(/brev 3 av/g)).toHaveLength(1);
    expect(brevet).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(brevet).not.toMatch(/ikke varslet|kom i tide|gir opp|frafall/);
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
    // VS-U146 punkt 12 og 16: svaret på varselet gir ingen enighet (Codex-reviewet).
    expect(screen.queryByText(/trenger ikke å godta svaret/)).toBeNull();
  });
});

describe('innsigelsen fra svaret på varselet i svaret på kravposten (VS-U146 punkt 12 og 13, MM-U50)', () => {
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
              varsler: [{ hjemmel: '34.4', varsel }],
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
    // Brev 3 gjaldt graving selv om den nye kravposten heter «Pumping» (MM-U50).
    expect(await screen.findByText(INNSIGELSEN_MOT_GRAVING)).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: /^Har du en innsigelse mot varselet .+34\.4\)\?/ })
    ).toBeInTheDocument();
  });
});

describe('flere varsler etter samme bestemmelse (VS-U146 punkt 8 og 16)', () => {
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
  it('lenken fører til spørsmålet om innsigelsen', async () => {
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
    await radio('Varselet kom for sent');
    await fireEvent.click(screen.getByRole('button', { name: 'Subsidiært' }));
    const lenken = screen.getByRole('link', { name: /^innsigelsen om at varselet etter punkt/ });
    const maal = document.getElementById(lenken.getAttribute('href')!.slice(1));
    expect(maal).toBe(screen.getByRole('group', { name: SPOERSMAALET }));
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
      varsler: [varselet('34.1.3')],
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

describe('svaret på varselet etter punkt 34.1.2 når saken gjelder en endring (VS-U146 V5, VS-U167)', () => {
  it.each(['34.1.2', '34.1.3'] as const)(
    'varselet etter punkt %s har én knapp for svaret i vederlaget, for byggherren kan alltid gjøre innsigelsen gjeldende (VS-U167)',
    async (hjemmel) => {
      const kjernesak = kjernesakFor(medVarselOmVederlaget(hjemmel, medGrunnlag));
      await kjernesak.last();
      render(Vardensak, { kjernesak, spor: 'vederlag' });
      await screen.findAllByRole('listitem');
      expect(screen.queryAllByRole('button', { name: /^Svar på varsel/ })).toHaveLength(1);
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
    await radio('Ingen innsigelse');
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
    await radio('Ingen innsigelse');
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
  it('TK-57: kortet viser P2 uten innsigelse etter et nytt fritt varsel (VS-U178)', async () => {
    const s = paaberopt();
    const hjemmel = '34.4';
    const [a] = varsle(s, hjemmel, 'Graving');
    const [c] = varsle(s, hjemmel, 'Sprenging');
    for (const { varsel } of [a!, c!])
      s.send('BH', {
        type: 'brev',
        svar: [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)],
      });
    const post = { ...REGNING, varsler: [{ hjemmel, ...a }] };
    s.send('TE', vederlagskrav([post]));
    svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: false } });
    s.send(
      'TE',
      vederlagskrav([
        { ...post, id: postene(s)[0]!.id },
        { ...REGNING, beskrivelse: 'Pigging', varsler: [...post.varsler, { hjemmel, ...c }] },
      ])
    );
    svarVederlag(s, {
      P1: { aksepterer: true, varslet_i_tide: false },
      P2: { aksepterer: true, varslet_i_tide: true },
    });
    const [nytt] = varsle(s, '34.3.3', 'Transport');
    const sendt = await svarskjemaet(s.journal);
    await radio('Ingen innsigelse');
    await radio('Godtar justeringen');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(svaret(sendt[0]!).svar).toMatchObject([{ gjelder: nytt!.varsel }]);

    const kortet = screen.getByRole('region', { name: /^Svarene på kravet i brev/ });
    const p2 = within(kortet).getByText('P2').closest('li')!;
    expect(p2).not.toHaveTextContent('gjelder ikke P2');
    expect(p2).toHaveTextContent('Ingen innsigelse mot varselet etter punkt 34.4');
    expect(p2).not.toHaveTextContent(/gir opp|kom i tide/i);
  });

  it('et nytt svar uten innsigelse etter punkt 34.3.3 står som «Ingen innsigelse»', async () => {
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
      within(svarene).getByText(/^Ingen innsigelse mot varselet etter punkt.34\.3\.3/)
    ).toBeInTheDocument();
  });
});

describe('svaret på varselet etter punkt 34.1.2 eller 34.1.3 som står alene (VS-U146 punkt 16, #2447)', () => {
  it.each([
    ['34.1.2', 'Svar på varsel om vederlagsjustering'],
    ['34.1.3', 'Svar på varsel om særskilt vederlagsjustering'],
  ] as const)(
    'svaret på varselet etter punkt %s må si om byggherren har en innsigelse, og har ikke justeringen (VS-U146 punkt 12)',
    async (hjemmel, tittel) => {
      const journal = medVarselOmVederlaget(hjemmel);
      const sendt = await svarskjemaet(journal);
      expect(screen.getByRole('heading', { name: new RegExp(tittel) })).toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: 'Godtar justeringen' })).toBeNull();
      await seBrevet();
      expect(sendt).toHaveLength(0);
      expect(screen.getByRole('link', { name: MANGLER })).toBeInTheDocument();
      await radio('Varselet kom for sent');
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

  it('uten innsigelse, nå eller før, sendes ikke svaret, og skjemaet sier at byggherren ikke trenger å svare (VS-U146 punkt 16)', async () => {
    const sendt = await svarskjemaet(medVarselOmVederlaget('34.1.2'));
    await radio('Ingen innsigelse');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getByRole('link', { name: INGENTING })).toBeInTheDocument();
  });

  it('kontrollsak: gjelder saken en endring, tilbys standpunktet til varselet etter punkt 34.1.3 (VS-U146 V6)', async () => {
    const sendt = await svarskjemaet(medVarselOmVederlaget('34.1.3', medGrunnlag));
    await radio('Varselet kom for sent');
    await seBrevet();
    expect(svaret(sendt[0]!).svar).toMatchObject([{ vurderinger: { varslet_i_tide: false } }]);
  });

  it('et nytt svar på varselet etter punkt 34.1.2 må ha eget standpunkt (VS-U178)', async () => {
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
    expect(historikklinjene()).toEqual([
      expect.stringMatching(/^Brev \d+ av .+: For sent\. Varselet i brev \d+\.$/),
    ]);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getByRole('link', { name: MANGLER })).toBeInTheDocument();
    await radio('Ingen innsigelse');
    expect(screen.queryByText(/Du gir opp innsigelsen/)).toBeNull();
    await seBrevet();
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'revisjon',
      svar: { gjelder: varselet, vurderinger: { varslet_i_tide: true } },
    });
  });
});

describe('svaret på varselet om fristforlengelse etter punkt 33.4 som står alene (VS-U146 punkt 16, #2456)', () => {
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

  const varseletIBrev2 = 'varselet i brev 2 av 16. oktober 2026';
  const tapt = 'Byggherren mener derfor at kravet om fristforlengelse er tapt.';
  const innsigelser = [
    {
      mener: 'mangler',
      valg: 'Varselet mangler',
      innsigelse: 'varselet mangler.',
    },
    {
      mener: 'for_sent_og_mangler',
      valg: 'Varselet mangler, og kom uansett for sent',
      innsigelse: `varselet mangler, og at ${varseletIBrev2} uansett kom for sent.`,
    },
  ] as const;

  it.each(innsigelser)(
    'BF-50: «$valg» gjelder bare det frie varselet i brev 2 (VS-U146 punkt 14 og 16)',
    async ({ mener, valg, innsigelse }) => {
      const journal = medFristvarsel();
      const sendt = await fristskjemaet(journal);
      await radio(valg);
      await seBrevet();
      expect(sendt).toHaveLength(1);
      expect(svaret(sendt[0]!)).toMatchObject({
        type: 'brev',
        svar: [
          {
            spor: 'frist',
            gjelder: fristvarselI(journal),
            vurderinger: { varslet_i_tide: false, mener_om_varselet: mener },
            resultat: {},
          },
        ],
      });
      const tekst = brevteksten(sendt[0]!).replace(/\s+/g, ' ');
      expect(tekst).toContain('Byggherren gjør gjeldende at ' + innsigelse);
      expect(tekst).toContain(tapt);
    }
  );

  it.each(innsigelser)(
    'BF-50: et nytt svar uten innsigelse etter «$valg» i brev 3 (VS-U178)',
    async ({ mener }) => {
      const journal = medFristvarsel();
      const gjelder = fristvarselI(journal);
      const besvart = skrevet(journal, 'BH', {
        type: 'brev',
        svar: [
          {
            spor: 'frist',
            gjelder,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { varslet_i_tide: false, mener_om_varselet: mener },
            resultat: {},
          },
        ],
      });
      const forrige = utledJournal(besvart, KJERNE).spor.frist.svarPaaVarsler[0]!;
      const sendt = await fristskjemaet(besvart);
      const [foer] = historikklinjene();
      expect.soft(foer).toMatch(/^Brev 3 av .+: Mangler/);
      expect.soft(foer!.includes('for sent')).toBe(mener === 'for_sent_og_mangler');
      await radio('Ingen innsigelse');
      await seBrevet();
      expect(svaret(sendt[0]!)).toMatchObject({
        type: 'revisjon',
        erstatter: forrige.id,
        svar: { spor: 'frist', gjelder, vurderinger: { varslet_i_tide: true } },
      });
      const tekst = brevteksten(sendt[0]!).replace(/\s+/g, ' ');
      expect(tekst).toContain('Byggherren har ingen innsigelse mot varselet.');
      // HF-U36 punkt 5 identifiserer brevet. VS-U178 gjentar ikke det gamle standpunktet.
      expect(tekst).toContain('Byggherrens forrige svar står i brev 3 av 16. oktober 2026.');
      expect(tekst.match(/brev 3 av/g)).toHaveLength(1);
      expect(tekst).not.toMatch(/gir opp|viser til brev 3|Der skrev byggherren|kom i tide|mangler/);
      expect(tekst).not.toContain(tapt);
    }
  );

  const krever20 = (journal: Journalrad[]) =>
    skrevet(journal, 'TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Overtakelse', dager: 20 }] },
      utdypning: 'Pelingen forsinker overtakelsen.',
    });
  const svarPaaVarselet = 'Svar på varselet om fristforlengelse';
  async function visFristen(journal: Journalrad[]) {
    cleanup();
    const kjernesak = kjernesakFor(journal);
    await kjernesak.last();
    render(Vardensak, {
      kjernesak,
      spor: 'frist',
      utkastlager: (part: Part) => utkastlager('bh', 'p-1', SAK, part),
    });
    await screen.findByRole('heading', { level: 1 });
  }

  describe('svar etter punkt 33.6 og flere varsler i samme krav', () => {
    const spesifiseringen = 'spesifiseringen av fristkravet';
    const foresporselssvaret = 'totalentreprenørens svar på forespørselen';
    const knapp = (name: string) => screen.getByRole('button', { name });

    function medForesporsel(journal = medGrunnlag, gjelder = 'Pelingen.') {
      const med = skrevet(journal, 'BH', {
        type: 'foresporsel',
        spor: 'frist',
        hjemmel: '33.6.2',
        gjelder,
      });
      const f = utledJournal(med, KJERNE).spor.frist.foresporsler.at(-1)!;
      return { med, valg: { hendelse: f.hendelse, element: f.foresporsel, dato: f.sendt } };
    }

    function medSvarPaaForesporselen(dager: boolean) {
      const { med, valg } = medForesporsel();
      const journal = skrevet(
        med,
        'TE',
        dager
          ? {
              type: 'krav',
              spor: 'frist',
              innhold: { frister: [{ navn: 'Overtakelse', dager: 20 }], svarer_paa: [valg] },
              utdypning: 'Pelingen forsinker overtakelsen.',
            }
          : {
              type: 'foresporselssvar',
              svarer_paa: [valg],
              utdypning: 'Vi venter på tegningene.',
            }
      );
      const gjelder = utledJournal(journal, KJERNE).spor.frist.foresporsler[0]!.svar!;
      return { journal, gjelder, valg };
    }

    it('BF-50: Ingen innsigelse kan ikke sendes som første svar på begrunnelsen (VS-U146 punkt 16)', async () => {
      const { journal } = medSvarPaaForesporselen(false);
      await visFristen(journal);
      await fireEvent.click(knapp('Svar på ' + foresporselssvaret));
      await radio('Ingen innsigelse');
      await seBrevet();
      expect(screen.getByRole('link', { name: INGENTING })).toBeVisible();
      expect(screen.queryByTestId('laast-tekst')).toBeNull();
    });

    it.each(['Svarte for sent', 'Begrunnelsen er ikke et svar'])(
      'BF-50: «%s» om begrunnelsen før det kreves dager (VS-U146 punkt 16, VS-U88 punkt 8 og VS-U95)',
      async (valg) => {
        const { journal } = medSvarPaaForesporselen(false);
        await visFristen(journal);
        await fireEvent.click(knapp('Svar på ' + foresporselssvaret));
        expect(screen.queryByRole('spinbutton')).toBeNull();
        await radio(valg);
        await seBrevet();
        const brev = await screen.findByTestId('laast-tekst');
        expect(brev).toHaveTextContent(/punkt 33\.6\.2/);
        expect(brev).not.toHaveTextContent(/avslått|godkjenner|\d+ dager/);
        if (valg === 'Svarte for sent') expect(brev).toHaveTextContent('kom for sent');
        else {
          expect(brev).toHaveTextContent('ikke er et svar på forespørselen');
          expect(brev).not.toHaveTextContent(/tapt|tapes/);
        }
        await visFristen(krever20(journal));
        expect(screen.queryByRole('button', { name: 'Svar på ' + foresporselssvaret })).toBeNull();
        expect(knapp('Svar på kravet')).toBeVisible();
      }
    );

    it('BF-50: revisjon til «ikke et svar» gjelder bare valgt forespørsel i samme begrunnelse (VS-U146 punkt 16, VS-U95)', async () => {
      const a = medForesporsel();
      const b = medForesporsel(a.med, 'Takarbeidet.');
      const c = medForesporsel(b.med, 'Fasaden.');
      const begrunnet = skrevet(c.med, 'TE', {
        type: 'foresporselssvar',
        svarer_paa: [a.valg, b.valg],
        utdypning: 'Vi venter på tegningene.',
      });
      const journal = skrevet(begrunnet, 'TE', {
        type: 'foresporselssvar',
        svarer_paa: [c.valg],
        utdypning: 'Leveringstiden er ukjent.',
      });
      const gjelder = utledJournal(journal, KJERNE).spor.frist.foresporsler[0]!.svar!;
      const vis = async (rader: Journalrad[]) => {
        cleanup();
        const kjernesak = kjernesakFor(rader);
        await kjernesak.last();
        const u = kjernesak.utledning!;
        const sendt: TilBrevkontrollen[] = [];
        render(Varselsvar, {
          kjernesak,
          u,
          varselet: varseletSvaretPaa(u, gjelder, '33.6.2')!,
          onbrevkontroll: (k) => sendt.push(k),
          onforkast: () => {},
        });
        return sendt;
      };
      const svar = await vis(journal);
      expect(screen.queryByRole('checkbox', { name: /Fasaden/ })).toBeNull();
      await radio('Svarte for sent');
      await seBrevet();
      expect(svar).toHaveLength(0);
      expect(screen.getByRole('link', { name: /Velg forespørselen/ })).toBeVisible();
      await fireEvent.click(screen.getByRole('checkbox', { name: /Takarbeidet/ }));
      await seBrevet();
      expect(svar[0]!.kommando).toMatchObject({
        type: 'brev',
        svar: [
          {
            gjelder,
            resultat: {},
            vurderinger: { foresporsler: [b.valg], foresporsel_svar_ok: false },
          },
        ],
      });
      const medInnsigelse = skrevet(journal, 'BH', svar[0]!.kommando);
      const forrige = utledJournal(medInnsigelse, KJERNE).spor.frist.svarPaaVarsler[0]!;
      const nytt = await vis(medInnsigelse);
      await fireEvent.click(screen.getByRole('checkbox', { name: /Takarbeidet/ }));
      await radio('Begrunnelsen er ikke et svar');
      await seBrevet();
      expect(nytt[0]!.kommando).toMatchObject({
        type: 'revisjon',
        erstatter: forrige.id,
        svar: {
          gjelder,
          resultat: {},
          vurderinger: { foresporsler: [b.valg], begrunnelse_ikke_svar: true },
        },
      });
      expect(brevteksten(nytt[0]!)).not.toMatch(/tapt|tapes|godkjenner/);
      const lest = utledJournal(skrevet(medInnsigelse, 'BH', nytt[0]!.kommando), KJERNE);
      expect(lest.spor.frist.gjeldendeSvar).toBeNull();
      const merknaden = lest.spor.frist.svarPaaVarsler.at(-1)!;
      expect(merknaden.standpunkter).toMatchObject([{ art: 'ikke_svar' }]);
      expect(merknaden.utregning).toEqual({});
      expect(merknaden.akseptfrist).toBeNull();
      expect(merknaden.beslutningsgrunnlag.sammenfall).toBe(false);
      expect(merknaden.beslutningsgrunnlag).not.toHaveProperty('godkjenner_hele_kravet');
    });

    it('BF-50: totalentreprenøren ser merknaden i svarbrevet uten dagtall, tap eller svarfrist på et krav (VS-U95, VS-U146 punkt 16)', async () => {
      const { journal, gjelder, valg } = medSvarPaaForesporselen(false);
      const medMerknad = skrevet(journal, 'BH', {
        type: 'brev',
        svar: [
          {
            spor: 'frist',
            gjelder,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { foresporsler: [valg], begrunnelse_ikke_svar: true },
            resultat: {},
          },
        ],
      });
      await visSaken(medMerknad, 'TE', 'frist');
      const rad = document.querySelector(`[data-brev-id="${medMerknad.at(-1)!.event_id}"]`);
      expect(rad).toHaveTextContent('begrunnelsen ikke er et svar etter punkt 33.6.2');
      expect(rad).toHaveTextContent('Standpunktet har ingen virkning for kravet.');
      expect(rad).not.toHaveTextContent(/avslått|tapt|tapes|\d+ dager|svar på kravet|33\.7/i);
      expect(screen.queryByRole('button', { name: 'Godta svaret' })).toBeNull();
    });

    it('BF-50: begrunnelsen og dagene kom i to brev før trekket (VS-U154, VS-U163 nr. 5)', async () => {
      const { journal } = medSvarPaaForesporselen(false);
      const trukket = skrevet(krever20(journal), 'TE', { type: 'trekk', spor: 'frist' });
      await visFristen(trukket);
      await fireEvent.click(knapp('Svar på ' + spesifiseringen));
      expect(screen.getByText(/Totalentreprenøren svarte uten dager/)).toHaveTextContent(
        'krevde 20 dager'
      );
      expect(screen.getByText(/33\.6\.2 fjerde ledd/)).toBeVisible();
      await radio('Spesifisert for sent');
      await seBrevet();
      const brev = await screen.findByTestId('laast-tekst');
      expect(brev).toHaveTextContent('33.6.1');
      expect(brev).not.toHaveTextContent(/\d+ dager/);
    });

    it('BF-50: utkast til svar på tre varsler i samme trukne krav holdes atskilt etter ny lasting (VS-U146 punkt 16)', async () => {
      const { journal } = medSvarPaaForesporselen(true);
      const trukket = skrevet(journal, 'TE', { type: 'trekk', spor: 'frist' });
      merkInnlogget('bh');
      try {
        const tre = [
          [spesifiseringen, 'Spesifisert for sent'],
          [foresporselssvaret, 'Svaret mangler'],
          ['varselet om fristforlengelse', 'Varselet kom for sent'],
        ];
        for (const [navn, svar] of tre) {
          await visFristen(trukket);
          await fireEvent.click(knapp('Svar på ' + navn));
          expect(screen.queryByRole('radio', { checked: true })).toBeNull();
          await radio(svar);
        }
        for (const [navn, svar] of tre) {
          await visFristen(trukket);
          expect(screen.getAllByRole('button', { name: 'Fortsett utkastet' })).toHaveLength(3);
          await fireEvent.click(knapp('Svar på ' + navn));
          expect(screen.getByRole('radio', { name: svar })).toBeChecked();
        }
      } finally {
        cleanup();
        localStorage.clear();
      }
    });

    it.each([
      ['33.4', 'varselet om fristforlengelse', 'Varselet kom for sent'],
      ['33.6.1', spesifiseringen, 'Spesifisert for sent'],
      ['33.6.2', foresporselssvaret, 'Svarte for sent'],
    ])(
      'BF-50: eget svar uten innsigelse etter punkt %s når tre varsler står i samme trukne krav (VS-U178)',
      async (hjemmel, navn, standpunkt) => {
        const { journal, gjelder, valg } = medSvarPaaForesporselen(true);
        const trukket = skrevet(journal, 'TE', { type: 'trekk', spor: 'frist' });
        await visFristen(trukket);
        await fireEvent.click(knapp('Svar på ' + navn));
        expect(screen.queryByRole('radio', { name: 'Begrunnelsen er ikke et svar' })).toBeNull();
        expect(screen.queryByRole('spinbutton')).toBeNull();
        await radio(standpunkt);
        await seBrevet();
        const brev = await screen.findByTestId('laast-tekst');
        expect(brev).toHaveTextContent(hjemmel);
        expect(brev).not.toHaveTextContent(/avslått|godkjenner|\d+ dager/);

        const besvart = skrevet(trukket, 'BH', {
          type: 'brev',
          svar: [
            { varslet_i_tide: false },
            { spesifisert_krav_ok: false },
            { foresporsler: [valg], foresporsel_svar_ok: false },
          ].map((vurderinger) => ({
            spor: 'frist',
            gjelder,
            vurderinger,
            regelversjon: KJERNE.regler.versjon,
            resultat: {},
          })),
        });
        await visFristen(besvart);
        await fireEvent.click(knapp('Nytt svar på ' + navn));
        // Alle tre svarene har kravets ID, og skjemaet sier hva hvert av dem gjaldt.
        expect(historikklinjene()).toEqual([
          expect.stringMatching(
            hjemmel === '33.4'
              ? /: For sent\. Varselet i brev \d\.$/
              : hjemmel === '33.6.1'
                ? /: For sent\. Spesifiseringen av kravet i brev \d\./
                : /: For sent\. Svaret på forespørselen i brev \d\./
          ),
        ]);
        await radio('Ingen innsigelse');
        await seBrevet();
        const nytt = await screen.findByTestId('laast-tekst');
        expect(nytt).toHaveTextContent('Byggherren har ingen innsigelse');
        expect(nytt).not.toHaveTextContent(/gir opp|kom i tide/);
        expect(nytt).toHaveTextContent(hjemmel);
        for (const annet of ['33.4', '33.6.1', '33.6.2'].filter((h) => h !== hjemmel))
          expect(nytt).not.toHaveTextContent(annet);
      }
    );
  });

  it.each([
    { grunnlag: 'eget varselsbrev', journal: medFristvarsel() },
    { grunnlag: 'kravet selv', journal: medGrunnlag },
  ])(
    'BF-50: $grunnlag kan først besvares for seg når kravet på 20 dager er trukket (VS-U146 punkt 16, VS-U163 punkt 2)',
    async ({ journal }) => {
      const krav = krever20(journal);
      await visFristen(krav);
      expect(screen.getByRole('button', { name: 'Svar på kravet' })).toBeVisible();
      expect(screen.queryByRole('button', { name: svarPaaVarselet })).toBeNull();
      await visFristen(skrevet(krav, 'TE', { type: 'trekk', spor: 'frist' }));
      expect(screen.queryByRole('button', { name: 'Svar på kravet' })).toBeNull();
      await fireEvent.click(screen.getByRole('button', { name: svarPaaVarselet }));
      await radio('Varselet kom for sent');
      await seBrevet();
      const brev = await screen.findByTestId('laast-tekst');
      expect(brev).toHaveTextContent(
        `Byggherren gjør gjeldende at ${varseletIBrev2} kom for sent.`
      );
      expect(brev).toHaveTextContent(tapt);
    }
  );

  it.each([
    { valg: 'Varselet kom for sent', tekst: 'varselet i brev 3 av 16. oktober 2026 kom for sent.' },
    {
      valg: 'Varselet mangler, og kom uansett for sent',
      tekst: 'varselet mangler, og at varselet i brev 3 av 16. oktober 2026 uansett kom for sent.',
    },
  ])(
    'BF-50: svaret på et senere fritt varsel beholder «$valg» i utkastet etter ny lasting (VS-U163 punkt 2, VS-U146 punkt 14 og 16, #3465)',
    async ({ valg, tekst }) => {
      const journal = skrevet(krever20(medGrunnlag), 'TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '33.4' }],
      });
      merkInnlogget('bh');
      try {
        await visFristen(journal);
        await fireEvent.click(screen.getByRole('button', { name: svarPaaVarselet }));
        await radio(valg);
        await visFristen(journal);
        await fireEvent.click(await screen.findByRole('button', { name: 'Fortsett utkastet' }));
        expect(screen.getByRole('radio', { name: valg })).toBeChecked();
        await seBrevet();
        const brev = await screen.findByTestId('laast-tekst');
        expect(brev).toHaveTextContent('Byggherren gjør gjeldende at ' + tekst);
        expect(brev).toHaveTextContent(
          'Byggherren mener derfor at totalentreprenøren har tapt retten til å kreve fristforlengelse på grunnlag av varselet.'
        );
        expect(brev).toHaveTextContent(
          'Svaret gjelder ikke kravet om fristforlengelse i brev 2 av 16. oktober 2026.'
        );
        expect(brev).not.toHaveTextContent(tapt);
      } finally {
        cleanup();
        localStorage.clear();
      }
    }
  );

  it('svaret må si om byggherren har en innsigelse, og er et svar i fristen på varselet uten resultat (VS-U146 punkt 12 og 16)', async () => {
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
    expect(screen.getByRole('link', { name: MANGLER })).toBeInTheDocument();
    await radio('Varselet kom for sent');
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

  it('uten innsigelse, nå eller før, sendes ikke svaret, og skjemaet sier at byggherren ikke trenger å svare (VS-U146 punkt 16)', async () => {
    const sendt = await fristskjemaet(medFristvarsel());
    await radio('Ingen innsigelse');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getByRole('link', { name: INGENTING })).toBeInTheDocument();
  });

  it('et nytt svar uten innsigelse erstatter det forrige, som fremdeles vises (VS-U178)', async () => {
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
    expect(historikklinjene()).toEqual([
      expect.stringMatching(/^Brev \d+ av .+: For sent\. Varselet i brev \d+\.$/),
    ]);
    await radio('Ingen innsigelse');
    await seBrevet();
    expect(svaret(sendt[0]!)).toMatchObject({
      type: 'revisjon',
      erstatter: forrige,
      svar: { spor: 'frist', gjelder: varselet, vurderinger: { varslet_i_tide: true } },
    });
  });

  it('gjentas samme innsigelse, viser skjemaet begge meddelte svar (VS-U178)', async () => {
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
    expect(historikklinjene()[0]).toMatch(/^Brev 3 av .+: For sent\./);
    await radio('Ingen innsigelse');
    expect(historikkradene()[1]).toEqual([
      expect.stringMatching(/brev 4/),
      'For sent',
      'Varselet i brev 2',
    ]);
    const panelet = screen.getByRole('region', { name: 'Punktene i brevet' });
    expect(panelet).toHaveTextContent(/ingen innsigelse/i);
    expect(panelet).not.toHaveTextContent(/gir opp|brev 3|brev 4/);
  });

  it('tidslinja kaller svaret bare på varselet «Svar på varselet om fristforlengelse», ikke svaret på kravet (VS-U146 punkt 16, #2481)', () => {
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
    await radio('Varselet kom for sent');
    await seBrevet();
    expect(
      await screen.findByRole('button', { name: 'Send til totalentreprenøren' })
    ).toBeInTheDocument();
  });
});

describe('mangler i samme svar vises ved feltet og øverst (MM-U32, #2821)', () => {
  it('svaret på varselet etter punkt 34.1.3 viser at innsigelsen må besvares, ved varselet', async () => {
    const journal = medVarselOmVederlaget('34.1.3');
    const sendt = await svarskjemaet(journal);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    // Øverst i skjemaet (oppsummeringen) og ved feltet.
    expect(screen.getByRole('link', { name: MANGLER })).toBeInTheDocument();
    expect(screen.getAllByText(MANGLER).length).toBe(2);
  });
});

describe('valgfri og mangler leses fra kjernen (#2821)', () => {
  it('et besvart påkrevd spørsmål etter punkt 34.1.2 viser ikke «Valgfri» eller «Fjern»', async () => {
    const journal = medVarselOmVederlaget('34.1.2');
    await svarskjemaet(journal);
    await radio('Varselet kom for sent');
    await seBrevet();
    // «Valgfri» kan stå ved begrunnelsen, men ikke ved det påkrevde spørsmålet om innsigelsen.
    const gruppe = screen.getByRole('group', { name: SPOERSMAALET });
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

  it('et ubesvart svar etter punkt 34.4 viser at innsigelsen må besvares, som for de andre varslene (VS-U146 punkt 12)', async () => {
    const sendt = await svarskjemaet(medVarsel('34.4'));
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getAllByRole('link', { name: MANGLER })).toHaveLength(1);
    expect(screen.queryByText(INGENTING)).toBeNull();
  });
});

it.each([true, false])(
  'skjemaet for svaret på et varsel har innsigelsen etter punkt 32.2 bare når brevet har den, godtatt: %s (VS-U168)',
  async (godtatt) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
    if (godtatt) godta(s, 'forhold');
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Graving' }] });
    const sendt = await svarskjemaet(s.journal as Journalrad[]);
    await radio(/^Varselet kom for sent$/);
    const skjemaet = document.body.textContent!.replace(/\s+/g, ' ');
    await seBrevet();
    const brevet = sendt.map(brevteksten).join(' ').replace(/\s+/g, ' ');
    expect(skjemaet.includes('Du har en innsigelse mot varselet om forholdet')).toBe(!godtatt);
    expect(brevet.includes('etter punkt 32.2')).toBe(!godtatt);
  }
);
