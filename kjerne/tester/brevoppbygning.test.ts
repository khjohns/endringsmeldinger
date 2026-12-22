import { describe, expect, it } from 'vitest';
import { brevtekstI, lesJournal } from '../format/leser.ts';
import { punkteneMedBegrunnelse } from '../frosset/tekst.ts';
import { tekstenILeddene } from '../format/blanketten.ts';
import { UNDERKATEGORIER } from '../format/koder.ts';
import { FORMAT } from '../format/format.ts';
import { paaberoptForholdskode } from '../spor/forhold/format.ts';
import { paaberoptForhold } from '../spor/forhold/tekst.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { Avsnitt, Brevhode, Journalrad, Krav, Tittelopplysninger } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  FRIST_FULLT,
  iOrdinaerForm,
  KOE_17,
  PAABEROPELSE,
  TREKKET,
  VEDERLAGSKRAVET,
  VEDERLAG_DELVIS,
  sak,
  sakMedKrav,
  svar,
  tekst,
} from './brevsak.ts';

const tittelopplysninger: Tittelopplysninger = {
  sak: KOE_17,
  paaberopt_forhold: 'irregulaer_endring',
};

/** Brevet i format 3, uten opplysningene om avsenderen format 4 fryser i tillegg (LV-U103). */
function somFormat3(brev: Journalrad): Journalrad {
  const data = { ...brev.data };
  if (data.brevhode) {
    const hode = data.brevhode as Brevhode;
    const { navn, organisasjon } = hode.avsender;
    data.brevhode = { ...hode, avsender: { navn, organisasjon } };
  }
  return { ...brev, format: 3, data };
}

/** Brevet i format 2, uten det format 3 fryser i tillegg (LV-U100). */
function medFormat2(brev: Journalrad, data: Journalrad['data']): Journalrad {
  const medData = { ...somFormat3(brev).data, ...data };
  delete medData.rammetekst;
  delete medData.blankettramme;
  if (Array.isArray(medData.brevtekst))
    medData.brevtekst = (medData.brevtekst as Avsnitt[]).map((a) => {
      const avsnitt = { ...a };
      delete avsnitt.ledetekst;
      return avsnitt;
    });
  return { ...brev, format: 2, data: medData };
}

function somFormat1(brev: Journalrad): Journalrad {
  const data = { ...brev.data };
  delete data.brevhode;
  delete data.rammetekst;
  delete data.blankettramme;
  delete data.tittelopplysninger;
  delete data.traadtittel;
  data.brevtekst = (data.brevtekst as Avsnitt[]).map((a) => {
    const avsnitt = { ...a };
    delete avsnitt.oppbygning;
    delete avsnitt.ledetekst;
    return avsnitt;
  });
  return { ...brev, format: 1, data };
}

const les = (brev: Journalrad, format = KJERNE.leserformat) => lesJournal([brev], format)[0]!;

