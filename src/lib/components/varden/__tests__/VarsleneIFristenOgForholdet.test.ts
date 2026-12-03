/**
 * Varslene på sidene for fristen og forholdet: tidslinja «Varsler og datoer» under tråden, og
 * blokken «Varsler du kan sende» i fristen (#2601). Kildene er U-8 og U-9 i BF-52, med U-8 i BF-45
 * og U-1 i BF-51, svar B 03.12 i #2601 (GR-U11, GR-U31) og MM-U25 for blokken.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Part, Spor } from '#kjerne/typer.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

afterEach(cleanup);

async function vis(forloep: string, punkt: string, part: Part, spor: Spor) {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  await screen.findByRole('heading', { level: 1 });
}

const tidslinja = () => screen.getByRole('region', { name: 'Varsler og datoer' });
const linjene = () =>
  within(tidslinja())
    .getAllByRole('listitem')
    .map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
const blokken = () => screen.queryByRole('region', { name: 'Varsler du kan sende' });

describe('varslene på siden for fristen (U-8 i BF-52)', () => {
  it('tidslinja har varselet om fristforlengelse og akseptfristen, uten brevtitlene, og ingen blokk når kravet er sendt', async () => {
    await vis('BF-45', 'te-har-mottatt-svaret', 'TE', 'frist');
    expect(linjene()).toEqual([
      expect.stringMatching(/Varsel om fristforlengelse Sendt i brev 2$/),
      expect.stringMatching(/Akseptfrist for byggherrens svar Svaret i brev 4$/),
    ]);
    // D-3 i BF-20: et nytt varsel avvises etter kravet, så kjernen tilbyr det ikke (MM-U25).
    expect(blokken()).toBeNull();
  });

  it('byggherren ser tidslinja, ikke blokken', async () => {
    await vis('BF-45', 'bh-har-mottatt-kravet', 'BH', 'frist');
    expect(linjene()).toEqual([
      expect.stringMatching(/Varsel om fristforlengelse Sendt i brev 2$/),
    ]);
    expect(blokken()).toBeNull();
  });

  it('et varsel lagt til står med datoen etter rettingene, og kravet etter varselet er ikke varselet', async () => {
    await vis('BF-50', 'byggherren-kan-svare-paa-vederlagskravet', 'TE', 'frist');
    expect(linjene()).toEqual([
      expect.stringMatching(
        /^7\. oktober 2026 Varsel om fristforlengelse Lagt til som totalentreprenørens brev av 14\. oktober 2026$/
      ),
    ]);
  });

  it('i et tomt spor står varselet om fristforlengelse i blokken og ikke ved kravet, og ingen tidslinje (U-1 i BF-51)', async () => {
    await vis('BF-51', 'fristsporet-er-tomt', 'TE', 'frist');
    expect(screen.queryByRole('region', { name: 'Varsler og datoer' })).toBeNull();
    const b = within(blokken()!);
    expect(b.getAllByRole('listitem').map((li) => li.textContent!.trim())).toEqual([
      expect.stringMatching(/^Varsel om fristforlengelse pkt\.\u00a033\.4/),
    ]);
    expect(screen.getByRole('button', { name: 'Send krav om fristforlengelse' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Send varsel etter/ })).toBeNull();
    // U-4: lenken åpner skjemaet for varselet.
    await fireEvent.click(b.getByRole('button', { name: 'Send varsel om fristforlengelse' }));
    expect(await screen.findByRole('form')).toBeTruthy();
  });
});

describe('tidslinja på siden for forholdet (U-9 i BF-52)', () => {
  it('samler varslene og akseptfristene i sporene og datoen i påberopelsen, med kravet akseptfristen gjelder, uten blokk', async () => {
    await vis('BF-52', 'te-har-mottatt-svaret', 'TE', 'forhold');
    expect(linjene()).toEqual([
      expect.stringMatching(/Klar over forholdet Oppgitt av totalentreprenøren i brev 1$/),
      expect.stringMatching(/Varsel om vederlagsjustering Gitt med kravet i brev 2$/),
      expect.stringMatching(/Varsel om særskilt vederlagsjustering Gitt med kravet i brev 3$/),
      expect.stringMatching(
        /Akseptfrist for svaret på kravet om vederlagsjustering Svaret i brev 4$/
      ),
    ]);
    expect(blokken()).toBeNull();
  });

  it('har varselet om fristforlengelse, og ingen varsellinje for påberopelsen der punkt 32.2 ikke gjelder', async () => {
    await vis('BF-45', 'te-har-mottatt-svaret', 'TE', 'forhold');
    expect(linjene()).toEqual([
      expect.stringMatching(/Klar over forholdet Oppgitt av totalentreprenøren i brev 1$/),
      expect.stringMatching(/Varsel om fristforlengelse Sendt i brev 2$/),
      expect.stringMatching(
        /Akseptfrist for svaret på kravet om fristforlengelse Svaret i brev 4$/
      ),
    ]);
  });

  it('påberopelsen står som varsel om irregulær endring der punkt 32.2 gjelder (svar B, GR-U11, GR-U31)', async () => {
    await vis('BF-08', 'te-har-mottatt-svaret', 'BH', 'forhold');
    expect(linjene()).toEqual([
      expect.stringMatching(/Pålegget mottatt Oppgitt av totalentreprenøren i brev 1$/),
      expect.stringMatching(/Varsel om irregulær endring Gitt med påberopelsen i brev 1$/),
    ]);
    expect(blokken()).toBeNull();
  });

  it('varsler lagt til i flere spor står med datoene etter rettingene og arbeidet', async () => {
    await vis('BF-50', 'byggherren-kan-svare-paa-vederlagskravet', 'TE', 'forhold');
    expect(linjene()).toEqual([
      expect.stringMatching(/Pålegget mottatt Oppgitt av totalentreprenøren i brev 1$/),
      expect.stringMatching(/Varsel om irregulær endring Gitt med påberopelsen i brev 1$/),
      expect.stringMatching(/Varsel om fristforlengelse Lagt til som /),
      expect.stringMatching(/Varsel om særskilt vederlagsjustering Lagt til som /),
      expect.stringMatching(
        /Varsel om justering av enhetsprisene Justering av enhetspris for spunting /
      ),
      expect.stringMatching(
        /Varsel før regningsarbeidet settes i gang Regningsarbeid for omlegging /
      ),
      expect.stringMatching(/Varsel før regningsarbeidet settes i gang .* Gitt med kravet i /),
    ]);
  });
});
