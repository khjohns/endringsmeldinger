/** Raden for punkt 34.1.2 når saken gjelder en endring (V5 i VS-U146, OV-U15). */
import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { PAABEROPELSE, sak, tilbud } from '#kjerne/tester/brevsak.ts';
import Vederlagskrav from '../Vederlagskrav.svelte';

afterEach(cleanup);
const KRAV = { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) };

it.each([false, true])(
  'viser det egne varselet i raden for 34.1.2 (trukket krav først: %s)',
  async (trukket) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    if (trukket) {
      s.send('TE', KRAV);
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
    }
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => ({
        versjon: s.journal.at(-1)!.versjon,
        part: 'TE',
        visning: null as never,
        journal: s.journal.map(linje),
        leveringsoppdrag: [],
        catenda_lenke: null,
        sakskode: null,
        kontraktsforkortelse: null,
        kan_foreslaa_sakskode: false,
        merking: MERKING,
      }),
    });
    await kjernesak.last();
    render(
      Vederlagskrav as never,
      {
        kjernesak,
        u: kjernesak.utledning!,
        onbrevkontroll: () => {},
        onforkast: () => {},
        onkunnskapsdato: () => {},
      } as never
    );
    const rad =
      document.querySelector('[id$="varsel-34.1.2"]')?.textContent?.replace(/\s+/g, ' ').trim() ??
      null;
    expect(rad).toMatch(new RegExp(`${trukket ? 5 : 3}\\. oktober`));
  }
);
