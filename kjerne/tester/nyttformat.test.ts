/**
 * Kjernen skriver og leser svaret på forholdet og varslene i påberopelsen i det nye formatet
 * (#3524). Fasiten er VS-U146 punkt 12, 14 og 20 og målbildet i
 * `docs/vedlegg/maalbilde-kjernen-2026-12/formatet.md` (FM-24, FM-44, FM-45 og FM-60).
 */

import { dokument, flereInnsigelser, forhold } from './omleggingsforloep.ts';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { lesJournal } from '../format/leser.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import type { Journalrad, MenerOmVarselet } from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, gjeldendeKrav, PAABEROPELSE, sak, svar } from './brevsak.ts';

type Resultat = 'godkjent' | 'avslaatt' | 'paalegg_frafalt';
const SVIKT = {
  ...PAABEROPELSE,
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'medvirkning',
    klar_over_forholdet: '2026-10-01',
  },
};

/** Saken med påberopelsen og svaret på den. */
function besvart(
  resultat: Resultat,
  iTide: boolean | null = true,
  paaberopelsen: Data = PAABEROPELSE
) {
  const s = sak();
  s.send('TE', paaberopelsen);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'forhold',
        gjeldendeKrav(s.u(), 'forhold').id,
        { resultat, ...(iTide === null ? {} : { grunnlag_varslet_i_tide: iTide }) },
        {}
      ),
    ],
  });
  return { s, journal: structuredClone(s.journal) };
}

/** Kopien av journalen med kravet eller svaret på forholdet endret av `endre`. */
function medEndret(
  journal: readonly Journalrad[],
  liste: 'krav' | 'svar',
  endre: (e: Data, rad: Journalrad) => void
): Journalrad[] {
  const ny = structuredClone([...journal]);
  const rad = ny.filter((h) => h.data[liste]).at(-1)!;
  endre((rad.data[liste] as Data[])[0]!, rad);
  return ny;
}
/** Journalen der byggherren mener noe annet med innsigelsen i det siste svaret. */
const medMeningen = (journal: readonly Journalrad[], mener: MenerOmVarselet) =>
  medEndret(journal, 'svar', (s) => ((s.innsigelser as Data[])[0]!.mener = mener));

/** Det gjeldende svaret på forholdet. Mangler det, feiler testen med en assertion. */
const svaretPaaForholdet = (u: Utledning) => {
  const { gjeldendeSvar } = u.spor.forhold;
  expect(gjeldendeSvar, 'Forutsetning: forholdet har et gjeldende svar').not.toBeNull();
  return gjeldendeSvar!;
};
const grunnene = (journal: Journalrad[]) =>
  utledJournal(journal, KJERNE).begrensninger.map((b) => b.grunn);

