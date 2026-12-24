import { it } from 'vitest';
import {
  PAABEROPELSE,
  sak,
  sakMedKrav,
  tilbud,
  FRIST_FULLT,
  FRISTKRAV,
  utenFelt,
  type Data,
} from '../../kjerne/tester/brevsak.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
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
const FRISTEN = utenFelt(FRISTKRAV, 'varsel');
// 3450 bare med aksepten lagt til (SL-03)
vis('J1', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE); // 2.
  s.send('BH', brev(paaForholdet(s, 'avslaatt'))); // 3.
  dager(s, 1); // 4.
  p('J1 krav 5.', proev(s, 'TE', FRISTEN));
  p('J1 aksepten av 4. legges til', proev(s, 'TE', lagtTil(aksept(s, 'forhold'), 4)));
  p('J1 svar', proev(s, 'BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))));
  const id = s.u().spor.frist.sisteSvar!.id;
  p('J1 ny paab', proev(s, 'TE', PAABEROPELSE).slice(0, 90));
  p('J1 handling tilbys', s.avvisning('TE', aksept(s, 'frist', id)));
  p('J1 aksept', proev(s, 'TE', aksept(s, 'frist', id)));
});
// 33.4: innsigelsen mot et varsel lagt til i to brev, og foresporselen
vis('J2', () => {
  for (const snu of [false, true]) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const v = s.u().spor.frist.varsler['33.4']!.id;
    const S = (dag: number, iTide: boolean, erstatter?: string) =>
      lagtTil(
        {
          ...(erstatter ? { type: 'revisjon', erstatter } : { type: 'brev' }),
          svar: erstatter
            ? {
                spor: 'frist',
                gjelder: v,
                regelversjon: KJERNE.regler.versjon,
                vurderinger: { varslet_i_tide: iTide },
                resultat: {},
              }
            : [
                {
                  spor: 'frist',
                  gjelder: v,
                  regelversjon: KJERNE.regler.versjon,
                  vurderinger: { varslet_i_tide: iTide },
                  resultat: {},
                },
              ],
        } as Data,
        dag
      );
    dager(s, 4);
    if (snu) {
      p('J2 b', proev(s, 'BH', S(5, true)));
      p('J2 a', proev(s, 'BH', S(4, false)));
    } else {
      p('J2 a', proev(s, 'BH', S(4, false)));
      p(
        'J2 b',
        proev(
          s,
          'BH',
          S(
            5,
            true,
            s.u().spor.frist.svar.at(-1)?.id ??
              s
                .u()
                .journal.flatMap((h) => (h.art === 'dokument' ? h.dokument.svar : []))
                .at(-1)!.id
          )
        )
      );
    }
    p(
      'J2 foresporsel, snudd ' + snu,
      proev(s, 'BH', FORESPORSEL)
        .split('\n')
        .filter((l) => /fasthold|AVVIST/.test(l))
        .join('\n') || 'ingen innsigelse'
    );
  }
});
