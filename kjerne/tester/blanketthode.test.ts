/**
 * Hodet, tittelen, underskriften og bunnteksten på en blankett (#3164), og kontrollen av hele
 * blanketten ved sending. Forventningene er BL-14 til BL-16, BL-20 og eksemplene i
 * `docs/design/prototyper/brevblankett.html`, med MM-U58 og LV-U88 for kontrollen.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { visteDeler } from '../format/blanketten.ts';
import { blankettrammeI, brevtekstI, lesJournal } from '../format/leser.ts';
import { lagBrevetsTitler } from '../frosset/brevtittel.ts';
import { forhaandsvistBrev, vurder } from '../kommandoer/skriving.ts';
import type { ForhaandsvistBrev } from '../kommandoer/kommando.ts';
import type { Brevhode, Journalrad, Krav, Svar } from '../typer.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  FRIST_FULLT,
  INNLEGGET,
  KOE_17,
  PAABEROPELSE,
  TITTEL,
  TREKKET,
  VARSELBREVET,
  VEDERLAG_DELVIS,
  sak,
  svar,
  tilbud,
  utenFelt,
  laast,
} from './brevsak.ts';

const HODE: Brevhode = {
  prosjektnavn: 'Nye Eksempel skole',
  kontraktsnavn: 'Totalentreprise',
  websak_saksnummer: '26/12345',
  avsender: {
    navn: 'Ola Berg',
    organisasjon: 'Kontraktsparten AS',
    opplysninger: {
      organisasjonsnummer: null,
      organisasjonsform: null,
      forretningsadresse: null,
      postadresse: { adresse: 'Postboks 10', postnummer: '0101', poststed: 'Oslo' },
      epost: null,
      telefon: null,
    },
  },
  mottaker: { navn: 'Per Moen', stilling: 'Prosjektleder', organisasjon: 'Motparten AS' },
  kopi: [
    { navn: 'Liv Dahl', organisasjon: 'Byggherren KF' },
    { navn: 'Anne Vik', organisasjon: 'Rådgiver AS' },
  ],
};

type Sak = ReturnType<typeof sak>;
const medHodet = (): Sak => sak(undefined, undefined, undefined, HODE);
const VEDERLAGSKRAV = { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) };
/** Fristkravet når varselet står i et brev foran det. */
const FRISTKRAV_ETTER_VARSELET = utenFelt(FRISTKRAV, 'varsel');
const FRISTVARSEL = { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };

const REGNINGSARBEIDET = {
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      {
        betegnelse: 'P1',
        beskrivelse: 'Riving',
        oppgjoersform: 'regningsarbeid',
        varsel: { art: 'kravet' },
      },
    ],
  },
};

const rammen = (r: Journalrad) => blankettrammeI(r)!;
const tittelen = (r: Journalrad) => r.data.brevtittel;
/** Linjene i «Svarer på» og «Gjelder», med ledeteksten foran. */
const viserTil = (r: Journalrad) =>
  rammen(r).viser_til.flatMap(({ etikett, linjer }) =>
    linjer.map((l) => `${etikett}: ${l.map((x) => ('tekst' in x ? x.tekst : x.del)).join('')}`)
  );
const kildene = (r: Journalrad) =>
  rammen(r).viser_til.flatMap(({ linjer }) =>
    linjer.map((l) => l.flatMap((x) => (x.art === 'brevhenvisning' ? [x.kilde] : [])))
  );
const svarPaa = (s: Sak, ...sporene: ('forhold' | 'vederlag' | 'frist')[]) => ({
  type: 'brev',
  svar: sporene.map((spor) =>
    spor === 'forhold'
      ? svar(
          spor,
          s.krav(spor),
          { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
          {},
          'Pålegget var ikke en endring.'
        )
      : spor === 'vederlag'
        ? svar(spor, s.krav(spor), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1], 'For høyt.')
        : svar(spor, s.krav(spor), FRIST_FULLT[0], FRIST_FULLT[1], null)
  ),
});

