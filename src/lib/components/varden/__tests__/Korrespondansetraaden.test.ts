/**
 * Korrespondansen lagt til i tråden (G-13 og G-12 i BF-49): kategorien, merket for skjemaet som
 * ikke er fylt ut, «Legg til på nytt» ved dokumentasjon fra egen side og henvisningene mellom
 * registreringen og den som retter den (U-10–U-12), i forløpet BF-49 i minnet.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import { finnForloep } from '#lib/kjernesak/demosak.ts';
import { LEGG_TIL } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

async function aapneSom(punkt: string, part: 'TE' | 'BH') {
  render(Demoforloep, { forloep: finnForloep('BF-49')!, punkt, onpunkt: () => {} });
  const panel = within(screen.getByRole('complementary', { name: 'Demo av brukerforløpet' }));
  await fireEvent.click(panel.getByRole('radio', { name: part }));
  await fireEvent.click(await screen.findByRole('button', { name: /^Vederlagsjustering/ }));
}

const raden = (tittel: string) =>
  screen.getByRole('heading', { level: 4, name: new RegExp(`^${tittel}`) }).closest('li')!;

describe('korrespondansen lagt til i tråden (BF-49)', () => {
  it('dokumentasjonen fra et skjema som ikke er fylt ut, har merket og «Legg til på nytt» for totalentreprenøren som la den til (U-11, U-12, variant E)', async () => {
    await aapneSom('skjemaet-er-ikke-fylt-ut', 'TE');
    const rad = within(raden('Krav om justerte enhetspriser for omleggingen'));
    expect(rad.getByText(LEGG_TIL.ikkeFyltUt)).toBeInTheDocument();
    expect(rad.getByText(LEGG_TIL.merke.dokumentasjon)).toBeInTheDocument();
    expect(rad.getByText(/^Brev fra totalentreprenøren, sendt 11\. oktober 2026/)).toBeTruthy();
    await fireEvent.click(rad.getByRole('button', { name: /^Legg til på nytt/ }));
    expect(screen.getByRole('heading', { name: LEGG_TIL.tittelPaaNytt })).toBeInTheDocument();
    expect(screen.getByLabelText('Datoen det ble sendt')).toHaveValue('2026-10-11');
    expect(screen.getByRole('radio', { name: 'Totalentreprenøren' })).toBeChecked();
  });

  it('kontrollsak: byggherren får ikke «Legg til på nytt» ved totalentreprenørens dokumentasjon (OV-U17, D-13)', async () => {
    await aapneSom('skjemaet-er-ikke-fylt-ut', 'BH');
    const rad = within(raden('Krav om justerte enhetspriser for omleggingen'));
    expect(rad.queryByRole('button', { name: /^Legg til på nytt/ })).toBeNull();
  });

  it('etter kravet lagt til på nytt viser tråden at registreringen er lagt til på nytt, uten merket og handlingen (U-11, U-12)', async () => {
    await aapneSom('kravet-retter-dokumentasjonen', 'TE');
    const rader = screen
      .getAllByRole('heading', { level: 4 })
      .map((h) => h.closest('li')!)
      .filter((li) => /Lagt til på nytt/.test(li.textContent ?? ''));
    const tekst = rader.map((li) => li.textContent).join('\n');
    expect(tekst).toMatch(/Den nye står i stedet for denne\./);
    expect(tekst).toMatch(/Lagt til på nytt i stedet for «Krav om justerte enhetspriser/);
    for (const li of rader) {
      expect(within(li).queryByText(LEGG_TIL.ikkeFyltUt)).toBeNull();
      expect(within(li).queryByRole('button', { name: /^Legg til på nytt/ })).toBeNull();
    }
    expect(
      within(rader.find((li) => /i stedet for/.test(li.textContent ?? ''))!).getByText(
        LEGG_TIL.merke.krav
      )
    ).toBeInTheDocument();
  });

  it('møtereferatet begge sider har lagt til, står én gang i tråden med datoen hver side oppga under siden og hvem som oppga at det er samme korrespondanse (U-10, OV-U132, OV-U134, variant H, designvalget i #2922)', async () => {
    await aapneSom('begge-har-lagt-til-referatet', 'TE');
    const rader = screen
      .getAllByRole('heading', { level: 4, name: /^Referat fra byggemøte 7/ })
      .map((h) => h.closest('li')!);
    expect(rader).toHaveLength(1);
    const rad = within(rader[0]!);
    expect(
      rad.getByText(
        'Møtereferat fra totalentreprenøren. Lagt til av begge sider, og totalentreprenøren har oppgitt at det er samme korrespondanse.'
      )
    ).toBeTruthy();
    const siden = (navn: string) =>
      [
        ...rad
          .getByText(navn, { selector: '.sidenavn' })
          .closest('.siden')!
          .querySelectorAll('.sidelinje'),
      ].map((p) => p.textContent);
    expect(siden('Totalentreprenøren')[0]).toBe('Sendt 29. september 2026');
    expect(siden('Byggherren')).toEqual(['Sendt 30. september 2026', 'Lagt til 1. oktober 2026']);
    expect(rad.queryByText(/ifølge/)).toBeNull();
  });

  it('møtereferatet begge sider har lagt til, viser vedleggene fra begge registreringene, under siden som la dem til (OV-U132, U-5 i BF-44, designvalget i #2922)', async () => {
    await aapneSom('begge-har-lagt-til-referatet', 'TE');
    const rad = within(raden('Referat fra byggemøte 7'));
    const te = rad.getByRole('list', { name: 'Vedlegg lagt til av totalentreprenøren' });
    const bh = rad.getByRole('list', { name: 'Vedlegg lagt til av byggherren' });
    expect(within(te).getAllByRole('listitem')).toHaveLength(1);
    expect(within(bh).getAllByRole('listitem')).toHaveLength(1);
    expect(te.textContent).not.toBe(bh.textContent);
  });

  it('kontrollsak: før totalentreprenøren la til møtereferatet, står byggherrens registrering for seg', async () => {
    await aapneSom('bh-har-svart-paa-kravet', 'TE');
    const rad = within(raden('Referat fra byggemøte 7'));
    expect(
      rad.getByText(
        /^Møtereferat fra totalentreprenøren, sendt 30\. september 2026\. Lagt til av byggherren/
      )
    ).toBeTruthy();
    expect(rad.queryByText(/Lagt til av begge sider/)).toBeNull();
    expect(rad.getByRole('list', { name: 'Vedlegg' })).toBeInTheDocument();
    expect(rad.queryByText('Byggherren', { selector: '.sidenavn' })).toBeNull();
  });

  it('byggherren får «Legg til på nytt» for sin registrering, som tråden viser i totalentreprenørens (OV-U133)', async () => {
    await aapneSom('begge-har-lagt-til-referatet', 'BH');
    const rad = within(raden('Referat fra byggemøte 7'));
    await fireEvent.click(rad.getByRole('button', { name: /^Legg til på nytt/ }));
    expect(screen.getByLabelText('Datoen det ble sendt')).toHaveValue('2026-09-30');
  });

  it('i skjemaet velger totalentreprenøren møtereferatet byggherren har lagt til; kontrollsak: med byggherren som avsender står det ikke blant valgene (OV-U131, U-10)', async () => {
    await aapneSom('bh-har-svart-paa-kravet', 'TE');
    await fireEvent.click(await screen.findByRole('button', { name: 'Legg til korrespondanse' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Totalentreprenøren' }));
    const gruppe = within(
      screen.getByRole('group', {
        name: new RegExp(`^${LEGG_TIL.samme('BH').replace('?', '\\?')}`),
      })
    );
    expect(
      gruppe.getByRole('radio', {
        name: /^Referat fra byggemøte 7.*Sendt 30\. september 2026 ifølge byggherren\.$/,
      })
    ).toBeInTheDocument();
    // Totalentreprenørens egen registrering står ikke blant valgene (OV-U130).
    expect(
      gruppe.queryByRole('radio', { name: /Krav om justerte enhetspriser for omleggingen/ })
    ).toBeNull();
    await fireEvent.click(screen.getByRole('radio', { name: 'Byggherren' }));
    expect(screen.queryByRole('radio', { name: /^Referat fra byggemøte 7/ })).toBeNull();
  });
});
