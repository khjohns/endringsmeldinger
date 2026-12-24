import { it } from 'vitest';
import {
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  tilbud,
  FRIST_FULLT,
  type Data,
} from '../../kjerne/tester/brevsak.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { P1 } from '../../kjerne/tester/klient.ts';
import {
  aksept,
  brev,
  dager,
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
const SVIKT = {
  ...PAABEROPELSE,
  innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
};
const V = (dag: number, h: Data) => lagtTil({ type: 'varsel', varsler: [h] }, dag);
const prod = (dato?: string) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    produktivitet: { oppgjoersform: 'tilbud', beloep: 80000 },
    ...(dato ? { klar_over_utgiftene: dato } : {}),
  },
});
vis('F1 kunnskapsdatoen i svaret', () => {
  const s = sak();
  s.send('TE', SVIKT);
  dager(s, 3);
  s.send('TE', V(5, { hjemmel: '34.1.3', klar_over_utgiftene: '2026-10-01' }));
  p('F1 krav', proev(s, 'TE', prod()));
  p('F1 krav 2', proev(s, 'TE', prod('2026-10-01')));
  const vurdering = {
    hovedkrav_varslet_i_tide: true,
    kravposter: [],
    produktivitet_vurdering: 'delvis',
    produktivitet_godkjent_beloep: 50000,
    produktivitet_varslet_i_tide: false,
    produktivitet_begrenset_beloep: 10000,
    produktivitet_aksepterer: true,
  };
  p('F1 svar', proev(s, 'BH', brev(paaKravet(s, 'vederlag', vurdering))));
});
vis('F2 ogsaa 34.1.2', () => {
  const s = sak();
  s.send('TE', SVIKT);
  p(
    'F2 varsel',
    proev(s, 'TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid: 'Peling' }] })
  );
  p(
    'F2 varsel 2',
    proev(s, 'TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid: 'Spreng' }] })
  );
  p('F2 krav', proev(s, 'TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(5000) }));
});
vis('F3 gir opp innsigelsen naar innsigelsen er lagt til ute av rekkefoelge', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
  const b = lagtTil(brev(paaForholdet(s, 'avslaatt', true)), 5);
  dager(s, 5);
  s.send('BH', b);
  s.send('BH', a);
  p('F3 ny versjon', proev(s, 'TE', PAABEROPELSE).slice(0, 60));
  p('F3 i tide', s.vis('BH', brev(paaForholdet(s, 'avslaatt', true))));
  p('F3 for sent', s.vis('BH', brev(paaForholdet(s, 'avslaatt', false))));
});
vis('F4 et svar som sier i tide uten at brevet sier det, og saa innsigelsen', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
  dager(s, 3);
  p('F4 svar 6.', proev(s, 'BH', brev(paaForholdet(s, 'avslaatt', true))));
  p('F4 innsigelsen av 3. legges til', proev(s, 'BH', a));
  p('F4 ny versjon', proev(s, 'TE', PAABEROPELSE).slice(0, 60));
  p('F4 i tide i neste svar', s.vis('BH', brev(paaForholdet(s, 'avslaatt', true))));
  p('F4 for sent i neste svar', s.vis('BH', brev(paaForholdet(s, 'avslaatt', false))));
});
vis('F5 godtatt avslag lagt til foerst senere, aksept av fristsvaret', () => {
  // 3450 uten noe lagt til: finnes et forloep bare i loesningen?
  const s = sakMedKrav();
  s.send(
    'BH',
    brev(paaForholdet(s, 'avslaatt'), paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))
  );
  const id = s.u().spor.frist.sisteSvar!.id;
  s.send('TE', aksept(s, 'forhold'));
  s.send('TE', PAABEROPELSE);
  p('F5 aksept av svaret paa det bortfalte kravet', s.avvisning('TE', aksept(s, 'frist', id)));
});
