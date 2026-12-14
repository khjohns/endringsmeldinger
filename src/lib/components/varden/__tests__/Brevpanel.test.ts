/**
 * Brevpanelet ved siden av brevtråden og i raden: «Sendt …» står utenfor arket og bare én gang
 * (LV-U102), og et brev med tekst får aldri linja for korrespondanse uten tekst.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import Brevpanel from '#lib/components/varden/Brevpanel.svelte';
import { brevene, type Brevet } from '#lib/components/varden/lesing.ts';
import { REGISTRERT } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

const BF44 = JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-44.json', 'utf8')) as {
  steg: Handling[];
};

async function svaret(): Promise<Brevet> {
  const forloep: Forloep = {
    id: 'panelet',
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
  return brevene(u).find((b) => b.art === 'svar')!;
}

describe('brevpanelet', () => {
  it.each([false, true])(
    'et brev med tekst og vedlegg har «Sendt …» én gang utenfor arket og ikke linja for korrespondanse uten tekst (iRaden: %s)',
    async (iRaden) => {
      const brev = await svaret();
      const medVedlegg = { ...brev, vedlegg: [{ vedlegg_id: 'v-1', filnavn: 'kalkyle.pdf' }] };
      expect(medVedlegg.avsnitt, 'forutsetningen: brevet har tekst').toBeTruthy();
      render(Brevpanel, { brev: medVedlegg, journal: [], iRaden, lesbare: [medVedlegg] });
      expect(screen.queryByText(REGISTRERT.utenTekst)).toBeNull();
      expect(screen.getByRole('article')).not.toHaveTextContent('Sendt');
      expect(screen.getAllByText(/^Sendt /)).toHaveLength(1);
    }
  );
});
