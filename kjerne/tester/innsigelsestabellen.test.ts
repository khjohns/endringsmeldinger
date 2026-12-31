/**
 * Innsigelsen mot ett varsel for flere kravposter. Hver test er en rad i tabellen IV-34 til IV-83 i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`, med utfallet i kolonnen «Etter» i
 * `vurdering-tabeller-innsigelsen-2026-12-23.md`, slik VS-U146 punkt 12 til 16 endrer den. Utfallet prøves mot raden for
 * både fasiten (`innsigelsesfasit.ts`) og kjernen. Rader med en henvisning kjernen ikke tar imot ennå
 * (#3347), prøver bare fasiten.
 *
 * Tabellen gjelder punkt 34.4. Etter punkt 34.3.3 avgrenser byggherren innsigelsen til P1 i svaret, som i
 * IV-42 og IM-03, fordi «ikke nevnt» bare tas imot etter punkt 34.4.
 */

import { describe, expect, it } from 'vitest';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { dagenTil, forloep, IKKE, med, somNyttSvar } from './innsigelsesforloep.ts';
import { HJEMLER, idene, kravet, medVarsler, svaretPaaKravet } from './innsigelsessak.ts';

describe.each(HJEMLER)('ett varsel etter § %s for flere kravposter', (hjemmel) => {
  /** Kravet har P1 og P2, og innsigelsen er gjort gjeldende for P1 i svaret på kravet. */
  const besvart = () => {
    const f = forloep(hjemmel);
    f.krav(med('P1', 'P2'));
    const brev = f.svar(hjemmel === '34.4' ? { P1: 'for sent' } : { P1: 'for sent', P2: 'i tide' });
    return { f, brev, staar: { staar: brev } };
  };
  const trukket = () => {
    const x = besvart();
    x.f.trekk();
    return x;
  };

  it('IV-34: P1 og P2 er tatt med, og en ny kravpost er kommet til', () => {
    const { f, staar } = trukket();
    f.krav(med('P1', 'P2', 'fylling'));
    f.gir({ P1: staar, P2: IKKE, fylling: IKKE });
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for fyllingen').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide', fylling: 'i tide' })).toBeNull();
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide', fylling: 'for sent' })).toBeNull();
  });

  it('IV-35: bare spuntingen er sendt, som ny kravpost', () => {
    const { f } = trukket();
    f.krav(med('spunting'));
    f.gir({ spunting: IKKE });
    expect(f.vises()).toBe(true);
    expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
  });

  it('IV-36 og IV-40: bare P2 er tatt med', () => {
    const { f } = trukket();
    f.krav(med('P2'));
    f.gir({ P2: IKKE });
    expect(f.vises()).toBe(true);
    f.svar({});
    expect(f.enighet(), 'svaret har ingen innsigelse').toBe(true);
  });

  it('IV-37 og IV-38: P2 er tatt med, og fyllingen er ny. P1 kommer i neste versjon', () => {
    const { f, staar } = trukket();
    f.krav(med('P2', 'fylling'));
    f.gir({ P2: IKKE, fylling: IKKE });
    f.krav(med('P2', 'fylling', 'P1'));
    f.gir({ P2: IKKE, fylling: IKKE, P1: staar });
  });

  it('IV-39: P1 viser til et annet varsel, og byggherren må svare på nytt (IM-08)', () => {
    const { f } = trukket();
    f.krav({ P1: 'annet varsel', P2: 'varselet' });
    f.gir({ P1: IKKE, P2: IKKE });
    expect(f.vises()).toBe(true);
    expect(f.hindrer({}), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'i tide', P2: 'i tide' })).toBeNull();
  });

  it('IV-41 og IV-45: byggherren svarer nei for spuntingen, og P1 tas med igjen', () => {
    const { f, staar } = trukket();
    f.krav(med('spunting'));
    f.svar({ spunting: 'i tide' });
    f.gir({ spunting: IKKE });
    expect(f.vises()).toBe(true);
    f.krav(med('spunting', 'P1'));
    f.gir({ spunting: IKKE, P1: staar });
  });

  it('IV-43: innsigelsen sto i et svar bare på varselet, og den gjelder hver kravpost som bygger på det (IM-07, VS-U146 punkt 16)', () => {
    const f = forloep(hjemmel);
    const staar = { staar: f.svarPaaVarselet() };
    f.krav(med('P1', 'P2'));
    f.gir({ P1: staar, P2: staar });
    f.trekk();
    f.krav(med('P1', 'P2', 'fylling'));
    f.gir({ P1: staar, P2: staar, fylling: staar });
    expect(f.hindrer({ P1: 'for sent', P2: 'for sent' })).toBe('UGYLDIG_VURDERING');
  });

  it('IV-44: gravingen og spuntingen er nye kravposter, og byggherren svarer ulikt', () => {
    const { f, brev } = trukket();
    f.krav(med('graving', 'spunting'));
    f.gir({ graving: IKKE, spunting: IKKE });
    expect(f.vises()).toBe(true);
    expect(f.hindrer({ graving: 'for sent' })).toBe('UGYLDIG_VURDERING');
    f.svar({ graving: 'for sent', spunting: 'i tide' });
    f.gir({ graving: { staar: brev }, spunting: IKKE });
  });

  it('IV-46 og IV-47: byggherren svarer ja for P3, og kravet kommer i ny versjon', () => {
    const { f, staar } = trukket();
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: IKKE });
    f.svar({ P3: 'for sent' });
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: staar });
  });

  it('IV-48 og IV-49: byggherren svarer nei for P3, og gjør så innsigelse mot P3', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: IKKE });
    expect(f.vises()).toBe(true);
    const nytt = f.svar({ P3: 'for sent' });
    f.gir({ P2: IKKE, P3: { staar: nytt } });
  });

  it('IV-50 og IV-51: byggherren svarer nei for P3 i svaret, og partene er enige', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.gir({ P2: IKKE, P3: IKKE });
    expect(f.enighet()).toBe(true);
  });

  it('IV-51: med innsigelse for P3 kreves aksept ved punkt 34.3.3, og innsigelsen er ikke gitt opp (VS-U146 punkt 12 og V8)', () => {
    const { f, staar } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'for sent' });
    expect(f.enighet()).toBe(hjemmel === '34.4');
    if (hjemmel === '34.3.3') f.godta();
    expect(f.enighet()).toBe(true);
    f.gir({ P2: IKKE, P3: staar });
  });

  it.each([
    ['ja', false],
    ['ja', true],
    ['nei', false],
  ] as const)(
    'IV-52 og IV-75: byggherren svarte %s for P3 i svaret, og blir ikke spurt igjen (godtatt av totalentreprenøren: %s)',
    (sagt, godtatt) => {
      const { f, staar } = trukket();
      f.krav(med('P2', 'P3'));
      f.svar({ P3: sagt === 'ja' ? 'for sent' : 'i tide' });
      if (godtatt && !f.enighet()) f.godta();
      f.krav(med('P2', 'P3'));
      f.gir({ P2: IKKE, P3: sagt === 'ja' ? staar : IKKE });
    }
  );

  it('IV-53: svaret gjentar innsigelsen for P1 og svarer nei for P3', () => {
    const { f, staar } = trukket();
    f.krav(med('P1', 'P2', 'P3'));
    f.svar({ P1: 'for sent', P3: 'i tide' });
    expect(f.enighet()).toBe(hjemmel === '34.4');
    f.gir({ P1: staar, P2: IKKE, P3: IKKE });
  });

  it('IV-56 og IV-57: bare P1 er trukket. P3 er ny, og P1 tas med igjen etter et nei for P3', () => {
    const { f, staar } = besvart();
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: IKKE });
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3', 'P1'));
    f.gir({ P2: IKKE, P3: IKKE, P1: staar });
  });

  it('IV-58: ingenting er trukket, og P3 er ny', () => {
    const { f, staar } = besvart();
    f.krav(med('P1', 'P2', 'P3'));
    f.gir({ P1: staar, P2: IKKE, P3: IKKE });
  });

  it('IV-59: bare P1 er trukket, og tre kravposter er nye', () => {
    const { f, brev } = besvart();
    f.krav(med('P2', 'P3', 'P4', 'P5'));
    f.gir({ P2: IKKE, P3: IKKE, P4: IKKE, P5: IKKE });
    f.svar({ P3: 'for sent', P4: 'i tide', P5: 'for sent' });
    f.gir({ P2: IKKE, P3: { staar: brev }, P4: IKKE, P5: { staar: brev } });
  });

  it('IV-60 og IV-61: kravet falt bort etter en aksept, og sendes på nytt med det samme varselet', () => {
    const { f, staar } = trukket();
    f.krav(med('P1', 'P2'));
    f.gir({ P1: staar, P2: IKKE });
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: IKKE });
  });

  /** Kravet av 16. oktober er selv varselet for P1 og P2. */
  const kravetErVarselet = () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'kravet', P2: 'kravet' });
    return f;
  };

  it('IV-63: kravet av 16. oktober var selv varselet, og P1 og fyllingen viser til det', () => {
    const f = kravetErVarselet();
    const brev = f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'første krav', fylling: 'første krav' });
    f.gir({ P1: { staar: brev }, fylling: IKKE });
  });

  it('IV-64 og IV-73: det samme når byggherren har svart at innsigelsen ikke gjelder P2, og P2 tas med igjen (VS-U146 punkt 12)', () => {
    const f = kravetErVarselet();
    const brev = f.svar({ P1: 'for sent', P2: 'i tide' });
    f.trekk();
    f.krav({ P1: 'første krav', P2: 'første krav' });
    f.gir({ P1: { staar: brev }, P2: IKKE });
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for P2').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it('IV-65: kravet av 16. oktober var selv varselet, og det nye kravet er selv varselet for P1 og fyllingen', () => {
    const f = kravetErVarselet();
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.gir({ P1: IKKE, fylling: IKKE });
    expect(f.vises()).toBe(true);
  });

  it('IV-65 når varselet var et eget brev: det nye kravet er selv varselet', () => {
    const { f } = trukket();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.gir({ P1: IKKE, fylling: IKKE });
    expect(f.vises()).toBe(true);
    expect(f.hindrer({}), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
  });

  it('IV-66 og IV-67: kravet trekkes to ganger, uten og med et ja for P3 mellom trekkene', () => {
    for (const svarerJa of [false, true]) {
      const { f, staar } = trukket();
      f.krav(med('P3'));
      if (svarerJa) f.svar({ P3: 'for sent' });
      f.trekk();
      f.krav(med('P3', 'P4', 'P1'));
      f.gir({ P3: svarerJa ? staar : IKKE, P4: IKKE, P1: staar });
    }
  });

  it('IV-68: P2 viste til et annet varsel, og viser nå til varselet av 12. oktober', () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'varselet', P2: 'annet varsel' });
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P2'));
    f.gir({ P2: IKKE });
    expect(f.vises()).toBe(true);
  });

  it('IV-70: innsigelsen er gitt opp for P1', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'i tide' });
    f.krav(med('P1', 'P2', 'P3'));
    f.gir({ P1: IKKE, P2: IKKE, P3: IKKE });
    expect(f.vises()).toBe(false);
  });

  it('IV-74: innsigelsen er gitt opp for P1, og byggherren har svart ja for P3', () => {
    const { f, staar } = trukket();
    f.krav(med('P1', 'P2', 'P3'));
    f.svar({ P1: 'for sent', P3: 'for sent' });
    f.svar({ P1: 'i tide', P3: 'for sent' });
    f.krav(med('P1', 'P2', 'P3', 'P4'));
    f.gir({ P1: IKKE, P2: IKKE, P3: staar, P4: IKKE });
  });

  it('IV-76: P3 viser til et annet varsel i én versjon og tilbake i den neste', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.krav({ P2: 'varselet', P3: 'annet varsel' });
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: IKKE });
  });

  it('IV-77: byggherren gjorde innsigelse mot P3 etter et nei, og P4 er ny', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3'));
    const nytt = f.svar({ P3: 'for sent' });
    f.krav(med('P2', 'P3', 'P4'));
    f.gir({ P2: IKKE, P3: { staar: nytt }, P4: IKKE });
  });

  it('IV-78: P1 tas med igjen og trekkes uten at byggherren har svart', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.krav(med('P2', 'P3', 'P1'));
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: IKKE });
  });

  // Raden mangler i kolonnen «Etter». Den følger VS-U146 punkt 13 og 16.
  it('IV-83: byggherren svarer også bare på varselet etter trekket. Innsigelsen har den første datoen for spuntingen og den nye for P2', () => {
    const { f, staar } = trukket();
    const nytt = f.svarPaaVarselet();
    f.krav(med('spunting'));
    f.gir({ spunting: staar });
    f.krav(med('spunting', 'P1', 'P2'));
    f.gir({ spunting: staar, P1: staar, P2: { staar: nytt } });
    f.svar({ P1: 'for sent', spunting: 'for sent', P2: 'for sent' });
    f.gir({ spunting: staar, P1: staar, P2: { staar: nytt } });
  });

  it('IV-79: byggherren svarer nei for alle kravpostene, og den tidligere innsigelsen står ikke mot P4 (VS-U146 punkt 12)', () => {
    const f = forloep(hjemmel);
    f.svarPaaVarselet();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'i tide', fylling: 'i tide' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.gir({ P1: IKKE, P2: IKKE, fylling: IKKE, P4: IKKE });
  });

  it('IV-80: innsigelsen i svaret bare på varselet er erstattet av svaret på kravet, og gjelder ikke P4 (VS-U146 punkt 12)', () => {
    const f = forloep(hjemmel);
    const brev = f.svarPaaVarselet();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'for sent', fylling: 'for sent' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.gir({
      P1: IKKE,
      P2: { staar: brev },
      fylling: { staar: brev },
      P4: IKKE,
    });
  });
});

