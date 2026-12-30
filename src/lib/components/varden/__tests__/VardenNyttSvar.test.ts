/**
 * Byggherrens nye svar i Varden (#2014, HF-U29, T-2–T-4 i BF-08). Skjemaet åpner med det forrige
 * svaret utfylt. Linja om at det forrige svaret står som det ble sendt (U-13), er tatt bort fra
 * hodet (oppdragsgiver 17.12 i #3064).
 */
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import type { Part, Spor } from '#kjerne/typer.ts';
import { kommandoFor } from '#kjerne/tester/klient.ts';
import { registrerOppsett, sendBrevet } from './vardenOppsett.ts';

registrerOppsett();

async function aapneSaken(forloep: string, punkt: string, part: Part, spor: Spor) {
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
  return { demosak, kjernesak };
}

describe('byggherrens nye svar på forholdet (#2014)', () => {
  it('«Send nytt svar» åpner skjemaet med det forrige svaret utfylt, uten linja om at brev 2 står (T-2 i BF-08, HF-U29 punkt 1–2, oppdragsgiver 17.12 i #3064)', async () => {
    const { kjernesak } = await aapneSaken('BF-04', 'forholdet-er-avslaatt', 'BH', 'forhold');
    expect(kjernesak.handlinger).toContain('revidere:forhold');
    await fireEvent.click(screen.getByRole('button', { name: /^Send nytt svar/ }));
    expect(
      await screen.findByRole('button', { name: 'Se brevet før sending' })
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Avslår' })).toBeChecked();
    expect(screen.queryByText(/^Det forrige svaret/)).toBeNull();
    expect(screen.queryByText(/ikke tilgjengelig ennå/)).toBeNull();

    // Byggherren snur standpunktet (F-8), og svaret sendes som et nytt svar på brev 2.
    const forrige = kjernesak.utledning!.spor.forhold.gjeldendeSvar!.id;
    await fireEvent.click(screen.getByRole('radio', { name: 'Enig' }));
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
    await sendBrevet('Send til totalentreprenøren');
    await vi.waitFor(() =>
      expect(kjernesak.utledning!.spor.forhold.gjeldendeSvar!.erstatter).toBe(forrige)
    );
    expect(kjernesak.utledning!.spor.forhold.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({ art: 'forhold', resultat: 'godkjent' })
    );
  });

  it('et nytt svar på et svar som ikke lenger er det gjeldende, avvises av kjernen, og skjemaet sier hvorfor (forventet resultat 2 i #2014)', async () => {
    const { demosak, kjernesak } = await aapneSaken(
      'BF-04',
      'forholdet-er-avslaatt',
      'BH',
      'forhold'
    );
    await fireEvent.click(screen.getByRole('button', { name: /^Send nytt svar/ }));
    await screen.findByRole('button', { name: 'Se brevet før sending' });
    // Totalentreprenøren oppdaterer påberopelsen før byggherren sender. Svaret i brev 2 gjelder da
    // ikke lenger det gjeldende kravet.
    demosak.part = 'TE';
    const te = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await te.last();
    const oppdatert = kommandoFor(
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        utdypning: 'Tegningene for fundamentene kom tre uker for sent.',
      },
      te.utledning!,
      te.regler,
      {} as never
    );
    expect(await te.send(oppdatert as unknown as Record<string, unknown>)).toBe(true);
    demosak.part = 'BH';
    await kjernesak.last();
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
    expect(
      await screen.findByText(/Det finnes ikke noe svar på gjeldende krav å revidere/)
    ).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  });

  it('i fristen åpner «Send nytt svar» skjemaet med det forrige svaret (G-8 i BF-46)', async () => {
    const { kjernesak } = await aapneSaken('BF-46', 'bh-har-mottatt-aksepten', 'BH', 'frist');
    expect(kjernesak.handlinger).toContain('revidere:frist');
    await fireEvent.click(screen.getByRole('button', { name: /^Send nytt svar/ }));
    expect(
      await screen.findByRole('button', { name: 'Se brevet før sending' })
    ).toBeInTheDocument();
  });
});

