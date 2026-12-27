/**
 * Varslene på siden for vederlaget: tidslinja «Varsler og datoer» under tråden og blokken
 * «Varsler du kan sende» (BF-52, #2599). Kildene er U-1–U-7 i BF-52, med D-1, D-4 og D-5 og
 * vedtakene i kontrollene i forløpet (OV-U5, OV-U135, VS-U48, MM-U25).
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Part } from '#kjerne/typer.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

afterEach(cleanup);

async function vis(punkt: string, part: Part, forloep = 'BF-52') {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'vederlag' });
  await screen.findByRole('heading', { level: 1 });
}

const tidslinja = () => screen.getByRole('region', { name: 'Varsler og datoer' });
const linjene = () =>
  within(tidslinja())
    .getAllByRole('listitem')
    .map((li) => li.textContent!.replace(/\s+/g, ' ').trim());

describe('varslene på siden for vederlaget (BF-52)', () => {
  it('tidslinja har varslene gitt med kravene og akseptfristen, uten brevtitlene, og blokken har varslene TE kan sende (steg 1, U-1–U-4)', async () => {
    await vis('te-har-mottatt-svaret', 'TE');
    expect(linjene()).toEqual([
      expect.stringMatching(/Varsel om vederlagsjustering Gitt med kravet i brev 2$/),
      expect.stringMatching(
        /Varsel om særskilt vederlagsjustering Den særskilte kravposten i bevis-saken Gitt med kravet i brev 3$/
      ),
      expect.stringMatching(/Akseptfrist for byggherrens svar Svaret i brev 4$/),
    ]);
    expect(within(tidslinja()).getByText('Fristene i kontrakten')).toBeTruthy();
    const blokken = within(screen.getByRole('region', { name: 'Varsler du kan sende' }));
    expect(blokken.getAllByRole('listitem').map((li) => li.textContent!.trim())).toEqual([
      // Et nytt varsel kan sendes også etter kravet (VS-U163 punkt 1, VS-U164).
      expect.stringMatching(/^Varsel om vederlagsjustering pkt\.\u00a034\.1\.2/),
      expect.stringMatching(/^Varsel om særskilt vederlagsjustering pkt\.\u00a034\.1\.3/),
      expect.stringMatching(/^Varsel om justering av enhetsprisene pkt\.\u00a034\.3\.3/),
      expect.stringMatching(/^Varsel før regningsarbeidet settes i gang pkt\.\u00a034\.4/),
    ]);
    expect(screen.queryByRole('button', { name: /^Send varsel etter/ })).toBeNull();
  });

  it('lenken i blokken åpner skjemaet for varselet med navnet, og lenken i tidslinja viser brevet (U-3, U-4)', async () => {
    await vis('te-har-mottatt-svaret', 'TE');
    await fireEvent.click(within(tidslinja()).getByRole('button', { name: 'brev 3' }));
    await fireEvent.click(
      screen.getByRole('button', { name: 'Send varsel om justering av enhetsprisene' })
    );
    expect(await screen.findByText('Varsel om justering av enhetsprisene')).toBeTruthy();
  });

  it('byggherren ser tidslinja, ikke blokken (steg 4, U-5)', async () => {
    await vis('te-har-mottatt-svaret', 'BH');
    expect(linjene()).toHaveLength(3);
    expect(screen.queryByRole('region', { name: 'Varsler du kan sende' })).toBeNull();
  });

  it('et varsel sendt fra blokken står i tidslinja med brevet og arbeidet, og kan sendes igjen (steg 2, U-3, VS-U48)', async () => {
    await vis('te-har-sendt-varselet', 'TE');
    expect(linjene()).toContainEqual(
      expect.stringMatching(
        /Varsel om justering av enhetsprisene Peling i akse C–F Sendt i brev 5$/
      )
    );
    const blokken = within(screen.getByRole('region', { name: 'Varsler du kan sende' }));
    expect(
      blokken.getByRole('button', { name: 'Send varsel om justering av enhetsprisene' })
    ).toBeTruthy();
  });

  it('linja ved varselet i kravet sier hvilke utgifter datoen gjelder (steg 5, U-7)', async () => {
    await vis('te-har-mottatt-svaret', 'TE');
    expect(
      screen.getByText(
        'Totalentreprenøren har ikke oppgitt når utgiftene ved nedsatt produktivitet eller forstyrrelser på annet arbeid ble kjent.'
      )
    ).toBeTruthy();
  });
});

it('hver lenke som retter datoen for et varsel, sier hvilket varsel den gjelder, når ett dokument har to (BF-48C, VS-U146 punkt 8 og 11)', async () => {
  await vis('bh-har-svart-paa-kravet', 'TE', 'BF-48C');
  const navnene = screen
    .getAllByRole('button', { name: /^Rett datoen for varselet/ })
    .map((k) => k.textContent!.replace(/\s+/g, ' ').trim());
  expect(navnene).toHaveLength(2);
  expect(navnene).toContainEqual(expect.stringMatching(/etter punkt 34\.1\.2/));
  expect(navnene).toContainEqual(expect.stringMatching(/etter punkt 34\.1\.3/));
});
