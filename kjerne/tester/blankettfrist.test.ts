/**
 * Fristen i blankettform (#3163): kravet, varselet, forespørselen og svarene. Forventningene er
 * eksempel 4, 5, 8 B og 10–12 i `docs/design/prototyper/brevblankett.html`, BL-1 til BL-27, LV-U107,
 * LV-U108 og VS-U88. Det sporene har felles, prøves i `blankettforhold.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import { avvikIBlankettdelen } from '../format/blanketten.ts';
import { brevtekstI } from '../format/leser.ts';
import { gjengi } from '../frosset/brevtekst.ts';
import { punkteneMedBegrunnelse } from '../frosset/tekst.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { betegnelsen, innholdIFristen } from '../spor/frist/format.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { forhaandsvistBrev } from '../kommandoer/skriving.ts';
import type { Blankett, Blankettrute, Journalrad, Kilde } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, gjeldendeKrav, sak, svar, utenFelt, somSvar } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
const SVIKT = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'medvirkning',
    klar_over_forholdet: '2026-09-07',
  },
  utdypning: 'Østfløyen skulle være ryddet 7. september.',
};
const FERDIG = { navn: 'Ferdigstillelse', dager: 10 };
const TETT = { nummer: 'D2', navn: 'Tett bygg', dager: 6 };
const VARSEL = { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
const FORESPORSEL = {
  type: 'foresporsel',
  spor: 'frist',
  hjemmel: '33.6.2',
  gjelder: 'Forsinket levering av tegninger.',
};
const fristkrav = (frister: Data[], rest: Data = {}) => ({
  ...FRISTKRAV,
  innhold: { frister, ...rest },
});

const delene = (r: Journalrad) => brevtekstI(r)!;
const brevet = (r: Journalrad) => gjengi(delene(r));
const overskriftene = (r: Journalrad) => delene(r).flatMap((a) => a.overskrift ?? []);
const rutene = (r: Journalrad): Blankettrute[] =>
  delene(r).flatMap((a) => (a.oppbygning as Blankett).ruter);
const erBlankett = (r: Journalrad) => delene(r).every((a) => a.oppbygning?.art === 'blankett');
const tabellen = (r: Journalrad) =>
  rutene(r).find(
    (x): x is Extract<Blankettrute, { art: 'tabell' }> =>
      x.art === 'tabell' && x.gjelder === 'frist'
  );
const forutsetningene = (r: Journalrad) =>
  rutene(r).flatMap((x) => (x.art === 'forutsetning' ? [x.deler] : []));
const kildene = (r: Journalrad): Kilde[] =>
  rutene(r).flatMap((x) =>
    x.art === 'felt' ? x.tekst.flatMap((l) => (l.art === 'brevhenvisning' ? [l.kilde] : [])) : []
  );
/** Dagene i cellene fra tredje kolonne, for hver frist. */
const svartallene = (r: Journalrad) =>
  tabellen(r)!.rader.map((rad) =>
    rad.celler.slice(2).map((c) => c.tekst.flatMap((l) => (l.art === 'dager' ? [l.dager] : []))[0])
  );
const utsagnet = (r: Journalrad) => (r.data.utsagn as Data[])[0].id as string;

const fristene = (s: Sak) => innholdIFristen(gjeldendeKrav(s.u(), 'frist')).frister;

/** Svaret på fristkravet, med tallene serveren regner. Begrunnelsene har fristens navn som nøkkel. */
function fristsvar(
  s: Sak,
  vurderinger: Data,
  frister: Data[],
  begrunnelser: Record<string, string> = {}
) {
  const u = s.u();
  const krav = gjeldendeKrav(u, 'frist');
  const v = { frist_varsel_ok: true, vilkar_oppfylt: true, ...vurderinger, frister };
  const { frister: rader } = regnUtSvar(
    'frist',
    v,
    {
      krav,
      paaberopelse: u.spor.forhold.gjeldendeKrav,
      foresporsel: foresporselForFristsvar(u),
    },
    KJERNE.regler
  ) as { frister: Data[] };
  const id = new Map(fristene(s).map((f) => [betegnelsen(f), f.id]));
  return {
    ...svar('frist', krav.id, v, { frister: rader.map((r) => utenFelt(r, 'lag')) }, null),
    ...(Object.keys(begrunnelser).length
      ? {
          utdypninger: Object.fromEntries(
            Object.entries(begrunnelser).map(([k, t]) => [id.get(k) ?? k, t])
          ),
        }
      : {}),
  };
}
const paaForholdet = (s: Sak, resultat: string) =>
  svar('forhold', s.krav('forhold'), { resultat }, {}, null);
