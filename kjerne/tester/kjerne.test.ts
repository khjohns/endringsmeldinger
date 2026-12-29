/**
 * Grensene i kjernen som bevis-sakene ikke når: formen på kommandoene, rader
 * leseren ikke skal godta, og en aksept av et standpunkt som er
 * uavklart. Hver avvisning har en kontrollsak som bare skiller seg i det ene.
 */

import { dageneFraStandpunktene } from '../spor/frist/frysing.ts';
import { plassene } from '../frosset/byggeklosser.ts';
import { AssertionError } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Journalrad, Krav, Part, Spor, Standpunktsvirkning, Svar } from '../typer.ts';
import { frysBrev, Skrivefeil, vurder, type Kontekst } from '../kommandoer/skriving.ts';
import { KJERNE } from '../versjon.ts';
import { ELDRE_SVAR } from '../kommandoer/forutsetninger.ts';
import { handlinger } from '../kommandoer/handlinger.ts';
import { formfeil, vedleggI, type Kommando } from '../kommandoer/kommando.ts';
import { lesJournal, standpunkterISvaret } from '../format/leser.ts';
import { BESLUTNINGSGRUNNLAG } from '../format/format.ts';
import { feilI } from '../format/skjema.ts';
import { utled } from '../sakstyper/register.ts';
import { standpunktetErSubsidiaert } from '../utledning/predikater.ts';
import type { Utledning } from '../utledning/typer.ts';
import { GJELDENDE_REGLER, type Regelsett } from '../regler/regelsett.ts';
import {
  beregnVederlag,
  postnoekkel,
  type Kravpostsvar,
  type Vederlagsberegning,
  type Vederlagssvar,
} from '../regler/vederlag.ts';
import {
  svarenePaaKravpostene,
  standpunkteneMedVilkaar,
  kravposterI,
} from '../spor/vederlag/format.ts';
import { sammenfallStemmer, ulikeVirkninger, virkninger } from '../frosset/standpunkt.ts';
import { regnUtSvar, utenforOmfanget } from '../frosset/utregning.ts';
import { iLagene } from '../frosset/tekst.ts';
import { visning } from '../utledning/visning.ts';
import { minnebane } from './bane.ts';
import { bygg } from './baner.ts';
import { avvikFraFormatet } from './formatprove.ts';
import { innholdssummen, mellomlager, type Handling } from './klient.ts';
import { Forutsetning, les, type Kjoering } from './kjoerer.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';

type Data = Record<string, unknown>;

const forstaatt = (rader: Journalrad[]) =>
  utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER).forstaatt;

const grunner = (rader: Journalrad[]) =>
  utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER).begrensninger.map((b) => b.grunn);

/** Raden med hendelsen eller elementet etiketten viser til. */
function radMed(rader: Journalrad[], k: Kjoering, navn: string): Journalrad {
  const id = k.navn.id(navn);
  const rad = rader.find(
    (r) => r.event_id === id || JSON.stringify(r.data).includes(`"id":"${id}"`)
  );
  if (!rad) throw new Error(`Forutsetning: ${navn} finnes ikke`);
  return rad;
}

/** Svaret med etiketten i raden. */
function svaret(rad: Journalrad, k: Kjoering, navn: string): Data {
  const s = ((rad.data.svar ?? []) as Data[]).find((x) => x.id === k.navn.id(navn));
  if (!s) throw new Error(`Forutsetning: ${navn} er ikke et svar i raden`);
  return s;
}

describe('et spor kjernen ikke har (MM-U2, #1783)', () => {
  const ukjent = 'forsering' as Spor;
  const svar = { spor: ukjent, standpunkter: [], utregning: {} };
  // Oppslaget i sporet kaster som en gren som mangler, og forenkler ikke svaret.
  it('frysingen og utregningen kaster for sporet, i stedet for å gi et utfall', () => {
    expect(() => virkninger(svar, null, GJELDENDE_REGLER, 0)).toThrow(
      'Kjernen har ingen gren for "forsering"'
    );
    expect(() => utenforOmfanget(ukjent, {})).toThrow('Kjernen har ingen gren for "forsering"');
    expect(() =>
      regnUtSvar(ukjent, {}, { krav: {} as Krav, paaberopelse: null }, GJELDENDE_REGLER)
    ).toThrow('Kjernen har ingen gren for "forsering"');
  });
});

describe('formen på kravet', () => {
  const krav = (innhold: Data, ekstra: Data = {}) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 1000 }],
      ...innhold,
    },
    ...ekstra,
  });

  it('godtar et krav med feltene kravet har i formatet', () => {
    expect(formfeil(krav({}))).toEqual([]);
  });

  // Code-review av #1810: vedleggene leses før formen er kontrollert (klient.ts: mellomlager).
  it('gir ingen vedlegg og kaster ikke for et krav i et ukjent spor, som formen avviser', () => {
    const ukjent = { ...krav({}), spor: 'ukjent' };
    expect(vedleggI(krav({}) as unknown as Kommando), 'kontrollsak').toEqual([]);
    expect(vedleggI(ukjent as unknown as Kommando)).toEqual([]);
    expect(formfeil(ukjent)).not.toEqual([]);
  });

  it.each(['id', 'erstatter', 'format', 'beslutningsgrunnlag'])(
    'avviser %s i innholdet, som bare serveren setter',
    (felt) => {
      expect(formfeil(krav({ [felt]: 99 }))).toEqual([`$.innhold.${felt}: ukjent felt`]);
    }
  );

  // Code-review av #308: `in` følger prototypen, så `constructor` så ut som et kjent felt.
  it.each(['constructor', 'toString', 'hasOwnProperty'])(
    'avviser %s i innholdet, som ikke er et felt i skjemaet',
    (felt) => {
      expect(formfeil(krav({ [felt]: 'x' }))).toEqual([`$.innhold.${felt}: ukjent felt`]);
    }
  );

  // Code-review av #273: en tom streng ville gitt en rad kjernen selv ikke forstår.
  // OV-U4: det registrerte varselet har brevet som vedlegg, så uten vedlegg avvises formen.
  it('avviser et registrert varsel uten vedlegg, med tom ID eller med samme vedlegg to ganger', () => {
    const varsel = {
      type: 'registrert_brev',
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      sendt: '2026-09-02',
      ...SOM_BREV,
    };
    expect(formfeil({ ...varsel, dokumentasjon: ['vedlegg-1'] }), 'kontrollsak').toEqual([]);
    expect(formfeil(varsel)).toEqual(['$.dokumentasjon: mangler']);
    expect(formfeil({ ...varsel, dokumentasjon: [''] })).not.toEqual([]);
    expect(formfeil({ ...varsel, dokumentasjon: [] })).not.toEqual([]);
    expect(formfeil({ ...varsel, dokumentasjon: ['A-1', 'a-1'] })).toEqual([
      '$.dokumentasjon: samme vedlegg står to ganger',
    ]);
  });

  // OV-U79: typene etter kapittel D i kontraktsgrunnlaget, og sendemåten bare for et brev.
  it('OV-U79: møtereferat og notat er typer, og bare et brev har sendemåten', () => {
    const varsel = {
      type: 'registrert_brev',
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      sendt: '2026-09-02',
      beskrivelse: 'Varsel om fristforlengelse',
      dokumentasjon: ['vedlegg-1'],
    };
    for (const korrespondansetype of ['e_post', 'moetereferat', 'notat'])
      expect(formfeil({ ...varsel, korrespondansetype }), korrespondansetype).toEqual([]);
    expect(formfeil({ ...varsel, korrespondansetype: 'sms' })).not.toEqual([]);
    for (const sendemaate of ['post', 'pdf_e_post', 'prosjekthotell', 'annen_maate'])
      expect(
        formfeil({ ...varsel, ...SOM_BREV, sendemaate }),
        `kontrollsak: ${sendemaate}`
      ).toEqual([]);
    expect(formfeil({ ...varsel, ...SOM_BREV, sendemaate: 'fax' })).not.toEqual([]);
    expect(formfeil({ ...varsel, korrespondansetype: 'e_post', sendemaate: 'post' })).toEqual([
      '$.sendemaate: bare et brev har sendemåten',
    ]);
    expect(
      formfeil({
        type: 'aksept',
        spor: 'vederlag',
        svar: 'svar-1',
        regelversjon: 1,
        sendemaate: 'post',
      })
    ).toEqual(['$.sendemaate: ukjent felt']);
  });

  it('OV-U79: korrespondanse lagt til må ha beskrivelsen, og et brev sendemåten (arbeidsvalget 2 A i #807)', () => {
    const varsel = {
      type: 'registrert_brev',
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      sendt: '2026-09-02',
      dokumentasjon: ['vedlegg-1'],
    };
    expect(formfeil({ ...varsel, korrespondansetype: 'brev' })).toEqual(['$.beskrivelse: mangler']);
    expect(formfeil({ ...varsel, korrespondansetype: 'brev', beskrivelse: 'Varselet' })).toEqual([
      '$.sendemaate: sendemåten for brevet mangler',
    ]);
    expect(formfeil({ ...varsel, korrespondansetype: 'e_post' })).toEqual([
      '$.beskrivelse: mangler',
    ]);
    expect(formfeil({ ...varsel, ...SOM_BREV }), 'kontrollsak').toEqual([]);
  });

  it('et krav fra løsningen med vedlegg og typen, uten datoen, avvises bare for typen (VS-U38, OV-U80)', () => {
    expect(
      formfeil({
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
        korrespondansetype: 'brev',
        dokumentasjon: ['vedlegg-1'],
      })
    ).toEqual(['$.korrespondansetype: ukjent felt']);
  });
});

/**
 * 7.1.2 og avsnitt 5 i designnotatet: hver rad kjernen skriver, har `format`,
 * ingen `null` og ingen tomme verdier i `data`, og en rad med et ukjent felt, en
 * ukjent art eller et felt arten krever som mangler, er ikke forstått (MM-U2,
 * 4.4). Kontrollsaken er journalen fra forløp A slik kjernen skrev den.
 */
describe('formatet (7.1.2, 4.4)', () => {
  async function forloepA(kjerne = KJERNE) {
    const bane = minnebane();
    const k = await bygg(bane, ['forlop_a'], kjerne);
    const rader = await bane.journal();
    if (!forstaatt(rader)) throw new Error('Forutsetning: kontrollsaken er ikke forstått');
    return { k, rader };
  }

  it('hvert dokument er én rad med skriveformatet, også brevet med tre svar', async () => {
    const { k, rader } = await forloepA();
    expect(rader.map((r) => r.versjon)).toEqual(rader.map((_r, i) => i + 1));
    expect(
      rader.filter((r) => r.event_type === 'dokument_registrert').flatMap(avvikFraFormatet)
    ).toEqual([]);
    const brev = radMed(rader, k, 'D4');
    expect((brev.data.svar as Data[]).map((s) => s.spor)).toEqual(['forhold', 'vederlag', 'frist']);
    const [forhold, ...kravsvar] = brev.data.svar as Data[];
    expect(forhold).toMatchObject({
      regelversjon: KJERNE.regler.versjon,
      varslingsplikt: true,
      godkjenner: { resultat: 'avslaatt' },
    });
    expect(kravsvar[0]).not.toHaveProperty('beslutningsgrunnlag');
    expect(kravsvar[0]).not.toHaveProperty('utregning');
    expect(kravsvar[1]!.beslutningsgrunnlag).toBeTypeOf('object');
  });

  it('en revisjon har sitt eget beslutningsgrunnlag og viser til svaret den erstatter (7.4)', async () => {
    const { k, rader } = await forloepA();
    const s = svaret(radMed(rader, k, 'S-v2'), k, 'S-v2');
    expect(s.erstatter).toBe(k.navn.id('S-v1'));
    const u = utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER);
    const nytt = u.spor.vederlag.gjeldendeSvar!;
    expect(u.svar[nytt.id].forholdssvaret).toBe(k.navn.id('S-g1'));
    expect(svarenePaaKravpostene(nytt).map((p) => p.godtatt)).toEqual([{ beloep: 70000 }]);
    expect(nytt.beslutningsgrunnlag).not.toHaveProperty('linje');
  });

  it('en rad uten format gjør saken ikke forstått (B-17, 4.4)', async () => {
    const { k, rader } = await forloepA();
    radMed(rader, k, 'D6').format = null;
    expect(grunner(rader)).toEqual(['raden har ikke et format kjernen kjenner (null)']);
  });

  const svarIBrevet =
    (navn: string, endring: (s: Data) => void) => (r: Journalrad[], k: Kjoering) =>
      endring(svaret(radMed(r, k, navn), k, navn));
  const brev = (s: Data) => s.beslutningsgrunnlag as { virkninger: Data[] } & Data;
  const aksepten = (endring: (u: Data) => void) => (r: Journalrad[], k: Kjoering) =>
    endring((radMed(r, k, 'D6').data.utsagn as Data[])[0]);
  const kravet = (navn: string, endring: (u: Data) => void) => (r: Journalrad[], k: Kjoering) =>
    endring((radMed(r, k, navn).data.krav as Data[])[0]);
  const kravposten = (k: Data) => (k.kravposter as Data[])[0];

  it.each<[string, (r: Journalrad[], k: Kjoering) => void, string]>([
    // MM-U9, KA-U10 (opphevet av MM-U50): det kjernen leser, må være lagret (DM-06).
    [
      'et svar uten beslutningsgrunnlag',
      svarIBrevet('S-f1', (s) => delete s.beslutningsgrunnlag),
      'beslutningsgrunnlag: mangler',
    ],
    [
      'en virkning brevet ikke kan ha',
      svarIBrevet('S-f1', (s) => (brev(s).virkninger[0].lag = 'uavklart')),
      'virkninger[0].lag: ',
    ],
    [
      'et fristsvar som ikke sier om hele kravet er godkjent (VS-U146 punkt 12, FM-61)',
      svarIBrevet('S-f1', (s) => delete s.godkjenner_hele_kravet),
      'fristsvaret skal lagre om hele kravet godkjennes',
    ],
    // GR-U12: om § 32.2 gjaldt, fryses i svaret på påberopelsen og bare der.
    [
      'et vederlagssvar med varslingsplikten etter § 32.2',
      svarIBrevet('S-v2', (s) => (s.varslingsplikt = true)),
      'varslingsplikt: ukjent felt',
    ],
    [
      'en aksept uten regelversjon',
      aksepten((a) => delete a.regelversjon),
      'regelversjon: mangler',
    ],
    [
      'en aksept med et ukjent felt',
      aksepten((a) => (a.enighetsgrunnlag = { utfall: 1 })),
      'enighetsgrunnlag: ukjent felt',
    ],
    // 4.4: ingen null, ingen tomme verdier, ingen ukjente felt eller arter.
    ['null i et felt', svarIBrevet('S-v2', (s) => (s.erstatter = null)), 'erstatter: null er ikke'],
    [
      'en tom streng',
      kravet('K-v1', (k) => (kravposten(k).beskrivelse = '')),
      '"beskrivelse":"","oppgjoersform":"tilbud","beloep":100000} passer ingen',
    ],
    [
      'en tom liste',
      kravet('K-f1', (k) => (k.frister = [])),
      'krav[0].frister: har færre enn 1 elementer',
    ],
    [
      'et ukjent felt i et svar',
      svarIBrevet('S-v2', (s) => (s.begrunnelse = 'Vurdert')),
      'begrunnelse: ukjent felt',
    ],
    [
      'en ukjent art',
      svarIBrevet('S-v2', (s) => ((s.standpunkter as Data[])[0].art = 'tilbakeholdelse')),
      'ukjent art "tilbakeholdelse"',
    ],
    [
      'et standpunkt i feil rekkefølge',
      svarIBrevet('S-f1', (s) => (s.standpunkter as Data[]).reverse()),
      'står i feil rekkefølge i fristen',
    ],
    [
      'et fristsvar uten dager i standpunktet (FM-50)',
      svarIBrevet(
        'S-f1',
        (s) => delete (s.standpunkter as Data[]).find((p) => p.art === 'dager')!.dager
      ),
      'dager: mangler',
    ],
    [
      'et vederlagssvar med gammel utregning (FM-52)',
      svarIBrevet('S-v2', (s) => (s.utregning = { resultat: 'godkjent' })),
      'utregning: ukjent felt',
    ],
    // KA-U8: en kravversjon på 0 kr eller 0 dager finnes ikke.
    [
      'et krav på 0 kr',
      kravet('K-v1', (k) => (kravposten(k).beloep = 0)),
      '"oppgjoersform":"tilbud","beloep":0} passer ingen',
    ],
    [
      'et krav på 0 dager',
      kravet('K-f1', (k) => ((k.frister as Data[])[0]!.dager = 0)),
      'krav[0].frister[0]: {"navn":"Sluttfristen","dager":0',
    ],
    [
      'en rad i et nyere format',
      (r, k) => (radMed(r, k, 'D6').format = KJERNE.leserformat + 1),
      `format ${KJERNE.leserformat + 1}`,
    ],
    [
      'en rad med referstoid',
      (r, k) => (radMed(r, k, 'D6').refererer_til_event_id = randomUUID()),
      'formatet viser til andre hendelser i data, ikke i referstoid',
    ],
    [
      'en ukjent hendelsestype',
      (r, k) => (radMed(r, k, 'D6').event_type = 'te_aksepterer_respons'),
      'ukjent hendelsestype te_aksepterer_respons',
    ],
    [
      'et dokument uten krav, svar eller utsagn',
      (r, k) => delete radMed(r, k, 'D6').data.utsagn,
      'brevet har verken krav, svar eller utsagn',
    ],
  ])('er ikke forstått: %s', async (_hva, endring, grunnen) => {
    const { k, rader } = await forloepA();
    const endret = structuredClone(rader);
    endring(endret, k);
    expect(forstaatt(endret)).toBe(false);
    expect(grunner(endret)).toContainEqual(expect.stringContaining(grunnen));
  });

  it.each<[string, (s: Data) => void, RegExp]>([
    [
      'et beslutningsgrunnlag som mangler en virkning',
      (s) => brev(s).virkninger.pop(),
      /beslutningsgrunnlaget har ikke én virkning per standpunkt/,
    ],
    [
      'en virkning til et standpunkt svaret ikke har',
      (s) => (brev(s).virkninger[0] = { standpunkt: randomUUID(), lag: 1 }),
      /virkningen gjelder et standpunkt svaret ikke har/,
    ],
  ])('er ikke forstått: %s', async (_hva, endring, grunnen) => {
    const { k, rader } = await forloepA();
    expect(forstaatt(rader), 'kontrollsak').toBe(true);
    svarIBrevet('S-f1', endring)(rader, k);
    expect(forstaatt(rader)).toBe(false);
    expect(grunner(rader)).toContainEqual(expect.stringMatching(grunnen));
  });
});

