/**
 * Datoene ved spørsmålet om varselet, som skjemaene viser (`datoeneVedVarselet`, G-10 i BF-52):
 * når totalentreprenøren ble klar over forholdet, det første varselet og kravet, med brevene.
 */

import { describe, expect, it } from 'vitest';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { type Data, KLAR_OVER, PAABEROPELSE, sak, tilbud } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

/** Påberopelsen av svikt sendes 2. oktober, og hvert brev etter den dagen etter det forrige. */
function paaberopt() {
  const s = sak();
  const innhold = { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER };
  return { s, paaberopelsen: s.send('TE', { ...PAABEROPELSE, innhold }) };
}
const varsle = (s: Sak, hjemmel: '34.4' | '34.1.2') => {
  const rad = s.send('TE', {
    type: 'send_varsel',
    varsler: [hjemmel === '34.4' ? { hjemmel, arbeid: 'Riving' } : { hjemmel }],
  });
  return { dokument: rad.event_id, id: (rad.data.utsagn as Data[])[0]!.id as string };
};

describe('datoen totalentreprenøren ble klar over forholdet', () => {
  function korrigert() {
    const { s, paaberopelsen } = paaberopt();
    const korrigeringen = s.send('TE', {
      type: 'korrigering',
      gjelder: s.krav('forhold'),
      klar_over_forholdet: '2026-09-20',
    });
    return { u: s.u(), paaberopelsen, korrigeringen };
  }

  it('er den siste opplysningen, med brevet den står i (MM-U59 punkt 10)', () => {
    const { u, korrigeringen } = korrigert();
    expect(datoeneVedVarselet(u, '34.1.2').klarOver).toMatchObject({
      dato: '2026-09-20',
      dokument: korrigeringen.event_id,
    });
  });

  it('er ikke datoen pålegget ble mottatt', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const datoene = (felt?: 'paalegg_mottatt') =>
      datoeneVedVarselet(s.u(), '32.2', s.krav('forhold'), felt);
    expect(datoene().klarOver).toBeNull();
    expect(datoene('paalegg_mottatt').klarOver?.dato).toBe('2026-09-25');
  });
});

describe('varselet og kravet', () => {
  it('har varselet som ble sendt først, og kravet, hver med datoen og brevet (VS-U146 punkt 8 og 9, VS-U164)', () => {
    const { s } = paaberopt();
    varsle(s, '34.4');
    const varsel = varsle(s, '34.1.2');
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(125000, { viser_til: [{ varsel: varsel.id }] }),
    });
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const datoene = datoeneVedVarselet(s.u(), '34.1.2', krav.id);
    expect(datoene.varselet).toEqual({
      ...varsel,
      dato: '2026-10-04',
    });
    expect(datoene.kravet).toEqual({
      id: krav.id,
      dokument: krav.dokument,
      dato: '2026-10-05',
    });
  });

  it('etter punkt 34.1.2 er bare et eget varsel når saken gjelder en endring, ikke kravet (OV-U15)', () => {
    const varselet = (varslet: boolean) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const varsel = varslet ? varsle(s, '34.1.2') : null;
      s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
      return { varsel, lest: datoeneVedVarselet(s.u(), '34.1.2').varselet };
    };
    expect(varselet(false).lest).toBeNull();
    const { varsel, lest } = varselet(true);
    expect(lest?.id).toBe(varsel!.id);
  });

  it('kontrollsak: uten varsel og krav er begge tomme', () => {
    const datoene = datoeneVedVarselet(paaberopt().s.u(), '34.1.2');
    expect(datoene).toMatchObject({ varselet: null, kravet: null });
  });
});
