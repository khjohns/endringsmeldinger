/**
 * Korrespondansen lagt til i tråden (G-13 og G-12 i BF-49): den lukkede raden med kategorien,
 * merket for skjemaet som ikke er fylt ut og avvikene, og registreringene i høyre kolonne med
 * «Rett registreringen» ved egen registrering (U-10–U-12 og U-16), i forløpet BF-49 i minnet.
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

/** Teksten med vanlige mellomrom, så forventningen ikke avhenger av de harde. */
const tekst = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const linjene = (rad: Element) => [...rad.querySelectorAll('.om')].map(tekst);

/** Åpner registreringene i høyre kolonne med tittelen i raden (U-16). */
async function aapne(tittel: string) {
  await fireEvent.click(
    within(raden(tittel)).getByRole('button', { name: new RegExp(`^${tittel}`) })
  );
  return within(screen.getByRole('region', { name: `Registreringene av ${tittel}` }));
}

describe('korrespondansen lagt til i tråden (BF-49)', () => {
  it('dokumentasjonen fra et skjema som ikke er fylt ut, har merket i raden, og «Rett registreringen» står ved egen registrering i høyre kolonne (U-11, U-12, U-16, variant E)', async () => {
    await aapneSom('skjemaet-er-ikke-fylt-ut', 'TE');
    const tittel = 'Krav om justerte enhetspriser for omleggingen';
    const rad = raden(tittel);
    expect(linjene(rad)[0]).toBe(
      `Dokumentasjon · brev fra totalentreprenøren, sendt 11. oktober 2026 per post · 1 vedlegg ${LEGG_TIL.ikkeFyltUt}`
    );
    // U-16: raden har ingen rettelenker.
    expect(within(rad).queryByRole('button', { name: /^Rett/ })).toBeNull();
    const ark = await aapne(tittel);
    await fireEvent.click(ark.getByRole('button', { name: `Rett registreringen: ${tittel}` }));
    expect(screen.getByRole('heading', { name: LEGG_TIL.tittelPaaNytt })).toBeInTheDocument();
    expect(screen.getByLabelText('Datoen det ble sendt')).toHaveValue('2026-10-11');
    expect(screen.getByRole('radio', { name: 'Totalentreprenøren' })).toBeChecked();
  });

  it('kontrollsak: byggherren får ikke «Rett registreringen» ved totalentreprenørens dokumentasjon (OV-U17, D-13)', async () => {
    await aapneSom('skjemaet-er-ikke-fylt-ut', 'BH');
    const ark = await aapne('Krav om justerte enhetspriser for omleggingen');
    expect(ark.getByText('Lagt til av totalentreprenøren.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Rett registreringen/ })).toBeNull();
  });

  it('etter kravet lagt til på nytt sier raden hvilken registrering den retter, og den gamle at den er erstattet, uten merket (U-11, U-12, U-16)', async () => {
    await aapneSom('kravet-retter-dokumentasjonen', 'TE');
    const ny = raden('Brevet ble sendt utenfor løsningen');
    const gammel = raden('Krav om justerte enhetspriser for omleggingen');
    expect(linjene(ny)).toContain('Retter registreringen fra 12. okt. 2026');
    expect(linjene(ny)[0]).toMatch(/^Krav · brev fra totalentreprenøren/);
    expect(linjene(gammel)).toContain('Erstattet av registreringen fra 12. okt. 2026');
    for (const li of [ny, gammel]) expect(within(li).queryByText(LEGG_TIL.ikkeFyltUt)).toBeNull();
    // Den erstattede kan ikke rettes på nytt (OV-U17).
    await aapne('Krav om justerte enhetspriser for omleggingen');
    expect(screen.queryByRole('button', { name: /^Rett registreringen/ })).toBeNull();
  });

  it('møtereferatet begge sider har lagt til, er én lukket rad med delt ring, «av begge sider» og begge sendedatoene med siden som oppga dem (U-16, OV-U132, variant H)', async () => {
    await aapneSom('begge-har-lagt-til-referatet', 'TE');
    const rader = screen
      .getAllByRole('heading', { level: 4, name: /^Referat fra byggemøte 7/ })
      .map((h) => h.closest('li')!);
    expect(rader).toHaveLength(1);
    const rad = rader[0]!;
    expect(rad.querySelector('.part')).toHaveClass('begge');
    expect(tekst(rad.querySelector('.dato'))).toBe('Lagt til 1.–12. okt. 2026 · av begge sider');
    expect(linjene(rad)).toEqual([
      'Dokumentasjon · møtereferat fra totalentreprenøren · 2 vedlegg',
      'Sendt 29. september 2026 ifølge totalentreprenøren, 30. september 2026 ifølge byggherren',
    ]);
    expect(rad.querySelector('.filer')).toBeNull();
  });

  it('høyre kolonne har «Sendt» med én rad per registrering, vedleggene per registrering og hvem som oppga at det er samme korrespondanse (U-16, OV-U134)', async () => {
    await aapneSom('begge-har-lagt-til-referatet', 'TE');
    const ark = await aapne('Referat fra byggemøte 7');
    expect(
      ark.getByText(
        'Lagt til av begge sider. Totalentreprenøren har oppgitt at det er samme korrespondanse.'
      )
    ).toBeInTheDocument();
    expect(ark.getByText('Registrert')).toBeInTheDocument();
    expect(ark.getAllByRole('term').map(tekst)).toEqual(['Totalentreprenøren', 'Byggherren']);
    expect(ark.getAllByRole('definition').map(tekst)).toEqual([
      '29. september 2026',
      '30. september 2026',
    ]);
    expect(
      within(
        ark.getByRole('list', { name: 'Vedlegg lagt til av totalentreprenøren' })
      ).getAllByRole('listitem')
    ).toHaveLength(1);
    expect(
      within(ark.getByRole('list', { name: 'Vedlegg lagt til av byggherren' })).getAllByRole(
        'listitem'
      )
    ).toHaveLength(1);
    // Arkhodet teller alle oppføringene i tråden som vises.
    expect(
      screen.getByRole('heading', { level: 2, name: /^Lagt til korrespondanse · \d+ av \d+$/ })
    ).toBeInTheDocument();
  });

  it('kontrollsak: før totalentreprenøren la til møtereferatet, har raden byggherrens ring, «av byggherren» og sendedatoen i linja under tittelen', async () => {
    await aapneSom('bh-har-svart-paa-kravet', 'TE');
    const rad = raden('Referat fra byggemøte 7');
    // Ringen viser siden som la til, og avsenderen står i linja (oppdragsgiver 13.12 i #2931).
    expect(rad.querySelector('.part')).toHaveTextContent('BH');
    expect(rad.querySelector('.part')).not.toHaveClass('begge');
    expect(tekst(rad.querySelector('.dato'))).toBe('Lagt til 1. okt. 2026 · av byggherren');
    expect(linjene(rad)).toEqual([
      'Dokumentasjon · møtereferat fra totalentreprenøren, sendt 30. september 2026 · 1 vedlegg',
    ]);
  });

  it('byggherren får «Rett registreringen» ved sin registrering, som tråden viser i totalentreprenørens (OV-U133)', async () => {
    await aapneSom('begge-har-lagt-til-referatet', 'BH');
    const ark = await aapne('Referat fra byggemøte 7');
    const knappene = ark.getAllByRole('button', { name: /^Rett registreringen/ });
    expect(knappene).toHaveLength(1);
    expect(knappene[0]!.closest('[data-registrering]')).toHaveTextContent(/^Byggherren/);
    await fireEvent.click(knappene[0]!);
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