/**
 * Lesereglene i 4.2 i designnotatet: en referanse finnes i saken, har riktig art
 * og spor, og peker bakover. Ellers er saken ikke forstått (MM-U2), og leseren
 * gjetter ikke. Kontrollsaken er journalen slik kjernen skrev den.
 */
describe('lesereglene for referansene (4.2)', () => {
  const vederlagIgjen = { handling: 'krav', spor: 'vederlag', belop: 120000, navn: 'K-v2' };
  const varselet = [
    'godkjent_forhold',
    { handling: 'krav', spor: 'frist', dager: 20, navn: 'K-f1' },
    { handling: 'varsel', spor: 'frist', sendt: '2026-09-02', navn: 'D4' },
  ];
  const element = (r: Journalrad[], k: Kjoering, navn: string, felt: 'krav' | 'utsagn') =>
    (radMed(r, k, navn).data[felt] as Data[])[0];
  const id = (k: Kjoering, navn: string) => k.navn.id(navn);
  /** Byggherrens innlegg som viser til brevet med varselet, skrevet for hånd (MM-U47 punkt 2). */
  // LV-U88: et brev med tekst fra løsningen i format 2 har brevhodet (#2558).
  const brevhode = {
    prosjektnavn: null,
    kontraktsnavn: null,
    websak_saksnummer: null,
    avsender: { navn: null, organisasjon: null },
    mottaker: { navn: null, stilling: null, organisasjon: null },
    kopi: [],
  };
  const medInnlegg = (r: Journalrad[], k: Kjoering): Journalrad => {
    const siste = r.at(-1)!;
    const rad: Journalrad = {
      ...siste,
      event_type: 'dokument_registrert',
      event_id: randomUUID(),
      versjon: siste.versjon + 1,
      aktor_rolle: 'BH',
      data: { utsagn: [{ id: randomUUID(), art: 'innlegg', gjelder: id(k, 'D4') }] },
    };
    r.push(rad);
    return rad;
  };

  it('et varsel med tittelopplysninger for en tittel skrivingen ikke gir det, er ikke forstått (MM-U3, MM-U50, #1533)', async () => {
    const bane = minnebane();
    await bygg(bane, varselet as Parameters<typeof bygg>[1]);
    const rader = structuredClone(await bane.journal());
    // Med tekst fra løsningen, så det er tittelen og ikke den manglende teksten som avvises.
    const varsel = (r: Journalrad[]) => {
      const siste = r.at(-1)!;
      const u = { id: randomUUID(), art: 'varsel', hjemmel: '34.1.3' };
      const rad: Journalrad = {
        ...siste,
        event_type: 'dokument_registrert',
        format: 2,
        event_id: randomUUID(),
        versjon: siste.versjon + 1,
        aktor_rolle: 'TE',
        data: {
          utsagn: [u],
          brevtekst: [{ gjelder: u.id, laast: 'Totalentreprenøren varsler.' }],
          brevhode,
        },
      };
      r.push(rad);
      return rad;
    };
    const kontroll = structuredClone(rader);
    varsel(kontroll);
    expect(utled(lesJournal(kontroll, KJERNE.leserformat), GJELDENDE_REGLER).forstaatt).toBe(true);
    // En tittel løsningen gir andre brev, som ikke påberoper et forhold (GR-U31).
    const feil = varsel(rader);
    feil.data.brevtittel = 'Aksept av svaret';
    feil.data.tittelopplysninger = { sak: { kode: 'koe', loepenummer: 17 } };
    expect(utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER).forstaatt).toBe(false);
  });

  it('et innlegg fra løsningen uten tittel er ikke forstått (MM-U47, designdelen, MM-U2)', async () => {
    const bane = minnebane();
    const k = await bygg(bane, varselet as Parameters<typeof bygg>[1]);
    const rader = structuredClone(await bane.journal());
    // Med tekst fra løsningen, så det er tittelen og ikke den manglende teksten som avvises.
    const medTekst = (r: Journalrad[]) => {
      const rad = medInnlegg(r, k);
      const u = (rad.data.utsagn as Data[])[0];
      rad.data.brevtekst = [
        { gjelder: u.id, laast: 'Byggherren viser til brevet:', utdypning: 'Teksten.' },
      ];
      rad.data.brevhode = brevhode;
      rad.format = 2;
      return rad;
    };
    const kontroll = structuredClone(rader);
    medTekst(kontroll).data.brevtittel = 'Om varselet';
    expect(utled(lesJournal(kontroll, KJERNE.leserformat), GJELDENDE_REGLER).forstaatt).toBe(true);
    medTekst(rader);
    expect(utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER).forstaatt).toBe(false);
  });

  it.each<[string, (string | Data)[], (r: Journalrad[], k: Kjoering) => void, string]>([
    [
      'en ny kravversjon uten erstatter (KA-U2)',
      ['krav_eo', vederlagIgjen],
      (r, k) => delete element(r, k, 'K-v2', 'krav').erstatter,
      'kravversjonene i sporet er ikke én kjede der hver erstatter den forrige',
    ],
    [
      'den første kravversjonen erstatter noe',
      ['forlop_a'],
      (r, k) => (element(r, k, 'K-v1', 'krav').erstatter = id(k, 'K-g1')),
      'kravversjonene i sporet er ikke én kjede der hver erstatter den forrige',
    ],
    [
      'et svar på et krav i et annet spor',
      ['forlop_a'],
      (r, k) => (svaret(radMed(r, k, 'S-v1'), k, 'S-v1').gjelder = id(k, 'K-f1')),
      'vederlagssvaret viser ikke til et krav og en påberopelse før svaret',
    ],
    [
      'en revisjon som erstatter et svar på et annet krav',
      ['forlop_a'],
      (r, k) => (svaret(radMed(r, k, 'S-v2'), k, 'S-v2').erstatter = id(k, 'S-f1')),
      'revisjonen erstatter et svar som ikke står før den på samme krav',
    ],
    [
      'rettidigheten viser til noe annet enn kravet eller et varsel (MM-U1)',
      ['forlop_a'],
      (r, k) =>
        ((svaret(radMed(r, k, 'S-f1'), k, 'S-f1').standpunkter as Data[])[0].gjelder = id(
          k,
          'K-v1'
        )),
      'påberopelsen etter § 33.4 viser til',
    ],
    [
      // Kjeden S-v2 → S-v1 er hel; bare retningen er feil (F-MM-E6, F-MM-E7).
      'en revisjon som peker framover i journalen',
      ['forlop_a'],
      (r, k) => {
        svaret(radMed(r, k, 'S-v1'), k, 'S-v1').erstatter = id(k, 'S-v2');
        delete svaret(radMed(r, k, 'S-v2'), k, 'S-v2').erstatter;
      },
      'revisjonen erstatter et svar som ikke står før den på samme krav',
    ],
    [
      'en aksept av et krav i stedet for et svar (KA-U1)',
      ['forlop_a'],
      (r, k) => (element(r, k, 'D6', 'utsagn').gjelder = id(k, 'K-v1')),
      'aksepten viser til et svar som ikke står før den',
    ],
    [
      'et trekk av en eldre kravversjon',
      ['krav_eo', vederlagIgjen, { handling: 'trekk', spor: 'vederlag', navn: 'D5' }],
      (r, k) => (element(r, k, 'D5', 'utsagn').gjelder = id(k, 'K-v1')),
      'trekket viser ikke til gjeldende kravversjon i sporet',
    ],

    [
      'beløpet viser til en kravpost som ikke står i kravet (OV-U23, KA-U57 (c))',
      ['forlop_a'],
      (r, k) => {
        // Oppgjørsformen og beløpet viser til samme kravpost, så bare
        // kontrollen mot kravet skiller saken fra kontrollsaken.
        const svar = svaret(radMed(r, k, 'S-v1'), k, 'S-v1');
        for (const p of svar.standpunkter as Data[])
          if (p.gjelder && (p.art === 'beloep' || p.art === 'oppgjoersform'))
            p.gjelder = 'finnes-ikke';
      },
      'svaret mangler standpunktet til oppgjørsformen eller beløpet',
    ],
    [
      'beløpet for kravposten er ført som posten etter § 34.1.3 annet ledd (OV-U23)',
      ['forlop_a'],
      (r, k) => {
        const svar = svaret(radMed(r, k, 'S-v1'), k, 'S-v1');
        const form = (svar.standpunkter as Data[]).find((p) => p.art === 'oppgjoersform')!;
        svar.standpunkter = (svar.standpunkter as Data[]).filter((p) => p !== form);
        const p = (svar.standpunkter as Data[]).find((s) => s.art === 'beloep' && s.gjelder)!;
        delete p.gjelder;
        p.saerskilt = 'produktivitet';
      },
      'saerskilt: ukjent felt',
    ],
    [
      'resultatet «tilbakeholdelse» i en lagret utregning er ikke tillatt (FM-50, MM-U2)',
      ['forlop_a'],
      (r, k) =>
        (svaret(radMed(r, k, 'S-f1'), k, 'S-f1').utregning = {
          frister: [{ resultat: 'tilbakeholdelse' }],
        }),
      'utregning: ukjent felt',
    ],
    [
      'to standpunkter med samme ID',
      ['forlop_a'],
      (r, k) => {
        const [v, f] = ['S-v1', 'S-f1'].map((n) => svaret(radMed(r, k, n), k, n));
        const dager = (f.standpunkter as Data[]).at(-1)!;
        const beloep = (v.standpunkter as Data[])[0];
        const virkning = (f.beslutningsgrunnlag as { virkninger: Data[] }).virkninger.at(-1)!;
        dager.id = virkning.standpunkt = beloep.id;
      },
      'to elementer i saken har samme ID',
    ],
  ])('er ikke forstått: %s', async (_hva, steg, endring, grunnen) => {
    const bane = minnebane();
    const k = await bygg(bane, steg as Parameters<typeof bygg>[1]);
    const rader = await bane.journal();
    if (!forstaatt(rader)) throw new Error('Forutsetning: kontrollsaken er ikke forstått');
    const endret = structuredClone(rader);
    endring(endret, k);
    expect(forstaatt(endret)).toBe(false);
    expect(grunner(endret)).toContainEqual(expect.stringContaining(grunnen));
  });

  it('en referanse til et svar i en annen sak gir en sak som ikke er forstått, uten innholdet fra den andre saken (7.1.4)', async () => {
    const a = await bygg(minnebane(), ['forlop_a']);
    const annet = id(a, 'S-v2');
    const baneB = minnebane();
    await bygg(baneB, ['krav_eo']);
    const journalB = await baneB.journal();
    const siste = journalB.at(-1)!;
    const aksept: Journalrad = {
      ...siste,
      event_type: 'dokument_registrert',
      event_id: randomUUID(),
      versjon: siste.versjon + 1,
      data: {
        utsagn: [
          {
            id: randomUUID(),
            art: 'aksept',
            gjelder: annet,
            regelversjon: GJELDENDE_REGLER.versjon,
          },
        ],
      },
    };
    if (!forstaatt(journalB)) throw new Error('Forutsetning: sak B er forstått uten raden');
    const u = utled(lesJournal([...journalB, aksept], KJERNE.leserformat), GJELDENDE_REGLER);
    expect(u.forstaatt).toBe(false);
    const vist = JSON.stringify([visning(u, GJELDENDE_REGLER), u.spor, u.svar]);
    expect(vist).not.toContain(annet);
    expect(vist).not.toMatch(/Godkjent med 70/);
  });
});

/**
 * Samspillsreviewet av #273: en rad fra en annen skriver kan ikke gjøre om det
 * kommandoene sperrer. Hver avvisning har kontrollsaken uten raden.
 */
