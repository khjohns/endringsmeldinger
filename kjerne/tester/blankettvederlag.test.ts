/**
 * Brevene om vederlaget i blankettform (#3162). Forventningene er eksemplene i
 * `docs/design/prototyper/brevblankett.html`, BL-1 til BL-27 og vedtakene som står ved hver regel.
 * Det sporene har felles, prøves i `blankettforhold.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import { gjengi } from '../frosset/brevtekst.ts';
import { brevtekstI } from '../format/leser.ts';
import { innsigelsesnoekkel } from '../format/blanketten.ts';
import type { Journalrad } from '../typer.ts';
import {
  type Data,
  fastSum,
  FRIST_FULLT,
  FRISTKRAV,
  KOE_17,
  PAABEROPELSE,
  sak,
  svar,
  TITTEL,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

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
const FAST_P1 = fastSum('Omprosjektering', 180000);
const FAST_P2 = fastSum('Ekstra armering', 60000);
const REGNING = {
  beskrivelse: 'Pumping',
  oppgjoersform: 'regningsarbeid',
  kostnadsoverslag: 90000,
  varsler: [{ hjemmel: '34.4', kravet: true }],
};
const JUSTERT = {
  beskrivelse: 'Spunt',
  oppgjoersform: 'enhetspriser',
  justert: true,
  enhetspris: '100 kr per enhet',
  varsler: [{ hjemmel: '34.3.3', kravet: true }],
};
const PRODUKTIVITET = {
  ...fastSum('Nedsatt produktivitet eller forstyrrelser på annet arbeid', 75000),
  saerskilt: 'produktivitet',
};
const DELVIS = { vurdering: 'delvis', godkjent_beloep: 140000, aksepterer: true };
const ENHETSPRISER = { aksepterer: false, oensket_oppgjoersform: 'enhetspriser' };
const KREVER_TILBUD = { aksepterer: false, krever_tilbud: true, varslet_i_tide: true };
const REGNING_FOR_SENT = { aksepterer: true, varslet_i_tide: false };
const PRODUKTIVITET_FOR_SENT = {
  saerskilt_varslet_i_tide: false,
  begrenset_beloep: 0,
  vurdering: 'delvis',
  godkjent_beloep: 30000,
  aksepterer: true,
};

type Sak = ReturnType<typeof sak>;
/** Linjene i brevet, med vanlige mellomrom. */
const linjene = (r: Journalrad) =>
  gjengi(brevtekstI(r)!)
    .replaceAll('\u00a0', ' ')
    .split('\n')
    .filter((l) => l !== '');
const delen = (r: Journalrad, overskrift: string) => {
  const linjer = linjene(r);
  const fra = linjer.findIndex((l) => l.endsWith(` ${overskrift}`) && /^\d/.test(l));
  expect(fra, `delen «${overskrift}»`).toBeGreaterThanOrEqual(0);
  const til = linjer.findIndex((l, i) => i > fra && /^\d+ [A-ZÆØÅ]/.test(l) && !l.includes('kr'));
  return linjer.slice(fra + 1, til < 0 ? undefined : til);
};
const erBlankett = (r: Journalrad) => brevtekstI(r)!.every((a) => a.oppbygning?.art === 'blankett');

const medKravet = (kravposter: Data[], rest: Data = {}, forhold: Data = SVIKT) => {
  const s = sak();
  s.send('TE', forhold);
  return { s, krav: s.send('TE', vederlagskrav(kravposter, rest)) };
};
const svarer = (
  s: Sak,
  poster: Record<string, Data>,
  resten: Data = {},
  utdypninger?: Record<string, string>
) =>
  s.send('BH', {
    type: 'brev',
    svar: [
      {
        ...vederlagssvar(s, poster, resten, null),
        ...(utdypninger ? { utdypninger } : {}),
      },
    ],
  });

