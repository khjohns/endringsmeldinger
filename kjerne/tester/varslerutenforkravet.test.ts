/**
 * Varselet etter punkt 34.3.3 eller 34.4 når kravposten har fast sum (#3710): svaret på kravet tar
 * ikke stilling til det, og byggherren svarer på det for seg (VS-U146 punkt 16 og VS-U187).
 */

import { describe, expect, it } from 'vitest';
import { varslerUtenforKravet } from '../spor/vederlag/visning.ts';
import {
  gjeldende,
  HJEMLER,
  type Hjemmel,
  idene,
  innsigelseUtenVarsel,
  kravet,
  medVarsler,
  type Post,
  type Sak,
  svaretPaaKravet,
  svaretPaaVarselet,
  TREKKET,
} from './innsigelsessak.ts';
import { PAABEROPELSE, sak } from './brevsak.ts';
import { varselIDokument } from './rettetvarsel.ts';

const meldt = (s: Sak) =>
  varslerUtenforKravet(s.u()).map(({ id, besvares, poster }) => ({
    id,
    besvares,
    poster: poster.map((p) => p.betegnelse),
  }));
const krev = (s: Sak, hjemmel: Hjemmel, poster: readonly Post[]) =>
  s.send('TE', kravet(hjemmel, poster));
const FAST = { hjemmel: null } as const;

/** P1 er krevd etter regelen varselet gjelder, og så som fast sum. */
function endretTilFastSum(hjemmel: Hjemmel, foerFastSum?: (s: Sak, varsel: string) => void) {
  const { s, varsler } = medVarsler(hjemmel);
  const varsel = varsler[0]!;
  krev(s, hjemmel, [{ varsel }]);
  foerFastSum?.(s, varsel);
  const [id] = idene(s);
  krev(s, hjemmel, [{ id, ...FAST }]);
  return { s, varsel, id: id! };
}