describe('hodet og avslutningen (BL-14–BL-16)', () => {
  it('kravet har prosjektet, kontrakten, saken med tittelen, partene, vedleggene, kopien og bunnteksten', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    const r = s.send('TE', { ...VEDERLAGSKRAV, dokumentasjon: [VARSELBREVET] });
    expect(rammen(r)).toEqual({
      prosjekt: 'Nye Eksempel skole',
      kontrakt: 'K201 · Totalentreprise',
      merknad: 'Beløp eks. mva.',
      sak: { etikett: 'Sak', verdier: [`KOE-17 ${TITTEL}`] },
      brev: { etikett: 'Brev', verdier: ['K201-KOE-017-02'] },
      dato: { etikett: 'Dato', verdier: ['3. oktober 2026'] },
      fra: {
        etikett: 'Fra',
        verdier: ['Kontraktsparten AS (totalentreprenøren)', 'v/ Ola Berg'],
      },
      til: { etikett: 'Til', verdier: ['Motparten AS (byggherren)', 'v/ Per Moen'] },
      viser_til: [],
      underskrift: {
        overskrift: 'For Kontraktsparten AS',
        navn: [{ etikett: null, navn: 'Ola Berg', stilling: null, telefon: null }],
        bekreftelse: null,
      },
      vedlegg: { etikett: 'Vedlegg', verdier: [`1 ${VARSELBREVET}.pdf`] },
      kopi: { etikett: 'Kopi', verdier: ['Liv Dahl, Byggherren KF', 'Anne Vik, Rådgiver AS'] },
      bunntekst: [
        'Kontraktsparten AS · Postboks 10, 0101 Oslo',
        'Arkivsak 26/12345',
        'K201-KOE-017-02',
      ],
    });
    expect(r.data.rammetekst).toBeUndefined();
    expect(s.u().forstaatt).toBe(true);
  });

  it('uten opplysningene fra prosjektet står bare partene, og ingen felt er diktet opp (BL-2)', () => {
    const ramme = rammen(sak().send('TE', PAABEROPELSE));
    expect(ramme).toMatchObject({
      prosjekt: null,
      kontrakt: 'K201',
      fra: { verdier: ['Totalentreprenøren'] },
      til: { verdier: ['Byggherren'] },
      underskrift: { overskrift: 'For Totalentreprenøren', navn: [] },
      vedlegg: null,
      kopi: null,
      bunntekst: ['Totalentreprenøren', 'K201-KOE-017-01'],
    });
  });

  it('«Beløp eks. mva.» står i kravet og svaret om vederlaget, også i et samlet svar, og ikke ellers', () => {
    const s = medHodet();
    const merknadene = [
      s.send('TE', PAABEROPELSE),
      s.send('TE', FRISTVARSEL),
      s.send('TE', VEDERLAGSKRAV),
      s.send('TE', FRISTKRAV_ETTER_VARSELET),
      s.send('BH', svarPaa(s, 'forhold', 'frist')),
      s.send('BH', svarPaa(s, 'vederlag')),
    ].map((r) => rammen(r).merknad);
    const eksMva = 'Beløp eks. mva.';
    expect(merknadene).toEqual([null, null, eksMva, null, null, eksMva]);
  });

  it('svaret på et varsel i vederlaget har ikke «Beløp eks. mva.» (BL-23)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    const varselet = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.3' }] });
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          (varselet.data.utsagn as Data[])[0]!.id as string,
          { varslet_i_tide: false },
          {},
          null
        ),
      ],
    });
    expect(rammen(r).merknad).toBeNull();
  });

  it('et tegn PDF-en ikke kan vise i kontraktsnavnet, stopper brevet før sending (#801)', () => {
    const s = sak(undefined, undefined, undefined, { ...HODE, kontraktsnavn: 'Kontrakt 🏗 A' });
    expect(s.avvisning('TE', PAABEROPELSE)).toEqual({
      regel: 'UGYLDIG_FORM',
      melding: expect.stringMatching(/^Kontraktsnavnet/),
    });
  });

  it('innlegget og trekket er ordinære brev, med det ordinære hodet (#3156)', () => {
    const s = medHodet();
    const paaberopelsen = s.send('TE', PAABEROPELSE);
    for (const kommando of [{ ...INNLEGGET, gjelder: paaberopelsen.event_id }, TREKKET]) {
      const r = s.send('TE', kommando);
      expect(r.data.blankettramme).toBeUndefined();
      expect(r.data.rammetekst).toMatchObject({ hilsen: 'Med vennlig hilsen' });
      expect(brevtekstI(r)!.some((a) => a.oppbygning?.art === 'blankett')).toBe(false);
    }
  });
});