const sendSvar = (s: Sak, ...svarene: Data[]) => s.send('BH', { type: 'brev', svar: svarene });

/** Saken med påberopelsen, eventuelt avslått, og fristkravet med varselet i samme brev. */
function medKrav(frister: Data[], avslaatt = false) {
  const s = sak();
  s.send('TE', SVIKT);
  if (avslaatt) sendSvar(s, paaForholdet(s, 'avslaatt'));
  s.send('TE', fristkrav(frister));
  return s;
}

const MAATTE_FORSTAA =
  'Byggherren gjør gjeldende at kravet om antall dager kom for sent. Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.';

describe('totalentreprenørens krav og varsel (BL-18, BL-23, BL-25)', () => {
  it('varselet og kravet i samme brev står sammen, med én rad per frist og uten sum (eksempel 10, KA-U74)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const r = s.send('TE', fristkrav([FERDIG, TETT]));
    expect(brevet(r)).toBe(
      [
        '1 Forholdet',
        'Påberopt i Brev 1 av 2. oktober 2026',
        'Forholdet Manglende medvirkning eller leveranser fra byggherren (NS 8407 punkt\u00a022)',
        '2 Fristforlengelse',
        'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt\u00a033.4. Totalentreprenøren krever fristforlengelse etter punkt\u00a033.6.1.',
        'Frist\tKrevd\nFerdigstillelse\t10 dager\nD2 Tett bygg\t6 dager',
        'Totalentreprenørens begrunnelse',
        'Pelingen tar fire uker lenger.',
      ].join('\n\n')
    );
    expect(tabellen(r)!.sum).toBeUndefined();
    expect(tabellen(r)!.rader.map((x) => x.noekkel)).toEqual(fristene(s).map((f) => f.id));
  });

  it('et tidligere varsel står i sin egen del med brevet som kilde (eksempel 4, BL-20)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const varselet = s.send('TE', VARSEL);
    const r = s.send('TE', fristkrav([FERDIG]));
    expect(overskriftene(r)).toEqual([
      '1 Forholdet',
      '2 Varsel om fristforlengelse',
      '3 Fristforlengelse',
    ]);
    expect(brevet(r)).toContain(
      'Totalentreprenøren varslet krav om fristforlengelse i brev 2 av 3. oktober 2026 (punkt\u00a033.4).'
    );
    expect(brevet(r)).toContain(
      'Totalentreprenøren krever følgende fristforlengelse (punkt\u00a033.6.1).'
    );
    expect(brevet(r)).not.toContain('Totalentreprenøren varsler');
    expect(kildene(r)).toContainEqual({
      dokument: varselet.event_id,
      element: utsagnet(varselet),
    });
  });

  describe('kilden til varselet i kravet (VS-U34, MM-U58)', () => {
    const fremmed = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c73';
    /** Avvisningen når `endre` har endret kildene i forhåndsvisningen kontrollen gjaldt. */
    const avvisningen = (endre: (forholdet: Kilde, varselet: Kilde) => void) => {
      const s = sak();
      const paaberopelsen = s.send('TE', SVIKT);
      const varselbrevet = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      const { inndeling } = structuredClone(forhaandsvistBrev(s.visRad('TE', FRISTKRAV)!)!);
      const kilder: Kilde[] = [];
      JSON.stringify(inndeling, (felt, verdi: unknown) => {
        if (felt === 'kilde') kilder.push(verdi as Kilde);
        return verdi;
      });
      const [forholdet, varselet] = kilder;
      expect(kilder, 'brevet har én kilde til forholdet og én til varselet').toHaveLength(2);
      expect(forholdet!.dokument).toBe(paaberopelsen.event_id);
      expect(varselet!.dokument).toBe(varselbrevet.event_id);
      endre(forholdet!, varselet!);
      return s.avvist('TE', { ...FRISTKRAV, inndeling });
    };

    it('kontrollsak: med uendrede kilder godtas brevet', () => {
      expect(avvisningen(() => {})).toBeNull();
    });

    it.each<[string, (forholdet: Kilde, varselet: Kilde) => void]>([
      ['varselet viser til brevet med forholdet', (f, v) => Object.assign(v, f)],
      ['forholdet viser til et brev som ikke er i saken', (f) => (f.dokument = fremmed)],
      [
        'kildene er byttet om',
        (f, v) => {
          const varselet = { ...v };
          Object.assign(v, f);
          Object.assign(f, varselet);
        },
      ],
      ['forholdet viser til varselet', (f, v) => Object.assign(f, v)],
      ['elementet i varselet er et annet kjent element', (f, v) => (v.element = f.element)],
      ['varselet mangler elementet', (_, v) => delete v.element],
    ])('%s: brevet avvises', (_navn, endre) => {
      expect(avvisningen(endre)).toBe('ANNEN_BREVTEKST');
    });
  });

  it('varselet alene sier hva som varsles, uten dager og uten tabell (eksempel 8 B)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const r = s.send('TE', VARSEL);
    expect(brevet(r)).toBe(
      [
        '1 Forholdet',
        'I brev 1 av 2. oktober 2026 påberopte totalentreprenøren manglende medvirkning eller leveranser fra byggherren.',
        '2 Varsel om fristforlengelse',
        'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt\u00a033.4.',
      ].join('\n\n')
    );
  });

  it('en ny versjon sier hva den erstatter, og hvilke frister som er erstattet og trukket (KA-U76, KA-U79)', () => {
    const s = medKrav([FERDIG, TETT]);
    const forrige = gjeldendeKrav(s.u(), 'frist');
    const [ferdig, tett] = fristene(s);
    const r = s.send(
      'TE',
      fristkrav([{ id: tett!.id, nummer: 'D3', navn: 'Tett bygg', dager: 7 }], {
        trekker: [ferdig!.id],
      })
    );
    const tekst = brevet(r);
    expect(tekst).toContain(
      'Kravet erstatter totalentreprenørens krav i brev 2 av 3. oktober 2026.'
    );
    expect(tekst).toContain(
      'Frist D3 Tett bygg erstatter frist D2 Tett bygg i brev 2 av 3. oktober 2026.'
    );
    expect(tekst).toContain(
      'Ferdigstillelse: Totalentreprenøren trekker kravet om forlengelse av fristen, fremsatt i brev 2 av 3. oktober 2026.'
    );
    expect(kildene(r).filter((k) => k.element === forrige.id).length).toBeGreaterThanOrEqual(3);
  });
});

