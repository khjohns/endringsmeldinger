import { expect, it } from 'vitest';
import { handlinger } from '../kommandoer/handlinger.ts';
import { varsleneForFristkravet } from '../utledning/varslene.ts';
import { FRIST_FULLT, FRISTKRAV, gjeldendeKrav, svar } from './brevsak.ts';
import { paaberopt } from './omleggingsforloep.ts';

it('et nytt varsel etter punkt 33.4 godtas uten å endre det sendte fristkravet (VS-U163 punkt 1 og 2)', () => {
  const s = paaberopt();
  s.send('TE', FRISTKRAV);
  const krav = s.krav('frist');
  const varsel = { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
  expect(s.avvisning('TE', varsel)).toBeNull();
  expect(handlinger(s.u(), 'TE')).toContain('sende_varsel:frist');
  const rad = s.send('TE', varsel);
  expect(rad.data.utsagn).toMatchObject([{ art: 'varsel', hjemmel: '33.4' }]);
  const u = s.u();
  const etter = gjeldendeKrav(u, 'frist');
  expect(etter.id).toBe(krav);
  expect(varsleneForFristkravet(u, etter).map((v) => v.id)).toEqual([krav]);
});

it.each([
  { tid: 'for sent', iTide: false, godkjent: 5 },
  { tid: 'i tide', iTide: true, godkjent: 15 },
])(
  'svaret på fristkravet bevarer byggherrens standpunkt om at spesifiseringen kom $tid (KA-18b og KA-18c, VS-U165)',
  ({ iTide, godkjent }) => {
    const s = paaberopt();
    s.send('TE', FRISTKRAV);
    const krav = s.krav('frist');
    const vurdering = {
      ...FRIST_FULLT[0],
      spesifisert_krav_ok: iTide,
      dager: 15,
      ...(!iTide && { dager_maatte_forstaa: 5 }),
    };
    const resultat = { resultat: 'delvis_godkjent', godkjent_dager: godkjent };
    const brev = { type: 'brev', svar: [svar('frist', krav, vurdering, resultat)] };
    expect(s.avvisning('BH', brev)).toBeNull();
    s.send('BH', brev);
    const svaret = s.u().spor.frist.gjeldendeSvar;
    expect(svaret?.gjelder).toBe(krav);
    expect(svaret?.standpunkter.filter((p) => p.art === 'spesifisering')).toMatchObject([
      { gjelder: krav, hjemmel: '33.6.1', iTide },
    ]);
    expect(svaret?.utregning.frister).toMatchObject([{ godkjent_dager: godkjent }]);
  }
);