describe('kravet (eksempel 1 og 2)', () => {
  it('kravpostene står i én tabell med oppgjørsformen, det krevde og summen (BL-11, OV-U137)', () => {
    const { krav } = medKravet([FAST_P1, FAST_P2]);
    expect(erBlankett(krav)).toBe(true);
    expect(delen(krav, 'Vederlagsjustering')).toEqual([
      'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2.',
      'Totalentreprenøren krever justering av vederlaget.',
      'Nr.\tKravpost\tOppgjør\tKrevd',
      'P1\tOmprosjektering\tSpesifisert tilbud punkt 34.2.1\t180 000 kr',
      'P2\tEkstra armering\tSpesifisert tilbud punkt 34.2.1\t60 000 kr',
      '\tSum krevd med fast beløp\t\t240 000 kr',
      'Totalentreprenørens begrunnelse',
      'Totalentreprenørens begrunnelse for kravet.',
    ]);
  });

  it('uten kontraktsforkortelse vises det til påberopelsen med brevnummeret (BL-20)', () => {
    const s = sak(TITTEL, KOE_17, null);
    s.send('TE', SVIKT);
    expect(delen(s.send('TE', vederlagskrav([FAST_P1])), 'Forholdet')[0]).toBe(
      'Påberopt i Brev 1 av 2. oktober 2026'
    );
  });

  it('flere varsler står i en egen del foran kravet (BL-18, BL-25)', () => {
    const { krav } = medKravet([FAST_P1, REGNING, FAST_P2, PRODUKTIVITET], {}, PAABEROPELSE);
    expect(delen(krav, 'Varsler')).toEqual([
      'Totalentreprenøren varsler at arbeidet i P2 utføres som regningsarbeid (punkt 34.4).',
      'Totalentreprenøren varsler særskilt krav om justering av vederlaget for økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid i P4 (punkt 34.1.3 annet og tredje ledd).',
    ]);
  });

  it('kostnadsoverslaget inngår ikke i det krevde eller summen (LV-U108, KA-U66)', () => {
    const { krav } = medKravet([FAST_P1, REGNING, FAST_P2, PRODUKTIVITET], {}, PAABEROPELSE);
    const linjer = delen(krav, 'Vederlagsjustering');
    expect(linjer).toContain('P2\tPumping\tRegningsarbeid punkt 34.4\tEtter regning');
    expect(linjer).toContain('Kostnadsoverslag 90 000 kr');
    expect(linjer).toContain('\tSum krevd med fast beløp\t\t315 000 kr');
    expect(linjer).toContain(
      'Totalentreprenøren krever i tillegg oppgjør etter regning for P2. Den særskilte vederlagsjusteringen i P4 kommer i tillegg til P1, P2 og P3 og er med i summen. Kravet for P2 er ikke et tilbud, fordi P2 gjøres opp etter en beregningsregel.'
    );
  });

  it('den særskilte justeringen kommer i tillegg også når ingen kravpost har beløp (OV-U115 punkt 3)', () => {
    const tillegget = 'Den særskilte vederlagsjusteringen i P2 kommer i tillegg til P1';
    const medSaerskilt = medKravet([REGNING, PRODUKTIVITET], {}, PAABEROPELSE).krav;
    expect(delen(medSaerskilt, 'Vederlagsjustering')).toContain(
      `${tillegget}. Kravet for P1 er ikke et tilbud, fordi P1 gjøres opp etter en beregningsregel.`
    );
    expect(linjene(medKravet([REGNING], {}, PAABEROPELSE).krav).join(' ')).not.toContain(tillegget);
    // OV-U115 punkt 4: et krav med bare tilbud har ingen setning om beregningsregelen.
    expect(delen(medKravet([FAST_P1, PRODUKTIVITET]).krav, 'Vederlagsjustering')).toContain(
      `${tillegget} og er med i summen.`
    );
  });

  it('med flere særskilte kravposter sier brevet hvilke de er, og hvilke som er med i summen (OV-U152)', () => {
    const utenBeloep = {
      ...REGNING,
      beskrivelse: 'Nedsatt produktivitet for betong',
      saerskilt: 'produktivitet',
    };
    const setningen = (kravposter: Data[]) =>
      delen(medKravet(kravposter, {}, PAABEROPELSE).krav, 'Vederlagsjustering').join('\n');
    expect(setningen([FAST_P1, PRODUKTIVITET, PRODUKTIVITET])).toContain(
      'Den særskilte vederlagsjusteringen i P2 og P3 kommer i tillegg til P1 og er med i summen.'
    );
    expect(setningen([FAST_P1, PRODUKTIVITET, utenBeloep])).toContain(
      'Den særskilte vederlagsjusteringen i P2 og P3 kommer i tillegg til P1, og P2 er med i summen.'
    );
    expect(setningen([FAST_P1, FAST_P2, utenBeloep, utenBeloep])).toContain(
      'Den særskilte vederlagsjusteringen i P3 og P4 kommer i tillegg til P1 og P2.'
    );
  });

  it('justerte enhetspriser er noe annet enn kontraktens enhetspriser (punkt 34.3.2)', () => {
    const { krav } = medKravet([FAST_P1, JUSTERT, FAST_P2], {}, PAABEROPELSE);
    expect(delen(krav, 'Vederlagsjustering').join(' ')).toContain(
      'Totalentreprenøren krever i tillegg oppgjør etter justerte enhetspriser for P2.'
    );
  });
});

