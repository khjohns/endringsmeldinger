/** Datoen for et varsel i et brev når et lagret kort brev etter punkt 34.1.2 leses (VS-U146 punkt 17, MM-U43 punkt 8). */
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { sak, vederlagskrav } from './brevsak.ts';
import { SVIKT } from './innsigelsessak.ts';

const KRAVET = '2026-10-03';
const DAGEN_ETTER = '2026-10-04';

/**
 * Kravet og varselet sendes 3. oktober, og det korte brevet 4. oktober er skrevet av kommandoen. Med `dato` 4. oktober er
 * varselet flyttet til dagen etter kravet, både i brevet med varselet og i henvisningen, og det korte brevet til 5. oktober.
 */
function lagret(dato: string) {
  const s = sak();
  s.send('TE', SVIKT);
  const krav = s.send(
    'TE',
    vederlagskrav([{ beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50000 }]),
    true
  );
  const varsel = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  const id = (varsel.data.utsagn as { id: string }[])[0]!.id;
  s.send('TE', { type: 'viser_til_varsel', til: [{ varsel: id }] });
  expect([krav, varsel].map((r) => r.tidsstempel.slice(0, 10))).toEqual([KRAVET, KRAVET]);

  const journal = structuredClone(s.journal);
  const [brevet, kortbrevet] = journal.slice(-2);
  if (dato !== KRAVET) {
    brevet!.tidsstempel = brevet!.tidsstempel.replace(KRAVET, dato);
    kortbrevet!.tidsstempel = kortbrevet!.tidsstempel.replace(DAGEN_ETTER, '2026-10-05');
    const foer = JSON.stringify(kortbrevet!.data.utsagn);
    expect(foer).toContain(`"dato":"${KRAVET}"`);
    kortbrevet!.data.utsagn = JSON.parse(foer.replaceAll(`"dato":"${KRAVET}"`, `"dato":"${dato}"`));
  }
  const u = utledJournal(journal, KJERNE);
  return u;
}

describe('et lagret kort brev etter punkt 34.1.2 som viser til et varsel i et brev', () => {
  it('er forstått når varselet er sendt samme dag som kravet', () => {
    expect(lagret(KRAVET).begrensninger).toEqual([]);
  });

  it('er ikke forstått når varselet er sendt dagen etter kravet', () => {
    const u = lagret(DAGEN_ETTER);
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger.map((b) => b.grunn).join()).toContain('etter vederlagskravet');
  });
});

it('kommandoen avviser et varsel sendt dagen etter kravet', () => {
  const s = sak();
  s.send('TE', SVIKT);
  s.send('TE', vederlagskrav([{ beskrivelse: 'Rydding', oppgjoersform: 'tilbud', beloep: 50000 }]));
  const varsel = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  const id = (varsel.data.utsagn as { id: string }[])[0]!.id;
  expect(s.avvist('TE', { type: 'viser_til_varsel', til: [{ varsel: id }] })).toBe(
    'VARSEL_ETTER_KRAVET'
  );
});
