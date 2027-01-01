/** Forløpene IM-01 til IM-76 fra tabellen 23. desember, lest etter VS-U178 og VS-U179. */
import { describe, expect, it } from 'vitest';
import { skjemaForUtkastet } from '../kommandoer/svarskjema.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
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
import { dagenTil, forloep, lest, med } from './innsigelsesforloep.ts';
import { type Sak, SVIKT } from './innsigelsessak.ts';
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
  motDagene,
  svarer,
  svaret,
  trekk,
  vederlaget,
} from './innsigelsestilfeller.ts';

const DATOEN = (dag: string) => `${Number(dag.slice(8))}. oktober 2026`;
const teksten = (s: Sak) => laast(s.journal.at(-1)!).join(' ');

const valgene = (s: Sak) => lest(s).map((p) => p.iTide);
const utenDokumentet = (hjemmel: '33.4' | '34.1.2') => {
  const f = medVarselIDokumentet(hjemmel);
  f.s.send('TE', trekk(FELLES[hjemmel].spor));
  f.s.send('TE', FELLES[hjemmel].krav);
  return f;
};
describe('regelen (IM-01 til IM-09)', () => {
  it.each(FELLESBESTEMMELSENE)(
    'IM-01: begge svarene etter § %s er meddelt ved ny versjon',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.svarer(true);
      expect(valgene(f.s)).toEqual([false, true]);
      f.nyVersjon();
      expect(valgene(f.s)).toEqual([false, true]);
    }
  );

  it.each(FELLESBESTEMMELSENE)(
    'IM-06, IM-10 og IM-13: hvert svar etter § %s har egen dato og ingen automatisk henvisning',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.nyVersjon();
      expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
      const nytt = f.svarer(false);
      expect(teksten(f.s)).not.toContain(DATOEN(f.dag));
      expect(lest(f.s)).toMatchObject([
        { brev: f.dokument, dag: f.dag, iTide: false },
        { brev: nytt, dag: dagenTil(f.s), iTide: false },
      ]);
    }
  );

  it('IM-02: begge svarene bevares i neste versjon', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.svar({ P1: 'for sent', P3: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.sjekk();
  });

  it('IM-03: byggherren har avgrenset innsigelsen til P1, og svarer på P2 i hver versjon (VS-U146 punkt 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent', P2: 'i tide' });
    f.krav(med('P1', 'P2'));
    f.sjekk();
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it('IM-04: etter § 34.4 sto P2 i kravet, og byggherren gjorde bare innsigelse for P1', () => {
    const f = forloep('34.4');
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent', P2: 'i tide' });
    f.krav(med('P1', 'P2'));
    f.sjekk();
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-76: begge svar om B etter § %s og svaret om A bevares ved varselbytte',
    (hjemmel) => {
      for (const siste of ['varselet', 'senere varsel'] as const) {
        const f = forloep(hjemmel);
        f.krav(med('P1'));
        f.svar({ P1: 'for sent' });
        f.krav({ P1: 'annet varsel' });
        f.sjekk();
        f.svar({ P1: 'for sent' });
        f.svar({ P1: 'i tide' });
        f.sjekk();
        if (siste === 'senere varsel') f.varsle();
        f.krav({ P1: siste });
        f.sjekk();
      }
    }
  );

  it('byggherren gjorde innsigelse mot to varsler i samme brev, og ingen av dem gjelder P3 (VS-U146 punkt 12)', () => {
    const f = forloep('34.4');
    f.krav({ P1: 'varselet', P2: 'annet varsel' });
    f.svar({ P1: 'for sent', P2: 'for sent' });
    f.krav({ P1: 'varselet', P2: 'annet varsel', P3: 'varselet' });
    f.sjekk();
    expect(tidligereSvar(f.s.u()).map((x) => x.varsler.map((v) => v.varsel))).toEqual([
      [f.varsler[0]],
      [f.varsler[1]],
    ]);
    expect(f.hindrer({ P1: 'for sent', P2: 'for sent' })).toBe('UGYLDIG_VURDERING');
  });

  it('svarene for P1 og P2 har hvert sitt varsel (#3462)', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav({ P1: 'annet varsel' });
    f.svar({ P1: 'for sent' });
    f.krav({ P1: 'uendret', P2: 'annet varsel' });
    f.sjekk();
    expect(tidligereSvar(f.s.u()).map((x) => x.varsler.map((v) => v.varsel))).toEqual([
      [f.varsler[0]],
      [f.varsler[1]],
    ]);
    f.svar({ P1: 'for sent', P2: 'for sent' });
    f.sjekk();
  });

  it.each(['34.3.3', '34.4'] as const)(
    'P1 bytter til B etter § %s som allerede er besvart for P2 (#3462 JA C punkt 3)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.krav({ P1: 'varselet', P2: 'annet varsel' });
      f.svar({ P1: 'for sent', P2: 'for sent' });
      f.sjekk();
      f.krav({ P1: 'annet varsel', P2: 'annet varsel' });
      f.sjekk();
      f.svar({ P1: 'for sent', P2: 'for sent' });
      f.sjekk();
    }
  );

  it('byggherren har sagt i et svar bare på varselet at det kom i tide, og standpunktet vises for kravposten (VS-U96 punkt 8)', () => {
    const f = forloep('34.3.3');
    const dokument = f.svarPaaVarselet('i tide');
    f.krav(med('P1'));
    expect(tidligereSvar(f.s.u())).toMatchObject([
      { dokument, svar: { gjelder: f.varsler[0] }, standpunkt: { hjemmel: '34.3.3', iTide: true } },
    ]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    'innsigelse og revisjon etter § %s om både varsel og krav kan leses etter trekk',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.svarPaaVarselet('for sent');
      f.svarPaaVarselet('i tide', true);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.sjekk();
      f.trekk();
      f.sjekk();
      f.svarPaaVarselet('i tide', true);
      f.krav(med('P1'));
      f.sjekk();
    }
  );

  it('IM-05 og IM-07: etter § 34.3.3 må byggherren svare for P2 i det første svaret (VS-U146 punkt 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it('IM-07: etter § 34.4 er P2 en ny kravpost med det samme varselet, og byggherren må svare for den', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.sjekk();
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
    f.svar({ P1: 'for sent', P2: 'i tide' });
    f.sjekk();
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-08 og IM-42: P1 viser til et annet varsel etter § %s, og byggherren må svare på nytt. B får egen dato (#3462 JA C punkt 3)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.sjekk();
      expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
      f.svar({ P1: 'for sent' });
      f.sjekk();
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    '#3462 JA C punkt 3: P1 viser til et varsel etter § %s sendt etter innsigelsen, og et ja får datoen for det nye svaret',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.varsle();
      f.krav({ P1: 'senere varsel' });
      f.sjekk();
      f.svar({ P1: 'for sent' });
      f.sjekk();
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
      f.sjekk();
      expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
      expect(f.hindrer({ P2: 'i tide' })).toBeNull();
    }
  );
});

