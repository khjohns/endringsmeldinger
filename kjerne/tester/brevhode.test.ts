import { expect, it } from 'vitest';
import { forhaandsvistBrev, vurder } from '../kommandoer/skriving.ts';
import { lesJournal } from '../format/leser.ts';
import type { Brevhode, Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { PAABEROPELSE, sak } from './brevsak.ts';

const OPPLYSNINGER: Brevhode = {
  prosjektnavn: 'Skolegården',
  kontraktsnavn: 'Ombygging',
  websak_saksnummer: '26/0042',
  avsender: { navn: 'Ada Lund', organisasjon: 'Bygg AS' },
  mottaker: { navn: 'Per Vik', stilling: 'Prosjektleder', organisasjon: 'Kommunen' },
  kopi: [
    { navn: 'Liv Ness', organisasjon: 'Rådgiver AS' },
    { navn: 'Mia Berg', organisasjon: 'Bygg AS' },
  ],
};

function lestBrev(rad: Journalrad) {
  const [lest] = lesJournal([JSON.parse(JSON.stringify(rad))], KJERNE.leserformat);
  if (lest.art !== 'dokument') expect.fail('Forutsetning: journalen gir tilbake et dokument');
  return lest.dokument;
}

it('fryser brevhodet i format 2 og leser det tilbake fra journalen (LV-U88)', () => {
  const s = sak(undefined, undefined, undefined, OPPLYSNINGER);
  const rad = s.send('TE', PAABEROPELSE);
  expect(rad.format).toBe(2);
  expect(rad.data.brevhode).toEqual(OPPLYSNINGER);
  const brev = lestBrev(rad);
  expect(brev.brevhode).toEqual(OPPLYSNINGER);
  expect(brev.brevtittel).toBe(rad.data.brevtittel);
});

it('fryser manglende hodeopplysninger som null og en tom kopiliste (LV-U88)', () => {
  const brev = lestBrev(sak().send('TE', PAABEROPELSE));
  expect(brev.brevhode).toEqual({
    prosjektnavn: null,
    kontraktsnavn: null,
    websak_saksnummer: null,
    avsender: { navn: null, organisasjon: null },
    mottaker: { navn: null, stilling: null, organisasjon: null },
    kopi: [],
  });
});

it('et sendt brev beholder mottakeren og kopilisten når prosjektinnstillingene endres (LV-U88, MM-U57)', () => {
  const innstillinger = structuredClone(OPPLYSNINGER);
  const s = sak(undefined, undefined, undefined, innstillinger);
  const rad = s.send('TE', PAABEROPELSE);
  Object.assign(innstillinger.mottaker, { navn: 'Ola Li', stilling: 'Byggeleder' });
  innstillinger.kopi[0].navn = 'Anne Li';
  innstillinger.kopi.pop();
  const brev = lestBrev(rad);
  expect(brev.brevhode?.mottaker).toEqual(OPPLYSNINGER.mottaker);
  expect(brev.brevhode?.kopi).toEqual(OPPLYSNINGER.kopi);
});

it('et sendt brev i format 2 uten brevhodet gjør saken ikke forstått (LV-U88, MM-U2)', () => {
  const rad = sak(undefined, undefined, undefined, OPPLYSNINGER).send('TE', PAABEROPELSE);
  expect(rad.format).toBe(2);
  expect(lestBrev(rad).brevhode).toEqual(OPPLYSNINGER);
  const utenHode = structuredClone(rad);
  delete utenHode.data.brevhode;
  expect(lesJournal([utenHode], KJERNE.leserformat)).toMatchObject([
    {
      art: 'ukjent',
      grunn: 'et brev med tekst fra løsningen i format 2 mangler brevhodet (LV-U88)',
    },
  ]);
});

it('avviser et brev når forhåndsvisningen mangler brevhodet (MM-U58)', () => {
  const s = sak(undefined, undefined, undefined, OPPLYSNINGER);
  const rad = s.visRad('TE', PAABEROPELSE);
  const brev = rad && forhaandsvistBrev(rad);
  if (!brev?.brevhode) expect.fail('Forutsetning: påberopelsen har brevhode');
  delete brev.brevhode;
  expect(
    vurder({ ...PAABEROPELSE, ...brev }, s.kontekst('TE'), s.journal, KJERNE, new Map())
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
    const vist = s.visRad('TE', PAABEROPELSE);
    const brev = vist && forhaandsvistBrev(vist);
    if (!brev) expect.fail('Forutsetning: påberopelsen kan forhåndsvises');
    expect(s.avvisning('TE', { ...PAABEROPELSE, ...brev })).toBeNull();
    endre(innstillinger);
    expect(s.avvisning('TE', { ...PAABEROPELSE, ...brev })).toMatchObject({
      regel: 'ANNEN_BREVTEKST',
      melding: expect.stringContaining(felt),
    });
  }
);
