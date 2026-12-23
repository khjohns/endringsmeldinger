/**
 * Brevhodet fra kildene i driften til forhåndsvisningen, journalen og PDF-en av brevet.
 * Testen retter kontraktspartene i prosjektet flere ganger, så den har sin egen testbase:
 * stopper den underveis, kan den ikke endre brevet i en annen test (#3296).
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesSaken } from '../lager.ts';
import { blankettrammeI, brevhodeI, lesJournal } from '../../kjerne/format/leser.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { lesBrevPdf } from '../brevpdf.ts';
import { brevdokument } from '../levering.ts';
import { lesKontraktsparter } from '../registrering.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import {
  kall,
  lagOppsett,
  medLaastTekst,
  opprettKjernesak,
  rydd,
  sendKommando,
  sendMedTekst,
  startServer,
  varmOpp,
  type KjorendeServer,
  type Oppsett,
} from './testbase.ts';

const VEDERLAGSKRAV = {
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 125000 }] },
};

describe.skipIf(!SQLSERVER_TILKOBLING)('brevhodet fra kildene i driften', () => {
  let o: Oppsett;
  let server: KjorendeServer;

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  });
  beforeAll(async () => {
    await varmOpp(o, server.url);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  it('sender med forhåndsvisningens hode og beholder det i journalen etter at drift retter kildene (LV-U88, MM-U57, MM-U58)', async () => {
    const sakId = await opprettKjernesak(o);
    const saksti = `/api/kjerne/saker/${sakId}`;
    const teKopi = [{ navn: 'Ada Li', organisasjon: 'Kontroll AS' }];
    const bhKopi = [{ navn: 'Mia Berg', organisasjon: 'Tilsyn AS' }];
    // LV-U103: driften fører opplysningene om partene, og de om avsenderen fryses med hodet.
    const teOpplysninger = {
      organisasjonsnummer: '987654321',
      postadresse: { adresse: 'Postboks 9', postnummer: '0101', poststed: 'OSLO' },
    };
    const sett = async (
      representant: string,
      kopi: typeof teKopi,
      opplysninger: object = teOpplysninger
    ) => {
      const { base } = o.datalag;
      const lest = await lesKontraktsparter(base.pool, o.prosjekt.id);
      await base.pool
        .request()
        .input('lest', JSON.stringify(lest))
        .input('samme_totalentreprenor', true)
        .input('prosjekt', o.prosjekt.id)
        .input('byggherre', 'Byggherre AS')
        .input('totalentreprenor', 'Bygg AS')
        .input('kontraktsforkortelse', 'K201')
        .input('kontraktsnavn', 'Ombygging')
        .input('websak_saksnummer', '26/0042')
        .input('byggherre_representant_navn', representant)
        .input('byggherre_representant_stilling', 'Prosjektleder')
        .input('totalentreprenor_representant_navn', 'Ola Mo')
        .input('totalentreprenor_representant_stilling', 'Anleggsleder')
        .input('te_kopiliste', JSON.stringify(kopi))
        .input('bh_kopiliste', JSON.stringify(bhKopi))
        .input('te_opplysninger', JSON.stringify(opplysninger))
        .input('bh_opplysninger', '{"telefon":"21 80 21 80"}')
        .execute('koe_drift.sett_kontraktsparter');
    };

    await sett('Per Vik', teKopi);
    const hent = (sti: string, bruker = o.te) =>
      kall(server.url, sti, { bruker, prosjektId: o.prosjekt.id });
    const { kropp } = await hent(`${saksti}/sakskode`);
    const hode = {
      prosjektnavn: 'Testmiljøet',
      kontraktsnavn: 'Ombygging',
      websak_saksnummer: '26/0042',
      avsender: {
        navn: 'Testbruker',
        organisasjon: 'Bygg AS',
        // LV-U103: serveren gir alle seks opplysningene, med null for dem som mangler.
        opplysninger: {
          organisasjonsnummer: '987654321',
          organisasjonsform: null,
          forretningsadresse: null,
          postadresse: { adresse: 'Postboks 9', postnummer: '0101', poststed: 'OSLO' },
          epost: null,
          telefon: null,
        },
      },
      mottaker: { navn: 'Per Vik', stilling: 'Prosjektleder', organisasjon: 'Byggherre AS' },
      kopi: teKopi,
    };
    expect(kropp.brevhode).toEqual(hode);

    const sendt = await sendKommando(server.url, o, sakId, { versjon: 1 });
    expect(sendt.status, JSON.stringify(sendt.kropp)).toBe(201);
    const vederlag = await medLaastTekst(o, sakId, VEDERLAGSKRAV);
    await sett('Anne Mo', []);
    const avvist = await sendMedTekst(server.url, o, sakId, { versjon: 2, kommando: vederlag });
    expect(avvist.status).toBe(400);
    expect(avvist.kropp).toMatchObject({
      rule: 'ANNEN_BREVTEKST',
      message: expect.stringContaining('Mottakerens navn'),
    });
    // MM-U58, LV-U103: bare opplysningene om avsenderen avviker fra forhåndsvisningen.
    const nyttVederlag = await medLaastTekst(o, sakId, VEDERLAGSKRAV);
    await sett('Anne Mo', [], { postadresse: { adresse: 'Postboks 10', poststed: 'BERGEN' } });
    const avvistForAvsenderen = await sendMedTekst(server.url, o, sakId, {
      versjon: 2,
      kommando: nyttVederlag,
    });
    expect(avvistForAvsenderen.status).toBe(400);
    expect(avvistForAvsenderen.kropp).toMatchObject({
      rule: 'ANNEN_BREVTEKST',
      message: expect.stringContaining('Opplysningene om avsenderen'),
    });
    // #3164: ordene er de samme, men avsnittene gjelder ikke det de gjaldt i forhåndsvisningen.
    const flyttet = await medLaastTekst(o, sakId, VEDERLAGSKRAV);
    flyttet.inndeling = (flyttet.inndeling as object[]).map((a) => ({ ...a, gjelder: 'brevet' }));
    const avvistForInndelingen = await sendMedTekst(server.url, o, sakId, {
      versjon: 2,
      kommando: flyttet,
    });
    expect(avvistForInndelingen.status).toBe(400);
    expect(avvistForInndelingen.kropp).toMatchObject({
      rule: 'ANNEN_BREVTEKST',
      message: expect.stringContaining('Oppbygningen av brevet'),
    });
    const naa = await hent(saksti);
    expect(naa.kropp.brevhode).toMatchObject({
      avsender: {
        opplysninger: {
          organisasjonsnummer: null,
          postadresse: { adresse: 'Postboks 10', postnummer: null, poststed: 'BERGEN' },
        },
      },
      mottaker: { navn: 'Anne Mo' },
      kopi: [],
    });
    const bh = await hent(saksti, o.bh);
    expect(bh.kropp.brevhode).toMatchObject({
      avsender: { organisasjon: 'Byggherre AS', opplysninger: { telefon: '21 80 21 80' } },
      mottaker: { navn: 'Ola Mo', stilling: 'Anleggsleder', organisasjon: 'Bygg AS' },
      kopi: bhKopi,
    });

    const { journal, oppdrag } = await lesSaken(
      o.datalag.kjoeretid.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' },
      sakId
    );
    expect(journal).toHaveLength(2);
    const rad = journal[1];
    expect(rad.format).toBe(5);
    // LV-U103: journalen har opplysningene slik de var da brevet ble sendt.
    expect(brevhodeI(rad)).toEqual(hode);
    // LV-U100: ordene rundt brevteksten leses tilbake fra basen slik de ble frosset.
    const ramme = blankettrammeI(rad);
    expect(ramme).toMatchObject({
      til: { verdier: ['Byggherre AS (byggherren)', 'v/ Per Vik'] },
      underskrift: { overskrift: 'For Bygg AS', navn: [{ navn: 'Testbruker' }] },
      kopi: { verdier: ['Ada Li, Kontroll AS'] },
    });
    expect(lesJournal(journal, KJERNE.leserformat)[1]).toMatchObject({
      art: 'dokument',
      dokument: { brevhode: hode, blankettramme: ramme },
    });
    expect(oppdrag).toHaveLength(1);
    const [brev] = oppdrag;
    const pdf = await brevdokument(brev.innhold, brev.dokumentnoekkel);
    const tekst = lesBrevPdf(pdf.innhold);
    expect(tekst).toContain('\nTil\nByggherre AS (byggherren)\nv/ Per Vik\n');
    expect(tekst).toMatch(/\nKopi\nAda Li, Kontroll AS$/);
    // LV-U103 og #2937: bunnteksten har den frosne postadressen, ikke den rettede.
    const bunnteksten = lesBrevPdf(pdf.innhold, true);
    expect(bunnteksten).toContain('Bygg AS · Postboks 9, 0101 OSLO\n');
    expect(bunnteksten).not.toContain('BERGEN');
  });
});
