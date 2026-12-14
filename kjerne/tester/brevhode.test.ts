import { expect, it } from 'vitest';
import { forhaandsvistBrev, vurder } from '../kommandoer/skriving.ts';
import { lesJournal } from '../format/leser.ts';
import { FORMAT_MED_RAMMETEKST } from '../format/format.ts';
import { postadresselinjer } from '../frosset/brevhode.ts';
import type { Brevhode, Journalrad, Partsopplysninger } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { KJERNE_I_FORMAT_4, PAABEROPELSE, sak } from './brevsak.ts';

const OPPLYSNINGER: Brevhode = {
  prosjektnavn: 'Skolegården',
  kontraktsnavn: 'Ombygging',
  websak_saksnummer: '26/0042',
  avsender: {
    navn: 'Ada Lund',
    organisasjon: 'Bygg AS',
    opplysninger: {
      organisasjonsnummer: '987654321',
      organisasjonsform: 'Aksjeselskap',
      forretningsadresse: { adresse: 'Byggveien 1', postnummer: '0150', poststed: 'OSLO' },
      postadresse: { adresse: 'Postboks 9', postnummer: null, poststed: 'OSLO' },
      epost: null,
      telefon: '22 00 00 00',
    },
  },
  mottaker: { navn: 'Per Vik', stilling: 'Prosjektleder', organisasjon: 'Kommunen' },
  kopi: [
    { navn: 'Liv Ness', organisasjon: 'Rådgiver AS' },
    { navn: 'Mia Berg', organisasjon: 'Bygg AS' },
  ],
};

const INGEN_OPPLYSNINGER = {
  organisasjonsnummer: null,
  organisasjonsform: null,
  forretningsadresse: null,
  postadresse: null,
  epost: null,
  telefon: null,
};

/** Raden slik den var lagret i et eldre format, uten opplysningene om avsenderen (LV-U103). */
function utenOpplysninger(rad: Journalrad, format: number): Journalrad {
  const kopi = structuredClone(rad);
  delete (kopi.data.brevhode as Brevhode).avsender.opplysninger;
  return { ...kopi, format };
}

function lestBrev(rad: Journalrad) {
  const [lest] = lesJournal([JSON.parse(JSON.stringify(rad))], KJERNE.leserformat);
  if (lest.art !== 'dokument') expect.fail('Forutsetning: journalen gir tilbake et dokument');
  return lest.dokument;
}

it('fryser brevhodet i format 2 og leser det tilbake fra journalen (LV-U88)', () => {
  const s = sak(undefined, undefined, undefined, OPPLYSNINGER);
  const rad = s.send('TE', PAABEROPELSE, false, KJERNE_I_FORMAT_4);
  expect(rad.format).toBeGreaterThanOrEqual(2);
  expect(rad.data.brevhode).toEqual(OPPLYSNINGER);
  const brev = lestBrev(rad);
  expect(brev.brevhode).toEqual(OPPLYSNINGER);
  expect(brev.brevtittel).toBe(rad.data.brevtittel);
});

it('fryser manglende hodeopplysninger som null og en tom kopiliste (LV-U88)', () => {
  const brev = lestBrev(sak().send('TE', PAABEROPELSE, false, KJERNE_I_FORMAT_4));
  expect(brev.brevhode).toEqual({
    prosjektnavn: null,
    kontraktsnavn: null,
    websak_saksnummer: null,
    avsender: { navn: null, organisasjon: null, opplysninger: INGEN_OPPLYSNINGER },
    mottaker: { navn: null, stilling: null, organisasjon: null },
    kopi: [],
  });
});

// B-10: denne utgivelsen skriver format 3. Serveren viser opplysningene, men kjernen fryser dem
// ikke, så sendingen godtas og brevet har hodet uten dem.
it('i format 3 sendes brevet når forhåndsvisningen har opplysningene om avsenderen, og de fryses ikke (LV-U103, B-10)', () => {
  const s = sak(undefined, undefined, undefined, OPPLYSNINGER);
  const vist = s.visRad('TE', PAABEROPELSE);
  const brev = vist && forhaandsvistBrev(vist);
  if (!brev) expect.fail('Forutsetning: påberopelsen kan forhåndsvises');
  expect(s.avvisning('TE', { ...PAABEROPELSE, ...brev, brevhode: OPPLYSNINGER })).toBeNull();
  const rad = s.send('TE', PAABEROPELSE);
  expect(rad.format).toBe(3);
  expect(lestBrev(rad).brevhode?.avsender).toEqual({ navn: 'Ada Lund', organisasjon: 'Bygg AS' });
});