describe('rader fra en annen skriver som strider mot en enighet, og «ingen krav»', () => {
  const godkjentForhold = [
    'krav_irreg',
    {
      handling: 'brev',
      navn: 'D4',
      svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true }],
    },
  ];
  /** En rad fra TE med utsagnene, etter journalen. */
  const fraTE = (journal: Journalrad[], utsagn: Data[]): Journalrad => {
    const siste = journal.at(-1)!;
    return {
      ...siste,
      event_id: randomUUID(),
      event_type: 'dokument_registrert',
      versjon: siste.versjon + 1,
      aktor_rolle: 'TE',
      data: { utsagn },
    };
  };
  const aksept = (k: Kjoering, svar: string) => ({
    id: randomUUID(),
    art: 'aksept',
    gjelder: k.navn.id(svar),
    regelversjon: GJELDENDE_REGLER.versjon,
  });
  const ingenKrav = (spor: string) => ({ id: randomUUID(), art: 'ingen_krav', spor });

  it('en aksept av et svar med sammenfall er ikke forstått, så godkjenningen forblir en endringsordre (GR-U8, GR-U12)', async () => {
    const bane = minnebane();
    const k = await bygg(bane, godkjentForhold);
    const journal = await bane.journal();
    const u = utled(lesJournal(journal, KJERNE.leserformat), GJELDENDE_REGLER);
    expect(u.endringsordre).not.toBeNull();
    expect(forstaatt([...journal, fraTE(journal, [aksept(k, 'S-g1')])])).toBe(false);
  });

  it('to aksepter av samme svar er ikke forstått (GR-U8); kontrollsak: én aksept', async () => {
    const bane = minnebane();
    const k = await bygg(bane, ['forlop_a']);
    const journal = await bane.journal();
    const en = fraTE(journal, [aksept(k, 'S-g1')]);
    expect(forstaatt([...journal, en])).toBe(true);
    expect(forstaatt([...journal, en, fraTE([en], [aksept(k, 'S-g1')])])).toBe(false);
  });

  it('«ingen krav» i en rad gjør saken ikke forstått, fordi det ikke er med i første versjon (OV-U7, OV-U99 punkt 2, MM-U2); kontrollsak: raden uten det', async () => {
    const bane = minnebane();
    await bygg(bane, ['godkjent_forhold']);
    const journal = await bane.journal();
    const varsel = { id: randomUUID(), art: 'varsel', hjemmel: '33.4' };
    expect(forstaatt([...journal, fraTE(journal, [varsel])]), 'kontrollsak').toBe(true);
    expect(forstaatt([...journal, fraTE(journal, [varsel, ingenKrav('vederlag')])])).toBe(false);
  });
});

/** HF-U1: en opplysning om dokumentet og en om varselet i det står ved siden av hverandre. */
describe('datoene for et registrert krav og varselet i det', () => {
  it('i et brev fra løsningen gjør datoen for varselet i samme brev saken ikke forstått, for varselet står i et eget registrert brev (VS-U34, C1 i #2056, #2070)', async () => {
    const bane = minnebane();
    await bygg(bane, ['godkjent_forhold']);
    const journal = await bane.journal();
    const siste = journal.at(-1)!;
    const varsel = randomUUID();
    const rad: Journalrad = {
      ...siste,
      event_id: randomUUID(),
      event_type: 'dokument_registrert',
      versjon: siste.versjon + 1,
      aktor_rolle: 'TE',
      data: {
        krav: [
          {
            id: randomUUID(),
            spor: 'frist',
            frister: [{ id: 'f1', navn: 'Sluttfristen', dager: 20 }],
          },
        ],
        utsagn: [{ id: varsel, art: 'varsel', hjemmel: '33.4' }],
        opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-09-02', gjelder: varsel }],
      },
    };
    expect(grunner([...journal, rad])).toContainEqual('$.opplysninger: ukjent felt');
  });
});

/** Bare TE krever, varsler, godtar og trekker, og bare BH svarer (code-review av #308). */
describe('en rad fra feil part er ikke forstått', () => {
  it.each([
    ['en aksept fra BH', 'D6', 'BH'],
    ['et svar fra TE', 'S-v2', 'TE'],
    ['et krav fra BH', 'K-v1', 'BH'],
  ] as const)('%s', async (_hva, navn, part) => {
    const bane = minnebane();
    const k = await bygg(bane, ['forlop_a']);
    const rader = await bane.journal();
    const endret = structuredClone(rader);
    const rad = radMed(endret, k, navn);
    if (rad.aktor_rolle === part)
      throw new Error(`Forutsetning: ${navn} er skrevet av den andre parten`);
    rad.aktor_rolle = part;
    expect(forstaatt(rader)).toBe(true);
    expect(forstaatt(endret)).toBe(false);
  });
});

/**
 * Svaret på forholdet fryses med kategorien det svarte på, også når saken
 * ikke er forstått (code-review av #308, MM-U9). GR-U12: om § 32.2 gjaldt, fryses også når brevet
 * ikke sier noe om varslingen.
 */
describe('svaret på forholdet fryses med kategorien', () => {
  async function frosset(prefiks: string, standpunkter: Data[], ukjentFoer = false): Promise<Data> {
    const bane = minnebane();
    const k = await bygg(bane, [prefiks]);
    const journal = await bane.journal();
    const siste = journal.at(-1)!;
    const foer = ukjentFoer
      ? [...journal, { ...siste, event_id: randomUUID(), event_type: 'frist_foresporsel_sendt' }]
      : journal;
    const svar: Data = {
      id: randomUUID(),
      spor: 'forhold',
      gjelder: k.navn.id('K-g1'),
      standpunkter,
    };
    const rad: Journalrad = {
      ...siste,
      event_id: randomUUID(),
      aktor_rolle: 'BH',
      data: { svar: [svar] },
    };
    frysBrev(rad, foer, KJERNE);
    return svar.beslutningsgrunnlag as Data;
  }
  const preklusjon = [
    { id: randomUUID(), art: 'rettidighet', gjelder: 'K', hjemmel: '32.2', i_tide: false },
    { id: randomUUID(), art: 'forhold', resultat: 'godkjent' },
  ];
  const art = (b: Data) => (b.virkninger as Data[]).map((p) => p.virkning);

  it.each([
    ['med en ukjent rad før svaret', true],
    ['kontrollsak: uten den ukjente raden', false],
  ])('%s', async (_hva, ukjent) => {
    const b = await frosset('krav_irreg', preklusjon, ukjent);
    expect(art(b)).toEqual([1, 2]);
    expect(b.sammenfall).toBe(false);
    expect(b.varslingsplikt).toBe(true);
  });

  it('en godkjenning som ikke sier noe om varslingen, fryser at § 32.2 gjaldt (GR-U12)', async () => {
    const b = await frosset('krav_irreg', [preklusjon[1]]);
    expect(b.sammenfall).toBe(true);
    expect(b.varslingsplikt).toBe(true);
  });

  it('kontrollsak: i underkategorien EO gjaldt ikke § 32.2 (GR-U11)', async () => {
    const b = await frosset('krav_eo', [preklusjon[1]]);
    expect(b.sammenfall).toBe(true);
    expect(b.varslingsplikt).toBe(false);
  });
});

describe('fristsvaret uten fremdriftshindring (§ 33.1; B-13, vedtaket 05.10, #211)', () => {
  const svar = (hindring: boolean) => ({
    handling: 'brev',
    svar: [
      {
        spor: 'frist',
        navn: 'S-f1',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring,
        dager: 20,
      },
    ],
  });

  it('avslår prinsipalt, med dagene som subsidiært standpunkt, og en aksept gir 0 dager', async () => {
    const k = await bygg(minnebane(), [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20 },
      svar(false),
    ]);
    const s = (await k.utledning()).svar[k.navn.id('S-f1')];
    expect((s.svar.utregning.frister as { resultat: string }[])[0]!.resultat).toBe('avslaatt');
    expect(s.virkninger?.map((p) => [p.art, p.virkning])).toEqual([
      ['rettidighet', 'uten_virkning'],
      ['hindring', 1],
      ['spesifisering', 'uten_virkning'],
      ['dager', 2],
    ]);
    expect(s.svar.beslutningsgrunnlag?.linje).toBe(
      'Byggherrens standpunkt: prinsipalt avslått: fremdriften er ikke hindret, eller hindringen skyldes ikke forholdet (punkt\u00a033.1), subsidiært godkjent med 20 dager for frist Sluttfristen.'
    );
    expect((await k.send({ handling: 'aksept', spor: 'frist' }))?.godtatt).toBe(true);
    expect((await k.utledning()).spor.frist.enighet?.grunnlag.utfall.frister?.[0]?.dager).toBe(0);
  });

  it('kontrollsak: med fremdriftshindring er de 20 dagene enighet ved sammenfall', async () => {
    const k = await bygg(minnebane(), [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20 },
      svar(true),
    ]);
    const u = await k.utledning();
    expect(u.spor.frist.enighet?.grunnlag.kilde).toBe('sammenfall');
    expect(u.spor.frist.enighet?.grunnlag.utfall.frister?.[0]?.dager).toBe(20);
  });
});

/**
 * HF-U1, MM-U2: et standpunkt etter § 34.1.2, § 34.2.2 eller § 33.6.1 som ikke viser til
 * det det gjelder, eller som ikke henger sammen, gjør saken ikke forstått. Hvert
 * tilfelle har en kontrollsak: den uendrede raden er forstått. Kilden er arbeidsvalgene
 * i #479 og VS-U4.
 */
/**
 * OV-U32: standpunktene i samme lag står under én etikett, også når de ikke står i lagenes
 * rekkefølge. Et ledd uten lag står med sporets første lag (OV-U33). Linjen for byggherrens
 * standpunkt ordner leddene med `iLagene`.
 */
describe('leddene ordnes etter laget (OV-U32, OV-U33)', () => {
  it('leddene i samme lag står samlet, og et ledd uten lag står med det første laget', () => {
    const ledd = [
      { t: 'a', lag: 2 },
      { t: 'b', lag: 1 },
      { t: 'c', lag: null },
      { t: 'd', lag: 2 },
      { t: 'e', lag: 1 },
    ];
    expect(iLagene(ledd, (l) => l.lag, 1).map((l) => l.t)).toEqual(['b', 'c', 'e', 'a', 'd']);
  });
});

/**
 * KA-U78 og OV-U32: dagene for hver frist i hvert lag. Varselet etter § 33.4 står før alle,
 * så at fremdriften ikke ble hindret, så dagene byggherren måtte forstå, og til sist dagene
 * byggherren godkjenner hvis spesifiseringen kom i tide. Lagene i utregningen er lagene i
 * beslutningsgrunnlaget.
 */
describe('lagene per frist i utregningen av fristen (KA-U78, OV-U32)', () => {
  const krav = {
    id: 'k',
    innhold: {
      frister: [
        { id: 'a', navn: 'Ferdigstillelse', dager: 20 },
        { id: 'b', navn: 'Delfrist', dager: 10 },
      ],
    },
  } as unknown as Krav;
  const frister = [
    { dager: 15, dager_maatte_forstaa: 5 },
    { dager: 10, dager_maatte_forstaa: 0 },
  ];
  const regnUt = (v: Record<string, unknown>) =>
    regnUtSvar('frist', v, { krav, paaberopelse: null }, GJELDENDE_REGLER);
  const lagene = (u: Record<string, unknown>) =>
    (u.frister as { lag: { lag: number; dager: number }[] }[]).map((r) =>
      r.lag.map((l) => l.dager)
    );

  // Et svar som verken er ja eller nei, gir ikke et standpunkt i lagene (Codex på #2275).
  it.each(['vilkar_oppfylt', 'frist_varsel_ok', 'spesifisert_krav_ok'])(
    'en vurdering i %s som verken er true eller false, avvises',
    (felt) => {
      const v = {
        frist_varsel_ok: true,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: true,
        frister: [{ dager: 15 }, { dager: 10 }],
        [felt]: 'nei',
      };
      expect(() => regnUt(v)).toThrow(`${felt}: er verken true eller false`);
    }
  );

  it('hindringen bestridt og spesifiseringen for sent gir 0 dager, dagene byggherren måtte forstå og de vurderte dagene', () => {
    const u = regnUt({
      frist_varsel_ok: true,
      vilkar_oppfylt: false,
      spesifisert_krav_ok: false,
      frister,
    });
    expect(lagene(u)).toEqual([
      [0, 5, 15],
      [0, 0, 10],
    ]);
    expect(u.frister).toMatchObject([
      {
        gjelder: 'a',
        resultat: 'avslaatt',
        godkjent_dager: 0,
        subsidiaert_resultat: 'delvis_godkjent',
        subsidiaert_godkjent_dager: 15,
      },
      {
        gjelder: 'b',
        resultat: 'avslaatt',
        godkjent_dager: 0,
        subsidiaert_resultat: 'godkjent',
        subsidiaert_godkjent_dager: 10,
      },
    ]);
  });

  it('varselet etter § 33.4 for sent står i laget før hindringen', () => {
    const u = regnUt({
      frist_varsel_ok: false,
      vilkar_oppfylt: false,
      spesifisert_krav_ok: false,
      frister,
    });
    expect(lagene(u)).toEqual([
      [0, 0, 5, 15],
      [0, 0, 0, 10],
    ]);
    const svar = {
      spor: 'frist' as const,
      standpunkter: [
        {
          id: 'r',
          art: 'rettidighet' as const,
          gjelder: 'v',
          hjemmel: '33.4' as const,
          iTide: false,
        },
        { id: 'h', art: 'hindring' as const, oppfylt: false },
        {
          id: 's',
          art: 'spesifisering' as const,
          gjelder: 'k',
          hjemmel: '33.6.1' as const,
          iTide: false,
        },
        {
          id: 'da',
          art: 'dager' as const,
          gjelder: 'a',
          resultat: 'delvis_godkjent' as const,
          vurdert: 15,
        },
        {
          id: 'db',
          art: 'dager' as const,
          gjelder: 'b',
          resultat: 'godkjent' as const,
          vurdert: 10,
        },
      ],
      utregning: u,
    };
    expect(virkninger(svar, null, GJELDENDE_REGLER, 0).map((v) => v.virkning)).toEqual([
      1, 2, 3, 4, 4,
    ]);
  });

  it('spesifiseringen for sent alene gir dagene byggherren måtte forstå prinsipalt (VS-U4)', () => {
    const u = regnUt({
      frist_varsel_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: false,
      frister,
    });
    expect(lagene(u)).toEqual([
      [5, 15],
      [0, 10],
    ]);
    expect(u.frister).toMatchObject([
      { resultat: 'delvis_godkjent', godkjent_dager: 5 },
      { resultat: 'avslaatt', godkjent_dager: 0, subsidiaert_resultat: 'godkjent' },
    ]);
  });

  it('kontrollsak: uten påberopelse har hver frist ett lag med de vurderte dagene, uten det subsidiære', () => {
    const u = regnUt({
      frist_varsel_ok: true,
      vilkar_oppfylt: true,
      spesifisert_krav_ok: true,
      frister: frister.map(({ dager }) => ({ dager })),
    });
    expect(lagene(u)).toEqual([[15], [10]]);
    for (const r of u.frister as Record<string, unknown>[])
      expect(r).not.toHaveProperty('subsidiaert_godkjent_dager');
  });
});

