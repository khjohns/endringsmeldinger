/**
 * Leveringen i kvitteringen etter sending, som på skjerm E i prototypen `bf-01-svar.html`: ikke
 * bekreftet, levert eller stanset (U-4 og D-3 i BF-01, LV-U16, LV-U94).
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import Brevkvittering from '#lib/components/varden/Brevkvittering.svelte';
import { brevene, type Leveringen } from '#lib/components/varden/lesing.ts';

afterEach(cleanup);

const BF44 = JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-44.json', 'utf8')) as {
  steg: Handling[];
};

async function vis(levering?: Leveringen) {
  const forloep: Forloep = {
    id: 'kvitteringen',
    rader: [],
    start: null,
    steg: BF44.steg,
    kontroller: [],
  };
  const u = await (
    await kjoer(forloep, minnebane({ sakstittel: 'Pelingen' }), {
      valg: { klokke: testklokke(START) },
    })
  ).utledning();
  const brev = brevene(u).find((b) => b.art === 'svar')!;
  return render(Brevkvittering, {
    brev,
    levering,
    journal: [],
    tekst: 'Brevet er sendt til totalentreprenøren.',
    ontilbake: () => {},
  });
}

describe('stempelet i kvitteringen', () => {
  it('står over arket, ved lenken tilbake, og ikke på arket (LV-U102)', async () => {
    await vis();
    const stempel = screen.getByTestId('stempel');
    expect(stempel).toHaveTextContent(/^Sendt \d/);
    expect(screen.getByRole('article')).not.toContainElement(stempel);
    expect(screen.getByRole('article')).not.toHaveTextContent('Sendt');
    expect(screen.getAllByTestId('stempel')).toHaveLength(1);
  });
});

describe('leveringen i kvitteringen', () => {
  it('står i meldingen som ikke bekreftet før leveringen er kvittert (D-3)', async () => {
    await vis({ levert: null, stanset: false });
    const meldingen = screen.getByRole('status');
    expect(meldingen).toHaveTextContent('Brevet er sendt til totalentreprenøren.');
    // Over arket, så den synes uten å bla (system.md, oppdragsgiver 23.12, #3386).
    expect(
      meldingen.compareDocumentPosition(screen.getByRole('article')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(meldingen).toHaveTextContent('Ikke bekreftet levert til Catenda ennå.');
  });

  it('sier når brevet ble levert (D-3)', async () => {
    await vis({ levert: '2026-10-08T08:05:00Z', stanset: false });
    expect(
      screen.getByText(/^Levert til Catenda 8\. oktober 2026 kl\. \d{2}\.\d{2}\.$/)
    ).toBeVisible();
  });

  it('sier at leveringen er stanset, med veiledningen til avsenderen (LV-U16, LV-U94)', async () => {
    await vis({ levert: null, stanset: true });
    const stanset = document.querySelector('[data-stanset]')!;
    expect(stanset.textContent).toContain('Leveringen til Catenda er stanset');
    expect(stanset.textContent).toContain(
      'Brevet er sendt herfra, men ikke levert til Catenda. Ingenting er sperret, og du kan sende flere brev i saken.'
    );
    expect(stanset.textContent).toContain(
      'Kontrakten kan ha en frist for brevet. Send det derfor også på annen måte, og legg det til i saken etterpå med «Legg til korrespondanse».'
    );
    // Oppdragsgiver 04.12 (LV-U94): veiledningen sier ikke at løsningen ikke avgjør om brevet er et varsel med frist.
    expect(stanset.textContent).not.toMatch(/avgjør/);
    // Én melding: den sier selv at brevet er sendt (#3386).
    expect(screen.queryByText(/Brevet er sendt til totalentreprenøren/)).toBeNull();
  });

  it('sier ingenting om leveringen når brevet ikke har et leveringsoppdrag, som i demoruta (G-3)', async () => {
    await vis();
    expect(screen.queryByText(/Catenda/)).toBeNull();
  });

  it('viser leveringen når den kommer etter at kvitteringen står, og leser den opp (#2856)', async () => {
    const { rerender } = await vis({ levert: null, stanset: false });
    const leveringen = document.querySelector('[data-leveringen]')!;
    expect(leveringen.getAttribute('aria-live')).toBe('polite');

    await rerender({ levering: { levert: '2026-10-08T08:05:00Z', stanset: false } });
    expect(leveringen.textContent).toMatch(/Levert til Catenda 8\. oktober 2026/);
    expect(leveringen.textContent).not.toContain('Ikke bekreftet');

    await rerender({ levering: { levert: null, stanset: true } });
    expect(leveringen.textContent).toContain('Leveringen til Catenda er stanset');
  });
});