// LV-U103: alle seks opplysningene om avsenderen fryses med hodet; issuet #2937: et sendt brev
// viser det samme etter en retting i innstillingene, og løsningen dikter ikke opp verdier.
it('et sendt brev beholder opplysningene om avsenderen når prosjektinnstillingene rettes (LV-U103)', () => {
  const innstillinger = structuredClone(OPPLYSNINGER);
  const rad = sak(undefined, undefined, undefined, innstillinger).send(
    'TE',
    PAABEROPELSE,
    false,
    KJERNE_I_FORMAT_4
  );
  expect(rad.format).toBe(4);
  const opplysninger = innstillinger.avsender.opplysninger!;
  opplysninger.postadresse!.adresse = 'Postboks 10';
  opplysninger.organisasjonsnummer = '123456789';
  opplysninger.forretningsadresse = null;
  expect(lestBrev(rad).brevhode?.avsender).toEqual(OPPLYSNINGER.avsender);
});

it('fryser bare avsenderens opplysninger, ikke mottakerens (LV-U104)', () => {
  const rad = sak(undefined, undefined, undefined, OPPLYSNINGER).send(
    'TE',
    PAABEROPELSE,
    false,
    KJERNE_I_FORMAT_4
  );
  expect(Object.keys((rad.data.brevhode as Brevhode).mottaker).sort()).toEqual([
    'navn',
    'organisasjon',
    'stilling',
  ]);
});

it('fryser en opplysning konteksten ikke har, som null (LV-U103)', () => {
  const uten = structuredClone(OPPLYSNINGER);
  uten.avsender.opplysninger = {
    postadresse: { adresse: 'Postboks 9' },
  } as unknown as typeof uten.avsender.opplysninger;
  const brev = lestBrev(
    sak(undefined, undefined, undefined, uten).send('TE', PAABEROPELSE, false, KJERNE_I_FORMAT_4)
  );
  expect(brev.brevhode?.avsender.opplysninger).toEqual({
    ...INGEN_OPPLYSNINGER,
    postadresse: { adresse: 'Postboks 9', postnummer: null, poststed: null },
  });
});

it('opplysningene om avsenderen i et eldre format, og et hode i format 4 uten dem, gjør saken ikke forstått (LV-U103, B-10, MM-U2)', () => {
  const rad = sak(undefined, undefined, undefined, OPPLYSNINGER).send(
    'TE',
    PAABEROPELSE,
    false,
    KJERNE_I_FORMAT_4
  );
  expect(lesJournal([structuredClone(rad)], KJERNE.leserformat)).toMatchObject([
    { art: 'dokument' },
  ]);
  expect(lesJournal([{ ...structuredClone(rad), format: 3 }], KJERNE.leserformat)).toMatchObject([
    {
      art: 'ukjent',
      grunn: expect.stringContaining('opplysningene om avsenderen i brevhodet krever format 4'),
    },
  ]);
  expect(lesJournal([utenOpplysninger(rad, 4)], KJERNE.leserformat)).toMatchObject([
    { art: 'ukjent', grunn: expect.stringContaining('mangler opplysningene om avsenderen') },
  ]);
  expect(lesJournal([utenOpplysninger(rad, 3)], KJERNE.leserformat)).toMatchObject([
    { art: 'dokument' },
  ]);
});

it('et sendt brev beholder mottakeren og kopilisten når prosjektinnstillingene endres (LV-U88, MM-U57)', () => {
  const innstillinger = structuredClone(OPPLYSNINGER);
  const s = sak(undefined, undefined, undefined, innstillinger);
  const rad = s.send('TE', PAABEROPELSE, false, KJERNE_I_FORMAT_4);
  Object.assign(innstillinger.mottaker, { navn: 'Ola Li', stilling: 'Byggeleder' });
  innstillinger.kopi[0].navn = 'Anne Li';
  innstillinger.kopi.pop();
  const brev = lestBrev(rad);
  expect(brev.brevhode?.mottaker).toEqual(OPPLYSNINGER.mottaker);
  expect(brev.brevhode?.kopi).toEqual(OPPLYSNINGER.kopi);
});

