import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { etter, fristen, NY_SAK, vederlaget } from '../proeve/utfall.ts';
import type { Dokument } from '../proeve/format.ts';
import { kravet, lagSaken, svaret, TIL_KRAVET } from './proevesak.ts';

describe('prøven av kjernen (#3498)', () => {
  it('går fra påberopelsen til det partene er enige om', () => {
    const s = lagSaken();
    TIL_KRAVET(s);
    const k = s.send('TE', 20, kravet(s) as never);
    const b = s.send('BH', 27, svaret(s));
    expect(vederlaget(s.saken().stilling)).toEqual({ sammenfall: false });
    s.send('TE', 29, {
      type: 'legg_til_dokument',
      sendt: '2026-10-28',
      korrespondansetype: 'e_post',
      innhold: [{ avsender: 'TE', art: 'godtakelse', spor: 'vederlag' }],
    });
    expect(vederlaget(s.saken().stilling)).toEqual({ sammenfall: false });
    const g = s.send('TE', 30, {
      type: 'send_brev',
      aksept: {
        svar: s.saken().stilling.vederlag.svar!.id,
        foerst_gitt: s.saken().dokumenter[0].id,
      },
    });
    if (process.env.VIS) writeFileSync(process.env.VIS, [k, b, g].join('\n\n==========\n\n'));
    const u = vederlaget(s.saken().stilling);
    expect(u).toMatchObject({ sammenfall: true, grunn: 'godtatt', sum: 350000 });
    expect(u.sammenfall && u.poster.map((p) => [p.enige_om, p.gitt_opp])).toEqual([
      [{ beloep: 300000 }, undefined],
      [{ beloep: 50000 }, { beloep: 30000 }],
    ]);
  });

  it('gir sammenfall med en gang når hele kravet godkjennes uten innsigelse', () => {
    const s = lagSaken();
    TIL_KRAVET(s);
    s.send('TE', 20, kravet(s) as never);
    s.send('BH', 27, svaret(s, 'ingen'));
    expect(vederlaget(s.saken().stilling)).toMatchObject({ grunn: 'godkjent', sum: 380000 });
  });

  it('krever godtakelse på nytt når totalentreprenøren har godtatt et svar på kravet før (VS-U146 punkt 12)', () => {
    const s = lagSaken();
    TIL_KRAVET(s);
    s.send('TE', 20, kravet(s) as never);
    s.send('BH', 21, svaret(s));
    s.send('TE', 22, {
      type: 'send_brev',
      aksept: { svar: s.saken().stilling.vederlag.svar!.id },
    });
    s.send('BH', 23, svaret(s, 'ingen'));
    expect(s.saken().stilling.vederlag.svar!.godkjenner_alt).toBe(true);
    expect(vederlaget(s.saken().stilling)).toEqual({ sammenfall: false });
  });

  it('avviser et svar som ikke tar stilling til hvert varsel, og tall i feil rekkefølge', () => {
    const s = lagSaken();
    TIL_KRAVET(s);
    s.send('TE', 20, kravet(s) as never);
    const uten = structuredClone(svaret(s));
    uten.svar.vederlag.varsler.pop();
    expect(s.send('BH', 27, uten)).toBe('VARSELET_ER_UBESVART');
    const feil = structuredClone(svaret(s));
    feil.svar.vederlag.poster[1].hvis = { '34.1.3': 90000 };
    expect(s.send('BH', 27, feil)).toBe('BELOEPET_ER_FOR_HOEYT');
  });

  it('avviser et krav der en kravpost mangler et varsel den trenger', () => {
    const s = lagSaken();
    TIL_KRAVET(s);
    const uten = structuredClone(kravet(s));
    delete uten.krav!.poster[1].varsler['34.1.3'];
    expect(s.send('TE', 20, uten as never)).toBe('VARSELET_ER_IKKE_VALGT');
  });

  it('lar forespørselen gjelde ett av to varsler, og verner dagene i svaret (NY-1, VS-U149)', () => {
    const s = lagSaken();
    TIL_KRAVET(s);
    s.send('TE', 13, { type: 'send_brev', varsler: [{ hjemmel: '33.4', gjelder: 'stein' }] });
    s.send('TE', 14, {
      type: 'send_brev',
      varsler: [{ hjemmel: '33.4', gjelder: 'vinterarbeid' }],
    });
    const [stein, vinter] = s.saken().varsler.filter((v) => v.hjemmel === '33.4');
    s.send('BH', 15, { type: 'send_brev', foresporsel: stein.id });
    expect(s.send('BH', 15, { type: 'send_brev', foresporsel: stein.id })).toBe('ALT_SPURT');
    const poster = [
      {
        frist: { frist_id: 1, nummer: '1', navn: 'Overtakelse' },
        dager: 14,
        varsler: [stein.id, vinter.id],
      },
    ];
    expect(s.send('TE', 20, { type: 'send_brev', frist: { poster } })).toBe('SVARTE_DAGER_MANGLER');
    const svarte_dager = [{ varsel: stein.id, dager: 6 }];
    const k = s.send('TE', 20, {
      type: 'send_brev',
      frist: { poster: [{ ...poster[0], svarte_dager }] },
    });
    const krav = s.saken().stilling.frist.krav!;
    const deler = (a: number, b: number) => [
      { varsel: stein.id, dager: a },
      { varsel: vinter.id, dager: b },
    ];
    const svar = (etter3361: ReturnType<typeof deler>) => ({
      type: 'send_brev',
      svar: {
        frist: {
          krav: krav.id,
          varsler: krav.varsler!.map((v) => ({
            varsel: v.id,
            mener: v.hjemmel === '33.4' ? 'ingen' : 'for_sent',
          })),
          poster: [
            {
              post: krav.poster[0].id,
              hvis: { '33.6.2': deler(0, 8), '33.6.1': etter3361 },
              ellers: deler(6, 8),
            },
          ],
        },
      },
    });
    expect(s.send('BH', 25, svar(deler(2, 8)))).toBe('DAGENE_ER_VERNET');
    const b = s.send('BH', 26, svar(deler(6, 3)));
    const g = s.send('TE', 27, {
      type: 'send_brev',
      aksept: { svar: s.saken().stilling.frist.svar!.id },
    });
    if (process.env.VIS) writeFileSync(`${process.env.VIS}.frist`, [k, b, g].join('\n\n=====\n\n'));
    expect(fristen(s.saken().stilling)).toMatchObject({ grunn: 'godtatt', sum: 8 });
    expect(vederlaget(s.saken().stilling)).toEqual({ sammenfall: false });
  });

  it('et dokument kan ikke nå utfallsdelen', () => {
    // @ts-expect-error Et dokument er ikke et brev.
    const f = (d: Dokument) => etter(NY_SAK, d);
    expect(f).toBeTypeOf('function');
  });
});
