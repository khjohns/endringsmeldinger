import { expect, it } from 'vitest';
import { vederlagskrav } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  flereInnsigelser,
  forhold,
  svarMedForhold,
  svarVederlag,
  svikt,
  tekst,
} from './omleggingsforloep.ts';

it.each([undefined, 0, 30000])(
  'oversikten viser bare beløpet uten tap, oppgitt ved tap %s (#3631, LV-U108)',
  (tall) => {
    const s = svikt();
    forhold(s, { resultat: 'godkjent' });
    s.send('TE', vederlagskrav([FAST]));
    const brev = tekst(
      svarVederlag(
        s,
        { P1: { ...DELVIS, ...(tall === undefined ? {} : { hvis_for_sent: tall }) } },
        { hovedkrav_varslet_i_tide: false }
      )
    );
    expect(s.u().forstaatt).toBe(true);
    expect(brev).toContain('125 000 kr');
    expect(brev).toMatch(/Del [^\n]*34\.1\.2[^\n]*ikke fører frem/);
    expect(brev).toMatch(/P1[^\n]*125 000 kr[^\n]*100 000 kr/);
    expect(brev.includes('100 000 kr*')).toBe(tall !== undefined);
    expect(/(?<![\d ])0 kr|(?<!\d) 0 kr/.test(brev)).toBe(tall === 0);
    expect(brev.includes('30 000 kr')).toBe(tall === 30000);
  }
);

it('stjerne viser til annet beløp og unntatt kravpost (#3631, VS-U165)', () => {
  const { s, svarbrev } = flereInnsigelser();
  expect(s.u().forstaatt).toBe(true);
  const brev = tekst(svarbrev);
  expect(brev).toMatch(/P1[^\n]*40 000 kr\*/);
  expect(brev).toMatch(/P2[^\n]*80 000 kr\*/);
  expect(brev).toMatch(/\*[^\n]*34\.1\.2[^\n]*gjelder ikke/);
  expect(brev).toMatch(/Sum[^\n]*120 000 kr/);
});

it.each(['godkjent', 'ubesvart', 'avslaatt', 'for_sent'])(
  'forholdet er %s, vilkåret står én gang der det gjelder (#3631)',
  (resultat) => {
    for (const iTide of [true, false]) {
      const { s, svarbrev } = svarMedForhold(resultat, iTide);
      expect(s.u().forstaatt).toBe(true);
      const brev = tekst(svarbrev);
      expect(brev).toContain('100 000 kr');
      expect(brev.match(/forholdet gir grunnlag for kravet/gi) ?? []).toHaveLength(
        resultat === 'godkjent' ? 0 : 1
      );
      expect(brev).not.toMatch(/subsidiært/i);
    }
  }
);

it('når P2 er unntatt, er ikke hele kravet tapt (#3631, LV-U98)', () => {
  const { svarbrev } = flereInnsigelser();
  const brev = tekst(svarbrev);
  expect(brev).toContain('Innsigelsen etter punkt 34.1.2 gjelder ikke denne kravposten');
  expect(brev).not.toContain('kravet på vederlagsjustering derfor er tapt');
  expect(brev).toContain('vederlagsjusteringen derfor begrenses');
});