it('et sendt brev i format 2 uten brevhodet gjør saken ikke forstått (LV-U88, MM-U2)', () => {
  const rad = sak(undefined, undefined, undefined, OPPLYSNINGER).send(
    'TE',
    PAABEROPELSE,
    false,
    KJERNE_I_FORMAT_4
  );
  expect(rad.format).toBeGreaterThanOrEqual(2);
  expect(lestBrev(rad).brevhode).toEqual(OPPLYSNINGER);
  const utenHode = utenOpplysninger(rad, rad.format!);
  delete utenHode.data.brevhode;
  delete utenHode.data.rammetekst;
  expect(lesJournal([utenHode], KJERNE.leserformat)).toMatchObject([
    {
      art: 'ukjent',
      grunn: 'et brev med tekst fra løsningen i format 2 mangler brevhodet (LV-U88)',
    },
  ]);
});

it('avviser et brev når forhåndsvisningen mangler brevhodet (MM-U58)', () => {
  const s = sak(undefined, undefined, undefined, OPPLYSNINGER);
  const rad = s.visRad('TE', PAABEROPELSE, KJERNE_I_FORMAT_4);
  const brev = rad && forhaandsvistBrev(rad);
  if (!brev?.brevhode) expect.fail('Forutsetning: påberopelsen har brevhode');
  delete brev.brevhode;
  expect(
    vurder({ ...PAABEROPELSE, ...brev }, s.kontekst('TE'), s.journal, KJERNE_I_FORMAT_4, new Map())
  ).toMatchObject({
    godtatt: false,
    avvisning: { regel: 'ANNEN_BREVTEKST', melding: expect.stringContaining('Brevhodet') },
  });
});

it.each<[string, (hode: Brevhode) => void]>([
  ['Prosjektnavnet', (hode) => (hode.prosjektnavn = 'Nytt prosjekt')],
  ['Kontraktsnavnet', (hode) => (hode.kontraktsnavn = 'Ny kontrakt')],
  ['Saksnummeret i Websak', (hode) => (hode.websak_saksnummer = '26/0052')],
  ['Avsenderens navn', (hode) => (hode.avsender.navn = 'Ola Li')],
  ['Avsenderens organisasjon', (hode) => (hode.avsender.organisasjon = 'Ny avsender')],
  [
    'Opplysningene om avsenderen',
    (hode) => (hode.avsender.opplysninger!.postadresse!.poststed = 'BERGEN'),
  ],
  ['Opplysningene om avsenderen', (hode) => (hode.avsender.opplysninger!.epost = 'ny@bygg.no')],
  ['Mottakerens navn', (hode) => (hode.mottaker.navn = 'Anne Li')],
  ['Mottakerens stilling', (hode) => (hode.mottaker.stilling = 'Byggeleder')],
  ['Mottakerens organisasjon', (hode) => (hode.mottaker.organisasjon = 'Ny mottaker')],
  ['Kopilisten', (hode) => (hode.kopi[0].organisasjon = 'Ny rådgiver')],
  ['Kopilisten', (hode) => hode.kopi.reverse()],
  ['Kopilisten', (hode) => hode.kopi.pop()],
])(
  'avviser sendingen og peker på feltet når %s avviker fra forhåndsvisningen (MM-U58)',
  (felt, endre) => {
    const innstillinger = structuredClone(OPPLYSNINGER);
    const s = sak(undefined, undefined, undefined, innstillinger);
    const vist = s.visRad('TE', PAABEROPELSE, KJERNE_I_FORMAT_4);
    const brev = vist && forhaandsvistBrev(vist);
    if (!brev) expect.fail('Forutsetning: påberopelsen kan forhåndsvises');
    expect(s.avvisning('TE', { ...PAABEROPELSE, ...brev }, KJERNE_I_FORMAT_4)).toBeNull();
    endre(innstillinger);
    // Ordene rundt brevteksten følger det nye hodet, så bare sammenlikningen av brevhodet kan avvise.
    const nytt = s.visRad('TE', PAABEROPELSE, KJERNE_I_FORMAT_4);
    const rammetekst = nytt && forhaandsvistBrev(nytt)?.rammetekst;
    if (!rammetekst) expect.fail('Forutsetning: påberopelsen har ord rundt brevteksten');
    expect(
      s.avvisning('TE', { ...PAABEROPELSE, ...brev, rammetekst }, KJERNE_I_FORMAT_4)
    ).toMatchObject({
      regel: 'ANNEN_BREVTEKST',
      melding: expect.stringContaining(felt),
    });
  }
);

