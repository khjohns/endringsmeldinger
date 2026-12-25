import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { lesSaken } from '../../kjerne/proeve/leser.ts';
import { vederlaget } from '../../kjerne/proeve/utfall.ts';
import { kravet, lagSaken, svaret, TIL_KRAVET } from '../../kjerne/tester/proevesak.ts';
import { lagOppsett, rydd, type Oppsett } from '../../server/tester/testbase.ts';
import { GRENSER, journalen, nySak, skrivRader, SQLSERVER_TILKOBLING } from './bane.ts';

/** Prøven av kjernen (#3498): journalen i det nye formatet gjennom `koe.hendelse`. */
describe.runIf(SQLSERVER_TILKOBLING)('det nye formatet i basen', () => {
  let o: Oppsett;
  beforeAll(async () => {
    o = await lagOppsett();
  }, GRENSER.hookTimeout);
  afterAll(() => rydd(o));

  it(
    'gir det samme utfallet når journalen er skrevet og lest igjen',
    async () => {
      const sakId = await nySak(o);
      const s = lagSaken({ TE: o.te.id, BH: o.bh.id }, sakId, randomUUID);
      TIL_KRAVET(s);
      s.send('TE', 20, kravet(s) as never);
      s.send('BH', 27, svaret(s));
      s.send('TE', 29, {
        type: 'legg_til_dokument',
        sendt: '2026-10-28',
        korrespondansetype: 'e_post',
        innhold: [{ avsender: 'TE', art: 'godtakelse', spor: 'vederlag' }],
      });
      s.send('TE', 30, {
        type: 'send_brev',
        aksept: { svar: s.saken().stilling.vederlag.svar!.id },
      });
      const team = { TE: 'team-te', BH: 'team-bh' } as const;
      const rader = s.journal.map((r) => ({ ...r, aktor_team_id: team[r.aktor_rolle] }));
      await skrivRader(o, rader, 0);
      const lest = lesSaken(await journalen(o, sakId));
      expect(lest).toEqual(s.saken());
      expect(vederlaget(lest.stilling)).toMatchObject({ grunn: 'godtatt', sum: 350000 });
    },
    GRENSER.testTimeout
  );
});