describe('byggherrens svar for flere frister (BL-5, LV-U108)', () => {
  const forSent = { spesifisert_krav_ok: false };

  it('tabellen har begge tallene, og begrunnelsene står under den med fristens navn (eksempel 4)', () => {
    const s = medKrav([FERDIG, TETT]);
    const r = sendSvar(
      s,
      fristsvar(
        s,
        forSent,
        [
          { dager_maatte_forstaa: 3, dager: 6 },
          { dager_maatte_forstaa: 0, dager: 6 },
        ],
        {
          spesifisering: 'Kravet kom 15. oktober.',
          Ferdigstillelse: 'Fire av dagene falt bort.',
          'D2 Tett bygg': 'Varselet nevnte bare ferdigstillelsen.',
        }
      )
    );
    expect(brevet(r)).toBe(
      [
        '1 Forholdet',
        'Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.',
        '2 Vilkår for fristforlengelse',
        'Årsakssammenheng punkt\u00a033.1 Byggherren legger til grunn at forholdet har hindret fremdriften.',
        `Kravet om antall dager punkt\u00a033.6.1 ${MAATTE_FORSTAA}`,
        'Byggherrens begrunnelse',
        'Kravet kom 15. oktober.',
        '3 Fristforlengelse',
        'Frist\tKrevd\tGodkjent*\tHvis innsigelsen etter punkt\u00a033.6.1 ikke fører frem\nFerdigstillelse\t10 dager\t3 dager\t6 dager\nD2 Tett bygg\t6 dager\t0 dager\t6 dager',
        '* Fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på (punkt\u00a033.6.1).',
        'Byggherrens begrunnelse',
        'Ferdigstillelse',
        'Fire av dagene falt bort.',
        'D2 Tett bygg',
        'Varselet nevnte bare ferdigstillelsen.',
      ].join('\n\n')
    );
  });

  it('har bare én frist et annet tall, står det i en fotnote med vilkåret', () => {
    const s = medKrav([FERDIG, TETT]);
    const r = sendSvar(
      s,
      fristsvar(s, forSent, [
        { dager_maatte_forstaa: 3, dager: 6 },
        { dager_maatte_forstaa: 4, dager: 4 },
      ])
    );
    expect(svartallene(r)).toEqual([[3], [4]]);
    expect(brevet(r)).toContain(
      '** 6 dager hvis innsigelsen etter punkt\u00a033.6.1 ikke fører frem (del 2). Antallet dager for den andre fristen er da det samme.'
    );
    expect(tabellen(r)!.rader.map((x) => x.celler[2]!.merke)).toEqual(['**', undefined]);
  });

  it('er tallene like for alle fristene, står begge likevel i tabellen', () => {
    const s = medKrav([FERDIG, TETT]);
    const r = sendSvar(
      s,
      fristsvar(s, forSent, [
        { dager_maatte_forstaa: 4, dager: 4 },
        { dager_maatte_forstaa: 4, dager: 4 },
      ])
    );
    expect(svartallene(r)).toEqual([
      [4, 4],
      [4, 4],
    ]);
  });

  it.each([
    ['i rekkefølgen i kravet', [FERDIG, TETT]],
    ['når fristene bytter rekkefølge', [TETT, FERDIG]],
  ])('en begrunnelse for bare D2 står med navnet på D2 og fristens nøkkel, %s', (_, frister) => {
    const s = medKrav(frister.map((f) => ({ ...f, dager: 6 })));
    const r = sendSvar(
      s,
      fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 4 }, { dager: 4 }], {
        'D2 Tett bygg': 'Bare to av dagene.',
      })
    );
    const d2 = fristene(s).find((f) => f.nummer === 'D2')!;
    expect(rutene(r).filter((x) => x.art === 'utdypning')).toEqual([
      {
        art: 'utdypning',
        ledetekst: 'Byggherrens begrunnelse',
        tekster: [{ noekkel: d2.id, navn: 'D2 Tett bygg', tekst: 'Bare to av dagene.' }],
      },
    ]);
    expect(tabellen(r)!.rader.map((x) => x.noekkel)).toEqual(fristene(s).map((f) => f.id));
    expect(tabellen(r)!.fotnoter, 'ett tall uten vilkår trenger ingen fotnote').toBeUndefined();
  });

  it('uten begrunnelser har brevet ikke noe felt for dem (BL-2)', () => {
    const s = medKrav([FERDIG, TETT]);
    const r = sendSvar(
      s,
      fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 10 }, { dager: 0 }])
    );
    expect(rutene(r).some((x) => x.art === 'utdypning')).toBe(false);
    expect(svartallene(r), 'byggherren har selv oppgitt 0 dager').toEqual([[10], [0]]);
  });

  it('skjemaet finner stedet for begrunnelsen til hvert vilkår og hver frist', () => {
    const s = medKrav([FERDIG, TETT]);
    const r = sendSvar(
      s,
      fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 1 }, { dager: 2 }])
    );
    expect(punkteneMedBegrunnelse(delene(r)).map((p) => p.punkt)).toEqual([
      'hindring',
      ...fristene(s).map((f) => f.id),
    ]);
  });
});

