import { describe, expect, it } from 'vitest';
import { brevtekstI, lesJournal } from '../format/leser.ts';
import { punkteneMedBegrunnelse } from '../frosset/tekst.ts';
import { utledJournal } from '../utledning/utled.ts';
import type { Avsnitt, Journalrad, Tittelopplysninger } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { KOE_17, PAABEROPELSE, VEDERLAG_DELVIS, sak, sakMedKrav, svar, tekst } from './brevsak.ts';

const tittelopplysninger: Tittelopplysninger = {
  sak: KOE_17,
  paaberopt_forhold: 'irregulaer_endring',
};

const medFormat2 = (brev: Journalrad, data: Journalrad['data']): Journalrad => ({
  ...brev,
  format: 2,
  data: { ...brev.data, ...data },
});

function somFormat1(brev: Journalrad): Journalrad {
  const data = { ...brev.data };
  delete data.brevhode;
  delete data.tittelopplysninger;
  delete data.traadtittel;
  data.brevtekst = (data.brevtekst as Avsnitt[]).map((a) => {
    const avsnitt = { ...a };
    delete avsnitt.oppbygning;
    return avsnitt;
  });
  return { ...brev, format: 1, data };
}

const les = (brev: Journalrad, format = KJERNE.leserformat) => lesJournal([brev], format)[0]!;

describe('lesing av den frosne brevoppbygningen (MM-U57)', () => {
  it('saken er forstått når tittelopplysningene nevner forholdet med en annen ordlyd (MM-U2)', () => {
    const s = sak();
    const brev = s.send('TE', PAABEROPELSE);
    expect(brev.format).toBe(2);
    expect(brev.data).toMatchObject({
      tittelopplysninger,
      traadtittel: 'Påberopelse av irregulær endring',
      brevtittel: 'Påberopelse av irregulær endring i sak KOE-17',
    });
    const endret = medFormat2(brev, {
      brevtittel: 'Krav som følge av et irregulært pålegg · KOE-17',
    });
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

  it('skriver kravpostens betegnelse og fortsettelse fra samme kilde som låst tekst (MM-U57, KA-U53)', () => {
    const s = sakMedKrav();
    const brev = s.journal[2]!;
    const avsnitt = brevtekstI(brev);
    expect(avsnitt?.[0]?.oppbygning).toEqual({
      art: 'avsnitt',
      deler: [
        {
          art: 'kravpost',
          betegnelse: 'P1',
          fortsettelse:
            ' Ny fundamentering. Totalentreprenøren tilbyr 125\u00a0000\u00a0kr eks. mva.',
        },
      ],
    });
    expect(les(brev).art).toBe('dokument');
    expect(punkteneMedBegrunnelse(avsnitt!)[0].kravpost).toContain('P1 Ny fundamentering');
  });

  it('skriver trådtittelen for et varsel uten brevtittel (MM-U57, BF-45 U-8)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const brev = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.3' }] });
    expect(les(brev)).toMatchObject({
      art: 'dokument',
      dokument: { brevtittel: null, traadtittel: 'Varsel om særskilt vederlagsjustering' },
    });
    expect(brev.data).not.toHaveProperty('tittelopplysninger');
  });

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

  it('leser kravpostens plass og tekst fra delene i punktet (KA-U53, LV-U71)', () => {
    const s = sakMedKrav();
    const brev = s.journal[2]!;
    const [post, ...resten] = tekst(brev);
    expect(punkteneMedBegrunnelse([post])[0].kravpost).toMatch(/^P1 Ny fundamentering/);
    const endret = medFormat2(brev, {
      brevtekst: [
        {
          ...post,
          laast: `${post.overskrift}\n\nArbeidspost 1: Fundamentet endres.`,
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
        },
        ...resten,
      ] satisfies Avsnitt[],
    });
    const lest = les(endret);
    expect(lest.art).toBe('dokument');
    if (lest.art !== 'dokument') return;
    expect(punkteneMedBegrunnelse(lest.dokument.brevtekst!)[0]).toEqual({
      punkt: 'P1',
      overskrift: post.overskrift,
      foerstIPunktet: post.overskrift,
      kravpost: 'Arbeidspost 1: Fundamentet endres.',
    });
  });

  /** Brevteksten med punktet for tabellen byttet ut med `ny` (LV-U97 punkt 1: svaret har alltid tabellen). */
  const medTabellen = (brev: Journalrad, ny: Avsnitt) =>
    tekst(brev).map((a) => (a.punkt === 'oversikt' ? ny : a));

  it('kontrollerer postnøklene mot de lagrede tabellradene (OV-U73)', () => {
    const s = sakMedKrav();
    const brev = s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS)],
    });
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
    const brev = s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS)],
    });
    const krav = somFormat1(s.journal[2]!);
    const svarbrev = somFormat1(brev);
    // LV-U97 punkt 1: svaret har tabellen, så den byttes ut med en uten oppbygning.
    const brevtekst = tekst(svarbrev).filter((a) => a.punkt !== 'oversikt');
    const oversikt = {
      gjelder: brevtekst[0].gjelder,
      punkt: 'oversikt',
      overskrift: 'Oversikt',
      laast: 'Oversikt\n\nPost\tBeløp\nP1\t10 kr\nSum\t10 kr',
      poster: ['post-1', 'post-2'],
    };
    svarbrev.data.brevtekst = [...brevtekst, oversikt];
    const lest = utledJournal([...s.journal.slice(0, 2), krav, svarbrev], KJERNE);
    expect(lest.forstaatt).toBe(true);
    expect(lest.journal.at(-1)).toMatchObject({
      art: 'dokument',
      dokument: { brevtekst: [...brevtekst, oversikt] },
    });
    const punktene = punkteneMedBegrunnelse(tekst(krav));
    expect(punktene[0].punkt).toBe('P1');
    expect(punktene[0]).not.toHaveProperty('kravpost');
  });

  it('i format 1: en overskrift som ikke står først, gjør saken ikke forstått (LV-U70, MM-U2)', () => {
    const brev = somFormat1(sakMedKrav().journal[2]!);
    expect(les(brev).art).toBe('dokument');
    const [foerste, ...resten] = tekst(brev);
    expect(foerste.overskrift).toBeDefined();
    brev.data.brevtekst = [
      { ...foerste, laast: `Kravet gjelder peling.\n\n${foerste.laast}` },
      ...resten,
    ];
    expect(les(brev)).toMatchObject({
      art: 'ukjent',
      grunn: expect.stringContaining('overskriften i et avsnitt i brevteksten står ikke først'),
    });
  });

  it('leser format 1 og 2, mens den gamle leseren stopper ved en format 2-rad (B-10)', () => {
    const s = sak();
    const ny = s.send('TE', PAABEROPELSE);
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
