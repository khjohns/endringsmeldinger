/**
 * Journalraden i et brev med tre svar (HF-U1, formatet 7.2). Ved svikt er kravet det første
 * varselet etter punkt 34.1.2 her. Begge vurderingene skal lagres (KA-U4, VS-U164).
 */
import { expect, it } from 'vitest';
import {
  FRIST_FULLT,
  FRISTKRAV,
  KLAR_OVER,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  sak,
  svar,
  tilbud,
} from './brevsak.ts';

it.each([true, false])(
  'hvert svar viser til sitt krav og brevet lagrer standpunktet etter 34.1.2 med i_tide lik %s',
  (iTide) => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    s.send('TE', FRISTKRAV);
    const forhold = s.krav('forhold');
    const vederlag = s.krav('vederlag');
    const frist = s.krav('frist');
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', forhold, { resultat: 'godkjent' }),
        svar(
          'vederlag',
          vederlag,
          { ...VEDERLAG_DELVIS[0], hovedkrav_varslet_i_tide: iTide },
          iTide ? VEDERLAG_DELVIS[1] : { resultat: 'avslaatt', godkjent_beloep: 0 }
        ),
        svar('frist', frist, FRIST_FULLT[0], FRIST_FULLT[1]),
      ],
    });
    expect(rad.data.svar).toMatchObject([
      { spor: 'forhold', gjelder: forhold },
      {
        spor: 'vederlag',
        gjelder: vederlag,
        standpunkter: expect.arrayContaining([
          expect.objectContaining({
            art: 'rettidighet',
            hjemmel: '34.1.2',
            gjelder: vederlag,
            i_tide: iTide,
          }),
        ]),
      },
      { spor: 'frist', gjelder: frist },
    ]);
  }
);
