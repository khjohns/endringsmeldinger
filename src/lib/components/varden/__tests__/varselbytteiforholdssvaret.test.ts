/** Standpunktet uten innsigelse etter punkt 32.2 når totalentreprenøren har byttet varsel. */
import '@testing-library/jest-dom/vitest';
import { expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { PAABEROPELSE, laast, sak } from '#kjerne/tester/brevsak.ts';
import { dokument, forhold } from '#kjerne/tester/omleggingsforloep.ts';
import { MERKING, SAK, linje, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Forholdssvar from '#lib/components/varden/Forholdssvar.svelte';
import { valgFraForholdssvaret } from '../forholdssvar';
import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import { reaktiv } from './reaktiv.svelte.ts';

it.each([true, false])(
  'skjemaet og brevet viser det nye standpunktet (VS-U178) (byttet: %s)',
  async (byttet) => {
    const s = sak();
    const a = dokument(s, '32.2', '2026-10-01');
    const b = dokument(s, '32.2', '2026-10-02');
    s.send('TE', { ...PAABEROPELSE, varsler: [a] });
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
    if (byttet) s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [b] });
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => ({
        versjon: s.journal.at(-1)!.versjon,
        part: 'BH',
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
    const u = kjernesak.utledning!;
    const forrige = u.spor.forhold.gjeldendeSvar!;
    const sendt: TilBrevkontrollen[] = [];
    render(Forholdssvar, {
      kjernesak,
      u,
      valg: reaktiv(
        valgFraForholdssvaret(forrige, varsleneSomVelgesPaaNytt(u, 'forhold', forrige.dokument))
      ),
      onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
      onforkast: () => {},
    });
    const radio = (navn: string) => fireEvent.click(screen.getByRole('radio', { name: navn }));
    await radio('Ingen innsigelse');
    expect(screen.getByRole('region', { name: 'Punktene i brevet' })).toHaveTextContent(
      'Du har ingen innsigelse mot varselet etter punkt 32.2'
    );
    expect(screen.queryByText(/gir opp innsigelsen/i)).toBeNull();
    await radio('Avslår');
    for (const felt of screen.queryAllByRole('textbox'))
      await fireEvent.input(felt, { target: { value: 'Begrunnelsen.' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    const brev = laast(skrevet(s.journal, 'BH', sendt[0]!.kommando as never).at(-1)!).join('\n');
    expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(brev).not.toMatch(/gir opp|frafalt|kom i tide/);
  }
);