describe('kjernen skriver det nye formatet i brevene (VS-U146 punkt 9 og 12)', () => {
  const kravI = (rad: Journalrad) => (rad.data.krav as Data[])[0]!;
  const svarI = (rad: Journalrad) => (rad.data.svar as Data[])[0]!;

  it.each<[string, Resultat, boolean, Data]>([
    [
      'avslag med innsigelsen',
      'avslaatt',
      false,
      {
        godkjenner: { resultat: 'avslaatt' },
      },
    ],
    ['godkjenning uten innsigelsen', 'godkjent', true, { godkjenner: { resultat: 'godkjent' } }],
    ['frafall av pålegget', 'paalegg_frafalt', true, { godkjenner: { resultat: 'frafalt' } }],
  ])('%s', (_navn, resultat, iTide, ventet) => {
    const { s, journal } = besvart(resultat, iTide);
    const svaret = svarI(journal.at(-1)!);
    expect(svaret).toEqual({
      id: svaret.id,
      spor: 'forhold',
      gjelder: s.krav('forhold'),
      regelversjon: KJERNE.regler.versjon,
      varslingsplikt: true,
      ...(!iTide
        ? {
            innsigelser: [
              {
                hjemmel: '32.2',
                mener: 'for_sent',
                mot_varslene: [(kravI(journal[1]!).varsler as Data[])[0]!.id],
                // VS-U146 punkt 13 og MM-U79. Første gang er i dette svaret.
                foerst_gitt: [
                  {
                    varsel: (kravI(journal[1]!).varsler as Data[])[0]!.id,
                    hendelse: journal.at(-1)!.event_id,
                    element: svaret.id,
                    dato: '2026-10-03',
                  },
                ],
              },
            ],
          }
        : {}),
      ...ventet,
    });
  });

  it('gjelder forholdet ikke en endring, har svaret og påberopelsen ikke noe om varselet', () => {
    const { journal } = besvart('avslaatt', null, SVIKT);
    expect(kravI(journal[1]!)).not.toHaveProperty('varsler');
    expect(Object.keys(svarI(journal.at(-1)!)).sort()).toEqual(
      ['id', 'spor', 'gjelder', 'regelversjon', 'godkjenner'].sort()
    );
  });

  it('den første påberopelsen er selv varselet, og den neste viser til den første', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', PAABEROPELSE);
    const [, foerste, neste] = s.journal;
    const [varselet] = kravI(foerste!).varsler as Data[];
    expect(varselet).toEqual({
      id: varselet!.id,
      hjemmel: '32.2',
      henvisning: { hendelse: foerste!.event_id, dato: '2026-10-02' },
    });
    expect(varselet!.id).not.toBe(kravI(foerste!).id);
    expect(kravI(neste!).varsler).toEqual([varselet]);
  });

  it.each([true, false])(
    'innsigelsen gjelder varselet valgt i neste versjon, nytt varsel = %s',
    (nytt) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const foerste = s.krav('forhold');
      s.send('TE', { ...PAABEROPELSE, varsler: nytt ? ['paaberopelsen'] : [{ varsel: foerste }] });
      forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
      const u = utledJournal(structuredClone(s.journal), KJERNE);
      expect(u.begrensninger).toEqual([]);
      expect(svaretPaaForholdet(u).standpunkter[0]).toMatchObject({
        art: 'rettidighet',
        gjelder: nytt ? s.krav('forhold') : foerste,
      });
      const lest = lesJournal(s.journal, KJERNE.leserformat).at(-1)!;
      expect(lest).toMatchObject({
        dokument: { svar: [{ standpunkter: svaretPaaForholdet(u).standpunkter }] },
      });
    }
  );
});

describe('innsigelsen etter punkt 32.2 (VS-U146 punkt 12 og 14)', () => {
  it.each(['for_sent', 'mangler', 'for_sent_og_mangler'] as const)(
    '«%s» leses fra svaret, og forholdet er ikke avklart',
    (mener) => {
      const { s } = besvart('godkjent', false);
      const u = utledJournal(medMeningen(s.journal, mener), KJERNE);
      expect(u.begrensninger).toEqual([]);
      expect(svaretPaaForholdet(u).standpunkter[0]).toMatchObject({
        art: 'rettidighet',
        hjemmel: '32.2',
        gjelder: u.spor.forhold.gjeldendeKrav!.id,
        iTide: false,
        mener,
      });
      expect(u.forholdAvklart).toBe(false);
    }
  );

  it('uten innsigelsen kom varselet i tide, og godkjenningen avklarer forholdet', () => {
    const u = utledJournal(besvart('godkjent').journal, KJERNE);
    const [rettidigheten] = svaretPaaForholdet(u).standpunkter;
    expect(rettidigheten).toMatchObject({ art: 'rettidighet', iTide: true });
    expect(rettidigheten).not.toHaveProperty('mener');
    expect(svaretPaaForholdet(u).beslutningsgrunnlag).not.toHaveProperty('linje');
    expect(u.forholdAvklart).toBe(true);
  });

  it('plikten til å varsle er den svaret sier, også når regelsettet er endret (MM-U9)', () => {
    const regler = { ...KJERNE.regler, gjelderVarslingsplikten: () => false };
    const u = utledJournal(besvart('godkjent', false).journal, { ...KJERNE, regler });
    expect(u.begrensninger).toEqual([]);
    expect(u.forholdAvklart).toBe(false);
    expect(svaretPaaForholdet(u).beslutningsgrunnlag.varslingsplikt).toBe(true);
  });

  it('en ny vurdering uten innsigelsen tar den bort', () => {
    const { s, journal } = besvart('godkjent', false);
    s.journal.splice(0, s.journal.length, ...medMeningen(journal, 'mangler'));
    expect(s.u().forholdAvklart, 'forutsetning: innsigelsen står').toBe(false);
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.forhold.sisteSvar!.id,
      svar: svar(
        'forhold',
        s.krav('forhold'),
        { resultat: 'godkjent', grunnlag_varslet_i_tide: true },
        {}
      ),
    });
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(u.forholdAvklart).toBe(true);
  });

  it('gjelder forholdet ikke en endring, sier svaret ikke noe om varselet', () => {
    const u = utledJournal(besvart('godkjent', null, SVIKT).journal, KJERNE);
    expect(svaretPaaForholdet(u).standpunkter.map((p) => p.art)).toEqual(['forhold']);
    expect(u.forholdAvklart).toBe(true);
  });
});