describe('det tidligere svaret ved byggherrens nye svar (S-1 og S-2 i #2014)', () => {
  /**
   * BF-46: BH godkjente 14 dager for fristen «2 Overtakelse» hvis ingen innsigelse fører frem. TE godtok svaret
   * etter akseptfristen. BH åpner et nytt svar og godkjenner `dager` for den fristen.
   */
  async function nyttFristsvar(dager: string) {
    const saken = await aapneSaken('BF-46', 'bh-har-mottatt-aksepten', 'BH', 'frist');
    await fireEvent.click(screen.getByRole('button', { name: /^Send nytt svar/ }));
    await screen.findByRole('button', { name: 'Se brevet før sending' });
    for (const name of ['Nei, kravet er tapt', 'Nei, dagene begrenses']) {
      const innsigelsen = screen.getByRole('radio', { name });
      expect(innsigelsen).not.toBeChecked();
      await fireEvent.click(innsigelsen);
    }
    await fireEvent.click(
      screen.getByRole('button', { name: /^(Endre svaret|Svar) på 2 Overtakelse$/ })
    );
    await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: dager } });
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
    const kontrollen = await screen.findByRole('region', { name: 'Sending' });
    return { ...saken, tekst: kontrollen.textContent!.replace(/\u00a0/g, ' ') };
  }

  it('færre dager enn i svaret totalentreprenøren godtok: brevkontrollen viser det tidligere svaret, punkt 33.7 annet ledd og at svaret avviker fra denne enigheten (HF-U29 punkt 8, HF-U31, OV-U110)', async () => {
    const { tekst } = await nyttFristsvar('10');
    expect(tekst).toMatch(
      /Svaret godkjenner 10 dager for 2 Overtakelse hvis ingen av innsigelsene fører frem, mot 14 dager i brev \d+\./
    );
    expect(tekst).toContain('Innsigelser som kommer for sent, kan tapes (punkt 33.7 annet ledd).');
    expect(tekst).toMatch(
      /Partene er enige om svaret i brev \d+\. Totalentreprenøren godtok det i brev \d+, etter akseptfristen\. Svaret avviker fra denne enigheten\./
    );
  });

  it('flere dager enn i svaret totalentreprenøren godtok: brevkontrollen sier at svaret avviker fra denne enigheten, men ikke at det senker noe (kontrollsak)', async () => {
    const { tekst } = await nyttFristsvar('16');
    expect(tekst).not.toMatch(/Svaret godkjenner/);
    expect(tekst).not.toMatch(/33\.7 annet ledd/);
    expect(tekst).toMatch(/Svaret avviker fra denne enigheten\./);
  });

  it('etter sendingen står det tidligere svaret og enigheten i «Kravet og svaret», og ved «Godta» ser totalentreprenøren at svaret avviker fra denne enigheten', async () => {
    const { demosak, kjernesak } = await nyttFristsvar('10');
    await sendBrevet('Send til totalentreprenøren');
    await vi.waitFor(() =>
      expect(kjernesak.utledning!.spor.frist.gjeldendeSvar!.erstatter).not.toBeNull()
    );
    await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
    const merknad = await screen.findByRole('region', { name: 'Det tidligere svaret' });
    const tekst = merknad.textContent!.replace(/\u00a0/g, ' ');
    expect(tekst).toMatch(
      /Brev \d+ godkjenner 10 dager for 2 Overtakelse hvis ingen av innsigelsene fører frem, mot 14 dager i brev \d+\./
    );
    expect(tekst).toMatch(/Brev \d+ avviker fra denne enigheten\./);

    cleanup();
    demosak.part = 'TE';
    const te = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await te.last();
    render(Vardensak, { kjernesak: te, spor: 'frist' });
    await screen.findByRole('heading', { level: 1 });
    await fireEvent.click(
      within(screen.getByRole('main')).getByRole('button', { name: /^Godta svaret/ })
    );
    const kontrollen = await screen.findByRole('region', { name: 'Sending' });
    expect(kontrollen.textContent!.replace(/\u00a0/g, ' ')).toMatch(
      /Partene er enige om svaret i brev \d+\. Totalentreprenøren godtok det i brev \d+, etter akseptfristen\. Svaret du godtar, avviker fra denne enigheten\./
    );
  });
});
