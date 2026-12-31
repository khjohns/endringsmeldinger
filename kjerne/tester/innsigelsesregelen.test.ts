/**
 * Innsigelsen mot at et varsel kom for sent (VS-U146 punkt 12 til 16). Hver test er
 * en rad, IM-01 til IM-76, i `docs/vedtaksregister/vurdering-tabeller-innsigelsen-2026-12-23.md`. Teksten i
 * vedtakene gjelder ved motstrid. «Lesning 1» til «lesning 6» i testnavnene er lesningene i #3415 som
 * oppdragsgiver ikke har bekreftet.
 *
 * Radene om en e-post som legges til, er tatt ut: et dokument endrer ikke utfallet (OV-U150 punkt 1).
 * De andre radene som mangler her, bygges senere:
 * - svar bare på varselet etter punkt 34.1.2 og 34.1.3 (VS-U138): IM-60 til IM-62
 * - et varsel som var glemt (VS-U139): IM-63 til IM-66
 * - grunnen etter punkt 34.3.3 (#3413): IM-43, IM-44 og IM-74, som bare er prøvd i fasiten her
 */

import { describe, expect, it } from 'vitest';
import { skjemaForUtkastet } from '../kommandoer/svarskjema.ts';
import type { Innsigelseshjemmel } from '../typer.ts';
import {
  innsigelseneFoer,
  innsigelseneISporene,
  innsigelserUtenKravpost,
  standpunkteneTilVarslene,
  tidligereInnsigelser,
  uavklarteInnsigelser,
} from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  laast,
  PAABEROPELSE,
  sak,
  vederlagskrav,
  vederlagssvar,
  somSvar,
} from './brevsak.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { type Hendelse, innsigelseneEtterVedtakene, type Innsigelse } from './innsigelsesfasit.ts';
import { dagenTil, forloep, IKKE, med } from './innsigelsesforloep.ts';
import { idene, type Sak, SVIKT } from './innsigelsessak.ts';
import {
  fastSum,
  FELLES,
  FELLESBESTEMMELSENE,
  FORESPORSELEN,
  forSent,
  fristen,
  kravetMedDokumentet,
  medVarselIDokumentet,
  fristkrav,
  svarer,
  svaret,
  TILFELLENE,
  tilfellene,
  trekk,
  utfallet,
  vederlaget,
} from './innsigelsestilfeller.ts';

const DATOEN = (dag: string) => `${Number(dag.slice(8))}. oktober 2026`;
const teksten = (s: Sak) => laast(s.journal.at(-1)!).join(' ');

