/**
 * Svaret på varselet etter punkt 33.4, 34.1.2 og 34.1.3 annet ledd i et utkast byggherren ikke har
 * sendt. Svaret gjelder det første varselet i saken (VS-U86 punkt 6–10), så det følger ikke med når et annet
 * varsel blir det første (#3352).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { FRISTKRAV, sak, svar, utenFelt } from '#kjerne/tester/brevsak.ts';
import { idene, lagtTil, type Sak, SVIKT } from '#kjerne/tester/innsigelsessak.ts';
import Vardensak from '../Vardensak.svelte';

afterEach(cleanup);

const POSTEN = { beskrivelse: 'Arbeidet', oppgjoersform: 'tilbud', beloep: 1000 };
const KRAVET = {
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [POSTEN],
    saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 500 } },
  },
};

const FRISTKRAVET = utenFelt(FRISTKRAV, 'varsel');

async function saken(s: Sak) {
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
  return kjernesak;
}

describe.each([
  { hjemmel: '34.1.2', spor: 'vederlag', navnet: /^c\d+-itide$/ },
  { hjemmel: '34.1.3', spor: 'vederlag', navnet: /-saerskilt-itide$/ },
  { hjemmel: '33.4', spor: 'frist', navnet: /-varsel$/ },
] as const)('utkastet når varselet etter punkt $hjemmel er byttet', ({ hjemmel, spor, navnet }) => {
  const kravet = spor === 'vederlag' ? KRAVET : FRISTKRAVET;
  const svarene = () =>
    screen.getAllByRole<HTMLInputElement>('radio').filter((x) => navnet.test(x.name));
  const valgt = () => svarene().findIndex((x) => x.checked);

  /** Utkastet der byggherren har svart nei, altså at varselet kom for sent. */
  async function utkastet(foerKravet?: (s: Sak) => void) {
    const s = sak();
    s.send('TE', SVIKT);
    foerKravet?.(s);
    s.send('TE', kravet);
    const kjernesak = await saken(s);
    render(Vardensak, { kjernesak, spor });
    await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
    await fireEvent.click(svarene()[1]!);
    expect(valgt(), 'forutsetning: byggherren har svart nei').toBe(1);
    return { s, kjernesak };
  }

  it('er svaret tomt når totalentreprenøren legger til et eldre varsel', async () => {
    const { s, kjernesak } = await utkastet();
    const dag = s.journal[0]!.tidsstempel.slice(0, 10);
    s.send('TE', lagtTil({ type: 'varsel', varsler: [{ hjemmel }] }, dag));
    await kjernesak.last();
    await vi.waitFor(() => expect(valgt()).toBe(-1));
  });

  it('er svaret tomt når kravet er trukket og sendt på nytt', async () => {
    const { s, kjernesak } = await utkastet();
    s.send('TE', { type: 'trekk', spor });
    s.send('TE', kravet);
    await kjernesak.last();
    await vi.waitFor(() => expect(valgt()).toBe(-1));
  });

  it('beholdes svaret i en ny kravversjon med det samme varselet', async () => {
    const { s, kjernesak } = await utkastet();
    s.send(
      'TE',
      spor === 'frist'
        ? kravet
        : {
            ...KRAVET,
            innhold: { ...KRAVET.innhold, kravposter: [{ ...POSTEN, id: idene(s)[0]! }] },
          }
    );
    await kjernesak.last();
    await tick();
    expect(valgt()).toBe(1);
  });

  // Skjemaet spør ikke byggherren om innsigelsen etter punkt 34.1.3 fra før.
  if (hjemmel === '34.1.3')
    it('er svaret tomt når byggherren imens har gjort innsigelse mot det samme varselet', async () => {
      const { s, kjernesak } = await utkastet((x) =>
        x.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] })
      );
      const varsel = s.u().spor.vederlag.varsler['34.1.3']!.id;
      s.send('BH', {
        type: 'brev',
        svar: [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)],
      });
      await kjernesak.last();
      await vi.waitFor(() => expect(valgt()).toBe(-1));
    });
});