describe.each(HJEMLER)('varselet etter punkt %s når kravposten får fast sum (#3710)', (hjemmel) => {
  const forP1 = (id: string) => [{ id, besvares: 'for_seg', poster: ['P1'] }];

  it('byggherren får vite at varselet må besvares for seg, og kan gjøre det', () => {
    const { s, varsel } = endretTilFastSum(hjemmel);
    expect(meldt(s)).toEqual(forP1(varsel));
    expect(s.avvist('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent'))).toBeNull();
  });

  it('en innsigelse fra før kravposten fikk fast sum, fjerner ikke varselet fra lista', () => {
    const { s, varsel } = endretTilFastSum(hjemmel, (sak) =>
      sak.send('BH', svaretPaaKravet(sak, ['for sent']))
    );
    expect(meldt(s)).toEqual(forP1(varsel));
  });

  it('varselet er ikke med mens kravposten bygger på det', () => {
    const { s, varsler } = medVarsler(hjemmel);
    krev(s, hjemmel, [{ varsel: varsler[0] }]);
    expect(meldt(s)).toEqual([]);
  });

  it('varselet er ikke med når en annen kravpost fortsatt bygger på det', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const varsel = varsler[0]!;
    krev(s, hjemmel, [{ varsel }, { varsel }]);
    const [p1, p2] = idene(s);
    krev(s, hjemmel, [
      { id: p1, ...FAST },
      { id: p2, varsel },
    ]);
    expect(meldt(s)).toEqual([]);
  });

  it('et svar på varselet etter at kravposten fikk fast sum, gjelder også når beløpet endres', () => {
    const { s, varsel, id } = endretTilFastSum(hjemmel);
    s.send('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent'));
    expect(meldt(s)).toEqual([]);
    krev(s, hjemmel, [{ id, ...FAST }]);
    expect(meldt(s)).toEqual([]);
  });

  it('kravet som selv var varselet, besvares for seg når kravposten får fast sum', () => {
    const { s } = medVarsler(hjemmel, 0);
    krev(s, hjemmel, [{}]);
    const [id] = idene(s);
    krev(s, hjemmel, [{ id, ...FAST }]);
    const [varsel] = varslerUtenforKravet(s.u());
    expect(varsel).toMatchObject({ hjemmel, besvares: 'for_seg' });
    expect(s.avvist('BH', svaretPaaVarselet(hjemmel, varsel!.id, 'for sent'))).toBeNull();
  });

  it('varselet er med når det første kravet har fast sum og ikke viser til varselet', () => {
    const { s, varsler } = medVarsler(hjemmel);
    krev(s, hjemmel, [FAST]);
    expect(meldt(s)).toEqual([{ id: varsler[0], besvares: 'for_seg', poster: [] }]);
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0]!, 'for sent'));
    expect(meldt(s)).toEqual([]);
  });

  it('et varsel sendt etter kravet, er ikke med', () => {
    const { s } = medVarsler(hjemmel, 0);
    krev(s, hjemmel, [FAST]);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Graving' }] });
    expect(meldt(s)).toEqual([]);
  });

  it('en kravpost med fast sum som viser til varselet, hindrer ikke svaret på varselet', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const varsel = varsler[0]!;
    const k = kravet(hjemmel, [FAST]) as {
      innhold: { kravposter: Record<string, unknown>[] };
    };
    k.innhold.kravposter[0]!.varsler = [{ hjemmel, varsel }];
    s.send('TE', k);
    expect(gjeldende(s).innhold).toMatchObject({ kravposter: [{ varsler: [{ id: varsel }] }] });
    expect(meldt(s)).toEqual(forP1(varsel));
    expect(s.avvist('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent'))).toBeNull();
  });

  it.each(['vist til i kravet', 'ikke vist til'])(
    'varselet i et dokument, %s, tas opp i et innlegg (OV-U150 punkt 6)',
    (navn) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const { valg } = varselIDokument(s, hjemmel);
      const vistTil = navn === 'vist til i kravet';
      if (vistTil) {
        const k = kravet(hjemmel, [{}]) as { innhold: { kravposter: Record<string, unknown>[] } };
        k.innhold.kravposter[0]!.varsler = [{ hjemmel, ...valg }];
        s.send('TE', k);
      }
      krev(s, hjemmel, [{ ...(vistTil ? { id: idene(s)[0] } : {}), ...FAST }]);
      expect(varslerUtenforKravet(s.u())).toMatchObject([
        { id: valg.varsel, hjemmel, sted: valg.dokument, besvares: 'innlegg' },
      ]);
      expect(s.avvist('BH', svaretPaaVarselet(hjemmel, valg.varsel, 'for sent'))).toBe(
        'INGEN_VARSEL'
      );
    }
  );

  it('rettes dokumentet med varselet etter kravet, er varselet fortsatt med', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const retter = varselIDokument(s, hjemmel);
    krev(s, hjemmel, [FAST]);
    const rettet = varselIDokument(s, hjemmel, { retter });
    expect(varslerUtenforKravet(s.u())).toMatchObject([
      { hjemmel, sted: rettet.hendelse, besvares: 'innlegg' },
    ]);
  });

  it('varselet er med når en annen kravpost bygger på et annet varsel etter samme punkt', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    krev(s, hjemmel, [FAST, { varsel: varsler[1] }]);
    expect(meldt(s)).toEqual([{ id: varsler[0], besvares: 'for_seg', poster: [] }]);
  });

  it('varselet er med når kravposten har brukt det samme brevet etter det andre punktet', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const varsel = varsler[0]!;
    const annet = HJEMLER.find((h) => h !== hjemmel)!;
    krev(s, annet, [{ varsel }]);
    krev(s, annet, [{ id: idene(s)[0], ...FAST }]);
    expect(varslerUtenforKravet(s.u())).toContainEqual(
      expect.objectContaining({ id: varsel, hjemmel, besvares: 'for_seg' })
    );
  });

  it.each(['varselet i et eget brev', 'kravet som selv var varselet'])(
    'trekkes kravet og sendes på nytt med fast sum, er %s med (VS-U146 punkt 16)',
    (navn) => {
      const iEgetBrev = navn === 'varselet i et eget brev';
      const { s, varsler } = medVarsler(hjemmel, iEgetBrev ? 1 : 0);
      krev(s, hjemmel, [iEgetBrev ? { varsel: varsler[0] } : {}]);
      s.send('TE', TREKKET);
      krev(s, hjemmel, [FAST]);
      const [varsel, ...flere] = varslerUtenforKravet(s.u());
      expect(flere).toEqual([]);
      expect(varsel).toMatchObject({ hjemmel, besvares: 'for_seg', poster: [] });
      s.send('BH', svaretPaaVarselet(hjemmel, varsel!.id, 'for sent'));
      expect(meldt(s)).toEqual([]);
    }
  );

  it('varselet for en kravpost som er trukket for seg, er ikke med', () => {
    const { s, varsler } = medVarsler(hjemmel);
    krev(s, hjemmel, [{ varsel: varsler[0] }, FAST]);
    const [p1, p2] = idene(s);
    s.send('TE', kravet(hjemmel, [{ id: p2, ...FAST }], [p1!]));
    expect(meldt(s)).toEqual([]);
  });
});

describe('innsigelsen etter punkt 34.3.3 mot en kravpost uten et varsel (VS-U189, IK-07)', () => {
  it('byggherren får vite at innsigelsen må stå i et innlegg når kravposten får fast sum', () => {
    const s = innsigelseUtenVarsel();
    expect(varslerUtenforKravet(s.u())).toMatchObject([
      {
        hjemmel: '34.3.3',
        besvares: 'innlegg',
        innsigelse: 'mangler',
        poster: [{ betegnelse: 'P1' }],
      },
    ]);
  });

  it('har byggherren siden svart at de ikke har innsigelsen, er den ikke med', () => {
    const s = innsigelseUtenVarsel([
      { varslet_i_tide: false, mener_om_varselet: 'mangler' },
      { varslet_i_tide: true },
    ]);
    expect(varslerUtenforKravet(s.u())).toEqual([]);
  });

  it('et varsel sendt etter at kravposten fikk fast sum, skjuler ikke innsigelsen', () => {
    const s = innsigelseUtenVarsel();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid: 'Spunting' }] });
    expect(varslerUtenforKravet(s.u())).toMatchObject([{ innsigelse: 'mangler' }]);
  });
});
