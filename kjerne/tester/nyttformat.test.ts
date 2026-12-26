/**
 * Kjernen skriver og leser svaret på forholdet og varslene i påberopelsen i det nye formatet
 * (#3524). Fasiten er VS-U146 punkt 12, 14 og 20 og målbildet i
 * `docs/vedlegg/maalbilde-kjernen-2026-12/formatet.md` (FM-24, FM-44, FM-45 og FM-60).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad, MenerOmVarselet } from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { sakenNaa } from '../utledning/rettingen.ts';
import { STANDPUNKTER_I_FORHOLDET } from '../spor/forhold/kommando.ts';
import { nyttSvarPaaForholdet } from '../spor/forhold/format.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, gjeldendeKrav, PAABEROPELSE, sak, svar } from './brevsak.ts';

type Resultat = 'godkjent' | 'avslaatt' | 'paalegg_frafalt';
const VARSLET_OG_AVSLAATT = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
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
  medEndret(journal, 'svar', (s) => (s.innsigelser = [{ hjemmel: '32.2', mener }]));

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
        innsigelser: [{ hjemmel: '32.2', mener: 'for_sent' }],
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

  it('er den første falt bort, viser også den tredje til varselet den andre viser til (OV-U144)', () => {
    const { s } = besvart('avslaatt', false);
    const aksept = {
      type: 'aksept',
      spor: 'forhold',
      svar: s.u().spor.forhold.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
      ...SOM_BREV,
      sendt: s.journal.at(-1)!.tidsstempel.slice(0, 10),
      dokumentasjon: [randomUUID()],
    };
    s.send('TE', PAABEROPELSE);
    const andre = s.journal.at(-1)!;
    s.send('TE', aksept);
    expect(s.u().spor.forhold.krav.map((k) => k.dokument)).toEqual([andre.event_id]);
    s.send('TE', PAABEROPELSE);
    expect(kravI(s.journal.at(-1)!).varsler).toEqual(kravI(andre).varsler);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'forhold',
          s.krav('forhold'),
          { resultat: 'avslaatt', grunnlag_varslet_i_tide: false },
          {}
        ),
      ],
    });
    expect(svaretPaaForholdet(s.u()).standpunkter[0]).toMatchObject({
      gjelder: kravI(andre).id,
    });
  });

  it('et varsel lagt til med en eldre dato gjelder i svarene etter, og en ny påberopelse viser ikke til det ennå (VS-U86 punkt 6, steg 1b)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'varsel',
      ...SOM_BREV,
      varsler: [{ hjemmel: '32.2' }],
      sendt: '2026-09-28',
      dokumentasjon: [randomUUID()],
    });
    const varselet = s.u().spor.forhold.varsler['32.2']!.id;
    const vurderinger = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
    const avslaa = () =>
      s.send('BH', {
        type: 'brev',
        svar: [svar('forhold', s.krav('forhold'), vurderinger, {})],
      });
    avslaa();
    expect(svaretPaaForholdet(s.u()).standpunkter[0]).toMatchObject({ gjelder: varselet });
    s.send('TE', PAABEROPELSE);
    expect(kravI(s.journal.at(-1)!)).not.toHaveProperty('varsler');
    avslaa();
    expect(svaretPaaForholdet(s.u()).standpunkter[0]).toMatchObject({ gjelder: varselet });
  });

  it('svaret lagt til beholder dagens form (FM-02)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [svar('forhold', s.krav('forhold'), VARSLET_OG_AVSLAATT, {}, null)],
      ...SOM_BREV,
      sendt: '2026-10-03',
      dokumentasjon: [randomUUID()],
    });
    expect(svarI(s.journal.at(-1)!)).toHaveProperty('standpunkter');
    expect(svarI(s.journal.at(-1)!)).not.toHaveProperty('godkjenner');
  });

  it('kommandoen gir innsigelsen varselet påberopelsen viser til, ikke det første i saken', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', PAABEROPELSE);
    const [, , rad] = s.journal;
    const vist = (varsler?: Data[]) => {
      if (varsler) kravI(rad!).varsler = varsler;
      const u = s.u();
      const krav = u.spor.forhold.gjeldendeKrav!;
      const [rettidigheten] = STANDPUNKTER_I_FORHOLDET(
        { resultat: 'avslaatt', grunnlag_varslet_i_tide: false },
        krav,
        sakenNaa(u),
        randomUUID
      );
      return rettidigheten!.gjelder;
    };
    const [foerste, neste] = s.u().spor.forhold.krav;
    expect(vist()).toBe(foerste!.id);
    const henvisning = { hendelse: rad!.event_id, dato: '2026-10-03' };
    expect(vist([{ id: randomUUID(), hjemmel: '32.2', henvisning }])).toBe(neste!.id);
  });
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
    expect(u.forholdAvklart).toBe(true);
  });

  it('plikten til å varsle er den svaret sier, også når regelsettet er endret (MM-U9)', () => {
    const regler = { ...KJERNE.regler, gjelderVarslingsplikten: () => false };
    const u = utledJournal(besvart('godkjent', false).journal, { ...KJERNE, regler });
    expect(u.begrensninger).toEqual([]);
    expect(u.forholdAvklart).toBe(false);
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

  it('dagens form i et brev fra løsningen, mens korrespondanse lagt til har den (FM-02)', () => {
    const { s, journal } = besvart('avslaatt');
    expect(grunnene(journal)).toEqual([]);
    const lagtTil = sak();
    lagtTil.send('TE', PAABEROPELSE);
    lagtTil.send('BH', {
      type: 'brev',
      svar: [svar('forhold', lagtTil.krav('forhold'), VARSLET_OG_AVSLAATT, {}, null)],
      ...SOM_BREV,
      sendt: '2026-10-03',
      dokumentasjon: [randomUUID()],
    });
    expect(grunnene(lagtTil.journal)).toEqual([]);
    const [dagensForm] = lagtTil.journal.at(-1)!.data.svar as Data[];
    const medDagensForm = medEndret(journal, 'svar', (_, rad) => {
      rad.data.svar = [{ ...dagensForm, gjelder: s.krav('forhold') }];
    });
    expect(grunnene(medDagensForm).join('; ')).toMatch(/har ikke det nye formatet/);
  });

  it('det nye formatet i korrespondanse lagt til (FM-02)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [svar('forhold', s.krav('forhold'), VARSLET_OG_AVSLAATT, {}, null)],
      ...SOM_BREV,
      sendt: '2026-10-03',
      dokumentasjon: [randomUUID()],
    });
    expect(grunnene(s.journal)).toEqual([]);
    const ny = medEndret(s.journal, 'svar', (_, rad) => {
      rad.data.svar = (rad.data.svar as Data[]).map((x) => nyttSvarPaaForholdet(x));
    });
    expect(grunnene(ny).join('; ')).toMatch(/bare i et brev fra løsningen/);
  });
});