describe('byggherrens vurderinger etter § 34.1.2, § 34.2.2 og § 33.6.1 i en lagret rad', () => {
  const vederlagssak = async () => {
    const bane = minnebane();
    const k = await bygg(bane, [
      { handling: 'krav', spor: 'forhold', hovedkategori: 'svikt', underkategori: 'medvirkning' },
      { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' },
      { handling: 'krav', spor: 'vederlag', belop: 120000, navn: 'K-v2' },
      {
        handling: 'brev',
        svar: [
          { spor: 'forhold', resultat: 'godkjent' },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: false,
            metode_akseptert: false,
            oensket_metode: 'enhetspriser',
          },
        ],
      },
    ]);
    return { k, rader: await bane.journal() };
  };
  const fristsak = async () => {
    const bane = minnebane();
    const k = await bygg(bane, [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20 },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            spesifisering_i_tide: false,
            maatte_forstaa: 5,
            dager: 15,
            hindring: true,
          },
        ],
      },
    ]);
    return { k, rader: await bane.journal() };
  };
  const metodesak = async () => {
    const bane = minnebane();
    const k = await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
      { handling: 'krav', spor: 'vederlag', belop: 100000 },
      {
        handling: 'brev',
        svar: [
          { spor: 'forhold', resultat: 'godkjent', varslet_i_tide: true },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            metode_akseptert: false,
            oensket_metode: 'enhetspriser',
          },
        ],
      },
    ]);
    return { k, rader: await bane.journal() };
  };
  /** Et registrert brev kan ha en utregning som sier «godkjent» (MM-U17, MM-U50); sammenfallet leses av standpunktene. */
  const godkjentMedSammenfall = (s: Data) => {
    s.godkjenner_hele_kravet = true;
  };
  // FM-50. Alle dagene er gitt, men det står fremdeles en innsigelse etter punkt 33.6.1.
  const fristenGodkjentMedSammenfall = (s: Data) => {
    const d = standpunkt(s, 'dager');
    d.dager = 20;
    d.dager_maatte_forstaa = 20;
    s.godkjenner_hele_kravet = true;
  };
  const standpunkt = (svar: Data, art: string) => {
    const p = (svar.standpunkter as Data[]).find((x) => x.art === art);
    expect(p, `forutsetning: svaret har standpunktet ${art}`).toBeDefined();
    return p!;
  };

  it('serverens utregning gir dagene byggherren måtte forstå at TE hadde krav på, prinsipalt og de vurderte subsidiært (VS-U4, B-13)', async () => {
    const { k } = await fristsak();
    const s = (await k.utledning()).svar[k.navn.id('S-f1')];
    const krav = (await k.utledning()).spor.frist.gjeldendeKrav!;
    const fristId = (krav.innhold.frister as { id: string }[])[0]!.id;
    expect(s.svar.utregning).toEqual({
      frister: [
        {
          gjelder: fristId,
          innsigelser: [s.svar.standpunkter.find((p) => p.art === 'spesifisering')],
          resultat: 'delvis_godkjent',
          godkjent_dager: 5,
          subsidiaert_resultat: 'delvis_godkjent',
          subsidiaert_godkjent_dager: 15,
          lag: [
            { lag: 1, dager: 5 },
            { lag: 2, dager: 15 },
          ],
        },
      ],
    });
  });

  it.each([
    [
      'påberopelsen etter § 34.1.2 viser til kravversjonen svaret gjelder, ikke det første vederlagskravet',
      async () => {
        const { k, rader } = await vederlagssak();
        return {
          k,
          rader,
          endring: (s: Data) => (standpunkt(s, 'rettidighet').gjelder = k.navn.id('K-v2')),
        };
      },
      'S-v1',
      'påberopelsen etter § 34.1.2 viser til',
    ],
    [
      'tilbudet er ikke akseptert, men oppgjørsformen mangler',
      async () => {
        const { k, rader } = await vederlagssak();
        return {
          k,
          rader,
          endring: (s: Data) => delete standpunkt(s, 'oppgjoersform').godkjenner,
        };
      },
      'S-v1',
      'godkjenner: mangler',
    ],
    [
      'spesifiseringen viser til en annen kravversjon enn svaret',
      async () => {
        const { k, rader } = await fristsak();
        return {
          k,
          rader,
          endring: (s: Data) => (standpunkt(s, 'spesifisering').gjelder = k.navn.id('D-g')),
        };
      },
      'S-f1',
      'spesifiseringen viser ikke til kravet svaret gjelder',
    ],
    [
      'sammenfall med et tilbud byggherren ikke aksepterer (§ 34.2.2)',
      async () => ({ ...(await metodesak()), endring: godkjentMedSammenfall }),
      'S-v1',
      'vederlagssvarets godtakelse stemmer ikke med kravet og tidligere svar',
    ],
    [
      'sammenfall med en påberopelse etter § 33.6.1',
      async () => ({ ...(await fristsak()), endring: fristenGodkjentMedSammenfall }),
      'S-f1',
      'sammenfallet stemmer ikke med standpunktene i brevet',
    ],
    [
      'spesifiseringen er i tide, men har prinsipale dager',
      async () => {
        const { k, rader } = await fristsak();
        return { k, rader, endring: (s: Data) => (standpunkt(s, 'spesifisering').i_tide = true) };
      },
      'S-f1',
      'rekkefølgen i beslutningsgrunnlaget stemmer ikke med innsigelsene i fristsvaret',
    ],
  ] as [
    string,
    () => Promise<{ k: Kjoering; rader: Journalrad[]; endring: (s: Data) => void }>,
    string,
    string,
  ][])('er ikke forstått: %s', async (_n, lag, navn, grunn) => {
    const { k, rader, endring } = await lag();
    expect(forstaatt(rader), 'kontrollsak: den uendrede raden er forstått').toBe(true);
    const endret = structuredClone(rader);
    endring(svaret(radMed(endret, k, navn), k, navn));
    expect(forstaatt(endret)).toBe(false);
    expect(grunner(endret)).toEqual([expect.stringContaining(grunn)]);
  });
});

// Kommandoen avvises med VURDERING_UTENFOR_KJERNEN: se `avvisningen.test.ts`, som har kommandoene.
describe('en vurdering kjernen ikke har et standpunkt for, avvises', () => {
  it('en lagret rad med en slik vurdering leses som ikke forstått', async () => {
    const bane = minnebane();
    const k = await bygg(bane, [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20 },
      {
        handling: 'brev',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            spesifisering_i_tide: true,
            hindring: true,
          },
        ],
      },
    ]);
    const rader = await bane.journal();
    const endret = structuredClone(rader);
    svaret(radMed(endret, k, 'S-f1'), k, 'S-f1').foresporsel_svar_ok = false;
    expect(forstaatt(rader)).toBe(true);
    expect(forstaatt(endret)).toBe(false);
  });
});

describe('aksept av et forhold byggherren har avklart, avvises (GR-U8, GR-U9)', () => {
  const forhold = (resultat: string) => ({
    handling: 'brev',
    svar: [{ spor: 'forhold', resultat, varslet_i_tide: true }],
  });

  // To vedtak med hver sin begrunnelse og regelkode: partene er alt enige (GR-U8), og
  // frafall er ikke enighet (GR-U9).
  it.each([
    ['godkjent, som er enighet ved sammenfall (GR-U8, GR-U10)', 'godkjent', 'ENIGHET_I_SPORET'],
    ['frafalt (GR-U3, GR-U9)', 'paalegg_frafalt', 'FRAFALL_KAN_IKKE_GODTAS'],
  ])('%s', async (_hva, resultat, regel) => {
    const k = await bygg(minnebane(), ['krav_irreg', forhold(resultat)]);
    const u = await k.prov({ handling: 'aksept', spor: 'forhold' });
    expect(u.godtatt ? 'godtatt' : u.avvisning.regel).toBe(regel);
    expect(handlinger(await k.utledning(), 'TE')).not.toContain('godta:forhold');
  });

  it('kontrollsak: et avslag på forholdet kan godtas', async () => {
    const k = await bygg(minnebane(), ['krav_irreg', forhold('avslaatt')]);
    expect((await k.prov({ handling: 'aksept', spor: 'forhold' })).godtatt).toBe(true);
  });
});

describe('aksept uten gjeldende svar sier om det finnes et eldre svar (KA-U1, HF-U8)', () => {
  /** Byggherren godkjenner forholdet og reviderer til avslag; TE godtar svaret `velg` gir. */
  const aksept = async (velg: (tidligere: string) => string) => {
    const k = await bygg(minnebane(), [
      'krav_irreg',
      {
        handling: 'brev',
        svar: [{ spor: 'forhold', resultat: 'godkjent', varslet_i_tide: true }],
      },
      { handling: 'revisjon', spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true },
    ]);
    const tidligere = (await k.utledning()).spor.forhold.svar[0].id;
    const u = await k.prov({ handling: 'aksept', spor: 'forhold' }, (kommando) => {
      kommando.svar = velg(tidligere);
    });
    return u.godtatt ? 'godtatt' : u.avvisning;
  };
  const melding = async (steg: (string | Handling)[]) => {
    const k = await bygg(minnebane(), ['krav_irreg', ...steg]);
    const u = await k.prov({ handling: 'aksept', spor: 'forhold' });
    return u.godtatt ? 'godtatt' : u.avvisning;
  };

  it('uten svar i sporet nevnes ikke et eldre svar', async () => {
    const a = await melding([]);
    expect(a).toEqual({
      regel: 'IKKE_GJELDENDE_SVAR',
      melding: 'Byggherren har ikke svart på påberopelsen av forholdet.',
    });
  });

  it('etter en ny påberopelsesversjon sier meldingen at et svar som ikke avslår forholdet, er eldre, ikke avslått eller falt bort', async () => {
    const a = await melding([
      {
        handling: 'brev',
        svar: [{ spor: 'forhold', resultat: 'godkjent', varslet_i_tide: false }],
      },
      { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring' },
    ]);
    expect(a).toMatchObject({
      regel: 'IKKE_GJELDENDE_SVAR',
      melding: `Byggherren har ikke svart på den gjeldende påberopelsen. ${ELDRE_SVAR('forhold')}`,
    });
  });

  it('en aksept av det reviderte svaret sier at det ikke er avslått eller falt bort', async () => {
    const a = await aksept((tidligere) => tidligere);
    expect(a).toEqual({ regel: 'IKKE_GJELDENDE_SVAR', melding: ELDRE_SVAR('forhold') });
    expect(a).toMatchObject({
      melding: expect.stringMatching(
        /^Aksepten må gjelde byggherrens siste svar på påberopelsen\..*svaret er ikke avslått eller falt bort/
      ),
    });
  });

  it('en aksept av et svar som ikke finnes i sporet, nevner ikke et eldre svar', async () => {
    expect(await aksept(() => 'finnes-ikke')).toEqual({
      regel: 'IKKE_GJELDENDE_SVAR',
      melding: 'Aksepten gjelder ikke et svar byggherren har sendt på påberopelsen.',
    });
  });
});

/**
 * GR-U18: frafall etter § 32.3 c er tillatt der pålegget er byggherrens eget, ikke der
 * endringen kommer av offentlig myndighet eller gebyr. Frafall kan ikke kombineres med at
 * forholdet er varslet for sent (#235).
 */
describe('frafall etter § 32.3 c der pålegget er byggherrens eget (GR-U18)', () => {
  async function frafall(underkategori: string, varsletITide: boolean) {
    const k = await bygg(minnebane(), [
      { handling: 'krav', spor: 'forhold', underkategori, navn: 'K-g1' },
    ]);
    return k.prov({
      handling: 'brev',
      svar: [{ spor: 'forhold', resultat: 'paalegg_frafalt', varslet_i_tide: varsletITide }],
    });
  }

  it.each(['samordning', 'svar_paa_varsel', 'irregulaer_endring', 'valg_av_loesning'])(
    'frafall godtas i %s',
    async (underkategori) => {
      expect((await frafall(underkategori, true)).godtatt).toBe(true);
    }
  );

  it.each(['gebyrer_og_avgifter', 'lovendring_gjenstand', 'lovendring_prosess'])(
    'frafall avvises i %s, som ikke er byggherrens eget pålegg',
    async (underkategori) => {
      const u = await frafall(underkategori, true);
      expect(u.godtatt ? 'godtatt' : u.avvisning.melding).toContain(
        'kan ikke velges i denne kategorien'
      );
    }
  );
});

/**
 * OV-U150 punkt 1 og rad KA-20: byggherren har påberopt at varselet kom for sent, og TE legger deretter
 * til et dokument med et eldre varsel. Svaret står med virkningen det hadde, og TE kan godta det.
 */
describe('et svar står når TE legger til et dokument med et varsel etter det (OV-U150 punkt 1, KA-20)', () => {
  async function medPreklusjon() {
    const k = await bygg(minnebane(), [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20 },
      {
        handling: 'brev',
        svar: [{ spor: 'frist', varsel_i_tide: false, spesifisering_i_tide: true, hindring: true }],
      },
      { handling: 'varsel', spor: 'frist', sendt: '2026-09-02' },
    ]);
    const u = await k.utledning();
    const svar = u.svar[u.spor.frist.gjeldendeSvar!.id];
    if (svar.virkninger?.find((p) => p.art === 'rettidighet')?.virkning !== 1)
      throw new Error('Forutsetning: brevet påberoper preklusjon');
    return { k, u };
  }

  it('godtar aksepten med preklusjonen slik brevet uttrykte den', async () => {
    const { k, u } = await medPreklusjon();
    expect(handlinger(u, 'TE')).toContain('godta:frist');
    expect(handlinger(u, 'BH')).toContain('revidere:frist');
    const aksept = await k.prov({ handling: 'aksept', spor: 'frist' });
    expect(aksept.godtatt).toBe(true);
  });
});

/**
 * KK-07, VS-U20, OV-U5 og HF-U1: påberopelsen etter § 33.4 gjelder varselet, ikke
 * kravversjonen svaret gjelder. Uten et eget varsel er det det første fristkravet.
 */
describe('påberopelsen etter § 33.4 gjelder varselet (VS-U20, OV-U5, KK-07)', () => {
  async function toKravversjoner(medVarsel: boolean) {
    const bane = minnebane();
    const k = await bygg(bane, [
      'godkjent_forhold',
      ...(medVarsel ? [{ handling: 'varsel', spor: 'frist', navn: 'D-varsel' }] : []),
      { handling: 'krav', spor: 'frist', dager: 20, navn: 'K-f1' },
      {
        handling: 'brev',
        svar: [{ spor: 'frist', varsel_i_tide: false, spesifisering_i_tide: true, hindring: true }],
      },
      { handling: 'krav', spor: 'frist', dager: 25, navn: 'K-f2' },
      {
        handling: 'brev',
        navn: 'D-svar',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f2',
            varsel_i_tide: false,
            spesifisering_i_tide: true,
            hindring: true,
          },
        ],
      },
    ]);
    const rader = await bane.journal();
    const u = await k.utledning();
    if (u.spor.frist.gjeldendeKrav?.id !== k.navn.id('K-f2'))
      throw new Error('Forutsetning: svaret gjelder den andre kravversjonen');
    const rettidighet = u.svar[k.navn.id('S-f2')].svar.standpunkter.find(
      (p) => p.art === 'rettidighet'
    );
    return { k, rader, rettidighet };
  }

  it('uten et eget varsel gjelder den det første fristkravet, ikke kravversjonen svaret gjelder', async () => {
    const { k, rettidighet } = await toKravversjoner(false);
    expect(rettidighet).toMatchObject({ hjemmel: '33.4', gjelder: k.navn.id('K-f1') });
  });

  it('brevet sier at varselet er det første fristkravet, i brevet det står i (AV-07)', async () => {
    const { k, rader } = await toKravversjoner(false);
    const brevtekst = radMed(rader, k, 'D-svar').data.brevtekst as {
      gjelder: string;
      punkt?: string;
      laast: string;
    }[];
    // LV-U72: punktet om varselet etter § 33.4 i svaret.
    const avsnitt = brevtekst.find((a) => a.gjelder === k.navn.id('S-f2') && a.punkt === '33.4')!;
    const foerste = radMed(rader, k, 'K-f1').data.brevnummer;
    if (foerste === radMed(rader, k, 'K-f2').data.brevnummer)
      throw new Error('Forutsetning: kravversjonene står i hvert sitt brev');
    expect(avsnitt.laast).toContain(`at varselet i brev ${foerste} av`);
  });

  it('kontrollsak: med et varsel sendt før kravet gjelder den varselet', async () => {
    const { k, rettidighet } = await toKravversjoner(true);
    expect(rettidighet?.gjelder).toBe(k.navn.id('D-varsel#varsel'));
  });

  it('en påberopelse som viser til kravversjonen svaret gjelder, gjør saken ikke forstått', async () => {
    const { k, rader } = await toKravversjoner(false);
    if (!forstaatt(rader)) throw new Error('Forutsetning: kontrollsaken er forstått');
    const endret = structuredClone(rader);
    const s = svaret(radMed(endret, k, 'S-f2'), k, 'S-f2');
    const p = (s.standpunkter as Data[]).find((x) => x.art === 'rettidighet')!;
    p.gjelder = k.navn.id('K-f2');
    expect(forstaatt(endret)).toBe(false);
  });
});