describe('«Svarer på» og «Gjelder» (BL-14, BL-20)', () => {
  it('svaret viser til kravet med typen, dokumentkoden og datoen, og kravet er kilden (eksempel 1)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    const krav = s.send('TE', VEDERLAGSKRAV);
    const r = s.send('BH', svarPaa(s, 'vederlag'));
    expect(viserTil(r)).toEqual([
      'Svarer på: Krav om vederlagsjustering i K201-KOE-017-02 av 3. oktober 2026',
    ]);
    expect(kildene(r)).toEqual([[{ dokument: krav.event_id, element: s.krav('vederlag') }]]);
  });

  it('et samlet svar har én linje per brev, i nummerrekkefølgen (eksempel 5 og 11)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTVARSEL);
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', FRISTKRAV_ETTER_VARSELET);
    const linjene = viserTil(s.send('BH', svarPaa(s, 'forhold', 'vederlag', 'frist')));
    expect(linjene[0]).toMatch(/^Svarer på: Påberopelse i K201-KOE-017-01 av /);
    expect(linjene).toContainEqual(expect.stringMatching(/: Krav om vederlagsjustering i K201-/));
    expect(linjene).toContainEqual(expect.stringMatching(/: Krav om fristforlengelse i K201-/));
    const numrene = linjene.map((l) => /K201-KOE-017-(\d\d)/.exec(l)![1]);
    expect(numrene).toEqual([...numrene].sort());
  });

  it('en ny kravversjon viser til svaret på versjonen den erstatter, også med et innlegg imellom (eksempel 9, BL-24)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', VEDERLAGSKRAV);
    const svaret = s.send('BH', svarPaa(s, 'vederlag'));
    s.send('BH', { ...INNLEGGET, gjelder: svaret.event_id });
    const ny = { ...VEDERLAGSKRAV, innhold: tilbud(90000) };
    const r = s.send('TE', ny);
    expect(viserTil(r)).toEqual([
      'Svarer på: Byggherrens svar på kravet om vederlagsjustering i K201-KOE-017-03 av 4. oktober 2026',
    ]);
    // Uten svar på den siste versjonen står ingen henvisning.
    const uten = s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(80000) });
    expect(viserTil(uten)).toEqual([]);
  });

  it('forespørselen gjelder varselet, og svaret på den svarer på forespørselen (eksempel 12)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    const varselet = (s.send('TE', FRISTVARSEL).data.utsagn as Data[])[0]!.id as string;
    s.send('BH', {
      type: 'brev',
      svar: [svar('frist', varselet, { varslet_i_tide: false }, {}, null)],
    });
    const f = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    expect(viserTil(f)).toEqual([
      'Gjelder: Varsel om fristforlengelse i K201-KOE-017-02 av 3. oktober 2026',
    ]);
    const krav = s.send('TE', FRISTKRAV_ETTER_VARSELET);
    expect(viserTil(krav)).toEqual([
      expect.stringMatching(/^Svarer på: Forespørsel om spesifisert krav i K201-KOE-017-04 av /),
    ]);
  });

  it('svaret om at grunnlaget mangler, viser til forespørselen (eksempel 12 B, VS-U17)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTVARSEL);
    const f = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    const gjelder = (f.data.utsagn as Data[])[0]!.id;
    const r = s.send('TE', {
      type: 'foresporselssvar',
      gjelder,
      utdypning: 'Gymsalen er fortsatt i bruk.',
    });
    expect(viserTil(r)).toEqual([
      'Svarer på: Forespørsel om spesifisert krav i K201-KOE-017-03 av 4. oktober 2026',
    ]);
    expect(kildene(r)).toEqual([[{ dokument: f.event_id, element: gjelder }]]);
  });

  it('et brev uten dokumentkode omtales med parten, typen og datoen (BL-20)', () => {
    const s = medHodet();
    s.rad('TE', {
      krav: [
        {
          id: randomUUID(),
          spor: 'forhold',
          hovedkategori: 'endring',
          underkategori: 'irregulaer_endring',
        },
      ],
      opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-09-30' }],
      ...SOM_BREV,
    });
    const r = s.send('BH', svarPaa(s, 'forhold'));
    expect(viserTil(r)).toEqual([
      'Svarer på: Påberopelse i totalentreprenørens brev av 30. september 2026',
    ]);
    expect(r.data.deres_ref).toBeUndefined();
  });

  it('svaret bare på varselet i kravet svarer på varselet, ikke på kravet (VS-U96 punkt 39)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTKRAV_ETTER_VARSELET);
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        {
          ...svar('frist', s.krav('frist'), { varslet_i_tide: false }, {}, null),
          bare_varselet: true,
        },
      ],
    });
    expect(viserTil(r)).toEqual([
      'Svarer på: Varsel om fristforlengelse i K201-KOE-017-02 av 3. oktober 2026',
    ]);
  });

  describe('varselet for en kravpost som bestrides i svaret på kravet (BL-14, #3209)', () => {
    const foerOppstart =
      'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.';
    const post = {
      '34.4': { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
      '34.3.3': { beskrivelse: 'Spunt', oppgjoersform: 'enhetspriser', justert: true },
    } as const;
    type Bestemmelsen = keyof typeof post;
    const kravet = (hjemmel: Bestemmelsen, h: Data = {}) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [{ ...post[hjemmel], ...h }] },
    });
    const posten = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
    const svaret = (s: Sak, hjemmel: Bestemmelsen, iTide: boolean) => ({
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            kravposter: [
              {
                gjelder: posten(s),
                aksepterer: true,
                ...(iTide && hjemmel === '34.4' ? {} : { varslet_i_tide: iTide }),
                ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
              },
            ],
          },
          {
            resultat: iTide || hjemmel === '34.4' ? 'godkjent' : 'delvis_godkjent',
            godkjent_beloep: 0,
          }
        ),
      ],
    });
    const teksten = (r: Journalrad) => laast(r).join('\n\n');
    const kravetIBrev3 =
      'Svarer på: Krav om vederlagsjustering i K201-KOE-017-03 av 4. oktober 2026';

    it.each([
      [
        '34.4',
        'Svarer på: Varsel om regningsarbeid i K201-KOE-017-02 av 3. oktober 2026',
        `${foerOppstart} Innsigelsen gjelder varselet i K201-KOE-017-02 av 3. oktober 2026.`,
      ],
      [
        '34.3.3',
        'Svarer på: Varsel om justering av enhetsprisene i K201-KOE-017-02 av 3. oktober 2026',
        'Byggherren gjør gjeldende at varselet i K201-KOE-017-02 av 3. oktober 2026 kom for sent',
      ],
    ] as const)(
      'står varselet etter punkt %s i en tidligere kravversjon, viser hodet, Deres ref. og teksten til det brevet',
      (hjemmel, linjen, setningen) => {
        const s = medHodet();
        s.send('TE', PAABEROPELSE);
        s.send('TE', kravet(hjemmel));
        s.send('TE', kravet(hjemmel, { id: posten(s), beskrivelse: 'Nytt omfang' }));
        const r = s.send('BH', svaret(s, hjemmel, false));
        expect(viserTil(r)).toEqual([linjen, kravetIBrev3]);
        expect(r.data.deres_ref).toEqual(['K201-KOE-017-02', 'K201-KOE-017-03']);
        expect(teksten(r).replaceAll('brev 2', 'K201-KOE-017-02')).toContain(setningen);
      }
    );

    it.each(['34.4', '34.3.3'] as const)(
      'uten innsigelse mot varselet etter punkt %s viser svaret bare til kravet',
      (hjemmel) => {
        const s = medHodet();
        s.send('TE', PAABEROPELSE);
        s.send('TE', kravet(hjemmel));
        s.send('TE', kravet(hjemmel, { id: posten(s), beskrivelse: 'Nytt omfang' }));
        const r = s.send('BH', svaret(s, hjemmel, true));
        expect(viserTil(r)).toEqual([kravetIBrev3]);
        expect(r.data.deres_ref).toEqual(['K201-KOE-017-03']);
      }
    );

    it.each(['34.4', '34.3.3'] as const)(
      'står varselet etter punkt %s i kravet svaret gjelder, viser svaret bare til kravet',
      (hjemmel) => {
        const s = medHodet();
        s.send('TE', PAABEROPELSE);
        s.send('TE', kravet(hjemmel));
        const r = s.send('BH', svaret(s, hjemmel, false));
        expect(viserTil(r)).toEqual([
          'Svarer på: Krav om vederlagsjustering i K201-KOE-017-02 av 3. oktober 2026',
        ]);
        expect(r.data.deres_ref).toEqual(['K201-KOE-017-02']);
        expect(teksten(r)).not.toMatch(/Innsigelsen gjelder|varselet i /);
      }
    );
  });

  it('svaret bare på varselet for kravposten viser til brevet varselet ble gitt i (VS-U113)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', REGNINGSARBEIDET);
    s.send('TE', REGNINGSARBEIDET);
    const posten = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        {
          ...svar(
            'vederlag',
            s.krav('vederlag'),
            { kravposter: [{ gjelder: posten, varslet_i_tide: false }] },
            {},
            null
          ),
          bare_varselet: true,
        },
      ],
    });
    expect(viserTil(r)).toEqual([
      'Svarer på: Varsel om regningsarbeid i K201-KOE-017-02 av 3. oktober 2026',
    ]);
  });

  it('et bestridt varsel i et annet brev enn kravet har sin egen linje (BL-14, eksempel 11)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTVARSEL);
    s.send('TE', FRISTKRAV_ETTER_VARSELET);
    const r = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          { ...FRIST_FULLT[0], frist_varsel_ok: false },
          { resultat: 'avslaatt', godkjent_dager: 0 },
          null
        ),
      ],
    });
    expect(viserTil(r)).toEqual([
      'Svarer på: Varsel om fristforlengelse i K201-KOE-017-02 av 3. oktober 2026',
      'Svarer på: Krav om fristforlengelse i K201-KOE-017-03 av 4. oktober 2026',
    ]);
  });

  it('svaret på to varsler i samme brev nevner begge på én linje', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    const varslene = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.3' }, { hjemmel: '34.4', arbeid: 'Riving' }],
    }).data.utsagn as Data[];
    const r = s.send('BH', {
      type: 'brev',
      svar: varslene.map((v) =>
        svar('vederlag', v.id as string, { varslet_i_tide: false }, {}, null)
      ),
    });
    expect(viserTil(r)).toEqual([
      'Svarer på: Varsel om særskilt vederlagsjustering og varsel om regningsarbeid i K201-KOE-017-02 av 3. oktober 2026',
    ]);
  });

  it('et brev i en kontrakt uten forkortelse omtales med parten, typen og datoen (BL-20)', () => {
    const s = sak(undefined, undefined, null, HODE);
    s.send('TE', PAABEROPELSE);
    expect(viserTil(s.send('BH', svarPaa(s, 'forhold')))).toEqual([
      'Svarer på: Påberopelse i totalentreprenørens brev av 2. oktober 2026',
    ]);
  });

  it('et sendt brev viser det samme etter senere brev i saken (MM-U50)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', VEDERLAGSKRAV);
    const r = s.send('BH', svarPaa(s, 'vederlag'));
    const foer = structuredClone(rammen(r));
    s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(80000) });
    const lest = lesJournal(s.journal, KJERNE.leserformat).find(
      (h) => h.art === 'dokument' && h.dokument.id === r.event_id
    );
    expect(lest?.art === 'dokument' && lest.dokument.blankettramme).toEqual(foer);
  });
});