describe('innsigelsene i rekkefølge (BL-27, LV-U107)', () => {
  const tallene = [
    { dager_maatte_forstaa: 3, dager: 6 },
    { dager_maatte_forstaa: 0, dager: 6 },
  ];

  it('risikoen, varselet og dagene står i hver sin del, og fotnotene viser til dem (eksempel 11)', () => {
    const s = medKrav([FERDIG, TETT], true);
    const r = sendSvar(
      s,
      fristsvar(s, { frist_varsel_ok: false, spesifisert_krav_ok: false }, tallene, {
        '33.4': 'Totalentreprenøren ventet til 21. september.',
      })
    );
    expect(brevet(r)).toBe(
      [
        '1 Forholdet',
        'Byggherrens svar I brev 2 av 3. oktober 2026 bestred byggherren å ha risikoen for forholdet. Byggherren avslår derfor kravet om fristforlengelse.',
        '2 Varsel om fristforlengelse',
        'Del 2 gjelder bare dersom byggherren har risikoen for forholdet (del 1).',
        'Varselet punkt\u00a033.4 Byggherren gjør gjeldende at varselet i brev 3 av 4. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.',
        'Byggherrens begrunnelse',
        'Totalentreprenøren ventet til 21. september.',
        '3 Vilkår for fristforlengelse',
        'Del 3 og 4 gjelder bare dersom byggherren har risikoen for forholdet (del 1) og innsigelsen om for sent varsel etter punkt\u00a033.4 (del 2) ikke fører frem.',
        'Årsakssammenheng punkt\u00a033.1 Byggherren legger til grunn at forholdet har hindret fremdriften.',
        `Kravet om antall dager punkt\u00a033.6.1 ${MAATTE_FORSTAA}`,
        '4 Fristforlengelse',
        'Frist\tKrevd\tSubsidiært*\tSubsidiært**\nFerdigstillelse\t10 dager\t3 dager\t6 dager\nD2 Tett bygg\t6 dager\t0 dager\t6 dager',
        '* Hvis byggherren har risikoen (del 1) og innsigelsen etter punkt\u00a033.4 ikke fører frem (del 2), med begrensningen i punkt\u00a033.6.1.',
        '** Hvis i tillegg innsigelsen etter punkt\u00a033.6.1 ikke fører frem (del 3).',
      ].join('\n\n')
    );
  });

  it('et avslag fra forholdet alene står i overskriften på kolonnen (BL-3)', () => {
    const s = medKrav([FERDIG, TETT], true);
    const r = sendSvar(
      s,
      fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 6 }, { dager: 6 }])
    );
    expect(tabellen(r)!.kolonner[2]).toEqual({
      overskrift: 'Hvis byggherren har risikoen',
      vilkaar: 'overskriften',
    });
    expect(overskriftene(r)).toEqual([
      '1 Forholdet',
      '2 Vilkår for fristforlengelse',
      '3 Fristforlengelse',
    ]);
    expect(forutsetningene(r)).toEqual([[2, 3]]);
  });

  it('uten årsakssammenheng avslås kravet, og dagene forutsetter at forholdet har hindret fremdriften (VS-U88 punkt 17)', () => {
    const s = medKrav([FERDIG, TETT]);
    const r = sendSvar(
      s,
      fristsvar(s, { vilkar_oppfylt: false, spesifisert_krav_ok: false }, tallene)
    );
    expect(brevet(r)).toContain(
      [
        '2 Vilkår for fristforlengelse',
        'Årsakssammenheng punkt\u00a033.1 Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet. Byggherren avslår derfor kravet om fristforlengelse.',
        '3 Kravet om antall dager',
        'Del 3 og 4 gjelder bare dersom forholdet har hindret fremdriften (del 2).',
      ].join('\n\n')
    );
    expect(brevet(r)).toContain(
      '* Hvis forholdet har hindret fremdriften (del 2), med begrensningen i punkt\u00a033.6.1.'
    );
  });

  it('et tap av kravet gir følgen og ingen dager (LV-U108, BL-6)', () => {
    const s = medKrav([FERDIG, TETT]);
    const r = sendSvar(
      s,
      fristsvar(s, { frist_varsel_ok: false, vilkar_oppfylt: false, spesifisert_krav_ok: true }, [
        { dager: 6 },
        { dager: 5 },
      ])
    );
    expect(brevet(r)).toContain('Byggherren mener derfor at kravet om fristforlengelse er tapt.');
    expect(brevet(r)).not.toMatch(/\b0 dager/);
    expect(svartallene(r)).toEqual([[6], [5]]);
    // Hver innsigelse sier hva den forutsetter, og de siste delene forutsetter begge.
    expect(forutsetningene(r)).toEqual([[2, 3, 4], [3], [4]]);
  });

  it('en innsigelse byggherren gir opp, står uten forutsetning med brevet den sto i (LV-U107, BL-20)', () => {
    const s = medKrav([FERDIG], true);
    const foerste = sendSvar(
      s,
      fristsvar(s, { frist_varsel_ok: false, spesifisert_krav_ok: true }, [{ dager: 4 }])
    );
    const r = s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 4 }]),
    });
    expect(brevet(r)).toContain(
      'Byggherren gir opp innsigelsen i brev 4 av 5. oktober 2026 og gjør ikke gjeldende at varselet i brev 3 av 4. oktober 2026 kom for sent.'
    );
    expect(overskriftene(r)[1]).toBe('2 Varsel om fristforlengelse');
    expect(forutsetningene(r)).toEqual([[3]]);
    expect(kildene(r).map((k) => k.dokument)).toContain(foerste.event_id);
  });
});

