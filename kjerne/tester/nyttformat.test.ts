/**
 * Leseren tar svaret på forholdet og varslene i påberopelsen i det nye formatet (#3524), ved siden
 * av dagens form. Fasiten er VS-U146 punkt 12, 14 og 20 og målbildet i
 * `docs/vedlegg/maalbilde-kjernen-2026-12/formatet.md` (FM-24, FM-44, FM-45 og FM-60).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad } from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, gjeldendeKrav, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { settet } from './journalsett.ts';
import { iNyttFormat, nyttSvar, sammenlignbar } from './nyttformat.ts';

type Resultat = 'godkjent' | 'avslaatt' | 'paalegg_frafalt';
const SVIKT = {
  ...PAABEROPELSE,
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'medvirkning',
    klar_over_forholdet: '2026-10-01',
  },
};

/** Saken med påberopelsen og svaret på den, i det nye formatet. */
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
  return { s, journal: iNyttFormat(s.journal) };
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
/** Det gjeldende svaret på forholdet. Mangler det, feiler testen med en assertion. */
const svaretPaaForholdet = (u: Utledning) => {
  const { gjeldendeSvar } = u.spor.forhold;
  expect(gjeldendeSvar, 'Forutsetning: forholdet har et gjeldende svar').not.toBeNull();
  return gjeldendeSvar!;
};
const grunnene = (journal: Journalrad[]) =>
  utledJournal(journal, KJERNE).begrensninger.map((b) => b.grunn);

describe('de faste journalene leses likt i begge formatene', () => {
  const forloepene = settet();
  it.each(forloepene.map((f) => [f.forloep, f.saker] as const))('%s', (_navn, saker) => {
    for (const journal of Object.values(saker))
      expect(sammenlignbar(iNyttFormat(journal))).toEqual(sammenlignbar(journal));
  });

  it('har svar med og uten innsigelsen, og påberopelser med varselet, i det nye formatet', () => {
    const nye = forloepene.flatMap((f) => Object.values(f.saker).flatMap((j) => iNyttFormat(j)));
    const svarene = nye.flatMap((h) => (h.data.svar as Data[] | undefined) ?? []);
    const kravene = nye.flatMap((h) => (h.data.krav as Data[] | undefined) ?? []);
    expect(svarene.some((s) => s.godkjenner && s.innsigelser)).toBe(true);
    expect(svarene.some((s) => s.godkjenner && !s.innsigelser)).toBe(true);
    expect(kravene.some((k) => k.spor === 'forhold' && k.varsler)).toBe(true);
  });
});

