/**
 * Svaret på varselet etter punkt 33.4, 34.1.2 og 34.1.3 annet ledd i et utkast byggherren ikke har
 * sendt. Svaret gjelder varselet kravet bygger på (VS-U146 punkt 9 og 12), så det følger ikke med når
 * kravet bygger på et annet varsel (#3352).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { FRISTKRAV, sak, utenFelt } from '#kjerne/tester/brevsak.ts';
import { idene, type Sak, SVIKT } from '#kjerne/tester/innsigelsessak.ts';
import Vardensak from '../Vardensak.svelte';

afterEach(cleanup);

/** Kravet med den særskilte kravposten, som bygger på `varselet` etter punkt 34.1.3 (VS-U146 punkt 9). */
const kravetMed = (varselet: { kravet: true } | { varsel: string }, id?: string) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      {
        ...(id ? { id } : {}),
        beskrivelse: 'Nedsatt produktivitet',
        oppgjoersform: 'tilbud',
        beloep: 500,
        saerskilt: 'produktivitet',
        varsler: [{ hjemmel: '34.1.3', ...varselet }],
      },
    ],
  },
});
const KRAVET = kravetMed({ kravet: true });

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
  { hjemmel: '34.1.3', spor: 'vederlag', navnet: /-saerskilt-P1$/ },
  { hjemmel: '33.4', spor: 'frist', navnet: /-varsel$/ },
] as const)('utkastet når varselet etter punkt $hjemmel er byttet', ({ spor, navnet }) => {
  const kravet = spor === 'vederlag' ? KRAVET : FRISTKRAVET;
  const svarene = () =>
    screen.getAllByRole<HTMLInputElement>('radio').filter((x) => navnet.test(x.name));
  const valgt = () => svarene().findIndex((x) => x.checked);

  /** Utkastet der byggherren har svart at varselet kom for sent. */
  async function utkastet() {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', kravet);
    const kjernesak = await saken(s);
    render(Vardensak, { kjernesak, spor });
    await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
    await fireEvent.click(svarene()[1]!);
    expect(valgt(), 'forutsetning: byggherren har svart at varselet kom for sent').toBe(1);
    return { s, kjernesak };
  }

  it('er svaret tomt når kravet er trukket og sendt på nytt', async () => {
    const { s, kjernesak } = await utkastet();
    s.send('TE', { type: 'trekk', spor });
    s.send('TE', kravet);
    await kjernesak.last();
    await vi.waitFor(() => expect(valgt()).toBe(-1));
  });

  it('beholdes svaret i en ny kravversjon med det samme varselet', async () => {
    const { s, kjernesak } = await utkastet();
    const varsel = spor === 'vederlag' ? s.u().spor.vederlag.gjeldendeKrav!.id : '';
    s.send('TE', spor === 'frist' ? kravet : kravetMed({ varsel }, idene(s)[0]!));
    await kjernesak.last();
    await tick();
    expect(valgt()).toBe(1);
  });
});