describe('lesing av den frosne brevoppbygningen (MM-U57)', () => {
  it('saken er forstått når tittelopplysningene nevner forholdet med en annen ordlyd (MM-U2)', () => {
    const s = sak();
    const brev = s.send('TE', PAABEROPELSE);
    expect(brev.format).toBe(FORMAT);
    expect(brev.data).toMatchObject({
      tittelopplysninger,
      traadtittel: 'Påberopelse av irregulær endring',
      brevtittel: 'Påberopelse av irregulær endring i sak KOE-17',
    });
    const brevtittel = 'Krav som følge av et irregulært pålegg · KOE-17';
    const endret = { ...brev, data: { ...brev.data, brevtittel } };
    const lesSaken = (rad: Journalrad) => utledJournal([...s.journal.slice(0, -1), rad], KJERNE);
    expect(s.u().forstaatt).toBe(true);
    const utledet = lesSaken(endret);
    expect(utledet.begrensninger.map((b) => b.grunn)).toEqual([]);
    expect(utledet.forstaatt).toBe(true);
    expect(les(endret)).toMatchObject({
      art: 'dokument',
      dokument: { brevtittel: endret.data.brevtittel },
    });
  });

  it('avviser tittelopplysninger for et annet forhold (GR-U31, MM-U2)', () => {
    const brev = sak().send('TE', PAABEROPELSE);
    expect(les(brev).art).toBe('dokument');
    expect(
      les(
        medFormat2(brev, {
          tittelopplysninger: { ...tittelopplysninger, paaberopt_forhold: 'grunnforhold' },
        })
      )
    ).toMatchObject({ art: 'ukjent', grunn: expect.stringContaining('GR-U31') });
  });

  // #2844: leseren prøver koden fra formatet, og tittelen nevner forholdet med den koden. De
  // gir samme påberopte forhold så lenge hver underkategori har et forhold (GR-U31).
  it.each(UNDERKATEGORIER)(
    'leseren og tittelen gir samme påberopte forhold for underkategorien %s (GR-U31)',
    (underkategori) => {
      const krav = { spor: 'forhold', innhold: { underkategori } } as unknown as Krav;
      const brev = { krav: [krav], svar: [] };
      expect(paaberoptForholdskode(brev)).toBe(underkategori);
      expect(paaberoptForhold(brev)?.kode).toBe(underkategori);
    }
  );

  /**
   * Byggherrens svar på vederlaget og fristen i den ordinære formen, med tabellen over
   * beløpene i punktet `oversikt` og kravposten i punktet `P1`.
   */
  const svarMedFristen = (s: ReturnType<typeof sakMedKrav>) =>
    iOrdinaerForm(() =>
      s.send('BH', {
        type: 'brev',
        svar: [
          svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS),
          svar('frist', s.krav('frist'), ...FRIST_FULLT),
        ],
      })
    );

  /** Et vederlagskrav med en kravpost etter regningsarbeid. */
  const kravMedRegning = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    return s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { betegnelse: 'P1', beskrivelse: 'Ny fundamentering', oppgjoersform: 'regningsarbeid' },
        ],
      },
    });
  };

  it('skriver kravposten etter en beregningsregel som en rad med betegnelsen og oppgjørsformen, uten beløp (MM-U57, KA-U53, BL-1)', () => {
    const brev = kravMedRegning();
    const avsnitt = brevtekstI(brev);
    const vederlaget = avsnitt?.find((a) => a.punkt === 'vederlagsjustering');
    const rader =
      vederlaget?.oppbygning?.art === 'blankett'
        ? vederlaget.oppbygning.ruter.flatMap((r) => (r.art === 'tabell' ? r.rader : []))
        : [];
    expect(rader.map((r) => [r.noekkel, ...r.celler.map((c) => tekstenILeddene(c.tekst))])).toEqual(
      [['P1', 'P1', 'Ny fundamentering', 'Regningsarbeid', 'Etter regning']]
    );
    expect(vederlaget?.laast).toContain(
      'P1\tNy fundamentering\tRegningsarbeid punkt\u00a034.4\tEtter regning'
    );
    expect(les(brev).art).toBe('dokument');
    expect(punkteneMedBegrunnelse(avsnitt!).find((p) => p.punkt === 'P1')).toEqual({
      punkt: 'P1',
      foerstIPunktet: 'P1 Ny fundamentering',
    });
  });

  it('skriver tabellen under overskriften i svaret fra samme kilde som låst tekst (MM-U57, LV-U2)', () => {
    const brev = svarMedFristen(sakMedKrav());
    const oversikt = tekst(brev).find((a) => a.punkt === 'oversikt')!;
    expect(oversikt.oppbygning?.art).toBe('tabell');
    expect(oversikt.laast.startsWith(`${oversikt.overskrift}\n\nPost\t`)).toBe(true);
    expect(les(brev).art).toBe('dokument');
  });

  it('skriver tittelen og trådtittelen for et varsel (MM-U57, BF-45 U-8)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const brev = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.3' }] });
    expect(les(brev)).toMatchObject({
      art: 'dokument',
      dokument: {
        brevtittel: 'Varsel om særskilt vederlagsjustering i sak KOE-17',
        traadtittel: 'Varsel om særskilt vederlagsjustering',
      },
    });
    expect(brev.data.tittelopplysninger).toEqual({ sak: KOE_17 });
  });

  it.each([
    ['33.4', 'Varsel om fristforlengelse'],
    ['34.1.2', 'Varsel om vederlagsjustering'],
    ['34.1.3', 'Varsel om særskilt vederlagsjustering'],
    ['34.3.3', 'Varsel om justering av enhetsprisene'],
    ['34.4', 'Varsel om regningsarbeid'],
  ] as const)(
    'brevet med ett varsel etter punkt %s heter «%s» i tråden, uten punktnummer (#3092)',
    (hjemmel, tittel) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const brev = s.send('TE', {
        type: 'send_varsel',
        varsler: [
          {
            hjemmel,
            ...(hjemmel === '34.3.3' || hjemmel === '34.4' ? { arbeid: 'Graving ved kum 4' } : {}),
          },
        ],
      });
      expect(les(brev)).toMatchObject({
        dokument: { brevtittel: `${tittel} i sak KOE-17`, traadtittel: tittel },
      });
    }
  );

  const arbeid = (hjemmel: '34.3.3' | '34.4', n: number) => ({ hjemmel, arbeid: `Arbeid ${n}` });
  it.each([
    [
      'to varsler av ulike typer nevner begge',
      [arbeid('34.4', 1), arbeid('34.3.3', 2)],
      'Varsel om regningsarbeid og justering av enhetsprisene',
    ],
    [
      'to varsler av samme type nevner typen i flertall',
      [arbeid('34.4', 1), arbeid('34.4', 2)],
      'Varsler om regningsarbeid',
    ],
    [
      'tre varsler av samme type nevner typen i flertall',
      [arbeid('34.3.3', 1), arbeid('34.3.3', 2), arbeid('34.3.3', 3)],
      'Varsler om justering av enhetsprisene',
    ],
    [
      'tre varsler av to typer nevner begge typene i flertall',
      [arbeid('34.4', 1), arbeid('34.4', 2), arbeid('34.3.3', 3)],
      'Varsler om regningsarbeid og justering av enhetsprisene',
    ],
    [
      'tre varsler av tre typer har samlebetegnelsen',
      [{ hjemmel: '34.1.3' }, arbeid('34.4', 1), arbeid('34.3.3', 2)],
      'Varsler om vederlagsjustering',
    ],
    [
      'varselet etter punkt 34.1.2 står ikke i tittelen sammen med et annet varsel',
      [{ hjemmel: '34.1.2' }, arbeid('34.4', 1)],
      'Varsel om regningsarbeid',
    ],
    [
      'varselet etter punkt 34.1.2 teller ikke med i antallet for samlebetegnelsen',
      [{ hjemmel: '34.1.2' }, arbeid('34.4', 1), arbeid('34.3.3', 2)],
      'Varsel om regningsarbeid og justering av enhetsprisene',
    ],
  ] as const)(
    'i brevet med flere varsler: %s (oppdragsgiver 18.12 i #3092)',
    (_, varsler, tittel) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const brev = s.send('TE', { type: 'send_varsel', varsler });
      expect(les(brev)).toMatchObject({
        dokument: { brevtittel: `${tittel} i sak KOE-17`, traadtittel: tittel },
      });
    }
  );

  it('sammenlikner saken i merkingen med sakskoden i tittelopplysningene (LV-U27, LV-U48)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const brev = s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(les(brev)).toMatchObject({ art: 'dokument' });
    const endret = medFormat2(brev, {
      brevtittel: 'Kravet trekkes · KOE-17',
      tittelopplysninger: { sak: KOE_17 },
    });
    expect(les(endret)).toMatchObject({ art: 'dokument' });
    expect(
      les({
        ...endret,
        data: { ...endret.data, merking: 'K201-KOE-018-02' },
      })
    ).toMatchObject({ art: 'ukjent', grunn: expect.stringContaining('ulike saker') });
  });

  it('leser kravpostens plass og tekst fra delene i et punkt med en del for kravposten (KA-U53, LV-U71)', () => {
    const brev = svarMedFristen(sakMedKrav());
    const avsnittene = tekst(brev);
    const post = avsnittene.find((a) => a.punkt === 'P1')!;
    // Brevet løsningen skriver nå, har posten i overskriften og ingen del for kravposten (#2857).
    expect(punkteneMedBegrunnelse([post])[0]).not.toHaveProperty('kravpost');
    const utenOverskrift = { ...post };
    delete utenOverskrift.overskrift;
    const endret = medFormat2(brev, {
      brevtekst: avsnittene.map((a) =>
        a === post
          ? {
              ...utenOverskrift,
              laast: 'Arbeidspost 1: Fundamentet endres.',
              oppbygning: {
                art: 'avsnitt',
                deler: [
                  {
                    art: 'kravpost',
                    betegnelse: 'Arbeidspost 1',
                    fortsettelse: ': Fundamentet endres.',
                  },
                ],
              },
            }
          : a
      ) satisfies Avsnitt[],
    });
    const lest = les(endret);
    expect(lest.art).toBe('dokument');
    if (lest.art !== 'dokument') return;
    expect(punkteneMedBegrunnelse(lest.dokument.brevtekst!).find((p) => p.punkt === 'P1')).toEqual({
      punkt: 'P1',
      foerstIPunktet: 'Arbeidspost 1: Fundamentet endres.',
      kravpost: 'Arbeidspost 1: Fundamentet endres.',
    });
  });

  /** Brevteksten med punktet for tabellen byttet ut med `ny` (LV-U97 punkt 1). */
  const medTabellen = (brev: Journalrad, ny: Avsnitt) =>
    tekst(brev).map((a) => (a.punkt === 'oversikt' ? ny : a));

  it('kontrollerer postnøklene mot de lagrede tabellradene (OV-U73)', () => {
    const brev = svarMedFristen(sakMedKrav());
    const [foerste] = tekst(brev);
    const rader = [
      ['Kravpost', 'Godkjent beløp'],
      ['P1', '10 kr'],
      ['Til sammen', '10 kr'],
    ];
    const oversikt = {
      gjelder: foerste.gjelder,
      punkt: 'oversikt',
      overskrift: 'Oversikt',
      poster: ['post-1'],
    };
    const gammel = {
      ...oversikt,
      laast: `Oversikt\n\n${rader.map((rad) => rad.join('\t')).join('\n')}`,
    };
    const ny = {
      ...oversikt,
      laast: gammel.laast,
      oppbygning: { art: 'tabell', rader },
    } satisfies Avsnitt;
    const endret = medFormat2(brev, { brevtekst: medTabellen(brev, ny) });
    expect(les(endret)).toMatchObject({ art: 'dokument' });
    // LV-U2: PDF-en gjengir tabellen fra radene, så den låste teksten må være den samme, også
    // mellomrommene.
    expect(
      les(
        medFormat2(brev, {
          brevtekst: medTabellen(brev, {
            ...ny,
            laast: 'Oversikt\nKravpost Godkjent beløp\nP1 10 kr\nTil sammen 10 kr',
          }),
        })
      )
    ).toMatchObject({
      art: 'ukjent',
      grunn: expect.stringContaining('gjengir ikke den låste teksten'),
    });
    expect(
      les(
        medFormat2(brev, {
          // To rader under overskriften passer med én post og summen, eller to poster uten sum.
          brevtekst: medTabellen(brev, { ...ny, poster: ['post-1', 'post-2', 'post-3'] }),
        })
      )
    ).toMatchObject({ art: 'ukjent', grunn: expect.stringContaining('nøklene') });
    expect(
      les(
        medFormat2(brev, {
          brevtekst: medTabellen(brev, { ...ny, laast: ny.laast.replace('10 kr', '20 kr') }),
        })
      )
    ).toMatchObject({ art: 'ukjent', grunn: expect.stringContaining('den låste teksten') });
  });

  it('forstår saken med en lagret tittel som nevner et annet forhold og en annen sak i format 1 (#2547)', () => {
    const s = sak();
    const brev = somFormat1(s.send('TE', PAABEROPELSE));
    brev.data.brevtittel = 'Påberopelse av forsinkelse i sak KOE-3';
    const lest = utledJournal([...s.journal.slice(0, -1), brev], KJERNE);
    expect(lest.forstaatt).toBe(true);
    expect(lest.spor.forhold.gjeldendeKrav?.id).toBe(s.krav('forhold'));
    expect(lest.journal.at(-1)).toMatchObject({
      art: 'dokument',
      dokument: { brevtittel: brev.data.brevtittel },
    });
  });

  it('forstår saken med oversikt og kravposttekst uten oppbygning i format 1 (#2547)', () => {
    const s = sakMedKrav();
    const brev = svarMedFristen(s);
    // Kravet slik et brev i format 1 har det, med tabellen som låst tekst.
    const gjelder = s.krav('vederlag');
    const krav = somFormat1(s.journal[2]!);
    krav.data.brevtekst = [
      { gjelder, punkt: 'innledning', laast: VEDERLAGSKRAVET },
      {
        gjelder,
        punkt: 'beloepene',
        overskrift: '1. Vederlagsjustering',
        laast: '1. Vederlagsjustering',
      },
      {
        gjelder,
        punkt: 'oversikt',
        laast: 'Post\tKrevd\nP1 Ny fundamentering\t125\u00a0000\u00a0kr',
        poster: ['P1'],
      },
      {
        gjelder,
        punkt: 'tilbud',
        laast: 'Kravet for P1 er et tilbud etter NS 8407 punkt\u00a034.2.1.',
      },
    ] satisfies Avsnitt[];
    const svarbrev = somFormat1(brev);
    // LV-U97 punkt 1: svaret har tabellen, så den byttes ut med en uten oppbygning.
    const oversikt = {
      gjelder: tekst(svarbrev)[0]!.gjelder,
      punkt: 'oversikt',
      overskrift: 'Oversikt',
      laast: 'Oversikt\n\nPost\tBeløp\nP1\t10 kr\nSum\t10 kr',
      poster: ['post-1', 'post-2'],
    };
    const brevtekst = medTabellen(svarbrev, oversikt);
    expect(brevtekst, 'forutsetning').toContain(oversikt);
    svarbrev.data.brevtekst = brevtekst;
    const lest = utledJournal(
      [...s.journal.slice(0, 2), krav, ...s.journal.slice(3, -1), svarbrev],
      KJERNE
    );
    expect(lest.forstaatt).toBe(true);
    expect(lest.journal.at(-1)).toMatchObject({
      art: 'dokument',
      dokument: { brevtekst },
    });
    // LV-U97 punkt 6: tabellen i kravet står uten oppbygning i format 1, og tar ingen begrunnelse.
    expect(lest.journal[2]!.art).toBe('dokument');
    const punktene = punkteneMedBegrunnelse(tekst(krav));
    expect(punktene.map((p) => p.punkt)).toEqual(['beloepene', 'tilbud']);
    expect(punktene[0]).not.toHaveProperty('kravpost');
  });

  it('i format 1: en overskrift som ikke står først, gjør saken ikke forstått (LV-U70, MM-U2)', () => {
    const brev = somFormat1(sakMedKrav().journal[2]!);
    expect(les(brev).art).toBe('dokument');
    const brevtekst = tekst(brev);
    const medOverskrift = brevtekst.find((a) => a.overskrift !== undefined)!;
    brev.data.brevtekst = brevtekst.map((a) =>
      a === medOverskrift ? { ...a, laast: `Kravet gjelder peling.\n\n${a.laast}` } : a
    );
    expect(les(brev)).toMatchObject({
      art: 'ukjent',
      grunn: expect.stringContaining('overskriften i et avsnitt i brevteksten står ikke først'),
    });
  });

  it('leser format 1 til 5, mens en eldre leser stopper ved et nyere format (B-10)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const nyest = s.send('TE', TREKKET);
    expect(nyest.format).toBe(5);
    expect(les(nyest)).toMatchObject({ art: 'dokument' });
    expect(les(nyest, 4)).toMatchObject({ art: 'ukjent', grunn: 'format 5' });
    const fire = { ...nyest, format: 4 };
    expect(les(fire)).toMatchObject({ art: 'dokument' });
    expect(les(fire, 3)).toMatchObject({ art: 'ukjent', grunn: 'format 4' });
    const tre = somFormat3(nyest);
    expect(les(tre)).toMatchObject({ art: 'dokument' });
    expect(les(tre, 2)).toMatchObject({ art: 'ukjent', grunn: 'format 3' });
    const ny = medFormat2(nyest, {});
    const gammel = somFormat1(ny);
    expect(gammel.format).toBe(1);
    expect(gammel.data).not.toHaveProperty('tittelopplysninger');
    expect(gammel.data).not.toHaveProperty('traadtittel');
    expect(tekst(gammel)[0]).not.toHaveProperty('oppbygning');
    expect(les(gammel, 1)).toMatchObject({ art: 'dokument' });
    expect(les(gammel)).toMatchObject({ art: 'dokument' });
    expect(les(ny, 1)).toMatchObject({ art: 'ukjent', grunn: 'format 2' });
    expect(les(ny)).toMatchObject({ art: 'dokument' });
    expect(les({ ...ny, format: 1 })).toMatchObject({
      art: 'ukjent',
      grunn: expect.stringContaining('tittelopplysningene krever format 2'),
    });
    const krav = sakMedKrav().journal[2]!;
    const medOppbygning = somFormat1(krav);
    medOppbygning.data.brevtekst = krav.data.brevtekst;
    expect(les(medOppbygning)).toMatchObject({
      art: 'ukjent',
      grunn: expect.stringContaining('brevtekstens oppbygning krever format 2'),
    });
    expect(brevtekstI(medOppbygning)).toBeNull();
  });
});