describe('svaret med kolonnene «Krevd» og «Godkjent» (eksempel 2, OV-U137, OV-U138)', () => {
  const eksempel2 = (utdypninger?: Record<string, string>) => {
    const { s } = medKravet([FAST_P1, REGNING, FAST_P2, PRODUKTIVITET], {}, PAABEROPELSE);
    return svarer(
      s,
      { P1: DELVIS, P2: REGNING_FOR_SENT, P3: ENHETSPRISER, P4: PRODUKTIVITET_FOR_SENT },
      {},
      utdypninger
    );
  };

  it('«Krevd» gjengir kravet også for posten der tilbudet ikke aksepteres', () => {
    const r = eksempel2();
    expect(erBlankett(r)).toBe(true);
    expect(delen(r, 'Vederlagsjustering').slice(0, 6)).toEqual([
      'Nr.\tKravpost\tKrevd\tGodkjent',
      'P1\tOmprosjektering\t180 000 kr\t140 000 kr',
      'P2\tPumping\tEtter regning\tRegningsarbeid',
      'P3\tEkstra armering\t60 000 kr\tKontraktens enhetspriser',
      'P4\tNedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering for nedsatt produktivitet eller forstyrrelser, punkt 34.1.3 annet ledd\t75 000 kr\tHvis innsigelsen etter punkt 34.1.3 fører frem: 0 kr',
      '\tSum med fast beløp hvis innsigelsene fører frem\t315 000 kr\t140 000 kr',
    ]);
  });

  it('to beløpsposter der ett tilbud ikke aksepteres: summen av det krevde har begge', () => {
    const { s } = medKravet([FAST_P1, FAST_P2]);
    const r = svarer(s, { P1: DELVIS, P2: ENHETSPRISER }, { hovedkrav_varslet_i_tide: true });
    expect(delen(r, 'Vederlagsjustering')).toContain(
      '\tSum med fast beløp\t240 000 kr\t140 000 kr'
    );
  });

  it('posten uten akseptert tilbud har den oppgjørsformen byggherren mener, og ikke 0 kr (LV-U108)', () => {
    const linjer = delen(eksempel2(), 'Vederlagsjustering');
    const fra = linjer.findIndex((l) => l.startsWith('P3\tEkstra armering\tSpesifisert tilbud'));
    expect(linjer.slice(fra + 1, fra + 2)).toEqual([
      'Oppgjør Byggherren aksepterer ikke tilbudet (punkt 34.2.2 første ledd) og mener at kontraktens enhetspriser er anvendelige for P3 (punkt 34.3.1).',
    ]);
  });

  it('et avslag på hele beløpet er 0 kr (LV-U108)', () => {
    const { s } = medKravet([FAST_P1, FAST_P2]);
    const r = svarer(
      s,
      { P1: { vurdering: 'avslaatt', aksepterer: true }, P2: ENHETSPRISER },
      { hovedkrav_varslet_i_tide: true }
    );
    const linjer = delen(r, 'Vederlagsjustering');
    expect(linjer).toContain('P1\tOmprosjektering\t180 000 kr\t0 kr');
    expect(linjer).toContain('\tSum med fast beløp\t240 000 kr\t0 kr');
  });

  it('den særskilte justeringen har én begrunnelse for varselet og én for beløpet (BL-20)', () => {
    const linjer = delen(
      eksempel2({
        [innsigelsesnoekkel('P4', '34.1.3')]: 'Ventetiden var over før varselet.',
        P4: 'Bare to av dagene skyldes omleggingen.',
      }),
      'Vederlagsjustering'
    );
    const fra = linjer.findIndex((l) =>
      l.startsWith('Varsel om nedsatt produktivitet eller forstyrrelser')
    );
    expect(linjer.slice(fra)).toEqual([
      'Varsel om nedsatt produktivitet eller forstyrrelser punkt 34.1.3 tredje ledd Byggherren gjør gjeldende at varselet i kravet kom for sent og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet.',
      'Byggherrens begrunnelse',
      'Ventetiden var over før varselet.',
      'Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.',
      'Byggherrens begrunnelse',
      'Bare to av dagene skyldes omleggingen.',
      'Godkjent beløp hvis innsigelsen etter punkt 34.1.3 fører frem 0 kr',
      'Godkjent beløp hvis innsigelsen etter punkt 34.1.3 ikke fører frem 30 000 kr',
    ]);
  });
});

