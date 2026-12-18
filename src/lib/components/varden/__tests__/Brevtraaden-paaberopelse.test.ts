/**
 * Tittelen på en ny påberopelse i brevtråden (#3096, «Brev, ikke versjon» i docs/sprak.md).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';
import Brevtraad from '#lib/components/varden/Brevtraad.svelte';
import { brevene } from '#lib/components/varden/lesing.ts';

afterEach(cleanup);

const paaberopelse = (navn: string): Handling => ({
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn,
});

async function trePaaberopelser() {
  const forloep: Forloep = {
    id: 'oppdatert-paaberopelse',
    rader: [],
    start: null,
    steg: [paaberopelse('K-g1'), paaberopelse('K-g2'), paaberopelse('K-g3')],
    kontroller: [],
  };
  const u = await (await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }))).utledning();
  const ider = u.spor.forhold.krav.map((k) => k.dokument) as [string, string, string];
  return { u, ider };
}

const tittel = (id: string) =>
  document.querySelector(`[data-brev-id="${id}"] button.tittel`)!.textContent;

describe('en ny påberopelse i tråden (#3096)', () => {
  it.each(['vederlag', 'frist'] as const)(
    'heter «Oppdatert påberopelse» på siden for %s, og den første og brevet beholder tittelen',
    async (spor) => {
      const { u, ider } = await trePaaberopelser();
      const [p1, p2, p3] = ider;
      render(Brevtraad, {
        brev: brevene(u),
        deler: brevtraaden(u),
        dokumentasjon: [],
        onles: () => {},
        spor,
      });
      expect(tittel(p1)).toBe('Påberopelse av irregulær endring');
      expect(tittel(p2)).toBe('Oppdatert påberopelse');
      expect(tittel(p3)).toBe('Oppdatert påberopelse');
      expect(brevene(u).find((b) => b.id === p2)!.brevtittel).toMatch(
        /^Påberopelse av irregulær endring i sak/
      );
    }
  );

  it('på siden for forholdet har den gjeldende den korte tittelen, og den eldre nye heter «Oppdatert påberopelse»', async () => {
    const { u, ider } = await trePaaberopelser();
    const [p1, p2, p3] = ider;
    render(Brevtraad, {
      brev: brevene(u),
      deler: brevtraaden(u),
      dokumentasjon: [],
      onles: () => {},
      paaberopelse: u.spor.forhold.gjeldendeKrav?.dokument,
      spor: 'forhold',
    });
    expect(tittel(p1)).toBe('Påberopelse av irregulær endring');
    expect(tittel(p2)).toBe('Oppdatert påberopelse');
    expect(tittel(p3)).toBe('Totalentreprenørens påberopelse');
  });
});
