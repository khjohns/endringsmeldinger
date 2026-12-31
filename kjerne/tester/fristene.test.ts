/**
 * Fristene i en ny kravversjon mot de tidligere versjonene i sporet (KA-U76, KA-U79), og fristen
 * som står to ganger, så skjemaet kan markere raden (#2763 4b).
 */

import { describe, expect, it } from 'vitest';
import { fristeneIKravetStrider } from '../spor/frist/kommando.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { PAABEROPELSE, sak } from './brevsak.ts';

/** Kravet med fristen «7 Sluttfristen», som ikke er registrert, og raden den står i. */
function medSluttfristen() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ nummer: '7', navn: 'Sluttfristen', dager: 20 }] },
    utdypning: 'Fire uker.',
  });
  const rad = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0]!.id;
  return { s, rad };
}

const nyVersjon = (rad: string, navn: string) => ({
  innhold: {
    frister: [
      { id: rad, nummer: '7', navn: 'Delfristen', dager: 20 },
      { nummer: '7', navn, dager: 5 },
    ],
  },
});

describe('fristen som står to ganger i kravet (KA-U79, #2763 4b)', () => {
  it('#2763 4b: fristen fra forrige versjon får nytt navn, og en ny frist får det gamle: avvisningen gjelder den nye, på plass 1', () => {
    const { s, rad } = medSluttfristen();
    expect(fristeneIKravetStrider(nyVersjon(rad, 'Sluttfristen'), s.u())).toEqual({
      avvisning: {
        regel: 'FRISTENE',
        melding: 'Kravversjonen har fristen 7 Sluttfristen to ganger.',
      },
      grunn: 'har fristen 7 Sluttfristen to ganger',
      toGanger: 1,
    });
  });

  it('kontrollsak: med et tredje navn i den nye fristen strider fristene ikke', () => {
    const { s, rad } = medSluttfristen();
    expect(fristeneIKravetStrider(nyVersjon(rad, 'Milepælen'), s.u())).toBeNull();
  });

  it('en frist fra forrige versjon som mangler uten trekk, gir ingen frist som står to ganger (KA-U76)', () => {
    const { s } = medSluttfristen();
    const strid = fristeneIKravetStrider(
      { innhold: { frister: [{ nummer: '8', navn: 'Delfristen', dager: 5 }] } },
      s.u()
    );
    expect(strid?.toGanger).toBeNull();
    expect(strid?.avvisning.regel).toBe('FRISTENE');
  });
});

it('fristen i et trukket krav er den samme når den tas med igjen, og en annen frist er ny (VS-U137 punkt 22)', () => {
  const { s, rad } = medSluttfristen();
  s.send('TE', { type: 'trekk', spor: 'frist' });
  s.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: {
      frister: [
        { nummer: '7', navn: 'Sluttfristen', dager: 10 },
        { nummer: '8', navn: 'Delfristen', dager: 5 },
      ],
    },
    utdypning: 'To uker.',
  });
  const [samme, annen] = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister;
  expect(samme!.id).toBe(rad);
  expect(annen!.id).not.toBe(rad);
});
