/** Utkastene som er lagret i nettleseren (#3465). */
import { expect, it, vi } from 'vitest';
import { valgeneI, valgeneSomKanVaereLagret } from '../utkastene';
import { utkastvedlegg } from '../utkastvedlegg';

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

it('et varsel om fristforlengelse som kan være lagret, har ikke med fristene i utkastet', () => {
  const sending = (type: string, dager: string) => ({
    forsoek: { kommando: { type } },
    valg: JSON.stringify({ frister: [{ dager }] }),
  });
  const x = {
    art: 'fristkrav',
    sendes: [sending('krav', '10'), sending('send_varsel', '12'), sending('krav', '14')],
  } as never;
  expect(valgeneSomKanVaereLagret<'fristkrav'>(x)).toEqual([
    { frister: [{ dager: '14' }] },
    { frister: [{ dager: '10' }] },
  ]);
});

it('en feilet opplasting er ikke noe parten har endret i utkastet', () => {
  const valg = (mer: object) => ({ valg: { forbehold: 'Vi tar forbehold.', ...mer } as never });
  const sendt = valgeneI(valg({ opplasting: { venter: [], feil: ['For stor.'] } }));
  expect(valgeneI(valg({}))).toBe(sendt);
  expect(valgeneI(valg({ forbehold: '' }))).not.toBe(sendt);
});
