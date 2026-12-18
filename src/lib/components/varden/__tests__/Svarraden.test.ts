/**
 * Tråden har ingen egen rad for et svar som ikke er registrert. Datolinja ved kravet sier
 * «venter på svar» når sporets betegnelse er «Svar ikke registrert» (MM-U30), og byggherren
 * svarer med knappen ved kravbrevet (#3089).
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Part, Spor } from '#kjerne/typer.ts';

afterEach(cleanup);

async function traaden(forloep: string, spor: Spor, part: Part) {
  const demosak = lagDemosak(finnForloep(forloep)!, 'bh-har-mottatt-kravet', part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  return screen.findByRole('list', { name: /^Brevene.*, nyeste først$/ });
}

const SPORENE: [Spor, string, RegExp, string][] = [
  ['forhold', 'BF-44', /gjeldende påberopelse, venter på svar($| ·)/, 'Svar på påberopelsen'],
  ['vederlag', 'BF-44', /gjeldende krav, venter på svar($| ·)/, 'Svar på kravet'],
  ['frist', 'BF-45', /gjeldende krav, venter på svar($| ·)/, 'Svar på kravet'],
];

describe('svaret som ikke er registrert, i tråden (#3089, MM-U30)', () => {
  for (const [spor, forloep, linja, svaret] of SPORENE)
    for (const part of ['BH', 'TE'] as const)
      it(`${spor}, ${part}: ingen rad for svaret; datolinja ved kravet sier «venter på svar»${part === 'BH' ? ', og svarknappen står ved kravbrevet' : ''}`, async () => {
        const liste = await traaden(forloep, spor, part);
        expect(within(liste).queryByText(/Svar ikke registrert/)).toBeNull();
        const radene = within(liste)
          .getAllByRole('listitem')
          .filter((li) => li.parentElement === liste);
        expect(
          radene.some((li) => li.querySelector('.part')?.textContent === 'BH' && li.matches('.tom'))
        ).toBe(false);
        const kravet = radene.find((li) =>
          linja.test(li.querySelector('.dato')?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
        );
        expect(kravet, 'raden med det gjeldende kravet').toBeTruthy();
        const knappen = within(kravet!).queryByRole('button', { name: svaret });
        if (part === 'BH') expect(knappen).toBeTruthy();
        else expect(knappen).toBeNull();
      });
});