describe('visningen sammenlikner bare standpunkter med virkning (MM-U9)', () => {
  const p = (
    standpunkt: string,
    virkning: Standpunktsvirkning['virkning']
  ): Standpunktsvirkning => ({
    standpunkt,
    art: 'rettidighet',
    virkning,
  });

  it('et standpunkt uten virkning som mangler på den ene siden, er ikke et avvik', () => {
    expect(ulikeVirkninger([p('a', 'uten_virkning'), p('b', 1)], [p('b', 1)])).toBe(false);
  });

  it('kontrollsak: en annen virkning er et avvik', () => {
    expect(ulikeVirkninger([p('a', 1), p('b', 2)], [p('a', 'uten_virkning'), p('b', 1)])).toBe(
      true
    );
  });
});

describe('§ 34.1.2 leses av regelsettet i standpunktet og i utregningen (#490)', () => {
  // Et regelsett der varslingsplikten i § 34.1.2 også gjelder en endring. Standpunktet og
  // utregningen skal da si det samme: preklusjon prinsipalt og beløpet subsidiært (VS-U3, B-13).
  const regler: Regelsett = { ...GJELDENDE_REGLER, gjelderVarslingspliktenForVederlag: () => true };
  const paaberopelse = {
    innhold: { hovedkategori: 'endring', underkategori: 'eo' },
  } as unknown as Krav;
  const krav = {
    innhold: {
      kravposter: [
        { id: 'p1', betegnelse: 'P1', beskrivelse: 'P1', oppgjoersform: 'tilbud', beloep: 100000 },
      ],
    },
  } as unknown as Krav;
  const vurderinger = {
    kravposter: [
      { gjelder: 'p1', vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true },
    ],
    hovedkrav_varslet_i_tide: false,
  };

  it('et regelsett der § 34.1.2 gjelder en endring, gir preklusjon både i virkningen og i utregningen', () => {
    const utregning = regnUtSvar('vederlag', vurderinger, { krav, paaberopelse }, regler);
    expect(utregning).toEqual({
      resultat: 'avslaatt',
      godkjent_beloep: 0,
      subsidiaert_resultat: 'godkjent',
      subsidiaert_godkjent_beloep: 100000,
      poster: [
        {
          gjelder: kravposterI(krav)[0].id,
          ledd: [
            { foererFram: ['34.1.2'], foererIkkeFram: [], oppgjoer: { form: 'tapt' } },
            { foererFram: [], foererIkkeFram: ['34.1.2'], beloep: 100000 },
          ],
        },
      ],
    });
    const svar = {
      spor: 'vederlag' as const,
      standpunkter: [
        {
          id: 'r',
          art: 'rettidighet' as const,
          gjelder: 'k',
          hjemmel: '34.1.2' as const,
          iTide: false,
        },
        {
          id: 'b',
          art: 'beloep' as const,
          gjelder: kravposterI(krav)[0].id,
          resultat: 'godkjent' as const,
          godkjent: 100000,
        },
      ],
      utregning,
    };
    expect(standpunkteneMedVilkaar(svar).map((p) => p.foran.map((i) => i.vilkaar))).toEqual([
      [],
      ['34.1.2'],
    ]);
  });

  it('kontrollsak: med gjeldende regler kan BH gjøre innsigelsen etter § 34.1.2 også ved endring (VS-U167)', () => {
    expect(
      regnUtSvar('vederlag', vurderinger, { krav, paaberopelse }, GJELDENDE_REGLER)
    ).toMatchObject({
      resultat: 'avslaatt',
      godkjent_beloep: 0,
      subsidiaert_godkjent_beloep: 100000,
    });
  });
});

/**
 * #877 p30: kontrollen av kommandoen avviser et svar eller en revisjon som viser til noe
 * annet enn det som gjelder nå, eller som har et annet resultat enn serveren regner ut
 * (`kommandoer/nyttelast.ts`, `kommandoer/forutsetninger.ts`). Ingen vedtak eller rad
 * sier avvisningene (`koder_uten_rad` i `regler.json`), så testene fastholder dagens atferd.
 */
describe('kontrollen av referansene og resultatet i svaret', () => {
  const brevPaaberopelse = (resultat: string, navn: string) => ({
    handling: 'brev',
    svar: [{ spor: 'forhold', resultat, varslet_i_tide: true, navn }],
  });

  /** Regelen kjernen avviser kommandoen med, eller «godtatt», gjennom `prov` i kjøreren. */
  async function skrivMed(k: Kjoering, h: Handling, endre: (kommando: Data) => void) {
    const u = await k.prov(h, endre);
    return u.godtatt ? 'godtatt' : u.avvisning.regel;
  }

  const uendret = () => {};

  it('FEIL_KRAVREFERANSE: et svar på forholdet som viser til vederlagskravet, avvises', async () => {
    const k = await bygg(minnebane(), ['krav_irreg']);
    const h = brevPaaberopelse('godkjent', 'S-g1');
    expect(await skrivMed(k, h, uendret), 'kontrollsak').toBe('godtatt');
    const tilVederlaget = (kommando: Data) => {
      (kommando.svar as Data[])[0].gjelder = k.navn.id('K-v1');
    };
    expect(await skrivMed(k, h, tilVederlaget)).toBe('FEIL_KRAVREFERANSE');
  });

  it('ANNET_RESULTAT: et svar på vederlaget med et annet godkjent beløp enn serveren regner ut, avvises', async () => {
    const k = await bygg(minnebane(), ['krav_irreg']);
    const h = {
      handling: 'brev',
      svar: [{ spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 60000 }],
    };
    expect(await skrivMed(k, h, uendret), 'kontrollsak').toBe('godtatt');
    const annetBeloep = (kommando: Data) => {
      const resultat = (kommando.svar as Data[])[0].resultat as Data;
      resultat.godkjent_beloep = 70000;
    };
    expect(await skrivMed(k, h, annetBeloep)).toBe('ANNET_RESULTAT');
  });

  it('ANNET_RESULTAT: et svar på fristen der klienten har en tom rad i stedet for dagene, avvises (B-13)', async () => {
    const k = await bygg(minnebane(), [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20 },
    ]);
    const h = {
      handling: 'brev',
      svar: [{ spor: 'frist', varsel_i_tide: true, spesifisering_i_tide: true, hindring: true }],
    };
    expect(await skrivMed(k, h, uendret), 'kontrollsak').toBe('godtatt');
    const tomRad = (kommando: Data) => {
      const resultat = (kommando.svar as Data[])[0].resultat as Data;
      resultat.frister = [null];
    };
    expect(await skrivMed(k, h, tomRad)).toBe('ANNET_RESULTAT');
  });

  it('FEIL_SVARREFERANSE: en revisjon av et svar som allerede er revidert, avvises', async () => {
    const k = await bygg(minnebane(), [
      'krav_irreg',
      brevPaaberopelse('avslaatt', 'S-g1'),
      { handling: 'revisjon', spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true },
    ]);
    const h = {
      handling: 'revisjon',
      spor: 'forhold',
      resultat: 'godkjent',
      varslet_i_tide: true,
    };
    expect(await skrivMed(k, h, uendret), 'kontrollsak: revisjonen av gjeldende svar').toBe(
      'godtatt'
    );
    expect(await skrivMed(k, { ...h, erstatter: 'S-g1' }, uendret)).toBe('FEIL_SVARREFERANSE');
  });

  it('INGEN_SVAR: en revisjon før byggherren har svart på forholdet, avvises', async () => {
    const h = {
      handling: 'revisjon',
      spor: 'forhold',
      resultat: 'godkjent',
      varslet_i_tide: true,
    };
    const svart = await bygg(minnebane(), ['krav_irreg', brevPaaberopelse('avslaatt', 'S-g1')]);
    expect(await skrivMed(svart, h, uendret), 'kontrollsak: etter svaret').toBe('godtatt');
    const usvart = await bygg(minnebane(), ['krav_irreg']);
    expect(await skrivMed(usvart, h, uendret)).toBe('INGEN_SVAR');
  });
});

/**
 * #927: kjøreren leser et svar i journalen bare når brevet er registrert, der svaret er
 * dokumentasjon uten virkning (OV-U4). Et svar sendt fra appen leses i utledningen, så et
 * som mister virkningen, gjør kontrollen av `svar.*` rød.
 */
describe('kjøreren: svaret den leser for `svar.*` og `standpunkt.*`, og parten i en rad', () => {
  it('et svar sendt fra appen som ikke står i utledningen, finnes ikke', async () => {
    const k = await bygg(minnebane(), [
      'krav_irreg',
      {
        handling: 'brev',
        svar: [{ spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true, navn: 'S-g1' }],
      },
    ]);
    const u = await k.utledning();
    expect(les('svar.S-g1.gjelder', u, k), 'kontrollsak').toBe(k.navn.id('K-g1'));
    expect(() => les('svar.S-g1.gjelder', { ...u, svar: {} }, k)).toThrow(Forutsetning);
  });

  it.each<[string, Data]>([
    ['uten part', {}],
    ['med en feilstavet part', { part: 'Bh' }],
  ])('en rad %s avvises av kjøreren, ikke stemplet som byggherrens (#927)', async (_, part) => {
    const svaret: Handling = {
      handling: 'rad',
      spor: 'forhold',
      navn: 'S-g1',
      dokument: 'D4',
      gjelder: 'K-g1',
      resultat: 'godkjent',
      sendt: '2026-09-30',
    };
    const kontroll = await bygg(minnebane(), ['krav_irreg']);
    expect((await kontroll.send({ ...svaret, part: 'BH' }))?.godtatt, 'kontrollsak').toBe(true);
    const k = await bygg(minnebane(), ['krav_irreg']);
    await expect(k.send({ ...svaret, ...part })).rejects.toThrow(Forutsetning);
  });
});

describe('et brev sendt utenfor appen registreres som dokumentasjon (OV-U4, OV-U16)', () => {
  const brevet = '00000000-0000-4000-8000-000000001045';
  const punkt = (avsender: Part, spor?: Spor): Data => ({
    avsender,
    art: 'annet',
    ...(spor ? { spor } : {}),
  });
  const registrering = (ekstra: Data = {}): Data => ({
    type: 'registrert_brev',
    ...SOM_BREV,
    innhold: [punkt('TE', 'frist')],
    sendt: '2026-10-20',
    beskrivelse: 'Forespørsel etter § 33.6.2',
    dokumentasjon: [brevet],
    ...ekstra,
  });
  const kontekst = (part: Part, dag = '2026-10-21'): Kontekst => ({
    sakId: 'SAK-1045',
    aktoerId: part.toLowerCase(),
    part,
    teamId: null,
    sakskode: { kode: 'koe' as const, loepenummer: 17 },
    kontraktsforkortelse: 'K201',
    kontraktsfrister: [],
    tidspunkt: () => new Date(`${dag}T10:00:00Z`),
    nyId: randomUUID,
  });
  const prov = (journal: Journalrad[], kommando: Data, part: Part = 'TE', dag?: string) =>
    vurder(kommando, kontekst(part, dag), journal, KJERNE, mellomlager(kommando));
  const godtatt = (journal: Journalrad[], kommando: Data, part: Part = 'TE') => {
    const u = prov(journal, kommando, part);
    if (!u.godtatt)
      throw new Error(`Forutsetning: avvist: ${u.avvisning.regel}: ${u.avvisning.melding}`);
    return u.hendelser[0];
  };
  /** En rad uten format, som Python skrev (B-17): saken er ikke forstått (MM-U2). */
  const utenFormat = (journal: Journalrad[]): Journalrad => ({
    ...structuredClone(journal.at(-1)!),
    event_id: randomUUID(),
    versjon: journal.at(-1)!.versjon + 1,
    format: null,
  });

  it.each<[string, Data]>([
    ['uten vedlegg', { dokumentasjon: undefined }],
    ['med en beskrivelse uten tegn', { beskrivelse: '  ' }],
    ['med brevtekst fra appen (MM-U17, MM-U50)', { brevtekst: ['Brevet'] }],
    ['med en dato som ikke er en dato', { sendt: '2026-10-32' }],
  ])('avviser formen %s', (_, ekstra) => {
    expect(formfeil(registrering({}))).toEqual([]);
    expect(formfeil(JSON.parse(JSON.stringify(registrering(ekstra))))).not.toEqual([]);
  });

  it('godtar et brev uten spor, som da hører til saken (OV-U16)', () => {
    expect(formfeil(JSON.parse(JSON.stringify(registrering({ innhold: [punkt('TE')] }))))).toEqual(
      []
    );
  });

  it.each<Part>(['TE', 'BH'])(
    'brevet fra %s lagres med beskrivelsen, sporene, datoen og vedlegget, uten brevtekst, og endrer ingenting i utledningen (OV-U4)',
    async (part) => {
      const bane = minnebane();
      await bygg(bane, ['krav_irreg']);
      const journal = await bane.journal();
      const rad = godtatt(journal, registrering({ innhold: [punkt(part, 'frist')] }), part);
      expect(rad.aktor_rolle).toBe(part);
      expect(rad.data).toEqual({
        ...SOM_BREV,
        beskrivelse: 'Forespørsel etter § 33.6.2',
        innhold: [{ id: expect.any(String), ...punkt(part, 'frist') }],
        sendt: '2026-10-20',
        dokumentasjon: [
          { vedlegg_id: brevet, filnavn: `${brevet}.pdf`, innhold_sha256: innholdssummen(brevet) },
        ],
      });
      const [lest] = lesJournal([rad], KJERNE.leserformat);
      if (lest.art !== 'lagt_til') throw new Error(`Forutsetning: raden er ${lest.art}`);
      expect(lest.lagtTil.beskrivelse).toBe('Forespørsel etter § 33.6.2');
      expect(lest.lagtTil.innhold.map((x) => x.spor)).toEqual(['frist']);
      const foer = utled(lesJournal(journal, KJERNE.leserformat), GJELDENDE_REGLER);
      const etter = utled(lesJournal([...journal, rad], KJERNE.leserformat), GJELDENDE_REGLER);
      expect(etter.forstaatt).toBe(true);
      expect(etter.spor).toEqual(foer.spor);
      expect(handlinger(etter, 'TE')).toEqual(handlinger(foer, 'TE'));
      expect(handlinger(etter, 'BH')).toEqual(handlinger(foer, 'BH'));
    }
  );

  it.each<[string, (string | Handling)[], boolean]>([
    ['når påberopelsen er trukket', ['krav_irreg', { handling: 'trekk', spor: 'forhold' }], false],
    ['når saken ikke er forstått (MM-U2)', ['krav_irreg'], true],
  ])('registreringen godtas %s, og et krav avvises (OV-U4)', async (_, steg, uforstaatt) => {
    const bane = minnebane();
    await bygg(bane, steg);
    let journal = await bane.journal();
    if (uforstaatt) journal = [...journal, utenFormat(journal)];
    expect(forstaatt(journal)).toBe(!uforstaatt);
    const trekk = prov(journal, { type: 'trekk', spor: 'frist' });
    expect(trekk.godtatt ? null : trekk.avvisning.regel, 'kontrollsak: trekket avvises').toBe(
      uforstaatt ? 'SAK_IKKE_FORSTAATT' : 'SAK_AVSLUTTET'
    );
    const registrert = prov(journal, registrering());
    expect(registrert.godtatt ? null : registrert.avvisning.regel).toBeNull();
    if (!registrert.godtatt) return;
    const rad = registrert.hendelser[0];
    expect(
      handlinger(utled(lesJournal(journal, KJERNE.leserformat), GJELDENDE_REGLER), 'TE')
    ).toContain('registrere_brev');
    expect(grunner([...journal, rad]).length).toBe(grunner(journal).length);
  });

  it('avviser en dato etter dagen brevet registreres, og godtar samme dag', async () => {
    const bane = minnebane();
    await bygg(bane, ['krav_irreg']);
    const journal = await bane.journal();
    const etter = prov(journal, registrering({ sendt: '2026-10-22' }), 'TE', '2026-10-21');
    expect(etter.godtatt ? null : etter.avvisning.regel).toBe('DATO_ETTER_BREVET');
    expect(prov(journal, registrering({ sendt: '2026-10-21' }), 'TE', '2026-10-21').godtatt).toBe(
      true
    );
  });

  it.each<[string, (data: Data) => void, string]>([
    [
      'med et utsagn, som bare et brev fra løsningen har (OV-U150 punkt 1)',
      (d) => (d.utsagn = [{ id: randomUUID(), art: 'varsel', hjemmel: '34.1.2' }]),
      '$.utsagn: ukjent felt',
    ],
    ['uten datoen det ble sendt', (d) => delete d.sendt, '$.sendt: mangler'],
    ['uten vedlegg', (d) => delete d.dokumentasjon, '$.dokumentasjon: mangler'],
    ['uten en beskrivelse', (d) => delete d.beskrivelse, '$.beskrivelse: mangler'],
    [
      'med brevtekst (MM-U17, MM-U50)',
      (d) => (d.brevtekst = [{ gjelder: randomUUID(), laast: 'x' }]),
      '$.brevtekst: ukjent felt',
    ],
  ])('leseren forstår ikke et brev registrert som dokumentasjon %s', async (_, endre, grunn) => {
    const bane = minnebane();
    await bygg(bane, ['krav_irreg']);
    const journal = await bane.journal();
    const rad = godtatt(journal, registrering());
    expect(grunner([...journal, rad]), 'kontrollsak: raden slik kjernen skrev den').toEqual([]);
    const endret = structuredClone(rad);
    endre(endret.data);
    expect(grunner([...journal, endret])).toEqual([expect.stringContaining(grunn)]);
  });
});