describe('innsigelsen gjelder varslene påberopelsen bygger på (VS-U146 punkt 9 og 12)', () => {
  /** To versjoner av påberopelsen, 2. og 4. oktober, og et svar med innsigelsen på hver. */
  const toVersjoner = () => {
    const { s } = besvart('godkjent', false);
    s.send('TE', { ...PAABEROPELSE, utdypning: 'En ny beskrivelse av pålegget.' });
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'forhold',
          s.krav('forhold'),
          { resultat: 'godkjent', grunnlag_varslet_i_tide: false },
          {}
        ),
      ],
    });
    return s.journal;
  };
  // MM-U79: når prøven lager et annet krav, må også svaret vise til de samme varslene.
  const medVarsleneISvaret = (journal: Journalrad[]) => {
    const krav = (journal.filter((r) => r.data.krav).at(-1)!.data.krav as Data[])[0]!;
    return medEndret(journal, 'svar', (s, rad) => {
      const innsigelse = (s.innsigelser as Data[])[0]!;
      const varsler = (krav.varsler as Data[]).map((v) => v.id);
      innsigelse.mot_varslene = varsler;
      // VS-U146 punkt 13. Det nye varselet i et samlet svar har sin egen første dato (#3631).
      const tidligere = (innsigelse.foerst_gitt as Data[])[0]!;
      innsigelse.foerst_gitt = varsler.map((varsel) =>
        varsel === tidligere.varsel
          ? tidligere
          : { varsel, hendelse: rad.event_id, element: s.id, dato: '2026-10-05' }
      );
    });
  };
  const varseletSelv = (rad: Journalrad): Data => ({
    id: 'varselet-i-ny-versjon',
    hjemmel: '32.2',
    henvisning: { hendelse: rad.event_id, dato: '2026-10-04' },
  });

  it.each<[string, (k: Data, rad: Journalrad) => void, string[], boolean]>([
    ['bare varselet i den første versjonen', () => {}, ['2026-10-02'], true],
    [
      'bare den nye versjonen selv',
      (k, rad) => (k.varsler = [varseletSelv(rad)]),
      ['2026-10-04'],
      false,
    ],
    [
      'begge, og da det som ble sendt først',
      (k, rad) => (k.varsler = [varseletSelv(rad), (k.varsler as Data[])[0]]),
      ['2026-10-02', '2026-10-04'],
      false,
    ],
  ])('den nye versjonen viser til %s', (_navn, endre, sendt, uendret) => {
    const journal = medEndret(toVersjoner(), 'krav', endre);
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(uendret);
    const u = utledJournal(medVarsleneISvaret(journal), KJERNE);
    expect(u.begrensninger).toEqual([]);
    const svaret = svaretPaaForholdet(u);
    const alle = u.varsleneVedSvaret[svaret.id];
    expect(alle.map((v) => v.sendt).sort()).toEqual(sendt);
    expect(alle.every((v) => v.hjemmel === '32.2')).toBe(true);
    const standpunkt = svaret.standpunkter.find((p) => p.art === 'rettidighet')!;
    expect(alle.find((v) => v.varsel === standpunkt.gjelder)?.sendt).toBe(sendt[0]);
  });

  it('to varsler samme dag: det som står først i journalen (OV-U104)', () => {
    const journal = medEndret(toVersjoner(), 'krav', (k, rad) => {
      const [foerste] = k.varsler as Data[];
      k.varsler = [
        { ...varseletSelv(rad), henvisning: { hendelse: rad.event_id, dato: '2026-10-02' } },
        foerste,
      ];
      rad.tidsstempel = '2026-10-02T12:00:00.000Z';
    });
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
    const u = utledJournal(medVarsleneISvaret(journal), KJERNE);
    expect(u.begrensninger).toEqual([]);
    const [rettidigheten] = svaretPaaForholdet(u).standpunkter;
    expect(rettidigheten).toMatchObject({ gjelder: u.spor.forhold.krav[0]!.id });
  });
});

