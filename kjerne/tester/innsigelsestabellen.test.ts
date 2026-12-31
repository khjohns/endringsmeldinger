/** IV-34 til IV-83. Også etter trekk og bytte av varsel viser historikken det hvert brev meddelte (VS-U178 og VS-U179). */

import { describe, expect, it } from 'vitest';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { dagenTil, forloep, med, somNyttSvar } from './innsigelsesforloep.ts';
import { HJEMLER, idene, kravet, medVarsler, svaretPaaKravet } from './innsigelsessak.ts';

describe.each(HJEMLER)('ett varsel etter § %s for flere kravposter', (hjemmel) => {
  /** Kravet har P1 og P2, og innsigelsen er gjort gjeldende for P1 i svaret på kravet. */
  const besvart = () => {
    const f = forloep(hjemmel);
    f.krav(med('P1', 'P2'));
    f.svar(hjemmel === '34.4' ? { P1: 'for sent' } : { P1: 'for sent', P2: 'i tide' });
    return { f };
  };
  const trukket = () => {
    const x = besvart();
    x.f.trekk();
    return x;
  };

  it('IV-34: P1 og P2 er tatt med, og en ny kravpost er kommet til', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2', 'fylling'));
    f.sjekk();
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for fyllingen').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide', fylling: 'i tide' })).toBeNull();
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide', fylling: 'for sent' })).toBeNull();
  });

  it('IV-35: bare spuntingen er sendt, som ny kravpost', () => {
    const { f } = trukket();
    f.krav(med('spunting'));
    f.sjekk();
    expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
  });

  it('IV-36 og IV-40: bare P2 er tatt med', () => {
    const { f } = trukket();
    f.krav(med('P2'));
    f.sjekk();
    f.svar({});
    expect(f.enighet(), 'svaret har ingen innsigelse').toBe(true);
  });

  it('IV-37 og IV-38: P2 er tatt med, og fyllingen er ny. P1 kommer i neste versjon', () => {
    const { f } = trukket();
    f.krav(med('P2', 'fylling'));
    f.sjekk();
    f.krav(med('P2', 'fylling', 'P1'));
    f.sjekk();
  });

  it('IV-39: P1 viser til et annet varsel, og byggherren må svare på nytt (IM-08)', () => {
    const { f } = trukket();
    f.krav({ P1: 'annet varsel', P2: 'varselet' });
    f.sjekk();
    expect(f.hindrer({}), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'i tide', P2: 'i tide' })).toBeNull();
  });

  it('IV-41 og IV-45: byggherren svarer nei for spuntingen, og P1 tas med igjen', () => {
    const { f } = trukket();
    f.krav(med('spunting'));
    f.svar({ spunting: 'i tide' });
    f.sjekk();
    f.krav(med('spunting', 'P1'));
    f.sjekk();
  });

  it('IV-43: svaret bare på varselet utløser krav om uttrykkelig stillingtaking for alle postene', () => {
    const f = forloep(hjemmel);
    f.svarPaaVarselet();
    f.krav(med('P1', 'P2'));
    f.sjekk();
    f.trekk();
    f.krav(med('P1', 'P2', 'fylling'));
    f.sjekk();
    expect(f.hindrer({ P1: 'for sent', P2: 'for sent' })).toBe('UGYLDIG_VURDERING');
  });

  it('IV-44: gravingen og spuntingen er nye kravposter, og byggherren svarer ulikt', () => {
    const { f } = trukket();
    f.krav(med('graving', 'spunting'));
    f.sjekk();
    expect(f.hindrer({ graving: 'for sent' })).toBe('UGYLDIG_VURDERING');
    f.svar({ graving: 'for sent', spunting: 'i tide' });
    f.sjekk();
  });

  it('IV-46 og IV-47: byggherren svarer ja for P3, og kravet kommer i ny versjon', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.sjekk();
    f.svar({ P3: 'for sent' });
    f.krav(med('P2', 'P3'));
    f.sjekk();
  });

  it('IV-48 og IV-49: byggherren svarer nei for P3, og gjør så innsigelse mot P3', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3'));
    f.sjekk();
    f.svar({ P3: 'for sent' });
    f.sjekk();
  });

  it('IV-50 og IV-51: byggherren svarer nei for P3 i svaret, og partene er enige', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.sjekk();
    expect(f.enighet()).toBe(true);
  });

  it('IV-51: med innsigelse for P3 kreves aksept ved punkt 34.3.3, og svaret er fortsatt meddelt (V8)', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'for sent' });
    expect(f.enighet()).toBe(hjemmel === '34.4');
    if (hjemmel === '34.3.3') f.godta();
    expect(f.enighet()).toBe(true);
    f.sjekk();
  });

  it.each([
    ['ja', false],
    ['ja', true],
    ['nei', false],
  ] as const)(
    'IV-52 og IV-75: byggherren svarte %s for P3 i svaret, og kravet kommer i ny versjon (godtatt av totalentreprenøren: %s)',
    (sagt, godtatt) => {
      const { f } = trukket();
      f.krav(med('P2', 'P3'));
      f.svar({ P3: sagt === 'ja' ? 'for sent' : 'i tide' });
      if (godtatt && !f.enighet()) f.godta();
      f.krav(med('P2', 'P3'));
      f.sjekk();
    }
  );

  it('IV-53: svaret gjentar innsigelsen for P1 og svarer nei for P3', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2', 'P3'));
    f.svar({ P1: 'for sent', P3: 'i tide' });
    expect(f.enighet()).toBe(hjemmel === '34.4');
    f.sjekk();
  });

  it('IV-56 og IV-57: bare P1 er trukket. P3 er ny, og P1 tas med igjen etter et nei for P3', () => {
    const { f } = besvart();
    f.krav(med('P2', 'P3'));
    f.sjekk();
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3', 'P1'));
    f.sjekk();
  });

  it('IV-58: ingenting er trukket, og P3 er ny', () => {
    const { f } = besvart();
    f.krav(med('P1', 'P2', 'P3'));
    f.sjekk();
  });

  it('IV-59: bare P1 er trukket, og tre kravposter er nye', () => {
    const { f } = besvart();
    f.krav(med('P2', 'P3', 'P4', 'P5'));
    f.sjekk();
    f.svar({ P3: 'for sent', P4: 'i tide', P5: 'for sent' });
    f.sjekk();
  });

  it('IV-60 og IV-61: kravet falt bort etter en aksept, og sendes på nytt med det samme varselet', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2'));
    f.sjekk();
    f.krav(med('P2', 'P3'));
    f.sjekk();
  });

  /** Kravet av 16. oktober er selv varselet for P1 og P2. */
  const kravetErVarselet = () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'kravet', P2: 'kravet' });
    return f;
  };

  it('IV-63: kravet av 16. oktober var selv varselet, og P1 og fyllingen viser til det', () => {
    const f = kravetErVarselet();
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'første krav', fylling: 'første krav' });
    f.sjekk();
  });

  it('IV-64 og IV-73: det samme når byggherren har svart at innsigelsen ikke gjelder P2, og P2 tas med igjen (VS-U146 punkt 12)', () => {
    const f = kravetErVarselet();
    f.svar({ P1: 'for sent', P2: 'i tide' });
    f.trekk();
    f.krav({ P1: 'første krav', P2: 'første krav' });
    f.sjekk();
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for P2').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it('IV-65: kravet av 16. oktober var selv varselet, og det nye kravet er selv varselet for P1 og fyllingen', () => {
    const f = kravetErVarselet();
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.sjekk();
  });

  it('IV-65 når varselet var et eget brev: det nye kravet er selv varselet', () => {
    const { f } = trukket();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.sjekk();
    expect(f.hindrer({}), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
  });

  it('IV-66 og IV-67: kravet trekkes to ganger, uten og med et ja for P3 mellom trekkene', () => {
    for (const svarerJa of [false, true]) {
      const { f } = trukket();
      f.krav(med('P3'));
      if (svarerJa) f.svar({ P3: 'for sent' });
      f.trekk();
      f.krav(med('P3', 'P4', 'P1'));
      f.sjekk();
    }
  });

  it('IV-68: P2 viste til et annet varsel, og viser nå til varselet av 12. oktober', () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'varselet', P2: 'annet varsel' });
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P2'));
    f.sjekk();
  });

  it('IV-70: byggherren endret svaret for P1', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'i tide' });
    f.krav(med('P1', 'P2', 'P3'));
    f.sjekk();
  });

  it('IV-74: byggherren endret svaret for P1, og byggherren har svart ja for P3', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2', 'P3'));
    f.svar({ P1: 'for sent', P3: 'for sent' });
    f.svar({ P1: 'i tide', P3: 'for sent' });
    f.krav(med('P1', 'P2', 'P3', 'P4'));
    f.sjekk();
  });

  it('IV-76: P3 viser til et annet varsel i én versjon og tilbake i den neste', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.krav({ P2: 'varselet', P3: 'annet varsel' });
    f.krav(med('P2', 'P3'));
    f.sjekk();
  });

  it('IV-77: byggherren gjorde innsigelse mot P3 etter et nei, og P4 er ny', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'for sent' });
    f.krav(med('P2', 'P3', 'P4'));
    f.sjekk();
  });

  it('IV-78: P1 tas med igjen og trekkes uten at byggherren har svart', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.krav(med('P2', 'P3', 'P1'));
    f.krav(med('P2', 'P3'));
    f.sjekk();
  });

  it('IV-83: byggherren svarer også bare på varselet etter trekket. Hvert brev beholder dato og omfang', () => {
    const { f } = trukket();
    f.svarPaaVarselet();
    f.krav(med('spunting'));
    f.sjekk();
    f.krav(med('spunting', 'P1', 'P2'));
    f.sjekk();
    f.svar({ P1: 'for sent', spunting: 'for sent', P2: 'for sent' });
    f.sjekk();
  });

  it('IV-79: byggherren svarer nei for alle kravpostene, og P4 kommer til', () => {
    const f = forloep(hjemmel);
    f.svarPaaVarselet();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'i tide', fylling: 'i tide' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.sjekk();
  });

  it('IV-80: svaret på varselet og svaret på kravet kan leses hver for seg når P4 kommer til', () => {
    const f = forloep(hjemmel);
    f.svarPaaVarselet();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'for sent', fylling: 'for sent' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.sjekk();
  });
});