describe('innsigelsene mot hele kravet (eksempel 3 og 5, LV-U107)', () => {
  const samlet = () => {
    const { s } = medKravet([FAST_P1, FAST_P2]);
    return s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }),
        vederlagssvar(s, { P1: DELVIS, P2: ENHETSPRISER }, { hovedkrav_varslet_i_tide: false }),
      ],
    });
  };

  it('innsigelsen står i en egen del, og delene etter har forutsetningen med delnumrene', () => {
    const r = samlet();
    expect(delen(r, 'Innsigelser mot hele kravet')).toEqual([
      'Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor uansett er tapt.',
    ]);
    expect(delen(r, 'Vederlagsjustering').slice(0, 4)).toEqual([
      'Nr.\tKravpost\tKrevd\tGodkjent hvis byggherren har risikoen',
      'P1\tOmprosjektering\t180 000 kr\tHvis innsigelsen etter punkt 34.1.2 fører frem: 0 kr',
      'P2\tEkstra armering\t60 000 kr\tHvis innsigelsen etter punkt 34.1.2 fører frem: Kravet er tapt',
      '\tSum med fast beløp hvis innsigelsene fører frem\t240 000 kr\t0 kr',
    ]);
  });

  it('sammendraget har kravet og svaret med vilkårene, og oppgjøret for tilbudet som ikke er akseptert (BL-19, #3162)', () => {
    expect(linjene(samlet())).toContain(
      '3 Vederlagsjustering\t240 000 kr\tHvis byggherren har risikoen: P1: Hvis innsigelsen etter punkt 34.1.2 fører frem: 0 kr. Hvis innsigelsen etter punkt 34.1.2 ikke fører frem: 140 000 kr. P2: Hvis innsigelsen etter punkt 34.1.2 fører frem: Kravet er tapt. Hvis innsigelsen etter punkt 34.1.2 ikke fører frem: Kontraktens enhetspriser'
    );
  });

  it.each([
    [
      '180 000 kr og oppgjør etter regning for P2',
      'Hvis byggherren har risikoen: P1: Hvis innsigelsen etter punkt 34.1.2 fører frem: 0 kr. Hvis innsigelsen etter punkt 34.1.2 ikke fører frem: 140 000 kr. P2: Hvis innsigelsen etter punkt 34.1.2 fører frem: Kravet er tapt. Hvis innsigelsen etter punkt 34.1.2 ikke fører frem: Tilbud kreves',
      [FAST_P1, REGNING],
      { P1: DELVIS, P2: KREVER_TILBUD },
    ],
    [
      'Oppgjør etter regning for P1',
      'Hvis byggherren har risikoen: Hvis innsigelsen etter punkt 34.1.2 fører frem: Kravet er tapt. Hvis innsigelsen etter punkt 34.1.2 ikke fører frem: Tilbud kreves',
      [REGNING],
      { P1: KREVER_TILBUD },
    ],
  ])(
    'krever byggherren et tilbud uten å nevne en oppgjørsform, står kravet «%s» i sammendraget med «%s», og posten har «Tilbud kreves» (KA-U69, #3162)',
    (krevd, svaret, poster, vurderingene) => {
      const { s } = medKravet(poster);
      const r = s.send('BH', {
        type: 'brev',
        svar: [
          svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }),
          vederlagssvar(s, vurderingene, { hovedkrav_varslet_i_tide: false }),
        ],
      });
      expect(linjene(r).find((l) => l.startsWith('3 Vederlagsjustering'))).toBe(
        `3 Vederlagsjustering\t${krevd}\t${svaret}`
      );
      expect(delen(r, 'Vederlagsjustering')).toContain(
        'Godkjent hvis byggherren har risikoen Hvis innsigelsen etter punkt 34.1.2 ikke fører frem: Tilbud kreves'
      );
    }
  );

  it('sammendraget har postene uten fast sum og begge beløpene for den særskilte justeringen (BL-11, LV-U107)', () => {
    const { s } = medKravet([REGNING, PRODUKTIVITET]);
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }),
        vederlagssvar(
          s,
          { P1: { aksepterer: true, varslet_i_tide: true }, P2: PRODUKTIVITET_FOR_SENT },
          { hovedkrav_varslet_i_tide: true }
        ),
      ],
    });
    expect(linjene(r).find((l) => l.startsWith('2 Vederlagsjustering\t'))).toBe(
      '2 Vederlagsjustering\t75 000 kr og oppgjør etter regning for P1\tHvis byggherren har risikoen: P1: Regningsarbeid. P2: Hvis innsigelsen etter punkt 34.1.3 fører frem: 0 kr. Hvis innsigelsen etter punkt 34.1.3 ikke fører frem: 30 000 kr'
    );
  });

  const sammendraget = (s: Sak, poster: Record<string, Data>, resten: Data = {}) =>
    linjene(
      s.send('BH', {
        type: 'brev',
        svar: [
          svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }),
          vederlagssvar(s, poster, { hovedkrav_varslet_i_tide: true, ...resten }),
        ],
      })
    ).find((l) => l.startsWith('2 Vederlagsjustering\t'));

  it('sammendraget sier om de justerte enhetsprisene godtas, og hva det forutsetter (LV-U107)', () => {
    const { s } = medKravet([JUSTERT, { ...JUSTERT, beskrivelse: 'Graving' }]);
    expect(
      sammendraget(s, {
        P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
        P2: { aksepterer: true, varslet_i_tide: true, godtar_justering: false },
      })
    ).toBe(
      '2 Vederlagsjustering\tOppgjør etter justerte enhetspriser for P1 og P2\tHvis byggherren har risikoen: P1: Hvis innsigelsen etter punkt 34.3.3 fører frem: Justerte enhetspriser, begrenset til justeringen byggherren måtte forstå (punkt 34.3.3). Hvis innsigelsen etter punkt 34.3.3 ikke fører frem: Justerte enhetspriser. P2: Kontraktens enhetspriser'
    );
  });

  it('sammendraget tar med et tilbud som ikke aksepteres når bare den særskilte justeringen har beløp (LV-U108)', () => {
    const { s } = medKravet([FAST_P1, PRODUKTIVITET]);
    expect(sammendraget(s, { P1: ENHETSPRISER, P2: PRODUKTIVITET_FOR_SENT })).toBe(
      '2 Vederlagsjustering\t255 000 kr\tHvis byggherren har risikoen: P1: Kontraktens enhetspriser. P2: Hvis innsigelsen etter punkt 34.1.3 fører frem: 0 kr. Hvis innsigelsen etter punkt 34.1.3 ikke fører frem: 30 000 kr'
    );
  });

  it('én innsigelse gir vilkåret i raden og ved beløpet, uten fotnote', () => {
    const { s } = medKravet([FAST_P1, FAST_P2]);
    const r = svarer(s, { P1: DELVIS, P2: ENHETSPRISER }, { hovedkrav_varslet_i_tide: false });
    expect(delen(r, 'Vederlagsjustering')).toContain(
      'P1\tOmprosjektering\t180 000 kr\tHvis innsigelsen etter punkt 34.1.2 fører frem: 0 kr'
    );
    expect(delen(r, 'De enkelte kravpostene')).toContain(
      'Godkjent beløp hvis innsigelsen etter punkt 34.1.2 ikke fører frem 140 000 kr'
    );
    expect(linjene(r).filter((l) => l.startsWith('*'))).toEqual([]);
  });

  it('uten innsigelser heter kolonnen «Godkjent», og svaret har ingen forutsetning', () => {
    const { s } = medKravet([FAST_P1, FAST_P2]);
    const r = svarer(s, { P1: DELVIS, P2: ENHETSPRISER }, { hovedkrav_varslet_i_tide: true });
    expect(delen(r, 'Vederlagsjustering')[0]).toBe('Nr.\tKravpost\tKrevd\tGodkjent');
    expect(linjene(r).filter((l) => l.startsWith('Del '))).toEqual([]);
  });
});

