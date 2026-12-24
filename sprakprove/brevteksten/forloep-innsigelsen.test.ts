import { it } from 'vitest';
import {
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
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
const kort = (t: string) =>
  t
    .split('\n')
    .filter((l) =>
      /fastholder|tilfellet|forutsett|gjelder bare|Tidligere svar|Byggherrens svar|AVVIST|gir opp|for sent|godtar|enig i|varsle|Forholdet|erstatter/.test(
        l
      )
    )
    .join('\n');

vis('H1 stille: grunnlaget', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
  const stille = paaForholdet(s, 'avslaatt', null);
  dager(s, 7);
  s.send('BH', a);
  s.send('BH', lagtTil(revisjon(s.u().spor.forhold.sisteSvar!.id, stille), 7));
  p('H1', s.u().spor.forhold.gjeldendeSvar);
  p('H1 fors', kort(proev(s, 'BH', FORESPORSEL)));
});
vis('H2 33.4-innsigelsen etter ny paaberopelse', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const v = s.u().spor.frist.varsler['33.4']!.id;
  p(
    'H2 svar',
    kort(
      proev(s, 'BH', {
        type: 'brev',
        svar: [
          {
            spor: 'frist',
            gjelder: v,
            regelversjon: s.u().spor.forhold && paaForholdet(s, 'avslaatt').regelversjon,
            vurderinger: { varslet_i_tide: false },
            resultat: {},
          },
        ],
      })
    )
  );
  p('H2 fors uten bortfall', kort(s.vis('BH', FORESPORSEL)?.join('\n') ?? 'avvist'));
  s.send('BH', brev(paaForholdet(s, 'avslaatt', true)));
  s.send('TE', aksept(s, 'forhold'));
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  p('H2 fors etter bortfall', kort(proev(s, 'BH', FORESPORSEL)));
});
vis('H3 33.4-innsigelsen, trekk av fristkravet', () => {
  const s = sakMedKrav();
  s.send(
    'BH',
    brev(
      paaForholdet(s, 'avslaatt', false),
      paaKravet(s, 'frist', { ...FRIST_FULLT[0], frist_varsel_ok: false, dager: 10 })
    )
  );
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  p('H3 ny paab', kort(proev(s, 'TE', PAABEROPELSE)));
  p('H3 fristkrav', proev(s, 'TE', utenFelt(FRISTKRAV, 'varsel')));
  p('H3 svar', proev(s, 'BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))));
});
vis('H4 godtatt avslag, nytt krav lagt til, uten ny paaberopelse: aksept og revisjon', () => {
  const s = sakMedKrav();
  s.send('BH', brev(paaForholdet(s, 'avslaatt'), paaKravet(s, 'vederlag', delvis(20000))));
  const id = s.u().spor.vederlag.sisteSvar!.id;
  s.send('BH', revisjon(s.u().spor.forhold.gjeldendeSvar!.id, paaForholdet(s, 'godkjent')));
  p('H4 aksept', proev(s, 'TE', aksept(s, 'vederlag', id)));
});
vis('H5 eldre avslag lagt til endrer reservasjonen', () => {
  // Byggherren godkjente 10. oktober utenfor loesningen, men det legges ikke til foer aksepten.
  const s = sakMedKrav();
  const eldre = lagtTil(brev(paaForholdet(s, 'avslaatt', true)), 5);
  dager(s, 3);
  s.send('BH', brev(paaForholdet(s, 'godkjent', true), paaKravet(s, 'vederlag', delvis(20000))));
  p('H5 eldre', proev(s, 'BH', eldre));
  p('H5 aksept', proev(s, 'TE', aksept(s, 'vederlag')));
});
vis('H6 kunnskapsdatoen', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const V = (dag: number, k: string) =>
    lagtTil({ type: 'varsel', varsler: [{ hjemmel: '34.1.3', klar_over_utgiftene: k }] }, dag);
  dager(s, 6);
  p('H6 nyest', proev(s, 'TE', V(6, '2026-10-01')));
  p('H6 eldst', proev(s, 'TE', V(4, '2026-09-20')));
  p('H6 v', [s.u().utenVirkning, s.u().spor.vederlag.varsler]);
  p(
    'H6 kunnskapsdato',
    proev(s, 'TE', {
      type: 'kunnskapsdato',
      gjelder: s.u().spor.vederlag.varsler['34.1.3']!.id,
      klar_over_utgiftene: '2026-10-02',
    })
  );
});

vis('H7 stille svar og innsigelse i begge rekkefoelger', () => {
  for (const orden of ['innsigelsen foerst', 'svaret foerst']) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const a = lagtTil(brev(paaForholdet(s, 'avslaatt', false)), 3);
    const stille = paaForholdet(s, 'avslaatt', null);
    dager(s, 7);
    if (orden === 'svaret foerst') {
      s.send('BH', lagtTil(brev(stille), 7));
      s.send('BH', a);
    } else {
      s.send('BH', a);
      s.send('BH', lagtTil(revisjon(s.u().spor.forhold.sisteSvar!.id, stille), 7));
    }
    p(
      'H7 lest med ' + orden,
      s.u().spor.forhold.gjeldendeSvar?.beslutningsgrunnlag.innsigelser_lest_med
    );
    p('H7 fors ' + orden, kort(s.vis('BH', FORESPORSEL)!.join('\n')));
    p('H7 krav ' + orden, proev(s, 'TE', krav(50000)));
    p('H7 svar ' + orden, proev(s, 'BH', brev(paaKravet(s, 'vederlag', delvis(20000)))));
    p('H7 aksept ' + orden, proev(s, 'TE', aksept(s, 'vederlag')));
  }
});
