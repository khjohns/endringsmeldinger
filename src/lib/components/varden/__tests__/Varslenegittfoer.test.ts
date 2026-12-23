/** Varslene gitt før i kravet (U-8 og D-9–D-11 i BF-51, #3224). */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import { finnForloep, type Demosak } from '#lib/kjernesak/demosak.ts';

afterEach(cleanup);

const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
const skriv = (name: string, value: string) =>
  fireEvent.input(screen.getByLabelText(name, { exact: true }), { target: { value } });

async function aapne(spor: RegExp, krav: string) {
  let demosak: Demosak | null = null;
  render(Demoforloep, {
    forloep: finnForloep('BF-51')!,
    punkt: 'sporene-er-tomme',
    panel: false,
    onpunkt: () => {},
    onstart: (d: Demosak) => (demosak = d),
  });
  await fireEvent.click(await screen.findByRole('button', { name: spor }));
  await fireEvent.click(await screen.findByRole('button', { name: krav }));
  await screen.findByRole('form');
  return demosak!;
}

async function fyllUtDokumentet(dato = '2026-09-20') {
  await fireEvent.click(screen.getByRole('radio', { name: 'Møtereferat' }));
  await skriv('Datoen det ble sendt', dato);
  await skriv('Kort beskrivelse av varselet', 'Byggemøte 12');
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [new File(['x'], 'referat.pdf', { type: 'application/pdf' })] },
  });
  await waitFor(() => expect(screen.queryByText(/^Laster opp/)).toBeNull());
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

describe('varslene gitt før i kravet om vederlagsjustering (#3224)', () => {
  const MOETEREFERATET = 'Gitt i møtereferatet av 20. september 2026.';
  const ferdig = () => fireEvent.click(screen.getAllByRole('button', { name: 'Ferdig' }).at(-1)!);
  const raden = (navn: string) => {
    const varslene = within(screen.getByRole('region', { name: 'Varslene' }));
    return within(varslene.getByRole('heading', { name: navn }).closest('li')!);
  };
  const hovedvarselet = () => raden('Varsel om vederlagsjustering');
  const varseletForP1 = () => raden('Varsel før regningsarbeidet settes i gang');
  const gittFoer = (rad: ReturnType<typeof raden>) =>
    fireEvent.click(rad.getByRole('button', { name: 'Varselet er gitt før' }));

  async function kravMedRegningsarbeid() {
    const demosak = await aapne(/^Vederlagsjustering/, 'Send krav om vederlagsjustering');
    await skriv('Beskrivelse av posten', 'Graving ved kum 4');
    await fireEvent.click(screen.getByRole('radio', { name: /^Regningsarbeid/ }));
    await ferdig();
    return demosak;
  }
  const seBrevet = async () => {
    await fireEvent.click(knapp('Se brevet før sending'));
    return screen.findByRole('article', { name: /Krav om vederlagsjustering/ });
  };

  it('raden, dagene og tellingen for punkt 34.1.2 sier det samme som brevet når varselet for P1 er gitt før (VS-U98, D-10, #3232)', async () => {
    await kravMedRegningsarbeid();
    expect(hovedvarselet().getByText('Gis i dette brevet.')).toBeInTheDocument();
    expect(screen.getAllByText('2 varsler · 2 gis i dette brevet').length).toBeGreaterThan(0);
    await gittFoer(varseletForP1());
    await fyllUtDokumentet();
    await ferdig();

    const rad = hovedvarselet();
    expect(rad.getByText(MOETEREFERATET)).toBeInTheDocument();
    expect(
      rad.getByText('Varselet for P1 regnes også som varsel om vederlagsjustering.')
    ).toBeInTheDocument();
    expect(rad.queryByText('Gis i dette brevet.')).toBeNull();
    expect(rad.queryByText('Kravet kan tapes hvis varselet kommer for sent.')).toBeNull();
    expect(rad.getByText('Varslet').nextElementSibling).toHaveTextContent(
      /^20\.\s+september\s+2026$/
    );
    expect(rad.getByRole('button', { name: 'Varselet er gitt i et annet dokument' })).toBeVisible();
    expect(screen.getAllByText('2 varsler').length).toBeGreaterThan(0);

    expect((await seBrevet()).textContent).toMatch(
      /varslet i totalentreprenørens møtereferat av 20\.\s+september\s+2026 krav om justering av vederlaget/
    );
  });

  it('dokumentet oppgitt for punkt 34.1.2 og valgt for P1, registreres én gang i samme handling som kravet (VS-U34, D-9, D-11)', async () => {
    const demosak = await kravMedRegningsarbeid();
    await gittFoer(hovedvarselet());
    await fyllUtDokumentet();
    await ferdig();
    await gittFoer(varseletForP1());
    await fireEvent.click(
      screen.getByRole('radio', { name: 'Møtereferatet av 20. september 2026 (referat.pdf)' })
    );
    await ferdig();
    expect(varseletForP1().getByText(MOETEREFERATET)).toBeInTheDocument();
    const foer = demosak.journal().length;
    await seBrevet();
    expect(demosak.journal()).toHaveLength(foer);
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(knapp('Send til byggherren'));
    await screen.findByText('Brevet er sendt til byggherren.');
    const nye = demosak.journal().slice(foer);
    expect(nye).toHaveLength(2);
    const utsagn = nye[0]!.data.utsagn as { hjemmel: string }[];
    expect(utsagn.map((x) => x.hjemmel)).toEqual(['34.1.2', '34.4']);
  });

  it('raden for punkt 34.1.2 har den første datoen også mens samme fil er oppgitt med to datoer (VS-U98)', async () => {
    await kravMedRegningsarbeid();
    await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
    await gittFoer(varseletForP1());
    await fyllUtDokumentet('2026-09-21');
    await ferdig();
    const saerskilt = raden('Varsel om særskilt vederlagsjustering');
    await gittFoer(saerskilt);
    await fireEvent.click(screen.getByRole('radio', { name: 'I et annet dokument' }));
    await fyllUtDokumentet('2026-09-20');
    expect(hovedvarselet().getByText(MOETEREFERATET)).toBeInTheDocument();
    expect(hovedvarselet().queryByText('Gis i dette brevet.')).toBeNull();
  });

  it('samme fil oppgitt med to datoer stoppes ved dokumentet, der kjernen avviser det (VS-U51, D-11)', async () => {
    await kravMedRegningsarbeid();
    await gittFoer(hovedvarselet());
    await fyllUtDokumentet();
    await ferdig();
    await gittFoer(varseletForP1());
    await fireEvent.click(screen.getByRole('radio', { name: 'I et annet dokument' }));
    await fyllUtDokumentet('2026-09-21');
    const ulikt = /^Dokumentet er også oppgitt for varselet om vederlagsjustering, men/;
    expect(screen.queryByText(ulikt)).toBeNull();
    await ferdig();
    expect(varseletForP1().getByText(ulikt)).toBeInTheDocument();
    await fireEvent.click(knapp('Se brevet før sending'));
    expect(screen.queryByRole('article')).toBeNull();
    expect(
      screen.getByRole('link', {
        name: /^P1: Dokumentet er også oppgitt for varselet om vederlagsjustering, men/,
      })
    ).toBeInTheDocument();

    await skriv('Datoen det ble sendt', '2026-09-20');
    expect(screen.queryByText(ulikt)).toBeNull();
    await seBrevet();
  });
});
