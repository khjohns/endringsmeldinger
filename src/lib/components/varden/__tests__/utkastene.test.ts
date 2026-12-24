/** Et utkast som er sendt, er borte, også når svaret fra serveren ikke kom fram (resultat 4 i #3465). */
import { expect, it, vi } from 'vitest';
import type { Avsnitt } from '#kjerne/typer.ts';
import { medGrunnlag, medVederlag } from '#lib/kjernesak/__tests__/provejournal.ts';
import { erLagret } from '../utkastene';
import { utkastvedlegg } from '../utkastvedlegg';

const siste = medVederlag.at(-1)!;
const sendt = {
  versjon: medGrunnlag.at(-1)!.versjon,
  tekst: (siste.data.brevtekst as Avsnitt[]).map((a) => a.laast),
  type: 'krav',
};

it('brevet er lagret når hendelsen rett etter har den samme teksten', () => {
  expect(erLagret(sendt, medVederlag)).toBe(true);
});

it.each([
  ['ingen hendelse er kommet til', sendt, medGrunnlag],
  ['hendelsen har en annen tekst', { ...sendt, tekst: ['Et annet brev.'] }, medVederlag],
  ['brevet ble sendt mot en annen versjon', { ...sendt, versjon: 0 }, medVederlag],
])('brevet er ikke lagret når %s', (_naar, brevet, journal) => {
  expect(erLagret(brevet, journal)).toBe(false);
});

it('vedlegget i et lagret utkast slettes med utkastet, men ikke når et annet utkast har det', async () => {
  const slettVedlegg = vi.fn().mockResolvedValue(undefined);
  const utkast = (id: string, ...vedlegg: string[]) => ({
    id,
    valg: { vedlegg: vedlegg.map((vedlegg_id) => ({ vedlegg_id })) },
  });
  const en = utkast('1', 'v-1', 'v-2');
  let utkastene = [en, utkast('2', 'v-2')];
  const v = utkastvedlegg({ lastOppVedlegg: vi.fn(), slettVedlegg }, () => utkastene);
  for (const x of utkastene) v.gjenoppta(x);
  utkastene = utkastene.slice(1);
  v.forkast(en.id);
  await vi.waitFor(() => expect(slettVedlegg).toHaveBeenCalled());
  expect(slettVedlegg.mock.calls).toEqual([['v-1']]);
});