describe('hva fristen regnes fra (IM-10 til IM-15)', () => {
  it.each([false, true])(
    'IM-10: innsigelsen mot varselet i første krav bevares etter trekk, også nytt varsel = %s (OV-U148 nr. 46, VS-U163 nr. 2)',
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
      expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
    }
  );

  it('IM-10: etter trekk viser ikke det nye kravet til dokumentet igjen. Innsigelsen gjelder ikke det nye varselet etter § 33.4', () => {
    const { s, dokument } = utenDokumentet('33.4');
    expect(s.u().spor.frist.gjeldendeKrav!.innhold.viser_til).toMatchObject([
      { id: s.krav('frist') },
    ]);
    expect(lest(s)).toMatchObject([{ hjemmel: '33.4', brev: dokument, iTide: false }]);
  });

  it.each([false, true])(
    'IM-10: innsigelsen mot varselet etter § 34.1.2 i det første kravet bevares etter trekk, også nytt varsel = %s (VS-U173)',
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
      expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
    }
  );

  it('IM-10, IM-11 og IM-49: det nye kravet viser ikke til dokumentet igjen, og er selv varselet etter § 34.1.2. Innsigelsen gjelder ikke det', () => {
    const { s, dokument } = utenDokumentet('34.1.2');
    expect(lest(s)).toMatchObject([{ hjemmel: '34.1.2', brev: dokument, iTide: false }]);
  });

  it('IM-10 og IM-49: et nytt krav med særskilt post endrer ikke tidligere svar', () => {
    const f = forSent('34.1.3');
    f.s.send('TE', trekk('vederlag'));
    f.s.send('TE', FELLES['34.1.3'].krav);
    expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
  });

  it('IM-10 og IM-49: begge svar om A og B etter § 34.1.2 kan leses (#3631)', () => {
    const { s, dokument, varsel } = medVarselIDokumentet('34.1.2');
    s.send('TE', trekk('vederlag'));
    s.send('TE', fastSum(80000));
    svarer(s, 'vederlag', vederlaget(s, {}, true));
    expect(valgene(s)).toEqual([false, true]);
    expect(s.u().spor.vederlag.enighet, 'byggherren godkjenner alt').not.toBeNull();
    s.send('TE', trekk('vederlag'));
    s.send('TE', kravetMedDokumentet('34.1.2', varsel));
    expect(lest(s)).toMatchObject([{ brev: dokument, iTide: false }, { iTide: true }]);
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
    '%s: et nytt krav på %i dager er et nytt varsel etter § 33.6.1 uten automatisk henvisning (VS-U178)',
    (_, dager) => {
      const { s } = forSenteDager();
      s.send('TE', fristkrav(dager));
      expect(valgene(s)).toEqual([false]);
      const nytt = svarer(s, 'frist', fristen({ ...fireDager, dager }));
      expect(teksten(s)).not.toContain('brev 3 av 4. oktober 2026');
      expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
        frister: [{ godkjent_dager: 4, subsidiaert_godkjent_dager: dager }],
      });
      expect(lest(s)).toMatchObject([
        { hjemmel: '33.6.1', iTide: false },
        { brev: nytt, hjemmel: '33.6.1', iTide: false },
      ]);
    }
  );

  it('IM-47: svarene på to krav om dager kan skilles også når nytt krav sendes samme dag', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', fristkrav(10), true);
    const for4 = () => svaret(s, 'frist', fristen({ ...fireDager, dager: 10 }));
    s.send('BH', for4(), true);
    s.send('TE', fristkrav(10));
    expect(valgene(s)).toEqual([false]);
    const nytt = s.send('BH', for4()).event_id;
    expect(lest(s)).toMatchObject([{ iTide: false }, { brev: nytt, iTide: false }]);
  });

  it('IM-47: sier byggherren at det nye kravet kom i tide, er 10 dager godkjent', () => {
    const { s } = forSenteDager();
    s.send('TE', fristkrav(10));
    svarer(s, 'frist', fristen({ dager: 10 }));
    expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
      frister: [{ godkjent_dager: 10 }],
    });
    expect(s.u().spor.frist.enighet).not.toBeNull();
    expect(valgene(s)).toEqual([false, true]);
  });

  it.each(['kravet', 'begrunnelsen'] as const)(
    'IM-13 og IM-52 (lesning 5): %s som svarte på forespørselen, kom for sent, og innsigelsen bevares også når kravet trekkes og sendes på nytt (VS-U140)',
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
      expect(lest(s)).toMatchObject([{ brev: dokument, dag, hjemmel: '33.6.2' }]);
      const nytt = svarer(s, 'frist', vurderinger);
      expect(teksten(s)).not.toContain(DATOEN(dag));
      expect(lest(s)).toMatchObject([
        { brev: dokument, dag, hjemmel: '33.6.2' },
        { brev: nytt, hjemmel: '33.6.2' },
      ]);
    }
  );

  it('IM-14: grunnen etter § 34.3.3 er ikke oppgitt. Innsigelsen gjelder P1 med det samme varselet, og ikke P2', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.sjekk();
  });

  it('IM-15: arbeidet etter § 34.4 er det samme for P1, men innsigelsen gjelder verken et annet varsel eller P2 (VS-U146 punkt 12)', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav({ P1: 'annet varsel', P2: 'varselet' });
    f.sjekk();
    f.krav({ P1: 'annet varsel', P2: 'varselet', P3: 'annet varsel' });
    f.sjekk();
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
  it('IM-23 og IM-24: svar uten innsigelse gir enighet om 80 000 kr', () => {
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
    expect(valgene(s)).toEqual([false, true]);
  });
});

