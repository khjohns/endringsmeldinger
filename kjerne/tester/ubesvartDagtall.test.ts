import { expect, it } from 'vitest';
import { fristskjema } from '../spor/frist/kommando.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { FRISTKRAV, PAABEROPELSE, sak, svar } from './brevsak.ts';

it('null gir et ubesvart spørsmål om dagene byggherren måtte forstå, mens 0 er et svar (VS-U88 punkt 1, § 33.6.1)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', FRISTKRAV);
  const u = s.u();
  const krav = u.spor.frist.gjeldendeKrav!;
  const gjelder = innholdIFristen(krav).frister[0]!.id;
  const utkast = (dager: number | null) => ({
    ...svar(
      'frist',
      krav.id,
      {
        frist_varsel_ok: true,
        spesifisert_krav_ok: false,
        vilkar_oppfylt: true,
        frister: [{ dager: 20, dager_maatte_forstaa: dager }],
      },
      { frister: [{ gjelder, resultat: 'avslaatt', godkjent_dager: 0 }] }
    ),
    spor: 'frist' as const,
  });
  const brev = (dager: number | null) => ({ type: 'brev', svar: [utkast(dager)] });
  expect(fristskjema(utkast(0), u).ubesvart).toEqual([]);
  expect(s.avvisning('BH', brev(0))).toBeNull();
  expect(fristskjema(utkast(null), u).ubesvart).toEqual([
    { spoersmaal: 'dager_maatte_forstaa', gjelder },
  ]);
  expect(s.avvisning('BH', brev(null))).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining('dager_maatte_forstaa: mangler (punkt 33.6.1)'),
  });
});