it('fryser ordene rundt brevteksten med brevet, med ledetekstene og datoen det ble skrevet (LV-U100)', () => {
  // Kjernen skriver nøyaktig formatet der ordene først fryses, så grensen prøves (F2776a).
  const rad = sak(undefined, undefined, undefined, OPPLYSNINGER).send('TE', PAABEROPELSE, false, {
    ...KJERNE,
    format: FORMAT_MED_RAMMETEKST,
  });
  expect(rad.format).toBe(FORMAT_MED_RAMMETEKST);
  // LV-U100, med LV-U88 punkt 5 og LV-U91: hele hodet og hilsenen står i brevet slik det ble sendt.
  const forventet = {
    avsender: [{ tekst: 'Bygg AS' }, { tekst: 'Totalentreprenøren', dempet: true }],
    mottaker: [
      { tekst: 'Kommunen' },
      { tekst: 'v/ Per Vik' },
      { tekst: 'Byggherren', dempet: true },
    ],
    deres: { etikett: 'Deres ref. (saksnr.):', verdier: ['26/0042'] },
    vaar: { etikett: 'Vår ref.:', verdier: [rad.data.merking] },
    dato: { etikett: 'Dato:', verdier: ['2. oktober 2026'] },
    prosjekt: 'Prosjekt: Skolegården',
    hilsen: 'Med vennlig hilsen',
    underskrift: ['Ada Lund'],
    kopi: { etikett: 'Kopi:', verdier: ['Liv Ness, Rådgiver AS', 'Mia Berg, Bygg AS'] },
  };
  expect(rad.data.rammetekst).toEqual(forventet);
  expect(lestBrev(rad).rammetekst).toEqual(forventet);
});

it('et sendt brev i format 3 uten ordene rundt brevteksten gjør saken ikke forstått (LV-U100, MM-U2)', () => {
  // Nøyaktig formatet der ordene først fryses, så grensen prøves (F2776c).
  const rad = sak(undefined, undefined, undefined, OPPLYSNINGER).send('TE', PAABEROPELSE, false, {
    ...KJERNE,
    format: FORMAT_MED_RAMMETEKST,
  });
  expect(rad.format).toBe(FORMAT_MED_RAMMETEKST);
  expect(lestBrev(rad).rammetekst).not.toBeNull();
  const uten = structuredClone(rad);
  delete uten.data.rammetekst;
  expect(lesJournal([uten], KJERNE.leserformat)).toMatchObject([
    { art: 'ukjent', grunn: expect.stringContaining('mangler ordene rundt brevteksten') },
  ]);
  const iFormat2 = utenOpplysninger(rad, 2);
  expect(lesJournal([iFormat2], KJERNE.leserformat)).toMatchObject([
    { art: 'ukjent', grunn: expect.stringContaining('krever format 3') },
  ]);
});

// LV-U102: bunnteksten har avsenderens postadresse; LV-U103: den frosne; #2937: det som mangler, står tomt.
it('postadressen i bunnteksten har adressen og postnummeret med poststedet, uten det som mangler (LV-U102, LV-U103)', () => {
  const med = (postadresse: Partial<NonNullable<Partsopplysninger['postadresse']>> | null) => ({
    avsender: {
      navn: null,
      organisasjon: null,
      opplysninger: {
        ...INGEN_OPPLYSNINGER,
        postadresse: postadresse && {
          adresse: null,
          postnummer: null,
          poststed: null,
          ...postadresse,
        },
      },
    },
  });
  expect(postadresselinjer(OPPLYSNINGER)).toEqual(['Postboks 9', 'OSLO']);
  expect(
    postadresselinjer(med({ adresse: 'Postboks 9', postnummer: '0101', poststed: 'OSLO' }))
  ).toEqual(['Postboks 9', '0101 OSLO']);
  expect(postadresselinjer(med({ postnummer: '0101' }))).toEqual(['0101']);
  expect(postadresselinjer(med(null))).toEqual([]);
  expect(postadresselinjer({ avsender: { navn: null, organisasjon: 'Bygg AS' } })).toEqual([]);
  expect(postadresselinjer(undefined)).toEqual([]);
});
