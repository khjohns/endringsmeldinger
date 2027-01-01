/**
 * Svaret på vederlagskravet sier fra om et varsel etter punkt 34.3.3 eller 34.4 som svaret ikke
 * gjelder, fordi kravposten har fast sum (#3710).
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import {
  HJEMLER,
  idene,
  kravet,
  medVarsler,
  svaretPaaKravet,
  svaretPaaVarselet,
  type Hjemmel,
  type Sak,
} from '#kjerne/tester/innsigelsessak.ts';
import { PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';
import { varselIDokument } from '#kjerne/tester/rettetvarsel.ts';
import Vederlagssvar from '../Vederlagssvar.svelte';

afterEach(cleanup);

const NAVNET: Record<Hjemmel, string> = {
  '34.3.3': 'varselet om justering av enhetsprisene',
  '34.4': 'varselet om regningsarbeid',
};

async function skjemaet(s: Sak) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: s.journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: s.journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  const onhandling = vi.fn<(noekkel: string) => void>();
  const { container } = render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: () => {},
    onforkast: () => {},
    onhandling,
  });
  return { onhandling, tekst: container.textContent!.replace(/\s+/g, ' ') };
}

const lenken = (navn: string) =>
  screen.queryByRole('button', { name: (n) => n.replace(/\s+/g, ' ') === navn });

describe.each(HJEMLER)('kravposten er endret til en fast sum, punkt %s (#3710)', (hjemmel) => {
  function fastSum(poster = 1, foer?: (s: Sak) => void) {
    const { s, varsler } = medVarsler(hjemmel);
    const varsel = varsler[0]!;
    s.send(
      'TE',
      kravet(
        hjemmel,
        Array.from({ length: poster }, (_, i) => (i ? { hjemmel: null } : { varsel }))
      )
    );
    foer?.(s);
    s.send(
      'TE',
      kravet(
        hjemmel,
        idene(s).map((id) => ({ id, hjemmel: null }))
      )
    );
    return { s, varsel };
  }

  it('skjemaet sier at svaret ikke gjelder varselet, og lenken åpner svaret på varselet', async () => {
    const { s, varsel } = fastSum();
    const { onhandling, tekst } = await skjemaet(s);
    expect(tekst).toContain(
      `Kravposten har fast sum. Svaret på kravet gjelder derfor ikke ${NAVNET[hjemmel]} i brev 2 (punkt ${hjemmel}). Har du en innsigelse mot varselet, må du svare på det i et eget brev.`
    );
    await fireEvent.click(lenken(`Svar på ${NAVNET[hjemmel]}`)!);
    expect(onhandling).toHaveBeenCalledExactlyOnceWith(`svare:${varsel}`);
  });

  it('har kravet flere kravposter, står betegnelsen på den det gjelder', async () => {
    const { tekst } = await skjemaet(fastSum(2).s);
    expect(tekst).toContain('P1 har fast sum. Svaret på kravet gjelder derfor ikke');
  });

  it('har byggherren svart på varselet før, åpner lenken et nytt svar', async () => {
    const { s, varsler } = medVarsler(hjemmel);
    const varsel = varsler[0]!;
    s.send('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent'));
    s.send('TE', kravet(hjemmel, [{ hjemmel: null }]));
    const { onhandling, tekst } = await skjemaet(s);
    expect(tekst).toContain(`Svaret på kravet gjelder ikke ${NAVNET[hjemmel]} i brev 2`);
    await fireEvent.click(lenken(`Nytt svar på ${NAVNET[hjemmel]}`)!);
    expect(onhandling).toHaveBeenCalledExactlyOnceWith(`revidere:${varsel}`);
  });

  it('er innsigelsen fra svaret på det forrige kravet, sier skjemaet fortsatt fra', async () => {
    const { s } = fastSum(1, (x) => x.send('BH', svaretPaaKravet(x, ['for sent'])));
    expect((await skjemaet(s)).tekst).toContain('gjelder derfor ikke');
  });

  it('er varselet besvart etter at kravposten fikk fast sum, sier skjemaet ikke noe', async () => {
    const { s, varsel } = fastSum();
    s.send('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent'));
    expect((await skjemaet(s)).tekst).not.toContain('Svaret på kravet gjelder');
  });

  it('bygger kravposten fortsatt på varselet, sier skjemaet ikke noe', async () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect((await skjemaet(s)).tekst).not.toContain('Svaret på kravet gjelder');
  });

  it('står varselet i et dokument, viser teksten til et innlegg (OV-U150 punkt 6)', async () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    varselIDokument(s, hjemmel);
    s.send('TE', kravet(hjemmel, [{ hjemmel: null }]));
    const { onhandling, tekst } = await skjemaet(s);
    expect(tekst).toContain(
      `${NAVNET[hjemmel]} i totalentreprenørens brev av 20. september 2026 (punkt ${hjemmel}). Har du en innsigelse mot varselet, må du skrive det i et innlegg.`
    );
    await fireEvent.click(lenken('Skriv et innlegg')!);
    expect(onhandling).toHaveBeenCalledExactlyOnceWith('sende_innlegg');
  });
});