describe('delene slik de vises (#3205)', () => {
  it('avsnittene uten overskrift står i delen foran, med rutene i rekkefølgen', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTKRAV);
    const avsnitt = brevtekstI(s.send('BH', svarPaa(s, 'frist')))!;
    const deler = visteDeler(avsnitt);
    expect(
      avsnitt.some((a) => a.overskrift === undefined),
      'forutsetning'
    ).toBe(true);
    expect(deler.map((d) => d.overskrift)).toEqual(avsnitt.flatMap((a) => a.overskrift ?? []));
    expect(deler.flatMap((d) => d.blankett.ruter)).toEqual(
      avsnitt.flatMap((a) => (a.oppbygning?.art === 'blankett' ? a.oppbygning.ruter : []))
    );
  });
});

describe('tittelen på blanketten (`brevblankett.html`)', () => {
  it('svaret på forholdet nevner påberopelsen, og et samlet svar nevner kravene (eksempel 5 og 7)', () => {
    const s = medHodet();
    expect(tittelen(s.send('TE', PAABEROPELSE))).toBe(
      'Påberopelse av irregulær endring i sak KOE-17'
    );
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', FRISTKRAV);
    const samlet = s.send('BH', svarPaa(s, 'forhold', 'vederlag', 'frist'));
    expect(tittelen(samlet)).toBe(
      'Svar på krav om vederlagsjustering og fristforlengelse i sak KOE-17'
    );
    // Tråden nevner også forholdet, som før.
    expect(samlet.data.traadtittel).toContain('påberopelsen');
    const annen = medHodet();
    annen.send('TE', PAABEROPELSE);
    expect(tittelen(annen.send('BH', svarPaa(annen, 'forhold')))).toBe(
      'Svar på påberopelse av irregulær endring i sak KOE-17'
    );
  });

  it('et varsel som står alene, har en tittel (eksempel 8 B)', () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    expect(tittelen(s.send('TE', FRISTVARSEL))).toBe('Varsel om fristforlengelse i sak KOE-17');
  });

  it('totalentreprenørens samlede brev nevner forholdet og begge kravene (eksempel 10)', () => {
    const krav = ['forhold', 'vederlag', 'frist'].map((spor) => ({
      spor,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning' },
    })) as unknown as Krav[];
    const { brevtittel } = lagBrevetsTitler(
      { krav, svar: [] as Svar[], utsagn: [] },
      KOE_17,
      { rettes: () => 'krav', trukket: () => 'frist' },
      null,
      () => krav[0]!
    );
    expect(brevtittel).toMatch(
      /^Påberopelse av .+ og krav om vederlagsjustering og fristforlengelse i sak KOE-17$/
    );
  });
});

