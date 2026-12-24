/** Hvert utkast i saken er for seg, og merket «Utkast» følger utkastet (#3344, #3352). */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  linje,
  medGrunnlag,
  opprettet,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import Vardensak from '../Vardensak.svelte';
import { MOTTATT } from '../tekster';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();

const forloepet = (forloep: string, punkt: string, part: Part) =>
  lagDemosak(finnForloep(forloep)!, punkt, part).journal();

/** Åpner saken, og gir funksjonen som sender en kommando fra en annen økt og laster saken på nytt. */
async function aapneSaken(start: Journalrad[], part: Part, spor: Spor) {
  let journal = start;
  let aktiv = true;
  const kjernesak = lagKjernesak({
    sakId: 'sak-1',
    prosjektId: 'demo',
    part,
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
      kontrakt_aktiv: aktiv,
    }),
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  const imens = async (fra: Part, kommando: unknown) => {
    journal = skrevet(journal, fra, kommando);
    await kjernesak.last();
  };
  return Object.assign(imens, {
    kontraktenBlirInaktiv: async () => {
      aktiv = false;
      await kjernesak.last();
    },
  });
}
const panelet = () =>
  within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' }));
const tilSporet = (navn: RegExp) => fireEvent.click(panelet().getByRole('button', { name: navn }));

async function aapneRettingen() {
  const liste = await screen.findByRole('list', { name: /^Brevene/ });
  for (const li of within(liste).getAllByRole('listitem')) {
    const tittelen = li.querySelector('button.tittel');
    if (tittelen) await fireEvent.click(tittelen);
    const rett = screen.queryAllByRole('button', { name: /^Rett datoen/ })[0];
    if (rett) return fireEvent.click(rett);
  }
  throw new Error('Ingen dato kan rettes i sporet.');
}

it('rettingen av datoen for kravet starter tom når datoen for varselet er påbegynt', async () => {
  await aapneSaken(forloepet('BF-50', 'te-har-lagt-til-varselet-og-kravet', 'TE'), 'TE', 'frist');
  await aapneRettingen();
  await fireEvent.input(screen.getByLabelText(/^Ny dato/), { target: { value: '2026-10-16' } });
  await tilSporet(/^Fristforlengelse/);
  expect(screen.getByRole('region', { name: 'Utkast' })).toHaveTextContent(
    /Sendedatoen for varselet etter punkt\s33\.4/
  );
  await tilSporet(/^Vederlagsjustering/);
  await aapneRettingen();
  expect(screen.getByLabelText(/^Ny dato/)).toHaveValue('');
  await tilSporet(/^Fristforlengelse/);
  await aapneRettingen();
  expect(screen.getByLabelText(/^Ny dato/)).toHaveValue('2026-10-16');
});