describe('forholdet, vederlaget og fristen i samme svar (BL-11, LV-U107)', () => {
  it('avslaget av forholdet er forutsetningen for begge kravene, i delen og i sammendraget', () => {
    const { s } = medKravet([FAST_P1], {}, PAABEROPELSE);
    s.send('TE', FRISTKRAV);
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
        vederlagssvar(s, { P1: DELVIS }),
        svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1]),
      ],
    });
    expect(erBlankett(r)).toBe(true);
    const linjer = linjene(r);
    expect(linjer).toContain(
      '2 Vederlagsjustering\t180 000 kr\t140 000 kr hvis pålegget innebærer en endring'
    );
    expect(linjer).toContain(
      '3 Fristforlengelse\tSluttfristen 20 dager\t20 dager hvis pålegget innebærer en endring'
    );
    expect(linjer).toContain('Del 2 og 3 gjelder bare dersom avslaget i del 1 ikke fører frem.');
  });
});

describe('svaret på varslene om enhetsprisene for seg (VS-U146 punkt 16 og V7)', () => {
  it('sammendraget har standpunktet til hvert varsel og det justeringen forutsetter (BL-1, LV-U107)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const varselet = (arbeid: string) =>
      (
        s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid }] }).data
          .utsagn as Data[]
      )[0]!.id as string;
    const [spunt, graving] = [varselet('Spunt'), varselet('Graving')];
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }),
        svar('vederlag', spunt, { varslet_i_tide: false, godtar_justering: true }, {}, null),
        svar('vederlag', graving, { varslet_i_tide: true, godtar_justering: false }, {}, null),
      ],
    });
    expect(linjene(r).filter((l) => /^[23] .*\t/.test(l))).toEqual([
      '2 Varsel om justering av enhetsprisene\tVarsel om justering av enhetsprisene\tByggherren gjør gjeldende at varselet etter punkt 34.3.3 kom for sent. Byggherren godtar at enhetsprisene justeres hvis byggherren har risikoen og innsigelsen etter punkt 34.3.3 ikke fører frem.',
      '3 Varsel om justering av enhetsprisene\tVarsel om justering av enhetsprisene\tByggherren bestrider at enhetsprisene skal justeres.',
    ]);
  });
});

