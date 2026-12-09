import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SOM_BREV } from './brevet.ts';
import { type Data, PAABEROPELSE, sak, svar, FRISTKRAV } from './brevsak.ts';
import { grunnerFraForholdet, forholdetErAvklart } from '../spor/forhold/frysing.ts';
type Sak = ReturnType<typeof sak>;
const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });
const svaret = (s: Sak, v: Data, sendt: string | null) => ({
  type: 'brev',
  ...(sendt === null ? {} : lagtTil(sendt)),
  svar: [
    svar('forhold', s.u().spor.forhold.gjeldendeKrav!.id, v, {}, sendt === null ? undefined : null),
  ],
});
describe('tmp', () => {
  it('forhold godkjent lest med', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', svaret(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }, '2026-10-02'));
    console.log('A forholdAvklart', s.u().forholdAvklart);
    s.send('TE', PAABEROPELSE);
    s.send('BH', svaret(s, { resultat: 'godkjent' }, '2026-10-04'));
    const u = s.u();
    const g = u.spor.forhold.gjeldendeSvar!;
    console.log(JSON.stringify(g.beslutningsgrunnlag));
    console.log('grunner', grunnerFraForholdet(g, g.beslutningsgrunnlag.virkninger));
    console.log(
      'avklart',
      forholdetErAvklart(g, g.beslutningsgrunnlag.virkninger),
      u.forholdAvklart
    );
  });
});