// ---------- Kontrollen ved sending ----------

type Sti = (string | number)[];

/** Hver endring av én verdi, og hvert fjernet og ombyttet ledd i en liste, i `verdi`. */
function* avvikene(verdi: unknown, sti: Sti = []): Generator<[string, Sti, unknown]> {
  if (typeof verdi === 'string') yield ['annen tekst', sti, `${verdi}x`];
  else if (typeof verdi === 'number') yield ['annet tall', sti, verdi + 1];
  else if (typeof verdi === 'boolean') yield ['motsatt', sti, !verdi];
  else if (Array.isArray(verdi)) {
    for (const i of verdi.keys()) {
      yield ['mangler', [...sti, i], undefined];
      const byttet = [...verdi];
      [byttet[i], byttet[i + 1]] = [byttet[i + 1], byttet[i]];
      if (i + 1 < verdi.length && JSON.stringify(byttet) !== JSON.stringify(verdi))
        yield ['ombyttet', sti, byttet];
      yield* avvikene(verdi[i], [...sti, i]);
    }
  } else if (verdi !== null && typeof verdi === 'object')
    for (const [felt, v] of Object.entries(verdi)) {
      if (v !== null) yield ['mangler', [...sti, felt], undefined];
      yield* avvikene(v, [...sti, felt]);
    }
}