describe('varselet om regningsarbeid (eksempel 6 A, LV-U109)', () => {
  const innsigelsen =
    'Varsel før oppstart punkt 34.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.';
  const regningen = (utdypninger?: Record<string, string>) => {
    const { s } = medKravet([REGNING], {}, PAABEROPELSE);
    return delen(svarer(s, { P1: REGNING_FOR_SENT }, {}, utdypninger), 'Vederlagsjustering');
  };

  it('innsigelsen har ingen følge, og oppgjørsformen har ingen forutsetning', () => {
    expect(regningen()).toEqual([
      'P1\tPumping\tRegningsarbeid\tEtter regning',
      'Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.',
      innsigelsen,
      'Godkjent Regningsarbeid',
    ]);
  });

  it('begrunnelsen er valgfri og står etter innsigelsen', () => {
    expect(regningen({ P1: 'Pumpingen startet før varselet.' }).slice(-4)).toEqual([
      innsigelsen,
      'Byggherrens begrunnelse',
      'Pumpingen startet før varselet.',
      'Godkjent Regningsarbeid',
    ]);
  });
});

describe('byggherren mener at varselet etter punkt 34.4 mangler (VS-U146 punkt 14)', () => {
  const rutensNavn = 'Varsel før oppstart punkt 34.4 ';
  const medInnsigelsen = (mener?: string) => ({
    ...REGNING_FOR_SENT,
    ...(mener ? { mener_om_varselet: mener } : {}),
  });
  const ruten = (r: Journalrad) =>
    linjene(r)
      .find((l) => l.startsWith(rutensNavn))
      ?.slice(rutensNavn.length);

  it.each([
    ['mangler', 'Byggherren gjør gjeldende at varselet mangler.'],
    [
      'for_sent_og_mangler',
      'Byggherren gjør gjeldende at varselet mangler, og at varselet i kravet uansett kom for sent.',
    ],
    [
      'for_sent',
      'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.',
    ],
  ])('svaret på kravposten med «%s» sier det byggherren har valgt', (mener, setningen) => {
    const { s } = medKravet([REGNING], {}, PAABEROPELSE);
    expect(ruten(svarer(s, { P1: medInnsigelsen(mener) }))).toBe(setningen);
  });

  it.each([
    ['mangler', 'varselet etter punkt 34.4 mangler.'],
    ['for_sent_og_mangler', 'varselet etter punkt 34.4 mangler og uansett kom for sent.'],
    ['for_sent', 'totalentreprenøren ikke varslet før arbeidet ble igangsatt (punkt 34.4).'],
  ])('sammendraget med «%s» sier det byggherren har valgt', (mener, setningen) => {
    const s = sak();
    s.send('TE', SVIKT);
    const varselet = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Pumping' }],
    }).data.utsagn as Data[];
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }),
        svar(
          'vederlag',
          varselet[0]!.id as string,
          { varslet_i_tide: false, mener_om_varselet: mener },
          {},
          null
        ),
      ],
    });
    expect(linjene(r).find((l) => /^2 .*\t/.test(l))).toMatch(
      new RegExp(`\tByggherren gjør gjeldende at ${setningen.replace(/[().]/g, '\\$&')}$`)
    );
  });

  it.each([
    [
      'for_sent',
      'mangler',
      /^Byggherren gjør gjeldende at varselet mangler, jf\. innsigelsen i .+ om at varselet kom for sent\.$/,
    ],
    [
      'mangler',
      'for_sent',
      /^Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt, jf\. innsigelsen i .+ om at varselet mangler\.$/,
    ],
    [
      'for_sent',
      'for_sent',
      /^Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt, jf\. innsigelsen i [^,]+ av [^,]+ 2026\.$/,
    ],
  ])(
    'gikk innsigelsen først ut på «%s» og nå på «%s», sier brevet hva den gikk ut på (VS-U146 punkt 13)',
    (foer, naa, setningen) => {
      const { s } = medKravet([REGNING], {}, PAABEROPELSE);
      svarer(s, { P1: medInnsigelsen(foer) });
      const r = s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
        svar: vederlagssvar(s, { P1: medInnsigelsen(naa) }, {}, null),
      });
      expect(ruten(r)).toMatch(setningen);
    }
  );
});

