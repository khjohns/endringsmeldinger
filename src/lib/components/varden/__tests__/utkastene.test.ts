/** Et utkast som er sendt, er borte, også når svaret fra serveren ikke kom fram (resultat 4 i #3465). */
import { expect, it, vi } from 'vitest';
import type { Avsnitt, Journalrad } from '#kjerne/typer.ts';
import { medGrunnlag, medVederlag } from '#lib/kjernesak/__tests__/provejournal.ts';
import { erLagret as erLagretMed, sendtBrevet, valgeneI, type SendtBrev } from '../utkastene';
import { utkastvedlegg } from '../utkastvedlegg';

const siste = medVederlag.at(-1)!;
const x = { valg: { tekst: 'Riving', vedlegg: [] } as never };
const sendt = sendtBrevet(
  { valg: valgeneI(x), avsnitt: siste.data.brevtekst as Avsnitt[], kommando: { type: 'krav' } },
  medGrunnlag.at(-1)!.versjon
);
const erLagret = (brevet: SendtBrev, journal: Journalrad[]) => erLagretMed(x, brevet, journal);

it('utkastet er sendt når hendelsen rett etter har den samme teksten', () => {
  expect(erLagret(sendt, medVederlag)).toBe(true);
});

it('utkastet er sendt også når en opplasting feilet i skjemaet', () => {
  const valg = (feil: string[]) => ({ tekst: 'Riving', opplasting: { venter: [], feil } }) as never;
  const brevet = sendtBrevet(
    {
      valg: valgeneI({ valg: valg(['Filen er for stor.']) }),
      avsnitt: siste.data.brevtekst as Avsnitt[],
      kommando: { type: 'krav' },
    },
    medGrunnlag.at(-1)!.versjon
  );
  expect(erLagretMed({ valg: valg([]) }, brevet, medVederlag)).toBe(true);
});

it('utkastet er sendt når et varsel gitt før er registrert i raden foran brevet (VS-U53)', () => {
  const dokumentet = { ...siste, data: { dokumentasjon: [{ vedlegg_id: 'v-1' }] } };
  const kravet = { ...siste, versjon: siste.versjon + 1 };
  const brevet = { ...sendt, vedlegg: ['v-1'] };
  const journalen = [...medGrunnlag, dokumentet, kravet] as Journalrad[];
  expect(erLagret(brevet, journalen)).toBe(true);
});

it('utkastet står når en kollega har sendt et brev med den samme teksten og et annet vedlegg', () => {
  const kollegaens = { ...siste, data: { ...siste.data, dokumentasjon: [{ vedlegg_id: 'v-2' }] } };
  const mitt = { ...sendt, vedlegg: ['v-1'] };
  expect(erLagret(mitt, [...medGrunnlag, kollegaens] as Journalrad[])).toBe(false);
});

it.each([
  ['ingen hendelse er kommet til', sendt, medGrunnlag],
  [
    'en kollega har sendt et brev med en annen tekst fra parten',
    sendtBrevet(
      {
        valg: valgeneI(x),
        avsnitt: (siste.data.brevtekst as Avsnitt[]).map((a) => ({
          ...a,
          utdypning: 'Min tekst.',
        })),
        kommando: { type: 'krav' },
      },
      medGrunnlag.at(-1)!.versjon
    ),
    medVederlag,
  ],
  ['brevet ble sendt mot en annen versjon', { ...sendt, versjon: 0 }, medVederlag],
  ['parten har endret utkastet etterpå', { ...sendt, valg: 'noe annet' }, medVederlag],
])('utkastet står når %s', (_naar, brevet, journal) => {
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