describe('regelen (IM-01 til IM-09)', () => {
  it.each(FELLESBESTEMMELSENE)(
    'IM-01: byggherren har gitt opp innsigelsen etter § %s, og den kommer ikke tilbake i en ny versjon',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.svarer(true);
      expect(f.gir()).toBe('gjelder ikke');
      f.nyVersjon();
      expect(f.gir()).toBe('gjelder ikke');
    }
  );

  it.each(FELLESBESTEMMELSENE)(
    'IM-06, IM-10 og IM-13: innsigelsen etter § %s står når kravet kommer i ny versjon, og beholder datoen når den gjentas',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.nyVersjon();
      expect(f.gir()).toEqual({ staar: f.dokument });
      f.svarer(false);
      expect(teksten(f.s), 'brevet viser til det første').toContain(DATOEN(f.dag));
      expect(f.gir()).toEqual({ staar: f.dokument });
    }
  );

  it('IM-02: byggherren har svart ja for P3, og innsigelsen står i neste versjon', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.svar({ P1: 'for sent', P3: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.gir({ P1: { staar: brev }, P3: { staar: brev } });
  });

  it('IM-03: byggherren har avgrenset innsigelsen til P1, og svarer på P2 i hver versjon (VS-U146 punkt 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent', P2: 'i tide' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: IKKE });
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it('IM-04: etter § 34.4 sto P2 i kravet, og byggherren gjorde bare innsigelse for P1', () => {
    const f = forloep('34.4');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent', P2: 'i tide' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: IKKE });
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-76: frafall for B etter § %s lar innsigelsen mot A stå (#3631 resultat 3, VS-U146 punkt 12–13)',
    (hjemmel) => {
      for (const siste of ['varselet', 'senere varsel'] as const) {
        const f = forloep(hjemmel);
        f.krav(med('P1'));
        const brev = f.svar({ P1: 'for sent' });
        f.krav({ P1: 'annet varsel' });
        f.gir({ P1: { maaTaStilling: brev } });
        f.svar({ P1: 'for sent' });
        f.svar({ P1: 'i tide' });
        f.gir({ P1: IKKE });
        expect(f.vises(), 'A står fortsatt').toBe(true);
        if (siste === 'senere varsel') f.varsle();
        f.krav({ P1: siste });
        f.gir({ P1: siste === 'varselet' ? { staar: brev } : { maaTaStilling: brev } });
      }
    }
  );

  it('byggherren gjorde innsigelse mot to varsler i samme brev, og spørsmålet for P3 viser bare til kravposten med det samme varselet (VS-U137 punkt 1)', () => {
    const f = forloep('34.4');
    f.krav({ P1: 'varselet', P2: 'annet varsel' });
    f.svar({ P1: 'for sent', P2: 'for sent' });
    f.krav({ P1: 'varselet', P2: 'annet varsel', P3: 'varselet' });
    const uavklarte = uavklarteInnsigelser(f.s.u(), 'vederlag');
    expect(uavklarte.map((x) => x.gjortGjeldendeFor.map(f.navnet))).toEqual([['P1']]);
  });

  it('P2 med varsel B viser til svaret om B for P1 (#3462 JA C punkt 3)', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav({ P1: 'annet varsel' });
    const nytt = f.svar({ P1: 'for sent' });
    f.krav({ P1: 'uendret', P2: 'annet varsel' });
    f.gir({ P1: { staar: nytt }, P2: { maaTaStilling: nytt } });
    const uavklarte = uavklarteInnsigelser(f.s.u(), 'vederlag');
    expect(uavklarte.map((x) => x.gjortGjeldendeFor.map(f.navnet))).toEqual([['P1']]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    'P1 bytter til B etter § %s som allerede er besvart for P2 (#3462 JA C punkt 3)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const a = f.svar({ P1: 'for sent' });
      f.krav({ P1: 'varselet', P2: 'annet varsel' });
      const b = f.svar({ P1: 'for sent', P2: 'for sent' });
      f.gir({ P1: { staar: a }, P2: { staar: b } });
      f.krav({ P1: 'annet varsel', P2: 'annet varsel' });
      f.gir({ P1: { maaTaStilling: b }, P2: { staar: b } });
      f.svar({ P1: 'for sent', P2: 'for sent' });
      f.gir({ P1: { staar: b }, P2: { staar: b } });
    }
  );

  it('byggherren har sagt i et svar bare på varselet at det kom i tide, og standpunktet vises for kravposten (VS-U96 punkt 8)', () => {
    const f = forloep('34.3.3');
    const dokument = f.svarPaaVarselet('i tide');
    f.krav(med('P1'));
    const gjelder = idene(f.s)[0];
    expect(standpunkteneTilVarslene(f.s.u())).toEqual([
      { gjelder, hjemmel: '34.3.3', iTide: true, dokument },
    ]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    'byggherren ga opp innsigelsen mot varselet etter § %s, og gjorde så en ny for P1. Kravet trekkes, og den siste innsigelsen kan gis opp i et svar bare på varselet (VS-U137 punkt 4 og 12)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.svarPaaVarselet('for sent');
      f.svarPaaVarselet('i tide', true);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.gir({ P1: { staar: brev } });
      f.trekk();
      expect(innsigelseneFoer(f.s.u(), 'vederlag', f.varsler[0])).toEqual([
        { gjelder: f.varsler[0], hjemmel, dokument: brev },
      ]);
      f.svarPaaVarselet('i tide', true);
      expect(innsigelseneFoer(f.s.u(), 'vederlag', f.varsler[0])).toEqual([]);
      f.krav(med('P1'));
      f.gir({ P1: IKKE });
    }
  );

  it('IM-05 og IM-07: etter § 34.3.3 må byggherren ta stilling til P2 i det første svaret (VS-U146 punkt 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it('IM-07: etter § 34.4 er P2 en ny kravpost med det samme varselet, og byggherren må ta stilling', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    const foer = f.s.u();
    f.svar({ P1: 'for sent', P2: 'i tide' });
    const svaret = f.s.u().spor.vederlag.gjeldendeSvar!;
    expect(innsigelseneISporene(foer, [svaret]).uavklart).toMatchObject([
      { gjelder: idene(f.s)[1], hjemmel: '34.4', dokument: brev },
    ]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-08 og IM-42: P1 viser til et annet varsel etter § %s, og byggherren må ta stilling. B får egen dato (#3462 JA C punkt 3)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.gir({ P1: { maaTaStilling: brev } });
      expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
      const nytt = f.svar({ P1: 'for sent' });
      f.gir({ P1: { staar: nytt } });
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    '#3462 JA C punkt 3: P1 viser til et varsel etter § %s sendt etter innsigelsen, og et ja får datoen for det nye svaret',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.varsle();
      f.krav({ P1: 'senere varsel' });
      f.gir({ P1: { maaTaStilling: brev } });
      const nytt = f.svar({ P1: 'for sent' });
      f.gir({ P1: { staar: nytt } });
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    'IM-09 og IM-50: P2 er en ny kravpost med et nytt varsel etter § %s, og innsigelsen bare vises',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.trekk();
      f.krav({ P2: 'annet varsel' });
      f.gir({ P2: IKKE });
      expect(f.vises()).toBe(true);
      expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
      expect(f.hindrer({ P2: 'i tide' })).toBeNull();
    }
  );
});

describe('hva fristen regnes fra (IM-10 til IM-15)', () => {
  it.each([false, true])(
    'IM-10: innsigelsen mot varselet i første krav står etter trekk, også nytt varsel = %s (OV-U148 nr. 46, VS-U163 nr. 2)',
    (nytt) => {
      const f = forSent('33.4');
      const foerste = f.s.krav('frist');
      f.s.send('TE', trekk('frist'));
      f.s.send(
        'TE',
        nytt
          ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [{ kravet: true }] } }
          : FRISTKRAV
      );
      expect(f.s.u().spor.frist.gjeldendeKrav!.innhold.viser_til).toMatchObject([
        { id: foerste },
        ...(nytt ? [{ id: f.s.krav('frist') }] : []),
      ]);
      expect(f.gir()).toEqual({ staar: f.dokument });
    }
  );

  it('IM-10: etter trekk viser ikke det nye kravet til dokumentet igjen. Byggherren må ta stilling til det nye varselet etter § 33.4', () => {
    const { s, dokument } = TILFELLENE['33.4'].ta_stilling!();
    expect(s.u().spor.frist.gjeldendeKrav!.innhold.viser_til).toMatchObject([
      { id: s.krav('frist') },
    ]);
    expect(utfallet(s, 'frist', '33.4')).toEqual({ maaTaStilling: dokument });
  });

  it.each([false, true])(
    'IM-10: innsigelsen mot varselet etter § 34.1.2 i det første kravet står etter trekk, også nytt varsel = %s (VS-U173)',
    (nytt) => {
      const f = forSent('34.1.2');
      f.s.send('TE', trekk('vederlag'));
      const { krav } = FELLES['34.1.2'];
      f.s.send(
        'TE',
        nytt
          ? { ...krav, innhold: { ...(krav.innhold as Data), viser_til: [{ kravet: true }] } }
          : krav
      );
      expect(f.gir()).toEqual({ staar: f.dokument });
    }
  );

  it('IM-10, IM-11 og IM-49: det nye kravet viser ikke til dokumentet igjen, og er selv varselet etter § 34.1.2. Byggherren må ta stilling', () => {
    const { s, dokument } = TILFELLENE['34.1.2'].ta_stilling!();
    expect(utfallet(s, 'vederlag', '34.1.2')).toEqual({ maaTaStilling: dokument });
  });

  it('IM-10 og IM-49: en ny særskilt kravpost som selv er et nytt varsel har ingen stående innsigelse (VS-U146 punkt 8, 9 og 13)', () => {
    const f = forSent('34.1.3');
    f.s.send('TE', trekk('vederlag'));
    f.s.send('TE', FELLES['34.1.3'].krav);
    expect(f.gir()).toBe(IKKE);
  });

  it('IM-10 og IM-49: svaret om B etter § 34.1.2 frafaller ikke innsigelsen mot A (#3631 resultat 3, VS-U146 punkt 12–13)', () => {
    const { s, dokument, varsel } = medVarselIDokumentet('34.1.2');
    s.send('TE', trekk('vederlag'));
    s.send('TE', fastSum(80000));
    svarer(s, 'vederlag', vederlaget(s, {}, true));
    expect(utfallet(s, 'vederlag', '34.1.2')).toBe('gjelder ikke');
    expect(s.u().spor.vederlag.enighet, 'byggherren godkjenner alt').not.toBeNull();
    s.send('TE', trekk('vederlag'));
    s.send('TE', kravetMedDokumentet('34.1.2', varsel));
    expect(utfallet(s, 'vederlag', '34.1.2'), 'A igjen').toEqual({ staar: dokument });
  });

  /** 10 dager er krevd, og byggherren mente at dagene kom for sent og at 4 dager måtte forstås. */
  const forSenteDager = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', fristkrav(10));
    const dokument = svarer(s, 'frist', fristen({ ...fireDager, dager: 10 }));
    return { s, dokument };
  };
  const fireDager = { spesifisert_krav_ok: false, dager_maatte_forstaa: 4 };

  it.each([
    ['IM-12 og IM-47', 10],
    ['IM-12 og IM-48', 14],
  ])(
    '%s: et nytt krav på %i dager er et nytt varsel etter § 33.6.1, og byggherren må ta stilling (lesning 1 for datoen)',
    (_, dager) => {
      const { s, dokument } = forSenteDager();
      s.send('TE', fristkrav(dager));
      expect(utfallet(s, 'frist', '33.6.1')).toEqual({ maaTaStilling: dokument });
      const nytt = svarer(s, 'frist', fristen({ ...fireDager, dager }));
      expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
        frister: [{ godkjent_dager: 4, subsidiaert_godkjent_dager: dager }],
      });
      expect(utfallet(s, 'frist', '33.6.1'), 'med datoen byggherren sier det').toEqual({
        staar: nytt,
      });
    }
  );

  it('IM-47: er svaret sendt fra løsningen samme dag som det nye kravet, er innsigelsen gjort før det (VS-U137 punkt 11 og 13)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', fristkrav(10), true);
    const for4 = () => svaret(s, 'frist', fristen({ ...fireDager, dager: 10 }));
    const dokument = s.send('BH', for4(), true).event_id;
    s.send('TE', fristkrav(10));
    expect(utfallet(s, 'frist', '33.6.1')).toEqual({ maaTaStilling: dokument });
    const nytt = s.send('BH', for4()).event_id;
    expect(utfallet(s, 'frist', '33.6.1')).toEqual({ staar: nytt });
  });

  it('IM-47: sier byggherren at det nye kravet kom i tide, er 10 dager godkjent', () => {
    const { s } = forSenteDager();
    s.send('TE', fristkrav(10));
    svarer(s, 'frist', fristen({ dager: 10 }));
    expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
      frister: [{ godkjent_dager: 10 }],
    });
    expect(s.u().spor.frist.enighet).not.toBeNull();
    expect(utfallet(s, 'frist', '33.6.1')).toBe('gjelder ikke');
  });

  it.each(['kravet', 'begrunnelsen'] as const)(
    'IM-13 og IM-52 (lesning 5): %s som svarte på forespørselen, kom for sent, og innsigelsen står også når kravet trekkes og sendes på nytt (VS-U140)',
    (svarteMed) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('BH', FORESPORSELEN);
      if (svarteMed === 'begrunnelsen') {
        const [f] = s.u().spor.frist.foresporsler;
        s.send('TE', {
          type: 'foresporselssvar',
          svarer_paa: [{ hendelse: f.hendelse, element: f.foresporsel, dato: f.sendt }],
          utdypning: 'Dagene kan ikke beregnes ennå.',
        });
      }
      const vurderinger = {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        foresporsel_svar_ok: false,
        vilkar_oppfylt: true,
        dager: 20,
      };
      s.send('TE', svarteMed === 'kravet' ? somSvar(s, fristkrav(20)) : fristkrav(20));
      const dokument = svarer(s, 'frist', vurderinger);
      const dag = dagenTil(s);
      s.send('TE', trekk('frist'));
      s.send('TE', fristkrav(20));
      expect(utfallet(s, 'frist', '33.6.2')).toEqual({ staar: dokument });
      svarer(s, 'frist', vurderinger);
      expect(teksten(s), 'brevet viser til det første').toContain(DATOEN(dag));
      expect(utfallet(s, 'frist', '33.6.2')).toEqual({ staar: dokument });
    }
  );

  it('IM-14: grunnen etter § 34.3.3 er ikke oppgitt. Den er den samme for P1 med det samme varselet, og ukjent for P2', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  });

  it('IM-15: arbeidet etter § 34.4 er det samme for P1, også med et annet varsel, og ukjent for P2', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const maa = { maaTaStilling: f.svar({ P1: 'for sent' }) };
    f.krav({ P1: 'annet varsel', P2: 'varselet' });
    f.gir({ P1: maa, P2: maa });
    f.krav({ P1: 'annet varsel', P2: 'varselet', P3: 'annet varsel' });
    f.gir({ P1: maa, P2: maa, P3: IKKE });
  });
});

