/**
 * Forbeholdet om ubesvart forhold (GR-U34, GR-U45) leses likt av et brev i blankettform og et i
 * ordinær form, og partens eget forbehold er ikke det forbeholdet (BL-8, BL-10).
 */
import { expect, it } from 'vitest';
import { FORBEHOLDET } from '#kjerne/format/brevet.ts';
import { FORHOLDET } from '#kjerne/frosset/tekst.ts';
import type { Avsnitt, Blankettrute, Svar } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Brevet } from '../lesing';
import { medForbehold } from '../svarlagene';

const avsnitt = (punkt: string, ruter?: Blankettrute[]): Avsnitt => ({
  gjelder: 'svar',
  punkt,
  laast: '',
  ...(ruter ? { oppbygning: { art: 'blankett', ruter } } : {}),
});
const FORUTSETNINGEN: Blankettrute = { art: 'forutsetning', tekst: [], deler: [2] };
const TIDLIGERE_SVAR: Blankettrute = { art: 'felt', tekst: [] };
const PARTENS: Blankettrute = { art: 'utdypning', ledetekst: 'Forbehold', tekster: [] };

it.each<[string, Avsnitt, boolean]>([
  ['forutsetningen i «Forholdet» i en blankett', avsnitt(FORHOLDET, [FORUTSETNINGEN]), true],
  ['det tidligere svaret i «Forholdet» i en blankett', avsnitt(FORHOLDET, [TIDLIGERE_SVAR]), false],
  ['byggherrens eget forbehold i en blankett', avsnitt(FORBEHOLDET, [PARTENS]), false],
  ['punktet med forbeholdet i den ordinære formen', avsnitt(FORBEHOLDET), true],
])('%s', (_, a, forventet) => {
  const u = { svar: { svar: { forholdssvaret: null } } } as unknown as Utledning;
  const svar = { id: 'svar', paaberopelse: 'krav' } as Svar;
  expect(medForbehold(u, svar, { avsnitt: [a] } as unknown as Brevet)).toBe(forventet);
});