describe('innsigelsen etter punkt 32.2 (VS-U146 punkt 12 og 14)', () => {
  it.each(['for_sent', 'mangler', 'for_sent_og_mangler'] as const)(
    '«%s» leses fra svaret, og forholdet er ikke avklart',
    (mener) => {
      const { s } = besvart('godkjent', false);
      const u = utledJournal(iNyttFormat(s.journal, mener), KJERNE);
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
    expect(u.forholdAvklart).toBe(true);
  });

  it('plikten til å varsle er den svaret sier, også når regelsettet er endret (MM-U9)', () => {
    const regler = { ...KJERNE.regler, gjelderVarslingsplikten: () => false };
    const u = utledJournal(besvart('godkjent', false).journal, { ...KJERNE, regler });
    expect(u.begrensninger).toEqual([]);
    expect(u.forholdAvklart).toBe(false);
  });

  it('en ny vurdering uten innsigelsen tar den bort', () => {
    const { s } = besvart('godkjent', false);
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
    const u = utledJournal(iNyttFormat(s.journal, 'mangler'), KJERNE);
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
    return iNyttFormat(s.journal);
  };
  const varseletSelv = (rad: Journalrad): Data => ({
    id: 'varselet-i-ny-versjon',
    hjemmel: '32.2',
    henvisning: { hendelse: rad.event_id, dato: '2026-10-04' },
  });

  it.each<[string, (k: Data, rad: Journalrad) => void, string]>([
    ['bare varselet i den første versjonen', () => {}, '2026-10-02'],
    ['bare den nye versjonen selv', (k, rad) => (k.varsler = [varseletSelv(rad)]), '2026-10-04'],
    [
      'begge, og da det som ble sendt først',
      (k, rad) => (k.varsler = [varseletSelv(rad), (k.varsler as Data[])[0]]),
      '2026-10-02',
    ],
  ])('den nye versjonen viser til %s', (_navn, endre, sendt) => {
    const u = utledJournal(medEndret(toVersjoner(), 'krav', endre), KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(u.varsleneVedSvaret[svaretPaaForholdet(u).id]).toMatchObject([
      { hjemmel: '32.2', sendt },
    ]);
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
    const u = utledJournal(journal, KJERNE);
    expect(u.begrensninger).toEqual([]);
    const [rettidigheten] = svaretPaaForholdet(u).standpunkter;
    expect(rettidigheten).toMatchObject({ gjelder: u.spor.forhold.krav[0]!.id });
  });
});

describe('kjernen skriver videre i en sak lest i det nye formatet', () => {
  it('totalentreprenøren godtar avslaget, og saken er avsluttet (VS-U146 punkt 20, SU-36)', () => {
    const { s, journal } = besvart('avslaatt', false);
    const godta = () => ({
      type: 'aksept',
      spor: 'forhold',
      svar: svaretPaaForholdet(s.u()).id,
      regelversjon: KJERNE.regler.versjon,
    });
    s.journal.splice(0, s.journal.length, ...journal);
    expect(avsluttetAvTe(s.u())).toBeFalsy();
    s.send('TE', godta());
    expect(s.u().begrensninger).toEqual([]);
    expect(avsluttetAvTe(s.u())).toBeTruthy();
  });
});

describe('en ugyldig form avvises, og den samme formen uten feilen leses', () => {
  const godkjent = () => besvart('godkjent').journal;
  const medInnsigelsen = () => besvart('godkjent', false).journal;
  const frafalt = () => besvart('paalegg_frafalt').journal;
  const svikt = () => besvart('godkjent', null, SVIKT).journal;
  const innsigelsen = { hjemmel: '32.2', mener: 'for_sent' };

  it.each<
    [string, () => Journalrad[], 'krav' | 'svar', (e: Data, rad: Journalrad) => void, RegExp]
  >([
    [
      'uten det byggherren godkjenner og uten standpunkter',
      godkjent,
      'svar',
      (s) => delete s.godkjenner,
      /standpunkter: mangler/,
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
      (s) => (s.innsigelser = [innsigelsen, innsigelsen]),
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
      'med innsigelsen når forholdet ikke er en endring (#3529)',
      svikt,
      'svar',
      (s) => (s.innsigelser = [innsigelsen]),
      /ikke er en endring/,
    ],
    [
      'med innsigelsen og et frafall av pålegget (#3529)',
      frafalt,
      'svar',
      (s) => (s.innsigelser = [innsigelsen]),
      /frafallet av pålegget/,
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

  it('svaret i korrespondanse lagt til, der dagens form fortsatt leses (FM-02)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const vurderinger = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
    s.send('BH', {
      type: 'brev',
      svar: [svar('forhold', s.krav('forhold'), vurderinger, {}, null)],
      ...SOM_BREV,
      sendt: '2026-10-03',
      dokumentasjon: [randomUUID()],
    });
    expect(grunnene(s.journal)).toEqual([]);
    const ny = medEndret(s.journal, 'svar', (_, rad) => {
      rad.data.svar = (rad.data.svar as Data[]).map((x) => nyttSvar(x));
    });
    expect(grunnene(ny).join('; ')).toMatch(/bare i et brev fra løsningen/);
  });
});
