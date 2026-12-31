/** Grunnen «mangler» i et svar på fristkravet, i skjemaet og i brevet (VS-U146 punkt 12–14). */
import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';
import { somSvar } from '#kjerne/tester/brevsak.ts';
import { FELLES, fristen, svarer } from '#kjerne/tester/innsigelsestilfeller.ts';
import Fristsvar from '../Fristsvar.svelte';

afterEach(cleanup);
type Sak = ReturnType<typeof sak>;
const ren = (t: string) => t.replace(/\s+/g, ' ').trim();

async function skjemaet(s: Sak) {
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
  render(
    Fristsvar as never,
    {
      kjernesak,
      u: kjernesak.utledning!,
      onbrevkontroll: () => {},
      onforkast: () => {},
    } as never
  );
  return [...document.querySelectorAll('.innsigelsen')].map((x) => ren(x.textContent!));
}
it.each(['mangler', 'for_sent_og_mangler', 'for_sent'])(
  '33.4 i svaret på kravet: %s',
  async (mener) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    s.send('TE', FELLES['33.4'].krav);
    svarer(s, 'frist', fristen({ frist_varsel_ok: false, mener_om_varselet: mener }));
    const vist = await skjemaet(s);
    if (mener !== 'for_sent') expect(vist.join()).toMatch(/mangler/);
    if (mener !== 'mangler') expect(vist.join()).toMatch(/kom .*for sent/);
  }
);

it.each(['mangler', 'for_sent'])('33.6.2 i svaret på kravet: %s', async (mener) => {
  const s = sak();
  for (const [part, kommando] of FELLES['33.6.2'].foerst) s.send(part, kommando);
  s.send('TE', somSvar(s, FELLES['33.6.2'].krav));
  svarer(s, 'frist', { ...FELLES['33.6.2'].svar(s, false), mener_om_svaret: mener });
  const vist = await skjemaet(s);
  expect(vist.join()).toMatch(mener === 'mangler' ? /mangler/ : /kom for sent/);
});
