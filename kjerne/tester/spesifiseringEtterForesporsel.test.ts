import { expect, it } from 'vitest';
import { skjemaForUtkastet } from '../kommandoer/svarskjema.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRIST_FULLT,
  FRISTKRAV,
  medFristen,
  somSvar,
  svar,
  utenFelt,
} from './brevsak.ts';
import { paaberopt } from './omleggingsforloep.ts';

function kravSomSvarerPaaForesporselen() {
  const s = paaberopt();
  s.send('BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Forsinket levering av tegninger.',
  });
  s.send('TE', somSvar(s, FRISTKRAV));
  return { s, krav: s.krav('frist'), vurdering: { ...FRIST_FULLT[0], foresporsel_svar_ok: true } };
}

it('fristskjemaet godtar «i tide» om spesifiseringen når kravet svarer på forespørselen (VS-U154)', () => {
  const { s, krav, vurdering } = kravSomSvarerPaaForesporselen();
  const skjema = skjemaForUtkastet(
    { ...svar('frist', krav, medFristen(vurdering)), spor: 'frist' },
    s.u(),
    KJERNE.regler
  );
  expect(skjema.ugyldig).toEqual([]);
  expect(skjema.ubesvart).toEqual([]);
});

it('byggherren kan svare at spesifiseringen kom i tide når fristkravet svarer på forespørselen (VS-U154)', () => {
  const { s, krav, vurdering } = kravSomSvarerPaaForesporselen();
  const brev = (v: Data) => ({
    type: 'brev',
    svar: [svar('frist', krav, v, FRIST_FULLT[1])],
  });
  expect(s.avvist('BH', brev(utenFelt(vurdering, 'spesifisert_krav_ok')))).toBe(
    'UGYLDIG_VURDERING'
  );
  expect(s.avvisning('BH', brev(vurdering))).toBeNull();
  s.send('BH', brev(vurdering));
  const svaret = s.u().spor.frist.gjeldendeSvar;
  expect(svaret?.standpunkter.find((p) => p.art === 'spesifisering')).toMatchObject({
    gjelder: krav,
    hjemmel: '33.6.1',
    iTide: true,
  });
});
