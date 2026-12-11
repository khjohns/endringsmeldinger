/**
 * LV-U97 punkt 6: totalentreprenørens vederlagskrav meddeler de krevde beløpene i en tabell, i
 * samme form som byggherrens svar (LV-U97 punkt 1–5). Svarene 1 A, 2 A og 3 A 07.12 i #2739: en
 * post uten fast sum har oppgjørsformen i cellen «Krevd», en post med bare et tilbud har bare raden,
 * og den særskilte vederlagsjusteringen er en rad. «eks. mva.» står én gang over tabellen (V12 i
 * brevform C). Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import type { Avsnitt } from '../typer.ts';
import {
  type Data,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  VEDERLAGSKRAVET,
  kr,
  sak,
  sakMedKrav,
  svar,
  tekst,
} from './brevsak.ts';

const vederlagskrav = (kravposter: Data[], rest: Data = {}) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter, ...rest },
});
const tilbudet = (beskrivelse: string, beloep: number, pns?: string) => ({
  beskrivelse,
  oppgjoersform: 'tilbud',
  beloep,
  ...(pns ? { pns } : {}),
});
const regning = {
  beskrivelse: 'Pumping',
  oppgjoersform: 'regningsarbeid',
  kostnadsoverslag: 20000,
};
const enhetspriser = { beskrivelse: 'Spunt', oppgjoersform: 'enhetspriser', anslag: 30000 };

const kravet = (innhold: Data[], rest: Data = {}) => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return tekst(s.send('TE', vederlagskrav(innhold, rest)));
};
const tabellen = (avsnitt: Avsnitt[]) => {
  const a = avsnitt.find((x) => x.punkt === 'oversikt');
  return a?.oppbygning?.art === 'tabell' ? a.oppbygning.rader : undefined;
};
const brevet = (avsnitt: Avsnitt[]) => avsnitt.map((a) => a.laast).join('\n\n');

describe('tabellen over de krevde beløpene i vederlagskravet (LV-U97 punkt 6)', () => {
  it('med én post med tilbud står beløpet i tabellen og ikke i en setning, og posten har ikke noe eget punkt', () => {
    const avsnitt = kravet([tilbudet('Ny fundamentering', 125000)]);
    expect(tabellen(avsnitt)).toEqual([
      ['Post', 'Krevd'],
      ['P1 Ny fundamentering', kr('125 000')],
    ]);
    expect(avsnitt.map((a) => a.punkt)).toEqual(['innledning', 'beloepene', 'oversikt', 'tilbud']);
    expect(avsnitt[0].laast).toBe(VEDERLAGSKRAVET);
    expect(avsnitt[1].laast).toBe('1. Vederlagsjustering');
    // V12: setningen om tilbudet etter punkt 34.2.1 står, og beløpet står ikke i en setning.
    expect(avsnitt[3].laast).toBe('Kravet for P1 er et tilbud etter NS 8407 punkt 34.2.1.');
    expect(brevet(avsnitt)).not.toContain('tilbyr');
  });

  it('en post uten fast sum har oppgjørsformen i cellen og beholder punktet med anslaget, og summen står bare med minst to beløp', () => {
    const avsnitt = kravet([tilbudet('Graving', 125000), regning, enhetspriser]);
    expect(tabellen(avsnitt)).toEqual([
      ['Post', 'Krevd'],
      ['P1 Graving', kr('125 000')],
      ['P2 Pumping', 'Regningsarbeid'],
      ['P3 Spunt', 'Enhetspriser'],
    ]);
    expect(avsnitt.map((a) => a.punkt)).toEqual([
      'innledning',
      'beloepene',
      'oversikt',
      'tilbud',
      'P2',
      'P3',
    ]);
    const tekstene = brevet(avsnitt);
    expect(tekstene).toContain(
      `Kostnadsoverslaget er ${kr('20 000')}. Overslaget er en opplysning og ikke et tilbud.`
    );
    expect(tekstene).toContain(
      `Anslaget er ${kr('30 000')}. Anslaget er en opplysning og ikke et tilbud.`
    );
    // «eks. mva.» står én gang i brevet, i innledningen (V12, #2857).
    expect(tekstene.split('eks. mva.')).toHaveLength(2);

    // Kontrollsak: med to poster med beløp står summen sist.
    expect(tabellen(kravet([tilbudet('Graving', 125000), tilbudet('Rør', 25000)]))).toEqual([
      ['Post', 'Krevd'],
      ['P1 Graving', kr('125 000')],
      ['P2 Rør', kr('25 000')],
      ['Sum', kr('150 000')],
    ]);
  });

  it('den særskilte vederlagsjusteringen er en rad, med oppgjørsformen når den ikke har fast sum (svar 3 A)', () => {
    const fast = kravet([tilbudet('Graving', 100000)], {
      saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
    });
    expect(tabellen(fast)?.slice(1)).toEqual([
      ['P1 Graving', kr('100 000')],
      ['Særskilt vederlagsjustering', kr('40 000')],
      ['Sum', kr('140 000')],
    ]);
    const uten = kravet([tilbudet('Graving', 100000)], {
      saerskilt: { produktivitet: { oppgjoersform: 'regningsarbeid' } },
    });
    expect(tabellen(uten)?.slice(1)).toEqual([
      ['P1 Graving', kr('100 000')],
      ['Særskilt vederlagsjustering', 'Regningsarbeid'],
    ]);
  });

  it('kravpostens henvisning til prisnummer står i raden, siden posten med tilbud ikke har noe punkt', () => {
    expect(tabellen(kravet([tilbudet('Graving', 100000, '12.3')]))?.[1]).toEqual([
      'P1 Graving (PNS 12.3)',
      kr('100 000'),
    ]);
    // Codex-review av #2774: cellen er én linje, så kjernen kan lese sin egen tabell (MM-U2).
    expect(tabellen(kravet([tilbudet('Graving', 100000, '12.3\tA')]))?.[1]).toEqual([
      'P1 Graving (PNS 12.3 A)',
      kr('100 000'),
    ]);
  });

  it('kolonnen «Krevd» i kravet er den samme som i byggherrens svar', () => {
    const s = sakMedKrav();
    const krav = tabellen(tekst(s.journal[2]!));
    const brev = s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS)],
    });
    const iSvaret = tabellen(tekst(brev))!.map((rad) => rad.slice(0, 2));
    expect(krav).toEqual(iSvaret);
  });
});
