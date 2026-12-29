/** D-8 i #3629, VS-U163 punkt 4, VS-U161 og NS 8407 punkt 33.6.2. Ordlyden i skjemaet er et arbeidsvalg. */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { medGrunnlag } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Fristkrav from '../Fristkrav.svelte';
import { medEposten } from './dokumentsak';
import { saken } from './skjemasak';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const svarer = /svarer .*på .*forespørsel|er .*svar på .*forespørsel/i;
const spoersmaal = () => within(screen.getByRole('group', { name: svarer }));
const epost = /e-post.*5\. oktober 2026/i;
const skriv = (felt: HTMLElement, value: string) => fireEvent.input(felt, { target: { value } });
const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));

async function kravskjema() {
  const journal = medEposten(medGrunnlag, 'BH', [
    { avsender: 'BH', art: 'foresporsel', spor: 'frist' },
  ]);
  const rad = journal.at(-1)!;
  const [punkt] = rad.data.innhold as { id: string }[];
  const kilde = { hendelse: rad.event_id, element: punkt.id, dato: '2026-10-05' };
  vi.setSystemTime(new Date('2026-10-20T10:00:00Z'));
  const kjernesak = await saken(journal, 'TE');
  const brev: TilBrevkontrollen[] = [];
  render(Fristkrav, {
    kjernesak,
    u: kjernesak.utledning!,
    valg: null,
    onbrevkontroll: (b: TilBrevkontrollen) => brev.push(b),
    onforkast: () => {},
  });
  return { brev, kilde };
}

async function krev14() {
  await skriv(screen.getByLabelText('Navnet i kontrakten'), 'Overtakelse');
  await skriv(screen.getByLabelText('Antall dager du krever'), '14');
  await skriv(
    screen.getByRole('textbox', { name: 'Begrunnelse' }),
    'Pelingen forsinker overtakelsen i to uker.'
  );
}

describe('TE krever 14 dager 20. oktober etter en forespørsel i e-post 5. oktober (VS-U163 punkt 4)', () => {
  it.each(['Ja', 'Nei'])(
    'viser bare til forespørselen når TE velger den. Svaret er %s',
    async (valg) => {
      const { brev, kilde } = await kravskjema();
      await fireEvent.click(spoersmaal().getByRole('radio', { name: 'Ja' }));
      await fireEvent.click(screen.getByRole('checkbox', { name: epost }));
      if (valg === 'Nei') {
        await fireEvent.click(spoersmaal().getByRole('radio', { name: 'Nei' }));
      } else {
        const beregne = within(screen.getByRole('group', { name: /^Kan du beregne dagene nå/ }));
        await fireEvent.click(beregne.getByRole('radio', { name: 'Ja' }));
      }
      await krev14();
      await seBrevet();
      expect(brev).toHaveLength(1);
      const { kommando, avsnitt } = brev[0]!;
      expect(kommando).toMatchObject({
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
      });
      const tekst = avsnitt
        .map((a) => a.laast)
        .join(' ')
        .replace(/\s+/g, ' ');
      expect(tekst).toContain('14 dager');
      const innhold = (kommando as { innhold: Record<string, unknown> }).innhold;
      if (valg === 'Ja') {
        expect(innhold.svarer_paa).toEqual([kilde]);
        expect(tekst).toMatch(/svar på .*forespørsel/i);
        expect(tekst).toContain('33.6.2');
        expect(tekst).toMatch(epost);
      } else {
        expect(innhold).not.toHaveProperty('svarer_paa');
        expect(tekst).not.toMatch(/forespørsel|33\.6\.2|5\. oktober 2026/i);
      }
    }
  );
});