describe('når noe er endret (IM-40 til IM-57)', () => {
  it('IM-40: kravet økes til 90 000 kr. Godkjennes det, er 0 kr godkjent prinsipalt og 90 000 kr subsidiært', () => {
    const f = forSent('34.1.2');
    f.nyVersjon();
    expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
    f.svarer(false);
    const { gjeldendeSvar, enighet } = f.s.u().spor.vederlag;
    expect(gjeldendeSvar!.utregning).toMatchObject({
      godkjent_beloep: 0,
      subsidiaert_godkjent_beloep: 90000,
    });
    expect(enighet).toBeNull();
  });

  it('IM-45 (lesning 3): innsigelsen sto i et svar bare på varselet etter § 34.4. Byggherren svarer for P1 og P2, og kan svare ulikt', () => {
    const f = forloep('34.4');
    f.svarPaaVarselet();
    f.krav(med('P1', 'P2'));
    f.sjekk();
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for P2').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P2: 'i tide' }), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
    f.svar({ P1: 'for sent', P2: 'i tide' });
    f.sjekk();
  });

  it('IM-46: innsigelsen sto i svaret på kravet for P1, og felt 2 kommer som P2 i neste versjon', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.sjekk();
  });

  it('IM-51: påberopelsen kommer i ny versjon, og innsigelsen etter § 32.2 bevares', () => {
    const f = forSent('32.2');
    f.nyVersjon();
    expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
  });

  it('IM-52: kravet på dager kommer i ny versjon, og innsigelsen etter § 33.6.2 bevares (VS-U140)', () => {
    const f = forSent('33.6.2');
    f.nyVersjon();
    expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
  });

  it('IM-53: kravet om nedsatt produktivitet økes fra 40 000 til 60 000 kr, og innsigelsen etter § 34.1.3 bevares', () => {
    const f = forSent('34.1.3');
    f.nyVersjon();
    expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
  });

  it('IM-54: det samme forholdet gir et nytt hinder, og innsigelsen etter § 33.4 bevares', () => {
    const f = forSent('33.4');
    f.s.send('TE', { ...fristkrav(30), utdypning: 'Pelingen hindrer også grøfta.' });
    expect(lest(f.s)).toMatchObject([{ brev: f.dokument, dag: f.dag, iTide: false }]);
  });

  it('IM-59: P1 viser til et nytt varsel etter § 34.3.3 uten at grunnen er oppgitt, og innsigelsen gjelder ikke det', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.varsle();
    f.krav({ P1: 'senere varsel' });
    f.sjekk();
    expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
  });

  it('IM-75: byggherren svarte nei for P3, og en senere innsigelse for P3 er ny', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.svar({ P1: 'for sent', P3: 'i tide' });
    f.svar({ P1: 'for sent', P3: 'for sent' });
    f.sjekk();
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-76: P1 viser til et annet varsel etter § %s, byggherren svarer nei, og P1 viser så til det forrige varselet igjen',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.svar({ P1: 'i tide' });
      f.sjekk();
      f.krav(med('P1'));
      f.sjekk();
    }
  );
});

