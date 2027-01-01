/** GR-U47, OV-U150 punkt 3, GR-U34 punkt 1–5 og GR-U45. Historiske brev etter MM-U60 punkt 1–2. */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { brevtekstI, lesJournal } from '../format/leser.ts';
import { gjengi } from '../frosset/brevtekst.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  FRIST_FULLT,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  laast,
  sakMedKrav,
  svar,
  tekst,
  type Data,
} from './brevsak.ts';
import type { FastForloep } from './journalsett.ts';

type Sak = ReturnType<typeof sakMedKrav>;
const forhold = (s: Sak, resultat = 'godkjent') =>
  svar('forhold', s.krav('forhold'), { resultat, grunnlag_varslet_i_tide: true });
const FRITEKST = 'Vi viser til vårt svar i e-posten 28. september.';
const kravsvar = (s: Sak, spor: 'vederlag' | 'frist') =>
  spor === 'vederlag'
    ? svar(spor, s.krav(spor), ...VEDERLAG_DELVIS, FRITEKST)
    : svar(spor, s.krav(spor), ...FRIST_FULLT, FRITEKST);
const FORBEHOLDET =
  '1 Forholdet\n\nByggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.';
const EPOSTEN = {
  dokumenttype: 'e_post',
  dato: '2026-09-28',
  identifikasjon: 'Svar fra prosjektleder',
};
const utenHenvisning = {
  regel: 'UGYLDIG_FORM',
  melding: expect.stringContaining('$.svart_utenfor_loesningen: ukjent felt'),
};

describe.each(['vederlag', 'frist'] as const)('%s (GR-U47, OV-U150 punkt 3)', (spor) => {
  it('svaret med eget forbehold godtas mens forholdet er ubesvart', () => {
    const s = sakMedKrav();
    const brev = { type: 'brev', svar: [kravsvar(s, spor)] };
    expect(s.avvisning('BH', brev)).toBeNull();
    expect(s.vis('BH', brev)?.[0]).toBe(FORBEHOLDET);
  });

  it.each(['brev', 'revisjon'])('%s avviser det utgåtte feltet som ukjent', (type) => {
    const s = sakMedKrav();
    const svaret = kravsvar(s, spor);
    const foerste = { type: 'brev', svar: [svaret] };
    if (type === 'revisjon') s.send('BH', foerste);
    const k =
      type === 'brev'
        ? foerste
        : { type, erstatter: s.u().spor[spor].gjeldendeSvar!.id, svar: svaret };
    expect(s.avvisning('BH', k)).toBeNull();
    const medFeltet = { ...k, svart_utenfor_loesningen: EPOSTEN };
    expect(s.avvisning('BH', medFeltet)).toMatchObject(utenHenvisning);
    expect(s.visRad('BH', medFeltet)).toBeNull();
    const vist = s.visRad('BH', k)!;
    const sendt = s.send('BH', k);
    for (const rad of [vist, sendt]) {
      expect(laast(rad)[0]).toBe(FORBEHOLDET);
      expect(laast(rad).at(-1)).toMatch(/^\d+ Forbehold\n\nByggherrens forbehold$/);
      expect(gjengi(brevtekstI(rad)!)).toContain(FRITEKST);
      expect(rad.data.utsagn).toBeUndefined();
    }
    expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
    expect(s.u().spor[spor].gjeldendeSvar?.dokument).toBe(sendt.event_id);
  });

  it.each(['før', 'i samme brev'])('forholdet besvart %s gir bare eget forbehold', (naar) => {
    const s = sakMedKrav();
    const f = forhold(s);
    if (naar === 'før') s.send('BH', { type: 'brev', svar: [f] });
    const k = { type: 'brev', svar: [...(naar === 'før' ? [] : [f]), kravsvar(s, spor)] };
    expect(s.avvisning('BH', { ...k, svart_utenfor_loesningen: EPOSTEN })).toMatchObject(
      utenHenvisning
    );
    const rad = s.send('BH', k);
    expect(gjengi(brevtekstI(rad)!)).toContain(FRITEKST);
    expect(laast(rad)).not.toContain(FORBEHOLDET);
    expect(s.u().spor.forhold.gjeldendeSvar).not.toBeNull();
  });
});