describe('begrunnelser og varsler på tvers av delene', () => {
  it('en begrunnelse for en del uten begrunnelse avvises med navnet på delen (LV-U71)', () => {
    const { s } = medKravet([FAST_P1, FAST_P2]);
    const svaret = vederlagssvar(
      s,
      { P1: DELVIS, P2: ENHETSPRISER },
      { hovedkrav_varslet_i_tide: true },
      null
    );
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [{ ...svaret, utdypninger: { vederlagsjustering: 'Teksten.' } }],
      })?.melding
    ).toBe('Punktet «Vederlagsjustering» i brevet har ingen begrunnelse.');
  });

  it('flere poster uten fast beløp har oppgjørsformene i én setning i sammendraget (BL-11)', () => {
    const { s } = medKravet([FAST_P1, FAST_P2]);
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' }),
        vederlagssvar(
          s,
          { P1: ENHETSPRISER, P2: { ...ENHETSPRISER, oensket_oppgjoersform: 'regningsarbeid' } },
          { hovedkrav_varslet_i_tide: true }
        ),
      ],
    });
    expect(linjene(r).find((l) => l.startsWith('2 Vederlagsjustering\t'))).toBe(
      '2 Vederlagsjustering\t240 000 kr\tHvis byggherren har risikoen: P1: Kontraktens enhetspriser. P2: Regningsarbeid'
    );
  });
});
