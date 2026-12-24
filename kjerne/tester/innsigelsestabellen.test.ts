/**
 * Innsigelsen mot ett varsel for flere kravposter. Hver test er en rad i tabellen IV-34 til IV-83 i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`, med utfallet i kolonnen «Etter» i
 * `vurdering-tabeller-innsigelsen-2026-12-23.md` der VS-U137 endrer raden. Utfallet prøves mot raden for
 * både fasiten (`innsigelsesfasit.ts`) og kjernen. Rader med en henvisning kjernen ikke tar imot ennå
 * (#3347), prøver bare fasiten.
 *
 * Tabellen gjelder punkt 34.4. Etter punkt 34.3.3 avgrenser byggherren innsigelsen til P1 i svaret, som i
 * IV-42 og IM-03, fordi VS-U137 punkt 7 bare gjelder punkt 34.4. Grunnen er ukjent til den kan oppgis (#3413).
 */

import { describe, expect, it } from 'vitest';
import { innsigelseneFoer, uavklarteInnsigelser } from '../utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { dagenTil, forloep, IKKE, med } from './innsigelsesforloep.ts';
import {
  gjeldende,
  HJEMLER,
  idene,
  kravet,
  lagtTil,
  medVarsler,
  svaretPaaKravet,
  utenUtdypning,
} from './innsigelsessak.ts';

