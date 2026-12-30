/**
 * Journalraden i et brev med tre svar (HF-U1, formatet 7.2). Ved svikt er kravet det første
 * varselet etter punkt 34.1.2 her. Begge vurderingene skal lagres (KA-U4, VS-U164).
 */
import { randomUUID } from 'node:crypto';
import { standpunkter } from '../kommandoer/standpunkter.ts';
import { medKravpostIder } from './klient.ts';
import { expect, it } from 'vitest';
import {
  FRIST_FULLT,
  FRISTKRAV,
  KLAR_OVER,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  sak,
  sakMedKrav,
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
    const u = s.u();
    const krav = u.spor.vederlag.gjeldendeKrav!;
    const vurderinger = medKravpostIder(
      { ...VEDERLAG_DELVIS[0], hovedkrav_varslet_i_tide: iTide },
      krav
    );
    const bygde = standpunkter({ spor: 'vederlag', vurderinger }, krav, u, randomUUID);
    expect(bygde).toContainEqual(
      expect.objectContaining({
        art: 'rettidighet',
        hjemmel: '34.1.2',
        gjelder: vederlag,
        i_tide: iTide,
      })
    );
    const brev = {
      type: 'brev',
      svar: [
        svar('forhold', forhold, { resultat: 'godkjent' }),
        svar(
          'vederlag',
          vederlag,
          vurderinger,
          iTide ? VEDERLAG_DELVIS[1] : { resultat: 'avslaatt', godkjent_beloep: 0 }
        ),
        svar('frist', frist, FRIST_FULLT[0], FRIST_FULLT[1]),
      ],
    };
    expect(() => s.send('BH', brev)).not.toThrow();
    const lest = s.u();
    expect(lest.begrensninger).toEqual([]);
    expect(lest.spor.vederlag.gjeldendeSvar).toMatchObject({
      gjelder: vederlag,
      utregning: { godkjent_beloep: iTide ? 100000 : 0 },
    });
    expect(s.journal.at(-1)!.data.svar).toMatchObject([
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

it('standpunktene har ingen innsigelse etter 34.1.2 når regelen ikke gjelder (VS-U164, KA-U4)', () => {
  const s = sakMedKrav();
  const u = s.u();
  const krav = u.spor.vederlag.gjeldendeKrav!;
  const vurderinger = medKravpostIder(VEDERLAG_DELVIS[0], krav);
  const bygde = standpunkter({ spor: 'vederlag', vurderinger }, krav, u, randomUUID);
  expect(bygde).not.toContainEqual(expect.objectContaining({ hjemmel: '34.1.2' }));
  expect(bygde).toContainEqual(expect.objectContaining({ art: 'beloep', beloep: 100000 }));
  s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', krav.id, vurderinger, VEDERLAG_DELVIS[1])],
  });
  const lest = s.u().spor.vederlag.gjeldendeSvar!;
  expect(lest.standpunkter).not.toContainEqual(expect.objectContaining({ hjemmel: '34.1.2' }));
  expect(lest.utregning.godkjent_beloep).toBe(100000);
});
