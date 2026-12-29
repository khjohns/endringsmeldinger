/** VS-U170 og VS-U146 nr. 8–10: valg av varsel ved første påberopelse i en sak med dokument. */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Dokumentpunkt } from '#kjerne/typer.ts';
import { varseletIBrevet } from '../varselbrevet';
import { VARSELBREVET } from '../tekster';
import NySak from '../NySak.svelte';
import { saken } from './skjemasak';

afterEach(cleanup);

const epost = {
  vedlegg_id: '0a1b2c3d-0000-4000-8000-000000000002',
  filnavn: 'epost.pdf',
  innhold_sha256: 'b'.repeat(64),
};

const klikk = (rolle: string, name: string | RegExp) =>
  fireEvent.click(screen.getByRole(rolle, { name }));

function medDokument(antall: number, frist = false) {
  const punkt = { avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' } as const;
  return skrevet(
    [opprettet],
    'TE',
    {
      type: 'registrert_brev',
      innhold: frist
        ? [{ ...punkt, spor: 'frist', hjemmel: '33.4' }]
        : antall === 1
          ? [punkt]
          : [punkt, punkt],
      sendt: '2026-09-20',
      korrespondansetype: 'e_post',
      beskrivelse: 'E-posten til byggelederen.',
      dokumentasjon: [epost.vedlegg_id],
    },
    new Map([[epost.vedlegg_id, epost]])
  );
}

async function fyllUt(antall: number, journal = medDokument(antall)) {
  const onbrevkontroll = vi.fn();
  render(NySak, {
    onavbrutt: vi.fn(),
    vedleggForNySak: { lastOpp: vi.fn(), slett: vi.fn() },
    saken: {
      kjernesak: await saken(journal, 'TE'),
      u: utledJournal(journal, KJERNE),
      onbrevkontroll,
    },
  });
  await klikk('button', 'Endringer, jf. punkt\u00a031 og 32');
  await klikk('radio', /^Irregulær endring/);
  await fireEvent.input(screen.getByLabelText('Beskrivelse av pålegget'), {
    target: { value: 'Byggherren påla en annen fundamentering.' },
  });
  await fireEvent.input(screen.getByLabelText('Når mottok totalentreprenøren pålegget?'), {
    target: { value: '2026-09-15' },
  });
  return onbrevkontroll;
}

it('TE må velge før første påberopelse når et varsel etter punkt 32.2 finnes', async () => {
  const kontroll = await fyllUt(1);
  await klikk('button', 'Se brevet før sending');
  expect(kontroll).not.toHaveBeenCalled();
  expect(screen.getByText('Velg varselet påberopelsen bygger på.')).toBeTruthy();
  await klikk('checkbox', /Dette brevet/);
  await klikk('button', 'Se brevet før sending');
  await waitFor(() => expect(kontroll).toHaveBeenCalled());
  expect(kontroll.mock.lastCall![0].kommando.varsler).toEqual(['paaberopelsen']);
});

it('to punkter i e-posten må kunne skilles ved valg av varsel', async () => {
  await fyllUt(2);
  const valg = screen.getAllByRole('checkbox', { name: /e-post/ });
  expect(valg).toHaveLength(2);
  expect(valg[0]!.nextElementSibling!.textContent).not.toBe(
    valg[1]!.nextElementSibling!.textContent
  );
});

it('et dokument bare etter punkt 33.4 krever ikke et aktivt valg etter punkt 32.2', async () => {
  const kontroll = await fyllUt(1, medDokument(1, true));
  await klikk('button', 'Se brevet før sending');
  expect(kontroll.mock.lastCall![0].kommando.varsler).toEqual(['paaberopelsen']);
});

it('valget av punkt 2 sender bare det punktet til brevkontrollen', async () => {
  const journal = medDokument(2);
  const d = journal.at(-1)!;
  const kontroll = await fyllUt(2, journal);
  await klikk('checkbox', /punkt\s2\b/i);
  await klikk('button', 'Se brevet før sending');
  expect(kontroll.mock.lastCall![0].kommando.varsler).toEqual([
    {
      dokument: d.event_id,
      varsel: (d.data.innhold as Dokumentpunkt[])[1]!.varsel_id,
      dato: '2026-09-20',
    },
  ]);
  expect(kontroll.mock.lastCall![0].blankettramme.vedlegg.verdier).toEqual(['1 epost.pdf']);
});

it('handlingen og skjemaet for retting viser hvilket punkt datoen gjelder', () => {
  const j = medDokument(2);
  const d = j.at(-1)!;
  const punkter = d.data.innhold as Dokumentpunkt[];
  for (const [i, p] of punkter.entries()) {
    const journal = skrevet(j, 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        paalegg_mottatt: '2026-09-15',
      },
      utdypning: 'Byggherren påla en annen fundamentering.',
      varsler: [{ dokument: d.event_id, varsel: p.varsel_id, dato: '2026-09-20' }],
    });
    const v = varseletIBrevet(utledJournal(journal, KJERNE), p.varsel_id!)!.varselet;
    const navn = new RegExp(`punkt\\s${i + 1}\\b`, 'i');
    expect(VARSELBREVET.gjelder(v)).toMatch(navn);
    expect(VARSELBREVET.brevet(v)).toMatch(navn);
  }
});