describe('byggherrens svar for én frist (eksempel 5, BL-22)', () => {
  it('ruten har kravet, svaret og begrunnelsen, og sammendraget har tallet med vilkåret', () => {
    const s = medKrav([FERDIG]);
    const r = sendSvar(
      s,
      paaForholdet(s, 'avslaatt'),
      fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 4 }], {
        Ferdigstillelse: 'Kritisk linje.',
      })
    );
    expect(tabellen(r)).toBeUndefined();
    expect(brevet(r)).toContain(
      '2 Fristforlengelse\tFerdigstillelse 10 dager\t4 dager hvis byggherren har risikoen'
    );
    expect(brevet(r)).toContain(
      [
        'Ferdigstillelse\tKrevd 10 dager',
        'Godkjent fristforlengelse hvis byggherren har risikoen 4 dager',
        'Byggherrens begrunnelse',
        'Kritisk linje.',
      ].join('\n\n')
    );
    expect(overskriftene(r)).toEqual(['Sammendrag', '1 Forholdet', '2 Fristforlengelse']);
    expect(forutsetningene(r)).toEqual([[2]]);
  });

  it('kom kravet om dager for sent, står begge tallene i ruten med vilkåret for det andre', () => {
    const s = medKrav([FERDIG]);
    const r = sendSvar(
      s,
      fristsvar(s, { spesifisert_krav_ok: false }, [{ dager_maatte_forstaa: 3, dager: 6 }])
    );
    expect(brevet(r)).toContain(
      'Godkjent fristforlengelse 3 dager\n\nGodkjent fristforlengelse hvis innsigelsen etter punkt\u00a033.6.1 ikke fører frem 6 dager'
    );
  });

  it('et nytt svar på samme krav viser til svaret innsigelsen etter punkt\u00a033.6.1 først sto i, når den gjentas og når den gis opp, og et svar på en ny kravversjon gjør det ikke (VS-U96 punkt 6, 9 og 10, VS-U108, #3207)', () => {
    const s = medKrav([FERDIG]);
    const forSent = () =>
      fristsvar(s, { spesifisert_krav_ok: false }, [{ dager_maatte_forstaa: 3, dager: 6 }]);
    const foerst = 'Byggherren gjør gjeldende at kravet om antall dager kom for sent.';
    const gjentattInnsigelse =
      'Byggherren gjør gjeldende at kravet om antall dager kom for sent, jf. innsigelsen i brev 3 av 4. oktober 2026.';
    const nytt = () => ({
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: forSent(),
    });
    expect(brevet(sendSvar(s, forSent()))).toContain(foerst);
    expect(brevet(s.send('BH', nytt()))).toContain(gjentattInnsigelse);
    expect(brevet(s.send('BH', nytt())), 'den andre gjentakelsen').toContain(gjentattInnsigelse);
    const iTide = () => ({
      ...nytt(),
      svar: fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 6 }]),
    });
    expect(brevet(s.send('BH', iTide())), 'gitt opp').toContain(
      'Byggherren gir opp innsigelsen i brev 3 av 4. oktober 2026 og gjør ikke gjeldende at kravet om antall dager kom for sent.'
    );
    const etterpaa = brevet(s.send('BH', iTide()));
    expect(etterpaa, 'etter at den er gitt opp').not.toContain('gir opp innsigelsen');
    s.send('TE', fristkrav([{ ...FERDIG, id: fristene(s)[0]!.id, dager: 9 }]));
    expect(brevet(sendSvar(s, forSent()))).toContain(foerst);
  });
});

