/**
 * Veiledningen ved kravet og svaret i brevtråden (#3417, svaret fra oppdragsgiver 1.1.2027): den står
 * bare i det åpne brevet, ved det siste kravet til byggherren har svart, og ved byggherrens siste svar
 * for totalentreprenøren.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import type { Part } from '#kjerne/typer.ts';
import Svarveiledning from '../Svarveiledning.svelte';
import type { Brevet } from '../lesing';

afterEach(cleanup);

const SVARFRIST = 'Fristen for byggherrens svar.';
const ELDRE = '2026-09-01';
const brev = (id: string) =>
  ({
    id,
    art: 'krav',
    registrert: '2026-10-01',
    sendt: id.endsWith('eldre') ? ELDRE : null,
  }) as unknown as Brevet;
/** Kravene og svarene i rekkefølge. `S1:K1` svarer på K1, og `S1:` viser ikke til noe krav. */
function vist(traaden: string[], part: Part, aapne: string[], oninnlegg?: (id: string) => void) {
  const traad = traaden.map((x) => brev(x.split(':')[0]!));
  const svarer = new Map(
    traaden.filter((x) => x.includes(':')).map((x) => x.split(':') as [string, string])
  );
  return traad.flatMap((b) => {
    const { container, unmount } = render(Svarveiledning, {
      b,
      aapen: aapne.includes(b.id),
      part,
      traad,
      erKrav: (x: Brevet) => x.id.startsWith('K'),
      kravTil: (x: Brevet) =>
        svarer.has(x.id) ? traad.filter((k) => k.id === svarer.get(x.id)) : null,
      svarfrist: SVARFRIST,
      oninnlegg,
    });
    const tekst = container.textContent!;
    if (!oninnlegg) unmount();
    return [
      ...(tekst.includes(SVARFRIST) ? [`${b.id} svarfristen`] : []),
      ...(tekst.includes('punkt\u00a05)') ? [`${b.id} punkt 5`] : []),
    ];
  });
}

const TRE_UBESVART = ['K1', 'S1:K1', 'K2', 'S2:K2', 'K3'];
const TRE_BESVART = [...TRE_UBESVART, 'S3:K3'];
const ALLE = ['K1', 'S1', 'K2', 'S2', 'K3', 'S3'];

describe('tre versjoner av kravet', () => {
  it.each([
    ['TE', ['S2 punkt 5', 'K3 svarfristen']],
    ['BH', ['K3 svarfristen']],
  ] as const)('det siste kravet er ubesvart: %s ser %j når brevene er åpne', (part, ventet) => {
    expect(vist(TRE_UBESVART, part, ALLE)).toEqual(ventet);
  });

  it.each([
    ['TE', ['S3 punkt 5']],
    ['BH', []],
  ] as const)('det siste kravet er besvart: %s ser %j når brevene er åpne', (part, ventet) => {
    expect(vist(TRE_BESVART, part, ALLE)).toEqual(ventet);
  });

  it.each(['TE', 'BH'] as const)('%s ser ingen veiledning i lukkede brev', (part) => {
    expect(vist(TRE_UBESVART, part, [])).toEqual([]);
    expect(vist(TRE_BESVART, part, ['K1', 'S1', 'K2', 'S2', 'K3'])).toEqual([]);
  });
});

it('et svar på et eldre krav, som kom etter det nye kravet, lar svarfristen stå ved det nye', () => {
  expect(vist(['K1', 'K2', 'S1:K1'], 'BH', ['K1', 'K2', 'S1'])).toEqual(['K2 svarfristen']);
});

it('et svar som ikke viser til noe krav, er svar på kravet før det', () => {
  expect(vist(['K1', 'S1:'], 'BH', ['K1', 'S1'])).toEqual([]);
  expect(vist(['S1:', 'K1'], 'BH', ['K1', 'S1'])).toEqual(['K1 svarfristen']);
});

it('et eldre krav og et eldre svar som er lagt til i ettertid, tar ikke veiledningen fra det nyeste', () => {
  expect(vist(['K1', 'K0-eldre'], 'BH', ['K1', 'K0-eldre'])).toEqual(['K1 svarfristen']);
  expect(vist(['K1', 'S0-eldre:'], 'BH', ['K1', 'S0-eldre'])).toEqual(['K1 svarfristen']);
  expect(vist(['K1', 'S1:K1', 'S0-eldre:'], 'TE', ['S1', 'S0-eldre'])).toEqual(['S1 punkt 5']);
});

it('totalentreprenøren skriver innlegget om det siste svaret', async () => {
  const oninnlegg = vi.fn();
  vist(TRE_BESVART, 'TE', ALLE, oninnlegg);
  await fireEvent.click(screen.getByRole('button', { name: 'Skriv innlegg om svaret' }));
  expect(oninnlegg).toHaveBeenCalledExactlyOnceWith('S3');
});