describe.each(HJEMLER)('ett varsel etter § %s for flere kravposter', (hjemmel) => {
  /** Kravet har P1 og P2, og innsigelsen er gjort gjeldende for P1 i svaret på kravet. */
  const besvart = (valg?: { bareFasiten: boolean }) => {
    const f = forloep(hjemmel, valg);
    f.krav(med('P1', 'P2'));
    const brev = f.svar(hjemmel === '34.4' ? { P1: 'for sent' } : { P1: 'for sent', P2: 'i tide' });
    return { f, brev, staar: { staar: brev }, maa: { maaTaStilling: brev } };
  };
  const trukket = (valg?: { bareFasiten: boolean }) => {
    const x = besvart(valg);
    x.f.trekk();
    return x;
  };

  it('IV-34: P1 og P2 er tatt med, og en ny kravpost er kommet til', () => {
    const { f, staar, maa } = trukket();
    f.krav(med('P1', 'P2', 'fylling'));
    f.gir({ P1: staar, P2: IKKE, fylling: maa });
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for fyllingen').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', fylling: 'i tide' })).toBeNull();
    expect(f.hindrer({ P1: 'for sent', fylling: 'for sent' })).toBeNull();
  });

  it('IV-35: bare spuntingen er sendt, som ny kravpost', () => {
    const { f, maa } = trukket();
    f.krav(med('spunting'));
    f.gir({ spunting: maa });
    expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
  });

  it('IV-36 og IV-40: bare P2 er tatt med', () => {
    const { f } = trukket();
    f.krav(med('P2'));
    f.gir({ P2: IKKE });
    expect(f.vises()).toBe(true);
    f.svar({});
    expect(f.enighet(), 'svaret kan sendes uten å nevne varselet').toBe(true);
  });

  it('IV-37 og IV-38: P2 er tatt med, og fyllingen er ny. P1 kommer i neste versjon', () => {
    const { f, staar, maa } = trukket();
    f.krav(med('P2', 'fylling'));
    f.gir({ P2: IKKE, fylling: maa });
    f.krav(med('P2', 'fylling', 'P1'));
    f.gir({ P2: IKKE, fylling: maa, P1: staar });
  });

  it('IV-39: P1 viser til et annet varsel, og byggherren må ta stilling (IM-08)', () => {
    const { f, maa } = trukket();
    f.krav({ P1: 'annet varsel', P2: 'varselet' });
    f.gir({ P1: maa, P2: IKKE });
    expect(f.hindrer({}), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'i tide' })).toBeNull();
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

  it('IV-43: innsigelsen sto i et svar bare på varselet, og byggherren må ta stilling til hver kravpost (IM-07)', () => {
    const f = forloep(hjemmel);
    const maa = { maaTaStilling: f.svarPaaVarselet() };
    f.krav(med('P1', 'P2'));
    f.gir({ P1: maa, P2: maa });
    f.trekk();
    f.krav(med('P1', 'P2', 'fylling'));
    f.gir({ P1: maa, P2: maa, fylling: maa });
    expect(f.hindrer({ P1: 'for sent', P2: 'for sent' })).toBe('UGYLDIG_VURDERING');
  });

  it('IV-44: gravingen og spuntingen er nye kravposter, og byggherren svarer ulikt', () => {
    const { f, brev, maa } = trukket();
    f.krav(med('graving', 'spunting'));
    f.gir({ graving: maa, spunting: maa });
    expect(f.hindrer({ graving: 'for sent' })).toBe('UGYLDIG_VURDERING');
    f.svar({ graving: 'for sent', spunting: 'i tide' });
    f.gir({ graving: { staar: brev }, spunting: IKKE });
  });

  it('IV-46 og IV-47: byggherren svarer ja for P3, og kravet kommer i ny versjon', () => {
    const { f, staar, maa } = trukket();
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: maa });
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

  it('IV-50 og IV-51: e-posten legges ikke til før byggherren har tatt stilling til P3. Med et nei er partene enige', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    expect(f.hindrerEpost({}), 'uten svar for P3').not.toBeNull();
    f.svar({ P3: 'i tide' }, true);
    f.gir({ P2: IKKE, P3: IKKE });
    expect(f.enighet()).toBe(true);
  });

  it('IV-51: med et ja for P3 blir det enighet først når totalentreprenøren godtar, og innsigelsen er ikke gitt opp', () => {
    const { f, staar } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'for sent' }, true);
    expect(f.enighet()).toBe(false);
    f.godta();
    expect(f.enighet()).toBe(true);
    f.gir({ P2: IKKE, P3: staar });
  });

  it.each([
    ['ja', false],
    ['ja', true],
    ['nei', false],
  ] as const)(
    'IV-52 og IV-75: byggherren svarte %s for P3 i e-posten, og blir ikke spurt igjen (godtatt av totalentreprenøren: %s)',
    (sagt, godtatt) => {
      const { f, staar } = trukket();
      f.krav(med('P2', 'P3'));
      f.svar({ P3: sagt === 'ja' ? 'for sent' : 'i tide' }, true);
      if (godtatt) f.godta();
      f.krav(med('P2', 'P3'));
      f.gir({ P2: IKKE, P3: sagt === 'ja' ? staar : IKKE });
    }
  );

  it('IV-53: e-posten gjentar innsigelsen for P1, og legges ikke til før byggherren har tatt stilling til P3', () => {
    const { f, staar } = trukket();
    f.krav(med('P1', 'P2', 'P3'));
    expect(f.hindrerEpost({ P1: 'for sent' }), 'uten svar for P3').not.toBeNull();
    f.svar({ P1: 'for sent', P3: 'i tide' }, true);
    expect(f.enighet()).toBe(false);
    f.gir({ P1: staar, P2: IKKE, P3: IKKE });
  });

  it('IV-54: e-posten legges ikke til før byggherren har tatt stilling til fyllingen', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2', 'fylling'));
    expect(f.hindrerEpost({ P1: 'for sent' }), 'uten svar for fyllingen').not.toBeNull();
    expect(f.hindrerEpost({ P1: 'for sent', fylling: 'i tide' })).toBeNull();
  });

  it('IV-55: innsigelsen legges til etter godkjenningen av P3', () => {
    const { f, maa } = trukket({ bareFasiten: true });
    f.krav(med('P2', 'P3'));
    f.svar({}, true);
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: maa });
  });

  it('IV-56 og IV-57: bare P1 er trukket. P3 er ny, og P1 tas med igjen etter et nei for P3', () => {
    const { f, staar, maa } = besvart();
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: maa });
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3', 'P1'));
    f.gir({ P2: IKKE, P3: IKKE, P1: staar });
  });

  it('IV-58: ingenting er trukket, og P3 er ny', () => {
    const { f, staar, maa } = besvart();
    f.krav(med('P1', 'P2', 'P3'));
    f.gir({ P1: staar, P2: IKKE, P3: maa });
  });

  it('IV-59: bare P1 er trukket, og tre kravposter er nye', () => {
    const { f, brev, maa } = besvart();
    f.krav(med('P2', 'P3', 'P4', 'P5'));
    f.gir({ P2: IKKE, P3: maa, P4: maa, P5: maa });
    f.svar({ P3: 'for sent', P4: 'i tide', P5: 'for sent' });
    f.gir({ P2: IKKE, P3: { staar: brev }, P4: IKKE, P5: { staar: brev } });
  });

  it('IV-60 og IV-61: kravet falt bort etter en aksept, og sendes på nytt med det samme varselet', () => {
    const { f, staar, maa } = trukket({ bareFasiten: true });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: staar, P2: IKKE });
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: maa });
  });

  /** Kravet av 16. oktober er selv varselet for P1 og P2. */
  const kravetErVarselet = () => {
    const f = forloep(hjemmel, { bareFasiten: true });
    f.krav({ P1: 'kravet', P2: 'kravet' });
    return f;
  };

  it('IV-63: kravet av 16. oktober var selv varselet, og P1 og fyllingen viser til det', () => {
    const f = kravetErVarselet();
    const brev = f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'første krav', fylling: 'første krav' });
    f.gir({ P1: { staar: brev }, fylling: { maaTaStilling: brev } });
  });

  it('IV-65: kravet av 16. oktober var selv varselet, og det nye kravet er selv varselet for P1 og fyllingen', () => {
    const f = kravetErVarselet();
    const brev = f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.gir({ P1: { maaTaStilling: brev }, fylling: IKKE });
  });

  it('IV-64: innsigelsen sto i svaret bare på varselet i kravet', () => {
    const f = kravetErVarselet();
    const brev = f.svarPaaVarselet({ P1: 'for sent' });
    f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'første krav', fylling: 'første krav' });
    f.gir({ P1: { staar: brev }, fylling: { maaTaStilling: brev } });
  });

  it('IV-65 når varselet var et eget brev: det nye kravet er selv varselet', () => {
    const { f, maa } = trukket();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.gir({ P1: maa, fylling: IKKE });
    expect(f.hindrer({}), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
  });

  it('IV-66 og IV-67: kravet trekkes to ganger, uten og med et ja for P3 mellom trekkene', () => {
    for (const svarerJa of [false, true]) {
      const { f, staar, maa } = trukket();
      f.krav(med('P3'));
      if (svarerJa) f.svar({ P3: 'for sent' });
      f.trekk();
      f.krav(med('P3', 'P4', 'P1'));
      f.gir({ P3: svarerJa ? staar : maa, P4: maa, P1: staar });
    }
  });

  it('IV-68: P2 viste til et annet varsel, og viser nå til varselet av 12. oktober', () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'varselet', P2: 'annet varsel' });
    const brev = f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P2'));
    f.gir({ P2: { maaTaStilling: brev } });
  });

  it('IV-70: innsigelsen er gitt opp for P1', () => {
    const { f } = trukket();
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'i tide' });
    f.krav(med('P1', 'P2', 'P3'));
    f.gir({ P1: IKKE, P2: IKKE, P3: IKKE });
    expect(f.vises()).toBe(false);
  });

  it('IV-71: svaret bare på varselet for P4 avklarer ikke P3', () => {
    const { f, maa } = trukket();
    f.krav({ P2: 'varselet', P3: 'varselet', P4: 'kravet' });
    const brev = f.svarPaaVarselet({ P4: 'for sent' });
    f.gir({ P2: IKKE, P3: maa, P4: { staar: brev } });
  });

  it('IV-74: innsigelsen er gitt opp for P1, og byggherren har svart ja for P3', () => {
    const { f, staar, maa } = trukket();
    f.krav(med('P1', 'P2', 'P3'));
    f.svar({ P1: 'for sent', P3: 'for sent' });
    f.svar({ P1: 'i tide', P3: 'for sent' });
    f.krav(med('P1', 'P2', 'P3', 'P4'));
    f.gir({ P1: IKKE, P2: IKKE, P3: staar, P4: maa });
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
    const { f, maa } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({ P3: 'i tide' });
    f.krav(med('P2', 'P3'));
    const nytt = f.svar({ P3: 'for sent' });
    f.krav(med('P2', 'P3', 'P4'));
    f.gir({ P2: IKKE, P3: { staar: nytt }, P4: maa });
  });

  it('IV-78: P1 tas med igjen og trekkes uten at byggherren har svart', () => {
    const { f, maa } = trukket();
    f.krav(med('P2', 'P3'));
    f.krav(med('P2', 'P3', 'P1'));
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: maa });
  });

  // Raden mangler i kolonnen «Etter». P1 følger VS-U137 punkt 4, og P2 og spuntingen punkt 5 og 10 (E6).
  // Uklart 2: om spørsmålet viser innsigelsen fra 20. eller 26. oktober. Testen prøver ikke datoen.
  it('IV-83: byggherren svarer også bare på varselet etter trekket, og må ta stilling til spuntingen og P2 (VS-U137 punkt 5 og 10)', () => {
    const { f, staar } = trukket();
    f.svarPaaVarselet();
    const maa = { maaTaStilling: expect.any(String) };
    f.krav(med('spunting'));
    f.gir({ spunting: maa });
    f.krav(med('spunting', 'P1', 'P2'));
    f.gir({ spunting: maa, P1: staar, P2: maa });
  });

  it('IV-79: innsigelsen i svaret bare på varselet er gitt opp for alle kravpostene', () => {
    const f = forloep(hjemmel);
    f.svarPaaVarselet();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'i tide', fylling: 'i tide' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.gir({ P1: IKKE, P2: IKKE, fylling: IKKE, P4: IKKE });
  });

  it('IV-80: innsigelsen i svaret bare på varselet er gitt opp bare for P1, og byggherren må ta stilling til P4 (IM-07)', () => {
    const f = forloep(hjemmel);
    const brev = f.svarPaaVarselet();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'for sent', fylling: 'for sent' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.gir({
      P1: IKKE,
      P2: { staar: brev },
      fylling: { staar: brev },
      P4: { maaTaStilling: brev },
    });
  });
});

