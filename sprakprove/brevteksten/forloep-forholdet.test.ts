import { it } from 'vitest';
import {
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  tilbud,
} from '../../kjerne/tester/brevsak.ts';
import {
  aksept,
  brev,
  brevet,
  dager,
  FORESPORSEL,
  lagtTil,
  paaForholdet,
  paaKravet,
  proev,
  revisjon,
  skrivUt as p,
} from './oppsett.ts';
const vis = (navn: string, f: () => void) =>
  it(navn, () => {
    try {
      f();
    } catch (e) {
      p(navn + ' KASTET', String(e).slice(0, 600));
    }
  });
const krav = (b: number) => ({ type: 'krav', spor: 'vederlag', innhold: tilbud(b) });
import { P1 } from '../../kjerne/tester/klient.ts';
const delvis = (b: number) =>
  P1({ vurdering: 'delvis', godkjent_beloep: b, aksepterer: true }) as Record<string, unknown>;

vis('F1 3450', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE); // 2.
  s.send('BH', brev(paaForholdet(s, 'avslaatt'))); // 3.
  s.send('TE', aksept(s, 'forhold')); // 4.
  dager(s, 5); // 5-9
  p('F1 krav', proev(s, 'TE', lagtTil(krav(50000), 6)));
  p('F1 paaberopelse vises', s.u().spor.forhold.krav.length);
  p('F1 svar', proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis(20000)))));
  const id = s.u().spor.vederlag.sisteSvar!.id;
  p('F1 aksept uten ny paaberopelse', s.vis('TE', aksept(s, 'vederlag', id)));
  p('F1 ny paaberopelse', proev(s, 'TE', PAABEROPELSE));
  p('F1 subs', s.u().spor.vederlag.subsidiaer);
  p('F1 aksept etter ny paaberopelse', proev(s, 'TE', aksept(s, 'vederlag', id)));
});

vis('F3 tidligere svar, eldre innsigelse', () => {
  // Svaret lagt til uten standpunkt til varselet (VS-U119); innsigelsen fra foer. 'innsigelsenFoerSvaret'
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
  const b = lagtTil(brev(paaForholdet(s, 'avslaatt', true)), 4);
  const c = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 5);
  const g = lagtTil(brev(paaForholdet(s, 'avslaatt', undefined)), 7);
  dager(s, 7);
  for (const [n, k] of [
    ['c', c],
    ['b', b],
    ['a', a],
    ['g', g],
  ] as const)
    p('F3 ' + n, proev(s, 'BH', k));
  p('F3 grunnlag', s.u().spor.forhold.gjeldendeSvar?.beslutningsgrunnlag);
  p('F3 krav', proev(s, 'TE', krav(50000)));
});
vis('F3b i rekkefoelge', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
  const b = lagtTil(brev(paaForholdet(s, 'avslaatt', true)), 4);
  const c = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 5);
  const g = lagtTil(brev(paaForholdet(s, 'avslaatt', undefined)), 7);
  dager(s, 7);
  for (const [n, k] of [
    ['a', a],
    ['b', b],
    ['c', c],
    ['g', g],
  ] as const)
    p('F3b ' + n, proev(s, 'BH', k));
  p('F3b krav', proev(s, 'TE', krav(50000)));
});
vis('F3c lagt til etter at svaret var lagt til', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
  const g = lagtTil(brev(paaForholdet(s, 'avslaatt', undefined)), 7);
  dager(s, 7);
  p('F3c g', proev(s, 'BH', g));
  p('F3c a', proev(s, 'BH', a));
  p('F3c krav', proev(s, 'TE', krav(50000)));
});
vis('F4 eldre svar lagt til etter nyere fra loesningen', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const eldst = lagtTil(brev(paaForholdet(s, 'avslaatt', true)), 3);
  dager(s, 3);
  s.send('BH', brev(paaForholdet(s, 'godkjent', false)));
  p('F4', proev(s, 'BH', eldst));
  p('F4 krav', proev(s, 'TE', krav(50000)));
  p('F4 svar', proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis(20000)))));
});
vis('F5 fristsvar, bare kravet, etter eldre avslag', () => {
  const s = sakMedKrav();
  s.send('BH', brev(paaForholdet(s, 'avslaatt', false)));
  p(
    'F5 svar',
    proev(
      s,
      'BH',
      brev(
        paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }),
        paaKravet(s, 'vederlag', delvis(20000))
      )
    )
  );
});