describe('forespørselen etter punkt 33.6.2 (eksempel 12, BL-26, BF-47)', () => {
  const medForesporsel = () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', VARSEL);
    return { s, foresporselen: s.send('BH', FORESPORSEL) };
  };

  it('viser begge svarmåtene, fristen og følgen av manglende svar', () => {
    const { foresporselen: r } = medForesporsel();
    expect(brevet(r)).toBe(
      [
        '1 Forespørselen',
        'Byggherren ber etter NS 8407 punkt\u00a033.6.2 totalentreprenøren angi og begrunne det antall dager totalentreprenøren krever som fristforlengelse som følge av forholdet i sak KOE-17 («Endret fundamentering»).',
        FORESPORSEL.gjelder,
        'Har totalentreprenøren ikke grunnlag for å beregne kravet, skal totalentreprenøren i stedet begrunne hvorfor grunnlaget ikke foreligger.',
        'Totalentreprenøren skal svare uten ugrunnet opphold etter mottak av forespørselen. Svarer ikke totalentreprenøren innen denne fristen, tapes kravet på fristforlengelse.',
      ].join('\n\n')
    );
  });

  it('A: kravet er svar på forespørselen, uten forholdet, og svaret etter punkt 33.7 har ingen innsigelse etter punkt 33.6.1', () => {
    const { s } = medForesporsel();
    const r = s.send('TE', somSvar(s, fristkrav([{ ...FERDIG, dager: 5 }])));
    expect(overskriftene(r)).toEqual(['1 Varsel om fristforlengelse', '2 Fristforlengelse']);
    expect(brevet(r)).toContain(
      'Totalentreprenøren krever fristforlengelse. Kravet er svar på byggherrens forespørsel (NS 8407 punkt\u00a033.6.2 annet ledd bokstav a).'
    );
    const svaret = sendSvar(
      s,
      fristsvar(s, { foresporsel_svar_ok: true, spesifisert_krav_ok: true }, [{ dager: 4 }])
    );
    expect(erBlankett(svaret)).toBe(true);
    expect(brevet(svaret)).not.toContain('33.6.1');
    expect(brevet(svaret)).toContain(
      'Byggherren gjør ikke gjeldende at totalentreprenørens svar på forespørselen i brev 3 av 4. oktober 2026 kom for sent.'
    );
    const revisjon = s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: fristsvar(s, { foresporsel_svar_ok: true, spesifisert_krav_ok: false }, [
        { dager: 4, dager_maatte_forstaa: 1 },
      ]),
    });
    expect(brevet(revisjon)).toContain('33.6.1');
    expect(brevet(revisjon)).toContain(
      'Byggherren gjør gjeldende at kravet om antall dager kom for sent.'
    );
    expect(brevet(svaret)).not.toContain('33.6.1');
  });

  it('kom svaret for sent, er kravet tapt, og dagene forutsetter at det kom i tide', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, fristkrav([{ ...FERDIG, dager: 5 }])));
    const r = sendSvar(
      s,
      fristsvar(s, { foresporsel_svar_ok: false, spesifisert_krav_ok: true }, [{ dager: 4 }])
    );
    expect(brevet(r)).toContain(
      'Svaret punkt\u00a033.6.2 Byggherren gjør gjeldende at totalentreprenørens svar på forespørselen i brev 3 av 4. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.'
    );
    expect(brevet(r)).toContain(
      'Godkjent fristforlengelse hvis innsigelsen etter punkt\u00a033.6.2 ikke fører frem 4 dager'
    );
  });

  it('B: brevet sier hvorfor grunnlaget mangler, uten dager, og punkt 33.6.1 gjelder for kravet etterpå', () => {
    const { s, foresporselen } = medForesporsel();
    const r = s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: [
        { hendelse: foresporselen.event_id, element: utsagnet(foresporselen), dato: '2026-10-04' },
      ],
      utdypning: 'Gymsalen er fortsatt i bruk.',
    });
    expect(brevet(r)).toBe(
      [
        '1 Grunnlaget for å beregne kravet',
        'Totalentreprenøren har ikke grunnlag for å beregne kravet om fristforlengelse (NS 8407 punkt\u00a033.6.2 annet ledd bokstav b).',
        'Totalentreprenørens begrunnelse',
        'Gymsalen er fortsatt i bruk.',
      ].join('\n\n')
    );
    s.send('TE', fristkrav([FERDIG]));
    const svaret = sendSvar(
      s,
      fristsvar(s, { begrunnelse_ikke_svar: true, spesifisert_krav_ok: false }, [
        { dager_maatte_forstaa: 2, dager: 4 },
      ])
    );
    // VS-U95: standpunktet har ingen følge.
    expect(brevet(svaret)).toContain(
      'Byggherren gjør gjeldende at totalentreprenørens begrunnelse i brev 4 av 5. oktober 2026 ikke er et svar på forespørselen etter punkt\u00a033.6.2 annet ledd.\n\n3 Vilkår'
    );
    expect(brevet(svaret)).not.toContain('tapt');
    expect(brevet(svaret)).toContain(MAATTE_FORSTAA);
  });
});