describe('byggherrens svar nevner bare P1 (§ 34.3.3, IM-72 og IM-73)', () => {
  const bareP1 = () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent' });
    return { f };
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
    f.sjekk();
  });

  it('etter varselbyttet gjelder innsigelsen ikke det nye varselet, og svaret kan godtas (VS-U146 punkt 11 og 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const dokument = f.svar({ P1: 'for sent' });
    const [fra, til] = f.varsler;
    f.s.send('TE', { type: 'bytte_av_varsel', fra, til: [{ varsel: til }] });
    const ventet = [{ dokument, varsler: [{ varsel: fra }] }];
    expect(tidligereSvar(f.s.u())).toMatchObject(ventet);
    f.godta();
    expect(f.enighet()).toBe(true);
    expect(tidligereSvar(f.s.u())).toMatchObject(ventet);
  });

  it('IM-73: P3 kommer etter at P2 er besvart, og innsigelsen gjelder ikke P3 (VS-U146 punkt 12)', () => {
    const { f } = bareP1();
    f.krav(med('P1', 'P2', 'P3'));
    f.sjekk();
  });
});

describe('forløp C, E og F i #3294', () => {
  const brevet = (f: { s: Sak }) => teksten(f.s).replaceAll('\u00a0', ' ');

  it.each(['34.3.3', '34.4'] as const)(
    'forløp C: byggherren svarer bare på varselet etter § %s uten innsigelse etter trekk',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      const dag = dagenTil(f.s);
      f.trekk();
      f.svarPaaVarselet('i tide');
      expect(brevet(f)).toContain('Byggherren har ingen innsigelse mot varselet.');
      expect(brevet(f)).not.toContain(DATOEN(dag));
      f.krav(med('P1'));
      f.sjekk();
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    'TK-57: P1 viser til et annet varsel etter punkt %s. Brevet sier uttrykkelig at det ikke er noen innsigelse',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.svar({ P1: 'i tide' });
      expect(brevet(f)).toContain('P1');
      expect(brevet(f)).toContain('Byggherren har ingen innsigelse mot varselet.');
    }
  );

  it('forløp E: byggherren svarer på nytt på det samme kravet etter et nei for P2, og svarer på nytt for P2 (VS-U146 punkt 12)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent', P2: 'i tide' });
    expect(f.hindrer({ P1: 'for sent' }), 'uten å nevne P2').toBe('UGYLDIG_VURDERING');
    f.svar({ P1: 'for sent' });
    f.sjekk();
  });

  it.each(['34.3.3', '34.4'] as const)(
    'forløp F: byggherren svarte ja for P2 etter § %s, og P3 kommer. Det første brevet vises bare med P1, som sto i det (MM-U50)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.krav(med('P1', 'P2'));
      f.svar({ P1: 'for sent', P2: 'for sent' });
      f.krav(med('P1', 'P2', 'P3'));
      f.sjekk();
      expect(
        tidligereSvar(f.s.u())
          .filter((x) => x.dokument === brev)
          .map((x) => f.navnet(x.standpunkt.gjelder))
      ).toEqual(['P1']);
    }
  );
});
describe('hva hvert svar meddelte', () => {
  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: A og B har hvert sitt svar og varselbrev (#3462 JA C punkt 3)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const dokument = f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      const nytt = f.svar({ P1: 'for sent' });
      const u = f.s.u();
      expect(tidligereSvar(u).map((x) => [x.dokument, x.varsler[0].varsel])).toEqual([
        [dokument, f.varsler[0]],
        [nytt, f.varsler[1]],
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
      const andre = f.svar({ P1: 'for sent', P2: 'for sent' });
      f.krav({ P1: 'varselet', P2: 'annet varsel' });
      const nytt = f.svar({ P1: 'for sent', P2: 'for sent' });
      const u = f.s.u();
      const [a, b] = f.varsler;
      expect(
        tidligereSvar(u).map((x) => [
          f.navnet(x.standpunkt.gjelder),
          x.dokument,
          x.varsler[0].varsel,
        ])
      ).toEqual([
        ['P1', dokument, a],
        ['P1', andre, a],
        ['P2', andre, a],
        ['P1', nytt, a],
        ['P2', nytt, b],
      ]);
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: tidligere svar, med og uten nytt standpunkt, vises også etter trekk',
    (hjemmel) => {
      const saken = (utenInnsigelse: boolean) => {
        const f = forloep(hjemmel);
        f.krav(med('P1'));
        f.svar({ P1: 'for sent' });
        if (utenInnsigelse) f.svar({ P1: 'i tide' });
        f.krav({ P2: 'annet varsel' });
        return valgene(f.s);
      };
      expect(saken(false)).toEqual([false]);
      expect(saken(true)).toEqual([false, true]);
    }
  );

  it.each(['33.4', '33.6.2', '34.1.2', '34.1.3'] as const)(
    '§ %s: et nytt svar uten innsigelse etter ny versjon meddeles uttrykkelig',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.nyVersjon();
      expect(valgene(f.s)).toEqual([false]);
      f.svarer(true);
      expect(teksten(f.s)).toContain('ingen innsigelse');
      expect(teksten(f.s)).not.toMatch(/gir opp|frafaller/);
      expect(valgene(f.s)).toEqual([false, true]);
    }
  );

  it.each(['33.4', '33.6.1', '33.6.2'] as const)(
    'punkt %s gir ikke vilkår for dagene før byggherren velger innsigelsen på nytt (VS-U146 punkt 12)',
    (hjemmel) => {
      const { s } = hjemmel === '33.6.1' ? motDagene() : forSent(hjemmel);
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

  it('innsigelsen for P1 står ikke mot en ny kravpost med det samme varselet, og byggherren må svare for den (VS-U146 punkt 12)', () => {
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
    const [p1] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    expect(lest(s)).toMatchObject([{ post: p1.id, hjemmel: '34.1.3', brev, iTide: false }]);
    expect(s.avvist('BH', paaKravet({ P1: forSent, P2: utenVarselet }))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', paaKravet({ P1: forSent, P2: godkjent }))).toBeNull();
  });
});
