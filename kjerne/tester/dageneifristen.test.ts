/**
 * Svaret som sier at kravet om antall dager kom for sent, har alltid dagene byggherren måtte forstå
 * (punkt 33.6.1 i NS 8407, OV-U150 punkt 1). En rad uten dem er ikke forstått (MM-U2).
 */

import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, gjeldendeKrav, PAABEROPELSE, sak, svar } from './brevsak.ts';

const FOR_SENT = { frist_varsel_ok: true, spesifisert_krav_ok: false, vilkar_oppfylt: true };

/** Kravet om 20 dager, som venter på svar. */
function medKravet() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
    utdypning: 'Grunnarbeidet tok lengre tid.',
  });
  return s;
}
/** Svaret som godkjenner alle dagene subsidiært. `prinsipalt` er dagene byggherren måtte forstå. */
const svaret = (s: ReturnType<typeof sak>, dagene: Data, prinsipalt = 0): Data => ({
  type: 'brev',
  svar: [
    svar(
      'frist',
      gjeldendeKrav(s.u(), 'frist').id,
      { ...FOR_SENT, frister: [{ dager: 20, ...dagene }] },
      {
        resultat: prinsipalt ? 'delvis_godkjent' : 'avslaatt',
        godkjent_dager: prinsipalt,
        subsidiaert_resultat: 'godkjent',
        subsidiaert_godkjent_dager: 20,
      }
    ),
  ],
});

describe('dagene byggherren måtte forstå (punkt 33.6.1)', () => {
  it('kommandoen avviser svaret uten dagene, og godtar 0 dager', () => {
    const s = medKravet();
    expect(s.avvisning('BH', svaret(s, {}))).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('dager_maatte_forstaa: mangler (punkt 33.6.1)'),
    });
    s.send('BH', svaret(s, { dager_maatte_forstaa: 0 }));
    expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
      frister: [{ resultat: 'avslaatt', godkjent_dager: 0, subsidiaert_godkjent_dager: 20 }],
    });
  });

  const grunnene = (journal: Journalrad[]) =>
    utledJournal(journal, KJERNE).begrensninger.map((b) => b.grunn);
  /** Raden for fristen i utregningen, og dagene byggherren måtte forstå. */
  const delene = (journal: Journalrad[]) => {
    const [lagret] = journal.at(-1)!.data.svar as Data[];
    const standpunktet = (lagret!.standpunkter as Data[]).find((x) => x.art === 'spesifisering')!;
    return {
      dagene: (standpunktet.maatte_forstaa as Data[])[0]!,
      rad: ((lagret!.utregning as Data).frister as Data[])[0]!,
    };
  };

  it.each<[string, (d: ReturnType<typeof delene>) => void, RegExp]>([
    ['dagene byggherren måtte forstå', ({ dagene }) => delete dagene.dager, /dager: mangler/],
    ['dagene i et lag', ({ rad }) => delete (rad.lag as Data[])[0]!.dager, /dager: mangler/],
    [
      'dagene og resultatet i det første laget',
      ({ rad }) => {
        delete rad.resultat;
        delete rad.godkjent_dager;
      },
      /(resultat|godkjent_dager): mangler/,
    ],
    [
      'noe tall for fristen',
      ({ dagene, rad }) => {
        delete dagene.dager;
        delete (rad.lag as Data[])[0]!.dager;
        delete rad.resultat;
        delete rad.godkjent_dager;
      },
      /mangler/,
    ],
  ])('leseren forstår ikke svaret uten %s, og forstår det med (MM-U2)', (_, endre, grunn) => {
    const s = medKravet();
    s.send('BH', svaret(s, { dager_maatte_forstaa: 5 }, 5));
    const journal = structuredClone(s.journal);
    expect(grunnene(journal)).toEqual([]);
    endre(delene(journal));
    expect(grunnene(journal)).toEqual([expect.stringMatching(grunn)]);
  });
});
