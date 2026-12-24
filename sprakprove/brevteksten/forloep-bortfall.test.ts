import { it } from 'vitest';
import {
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  KLAR_OVER,
  sak,
  sakMedKrav,
  tilbud,
  utenFelt,
} from '../../kjerne/tester/brevsak.ts';
import { P1 } from '../../kjerne/tester/klient.ts';
import {
  aksept,
  brev,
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
const delvis = (b: number) =>
  P1({ vurdering: 'delvis', godkjent_beloep: b, aksepterer: true }) as Record<string, unknown>;

vis('G1 foresporsel etter godtatt avslag og ny paaberopelse', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', brev(paaForholdet(s, 'avslaatt', false)));
  s.send('TE', aksept(s, 'forhold'));
  s.send('TE', PAABEROPELSE);
  p('G1', proev(s, 'BH', FORESPORSEL));
});
vis('G2 foresporsel etter trekk og ny paaberopelse', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', brev(paaForholdet(s, 'avslaatt', false)));
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  s.send('TE', PAABEROPELSE);
  p('G2', proev(s, 'BH', FORESPORSEL));
});
vis('G3 innsigelsen etter 33.4 mot et varsel som er falt bort', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'fristvarsel' });
});
vis('G4 stille svar lagt til foer og etter innsigelsen, svaret paa kravet', () => {
  for (const orden of ['innsigelsen foerst', 'svaret foerst']) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
    const stille = paaForholdet(s, 'avslaatt', undefined);
    dager(s, 7);
    if (orden === 'svaret foerst') {
      p(orden, proev(s, 'BH', lagtTil(brev(stille), 7)));
      p(orden, proev(s, 'BH', a));
    } else {
      p(orden, proev(s, 'BH', a));
      p(orden, proev(s, 'BH', lagtTil(revisjon(s.u().spor.forhold.sisteSvar!.id, stille), 7)));
    }
    s.send('TE', krav(50000));
    p('G4 ' + orden, proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis(20000)))));
  }
});
vis('G5 usagt i tide', () => {
  // Svaret fra loesningen sier ikke noe om varselet. Innsigelsen av 3. oktober legges til etterpaa.
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
  dager(s, 3);
  p('G5 svar', proev(s, 'BH', brev(paaForholdet(s, 'avslaatt', true))));
  p('G5 a', proev(s, 'BH', a));
  s.send('TE', krav(50000));
  p('G5 svar paa kravet', proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis(20000)))));
  p('G5 ny paaberopelse', proev(s, 'TE', PAABEROPELSE));
  p('G5 nytt svar', proev(s, 'BH', brev(paaForholdet(s, 'avslaatt', true))));
});
vis('G6 frafall, ny versjon, svar paa krav', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', brev(paaForholdet(s, 'paalegg_frafalt', true)));
  p('G6 ny versjon', proev(s, 'TE', PAABEROPELSE));
  p('G6 krav', proev(s, 'TE', krav(50000)));
  p('G6 svar', proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis(20000)))));
});
vis('G7 godkjent v1, ny versjon ubesvart', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', brev(paaForholdet(s, 'godkjent', false)));
  s.send('TE', PAABEROPELSE);
  p('G7 krav', proev(s, 'TE', krav(50000)));
  p('G7 svar', proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis(20000)))));
  p('G7 aksept', proev(s, 'TE', aksept(s, 'vederlag')));
});
vis('G8 datoopplysninger, eldre paaberopelse lagt til', () => {
  const s = sak();
  dager;
  s.send('TE', PAABEROPELSE); // 2.
  const eldre = lagtTil(
    { ...PAABEROPELSE, innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-20' } },
    1
  );
  p('G8 eldre', proev(s, 'TE', eldre));
  p('G8 datoer', s.u().datoopplysninger);
  p(
    'G8 kjede',
    s.u().spor.forhold.krav.map((k) => [k.dokument, k.erstatter])
  );
  p('G8 ny versjon 25', proev(s, 'TE', PAABEROPELSE));
  p(
    'G8 ny versjon 20',
    proev(s, 'TE', {
      ...PAABEROPELSE,
      innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-20' },
    })
  );
});
vis('G9 eldre krav lagt til', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  dager(s, 3);
  s.send('TE', krav(50000)); // 6.
  p('G9 eldre', proev(s, 'TE', lagtTil(krav(30000), 4)));
  p(
    'G9 kjede',
    s.u().spor.vederlag.krav.map((k) => [k.dokument, k.erstatter])
  );
  p('G9 ny', proev(s, 'TE', krav(70000)));
  p('G9 trekk', proev(s, 'TE', { type: 'trekk', spor: 'vederlag' }));
});
vis('G10 aksept naar forholdet senere avslaas', () => {
  const s = sakMedKrav();
  s.send(
    'BH',
    brev(
      paaForholdet(s, 'godkjent', false),
      paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 })
    )
  );
  p('G10 forholdet godkjent, for sent varsel', s.vis('TE', aksept(s, 'frist')));
  const id = s.u().spor.frist.sisteSvar!.id;
  s.send('BH', revisjon(s.u().spor.forhold.gjeldendeSvar!.id, paaForholdet(s, 'godkjent', true)));
  p('G10 etter at innsigelsen er gitt opp', s.vis('TE', aksept(s, 'frist', id)));
});