describe('saken etter svaret', () => {
  it('totalentreprenøren godtar avslaget, og saken er avsluttet (VS-U146 punkt 20, SU-36)', () => {
    const { s } = besvart('avslaatt', false);
    const godta = () => ({
      type: 'aksept',
      spor: 'forhold',
      svar: svaretPaaForholdet(s.u()).id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(avsluttetAvTe(s.u())).toBeFalsy();
    s.send('TE', godta());
    expect(s.u().begrensninger).toEqual([]);
    expect(avsluttetAvTe(s.u())).toBeTruthy();
  });
});

describe('en ugyldig form avvises, og den samme formen uten feilen leses', () => {
  const godkjent = () => besvart('godkjent').journal;
  const medInnsigelsen = () => besvart('godkjent', false).journal;
  const innsigelsen = { hjemmel: '32.2', mener: 'for_sent' };

  it.each<
    [string, () => Journalrad[], 'krav' | 'svar', (e: Data, rad: Journalrad) => void, RegExp]
  >([
    [
      'uten det byggherren godkjenner',
      godkjent,
      'svar',
      (s) => delete s.godkjenner,
      /godkjenner: mangler/,
    ],
    [
      'med begge formene',
      godkjent,
      'svar',
      (s) => (s.standpunkter = []),
      /standpunkter: ukjent felt/,
    ],
    [
      'uten regelversjonen',
      godkjent,
      'svar',
      (s) => delete s.regelversjon,
      /regelversjon: mangler/,
    ],
    [
      'med et ukjent resultat',
      godkjent,
      'svar',
      (s) => (s.godkjenner = { resultat: 'paalegg_frafalt' }),
      /er ikke en av/,
    ],
    [
      'med `varslingsplikt: false`',
      godkjent,
      'svar',
      (s) => (s.varslingsplikt = false),
      /varslingsplikt/,
    ],
    [
      'med en tom liste over innsigelser',
      medInnsigelsen,
      'svar',
      (s) => (s.innsigelser = []),
      /færre enn 1/,
    ],
    [
      'med to innsigelser',
      medInnsigelsen,
      'svar',
      (s) => (s.innsigelser = [...(s.innsigelser as Data[]), ...(s.innsigelser as Data[])]),
      /én innsigelse/,
    ],
    [
      'med en innsigelse uten det byggherren mener',
      medInnsigelsen,
      'svar',
      (s) => (s.innsigelser = [{ hjemmel: '32.2' }]),
      /mener: mangler/,
    ],
    [
      'med en innsigelse etter en annen bestemmelse',
      medInnsigelsen,
      'svar',
      (s) => (s.innsigelser = [{ ...innsigelsen, hjemmel: '33.4' }]),
      /hjemmel/,
    ],
    [
      'på en påberopelse som ikke finnes',
      godkjent,
      'svar',
      (s) => (s.gjelder = 'ukjent'),
      /krav som ikke står før/,
    ],
    ['med en tom liste over varsler', godkjent, 'krav', (k) => (k.varsler = []), /færre enn 1/],
    [
      'med et varsel etter en annen bestemmelse',
      godkjent,
      'krav',
      (k) => ((k.varsler as Data[])[0]!.hjemmel = '33.4'),
      /hjemmel/,
    ],
    [
      'med et varsel uten henvisning',
      godkjent,
      'krav',
      (k) => delete (k.varsler as Data[])[0]!.henvisning,
      /henvisning: mangler/,
    ],
    [
      'med et varsel i et brev som ikke finnes',
      godkjent,
      'krav',
      (k) => (((k.varsler as Data[])[0]!.henvisning as Data).hendelse = 'ukjent'),
      /ikke står i et tidligere brev/,
    ],
    [
      'med en annen dato enn varselet har',
      godkjent,
      'krav',
      (k) => (((k.varsler as Data[])[0]!.henvisning as Data).dato = '2026-09-01'),
      /med datoen 2026-09-01/,
    ],
    [
      'med samme varsel to ganger',
      godkjent,
      'krav',
      (k) => (k.varsler = [(k.varsler as Data[])[0], (k.varsler as Data[])[0]]),
      /to ganger/,
    ],
    [
      'med et varsel som har ID-en til kravet',
      godkjent,
      'krav',
      (k) => ((k.varsler as Data[])[0]!.id = k.id),
      /samme ID/,
    ],
  ])('%s', (_navn, bygg, liste, endre, grunn) => {
    const journal = bygg();
    expect(grunnene(journal)).toEqual([]);
    expect(grunnene(medEndret(journal, liste, endre)).join('; ')).toMatch(grunn);
  });

  it('FM-02: et svar på forholdet i den tidligere formen, med standpunkter, gjør saken ikke forstått (MM-U2, #3524)', () => {
    const { journal } = besvart('avslaatt');
    expect(grunnene(journal), 'svaret slik kjernen skriver det').toEqual([]);
    const [varselet, forholdet] = [randomUUID(), randomUUID()];
    const iDenTidligereFormen = medEndret(journal, 'svar', (s, rad) => {
      rad.data.svar = [
        {
          id: s.id,
          spor: 'forhold',
          gjelder: s.gjelder,
          standpunkter: [
            { id: varselet, art: 'rettidighet', gjelder: s.gjelder, hjemmel: '32.2', i_tide: true },
            { id: forholdet, art: 'forhold', resultat: 'avslaatt' },
          ],
          beslutningsgrunnlag: {
            regelversjon: s.regelversjon,
            virkninger: [{ standpunkt: forholdet, lag: 1 }],
            uten_virkning: [varselet],
            linje: 'Byggherrens standpunkt: avslått.',
            sammenfall: false,
            varslingsplikt: true,
          },
        },
      ];
    });
    const { s } = besvart('avslaatt');
    dokument(s, '33.4', '2026-10-01');
    const lagtTil = structuredClone(s.journal);
    expect(grunnene(lagtTil)).toEqual([]);
    const punkt = (lagtTil.at(-1)!.data.innhold as Data[])[0]!;
    Object.assign(punkt, {
      art: 'svar',
      avsender: 'BH',
      spor: 'forhold',
      ...(iDenTidligereFormen.at(-1)!.data.svar as Data[])[0],
    });
    delete punkt.hjemmel;
    delete punkt.varsel_id;
    expect(grunnene(lagtTil).join(' ')).toMatch(/standpunkter|beslutningsgrunnlag/);
    expect(grunnene(iDenTidligereFormen)).toEqual([
      expect.stringMatching(/svar\[0\].*standpunkter/),
    ]);
  });
});

describe('første kilde og sammenfall ved gjenlesing (#3541)', () => {
  it('et eget varsel i et dokument følger innsigelsen gjennom revisjonen', () => {
    const s = sak();
    const v = dokument(s, '32.2', '2026-09-20');
    s.send('TE', { ...PAABEROPELSE, varsler: [v] });
    const k = s.krav('forhold');
    expect(k).not.toBe(v.varsel);
    const innsigelse = { resultat: 'godkjent', grunnlag_varslet_i_tide: false };
    const foerste = forhold(s, innsigelse);
    const sendt = structuredClone(foerste);
    forhold(s, { ...innsigelse, mener_om_varselet: 'mangler' });
    const kopi = structuredClone(s.journal);
    const u = utledJournal(kopi, KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(innsigelseneFoer(u, 'forhold', k)).toMatchObject([
      { gjelder: v.varsel, dokument: foerste.event_id },
    ]);
    const gjeldende = svaretPaaForholdet(u);
    expect(gjeldende.standpunkter[0]).toMatchObject({
      id: gjeldende.id + '/rettidighet',
      gjelder: v.varsel,
      foerstGitt: [{ varsel: v.varsel, hendelse: foerste.event_id }],
    });
    expect(s.journal.find((r) => r.event_id === foerste.event_id)).toEqual(sendt);
    const lest = lesJournal(kopi, KJERNE.leserformat).at(-1)!;
    expect(lest).toMatchObject({
      dokument: {
        svar: [{ gjelder: k, standpunkter: [{ gjelder: v.varsel }, { art: 'forhold' }] }],
      },
    });
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    expect(lesJournal(s.journal, KJERNE.leserformat).at(-1)).toMatchObject({
      dokument: {
        svar: [{ standpunkter: [{ gjelder: v.varsel, iTide: true }, { art: 'forhold' }] }],
      },
    });
  });

  it.each([true, false])('godkjenning, varslingsplikt ved sending = %s', (plikt) => {
    const { journal } = besvart('godkjent', plikt ? true : null, plikt ? PAABEROPELSE : SVIKT);
    const regler = { ...KJERNE.regler, gjelderVarslingsplikten: () => !plikt };
    const u = utledJournal(journal, { ...KJERNE, regler });
    expect(u.begrensninger).toEqual([]);
    const s = svaretPaaForholdet(u);
    expect(u.endringsordre).toBe(plikt ? s.id : null);
    expect(s.beslutningsgrunnlag).toMatchObject({ sammenfall: true, varslingsplikt: plikt });
    expect(lesJournal(journal, KJERNE.leserformat).at(-1)).toMatchObject({
      dokument: { svar: [{ beslutningsgrunnlag: s.beslutningsgrunnlag }] },
    });
  });

  it('VS-U167. Innsigelse uten varslingsplikt er lovlig og faller ved nytt svar', () => {
    const { s, journal } = besvart('godkjent', false, SVIKT);
    const u = utledJournal(journal, KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(svaretPaaForholdet(u).beslutningsgrunnlag).toMatchObject({
      sammenfall: false,
      varslingsplikt: false,
    });
    expect(u.forholdAvklart).toBe(false);
    forhold(s, { resultat: 'godkjent' });
    const etter = utledJournal(structuredClone(s.journal), KJERNE);
    expect(etter).toMatchObject({ forholdAvklart: true, endringsordre: null });
    expect(innsigelseneFoer(etter, 'forhold')).toEqual([]);
  });

  it('et ufullstendig vederlagssvar avvises etter sitt eget skjema først', () => {
    const { s } = flereInnsigelser();
    expect(s.u().begrensninger).toEqual([]);
    const kopi = medEndret(s.journal, 'svar', (v) => {
      delete v.svarplikt_3412;
      v.standpunkter = [{ art: 'beloep' }];
    });
    expect(grunnene(kopi).join(' ')).toContain('svarplikt_3412');
  });
});