/**
 * En registrering av et brev som dokumentasjon rettes av samme side (OV-U17), også når
 * brevet står i feil sak (OV-U18). Visningen viser brevene ved kravet (OV-U20)
 * og merknaden for saken (OV-U19).
 */
describe('rettingen og visningen av et registrert brev (OV-U17, OV-U18, #1045)', () => {
  const punkt = (avsender: Part, spor?: Spor): Data => ({
    avsender,
    art: 'annet',
    ...(spor ? { spor } : {}),
  });
  const totalentreprenoerens = { innhold: [punkt('TE', 'forhold')] };
  const brevet = '00000000-0000-4000-8000-000000001045';
  const registrering = (ekstra: Data = {}): Data =>
    JSON.parse(
      JSON.stringify({
        type: 'registrert_brev',
        ...SOM_BREV,
        innhold: [punkt('BH', 'forhold')],
        sendt: '2026-10-20',
        beskrivelse: 'Svar på varselet',
        dokumentasjon: [brevet],
        ...ekstra,
      })
    ) as Data;
  const kontekst = (part: Part): Kontekst => ({
    sakId: 'SAK-1045',
    aktoerId: part.toLowerCase(),
    part,
    teamId: null,
    sakskode: { kode: 'koe' as const, loepenummer: 17 },
    kontraktsforkortelse: 'K201',
    kontraktsfrister: [],
    tidspunkt: () => new Date('2026-10-21T10:00:00Z'),
    nyId: randomUUID,
  });
  const prov = (journal: Journalrad[], kommando: Data, part: Part) => {
    try {
      return vurder(kommando, kontekst(part), journal, KJERNE, mellomlager(kommando));
    } catch (feil) {
      // 7.1.2 i designnotatet: kjernen skal forstå det den selv skriver.
      if (feil instanceof Skrivefeil) throw new AssertionError({ message: feil.message });
      throw feil;
    }
  };
  const regel = (journal: Journalrad[], kommando: Data, part: Part) => {
    const u = prov(journal, kommando, part);
    return u.godtatt ? 'godtatt' : u.avvisning.regel;
  };
  const godtatt = (journal: Journalrad[], kommando: Data, part: Part) => {
    const u = prov(journal, kommando, part);
    if (!u.godtatt)
      throw new Error(`Forutsetning: avvist: ${u.avvisning.regel}: ${u.avvisning.melding}`);
    journal.push(u.hendelser[0]);
    return u.hendelser[0];
  };
  const utledet = (journal: Journalrad[]) =>
    utled(lesJournal(journal, KJERNE.leserformat), GJELDENDE_REGLER);
  const vist = (journal: Journalrad[]) => visning(utledet(journal), GJELDENDE_REGLER);
  const vedKravet = (journal: Journalrad[], spor: Spor) =>
    vist(journal).spor[spor].dokumenter.map((b) => b.id);
  /** Påberopelsen venter på svar, og BH har registrert ett brev. */
  async function medBrevFraBH() {
    const bane = minnebane();
    await bygg(bane, ['krav_irreg']);
    const journal = await bane.journal();
    const rad = godtatt(journal, registrering(), 'BH');
    return { journal, rad };
  }

  it('OV-U17: rettingen er en ny registrering med henvisning, og originalen står som rettet', async () => {
    const { journal, rad } = await medBrevFraBH();
    const retting = godtatt(
      journal,
      registrering({ sendt: '2026-10-19', retter: rad.event_id }),
      'BH'
    );
    expect(retting.data).toMatchObject({ retter: rad.event_id, beskrivelse: 'Svar på varselet' });
    const u = utledet(journal);
    expect(u.forstaatt).toBe(true);
    expect(u.dokumentene.map((b) => [b.id, b.sendt, b.rettetAv])).toEqual([
      [rad.event_id, '2026-10-20', retting.event_id],
      [retting.event_id, '2026-10-19', null],
    ]);
    expect(vedKravet(journal, 'forhold')).toEqual([retting.event_id]);
  });

  it('OV-U17: bare samme side retter; kontrollsak: BH retter sin egen', async () => {
    const { journal, rad } = await medBrevFraBH();
    expect(regel(journal, registrering({ retter: rad.event_id }), 'TE')).toBe('FEIL_PART');
    // Meldingen sier hvem registreringen er fra, med partene skrevet fullt ut (språkfila, #1953).
    expect(prov(journal, registrering({ retter: rad.event_id }), 'TE')).toMatchObject({
      avvisning: {
        melding: 'Dokumentet er lagt til av byggherren, og bare byggherren kan rette det.',
      },
    });
    expect(regel(journal, { type: 'ikke_i_saken', retter: rad.event_id }, 'TE')).toBe('FEIL_PART');
    expect(regel(journal, registrering({ retter: rad.event_id }), 'BH')).toBe('godtatt');
  });

  it('OV-U17: en retting må gjelde et brev registrert som dokumentasjon i saken', async () => {
    const { journal } = await medBrevFraBH();
    const kravet = journal.find((r) => Array.isArray(r.data.krav))!.event_id;
    for (const retter of [kravet, randomUUID()])
      expect(regel(journal, registrering({ retter }), 'TE')).toBe('RETTER_IKKE_EN_REGISTRERING');
  });

  it('en rettet registrering rettes ikke igjen; kontrollsak: den siste i kjeden rettes', async () => {
    const { journal, rad } = await medBrevFraBH();
    const retting = godtatt(journal, registrering({ retter: rad.event_id }), 'BH');
    expect(regel(journal, registrering({ retter: rad.event_id }), 'BH')).toBe(
      'REGISTRERINGEN_ER_RETTET'
    );
    expect(regel(journal, registrering({ retter: retting.event_id }), 'BH')).toBe('godtatt');
  });

  it('OV-U18: etter en retting om feil sak viser avvisningen til en ny registrering, ikke til rettingen', async () => {
    const { journal, rad } = await medBrevFraBH();
    godtatt(journal, { type: 'ikke_i_saken', retter: rad.event_id }, 'BH');
    const u = prov(journal, registrering({ retter: rad.event_id }), 'BH');
    expect(u.godtatt ? null : u.avvisning.melding).toMatch(/legges det til på nytt/);
    expect(regel(journal, registrering(), 'BH'), 'kontrollsak: en ny registrering').toBe('godtatt');
  });

  it('OV-U18: brevet i feil sak rettes bort, og visningen viser det ikke lenger ved kravet', async () => {
    const { journal, rad } = await medBrevFraBH();
    const foer = vist(journal);
    expect(
      foer.spor.forhold.dokumenter.map((b) => b.id),
      'kontrollsak'
    ).toEqual([rad.event_id]);
    const retting = godtatt(journal, { type: 'ikke_i_saken', retter: rad.event_id }, 'BH');
    expect(retting.data).toEqual({ retter: rad.event_id, ikke_i_saken: true });
    const etter = vist(journal);
    expect(etter.spor.forhold.dokumenter).toEqual([]);
    expect(utledet(journal).dokumentene.map((b) => b.rettetAv)).toEqual([retting.event_id]);
  });

  it('OV-U4, OV-U18: rettingen godtas i en sak som ikke er forstått, og brevet vises med datoen', async () => {
    const { journal, rad } = await medBrevFraBH();
    journal.push({
      ...structuredClone(journal.at(-1)!),
      event_id: randomUUID(),
      versjon: journal.at(-1)!.versjon + 1,
      format: null,
    });
    expect(forstaatt(journal)).toBe(false);
    expect(vist(journal).dokumentene.map((b) => [b.sendt, b.beskrivelse])).toEqual([
      ['2026-10-20', 'Svar på varselet'],
    ]);
    expect(vist(journal).merknader).toEqual(['varsel_med_frist_utenfor_appen']);
    expect(regel(journal, { type: 'ikke_i_saken', retter: rad.event_id }, 'BH')).toBe('godtatt');
  });

  it.each<[string, (rad: Journalrad) => void, string]>([
    [
      'viser til noe som ikke er i saken',
      (r) => (r.data.retter = randomUUID()),
      'rettingen viser ikke',
    ],
    ['er fra motparten (OV-U17)', (r) => (r.aktor_rolle = 'TE'), 'rettingen viser ikke'],
  ])('en retting som %s, gjør saken ikke forstått', async (_, endre, grunn) => {
    const { journal, rad } = await medBrevFraBH();
    const retting = godtatt(journal, { type: 'ikke_i_saken', retter: rad.event_id }, 'BH');
    expect(grunner(journal), 'kontrollsak').toEqual([]);
    endre(retting);
    expect(grunner(journal)).toEqual([expect.stringContaining(grunn)]);
  });

  it.each<[string, (data: Data) => void, string]>([
    ['med en beskrivelse', (d) => (d.beskrivelse = 'x'), '$.beskrivelse: ukjent felt'],
    ['uten henvisning', (d) => delete d.retter, '$.retter: mangler'],
  ])('leseren forstår ikke en retting om feil sak %s', async (_, endre, grunn) => {
    const { journal, rad } = await medBrevFraBH();
    const retting = godtatt(journal, { type: 'ikke_i_saken', retter: rad.event_id }, 'BH');
    endre(retting.data);
    expect(grunner(journal)).toEqual([expect.stringContaining(grunn)]);
  });

  it('leseren forstår ikke en henvisning i et dokument som ikke er en registrering (OV-U17)', async () => {
    const { journal, rad } = await medBrevFraBH();
    const kravet = structuredClone(journal.find((r) => Array.isArray(r.data.krav))!);
    kravet.data.retter = rad.event_id;
    const [lest] = lesJournal([kravet], KJERNE.leserformat);
    expect(lest.art === 'ukjent' ? lest.grunn : lest.art).toBe('$.retter: ukjent felt');
  });

  it('OV-U62: ved hvert krav som venter, vises begge partenes brev for sporet og saken med avsender og beskrivelse, ikke et rettet eller et annet spors', async () => {
    const { journal, rad } = await medBrevFraBH();
    const saken = godtatt(journal, registrering({ innhold: [punkt('BH')] }), 'BH');
    const vederlag = godtatt(journal, registrering({ innhold: [punkt('BH', 'vederlag')] }), 'BH');
    const fraTE = godtatt(
      journal,
      registrering({ ...totalentreprenoerens, beskrivelse: 'Brev fra TE' }),
      'TE'
    );
    const rettetTE = godtatt(journal, registrering(totalentreprenoerens), 'TE');
    godtatt(journal, { type: 'ikke_i_saken', retter: rettetTE.event_id }, 'TE');
    expect(
      vist(journal).spor.forhold.dokumenter.map(({ id, innhold, beskrivelse }) => ({
        dokument: id,
        avsender: innhold[0].avsender,
        beskrivelse,
      }))
    ).toEqual([
      { dokument: rad.event_id, avsender: 'BH', beskrivelse: 'Svar på varselet' },
      { dokument: saken.event_id, avsender: 'BH', beskrivelse: 'Svar på varselet' },
      { dokument: fraTE.event_id, avsender: 'TE', beskrivelse: 'Brev fra TE' },
    ]);
    expect(vedKravet(journal, 'vederlag')).toEqual([saken.event_id, vederlag.event_id]);
  });

  it('OV-U44: hver journalpost har én kilde, en rettet registrering beholder sin og merkes rettet, og vurderingsgrunnlaget har ikke den rettede', async () => {
    const bane = minnebane();
    await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'endringsordre' },
      { handling: 'varsel', spor: 'frist', sendt: '2026-09-02' },
    ]);
    const journal = await bane.journal();
    const [sak, krav, varsel] = journal.map((r) => r.event_id);
    const rad = godtatt(journal, registrering(totalentreprenoerens), 'TE');
    const retting = godtatt(
      journal,
      registrering({ ...totalentreprenoerens, retter: rad.event_id }),
      'TE'
    );
    const v = vist(journal);
    expect(v.journal.map((j) => [j.hendelse, j.kilde, j.rettet])).toEqual([
      [sak, 'sendt_herfra', false],
      [krav, 'sendt_herfra', false],
      [varsel, 'dokument', false],
      [rad.event_id, 'dokument', true],
      [retting.event_id, 'dokument', false],
    ]);
    expect(v.vurderingsgrunnlag).toEqual({
      sendt_herfra: [sak, krav],
      dokument: [varsel, retting.event_id],
    });
  });

  it('OV-U44, MM-U2: en hendelse kjernen ikke forstår, har ingen kilde, og dokumentet har fortsatt sin', async () => {
    const bane = minnebane();
    await bygg(bane, [
      { handling: 'krav', spor: 'forhold', underkategori: 'endringsordre' },
      { handling: 'varsel', spor: 'frist', sendt: '2026-09-02' },
    ]);
    const journal = await bane.journal();
    const ukjent = { ...structuredClone(journal.at(-1)!), event_id: randomUUID(), format: null };
    ukjent.versjon = journal.at(-1)!.versjon + 1;
    journal.push(ukjent);
    expect(forstaatt(journal), 'forutsetning').toBe(false);
    expect(vist(journal).journal.map((j) => j.kilde)).toEqual([
      'sendt_herfra',
      'sendt_herfra',
      'dokument',
      null,
    ]);
  });

  it('OV-U44, OV-U18: rettingen som sier at brevet ikke hører til saken, er et dokument, men står ikke i vurderingsgrunnlaget (svar 2B 30.10 i #1045)', async () => {
    const bane = minnebane();
    await bygg(bane, [{ handling: 'krav', spor: 'forhold', underkategori: 'endringsordre' }]);
    const journal = await bane.journal();
    const rad = godtatt(journal, registrering(totalentreprenoerens), 'TE');
    const retting = godtatt(journal, { type: 'ikke_i_saken', retter: rad.event_id }, 'TE');
    const v = vist(journal);
    expect(v.journal.find((j) => j.hendelse === retting.event_id)?.kilde).toBe('dokument');
    expect(v.journal.find((j) => j.hendelse === rad.event_id)?.rettet).toBe(true);
    expect(v.vurderingsgrunnlag.dokument).toEqual([]);
  });

  /** OV-U99 punkt 6, svar S1 15.11 i #2017. */
  const avgjortTekst =
    'Partene er enige om hvert krav som er sendt i løsningen, eller kravet er trukket';

  it('når kravene er avgjort, endrer et dokument ikke statusen (OV-U150 punkt 1 og 4)', async () => {
    const bane = minnebane();
    await bygg(bane, [
      'godkjent_forhold',
      { handling: 'krav', spor: 'frist', dager: 20, navn: 'K-f1' },
      {
        handling: 'brev',
        navn: 'D5',
        svar: [
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            spesifisering_i_tide: true,
            hindring: true,
          },
        ],
      },
    ]);
    const journal = await bane.journal();
    expect(vist(journal).status?.tekst, 'kontrollsak: uten registrert brev').toBe(avgjortTekst);
    godtatt(journal, registrering(totalentreprenoerens), 'TE');
    const v = vist(journal);
    expect(v.status?.tekst).toBe(avgjortTekst);
    expect(v.dokumentene, 'forutsetning').toHaveLength(1);
  });
});

