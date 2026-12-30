import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, fastSum, PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';

it.each(['vanlig', 'særskilt'])(
  'saken er ikke forstått når vederlagssvaret har et ekstra beløp for en %s kravpost (OV-U23, KA-U57 (c), OV-U152)',
  (type) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const post = fastSum('Betongarbeid', 120000);
    const saerskilt = type === 'særskilt';
    s.send('TE', vederlagskrav([saerskilt ? { ...post, saerskilt: 'produktivitet' } : post]));
    const svarPaaPosten = {
      aksepterer: true,
      vurdering: 'godkjent',
      ...(saerskilt ? { saerskilt_varslet_i_tide: true } : {}),
    };
    s.send('BH', { type: 'brev', svar: [vederlagssvar(s, { P1: svarPaaPosten })] });
    expect(s.u().forstaatt).toBe(true);

    const journal = structuredClone(s.journal);
    const [svar] = journal.at(-1)!.data.svar as Data[];
    const standpunkter = svar.standpunkter as Data[];
    const gjelder = randomUUID();
    standpunkter.push(...standpunkter.map((p) => ({ ...p, id: randomUUID(), gjelder })));
    const u = utledJournal(journal, KJERNE);
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger.map((b) => b.grunn)).toContain(
      'beløpene i svaret er ikke de samme postene som i kravet'
    );
  }
);
