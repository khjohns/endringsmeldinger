/** Varslene gitt før i kravet: lukke, endre og angre (U-8 i BF-51, #3224). */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import { finnForloep } from '#lib/kjernesak/demosak.ts';

afterEach(cleanup);

const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
const skriv = (name: string, value: string) =>
  fireEvent.input(screen.getByLabelText(name, { exact: true }), { target: { value } });

async function aapne(spor: RegExp, krav: string) {
  render(Demoforloep, {
    forloep: finnForloep('BF-51')!,
    punkt: 'sporene-er-tomme',
    panel: false,
    varsleneIKravet: true,
    onpunkt: () => {},
  });
  await fireEvent.click(await screen.findByRole('button', { name: spor }));
  await fireEvent.click(await screen.findByRole('button', { name: krav }));
  await screen.findByRole('form');
}

async function fyllUtDokumentet() {
  await fireEvent.click(screen.getByRole('radio', { name: 'Møtereferat' }));
  await skriv('Datoen det ble sendt', '2026-09-20');
  await skriv('Kort beskrivelse av varselet', 'Byggemøte 12');
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [new File(['x'], 'referat.pdf', { type: 'application/pdf' })] },
  });
  await screen.findByText('referat.pdf');
}

describe.each([
  ['vederlaget', /^Vederlagsjustering/, 'Send krav om vederlagsjustering'],
  ['fristen', /^Fristforlengelse/, 'Send krav om fristforlengelse'],
] as const)('varselet gitt før i kravet for %s (U-8 i BF-51)', (_, spor, krav) => {
  it('«Ferdig» sier ved feltet hva som mangler, og lukker raden med det som er registrert når alt er fylt ut', async () => {
    await aapne(spor, krav);
    await fireEvent.click(screen.getAllByRole('button', { name: 'Varselet er gitt før' })[0]!);
    const ferdig = () => screen.getAllByRole('button', { name: 'Ferdig' }).at(-1)!;
    expect(screen.queryByText('Oppgi datoen varselet ble sendt.')).toBeNull();
    await fireEvent.click(ferdig());
    expect(screen.getByText('Oppgi datoen varselet ble sendt.')).toBeInTheDocument();
    await fyllUtDokumentet();
    await fireEvent.click(ferdig());
    expect(screen.queryByRole('button', { name: 'Gi varselet i dette brevet' })).toBeNull();
    expect(screen.getByText('Gitt i møtereferatet av 20. september 2026.')).toBeInTheDocument();
    expect(screen.getByText('referat.pdf')).toBeInTheDocument();
    await fireEvent.click(knapp('Endre'));
    expect(screen.getByLabelText('Kort beskrivelse av varselet')).toHaveValue('Byggemøte 12');
  });

  it('«Gi varselet i dette brevet» angrer, og «Varselet er gitt før» viser det som var fylt ut', async () => {
    await aapne(spor, krav);
    await fireEvent.click(screen.getAllByRole('button', { name: 'Varselet er gitt før' })[0]!);
    await fyllUtDokumentet();
    await fireEvent.click(knapp('Gi varselet i dette brevet'));
    expect(screen.queryByText('referat.pdf')).toBeNull();
    expect(screen.queryByText('Gitt i møtereferatet av 20. september 2026.')).toBeNull();
    await fireEvent.click(screen.getAllByRole('button', { name: 'Varselet er gitt før' })[0]!);
    expect(screen.getByText('referat.pdf')).toBeInTheDocument();
    expect(screen.getByLabelText('Kort beskrivelse av varselet')).toHaveValue('Byggemøte 12');
  });
});