// AV-1126, oppdragsgiver 22.10 (#1126): uten eget varsel er det første fristkravet varselet, så
// etiketten står bare før kravet.
describe('«Varsel ikke registrert» i fristsporet (#1126)', () => {
  const etiketter = async (steg: (Handling | string)[]) => {
    const bane = minnebane();
    await bygg(bane, steg);
    const u = utled(lesJournal(await bane.journal(), KJERNE.leserformat), GJELDENDE_REGLER);
    return visning(u, GJELDENDE_REGLER).spor.frist.etiketter;
  };

  const forhold: Handling = { handling: 'krav', spor: 'forhold', underkategori: 'endringsordre' };

  it('står når fristsporet verken har varsel eller krav', async () => {
    expect(await etiketter([forhold])).toContain('varsel_ikke_registrert');
  });

  it('står ikke etter fristkravet; kontrollsak: heller ikke etter et varsel', async () => {
    expect(
      await etiketter([forhold, { handling: 'krav', spor: 'frist', dager: 20 }])
    ).not.toContain('varsel_ikke_registrert');
    expect(await etiketter([forhold, { handling: 'varsel', spor: 'frist' }])).not.toContain(
      'varsel_ikke_registrert'
    );
  });
});

// OV-U32: laget er et nummer fra 1 uten øvre grense, og upåvirket er en egen virkning, ikke
// `uten_virkning` (HF-U2). Utregningen av upåvirket er B2 i #1047.
describe('laget og upåvirket hos leserne (OV-U32)', () => {
  const v = (standpunkt: string, virkning: Standpunktsvirkning['virkning']) =>
    ({ standpunkt, art: 'dager', virkning }) as Standpunktsvirkning;

  // Kravet til B2 i #1047 (6361242248): upåvirket betyr at ingen av byggherrens innsigelser
  // rammer standpunktet, som i første lag, så det er ingen regelendring.
  it('upåvirket er samme virkning som første lag, men ikke som andre lag eller uten virkning, og lag 3 er ikke lag 4', () => {
    expect(ulikeVirkninger([v('d', 'upaavirket')], [v('d', 1)])).toBe(false);
    expect(ulikeVirkninger([v('d', 'upaavirket')], [v('d', 2)])).toBe(true);
    expect(ulikeVirkninger([v('d', 'upaavirket')], [v('d', 'uten_virkning')])).toBe(true);
    expect(ulikeVirkninger([v('d', 3)], [v('d', 4)])).toBe(true);
    expect(ulikeVirkninger([v('d', 'upaavirket')], [v('d', 'upaavirket')])).toBe(false);
  });

  it('formatet lagrer laget som et heltall fra 1, og upåvirket for seg', () => {
    const forhold = (ekstra: Data) => ({
      regelversjon: 1,
      virkninger: [],
      linje: 'Byggherrens standpunkt: godkjent med 10 dager.',
      sammenfall: false,
      ...ekstra,
    });
    for (const lag of [1, 2, 5])
      expect(
        feilI(forhold({ virkninger: [{ standpunkt: 'd', lag }] }), BESLUTNINGSGRUNNLAG),
        `${lag}`
      ).toEqual([]);
    expect(
      feilI(
        forhold({ virkninger: [{ standpunkt: 'r', lag: 1 }], upaavirket: ['d'] }),
        BESLUTNINGSGRUNNLAG
      )
    ).toEqual([]);
    for (const lag of [0, 1.5, 'prinsipalt'])
      expect(
        feilI(forhold({ virkninger: [{ standpunkt: 'd', lag }] }), BESLUTNINGSGRUNNLAG),
        `${lag}`
      ).not.toEqual([]);
  });
});

// OV-U32, OV-U33 og svaret i #1199: linjen setter etiketten som brevet, med lagene i sporet
// flyttet ned med lagene svaret på forholdet opptar. Et frafall flytter dem ikke (GR-U7).
describe('forskyvningen fra forholdet i linjen (OV-U32, OV-U33, #1199)', () => {
  const kravene: Handling[] = [
    { handling: 'krav', spor: 'forhold', underkategori: 'irregulaer_endring', navn: 'K-g1' },
    { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' },
    { handling: 'krav', spor: 'frist', dager: 20, navn: 'K-f1' },
  ];
  async function linjene(forhold: Data, frist: Data = {}) {
    const bane = minnebane();
    const k = await bygg(bane, [
      ...kravene,
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          { spor: 'forhold', navn: 'S-g1', varslet_i_tide: true, ...forhold },
          { spor: 'vederlag', navn: 'S-v1', vurdering: 'delvis', godkjent_belop: 60000 },
          {
            spor: 'frist',
            navn: 'S-f1',
            varsel_i_tide: true,
            spesifisering_i_tide: true,
            hindring: true,
            ...frist,
          },
        ],
      },
    ]);
    const rader = await bane.journal();
    if (!forstaatt(rader)) throw new Error('Forutsetning: saken er ikke forstått');
    const u = utled(lesJournal(rader, KJERNE.leserformat), GJELDENDE_REGLER);
    const v = u.spor.vederlag.gjeldendeSvar!;
    expect(v.beslutningsgrunnlag).not.toHaveProperty('linje');
    const f = u.spor.frist.gjeldendeSvar!;
    const dager = f.standpunkter.find((p) => p.art === 'dager')!;
    expect(plassene(f, 0).standpunkt(dager.id).lag).toBeGreaterThan(0);
    expect(() => plassene(v, 0)).toThrow('Vederlaget har ikke lag');
    expect(svarenePaaKravpostene(v).map((p) => p.ledd)).toEqual([
      [{ foererFram: [], foererIkkeFram: [], beloep: 60000 }],
    ]);
    return {
      grunner: u.spor.vederlag.subsidiaer,
      linje: (navn: string) =>
        u.spor.frist.svar.find((s) => s.id === k.navn.id(navn))!.beslutningsgrunnlag.linje,
      brevtekst: (radMed(rader, k, 'D4').data.brevtekst as { laast: string }[])
        .map((del) => del.laast)
        .join('\n\n'),
    };
  }
  const kr = (n: number) => `${n.toLocaleString('nb-NO').replace(/\s/g, '\u00a0')}\u00a0kr`;

  it('kontrollsak: med godkjent forhold har beløpet ingen vilkår', async () => {
    const { grunner } = await linjene({ resultat: 'godkjent' });
    expect(grunner).toEqual([]);
  });

  it('avslått forhold er et vilkår for beløpet i brevet', async () => {
    const { grunner, brevtekst } = await linjene({ resultat: 'avslaatt' });
    expect(grunner).toEqual(['avslaatt']);
    // LV-U107, LV-U108: brevet sier forutsetningen for beløpet, og ikke laget.
    expect(brevtekst).toContain('Del 2 og 3 gjelder bare dersom avslaget i del 1 ikke fører frem.');
    expect(brevtekst).toContain(
      `Nr.\tKravpost\tKrevd\tGodkjent på vilkår\nP1\tKravposten i bevis-saken\t${kr(100000)}\t${kr(60000)}`
    );
    expect(brevtekst).toContain(`Godkjent beløp ${kr(60000)}`);
    expect(brevtekst).not.toContain('Godkjent subsidiært');
    expect(brevtekst).not.toContain('Byggherren godkjenner 60');
  });

  it('innsigelsen etter § 32.2 og avslaget gjelder begge for beløpet', async () => {
    const { grunner } = await linjene({ varslet_i_tide: false, resultat: 'avslaatt' });
    expect(grunner).toEqual(['prekludert', 'avslaatt']);
  });

  it('kontrollsak: et frafall av pålegget flytter ikke lagene (GR-U7, OV-U33)', async () => {
    const { grunner } = await linjene({ resultat: 'paalegg_frafalt' });
    expect(grunner).toEqual([]);
  });

  it('lagene i fristsporet flyttes ned hver for seg', async () => {
    const { linje } = await linjene({ resultat: 'avslaatt' }, { varsel_i_tide: false });
    expect(linje('S-f1')).toMatch(
      /^Byggherrens standpunkt: subsidiært varselet etter punkt\u00a033\.4 kom for sent, videre subsidiært /
    );
  });

  it('avslaget i et tidligere brev er et vilkår for beløpet (GR-U34, OV-U155)', async () => {
    const k = await bygg(minnebane(), [
      ...kravene,
      {
        handling: 'brev',
        navn: 'D4',
        svar: [{ spor: 'forhold', navn: 'S-g1', varslet_i_tide: true, resultat: 'avslaatt' }],
      },
      {
        handling: 'brev',
        navn: 'D5',
        svar: [{ spor: 'vederlag', navn: 'S-v1', vurdering: 'delvis', godkjent_belop: 60000 }],
      },
    ]);
    const u = await k.utledning();
    expect(u.forstaatt).toBe(true);
    const v = u.spor.vederlag.gjeldendeSvar!;
    expect(u.svar[v.id].forholdssvaret).toBe(k.navn.id('S-g1'));
    expect(u.spor.vederlag.subsidiaer).toEqual(['avslaatt']);
    expect(svarenePaaKravpostene(v).map((p) => p.godtatt)).toEqual([{ beloep: 60000 }]);
    expect(v.beslutningsgrunnlag).not.toHaveProperty('linje');
  });
});

// Kravene til B2 i #1047 (6361242248): upåvirket betyr at ingen av byggherrens innsigelser
// rammer standpunktet (OV-U32, OV-U33, HF-U2).
describe('upåvirket hos leserne (OV-U33)', () => {
  const v = (standpunkt: string, virkning: Standpunktsvirkning['virkning']) =>
    ({
      standpunkt,
      art: standpunkt === 's' ? 'spesifisering' : 'dager',
      virkning,
    }) as Standpunktsvirkning;
  const fristsvar = (spesifisering: Standpunktsvirkning['virkning'], sammenfall: boolean) => {
    const krav: Krav = {
      id: 'k',
      spor: 'frist',
      dokument: 'brev',
      erstatter: null,
      innhold: { frister: [{ id: 'f1', dager: 20 }] },
    };
    const virker = typeof spesifisering === 'number';
    const virkninger = [v('s', spesifisering), v('d', virker ? 2 : 1)];
    const standpunkter: Svar['standpunkter'] = [
      { id: 's', art: 'spesifisering', hjemmel: '33.6.1', gjelder: 'k', iTide: false },
      {
        id: 'd',
        art: 'dager',
        gjelder: 'f1',
        vurdert: 20,
        ...(virker ? { dagerMaatteForstaa: 20 } : {}),
      },
    ];
    return {
      spor: 'frist',
      standpunkter,
      utregning: dageneFraStandpunktene(standpunkter, krav, virkninger),
      beslutningsgrunnlag: { virkninger, sammenfall },
    } as unknown as Svar;
  };

  it('en upåvirket spesifisering hindrer ikke sammenfall, men en i et lag gjør det', () => {
    expect(sammenfallStemmer(fristsvar('upaavirket', true))).toBe(true);
    expect(sammenfallStemmer(fristsvar(1, true)), 'kontrollsak').toBe(false);
  });

  const utledning = (subsidiaer: string[], virkning: Standpunktsvirkning['virkning']) =>
    ({
      spor: {
        frist: {
          subsidiaer,
          gjeldendeSvar: { beslutningsgrunnlag: { virkninger: [v('d', virkning)] } },
        },
      },
    }) as unknown as Utledning;

  it('med avslått forhold er standpunktet subsidiært, også i første lag', () => {
    expect(standpunktetErSubsidiaert(utledning(['avslaatt'], 1), 'frist', 'd')).toBe(true);
  });

  it('kontrollsak: med godkjent forhold er et upåvirket standpunkt eller et i første lag ikke subsidiært, men et i andre lag er det', () => {
    expect(standpunktetErSubsidiaert(utledning([], 'upaavirket'), 'frist', 'd')).toBe(false);
    expect(standpunktetErSubsidiaert(utledning([], 1), 'frist', 'd')).toBe(false);
    expect(standpunktetErSubsidiaert(utledning([], 2), 'frist', 'd')).toBe(true);
  });

  async function forloep() {
    const bane = minnebane();
    const k = await bygg(bane, ['forlop_a']);
    return { k, rader: await bane.journal() };
  }
  /** Flytter standpunktet `art` i svaret `navn` til upåvirket, og gir `paaberopelse` lag 1. */
  const upaavirket = (
    rader: Journalrad[],
    k: Kjoering,
    navn: string,
    art: string,
    paaberopelse?: string
  ) =>
    structuredClone(rader).map((r) => {
      for (const e of (r.data.svar ?? []) as Data[]) {
        if (e.id !== k.navn.id(navn)) continue;
        const standpunkter = e.standpunkter as Data[];
        const id = (a: string) => {
          const p = standpunkter.find((x) => x.art === a);
          // En feilinnføring som fjerner standpunktet, skal gi en feilet assertion (F179).
          expect(p, `forutsetning: svaret har standpunktet ${a}`).toBeDefined();
          return p!.id as string;
        };
        const b = e.beslutningsgrunnlag as Data;
        const flytt = [id(art), ...(paaberopelse ? [id(paaberopelse)] : [])];
        b.virkninger = (b.virkninger as Data[]).filter(
          (p) => !flytt.includes(p.standpunkt as string)
        );
        b.uten_virkning = ((b.uten_virkning ?? []) as string[]).filter((x) => !flytt.includes(x));
        if (!(b.uten_virkning as string[]).length) delete b.uten_virkning;
        if (paaberopelse) (b.virkninger as Data[]).push({ standpunkt: id(paaberopelse), lag: 1 });
        b.upaavirket = [id(art)];
      }
      return r;
    });

  /** Grunnene leseren ikke forstår radene. */
  const uforstaatt = (rader: Journalrad[]) =>
    lesJournal(rader, KJERNE.leserformat).flatMap((h) => (h.art === 'ukjent' ? [h.grunn] : []));
  const utenPaaberopelse = /et standpunkt er upåvirket uten en påberopelse i fristen/;

  it('upåvirket uten en påberopelse i sporet er ikke forstått', async () => {
    const { k, rader } = await forloep();
    expect(uforstaatt(upaavirket(rader, k, 'S-f1', 'spesifisering'))).toEqual([
      expect.stringMatching(utenPaaberopelse),
    ]);
  });

  // Forventningen var at dagene ved siden av en påberopelse i første lag leses (OV-U33).
  // OV-U100 snevrer inn OV-U33: hver påberopelse i fristen rammer dagene.
  it('upåvirkede dager i fristen er ikke forstått, også ved siden av en påberopelse i første lag (OV-U100)', async () => {
    const { k, rader } = await forloep();
    expect(uforstaatt(rader), 'kontrollsak').toEqual([]);
    expect(uforstaatt(upaavirket(rader, k, 'S-f1', 'dager', 'rettidighet'))).toEqual([
      expect.stringMatching(/har dagene upåvirket, men hver påberopelse i fristen rammer dem/),
    ]);
  });
});

