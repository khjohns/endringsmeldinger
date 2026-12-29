/** BF-20 og #3465. Rettet dokument før det første kravet sendes (OV-U150 nr. 2, VS-U146 nr. 10, VS-U163 nr. 2). */
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import type { Journalrad } from '#kjerne/typer.ts';
import { SAK, medGrunnlag, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Fristkrav from '../Fristkrav.svelte';
import { startvalg, type Fristkravvalg } from '../fristkrav';
import { merkInnlogget, merkUtlogget, utkastlager } from '../lagredeutkast';
import type { UtkastAv } from '../utkastene';
import { dokumentkommandoen, nyttPunkt, utfyltFra } from '../korrespondansen';
import { FILEN, medEposten } from './dokumentsak';
import { saken } from './skjemasak';
import { reaktiv } from './reaktiv.svelte';

const lager = () => utkastlager<UtkastAv<'fristkrav'>>('te', 'p-1', SAK, 'TE')!;
const punkt = { avsender: 'TE', art: 'varsel', hjemmel: '33.4', spor: 'frist' } as const;
const selv = /Gi et nytt varsel i dette brevet/;
const dato = 'Datoen varselet ble sendt';
const skriv = (felt: HTMLElement, value: string) => fireEvent.input(felt, { target: { value } });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-16T18:00:00Z'));
  merkInnlogget('te');
});
afterEach(() => {
  cleanup();
  const l = lager();
  l.les();
  l.fjern('krav');
  merkUtlogget();
  vi.useRealTimers();
});

async function aapne(journal: Journalrad[], utkast?: Fristkravvalg) {
  const kjernesak = await saken(journal, 'TE');
  const u = kjernesak.utledning!;
  expect(u.forstaatt).toBe(true);
  const valg = reaktiv(utkast ?? startvalg(u));
  const vist: TilBrevkontrollen[] = [];
  render(Fristkrav, {
    kjernesak,
    u,
    valg,
    onforkast: () => {},
    onbrevkontroll: (k: TilBrevkontrollen) => vist.push(k),
  });
  const seBrevet = async () => {
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(vist).toHaveLength(1);
    const { kommando, avsnitt } = vist[0]!;
    const tekst = avsnitt
      .map((a) => a.laast)
      .join('\n')
      .replaceAll('\u00a0', ' ');
    expect(tekst).toContain('20 dager');
    const rad = skrevet(journal, 'TE', kommando).at(-1)!;
    const [krav] = rad.data.krav as { id: string; viser_til: { id: string }[] }[];
    return { tekst, kommando, krav };
  };
  return { u, valg, seBrevet };
}

async function lagret(egenDato = false) {
  const journal = medEposten(medGrunnlag, 'TE', [punkt]);
  const { u, valg } = await aapne(journal);
  await skriv(screen.getByLabelText('Navnet i kontrakten'), 'Sluttfristen');
  await skriv(screen.getByLabelText('Antall dager du krever'), '20');
  await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Pelingen tar 20 dager.');
  await fireEvent.click(screen.getByLabelText(/e-post.*5\. oktober 2026/i));
  expect(screen.getByLabelText(dato)).toHaveValue('2026-10-05');
  if (egenDato) await skriv(screen.getByLabelText(dato), '2026-10-04');
  await fireEvent.click(screen.getByLabelText(selv));
  expect(screen.getByLabelText(selv)).toBeChecked();
  lager().lagre([{ id: 'krav', art: 'fristkrav', spor: 'frist', gjelder: '', valg }]);
  cleanup();
  const d = u.dokumentene[0];
  const rett = (behold: boolean) => {
    const v = utfyltFra(d, undefined);
    v.korrespondanse.dato = '2026-10-06';
    if (!behold) v.punkter = [{ ...nyttPunkt('frist'), ...punkt }];
    return skrevet(journal, 'TE', dokumentkommandoen(v), new Map([[FILEN.vedlegg_id, FILEN]]));
  };
  const last = async (ny: Journalrad[]) => {
    const [lest] = lager().les();
    if (!lest?.forstaatt || !lest.utkast.valg) expect.fail('Utkastet kunne ikke leses');
    expect(lest.utkast.valg.dokumentvarsler).toHaveProperty(d.innhold[0].varsel_id!);
    return aapne(ny, lest.utkast.valg);
  };
  return { d, journal, rett, last };
}