describe.each(HJEMLER)('som i tabellen, etter § %s', (hjemmel) => {
  it('byggherren må ta stilling for P2 når den hadde fast sum da innsigelsen ble gjort gjeldende, og nå viser til varselet (VS-U137 punkt 5, som IV-68)', () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'varselet', P2: 'fast sum' });
    const brev = f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P2'));
    f.gir({ P2: { maaTaStilling: brev } });
  });

  it('er innsigelsen gitt opp for P1, og P1 trekkes for seg før hele kravet, kommer den ikke tilbake (VS-U137 punkt 3)', () => {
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

  it('er innsigelsen gitt opp mellom to trekk, kommer den ikke tilbake (VS-U137 punkt 3)', () => {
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

it('IV-72 og IV-82: innsigelsen etter § 34.4 sto i svaret bare på varselet i kravet, og gjøres så gjeldende for P2', () => {
  const f = forloep('34.4');
  f.krav({ P1: 'kravet', P2: 'kravet' });
  const staar = { staar: f.svarPaaVarselet({ P1: 'for sent' }) };
  f.gir({ P1: staar, P2: IKKE });
  expect(f.hindrer({ P1: 'for sent' }), 'svaret på kravet trenger ikke nevne P2').toBeNull();
  const nytt = f.svar({ P1: 'for sent', P2: 'for sent' });
  f.gir({ P1: staar, P2: { staar: nytt } });
});

it('IV-72 når kravet er kommet i en ny versjon før svaret bare på varselet: P2 sto i varselbrevet (VS-U137 punkt 7, forløp B i #3294)', () => {
  const f = forloep('34.4');
  f.krav({ P1: 'kravet', P2: 'kravet' });
  f.krav({ P1: 'uendret', P2: 'uendret' });
  const staar = { staar: f.svarPaaVarselet({ P1: 'for sent' }) };
  f.gir({ P1: staar, P2: IKKE });
  expect(f.hindrer({ P1: 'for sent' }), 'svaret på kravet trenger ikke nevne P2').toBeNull();
});

describe.each(HJEMLER)(
  'forløp A: to svar samme dag, og ett er lagt til (§ %s, OV-U104)',
  (hjemmel) => {
    it.each(['for sent', 'i tide'] as const)(
      'svaret «%s» for P2 står, også når innsigelsen for P1 ble gjort gjeldende samme dag (VS-U137 punkt 4, 10, 11 og 12)',
      (sagt) => {
        const { s, varsler } = medVarsler(hjemmel);
        const [varsel] = varsler;
        s.send('TE', kravet(hjemmel, [{ varsel }]));
        const [p1] = idene(s);
        const foerste = gjeldende(s);
        s.send('TE', kravet(hjemmel, [{ id: p1 }, { varsel }]), true);
        const dag = dagenTil(s);
        s.send(
          'BH',
          lagtTil(utenUtdypning(svaretPaaKravet(s, ['for sent'], foerste, dag)), dag),
          true
        );
        const p = () => sakenNaa(s.u());
        expect(
          uavklarteInnsigelser(p(), 'vederlag').map((i) => i.gjelder),
          'forutsetning'
        ).toEqual([idene(s)[1]]);
        s.send('BH', svaretPaaKravet(s, ['for sent', sagt]));
        expect(dagenTil(s), 'forutsetning: samme dag').toBe(dag);
        expect(uavklarteInnsigelser(p(), 'vederlag')).toEqual([]);
        expect(innsigelseneFoer(p(), 'vederlag').map((i) => i.gjelder)).toEqual(
          sagt === 'for sent' ? idene(s) : [p1]
        );
      }
    );
  }
);

// Uklart 1: VS-U137 punkt 7 gjelder bare punkt 34.4, og punkt 8 bare et svar som er lagt til. Enten må
// byggherren ta stilling til P2, fordi grunnen er ukjent (punkt 2 og 5), eller så gjelder innsigelsen ikke
// P2, som i IV-34. Testen prøver bare det begge lesningene gir.
it('uklart 1: byggherren svarer fra løsningen etter § 34.3.3 og nevner bare P1. Innsigelsen står mot P1, og ikke av seg selv mot P2', () => {
  const f = forloep('34.3.3');
  f.krav(med('P1', 'P2'));
  const dokument = f.svar({ P1: 'for sent' });
  f.krav(med('P1', 'P2'));
  const staar = innsigelseneFoer(sakenNaa(f.s.u()), 'vederlag');
  expect(staar.map((i) => [f.navnet(i.gjelder), i.dokument])).toEqual([['P1', dokument]]);
});

it('IV-81: innsigelsen etter § 34.3.3 sto i svaret bare på varselet i kravet, for P1. For P2 er den ikke avklart (IM-70)', () => {
  const kravetErVarselet = () => {
    const f = forloep('34.3.3');
    f.krav({ P1: 'kravet', P2: 'kravet' });
    return f;
  };
  const f = kravetErVarselet();
  const brev = f.svarPaaVarselet({ P1: 'for sent' });
  f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  const g = kravetErVarselet();
  const avgrenset = g.svarPaaVarselet({ P1: 'for sent', P2: 'i tide' });
  g.gir({ P1: { staar: avgrenset }, P2: IKKE });
});

it('IV-73: kravet i IV-72 trekkes før byggherren har svart på det', () => {
  const f = forloep('34.4', { bareFasiten: true });
  f.krav({ P1: 'kravet', P2: 'kravet' });
  const brev = f.svarPaaVarselet({ P1: 'for sent' });
  f.trekk();
  f.krav({ P1: 'første krav', P2: 'første krav' });
  f.gir({ P1: { staar: brev }, P2: IKKE });
});

it('innsigelsen i svaret bare på varselet i kravet står i lesningen av saken på en dag før kravet ble trukket (VS-U96 punkt 38, OV-U144 punkt 4)', () => {
  const f = forloep('34.4');
  f.krav({ P1: 'kravet' });
  const [post] = idene(f.s);
  const dokument = f.svarPaaVarselet({ P1: 'for sent' });
  const dag = dagenTil(f.s);
  const paaDagen = () => innsigelseneFoer(sakenPaaDagen(f.s.u(), dag), 'vederlag');
  const innsigelsen = [{ gjelder: post, hjemmel: '34.4', dokument }];
  expect(paaDagen(), 'forutsetning').toEqual(innsigelsen);
  f.trekk();
  expect(paaDagen()).toEqual(innsigelsen);
});