it('etter frafall står en ny påberopelse uten automatisk forbehold (GR-U23)', () => {
  const s = sakMedKrav();
  s.send('BH', { type: 'brev', svar: [forhold(s, 'paalegg_frafalt')] });
  s.send('TE', PAABEROPELSE);
  const rad = s.send('BH', { type: 'brev', svar: [kravsvar(s, 'vederlag')] });
  expect(laast(rad)).not.toContain(FORBEHOLDET);
});

it('et dokument godtar heller ikke det utgåtte feltet (OV-U150 punkt 2)', () => {
  const s = sakMedKrav();
  const k = {
    type: 'registrert_brev',
    innhold: [{ avsender: 'BH', art: 'svar', spor: 'vederlag' }],
    ...SOM_BREV,
    sendt: '2026-10-05',
    dokumentasjon: [randomUUID()],
  };
  expect(s.avvisning('BH', k)).toBeNull();
  expect(s.avvisning('BH', { ...k, svart_utenfor_loesningen: EPOSTEN })).toMatchObject(
    utenHenvisning
  );
});

describe('historiske henvisninger (MM-U60 punkt 1–2, MM-U2)', () => {
  // Den opprinnelige linjen i journalsettet fra #3629. Etter GR-U47 kan skriveren
  // ikke lage dette brevet på nytt. Den faste kilden må derfor overleve en omstart (B-17).
  const historiskForloep: FastForloep = JSON.parse(
    readFileSync(new URL('./historikk/F-1306a.jsonl', import.meta.url), 'utf8')
  );
  const lagret = historiskForloep.saker['KOE-17']!;
  it('det sendte vederlagssvaret beholder ordlyden og henvisningen uten å besvare forholdet', () => {
    const u = utledJournal(lagret, KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.forhold.gjeldendeSvar).toBeNull();
    const h = u.journal.at(-1)!;
    if (h.art !== 'dokument') expect.fail('Mangler brevet');
    expect(h.dokument.utsagn).toMatchObject([
      {
        art: 'henvisning_til_svar',
        gjelder: u.spor.forhold.gjeldendeKrav!.id,
        ...EPOSTEN,
        dato: '2026-01-15',
      },
    ]);
    expect(gjengi(h.dokument.brevtekst!)).toContain(
      '1 Forholdet\n\nFor byggherrens standpunkt til totalentreprenørens påberopelse av irregulær endring i brev 1 av 20. september 2026 vises det til byggherrens e-post av 15. januar 2026.\n\nByggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.\n\nHenvisningen og forbeholdet endrer ikke byggherrens tidligere meddelte standpunkt til forholdet.'
    );
  });

  // Den lagrede delen «Forholdet» med kilden i denne saken.
  function historisk(s: Sak, dokument: Data = EPOSTEN) {
    const f = s.u().spor.forhold.gjeldendeKrav!;
    const rad = s.send('BH', { type: 'brev', svar: [kravsvar(s, 'frist')] });
    const del = structuredClone(tekst(lagret.at(-1)!)[0]);
    const form = del.oppbygning;
    if (form?.art !== 'blankett' || form.ruter[0].art !== 'felt')
      expect.fail('Mangler henvisningen');
    const kilde = form.ruter[0].tekst[1];
    if (kilde.art !== 'brevhenvisning') expect.fail('Mangler kilden');
    kilde.kilde = { dokument: f.dokument, element: f.id };
    kilde.tekst = 'brev 1 av 2. oktober 2026';
    const omtale = 'byggherrens e-post av 28. september 2026';
    form.ruter[0].tekst[3] =
      typeof dokument.korrespondanse === 'string'
        ? { art: 'brevhenvisning', tekst: omtale, kilde: { dokument: dokument.korrespondanse } }
        : { art: 'tekst', tekst: omtale };
    del.laast = del.laast
      .replace('20. september', '2. oktober')
      .replace('15. januar', '28. september');
    tekst(rad)[0] = del;
    rad.data.utsagn = [{ id: del.gjelder, art: 'henvisning_til_svar', gjelder: f.id, ...dokument }];
    return rad;
  }

  const epostFra = (s: Sak, avsender: 'BH' | 'TE') =>
    s.send(avsender, {
      type: 'registrert_brev',
      innhold: [{ avsender, art: 'annet' }],
      sendt: EPOSTEN.dato,
      korrespondansetype: 'e_post',
      beskrivelse: 'Svar om forholdet',
      dokumentasjon: [randomUUID()],
    }).event_id;

  it('et historisk svar kan ikke vise til totalentreprenørens e-post som byggherrens svar', () => {
    const s = sakMedKrav();
    const korrespondanse = epostFra(s, 'TE');
    historisk(s, { korrespondanse });
    expect(s.u().begrensninger).toContainEqual(
      expect.objectContaining({
        grunn: 'henvisningen viser ikke til et dokument byggherren har sagt noe i, før den',
      })
    );
  });

  it('en senere besvarelse endrer ikke det historiske fristsvaret eller dokumentet det viser til', () => {
    const s = sakMedKrav();
    const korrespondanse = epostFra(s, 'BH');
    const rad = historisk(s, { korrespondanse });
    const foer = structuredClone(rad.data);
    expect(s.u().begrensninger).toEqual([]);
    expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
    s.send('BH', { type: 'brev', svar: [forhold(s)] });
    expect(s.u().begrensninger).toEqual([]);
    const h = lesJournal(s.journal, KJERNE.leserformat).at(-2)!;
    if (h.art !== 'dokument') expect.fail('Mangler fristsvaret');
    expect(h.dokument.utsagn).toEqual(foer.utsagn);
    expect(h.dokument.brevtekst).toEqual(foer.brevtekst);
  });

  const medEndretHenvisning = (endre: (henvisning: Data, data: Data) => void) => {
    const journal = structuredClone(lagret);
    const data = journal.at(-1)!.data;
    endre((data.utsagn as Data[])[0], data);
    return utledJournal(journal, KJERNE);
  };
  it('en henvisning som gjelder noe annet enn en påberopelse, gjør saken ikke forstått', () => {
    const u = medEndretHenvisning((h, data) => {
      h.gjelder = (data.svar as Data[])[0].gjelder;
    });
    expect(u.forstaatt).toBe(false);
  });

  it('en henvisning i et brev uten svar på vederlag eller frist gjør saken ikke forstått', () => {
    const u = medEndretHenvisning((_, data) => {
      data.svar = [];
    });
    expect(u.forstaatt).toBe(false);
  });

  it('en henvisning som gjelder en annen versjon enn påberopelsen svaret regnes mot, gjør saken ikke forstått', () => {
    const s = sakMedKrav();
    const eldre = s.krav('forhold');
    s.send('TE', PAABEROPELSE);
    const rad = historisk(s);
    expect(s.u().begrensninger).toEqual([]);
    (rad.data.utsagn as Data[])[0].gjelder = eldre;
    expect(s.u().forstaatt).toBe(false);
  });

  it('en henvisning etter at påberopelsen er besvart, gjør saken ikke forstått', () => {
    const s = sakMedKrav();
    const rad = historisk(s);
    expect(s.u().begrensninger).toEqual([]);
    s.journal.pop();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent')] });
    const svaret = s.journal.pop()!;
    s.journal.push({ ...svaret, versjon: rad.versjon }, { ...rad, versjon: svaret.versjon + 1 });
    expect(s.u().forstaatt).toBe(false);
  });

  it('en henvisning med både korrespondansen og dokumenttypen gjør saken ikke forstått', () => {
    const u = medEndretHenvisning((h) => {
      h.korrespondanse = 'korrespondanse';
    });
    expect(u.forstaatt).toBe(false);
  });
});
