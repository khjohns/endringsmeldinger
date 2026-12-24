/**
 * Innsigelsen mot ett varsel for flere kravposter (VS-U132 og VS-U133). Hver test er en rad i
 * beslutningstabellen IV-34 til IV-83 i `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`.
 * Utfallet prøves mot raden for både fasiten (`innsigelsesfasit.ts`) og kjernen. Rader med en
 * henvisning kjernen ikke tar imot ennå (#3347), prøver bare fasiten.
 */

import { describe, expect, it } from 'vitest';
import {
  innsigelseneFoer,
  innsigelserUtenKravpost,
  uavklarteInnsigelser,
} from '../utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { type Hendelse, innsigelseneEtterVedtakene, type Posten } from './innsigelsesfasit.ts';
import {
  gjeldende,
  type Hjemmel,
  HJEMLER,
  idene,
  innlegget,
  kravet,
  lagtTil,
  medVarsler,
  type Sak,
  type Standpunkt,
  svaretBarePaaVarselet,
  svaretPaaKravet,
  svaretPaaVarselet,
  TREKKET,
  utenUtdypning,
} from './innsigelsessak.ts';

/**
 * Varselet kravposten viser til: brevet av 12. oktober, et annet varsel, et tidligere krav eller kravet
 * selv. «Uendret» sier ikke noe om varselet, så valget fra forrige versjon står. En kravpost med fast sum
 * trenger ikke varsel.
 */
type Valg = 'uendret' | 'varselet' | 'annet varsel' | 'første krav' | 'kravet' | 'fast sum';
type Kravposter = Record<string, Valg>;
type Utfall = 'gjelder ikke' | { staar: string } | { maaTaStilling: string };

/**
 * Forløpet i saken og i fasiten. Kravpostene har navnene fra tabellen, og den som har vært med før,
 * tas med igjen med samme betegnelse. Med `bareFasiten` sendes ikke noe til kjernen.
 */
