import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { etter, NY_SAK, vederlaget } from '../proeve/utfall.ts';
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

  it('et dokument kan ikke nå utfallsdelen', () => {
    // @ts-expect-error Et dokument er ikke et brev.
    const f = (d: Dokument) => etter(NY_SAK, d);
    expect(f).toBeTypeOf('function');
  });
});