function medEndring(brev: ForhaandsvistBrev, sti: Sti, ny: unknown): ForhaandsvistBrev {
  const kopi = structuredClone(brev);
  let her = kopi as unknown as Record<string | number, unknown>;
  for (const ledd of sti.slice(0, -1)) her = her[ledd] as typeof her;
  const siste = sti.at(-1)!;
  if (ny !== undefined) her[siste] = ny;
  else if (Array.isArray(her)) her.splice(siste as number, 1);
  else delete her[siste];
  return kopi;
}

/** Datoen settes når brevet sendes (MM-U58). */
const erDatoen = (sti: Sti) =>
  sti[0] === 'blankettramme' && sti[1] === 'dato' && sti[2] === 'verdier';

describe('kontrollen av den forhåndsviste blanketten (MM-U58, #3164)', () => {
  const samletSvar = () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', FRISTKRAV);
    return forhaandsvist(s, 'BH', svarPaa(s, 'forhold', 'vederlag', 'frist'));
  };
  const kravMedVedlegg = () => {
    const s = medHodet();
    s.send('TE', PAABEROPELSE);
    return forhaandsvist(s, 'TE', { ...VEDERLAGSKRAV, dokumentasjon: [VARSELBREVET] });
  };
  const forhaandsvist = (s: Sak, part: 'TE' | 'BH', kommando: Data) => {
    expect(s.avvist(part, kommando), 'forutsetning').toBeNull();
    const brev = forhaandsvistBrev(s.visRad(part, kommando)!)!;
    const avvisning = (vist: object) => s.avvisning(part, { ...kommando, ...vist });
    return { s, brev, avvisning };
  };

  it('godtar brevet avsenderen så, også med en annen dato', () => {
    const { brev, avvisning } = samletSvar();
    expect(avvisning(brev)).toBeNull();
    const senere = structuredClone(brev);
    senere.blankettramme!.dato.verdier = ['1. januar 2027'];
    expect(avvisning(senere)).toBeNull();
  });

  it.each([
    ['det samlede svaret', samletSvar, ['viser_til', 'inndeling']],
    ['kravet med vedlegg', kravMedVedlegg, ['vedlegg', 'inndeling']],
  ] as const)(
    'avviser hvert avvik i %s, ett om gangen: endret, manglende og ombyttet',
    (_, lag, egne) => {
      const { brev, avvisning } = lag();
      // Et felt som mangler i kommandoen, prøves for seg under.
      const alle = [...avvikene(brev)].filter(
        ([hva, sti]) => !erDatoen(sti) && !(hva === 'mangler' && sti.length === 1)
      );
      const delene = new Set(alle.map(([, sti]) => (sti[0] === 'blankettramme' ? sti[1] : sti[0])));
      expect([...delene]).toEqual(
        expect.arrayContaining(['brevtittel', 'sak', 'merknad', 'underskrift', 'kopi', ...egne])
      );
      const godtatt = alle.filter(([, sti, ny]) => avvisning(medEndring(brev, sti, ny)) === null);
      expect(godtatt.map(([hva, sti]) => `${hva}: ${sti.join('.')}`)).toEqual([]);
    },
    // Hvert avvik er en full vurdering av kommandoen, om lag 6 s på en maskin uten annen last.
    60_000
  );

  it.each(['brevtittel', 'merking', 'brevtekst', 'brevhode', 'inndeling', 'blankettramme'])(
    'avviser et brev uten %s, så den gamle listen med tekst alene er ikke nok',
    (feltet) => {
      const s = medHodet();
      const brev = forhaandsvistBrev(s.visRad('TE', PAABEROPELSE)!)!;
      const send = (vist: object) =>
        vurder({ ...PAABEROPELSE, ...vist }, s.kontekst('TE'), s.journal, KJERNE, new Map());
      expect(send(brev).godtatt, 'kontrollsak').toBe(true);
      expect(send(utenFelt({ ...brev }, feltet))).toMatchObject({
        godtatt: false,
        avvisning: { regel: expect.stringMatching(/^(ANNEN_BREVTEKST|BREVTEKST_MANGLER)$/) },
      });
    }
  );

  it('et nytt brevnummer krever ny kontroll (LV-U88 punkt 4)', () => {
    const { s, brev, avvisning } = samletSvar();
    s.send('TE', { ...INNLEGGET, gjelder: s.journal[1]!.event_id });
    expect(avvisning(brev)).toMatchObject({
      regel: 'ANNEN_BREVTEKST',
    });
  });
});