function forloep(hjemmel: Hjemmel, { bareFasiten = false } = {}) {
  const { s, varsler } = medVarsler(hjemmel, 2);
  const hendelser: Hendelse[] = [];
  const ider = new Map<string, string>();
  const versjoner: { id: string; navn: string[] }[] = [];
  let staarKravet = false;
  let nr = 10;
  const dagen = () => (bareFasiten ? `2026-10-${++nr}` : dagenTil(s));
  const varselet = (valg: Valg): Posten['valg'] =>
    valg === 'fast sum' || valg === 'uendret'
      ? undefined
      : valg === 'kravet'
        ? 'kravet'
        : {
            varsel: {
              varselet: varsler[0],
              'annet varsel': varsler[1],
              'første krav': versjoner[0]?.id,
            }[valg],
          };

  const krav = (poster: Kravposter) => {
    const navn = Object.keys(poster);
    const forrige = staarKravet ? versjoner.at(-1)!.navn : [];
    const trekker = forrige.filter((x) => !navn.includes(x)).map((x) => ider.get(x)!);
    if (!bareFasiten) {
      s.send(
        'TE',
        kravet(
          hjemmel,
          navn.map((x) => {
            const valg = varselet(poster[x]);
            return {
              id: ider.get(x),
              ...(poster[x] === 'uendret'
                ? {}
                : valg === undefined
                  ? { hjemmel: null }
                  : valg === 'kravet'
                    ? { kravetErVarselet: true }
                    : { varsel: valg.varsel }),
            };
          }),
          trekker
        )
      );
      idene(s).forEach((id, i) => ider.set(navn[i], id));
    } else for (const x of navn) ider.set(x, ider.get(x) ?? x);
    const id = bareFasiten ? `krav ${versjoner.length + 1}` : gjeldende(s).id;
    hendelser.push({
      art: 'krav',
      dag: dagen(),
      id,
      poster: navn.map((x) => {
        const valg = varselet(poster[x]);
        return { id: ider.get(x)!, hjemmel: poster[x] === 'fast sum' ? null : hjemmel, valg };
      }),
    });
    versjoner.push({ id, navn });
    staarKravet = true;
  };

  const trekk = () => {
    if (!bareFasiten) s.send('TE', TREKKET);
    hendelser.push({ art: 'trekk', dag: dagen() });
    staarKravet = false;
  };

  const kommandoen = (sagt: Partial<Record<string, Standpunkt>>, sendt: string | null = null) =>
    svaretPaaKravet(
      s,
      versjoner.at(-1)!.navn.map((x) => sagt[x] ?? 'ikke nevnt'),
      gjeldende(s),
      sendt
    );
  /** Svaret på kravet fra løsningen, eller i en e-post som legges til. Gir brevet. */
  const svar = (sagt: Partial<Record<string, Standpunkt>>, somEpost = false): string => {
    let brev = `brev ${hendelser.length + 1}`;
    if (!bareFasiten) {
      const { gjeldendeSvar } = s.u().spor.vederlag;
      if (somEpost) {
        s.send('TE', innlegget(s));
        const dag = dagenTil(s);
        brev = s.send('BH', lagtTil(utenUtdypning(kommandoen(sagt, dag)), dag)).event_id;
      } else {
        const kommando = kommandoen(sagt);
        brev = s.send(
          'BH',
          gjeldendeSvar
            ? {
                type: 'revisjon',
                erstatter: gjeldendeSvar.id,
                svar: (kommando.svar as unknown[])[0],
              }
            : kommando
        ).event_id;
      }
    }
    hendelser.push({
      art: 'svar',
      dag: dagen(),
      lagtTil: somEpost,
      brev,
      krav: versjoner.at(-1)!.id,
      uttalelser: uttalelsene(sagt),
    });
    return brev;
  };
  const uttalelsene = (sagt: Partial<Record<string, Standpunkt>>) =>
    Object.entries(sagt).flatMap(([x, st]) =>
      st === 'ikke nevnt'
        ? []
        : [{ hjemmel, post: ider.get(x)!, varsel: null, iTide: st === 'i tide' }]
    );
  /** Svaret bare på varselet: brevet av 12. oktober, eller kravet for kravpostene i `sagt`. */
  const svarPaaVarselet = (sagt?: Partial<Record<string, 'for sent' | 'i tide'>>): string => {
    const brev = bareFasiten
      ? `brev ${hendelser.length + 1}`
      : s.send(
          'BH',
          sagt
            ? svaretBarePaaVarselet(
                s,
                hjemmel,
                Object.entries(sagt).map(([x, st]) => [ider.get(x)!, st!])
              )
            : svaretPaaVarselet(hjemmel, varsler[0], 'for sent')
        ).event_id;
    hendelser.push({
      art: 'svar',
      dag: dagen(),
      lagtTil: false,
      brev,
      ...(sagt
        ? { krav: versjoner.at(-1)!.id, bareVarselet: true, uttalelser: uttalelsene(sagt) }
        : { krav: null, uttalelser: [{ hjemmel, varsel: varsler[0], iTide: false }] }),
    });
    return brev;
  };

  const forKravpostene = (
    staar: readonly { gjelder: string; dokument: string }[],
    uavklart: readonly { gjelder: string; dokument: string }[]
  ): Record<string, Utfall> =>
    Object.fromEntries(
      versjoner.at(-1)!.navn.map((x) => {
        const [mot, maa] = [staar, uavklart].map((i) => i.find((y) => y.gjelder === ider.get(x)));
        expect(mot && maa, `${x} kan ikke både ha innsigelsen og være uavklart`).toBeUndefined();
        return [
          x,
          mot ? { staar: mot.dokument } : maa ? { maaTaStilling: maa.dokument } : 'gjelder ikke',
        ];
      })
    );
  /** Utfallet for hver kravpost i kravet er `rad`, både i fasiten og i kjernen. */
  const gir = (rad: Record<string, Utfall>) => {
    const fasit = innsigelseneEtterVedtakene(hendelser, null).map((i) => ({
      ...i,
      dokument: i.brev,
    }));
    expect(
      forKravpostene(
        fasit.filter((i) => !i.maaTaStilling),
        fasit.filter((i) => i.maaTaStilling)
      ),
      'fasiten'
    ).toEqual(rad);
    if (bareFasiten) return;
    const p = sakenNaa(s.u());
    expect(
      forKravpostene(innsigelseneFoer(p, 'vederlag'), uavklarteInnsigelser(p, 'vederlag')),
      'kjernen'
    ).toEqual(rad);
  };
  return {
    s,
    krav,
    trekk,
    svar,
    svarPaaVarselet,
    gir,
    /** Regelen som hindrer svaret på kravet fra løsningen, eller `null`. */
    hindrer: (sagt: Partial<Record<string, Standpunkt>>) => s.avvist('BH', kommandoen(sagt)),
    vises: () => innsigelserUtenKravpost(sakenNaa(s.u())).length > 0,
    enighet: () => s.u().spor.vederlag.enighet !== null,
    godta: () =>
      s.send('TE', {
        type: 'aksept',
        spor: 'vederlag',
        svar: s.u().spor.vederlag.gjeldendeSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      }),
  };
}

