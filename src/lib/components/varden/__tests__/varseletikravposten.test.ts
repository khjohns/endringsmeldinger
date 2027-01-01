/** Skjemaet spør om varselet bare for kravpostene byggherren må ta stilling for (VS-U184, VS-U167). */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import {
  type Data,
  fastSum,
  justert,
  PAABEROPELSE,
  sak,
  vederlagskrav,
  vederlagssvar,
} from '#kjerne/tester/brevsak.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Vederlagssvar from '../Vederlagssvar.svelte';
import { historikklinjene } from './svarhistorikken';

afterEach(cleanup);

const INGEN = 'Ingen innsigelse';
/** P1 krever justeringen, og P2 er en vanlig kravpost. */
const TILFELLENE = [
  {
    hjemmel: '34.1.3',
    poster: [
      { ...fastSum('Forstyrrelser', 40000), saerskilt: 'produktivitet' },
      fastSum('Betong', 100000),
    ],
    svaret: { aksepterer: true, vurdering: 'godkjent' },
    forSent: { saerskilt_varslet_i_tide: false, begrenset_beloep: 20000 },
    felt: 'saerskilt_varslet_i_tide',
  },
  {
    hjemmel: '34.3.3',
    poster: [justert('Graving'), { beskrivelse: 'Fylling', oppgjoersform: 'enhetspriser' }],
    svaret: { aksepterer: true },
    forSent: { varslet_i_tide: false, godtar_justering: true },
    felt: 'varslet_i_tide',
  },
] as const;

const spoersmaalet = (hjemmel: string) =>
  screen.queryByRole('group', {
    name: new RegExp(`^Har du en innsigelse mot varselet.*${hjemmel.replaceAll('.', '\\.')}`),
  });
const lenken = (hjemmel: string) =>
  screen.queryByRole('button', {
    name: new RegExp(
      `^Legg til innsigelse mot varselet etter punkt\\s${hjemmel.replaceAll('.', '\\.')}`
    ),
  });
const velg = async (gruppe: HTMLElement, svar: string | RegExp) =>
  fireEvent.click(within(gruppe).getByRole('radio', { name: svar }));
const godkjenn = async () => {
  await velg(
    screen.getByRole('group', { name: 'Oppgjørsform' }),
    /, (totalentreprenørens tilbud|krevd)/
  );
  const beloepet = screen.queryByRole('group', { name: /^Hvor mye av beløpet/ });
  if (beloepet) await velg(beloepet, 'Hele');
};

/** P1 er besvart uten innsigelse, og P2 er åpen. Byggherren har hatt innsigelsen mot P1 i svaret på forrige krav. */
async function skjemaet({ hjemmel, poster, svaret, forSent }: (typeof TILFELLENE)[number]) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([...poster] as Data[]));
  s.send('BH', {
    type: 'brev',
    svar: [vederlagssvar(s, { P1: { ...svaret, ...forSent }, P2: { ...svaret } })],
  });
  const foer = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
  s.send(
    'TE',
    vederlagskrav(
      poster.map((p, i) => ({
        ...p,
        id: foer[i]!.id,
        ...(foer[i]!.varsler && {
          varsler: foer[i]!.varsler!.map((v) => ({ hjemmel: v.hjemmel, varsel: v.id })),
        }),
      }))
    )
  );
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
  const sendt: TilBrevkontrollen[] = [];
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
  });
  expect(spoersmaalet(hjemmel)).not.toBeNull();
  await velg(spoersmaalet(hjemmel)!, INGEN);
  await godkjenn();
  await fireEvent.click(
    await screen.findByRole('button', { name: /^(Svar på|Endre svaret på|Endre) P2/ })
  );
  return {
    sendes: async () => {
      await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
      expect(sendt).toHaveLength(1);
      const { vurderinger } = (sendt[0]!.kommando as { svar: { vurderinger: Data }[] }).svar[0]!;
      return (vurderinger.kravposter as Data[])[1]!;
    },
  };
}

describe.each(TILFELLENE)('varselet etter punkt $hjemmel', (t) => {
  it('spørsmålet står ikke ved P2, og svaret kan sendes uten (VS-U184)', async () => {
    const f = await skjemaet(t);
    expect(spoersmaalet(t.hjemmel)).toBeNull();
    expect(lenken(t.hjemmel)).not.toBeNull();
    expect(historikklinjene()).toEqual([]);
    expect(screen.queryByText(/Vis til et tidligere brev/)).toBeNull();
    await godkjenn();
    expect((await f.sendes())[t.felt]).toBeUndefined();
  });

  it('byggherren kan legge til innsigelsen ved P2, og ser da de tidligere svarene (VS-U167, VS-U178)', async () => {
    const f = await skjemaet(t);
    expect(lenken(t.hjemmel)).not.toBeNull();
    await fireEvent.click(lenken(t.hjemmel)!);
    expect(historikklinjene()).toHaveLength(1);
    await velg(spoersmaalet(t.hjemmel)!, 'Varselet mangler');
    await godkjenn();
    const beloepet = screen.queryByRole('textbox', { name: /^Beløpet du godkjenner hvis/ });
    if (beloepet) await fireEvent.input(beloepet, { target: { value: '10 000' } });
    expect((await f.sendes())[t.felt]).toBe(false);
  });
});
