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
  /** FM-50. Begge tallene hører til den samme fristen. */
  const delene = (journal: Journalrad[]) => {
    const [lagret] = journal.at(-1)!.data.svar as Data[];
    const standpunkter = lagret!.standpunkter as Data[];
    return {
      dagene: standpunkter.find((x) => x.art === 'dager')!,
      spesifisering: standpunkter.find((x) => x.art === 'spesifisering')!,
      lagret,
    };
  };

  it.each<[string, (d: ReturnType<typeof delene>) => void, RegExp]>([
    [
      'dagene byggherren måtte forstå',
      ({ dagene }) => delete dagene.dager_maatte_forstaa,
      /dager_maatte_forstaa: mangler/,
    ],
    ['dagene ellers', ({ dagene }) => delete dagene.dager, /dager: mangler/],
    [
      'begge dagtallene',
      ({ dagene }) => {
        delete dagene.dager_maatte_forstaa;
        delete dagene.dager;
      },
      /dager: mangler/,
    ],
    [
      'standpunktet om spesifiseringen',
      ({ lagret }) => {
        lagret!.standpunkter = (lagret!.standpunkter as Data[]).filter(
          (p) => p.art !== 'spesifisering'
        );
      },
      /mangler standpunktet spesifisering/,
    ],
  ])('leseren forstår ikke svaret uten %s, og forstår det med (MM-U2)', (_, endre, grunn) => {
    const s = medKravet();
    s.send('BH', svaret(s, { dager_maatte_forstaa: 5 }, 5));
    const journal = structuredClone(s.journal);
    expect(grunnene(journal)).toEqual([]);
    endre(delene(journal));
    expect(grunnene(journal)).toEqual([expect.stringMatching(grunn)]);
  });

  it.each(['spesifisering', 'utregning'] as const)(
    'avviser en ekstra kopi av dagene i %s (FM-50)',
    (hvor) => {
      const s = medKravet();
      s.send('BH', svaret(s, { dager_maatte_forstaa: 5 }, 5));
      const journal = structuredClone(s.journal);
      expect(grunnene(journal)).toEqual([]);
      const { lagret, spesifisering, dagene } = delene(journal);
      if (hvor === 'spesifisering')
        spesifisering.maatte_forstaa = [{ frist: dagene.gjelder, dager: 5 }];
      else lagret!.utregning = { frister: [{ gjelder: dagene.gjelder, godkjent_dager: 5 }] };
      expect(grunnene(journal)).toEqual([expect.stringContaining('ukjent felt')]);
    }
  );
});