const dagenTil = (s: Sak) => s.journal.at(-1)!.tidsstempel.slice(0, 10);

/** Kravpostene viser til varselet av 12. oktober. */
const med = (...navn: string[]): Kravposter =>
  Object.fromEntries(navn.map((x) => [x, 'varselet' as const]));

const IKKE = 'gjelder ikke';

describe.each(HJEMLER)('ett varsel etter § %s for flere kravposter', (hjemmel) => {
  /** Kravet har P1 og P2, og innsigelsen er gjort gjeldende for P1 i svaret på kravet. */
  const besvart = (valg?: { bareFasiten: boolean }) => {
    const f = forloep(hjemmel, valg);
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent' });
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

  it('IV-36: bare P2 er tatt med', () => {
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

  it('IV-39: P1 viser til et annet varsel', () => {
    const { f } = trukket();
    f.krav({ P1: 'annet varsel', P2: 'varselet' });
    f.gir({ P1: IKKE, P2: IKKE });
    expect(f.vises()).toBe(true);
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

  it('IV-43: innsigelsen sto i et svar bare på varselet', () => {
    const f = forloep(hjemmel);
    const staar = { staar: f.svarPaaVarselet() };
    f.krav(med('P1', 'P2'));
    f.trekk();
    f.krav(med('P1', 'P2', 'fylling'));
    f.gir({ P1: staar, P2: staar, fylling: staar });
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

  it('IV-50 og IV-51: godkjenningen som legges til, nevner ikke varselet, og totalentreprenøren godtar den', () => {
    const { f, maa } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({}, true);
    expect(f.enighet()).toBe(false);
    f.gir({ P2: IKKE, P3: maa });
    const vist = () => innsigelserUtenKravpost(sakenNaa(f.s.u())).map((i) => i.uavklartFor.length);
    expect(vist(), 'innsigelsen vises med P3, som ikke er avklart').toEqual([1]);
    f.godta();
    expect(f.enighet()).toBe(true);
    expect(vist(), 'enige: innsigelsen vises uten et spørsmål, som i IV-55').toEqual([0]);
  });

  it('IV-50: byggherren svarer nei for P3 etter godkjenningen som er lagt til', () => {
    const { f } = trukket();
    f.krav(med('P2', 'P3'));
    f.svar({}, true);
    f.svar({ P3: 'i tide' });
    f.gir({ P2: IKKE, P3: IKKE });
    expect(f.enighet()).toBe(true);
  });

  it('IV-52 og IV-75: en ny versjon sendes etter godkjenningen som er lagt til, også når den er godtatt', () => {
    for (const godtatt of [false, true]) {
      const { f, maa } = trukket();
      f.krav(med('P2', 'P3'));
      f.svar({}, true);
      if (godtatt) f.godta();
      f.krav(med('P2', 'P3'));
      f.gir({ P2: IKKE, P3: maa });
    }
  });

  it('IV-53: e-posten gjentar innsigelsen for P1 og sier ikke noe om P3', () => {
    const { f, staar, maa } = trukket();
    f.krav(med('P1', 'P2', 'P3'));
    f.svar({ P1: 'for sent' }, true);
    expect(f.enighet()).toBe(false);
    f.gir({ P1: staar, P2: IKKE, P3: maa });
  });

  it('IV-54: e-posten godkjenner hele kravet og nevner ikke varselet', () => {
    const { f, brev, staar, maa } = trukket();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({}, true);
    expect(f.enighet()).toBe(false);
    f.gir({ P1: staar, P2: IKKE, fylling: maa });
    const { innsigelser_lest_med: lestMed } =
      f.s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag;
    expect(
      lestMed.map((x) => x.gjelder),
      `bare P1 leses med innsigelsen i ${brev}`
    ).toEqual([idene(f.s)[0]]);
  });

  it('IV-55: innsigelsen legges til etter godkjenningen av P3', () => {
    const f = forloep(hjemmel, { bareFasiten: true });
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent' }, true);
    f.trekk();
    f.krav(med('P2', 'P3'));
    f.svar({}, true);
    f.krav(med('P2', 'P3'));
    f.gir({ P2: IKKE, P3: { maaTaStilling: brev } });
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

  it('IV-63 og IV-65: kravet av 16. oktober var selv varselet', () => {
    const f = forloep(hjemmel, { bareFasiten: true });
    f.krav({ P1: 'kravet', P2: 'kravet' });
    const brev = f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav({ P1: 'første krav', fylling: 'første krav' });
    f.gir({ P1: { staar: brev }, fylling: { maaTaStilling: brev } });
    f.trekk();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.gir({ P1: IKKE, fylling: IKKE });
  });

  it('IV-64: innsigelsen sto i svaret bare på varselet i kravet', () => {
    const f = forloep(hjemmel, { bareFasiten: true });
    f.krav({ P1: 'kravet', P2: 'kravet' });
    const brev = f.svarPaaVarselet({ P1: 'for sent' });
    f.svar({});
    f.trekk();
    f.krav({ P1: 'første krav', fylling: 'første krav' });
    f.gir({ P1: { staar: brev }, fylling: { maaTaStilling: brev } });
  });

  it('IV-65: det nye kravet er selv varselet', () => {
    const { f } = trukket();
    f.krav({ P1: 'kravet', fylling: 'kravet' });
    f.gir({ P1: IKKE, fylling: IKKE });
    expect(f.vises()).toBe(true);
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

  it('IV-83: byggherren svarer også bare på varselet etter trekket, og P1 og P2 kommer i neste versjon', () => {
    const { f, staar } = trukket();
    const senere = { staar: f.svarPaaVarselet() };
    f.krav(med('spunting'));
    f.gir({ spunting: senere });
    expect(f.vises(), 'innsigelsen i svaret på kravet').toBe(true);
    f.krav(med('spunting', 'P1', 'P2'));
    f.gir({ spunting: senere, P1: staar, P2: senere });
    expect(f.vises()).toBe(false);
  });

  it('IV-79: innsigelsen i svaret bare på varselet er gitt opp for alle kravpostene', () => {
    const f = forloep(hjemmel);
    f.svarPaaVarselet();
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'i tide', fylling: 'i tide' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.gir({ P1: IKKE, P2: IKKE, fylling: IKKE, P4: IKKE });
  });

  it('IV-80: innsigelsen i svaret bare på varselet er gitt opp bare for P1', () => {
    const f = forloep(hjemmel);
    const staar = { staar: f.svarPaaVarselet() };
    f.krav(med('P1', 'P2', 'fylling'));
    f.svar({ P1: 'i tide', P2: 'for sent', fylling: 'for sent' });
    f.krav(med('P1', 'P2', 'fylling', 'P4'));
    f.gir({ P1: IKKE, P2: staar, fylling: staar, P4: staar });
  });
});

describe.each(HJEMLER)('som i tabellen, etter § %s', (hjemmel) => {
  it('byggherren må ta stilling for P2 når den hadde fast sum da innsigelsen ble gjort gjeldende, og nå viser til varselet (VS-U132 punkt 2, som IV-68)', () => {
    const f = forloep(hjemmel);
    f.krav({ P1: 'varselet', P2: 'fast sum' });
    const brev = f.svar({ P1: 'for sent' });
    f.trekk();
    f.krav(med('P2'));
    f.gir({ P2: { maaTaStilling: brev } });
  });

  it('er innsigelsen gitt opp for P1, og P1 trekkes for seg før hele kravet, kommer den ikke tilbake (VS-U96 punkt 10 og 12)', () => {
    const f = forloep(hjemmel);
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'i tide' });
    f.krav(med('P2'));
    f.trekk();
    f.krav(med('P1', 'P3'));
    f.gir({ P1: IKKE, P3: IKKE });
  });

  it('er innsigelsen gitt opp mellom to trekk, kommer den ikke tilbake (VS-U96 punkt 10 og 12)', () => {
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

it('IV-72 når kravet er kommet i en ny versjon før svaret bare på varselet: P2 sto i varselbrevet (VS-U133, VS-U113)', () => {
  const f = forloep('34.4');
  f.krav({ P1: 'kravet', P2: 'kravet' });
  f.krav({ P1: 'uendret', P2: 'uendret' });
  const staar = { staar: f.svarPaaVarselet({ P1: 'for sent' }) };
  f.gir({ P1: staar, P2: IKKE });
  expect(f.hindrer({ P1: 'for sent' }), 'svaret på kravet trenger ikke nevne P2').toBeNull();
});

describe.each(HJEMLER)('to svar samme dag, og ett er lagt til (§ %s, OV-U104)', (hjemmel) => {
  it.each(['for sent', 'i tide'] as const)(
    'svaret «%s» for P2 står, også når innsigelsen for P1 ble gjort gjeldende samme dag (VS-U132 punkt 3)',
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