describe.each(HJEMLER)('som i tabellen, etter § %s', (hjemmel) => {
  it('innsigelsen gjelder ikke P2 når den hadde fast sum da innsigelsen ble gjort gjeldende, og nå viser til varselet (som IV-68)', () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'varselet', P2: 'fast sum' });
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P2'));
    f.gir({ P2: IKKE });
    expect(f.vises()).toBe(true);
  });

  it('er innsigelsen gitt opp for P1, og P1 trekkes for seg før hele kravet, kommer den ikke tilbake (VS-U146 punkt 12)', () => {
    const f = forloep(hjemmel);
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.svar(hjemmel === '34.4' ? { P1: 'i tide' } : { P1: 'i tide', P2: 'i tide' });
    f.krav(med('P2'));
    f.trekk();
    f.krav(med('P1', 'P3'));
    f.gir({ P1: IKKE, P3: IKKE });
  });

  it('er innsigelsen gitt opp mellom to trekk, kommer den ikke tilbake (VS-U146 punkt 12)', () => {
    const f = forloep(hjemmel);
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P1'));
    f.svar({ P1: 'i tide' });
    f.trekk();
    f.krav(med('P1', 'P3'));
    f.gir({ P1: IKKE, P3: IKKE });
  });
});

it('IV-42: byggherren sa i svaret at varselet etter § 34.3.3 kom i tide for P2', () => {
  const f = forloep('34.3.3');
  f.krav(med('P1', 'P2'));
  const brev = f.svar({ P1: 'for sent', P2: 'i tide' });
  f.trekk();
  f.krav(med('P1', 'P2'));
  f.gir({ P1: { staar: brev }, P2: IKKE });
});

describe.each(HJEMLER)('forløp A: to svar samme dag (§ %s)', (hjemmel) => {
  it.each(['for sent', 'i tide'] as const)(
    'svaret «%s» for P2 står, også når innsigelsen for P1 ble gjort gjeldende samme dag (VS-U146 punkt 12)',
    (sagt) => {
      const { s, varsler } = medVarsler(hjemmel);
      const [varsel] = varsler;
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      const [p1] = idene(s);
      s.send('BH', svaretPaaKravet(s, ['for sent']), true);
      s.send('TE', kravet(hjemmel, [{ id: p1, varsel }, { varsel }]), true);
      const dag = dagenTil(s);
      const p = () => s.u();
      expect(
        innsigelseneFoer(p(), 'vederlag').map((i) => i.gjelder),
        'forutsetning'
      ).toEqual([p1]);
      s.send('BH', somNyttSvar(s, svaretPaaKravet(s, ['for sent', sagt])), true);
      expect(dagenTil(s), 'forutsetning: samme dag').toBe(dag);
      expect(innsigelseneFoer(p(), 'vederlag').map((i) => i.gjelder)).toEqual(
        sagt === 'for sent' ? idene(s) : [p1]
      );
    }
  );
});