describe('et nytt svar på et krav på 80 000 kr (IM-23 og IM-24)', () => {
  /** Kravet er selv varselet etter punkt 34.1.2. */
  const medKravet = () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', fastSum(80000));
    return s;
  };
  it('IM-23 og IM-24: innsigelsen gis opp i et nytt svar, og partene er enige om 80 000 kr', () => {
    const s = medKravet();
    const delvis = { vurdering: 'delvis', godkjent_beloep: 50000 };
    svarer(s, 'vederlag', vederlaget(s, delvis, false));
    expect(s.u().spor.vederlag.gjeldendeSvar!.utregning, 'forutsetning').toMatchObject({
      godkjent_beloep: 0,
      subsidiaert_godkjent_beloep: 50000,
    });
    const dokument = svarer(s, 'vederlag', vederlaget(s, {}, true));
    const { gjeldendeSvar, enighet } = s.u().spor.vederlag;
    expect(gjeldendeSvar).toMatchObject({ dokument, utregning: { godkjent_beloep: 80000 } });
    expect(enighet?.grunnlag).toMatchObject({ kilde: 'sammenfall', svar: gjeldendeSvar!.id });
    expect(innsigelseneFoer(s.u(), 'vederlag')).toEqual([]);
  });
});

describe('når noe er endret (IM-40 til IM-57)', () => {
  it('IM-40: kravet økes til 90 000 kr. Godkjennes det, er 0 kr godkjent prinsipalt og 90 000 kr subsidiært', () => {
    const f = forSent('34.1.2');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
    f.svarer(false);
    const { gjeldendeSvar, enighet } = f.s.u().spor.vederlag;
    expect(gjeldendeSvar!.utregning).toMatchObject({
      godkjent_beloep: 0,
      subsidiaert_godkjent_beloep: 90000,
    });
    expect(enighet).toBeNull();
  });

  it('IM-45 (lesning 3): innsigelsen sto i et svar bare på varselet etter § 34.4. Byggherren tar stilling til P1 og P2, og kan svare ulikt', () => {
    const f = forloep('34.4');
    const brev = f.svarPaaVarselet();
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { maaTaStilling: brev }, P2: { maaTaStilling: brev } });
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for P2').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P2: 'i tide' }), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
    f.svar({ P1: 'for sent', P2: 'i tide' });
    f.gir({ P1: { staar: brev }, P2: IKKE });
  });

  it('IM-46: innsigelsen sto i svaret på kravet for P1, og felt 2 kommer som P2 i neste versjon', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  });

  it('IM-51: påberopelsen kommer i ny versjon, og innsigelsen etter § 32.2 står', () => {
    const f = forSent('32.2');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('IM-52: kravet på dager kommer i ny versjon, og innsigelsen etter § 33.6.2 står (VS-U140)', () => {
    const f = forSent('33.6.2');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('IM-53: kravet om nedsatt produktivitet økes fra 40 000 til 60 000 kr, og innsigelsen etter § 34.1.3 står', () => {
    const f = forSent('34.1.3');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('IM-54: det samme forholdet gir et nytt hinder, og innsigelsen etter § 33.4 står', () => {
    const f = forSent('33.4');
    f.s.send('TE', { ...fristkrav(30), utdypning: 'Pelingen hindrer også grøfta.' });
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('IM-59: P1 viser til et nytt varsel etter § 34.3.3 uten at grunnen er oppgitt, og byggherren må ta stilling', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.varsle();
    f.krav({ P1: 'senere varsel' });
    f.gir({ P1: { maaTaStilling: brev } });
  });

  it('IM-75: byggherren svarte nei for P3, og en senere innsigelse for P3 er ny', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.svar({ P1: 'for sent', P3: 'i tide' });
    const nytt = f.svar({ P1: 'for sent', P3: 'for sent' });
    f.gir({ P1: { staar: brev }, P3: { staar: nytt } });
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-76: P1 viser til et annet varsel etter § %s, byggherren svarer nei, og P1 viser så til det forrige varselet igjen',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.svar({ P1: 'i tide' });
      f.gir({ P1: IKKE });
      f.krav(med('P1'));
      f.gir({ P1: { staar: brev } });
    }
  );
});

describe('byggherrens svar nevner bare P1 (§ 34.3.3, IM-72 og IM-73)', () => {
  const bareP1 = () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent' });
    return { f, staar: { staar: brev }, maa: { maaTaStilling: brev } };
  };

  it('IM-72: totalentreprenøren godtar svaret, og enigheten er med innsigelsen for P1 og uten for P2', () => {
    const { f } = bareP1();
    f.godta();
    const { gjeldendeSvar, enighet } = f.s.u().spor.vederlag;
    expect(enighet?.grunnlag.svar).toBe(gjeldendeSvar!.id);
    const medInnsigelsen = gjeldendeSvar!.standpunkter.flatMap((st) =>
      st.art === 'rettidighet' && !st.iTide ? [f.navnet(st.gjelder)] : []
    );
    expect(medInnsigelsen).toEqual(['P1']);
    expect(f.vises(), 'partene er enige, så det er ikke noe å ta stilling til').toBe(false);
  });

  it('etter varselbyttet faller spørsmålet om innsigelsen bort når svaret godtas (VS-U146 punkt 11 og 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const dokument = f.svar({ P1: 'for sent' });
    const [fra, til] = f.varsler;
    f.s.send('TE', { type: 'bytte_av_varsel', fra, til: [{ varsel: til }] });
    const innsigelsene = () => innsigelserUtenKravpost(f.s.u());
    expect(innsigelsene()).toMatchObject([{ dokument, uavklartFor: idene(f.s) }]);
    f.godta();
    expect(f.enighet()).toBe(true);
    expect(innsigelsene()).toMatchObject([{ dokument, uavklartFor: [] }]);
  });

  it('IM-73: P3 kommer etter at P2 er avklart, og byggherren må ta stilling til P3 (VS-U146 punkt 12)', () => {
    const { f, staar, maa } = bareP1();
    f.krav(med('P1', 'P2', 'P3'));
    f.gir({ P1: staar, P2: IKKE, P3: maa });
  });
});

describe('forløp C, E og F i #3294', () => {
  const brevet = (f: { s: Sak }) => teksten(f.s).replaceAll('\u00a0', ' ');

  it.each(['34.3.3', '34.4'] as const)(
    'forløp C: innsigelsen for P1 gis opp i et svar bare på varselet etter § %s etter at kravet er trukket. Brevet sier det, og den står ikke når P1 sendes på nytt',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      const dag = dagenTil(f.s);
      f.trekk();
      f.svarPaaVarselet('i tide');
      expect(brevet(f)).toContain('Byggherren gir opp innsigelsen');
      expect(brevet(f), 'brevet innsigelsen sto i').toContain(DATOEN(dag));
      f.krav(med('P1'));
      f.gir({ P1: IKKE });
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    'TK-57: P1 viser til et annet varsel etter punkt %s i et nytt krav. Uten innsigelse mot det utelates varselet (VS-U146 punkt 12 og 16)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.svar({ P1: 'i tide' });
      expect(brevet(f)).toContain('P1');
      expect(brevet(f)).not.toMatch(/innsigelse|varselet/i);
    }
  );

  it('forløp E: byggherren svarer på nytt på det samme kravet etter et nei for P2, og svarer på nytt for P2 (VS-U146 punkt 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent', P2: 'i tide' });
    expect(f.hindrer({ P1: 'for sent' }), 'uten å nevne P2').toBe('UGYLDIG_VURDERING');
    f.svar({ P1: 'for sent' });
    f.gir({ P1: { staar: brev }, P2: IKKE });
  });

  it.each(['34.3.3', '34.4'] as const)(
    'forløp F: byggherren svarte ja for P2 etter § %s, og P3 kommer. Det første brevet nevnes bare med P1, som sto i det (MM-U50)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.krav(med('P1', 'P2'));
      f.svar({ P1: 'for sent', P2: 'for sent' });
      f.krav(med('P1', 'P2', 'P3'));
      f.gir({ P1: { staar: brev }, P2: { staar: brev }, P3: { maaTaStilling: brev } });
      const [uavklart] = uavklarteInnsigelser(f.s.u(), 'vederlag');
      expect(uavklart.gjortGjeldendeFor.map(f.navnet)).toEqual(['P1']);
    }
  );
});