// Det særskilte kravet etter § 34.1.3 annet ledd i regelsettet og leseren (#1047 B2b).
describe('regelsettet for det særskilte kravet (VS-U5, OV-U27)', () => {
  const kravpost: Kravpostsvar = {
    gjelder: 'k1',
    krevd: 150000,
    vurdering: 'godkjent',
    aksepterer: true,
  };
  const produktivitet: Kravpostsvar = {
    gjelder: 'k2',
    saerskilt: 'produktivitet',
    krevd: 40000,
    vurdering: 'delvis',
    godkjent_beloep: 30000,
    saerskilt_varslet_i_tide: false,
    begrenset_beloep: 10000,
    aksepterer: true,
  };
  const svar: Vederlagssvar = {
    hovedkategori: 'svikt',
    varslet_i_tide: true,
    poster: [kravpost, produktivitet],
  };

  it('begrensningen etter § 34.1.3 setter posten til beløpet etter begrensningen, ikke kravet til 0 (VS-U5)', () => {
    const r = beregnVederlag(svar, GJELDENDE_REGLER);
    expect([r.total_godkjent_beloep, r.subsidiaer_godkjent_beloep]).toEqual([16000000n, 18000000n]);
    expect(r.poster).toEqual([
      {
        post: kravpost,
        krevd: 15000000n,
        ledd: [{ foererFram: [], foererIkkeFram: [], beloep: 15000000n }],
      },
      {
        post: produktivitet,
        krevd: 4000000n,
        ledd: [
          { foererFram: ['34.1.3'], foererIkkeFram: [], beloep: 1000000n },
          { foererFram: [], foererIkkeFram: ['34.1.3'], beloep: 3000000n },
        ],
      },
    ]);
  });

  it('preklusjonen etter § 34.1.2 gjelder hele kravet, også posten (OV-U27)', () => {
    const r = beregnVederlag({ ...svar, varslet_i_tide: false }, GJELDENDE_REGLER);
    expect([r.total_godkjent_beloep, r.subsidiaer_godkjent_beloep]).toEqual([0n, 18000000n]);
  });

  it('et krav med bare særskilt kravpost regnes av posten alene (OV-U152)', () => {
    const r = beregnVederlag({ ...svar, poster: [produktivitet] }, GJELDENDE_REGLER);
    expect([r.total_godkjent_beloep, r.total_krevd_beloep]).toEqual([1000000n, 4000000n]);
    expect(r.poster.map((p) => postnoekkel(p.post))).toEqual(['k2']);
  });

  it('aksepten etter § 34.2.2 gjelder kravposten og mangler for den (KA-U57 (d))', () => {
    expect(() =>
      beregnVederlag(
        { ...svar, poster: [{ ...kravpost, aksepterer: undefined }, produktivitet] },
        GJELDENDE_REGLER
      )
    ).toThrow('k1.aksepterer: mangler (punkt 34.2.2)');
  });
});

// #1301: rigg og drift er ikke i formatet (#1171), så motstriden prøves i regelsettet.
describe('rigg og drift: vurderingen må stemme med beløpet (#1301, KA-U9)', () => {
  const rigg = (vurdering: 'godkjent' | 'avslaatt', godkjent?: number) =>
    beregnVederlag(
      {
        hovedkategori: 'endring',
        poster: [
          { saerskilt: 'rigg_og_drift', krevd: 20000, vurdering, godkjent_beloep: godkjent },
        ],
      },
      GJELDENDE_REGLER
    );

  it('«godkjent» med et annet beløp og «avslått» med et beløp avvises', () => {
    expect(() => rigg('godkjent', 15000)).toThrow(
      'rigg_og_drift.godkjent_beloep: er 15000, men vurderingen «godkjent» gjelder hele det krevde beløpet, 20000'
    );
    expect(() => rigg('avslaatt', 15000)).toThrow(
      'rigg_og_drift.godkjent_beloep: er 15000, men vurderingen «avslått» godkjenner 0'
    );
  });

  // OV-U25, OV-U35: kravet om rigg og drift etter § 34.1.3 første ledd har ingen særskilt
  // varslingsplikt, så svaret spør ikke om varselet, og posten prekluderes ikke (#1576).
  it('rigg og drift uten spørsmål om særskilt varsel står med beløpet byggherren godkjenner', () => {
    const r = rigg('godkjent');
    expect(r.preklusjon).toEqual({ hovedkrav: false, saerskilt: [] });
    expect(r.subsidiaer_resultat).toBeNull();
    expect(r.total_godkjent_beloep).toBe(2000000n);
  });

  it('kontrollsaker: «godkjent» uten beløp og med det krevde, «avslått» med 0', () => {
    const godkjent = (r: Vederlagsberegning) => r.poster[0].ledd.at(-1)!.beloep;
    expect(godkjent(rigg('godkjent'))).toBe(2000000n);
    expect(godkjent(rigg('godkjent', 20000))).toBe(2000000n);
    expect(godkjent(rigg('avslaatt', 0))).toBe(0n);
  });
});

// KA-U42: for et positivt tilleggskrav er «delvis» mer enn 0 og mindre enn det krevde, i hele øre,
// prinsipalt og subsidiært. Nullutfallet kjernen utleder av preklusjonen, kontrolleres ikke.
describe('KA-U42: «delvis» er mer enn 0 kr og mindre enn det krevde, prinsipalt og subsidiært', () => {
  const regn = (hovedkrav: number, rigg: number, hovedkravIVarslet = true) =>
    beregnVederlag(
      {
        hovedkategori: 'svikt',
        varslet_i_tide: hovedkravIVarslet,
        poster: [
          {
            gjelder: 'hovedkrav',
            krevd: 150000,
            vurdering: 'delvis',
            godkjent_beloep: hovedkrav,
            aksepterer: true,
          },
          { saerskilt: 'rigg_og_drift', krevd: 20000, vurdering: 'delvis', godkjent_beloep: rigg },
        ],
      },
      GJELDENDE_REGLER
    );
  const melding = (post: string, beloep: number, krevd: number) =>
    `${post}.godkjent_beloep: er ${beloep}, men vurderingen «delvis» gjelder mer enn 0 og mindre enn det krevde beløpet, ${krevd}`;

  it.each([true, false])(
    '«delvis» med det krevde eller 0 kr avvises for hver post (hovedkravet varslet i tide: %s)',
    (iTide) => {
      expect(() => regn(150000, 10000, iTide)).toThrow(melding('hovedkrav', 150000, 150000));
      expect(() => regn(0, 10000, iTide)).toThrow(melding('hovedkrav', 0, 150000));
      expect(() => regn(100000, 20000, iTide)).toThrow(melding('rigg_og_drift', 20000, 20000));
      expect(() => regn(100000, 0, iTide)).toThrow(melding('rigg_og_drift', 0, 20000));
    }
  );

  it('kontrollsaker: 1 øre og 1 øre under det krevde godtas, også subsidiært', () => {
    expect(regn(0.01, 19999.99).total_godkjent_beloep).toBe(1n + 1999999n);
    expect(regn(149999.99, 0.01).total_godkjent_beloep).toBe(14999999n + 1n);
    const r = regn(100000, 10000, false);
    // Nullutfallet etter § 34.1.2 utleder kjernen; det er ikke byggherrens beløpsvurdering.
    expect([r.total_godkjent_beloep, r.subsidiaer_godkjent_beloep]).toEqual([0n, 11000000n]);
  });
});

describe('leseren av svaret på det særskilte kravet (OV-U27, OV-U31, MM-U2)', () => {
  const rettidighet = {
    id: 'r',
    art: 'rettidighet',
    gjelder: 'særskilt',
    hjemmel: '34.1.3',
    i_tide: false,
    mener: 'for_sent',
    mot_varslene: ['varsel'],
    begrenset_beloep: 10000,
  };
  const justering = { id: 'j', art: 'beloep', beloep: 100000, gjelder: 'kravpost' };
  const posten = { id: 'p', art: 'beloep', beloep: 30000, gjelder: 'særskilt' };
  const oppgjoersform = (gjelder = 'kravpost') => ({
    id: `o-${gjelder}`,
    art: 'oppgjoersform',
    gjelder,
    kravets_form: 'tilbud',
    godkjenner: 'tilbud',
  });
  const les = (standpunkter: object[]) => () => standpunkterISvaret('vederlag', { standpunkter });
  const ordinaer = [oppgjoersform(), justering];
  const saerskiltPost = [rettidighet, oppgjoersform('særskilt'), posten];
  const utenBegrensetBeloep = { ...rettidighet } as Partial<typeof rettidighet>;
  delete utenBegrensetBeloep.begrenset_beloep;
  const rekkefolgefeil =
    'standpunktene i vederlaget står ikke i rekkefølgen § 34.1.2, og så varselet etter § 34.1.3, oppgjørsformen, varselet, justeringen og beløpet for hver kravpost';

  it('kontrollsak: justeringen ellers, begrensningen og posten i rekkefølge leses', () => {
    expect(
      les([oppgjoersform(), justering, rettidighet, oppgjoersform('særskilt'), posten])().map(
        (s) => s.art
      )
    ).toEqual(['oppgjoersform', 'beloep', 'rettidighet', 'oppgjoersform', 'beloep']);
  });

  it('kravpostene kan stå i omvendt rekkefølge (OV-U152)', () => {
    expect(les([...saerskiltPost, ...ordinaer])().map((s) => s.art)).toEqual([
      'rettidighet',
      'oppgjoersform',
      'beloep',
      'oppgjoersform',
      'beloep',
    ]);
  });

  it('to særskilte kravposter med egne identifikatorer leses (OV-U152)', () => {
    const andre = { ...posten, id: 'p2', gjelder: 'rigg' };
    expect(
      les([...ordinaer, ...saerskiltPost, oppgjoersform('rigg'), andre])().at(-1)
    ).toMatchObject({ art: 'beloep', gjelder: 'rigg', godkjent: 30000 });
  });

  it.each([
    [
      'begrensningen etter posten',
      [...ordinaer, oppgjoersform('særskilt'), posten, rettidighet],
      rekkefolgefeil,
    ],
    ['begrensningen uten posten', [...ordinaer, rettidighet], rekkefolgefeil],
    [
      'begrensningen uten beløpet etter den',
      [...ordinaer, utenBegrensetBeloep, ...saerskiltPost.slice(1)],
      'beløpet etter begrensningen mangler, men varselet etter § 34.1.3 kom for sent',
    ],
    [
      'et beløp etter begrensningen når varselet kom i tide',
      [...ordinaer, { ...rettidighet, i_tide: true }, ...saerskiltPost.slice(1)],
      'beløpet etter begrensningen står bare når varselet etter § 34.1.3 kom for sent',
    ],
    [
      'oppgjørsformen etter beløpet for kravposten',
      [justering, oppgjoersform(), ...saerskiltPost],
      rekkefolgefeil,
    ],
    [
      'oppgjørsformen for en annen kravpost foran beløpet',
      [oppgjoersform('k2'), justering, ...saerskiltPost],
      rekkefolgefeil,
    ],
    [
      'to beløp for samme kravpost',
      [...ordinaer, { ...justering, id: 'j2', beloep: 0 }, ...saerskiltPost],
      rekkefolgefeil,
    ],
    [
      'et beløp med både kravpost og særskilt post',
      [oppgjoersform(), { ...justering, saerskilt: 'produktivitet' }, ...saerskiltPost],
      'saerskilt: ukjent felt',
    ],
  ])('%s er ikke forstått', (_, standpunkter, grunn) => {
    expect(les(standpunkter)).toThrow(grunn);
  });

  // KA-U57 (c) og (d): oppgjørsformen og beløpet står for hver kravpost.
  it('kontrollsak: oppgjørsformen og beløpet for to kravposter leses', () => {
    const andre = { ...justering, id: 'j2', gjelder: 'k2', beloep: 0 };
    expect(
      les([
        oppgjoersform(),
        justering,
        oppgjoersform('k2'),
        andre,
        rettidighet,
        oppgjoersform('særskilt'),
        posten,
      ])().map((s) => s.art)
    ).toEqual([
      'oppgjoersform',
      'beloep',
      'oppgjoersform',
      'beloep',
      'rettidighet',
      'oppgjoersform',
      'beloep',
    ]);
  });

  it('leseren leser beløpet fra standpunktet (OV-U31, FM-52)', () => {
    const lest = les([
      oppgjoersform(),
      justering,
      rettidighet,
      oppgjoersform('særskilt'),
      { ...posten, beloep: 29000 },
    ])();
    expect(lest.at(-1)).toMatchObject({ art: 'beloep', gjelder: 'særskilt', godkjent: 29000 });
  });

  it('et beløp etter begrensningen over det byggherren godkjenner for posten, er ikke forstått (valg 2 i #1047)', () => {
    expect(
      les([
        oppgjoersform(),
        justering,
        { ...rettidighet, begrenset_beloep: 30000 },
        oppgjoersform('særskilt'),
        posten,
      ]),
      'kontroll'
    ).not.toThrow();
    expect(
      les([
        oppgjoersform(),
        justering,
        { ...rettidighet, begrenset_beloep: 30001 },
        oppgjoersform('særskilt'),
        posten,
      ])
    ).toThrow(/høyere enn det byggherren godkjenner for posten/);
  });

  it('et svar uten beløpsstandpunkt sier at standpunktet mangler, ikke at postene ikke summerer (CLAUDE.md: feilmeldingen sier hva som hindrer)', () => {
    expect(les([oppgjoersform()])).toThrow(/mangler standpunktet beloep/);
  });
});
