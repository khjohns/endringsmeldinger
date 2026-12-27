/**
 * LV-U97 punkt 6: totalentreprenørens vederlagskrav meddeler de krevde beløpene i en tabell, i
 * samme form som byggherrens svar (LV-U97 punkt 1–5). Svarene 1 A, 2 A og 3 A 07.12 i #2739: en
 * post uten fast sum har oppgjørsformen i raden, og den særskilte vederlagsjusteringen er en rad. Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import type { Avsnitt, Blankettcelle, Journalrad } from '../typer.ts';
import { type Data, PAABEROPELSE, kr, sak, tekst, vederlagssvar } from './brevsak.ts';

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
/** Radene i tabellen i blanketten, med overskriftene først og summen sist. */
const tabellen = (avsnitt: Avsnitt[]) => {
  const rute = avsnitt
    .flatMap((a) => (a.oppbygning?.art === 'blankett' ? a.oppbygning.ruter : []))
    .find((x) => x.art === 'tabell');
  const cellen = ({ tekst, tillegg }: Blankettcelle) =>
    [tekst.map((l) => ('tekst' in l ? l.tekst : l.del)).join(''), tillegg ?? []]
      .flat()
      .join(' ')
      .replaceAll('punkt\u00a0', 'punkt ');
  return (
    rute && [
      rute.kolonner.map((k) => k.overskrift),
      ...rute.rader.map((r) => r.celler.map(cellen)),
      ...(rute.sum ? [rute.sum.map(cellen)] : []),
    ]
  );
};
const OVERSKRIFTENE = ['Nr.', 'Kravpost', 'Oppgjør', 'Krevd'];
const TILBUD = 'Spesifisert tilbud punkt 34.2.1';
const SAERSKILT =
  'Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering for nedsatt produktivitet eller forstyrrelser, punkt 34.1.3 annet ledd';
const brevet = (avsnitt: Avsnitt[]) => avsnitt.map((a) => a.laast).join('\n\n');

describe('tabellen over de krevde beløpene i vederlagskravet (LV-U97 punkt 6)', () => {
  it('med én post med tilbud står beløpet i tabellen og ikke i en setning, og posten har ikke noen egen del', () => {
    const avsnitt = kravet([tilbudet('Ny fundamentering', 125000)]);
    // KA-U61: raden sier at posten er et tilbud, med bestemmelsen.
    expect(tabellen(avsnitt)).toEqual([
      OVERSKRIFTENE,
      ['P1', 'Ny fundamentering', TILBUD, kr('125 000')],
    ]);
    expect(avsnitt.map((a) => [a.punkt, a.overskrift])).toEqual([
      ['forholdet', '1 Forholdet'],
      ['vederlagsjustering', '2 Vederlagsjustering'],
    ]);
    expect(brevet(avsnitt).split(kr('125 000'))).toHaveLength(2);
    expect(brevet(avsnitt)).not.toContain('tilbyr');
  });

  it('en post uten fast sum har oppgjørsformen i raden, med anslaget under, og summen står bare med minst to beløp', () => {
    const avsnitt = kravet([tilbudet('Graving', 125000), regning, enhetspriser]);
    expect(tabellen(avsnitt)).toEqual([
      OVERSKRIFTENE,
      ['P1', 'Graving', TILBUD, kr('125 000')],
      ['P2', 'Pumping', 'Regningsarbeid punkt 34.4', 'Etter regning'],
      ['P3', 'Spunt', 'Enhetspriser punkt 34.3.1', 'Etter enhetspriser'],
    ]);
    // KA-U66: overslaget og anslaget har sine egne navn, og står ikke som det krevde.
    expect(brevet(avsnitt)).toContain(`Etter regning\n\nKostnadsoverslag ${kr('20 000')}`);
    expect(brevet(avsnitt)).toMatch(
      new RegExp(`Etter enhetspriser\\n\\nAnslag ${kr('30 000')}(\\n|$)`)
    );

    // Kontrollsak: med to poster med beløp står summen sist.
    expect(tabellen(kravet([tilbudet('Graving', 125000), tilbudet('Rør', 25000)]))).toEqual([
      OVERSKRIFTENE,
      ['P1', 'Graving', TILBUD, kr('125 000')],
      ['P2', 'Rør', TILBUD, kr('25 000')],
      ['', 'Sum krevd med fast beløp', '', kr('150 000')],
    ]);
  });

  it('den særskilte vederlagsjusteringen er en rad, med oppgjørsformen når den ikke har fast sum (svar 3 A)', () => {
    const fast = kravet([
      tilbudet('Graving', 100000),
      {
        beskrivelse: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
        saerskilt: 'produktivitet',
        oppgjoersform: 'tilbud',
        beloep: 40000,
      },
    ]);
    expect(tabellen(fast)?.slice(1)).toEqual([
      ['P1', 'Graving', TILBUD, kr('100 000')],
      ['P2', SAERSKILT, TILBUD, kr('40 000')],
      ['', 'Sum krevd med fast beløp', '', kr('140 000')],
    ]);
    const uten = kravet([
      tilbudet('Graving', 100000),
      {
        beskrivelse: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
        saerskilt: 'produktivitet',
        oppgjoersform: 'regningsarbeid',
      },
    ]);
    expect(tabellen(uten)?.slice(1)).toEqual([
      ['P1', 'Graving', TILBUD, kr('100 000')],
      ['P2', SAERSKILT, 'Regningsarbeid punkt 34.4', 'Etter regning'],
    ]);
  });

  it('kravpostens henvisning til prisnummer står i raden', () => {
    expect(tabellen(kravet([tilbudet('Graving', 100000, '12.3')]))?.[1]?.[1]).toBe(
      'Graving PNS 12.3'
    );
    // Codex-review av #2774: cellen er én linje, så kjernen kan lese sin egen tabell (MM-U2).
    expect(tabellen(kravet([tilbudet('Graving', 100000, '12.3\tA')]))?.[1]?.[1]).toBe(
      'Graving PNS 12.3 A'
    );
  });

  it('kolonnen «Krevd» i kravet er den samme som i byggherrens svar', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskrav([tilbudet('Graving', 125000), regning, tilbudet('Rør', 25000)]));
    const krevd = (rad: Journalrad) => {
      const [overskriftene, ...rader] = tabellen(tekst(rad))!;
      return rader.map((r) => r[overskriftene!.indexOf('Krevd')]);
    };
    const krav = krevd(s.journal.at(-1)!);
    const brev = s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(s, {
          P1: { vurdering: 'delvis', godkjent_beloep: 100000, aksepterer: true },
          P2: { aksepterer: true, varslet_i_tide: true },
          // OV-U137: «Krevd» gjengir kravet også når tilbudet ikke er akseptert.
          P3: { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
        }),
      ],
    });
    expect(krav).toEqual([kr('125 000'), 'Etter regning', kr('25 000'), kr('150 000')]);
    expect(krevd(brev)).toEqual(krav);
  });
});
