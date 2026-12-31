/** F2011l (#3629, 8180442692), KA-U79 og VS-U88 punkt 12–15. */
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { FRISTKRAV, PAABEROPELSE, sak, SAK } from '#kjerne/tester/brevsak.ts';
import type { Journalrad, Part } from '#kjerne/typer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Fristkrav from '../Fristkrav.svelte';
import KravetOgSvaretIFristen from '../KravetOgSvaretIFristen.svelte';
import { kravetOgSvaretIFristen } from '../fristoversikt';
import { brevene, fristtabellen } from '../lesing';

afterEach(cleanup);

const tabell = [{ fristId: 7, nummer: null, navn: 'Overtakelse' }];

async function les(journal: Journalrad[], part: Part) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      part,
      versjon: journal.at(-1)!.versjon,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: {
        ...MERKING,
        kontraktsfrister: tabell,
        fristdatoer: [{ fristId: 7, dato: '2026-10-31', dagmulktbelagt: true }],
        klokka: { iBasen: '2026-10-12T10:00:00Z', iNettleserenVedLastingen: Date.now() },
      },
    }),
  });
  await kjernesak.last();
  return kjernesak;
}

it.each(['fra tabellen', 'bare navnet'])(
  'TE krever 10 dager etter trekk av 14 dager, Overtakelse %s (F2011l)',
  async (valg) => {
    const s = sak(undefined, undefined, undefined, undefined, tabell, 9);
    s.send('TE', PAABEROPELSE);
    s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ frist_id: 7, dager: 14 }] } });
    s.send('TE', { type: 'trekk', spor: 'frist' });

    const kjernesak = await les(s.journal, 'TE');
    const sendt: TilBrevkontrollen[] = [];
    render(Fristkrav, {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: (brev: TilBrevkontrollen) => sendt.push(brev),
      onforkast: () => {},
      ontilSporet: () => {},
    });
    const registrert = screen.getByRole('radio', {
      name: /Overtakelse.*31\. oktober 2026.*dagmulkt/,
    });
    const annen = screen.getByRole('radio', { name: 'En frist som ikke er registrert' });
    expect(registrert).not.toBeChecked();
    expect(annen).not.toBeChecked();
    const valgt = valg === 'fra tabellen';
    await fireEvent.click(valgt ? registrert : annen);
    if (!valgt)
      await fireEvent.input(screen.getByLabelText('Navnet i kontrakten'), {
        target: { value: 'Overtakelse' },
      });
    const dager = screen.getByLabelText('Antall dager du krever');
    expect(dager).toHaveValue('');
    await fireEvent.input(dager, { target: { value: '10' } });
    if (valgt)
      expect(
        screen.getByText('Ny dato: 10. november 2026. Fristen er dagmulktbelagt.')
      ).toBeInTheDocument();
    else expect(screen.queryByText(/^Ny dato: /)).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.input(screen.getByRole('textbox', { name: 'Begrunnelse' }), {
      target: { value: 'Boringen forsinker overtakelsen i ti dager.' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(sendt).toHaveLength(1);
    const kommando = sendt[0]!.kommando;
    expect(kommando.innhold).toEqual({
      frister: [valgt ? { frist_id: 7, dager: 10 } : { navn: 'Overtakelse', dager: 10 }],
    });
    expect(s.send('TE', kommando).tidsstempel).toContain('2026-10-12');
    cleanup();

    for (const part of ['TE', 'BH'] as const) {
      const lest = await les(s.journal, part);
      const u = lest.utledning!;
      const alle = brevene(u);
      render(KravetOgSvaretIFristen, {
        u,
        alle,
        k: kravetOgSvaretIFristen(u, alle)!,
        fristtabell: fristtabellen(lest),
      });
      const kort = screen.getByRole('region', { name: 'Kravet og svaret' });
      const rad = within(kort).getByRole('list', { name: 'Overtakelse' });
      expect(rad, part).toHaveTextContent('10 dager');
      expect(kort, part).not.toHaveTextContent('14 dager');
      if (valgt) {
        expect(kort, part).toHaveTextContent('31. oktober 2026');
        expect(rad, part).toHaveTextContent('ny frist 10. november 2026');
      } else {
        expect(kort, part).toHaveTextContent('Fristen er ikke registrert for prosjektet.');
        expect(kort, part).not.toHaveTextContent(/31\. oktober|10\. november/);
      }
      cleanup();
    }
  }
);