describe.each(HJEMLER)('som i tabellen, etter § %s', (hjemmel) => {
  it('innsigelsen gjelder ikke P2 når den hadde fast sum da innsigelsen ble gjort gjeldende, og nå viser til varselet (som IV-68)', () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'varselet', P2: 'fast sum' });
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P2'));
    f.sjekk();
  });

  it('begge svarene om P1 bevares når P1 trekkes for seg før hele kravet', () => {
    const f = forloep(hjemmel);
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.svar(hjemmel === '34.4' ? { P1: 'i tide' } : { P1: 'i tide', P2: 'i tide' });
    f.krav(med('P2'));
    f.trekk();
    f.krav(med('P1', 'P3'));
    f.sjekk();
  });

  it('begge svarene bevares når byggherren endrer standpunkt mellom to trekk', () => {
    const f = forloep(hjemmel);
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P1'));
    f.svar({ P1: 'i tide' });
    f.trekk();
    f.krav(med('P1', 'P3'));
    f.sjekk();
  });
});

it('IV-42: byggherren valgte ingen innsigelse etter § 34.3.3 for P2', () => {
  const f = forloep('34.3.3');
  f.krav(med('P1', 'P2'));
  f.svar({ P1: 'for sent', P2: 'i tide' });
  f.trekk();
  f.krav(med('P1', 'P2'));
  f.sjekk();
});

describe.each(HJEMLER)('forløp A: to svar samme dag (§ %s)', (hjemmel) => {
  it.each(['for sent', 'i tide'] as const)(
    'svaret «%s» for P2 og innsigelsen for P1 kan skilles samme dag',
    (sagt) => {
      const { s, varsler } = medVarsler(hjemmel);
      const [varsel] = varsler;
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      const [p1] = idene(s);
      s.send('BH', svaretPaaKravet(s, ['for sent']), true);
      s.send('TE', kravet(hjemmel, [{ id: p1, varsel }, { varsel }]), true);
      const dag = dagenTil(s);
      expect(tidligereSvar(s.u())).toMatchObject([
        { dato: dag, standpunkt: { gjelder: p1, iTide: false } },
      ]);
      s.send('BH', somNyttSvar(s, svaretPaaKravet(s, ['for sent', sagt])), true);
      const [, p2] = idene(s);
      expect(tidligereSvar(s.u())).toMatchObject([
        { dato: dag, standpunkt: { gjelder: p1, iTide: false } },
        { dato: dag, standpunkt: { gjelder: p1, iTide: false } },
        { dato: dag, standpunkt: { gjelder: p2, iTide: sagt === 'i tide' } },
      ]);
    }
  );
});
