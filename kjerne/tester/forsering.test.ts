import { expect, it } from 'vitest';
import { innholdIFristen } from '../spor/frist/format.ts';
import { forserbareDager } from '../spor/frist/utledning.ts';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { forseringKanVelges } from '../utledning/visning.ts';
import { forsering } from './forseringsforloep.ts';
import { tekst } from './omleggingsforloep.ts';

for (const grunn of ['avslag', '32.2'] as const) {
  for (const rekkefoelge of ['samme brev', 'forholdet først', 'dagene først'] as const) {
    it.each([13, 14])(
      `TE kan velge forsering ved ${grunn} og %i av 14 dager subsidiært, ${rekkefoelge} (FO-U10 punkt 1, #3504)`,
      async (dager) => {
        const { u, journal } = await forsering({ grunn, dager, rekkefoelge });
        expect(journal[2]!.tidsstempel).toContain('2026-10-01');
        expect(journal.slice(3).map((r) => r.tidsstempel.slice(0, 10))).toEqual(
          rekkefoelge === 'samme brev' ? ['2026-10-05'] : ['2026-10-05', '2026-10-05']
        );
        expect(enighetensVirkning(u, 'frist')).toBe(dager === 14 ? 'betinget' : null);
        expect(forseringKanVelges(u)).toBe(true);
      }
    );
  }
  it(`TE kan fremdeles velge forsering etter å ha godtatt 13 dager alene ved ${grunn} (FO-U11)`, async () => {
    const { u } = await forsering({ grunn, godtarDagene: true });
    expect(u.spor.frist.enighet?.grunnlag.utfall.frister).toMatchObject([{ dager: 13 }]);
    expect(enighetensVirkning(u, 'frist')).toBe('betinget');
    expect(forseringKanVelges(u)).toBe(true);
  });
  it(`valget faller bort når TE godtar ${grunn} i forholdet (FO-U10 punkt 1)`, async () => {
    const { u } = await forsering({ grunn, godtarForholdet: true });
    expect(u.spor.frist.gjeldendeKrav).toBeNull();
    expect(forseringKanVelges(u)).toBe(false);
  });
}

// Utfallet i VF-01–08 er dager per frist, også for den betingede 30 %-grensen (FO-U10 punkt 12,
// FO-U11 og FO-U12). Etter godtakelsen i VF-02 kan TE ikke forsere for den siste dagen.
it.each([
  ['VF-01', {}, 14],
  ['VF-02', { godtarDagene: true }, 13],
  ['VF-03', { dager: 14 }, 14],
  ['VF-04', { forSent: true, godtarDagene: true }, 0],
  ['VF-05', { godtarDagene: true, godtarForholdet: true }, 0],
  ['VF-06', { grunn: '32.2', godtarDagene: true }, 13],
  ['VF-07', { grunn: 'godkjent', dager: 10 }, 4],
  ['VF-08', { grunn: 'godkjent', dager: 10, godtarDagene: true }, 0],
  ['ubetinget sammenfall', { grunn: 'godkjent', dager: 14 }, 0],
  // LD-9 og EO-U73. TE krever 15 til sammen. Ti står allerede i posten.
  ['bestridelse, alle 15 bare subsidiært', { bestrider: true, dager: 15 }, 5],
  ['bestridelse, punkt 33.4', { bestrider: true, grunn: 'godkjent', dager: 14, forSent: true }, 5],
  [
    'bestridelse, avslaget er godtatt',
    { bestrider: true, grunn: 'godkjent', dager: 14, forSent: true, godtarDagene: true },
    0,
  ],
  [
    'bestridelse, godtatt 14 betingede dager',
    { bestrider: true, dager: 14, godtarDagene: true },
    4,
  ],
  ['bestridelse, 14 til sammen', { bestrider: true, grunn: 'godkjent', dager: 14 }, 1],
] as const)('%s gir %j som grunnlag for forsering i %i dager', async (_, valg, dager) => {
  const { u, journal } = await forsering(valg);
  expect(u.forstaatt).toBe(true);
  if ('bestrider' in valg && 'forSent' in valg)
    expect(tekst(journal[3]!)).toContain('F1 i endringsordre EO-1 står som før.');
  expect.soft(forseringKanVelges(u)).toBe(dager > 0);
  const krav = u.spor.frist.gjeldendeKrav ?? u.bortfalt.frist.gjeldendeKrav!;
  const gjelder = innholdIFristen(krav).frister[0]!.id;
  expect(forserbareDager(u)).toEqual(dager > 0 ? [{ gjelder, dager }] : []);
});
