/**
 * Vedleggene lastet opp til et utkast i en sak som finnes (#3329): «Fjern» og «Forkast utkast»
 * sletter dem fra mellomlageret, bortsett fra når et annet utkast eller et brev har dem.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Spor } from '#kjerne/typer.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { LEGG_TIL } from '#lib/components/varden/tekster/index.ts';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();

async function vis(
  forloep: string,
  punkt: string,
  spor: Spor,
  /** Opplastingen og sendingen venter på disse. */
  ferdig: { lastetOpp?: Promise<unknown>; sendt?: Promise<unknown> } = {}
) {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, 'TE');
  const mellomlageret = new Map<string, string>();
  const slettVedlegg = vi.fn((async (sak, id) => {
    mellomlageret.delete(id);
    return demosak.slettVedlegg(sak, id, 'demo');
  }) as typeof demosak.slettVedlegg);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part: 'TE',
    hent: demosak.hent,
    send: async (...a) => {
      await ferdig.sendt;
      return demosak.send(...a);
    },
    lastOppVedlegg: async (sak, fil) => {
      await ferdig.lastetOpp;
      const lastet = await demosak.lastOppVedlegg(sak, fil, 'demo');
      mellomlageret.set(lastet.vedlegg_id, lastet.filnavn);
      return lastet;
    },
    slettVedlegg,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  await screen.findByRole('heading', { level: 1 });
  return { filene: () => [...mellomlageret.values()], slettVedlegg };
}

const trykk = async (navn: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole('button', { name: navn }))[0]!);
async function lastOpp(...navn: string[]) {
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: navn.map((n) => new File(['%PDF-1.4'], n, { type: 'application/pdf' })) },
  });
  // Filene lastes opp etter tur. Vent på filnavnene før det kostbare
  // oppslaget av knapper, så oppslaget ikke blokkerer neste opplasting.
  for (const n of navn) await screen.findByText(n);
  for (const n of navn) screen.getByRole('button', { name: `Fjern ${n}` });
}
async function forkast(knapp = 'Forkast utkast') {
  await trykk('Forkast utkast');
  await fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: knapp })
  );
}

describe.each<[string, Parameters<typeof vis>, string[], string[]?]>([
  ['innlegget', ['BF-01', 'te-har-mottatt-svaret', 'vederlag'], ['Send innlegg']],
  ['den første påberopelsen i saken', ['BF-01', 'start', 'forhold'], [], ['Oppdater påberopelse']],
])('vedleggene i %s (#3329)', (_, saken, veien, nyttUtkast = veien) => {
  it('«Fjern» sletter vedlegget, og «Forkast utkast» sletter resten', async () => {
    const { filene } = await vis(...saken);
    for (const navn of veien) await trykk(navn);
    await lastOpp('a.pdf', 'b.pdf');
    expect(filene()).toEqual(['a.pdf', 'b.pdf']);
    await trykk('Fjern a.pdf');
    await waitFor(() => expect(filene()).toEqual(['b.pdf']));
    await forkast();
    await waitFor(() => expect(filene()).toEqual([]));
    // Et nytt utkast av samme slag tar imot vedlegg.
    for (const navn of nyttUtkast) await trykk(navn);
    await lastOpp('c.pdf');
    expect(filene()).toEqual(['c.pdf']);
  });
});

describe('filene i dokumentet (#3329)', () => {
  async function aapneDokumentet() {
    const sak = await vis('BF-51', 'sporene-er-tomme', 'vederlag');
    await trykk(LEGG_TIL.tittel);
    return sak;
  }

  it('«Fjern» sletter vedlegget, og «Avbryt» sletter resten', async () => {
    const { filene } = await aapneDokumentet();
    await lastOpp('a.pdf', 'b.pdf');
    await trykk('Fjern a.pdf');
    await waitFor(() => expect(filene()).toEqual(['b.pdf']));
    await trykk(LEGG_TIL.avbryt);
    await waitFor(() => expect(filene()).toEqual([]));
  });
});

describe('en opplasting eller en sending som er i gang (#3329)', () => {
  const signal = () => {
    let slipp!: () => void;
    const ferdig = new Promise<void>((r) => (slipp = r));
    return { ferdig, slipp };
  };
  const velg = (navn: string) =>
    fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], navn, { type: 'application/pdf' })] },
    });
  const til = (navn: RegExp) => trykk(navn);

  it('filen kommer ikke i et nytt innlegg når innlegget er forkastet fra et annet spor', async () => {
    const { ferdig, slipp } = signal();
    const { filene, slettVedlegg } = await vis('BF-01', 'te-har-mottatt-svaret', 'vederlag', {
      lastetOpp: ferdig,
    });
    await trykk('Send innlegg');
    await velg('stor.pdf');
    await til(/Forholdet/);
    await trykk('Send innlegg');
    await forkast();
    await trykk('Send innlegg');
    slipp();
    await waitFor(() => expect(slettVedlegg).toHaveBeenCalledTimes(1));
    expect(filene()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Fjern stor.pdf' })).toBeNull();
  });

  it('vedlegget i påberopelsen står når et dokument blir lagt til før forholdet er valgt', async () => {
    const { ferdig, slipp } = signal();
    const { filene, slettVedlegg } = await vis('BF-01', 'start', 'forhold', { sendt: ferdig });
    await til(/^Vederlagsjustering/);
    await trykk(LEGG_TIL.tittel);
    await fireEvent.click(screen.getByRole('radio', { name: 'E-post' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Totalentreprenøren' }));
    await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
      target: { value: '2026-09-01' },
    });
    await lastOpp('eposten.pdf');
    await fireEvent.input(screen.getByRole('textbox', { name: /Kort beskrivelse/ }), {
      target: { value: 'E-posten.' },
    });
    await fireEvent.change(screen.getByRole('combobox', { name: LEGG_TIL.arten }), {
      target: { value: 'annet' },
    });
    await trykk('Legg til');
    await til(/Forholdet/);
    await trykk('Fortsett utkastet');
    await lastOpp('a.pdf');
    slipp();
    await screen.findByText(LEGG_TIL.lagtTil);
    await new Promise((r) => setTimeout(r));
    expect(slettVedlegg).not.toHaveBeenCalled();
    expect(filene()).toEqual(['eposten.pdf', 'a.pdf']);
  });
});