describe('BF-20. Varslene i et lagret utkast på 20 dager', () => {
  it.each([
    { egenDato: false, forventet: '2026-10-06', dag: 6 },
    { egenDato: true, forventet: '2026-10-04', dag: 4 },
  ])(
    'samme varselpunkt etter retting. Datoen i kravet er $forventet',
    async ({ egenDato, forventet, dag }) => {
      const { d, rett, last } = await lagret(egenDato);
      const journal = rett(true);
      const { u, seBrevet } = await last(journal);
      const d2 = u.dokumentene.find((x) => x.id === journal.at(-1)!.event_id)!;
      const { id, varsel_id: varsel } = d.innhold[0];
      expect(d2.id).not.toBe(d.id);
      expect(d2.innhold[0]).toMatchObject({ id, varsel_id: varsel });
      expect(screen.getByLabelText(/e-post.*6\. oktober 2026/i)).toBeChecked();
      expect.soft(screen.getByLabelText(dato)).toHaveValue(forventet);
      expect(screen.getByLabelText(selv)).toBeChecked();
      const { kommando, tekst, krav } = await seBrevet();
      expect.soft(kommando).toMatchObject({
        innhold: { viser_til: [{ dokument: d2.id, varsel, dato: forventet }, { kravet: true }] },
      });
      expect.soft(tekst).toContain(` ${dag}. oktober 2026`);
      expect(krav.viser_til).toMatchObject([
        { id: varsel, henvisning: { dokument: d2.id, dato: forventet } },
        { id: krav.id },
      ]);
    }
  );

  it('et fjernet dokument gir samme varsel som et utkast uten andre kilder', async () => {
    const { journal, last, d } = await lagret();
    const { seBrevet } = await last(skrevet(journal, 'TE', { type: 'ikke_i_saken', retter: d.id }));
    expect(screen.queryByLabelText(selv)).toBeNull();
    const { tekst, krav } = await seBrevet();
    expect(tekst).toContain('varsler krav om fristforlengelse');
    expect(krav.viser_til).toMatchObject([{ id: krav.id }]);
  });

  it('nytt dokumentpunkt er ikke valgt. Når TE velger det, kan de se og fjerne sitt valg av nytt varsel', async () => {
    const { d, rett, last } = await lagret();
    const journal = rett(false);
    const { u, seBrevet } = await last(journal);
    const d2 = u.dokumentene.find((x) => x.id === journal.at(-1)!.event_id)!;
    const { id, varsel_id: varsel } = d2.innhold[0];
    expect(id).not.toBe(d.innhold[0].id);
    expect(varsel).not.toBe(d.innhold[0].varsel_id);
    expect(screen.queryByLabelText(selv)).toBeNull();
    const nytt = screen.getByLabelText(/e-post.*6\. oktober 2026/i);
    expect(nytt).not.toBeChecked();
    await fireEvent.click(nytt);
    const valget = screen.getByLabelText<HTMLInputElement>(selv);
    expect(valget).toBeVisible();
    expect(valget).toBeChecked();
    await fireEvent.click(valget);
    expect(valget).not.toBeChecked();
    const { tekst, krav } = await seBrevet();
    expect(tekst).not.toContain('varsler krav om fristforlengelse');
    expect(krav.viser_til.map((v) => v.id)).toEqual([varsel]);
  });
});

it('A3. TE velger punkt 2 etter 34.1.2 og beholder kilden i utkast, retting og revisjon', async () => {
  const p = { ...punkt, hjemmel: '34.1.2', spor: 'vederlag' } as const;
  const journal = medEposten(medGrunnlag, 'BH', [p, p]);
  const { u, valg } = await aapne(journal);
  const d = u.dokumentene[0]!;
  const kilde = d.innhold[1]!.varsel_id!;
  const foerste = () => screen.getByRole('checkbox', { name: /punkt\s1 i .*e-post/i });
  const andre = () => screen.getByRole('checkbox', { name: /punkt\s2 i .*e-post/i });
  expect(foerste()).not.toBeChecked();
  expect(andre()).not.toBeChecked();
  expect(andre()).toHaveAccessibleName(/Varsel om vederlagsjustering/);
  await skriv(screen.getByLabelText('Navnet i kontrakten'), 'Sluttfristen');
  await skriv(screen.getByLabelText('Antall dager du krever'), '20');
  await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Pelingen tar 20 dager.');
  await fireEvent.click(andre());
  expect(screen.getByLabelText(dato)).toHaveAccessibleDescription(/punkt\s2 i/i);
  await skriv(screen.getByLabelText(dato), '2026-10-04');
  lager().lagre([{ id: 'krav', art: 'fristkrav', spor: 'frist', gjelder: '', valg }]);
  cleanup();
  const [lest] = lager().les();
  if (!lest?.forstaatt || !lest.utkast.valg) expect.fail('Utkastet kunne ikke leses');
  expect(lest.utkast.valg.dokumentvarsler).toEqual({ [kilde]: '2026-10-04' });
  const lastet = await aapne(journal, lest.utkast.valg);
  expect(foerste()).not.toBeChecked();
  expect(andre()).toBeChecked();
  expect(screen.getByLabelText(dato)).toHaveValue('2026-10-04');
  expect(screen.getByText(/Gitt i punkt\s2 i .*4\. oktober/)).toBeVisible();
  const { kommando, tekst } = await lastet.seBrevet();
  expect(tekst).toContain('punkt 2 i totalentreprenørens e-post av 4. oktober 2026');
  expect(tekst).not.toContain('punkt 1 i ');
  const sendt = skrevet(journal, 'TE', kommando);
  const [krav] = sendt.at(-1)!.data.krav as { viser_til: { id: string }[] }[];
  const id = krav!.viser_til[0]!.id;
  expect(id).not.toBe(kilde);
  const rettet = skrevet(sendt, 'TE', {
    type: 'retting_av_varseldato',
    varsel: id,
    til: '2026-10-03',
  });
  cleanup();
  const neste = await aapne(rettet);
  expect(foerste()).not.toBeChecked();
  expect(andre()).toBeChecked();
  expect(andre()).toHaveAccessibleName(/3\. oktober 2026/);
  expect(screen.queryByLabelText(dato)).toBeNull();
  await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Fortsatt 20 dager.');
  const revisjon = await neste.seBrevet();
  expect(revisjon.kommando).toMatchObject({
    innhold: { viser_til: [{ dokument: d.id, varsel: kilde, dato: '2026-10-03' }] },
  });
  expect(revisjon.krav.viser_til).toEqual([
    { id, hjemmel: '33.4', henvisning: { dokument: d.id, element: kilde, dato: '2026-10-03' } },
  ]);
  expect(revisjon.tekst).toContain('punkt 2 i totalentreprenørens e-post av 3. oktober 2026');
});
