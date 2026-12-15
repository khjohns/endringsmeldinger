/**
 * Svaret lagt til på vederlaget der byggherrens innsigelse mot varselet etter § 34.1.3 står:
 * valget «Svaret sier ikke noe om varselet» og vilkåret for beløpet for den særskilte posten
 * (VS-U119, VS-U120, #2825).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, linje } from '#lib/kjernesak/__tests__/provejournal.ts';
import { SAK } from '#kjerne/tester/brevsak.ts';
import { vederlagssak } from '#kjerne/tester/taustsaerskilt.ts';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import { LEGG_TIL } from '#lib/components/varden/tekster/index.ts';

async function skjemaet(innsigelse: boolean) {
  const journal = vederlagssak(innsigelse).journal.map((r, i) => ({ ...r, versjon: i + 1 }));
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: journal.length,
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
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: () => {},
    onforkast: () => {},
    lagtTil: {
      type: 'e_post',
      sendemaate: null,
      dato: '2026-10-04',
      vedlegg: [],
      beskrivelse: 'Svar på kravet',
    },
    onendre: () => {},
    onlagttil: () => {},
  });
}

const varselet = () =>
  within(document.querySelector<HTMLElement>('fieldset[id$="saerskilt-itide"]')!);

afterEach(cleanup);

describe('svaret lagt til der innsigelsen mot varselet etter § 34.1.3 står (VS-U120, #2825)', () => {
  it('varselet etter § 34.1.3 har valget «Svaret sier ikke noe om varselet»', async () => {
    await skjemaet(true);
    expect(varselet().getByRole('radio', { name: LEGG_TIL.tausOmVarselet })).toBeInTheDocument();
  });

  it('med valget står ikke feltet for beløpet etter begrensningen, og beløpet for posten gjelder hvis innsigelsen ikke fører frem', async () => {
    await skjemaet(true);
    await fireEvent.click(varselet().getByRole('radio', { name: LEGG_TIL.tausOmVarselet }));
    expect(document.querySelector('[id$="saerskilt-begrenset"]')).toBeNull();
    const id = document
      .querySelector('fieldset[id$="saerskilt-beloep"]')
      ?.getAttribute('aria-describedby');
    expect(id ? document.getElementById(id.split(' ')[0]!)?.textContent : null).toMatch(/34\.1\.3/);
  });

  it('kontrollsak: uten innsigelse før har valget ingen forutsetning for beløpet', async () => {
    await skjemaet(false);
    await fireEvent.click(varselet().getByRole('radio', { name: LEGG_TIL.tausOmVarselet }));
    const beloepet = document.querySelector('fieldset[id$="saerskilt-beloep"]');
    expect(beloepet, 'forutsetning: beløpet for posten spørres om').not.toBeNull();
    expect(beloepet!.getAttribute('aria-describedby')).toBeFalsy();
  });
});