describe('et utkast som ikke kan sendes lenger, står med grunnen og teksten (svaret 24.12 i #3344)', () => {
  const kortet = () => screen.getByRole('region', { name: 'Utkast' });
  const seUtkastet = () =>
    fireEvent.click(within(kortet()).getByRole('button', { name: 'Se utkastet' }));

  it('svaret når totalentreprenøren trekker kravet: grunnen, begrunnelsen og «Forkast utkast»', async () => {
    const imens = await aapneSaken(
      forloepet('BF-01', 'bh-har-mottatt-vederlagskravet', 'BH'),
      'BH',
      'vederlag'
    );
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Nei, kravet er tapt' }));
    await fireEvent.input(screen.getByRole('textbox', { name: /Varselet om vederlagsjustering/ }), {
      target: { value: 'Varselet kom\ntre uker for sent.' },
    });
    await imens('TE', { type: 'trekk', spor: 'vederlag' });
    await tilSporet(/^Fristforlengelse/);
    expect(panelet().getByRole('button', { name: /^Vederlagsjustering/ })).toHaveTextContent(
      'Utkast'
    );
    await tilSporet(/^Vederlagsjustering/);
    await seUtkastet();
    expect(
      screen.getByText(
        'Totalentreprenøren har trukket kravet, så svaret kan ikke sendes. Utkastet står til du forkaster det.'
      )
    ).toBeVisible();
    expect(screen.getByRole('definition')).toHaveTextContent('Varselet kom tre uker for sent.');
    expect(screen.getByRole('definition').textContent).toBe('Varselet kom\ntre uker for sent.');
    expect(screen.queryByRole('button', { name: 'Se brevet før sending' })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    await fireEvent.click(
      within(screen.getByRole('dialog', { hidden: true })).getByRole('button', {
        name: 'Forkast utkast',
      })
    );
    expect(await screen.findByText(/er forkastet\.$/)).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Utkast' })).toBeNull();
  });

  it('kan handlingen gjøres igjen, åpnes skjemaet med det som var skrevet', async () => {
    const imens = await aapneSaken(
      forloepet('BF-01', 'bh-har-mottatt-vederlagskravet', 'BH'),
      'BH',
      'vederlag'
    );
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    await fireEvent.click(await screen.findByRole('button', { name: /^Forbehold/ }));
    await fireEvent.input(screen.getByRole('textbox', { name: /Forbehold/ }), {
      target: { value: 'FORBEHOLDET' },
    });
    await imens('TE', { type: 'trekk', spor: 'vederlag' });
    await imens('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 250000 }],
      },
    });
    expect(await screen.findByRole('textbox', { name: /Forbehold/ })).toHaveValue('FORBEHOLDET');
  });

  it('det felles svaret på to varsler i ett brev når en kollega har svart på det ene', async () => {
    const journal = skrevet(medGrunnlag, 'TE', {
      type: 'send_varsel',
      varsler: [
        { hjemmel: '34.4', arbeid: 'Graving ved kum 4' },
        { hjemmel: '34.4', arbeid: 'Omlegging av fjernvarmerør' },
      ],
    });
    const imens = await aapneSaken(journal, 'BH', 'vederlag');
    await fireEvent.click((await screen.findAllByRole('button', { name: /^Svar på varsle/ }))[0]!);
    expect(screen.getByRole('heading', { name: /^Svar på varslene i brev/ })).toBeVisible();
    await tilSporet(/^Vederlagsjustering/);
    expect(screen.getByRole('region', { name: 'Utkast' })).toBeVisible();
    await imens('BH', {
      type: 'brev',
      svar: [
        {
          spor: 'vederlag',
          gjelder: utledJournal(journal, KJERNE).spor.vederlag.kravpostvarsler[0]!.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { varslet_i_tide: false },
          resultat: {},
        },
      ],
    });
    await vi.waitFor(() => seUtkastet());
    expect(
      screen.getByText(/^Saken er endret siden du begynte på utkastet, så svaret kan ikke sendes\./)
    ).toBeVisible();
  });

  const paaberopelsen = {
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'endring',
      underkategori: 'irregulaer_endring',
      paalegg_mottatt: '2026-10-01',
    },
    utdypning: 'BH påla ny peling.',
  };

  it('den første påberopelsen parten har skrevet i, når en kollega har sendt den', async () => {
    const imens = await aapneSaken([opprettet], 'TE', 'forhold');
    await fireEvent.input(await screen.findByRole('textbox', { name: /^Beskrivelse/ }), {
      target: { value: 'Pålegget om peling.' },
    });
    await imens('TE', paaberopelsen);
    expect(
      await screen.findByText(
        /^Saken er endret siden du begynte på utkastet, så brevet kan ikke sendes\./
      )
    ).toBeVisible();
    expect(screen.getByRole('definition')).toHaveTextContent('Pålegget om peling.');
  });

  it('skjemaet for den første påberopelsen står ikke når det er tomt og en kollega har sendt den', async () => {
    const imens = await aapneSaken([opprettet], 'TE', 'forhold');
    await screen.findByRole('textbox', { name: /^Beskrivelse/ });
    await imens('TE', paaberopelsen);
    await vi.waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    expect(screen.queryByText(/kan ikke sendes/)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Utkast' })).toBeNull();
  });

  it('forkastes varselet om fristforlengelse, står det parten har skrevet i kravet (#3223)', async () => {
    const imens = await aapneSaken(medGrunnlag, 'TE', 'frist');
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Send krav om fristforlengelse' })
    );
    await fireEvent.input(await screen.findByLabelText('Antall dager du krever'), {
      target: { value: '12' },
    });
    await tilSporet(/^Fristforlengelse/);
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Send varsel om fristforlengelse' })
    );
    await imens('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    expect(
      await screen.findByText(
        /^Saken er endret siden du begynte på utkastet, så varselet kan ikke sendes\./
      )
    ).toBeVisible();
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    await fireEvent.click(
      within(screen.getByRole('dialog', { hidden: true })).getByRole('button', {
        name: 'Forkast utkast',
      })
    );
    expect(
      await screen.findByRole('heading', { level: 2, name: /^Krav om fristforlengelse/ })
    ).toBeVisible();
    expect(document.querySelector('form')).toHaveTextContent(/12 dager/);
  });

  it('en aksept laget før svaret ble endret, sendes ikke, og meldingen sier at saken er endret', async () => {
    const imens = await aapneSaken(
      forloepet('BF-01', 'te-har-mottatt-svaret', 'TE'),
      'TE',
      'vederlag'
    );
    await fireEvent.click(await screen.findByRole('button', { name: /^Godta/ }));
    await imens('TE', { type: 'trekk', spor: 'vederlag' });
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(screen.getByRole('button', { name: /^Send/ }));
    expect(await screen.findByText(MOTTATT.sakenEndret)).toBeVisible();
  });

  it('korrespondansen når kontrakten er blitt inaktiv (DL-U17)', async () => {
    const saken = await aapneSaken(medGrunnlag, 'BH', 'forhold');
    await fireEvent.click(await screen.findByRole('button', { name: 'Legg til korrespondanse' }));
    await fireEvent.input(screen.getByRole('textbox', { name: /^Kort beskrivelse/ }), {
      target: { value: 'E-posten.' },
    });
    await saken.kontraktenBlirInaktiv();
    expect(
      await screen.findByText(
        'Kontrakten er inaktiv, så korrespondansen kan ikke legges til. Utkastet står til du forkaster det.'
      )
    ).toBeVisible();
    expect(screen.getByRole('definition')).toHaveTextContent('E-posten.');
    expect(screen.getByRole('link', { name: /^Tilbake til/ })).toBeVisible();
  });
});
