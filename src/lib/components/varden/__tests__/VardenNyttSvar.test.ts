/**
 * Byggherrens nye svar i Varden (#2014, HF-U29, U-13 og T-2–T-4 i BF-08). Skjemaet åpner med det
 * forrige svaret utfylt og sier hvilket brev det er, og at det står som det ble sendt.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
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
  it('«Send nytt svar» åpner skjemaet med det forrige svaret utfylt og sier at brev 2 står som det ble sendt (U-13 og T-2 i BF-08, HF-U29 punkt 1–2)', async () => {
    const { kjernesak } = await aapneSaken('BF-04', 'forholdet-er-avslaatt', 'BH', 'forhold');
    expect(kjernesak.handlinger).toContain('revidere:forhold');
    await fireEvent.click(screen.getByRole('button', { name: /^Send nytt svar/ }));
    expect(
      await screen.findByText('Det forrige svaret er brev 2, og det står som det ble sendt.')
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Byggherren har ikke risikoen' })).toBeChecked();
    expect(screen.queryByText(/ikke tilgjengelig ennå/)).toBeNull();

    // Byggherren snur standpunktet (F-8), og svaret sendes som et nytt svar på brev 2.
    const forrige = kjernesak.utledning!.spor.forhold.gjeldendeSvar!.id;
    await fireEvent.click(screen.getByRole('radio', { name: 'Byggherren har risikoen' }));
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
    await screen.findByText(/^Det forrige svaret er brev 2/);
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

  it('i fristen åpner «Send nytt svar» skjemaet med det forrige svaret og sier at det står som det ble sendt (U-13 i BF-08, G-8 i BF-46)', async () => {
    const { kjernesak } = await aapneSaken('BF-46', 'bh-har-mottatt-aksepten', 'BH', 'frist');
    expect(kjernesak.handlinger).toContain('revidere:frist');
    await fireEvent.click(screen.getByRole('button', { name: /^Send nytt svar/ }));
    expect(
      await screen.findByText(/^Det forrige svaret er brev \d+, og det står som det ble sendt\.$/)
    ).toBeInTheDocument();
  });
});