describe('svaret bare på varselet (VS-U96 punkt 32 og 39)', () => {
  it('svaret på varselet som står alene, gir følgen uten dager', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const varselet = utsagnet(s.send('TE', VARSEL));
    const r = sendSvar(s, svar('frist', varselet, { varslet_i_tide: false }, {}, null));
    expect(overskriftene(r)).toEqual(['1 Forholdet', '2 Varsel om fristforlengelse']);
    expect(brevet(r)).toContain(
      'Byggherren gjør gjeldende at varselet i brev 2 av 3. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.'
    );
  });

  it('gir byggherren opp innsigelsen etter å ha avslått forholdet, står det uten forutsetning (LV-U107)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    sendSvar(s, paaForholdet(s, 'avslaatt'));
    const varselet = utsagnet(s.send('TE', VARSEL));
    sendSvar(s, svar('frist', varselet, { varslet_i_tide: false }, {}, null));
    const r = s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.svarPaaVarsler[0]!.id,
      svar: svar('frist', varselet, { varslet_i_tide: true }, {}, null),
    });
    expect(brevet(r)).toContain('Byggherren gir opp innsigelsen i brev 4 av 5. oktober 2026');
    expect(forutsetningene(r)).toEqual([]);
  });

  it('svaret på varselet som kravet bygger på må gis i kravsvaret (VS-U146 punkt 16)', () => {
    const s = medKrav([FERDIG], true);
    const svarBare = {
      ...svar('frist', s.krav('frist'), { varslet_i_tide: false }, {}, null),
      bare_varselet: true,
    };
    expect(s.avvisning('BH', { type: 'brev', svar: [svarBare] })).toEqual({
      regel: 'KRAVET_BYGGER_PAA_VARSELET',
      melding: 'Svaret må gis i svaret på kravet, som bygger på varselet.',
    });
    // VS-U146 punkt 12: innsigelsen gis i svaret på kravet.
    const rad = sendSvar(
      s,
      fristsvar(s, { frist_varsel_ok: false, spesifisert_krav_ok: true }, [{ dager: 4 }])
    );
    expect(erBlankett(rad)).toBe(true);
    expect(brevet(rad)).toContain(
      'Del 2 gjelder bare dersom byggherren har risikoen for forholdet (del 1).\n\nVarselet punkt\u00a033.4 Byggherren gjør gjeldende at varselet i brev 3 av 4. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.'
    );
  });
});

it('en begrunnelse under en annen frist enn sin egen er ikke forstått (BL-5)', () => {
  const s = medKrav([FERDIG, TETT]);
  const r = sendSvar(
    s,
    fristsvar(s, { spesifisert_krav_ok: true }, [{ dager: 4 }, { dager: 4 }], {
      Ferdigstillelse: 'A.',
      'D2 Tett bygg': 'B.',
    })
  );
  const delen = structuredClone(delene(r).find((a) => a.punkt === 'frister')!);
  expect(avvikIBlankettdelen(delen), 'forutsetning: brevet er forstått').toBeNull();
  const utdypning = (delen.oppbygning as Blankett).ruter.find((x) => x.art === 'utdypning')!;
  if (utdypning.art !== 'utdypning') throw new Error('forutsetning');
  const [a, b] = utdypning.tekster;
  [a!.navn, b!.navn] = [b!.navn, a!.navn];
  expect(avvikIBlankettdelen(delen)).not.toBeNull();
});