describe('innsigelsen ved hvert varsel i svarskjemaet, for alle bestemmelsene (#3454, VS-U137 punkt 5, 10 og 14)', () => {
  const vist = (s: Sak, hjemmel: Innsigelseshjemmel) =>
    tidligereInnsigelser(s.u(), TILFELLENE[hjemmel].spor)
      .filter((x) => x.hjemmel === hjemmel)
      .map(({ utfall, dokument, dag }) => ({ utfall, dokument, dag }));

  it.each(tilfellene())('§ $hjemmel, $utfall: brevet og dagen', ({ hjemmel, utfall, saken }) => {
    const { s, dokument, dag } = saken();
    expect(vist(s, hjemmel)).toEqual([{ utfall, dokument, dag }]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: den står for P1, må tas stilling til for P2 med det samme varselet og vises ikke for P3 med et annet',
    (hjemmel) => {
      const f = forloep(hjemmel);
      const utfall = () => vist(f.s, hjemmel).map((x) => x.utfall);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.krav(med('P1', 'P2'));
      expect(utfall()).toEqual(['staar', 'ta_stilling']);
      f.krav({ P1: 'varselet', P3: 'annet varsel' });
      expect(utfall()).toEqual(['staar']);
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: innsigelsen som ikke gjelder kravposten, vises også når en annen står eller må tas stilling til',
    (hjemmel) => {
      for (const [andre, utfall] of [
        ['P1', 'staar'],
        ['P3', 'ta_stilling'],
      ] as const) {
        const f = forloep(hjemmel);
        f.krav({ P1: 'varselet', P2: 'annet varsel' });
        f.svar({ P1: 'for sent', P2: 'for sent' });
        f.krav({ [andre]: 'varselet' });
        const innsigelsene = tidligereInnsigelser(f.s.u(), 'vederlag');
        expect(
          innsigelsene.map((x) => [
            x.utfall,
            x.gjortGjeldendeFor.map(f.navnet),
            f.navnet(x.gjelder),
          ])
        ).toEqual([
          ['vises', ['P2'], andre],
          [utfall, ['P1'], andre],
        ]);
      }
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: A og B har hvert sitt svar og varselbrev (#3462 JA C punkt 3)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const dokument = f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      const nytt = f.svar({ P1: 'for sent' });
      const u = f.s.u();
      expect(tidligereInnsigelser(u, 'vederlag').map((x) => [x.dokument, x.motBrevet])).toEqual([
        [dokument, u.elementer[f.varsler[0]].hendelse],
        [nytt, u.elementer[f.varsler[1]].hendelse],
      ]);
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: P2 bytter til B mens P1 beholder A (#3462 JA C punkt 3)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const dokument = f.svar({ P1: 'for sent' });
      f.krav(med('P1', 'P2'));
      f.svar({ P1: 'for sent', P2: 'for sent' });
      f.krav({ P1: 'varselet', P2: 'annet varsel' });
      const nytt = f.svar({ P1: 'for sent', P2: 'for sent' });
      const u = f.s.u();
      const brevet = u.elementer[f.varsler[0]].hendelse;
      expect(
        tidligereInnsigelser(u, 'vederlag').map((x) => [
          f.navnet(x.gjelder),
          x.dokument,
          x.motBrevet,
        ])
      ).toEqual([
        ['P1', dokument, brevet],
        ['P2', dokument, brevet],
        ['P2', nytt, u.elementer[f.varsler[1]].hendelse],
      ]);
    }
  );

  it.each(FELLESBESTEMMELSENE)(
    '§ %s: en innsigelse byggherren har gjentatt, vises med brevet og dagen den først ble gjort gjeldende',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.nyVersjon();
      f.svarer(false);
      expect(vist(f.s, hjemmel)).toEqual([{ utfall: 'staar', dokument: f.dokument, dag: f.dag }]);
    }
  );

  it.each(FELLESBESTEMMELSENE)('§ %s: en innsigelse som er gitt opp, vises ikke', (hjemmel) => {
    const f = forSent(hjemmel);
    f.svarer(true);
    expect(vist(f.s, hjemmel)).toEqual([]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: en innsigelse som er gitt opp for en kravpost, vises ikke når kravposten er trukket',
    (hjemmel) => {
      const saken = (gittOpp: boolean) => {
        const f = forloep(hjemmel);
        f.krav(med('P1'));
        f.svar({ P1: 'for sent' });
        if (gittOpp) f.svar({ P1: 'i tide' });
        f.krav({ P2: 'annet varsel' });
        return vist(f.s, hjemmel);
      };
      expect(saken(false), 'kontrollsak').toMatchObject([{ utfall: 'vises' }]);
      expect(saken(true)).toEqual([]);
    }
  );

  it.each(['33.4', '33.6.2', '34.1.2', '34.1.3'] as const)(
    '§ %s: «i tide» i svaret på den nye versjonen gir opp innsigelsen',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.nyVersjon();
      expect(tidligereInnsigelser(f.s.u(), FELLES[hjemmel].spor)[0]!.iTideBetyr).toBe('gir_opp');
      f.svarer(true);
      expect(vist(f.s, hjemmel)).toEqual([]);
    }
  );

  it.each(['33.4', '33.6.1', '33.6.2'] as const)(
    'punkt %s gir ikke vilkår for dagene før byggherren velger innsigelsen på nytt (VS-U146 punkt 12)',
    (hjemmel) => {
      const { s } = TILFELLENE[hjemmel].staar!();
      const utkast = {
        spor: 'frist' as const,
        gjelder: s.u().spor.frist.gjeldendeKrav!.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { frister: [{}] },
        resultat: {},
      };
      const { standpunkter } = skjemaForUtkastet(utkast, s.u(), KJERNE.regler);
      expect(standpunkter.find((x) => x.art === 'dager')!.forutsetninger).toEqual([]);
    }
  );
});

describe('flere særskilte kravposter med det samme varselet etter § 34.1.3 (OV-U152)', () => {
  const post = (beskrivelse: string, beloep: number) => ({
    beskrivelse,
    saerskilt: 'produktivitet',
    oppgjoersform: 'tilbud',
    beloep,
  });
  const betong = post('Betongarbeid', 120000);
  const armering = post('Armeringsarbeid', 80000);
  const utenVarselet = { aksepterer: true, vurdering: 'godkjent' };
  const godkjent = { ...utenVarselet, saerskilt_varslet_i_tide: true };

  it('innsigelsen for P1 står ikke mot en ny kravpost med det samme varselet, og byggherren må ta stilling til den (VS-U146 punkt 12)', () => {
    const s = sak();
    const paaKravet = (poster: Record<string, Data>): Data => ({
      type: 'brev',
      svar: [vederlagssvar(s, poster)],
    });
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.3', gjelder: 'Montasje', utgifter: 'produktivitet' }],
    });
    const varsler = [{ hjemmel: '34.1.3', varsel: s.u().spor.vederlag.varsler['34.1.3']!.id }];
    s.send('TE', vederlagskrav([{ ...betong, varsler }]));
    const forSent = { ...godkjent, saerskilt_varslet_i_tide: false, begrenset_beloep: 30000 };
    const brev = s.send('BH', paaKravet({ P1: forSent })).event_id;
    s.send(
      'TE',
      vederlagskrav([
        { betegnelse: 'P1', ...betong, varsler },
        { ...armering, varsler },
      ])
    );
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    expect(innsigelseneFoer(s.u(), 'vederlag')).toEqual([
      { gjelder: p1.id, hjemmel: '34.1.3', dokument: brev },
    ]);
    expect(uavklarteInnsigelser(s.u(), 'vederlag')).toMatchObject([
      { gjelder: p2.id, hjemmel: '34.1.3', dokument: brev },
    ]);
    expect(s.avvist('BH', paaKravet({ P1: forSent, P2: utenVarselet }))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', paaKravet({ P1: forSent, P2: godkjent }))).toBeNull();
  });
});

describe('fasiten alene, til kjernen kjenner grunnen (#3413) og flere særskilte poster', () => {
  const grunner = (...x: [string, string][]) => Object.fromEntries(x);
  const medStein = () => {
    const f = forloep('34.3.3', { bareFasiten: true });
    f.krav(med('P1'), { P1: 'stein' });
    return { f, brev: f.svar({ P1: 'for sent' }) };
  };

  it('IM-43: transport er en ny kravpost med det samme varselet og den samme grunnen', () => {
    const { f, brev } = medStein();
    f.krav(med('P1', 'transport'), grunner(['P1', 'stein'], ['transport', 'stein']));
    f.gir({ P1: { staar: brev }, transport: { staar: brev } });
  });

  it('IM-44, IV-25 og IV-26: P1 viser til et nytt varsel om vinterarbeid, og innsigelsen gjelder ikke det', () => {
    const { f } = medStein();
    f.krav({ P1: 'annet varsel' }, { P1: 'vinterarbeid' });
    f.gir({ P1: IKKE });
  });

  it('IM-74 (lesning 4): en ny kravpost med den samme grunnen har et nytt varsel', () => {
    const { f, brev } = medStein();
    f.krav({ P1: 'varselet', P2: 'annet varsel' }, grunner(['P1', 'stein'], ['P2', 'stein']));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  });

  it.each([
    ['det samme varselet', 'V1', { maaTaStilling: true }],
    ['et nytt varsel', 'V2', null],
  ] as const)('IM-11: en annen særskilt post etter § 34.1.3 har %s', (_, varsel, ventet) => {
    const krav = (id: string, dag: string, gjelder: string, v: string): Hendelse => ({
      art: 'krav',
      spor: 'vederlag',
      dag,
      id,
      poster: [],
      felles: [{ hjemmel: '34.1.3', varsel: v, gjelder }],
    });
    const hendelser: Hendelse[] = [
      krav('krav 1', '2026-10-12', 'produktivitet', 'V1'),
      {
        art: 'svar',
        dag: '2026-10-13',

        brev: 'brev 2',
        krav: 'krav 1',
        uttalelser: [{ hjemmel: '34.1.3', varsel: 'V1', gjelder: 'produktivitet', iTide: false }],
      },
      krav('krav 2', '2026-10-14', 'en annen post', varsel),
    ];
    const rad: Innsigelse = { hjemmel: '34.1.3', gjelder: varsel, brev: 'brev 2' };
    expect(innsigelseneEtterVedtakene(hendelser)).toEqual(ventet ? [{ ...rad, ...ventet }] : []);
  });
});
