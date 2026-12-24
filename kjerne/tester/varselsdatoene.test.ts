/**
 * Datoene ved spørsmålet om varselet, som skjemaene viser (`datoeneVedVarselet`, G-10 i BF-52):
 * når totalentreprenøren ble klar over forholdet, det første varselet og kravet, med brevene.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, KLAR_OVER, PAABEROPELSE, sak, tilbud } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

/** Påberopelsen av svikt sendes 2. oktober, og hvert brev etter den dagen etter det forrige. */
function paaberopt() {
  const s = sak();
  const innhold = { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER };
  return { s, paaberopelsen: s.send('TE', { ...PAABEROPELSE, innhold }) };
}
const leggTilVarsel = (s: Sak, hjemmel: '34.4' | '34.1.2', sendt: string) => {
  const rad = s.send('TE', {
    type: 'varsel',
    ...SOM_BREV,
    varsler: [{ hjemmel }],
    sendt,
    dokumentasjon: [randomUUID()],
  });
  return { dokument: rad.event_id, id: (rad.data.utsagn as Data[])[0].id as string };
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
    expect(datoeneVedVarselet(sakenNaa(u), '34.1.2').klarOver).toMatchObject({
      dato: '2026-09-20',
      dokument: korrigeringen.event_id,
    });
  });

  it('er for et brev lagt til den siste opplysningen sendt til og med dagen (OV-U98, G-10 i BF-52)', () => {
    const { u, paaberopelsen, korrigeringen } = korrigert();
    const paa = (dag: string) => datoeneVedVarselet(sakenPaaDagen(u, dag), '34.1.2').klarOver;
    expect(paa('2026-10-02')).toMatchObject({
      dato: '2026-09-25',
      dokument: paaberopelsen.event_id,
    });
    expect(paa('2026-10-03')).toMatchObject({
      dato: '2026-09-20',
      dokument: korrigeringen.event_id,
    });
  });

  it('er ikke datoen pålegget ble mottatt', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const datoene = (felt?: 'paalegg_mottatt') =>
      datoeneVedVarselet(sakenNaa(s.u()), '32.2', s.krav('forhold'), felt);
    expect(datoene().klarOver).toBeNull();
    expect(datoene('paalegg_mottatt').klarOver?.dato).toBe('2026-09-25');
  });
});

describe('varselet og kravet', () => {
  it('har varselet som ble sendt først, og kravet, hver med datoen og brevet (VS-U86 punkt 8, VS-U98)', () => {
    const { s } = paaberopt();
    const varsel = leggTilVarsel(s, '34.4', '2026-10-01');
    leggTilVarsel(s, '34.1.2', '2026-10-02');
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const datoene = datoeneVedVarselet(sakenNaa(s.u()), '34.1.2', krav.id);
    expect(datoene.varselet).toEqual({
      ...varsel,
      dato: '2026-10-01',
      oppgitt: true,
      rettetI: null,
    });
    expect(datoene.kravet).toEqual({
      id: krav.id,
      dokument: krav.dokument,
      dato: '2026-10-05',
      oppgitt: false,
      rettetI: null,
    });
  });

  it('har datoen etter rettingen og brevet med den, og for et brev lagt til bare rettingene sendt til og med dagen (MM-U59 punkt 8, MM-U63)', () => {
    const { s } = paaberopt();
    const varsel = leggTilVarsel(s, '34.4', '2026-10-01');
    const rettingen = s.send('TE', { type: 'retting', gjelder: varsel.id, dato: '2026-10-02' });
    const paa = (dag: string | null) =>
      datoeneVedVarselet(sakenPaaDagen(s.u(), dag), '34.1.2').varselet;
    const rettet = { ...varsel, dato: '2026-10-02', oppgitt: true, rettetI: rettingen.event_id };
    expect(paa(null)).toEqual(rettet);
    expect(paa('2026-10-04')).toEqual(rettet);
    expect(paa('2026-10-03')).toEqual({
      ...varsel,
      dato: '2026-10-01',
      oppgitt: true,
      rettetI: null,
    });
  });

  it('etter punkt 34.1.2 er bare et eget varsel når saken gjelder en endring, ikke kravet (OV-U15)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    const varselet = () => datoeneVedVarselet(sakenNaa(s.u()), '34.1.2').varselet;
    expect(varselet()).toBeNull();
    const varsel = leggTilVarsel(s, '34.1.2', '2026-10-02');
    expect(varselet()?.id).toBe(varsel.id);
  });

  it('kontrollsak: uten varsel og krav er begge tomme', () => {
    const datoene = datoeneVedVarselet(sakenNaa(paaberopt().s.u()), '34.1.2');
    expect(datoene).toMatchObject({ varselet: null, kravet: null });
  });
});
