/**
 * Det dokumentene har om hvert spor (OV-U150 punkt 4), i kjernen, linja i sakslisten og raden i
 * rapporten. Hvert tilfelle har et par uten dokumentet.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Kommando, Punktutkast } from '../kommandoer/kommando.ts';
import { lesJournal } from '../format/leser.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad, Spor } from '../typer.ts';
import { rapporten } from '../utledning/rapport.ts';
import { iDokument, sakslinjen, type IDokument } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { PAABEROPELSE, sak, tilbud } from './brevsak.ts';

type Dokumentet = Extract<Kommando, { type: 'registrert_brev' }>;
const dokument = (innhold: Punktutkast[], rest: Partial<Dokumentet> = {}): Dokumentet => ({
  type: 'registrert_brev',
  innhold,
  sendt: '2026-10-01',
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
  ...rest,
});

const INGENTING: IDokument = { varsel: false, krav: false, svar: false };
const KRAVET: Punktutkast = { avsender: 'TE', art: 'krav', spor: 'vederlag' };
const SVARET: Punktutkast = { avsender: 'BH', art: 'svar', spor: 'vederlag' };
const VARSELET: Punktutkast = { avsender: 'TE', art: 'varsel', hjemmel: '33.4' };

const vederlag = (beloep: number) => ({ type: 'krav', spor: 'vederlag', innhold: tilbud(beloep) });

const utledet = (journal: Journalrad[]) => utledJournal(journal, KJERNE);
const sporene = (journal: Journalrad[]): Record<Spor, IDokument> => {
  const u = utledet(journal);
  return {
    forhold: iDokument(u, 'forhold'),
    vederlag: iDokument(u, 'vederlag'),
    frist: iDokument(u, 'frist'),
  };
};
/** Raden og linja for saken, slik serveren gir dem. */
function radene(journal: Journalrad[]) {
  const u = utledet(journal);
  const sakId = journal[0]!.sak_id;
  const [rad] = rapporten(
    [{ sakId, u, lest: lesJournal(journal, KJERNE.leserformat) }],
    '2026-10-20'
  ).koene;
  return { rad: rad!, linja: sakslinjen(u) };
}

const TOMME = { forhold: INGENTING, vederlag: INGENTING, frist: INGENTING };

function paaberopt() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
}
const sisteHendelse = (s: ReturnType<typeof sak>) => s.journal.at(-1)!.event_id;

describe('det dokumentene har om sporet (OV-U150 punkt 4)', () => {
  it.each<[string, Punktutkast, Spor, keyof IDokument]>([
    ['et krav om vederlagsjustering', KRAVET, 'vederlag', 'krav'],
    ['et svar på vederlaget', SVARET, 'vederlag', 'svar'],
    ['et varsel etter punkt 33.4', VARSELET, 'frist', 'varsel'],
    ['et svar om hele saken', { avsender: 'BH', art: 'svar' }, 'forhold', 'svar'],
  ])('%s står bare i sitt eget spor; uten dokumentet står ingenting', (_, punkt, spor, art) => {
    const s = paaberopt();
    expect(sporene(s.journal)).toEqual(TOMME);
    s.send(punkt.avsender, dokument([punkt]));
    expect(sporene(s.journal)).toEqual({
      ...TOMME,
      [spor]: { ...INGENTING, [art]: true },
    });
  });

  it('et svar fra totalentreprenøren og et krav fra byggherren teller ikke', () => {
    const s = paaberopt();
    s.send(
      'TE',
      dokument([
        { ...SVARET, avsender: 'TE' },
        { ...KRAVET, avsender: 'BH' },
      ])
    );
    expect(sporene(s.journal)).toEqual(TOMME);
  });

  it('et dokument som ikke hører til saken, teller ikke; før det blir sagt, teller det', () => {
    const s = paaberopt();
    s.send('TE', dokument([KRAVET]));
    expect(sporene(s.journal).vederlag.krav).toBe(true);
    s.send('TE', { type: 'ikke_i_saken', retter: sisteHendelse(s) });
    expect(sporene(s.journal)).toEqual(TOMME);
  });

  it('et dokument som er rettet, teller med det rettingen sier', () => {
    const s = paaberopt();
    s.send('TE', dokument([KRAVET]));
    s.send('TE', dokument([VARSELET], { retter: sisteHendelse(s) }));
    expect(sporene(s.journal)).toEqual({
      ...TOMME,
      frist: { ...INGENTING, varsel: true },
    });
  });

  const svarPaa = (krav: Journalrad) =>
    dokument([
      {
        ...SVARET,
        svarer_paa: { hendelse: krav.event_id, dato: krav.tidsstempel.slice(0, 10) },
      },
    ]);

  it.each([
    ['et eldre krav', false],
    ['et trukket krav', true],
  ])('et svar på %s teller ikke; et svar på kravet som gjelder, teller', (_, trekkes) => {
    const s = paaberopt();
    s.send('BH', svarPaa(s.send('TE', vederlag(100_000))));
    expect(sporene(s.journal).vederlag.svar).toBe(true);
    if (trekkes) {
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      expect(sporene(s.journal).vederlag.svar, 'uten et nytt krav').toBe(true);
    }
    const gjeldende = s.send('TE', vederlag(200_000));
    expect(sporene(s.journal).vederlag.svar).toBe(false);
    expect(radene(s.journal).rad.vederlag.i_dokument.svar).toBe(false);
    s.send('BH', svarPaa(gjeldende));
    expect(sporene(s.journal).vederlag.svar).toBe(true);
  });
});

describe('raden i rapporten og linja i sakslisten', () => {
  it('begge har det dokumentene har, og resten av dem er lik uten dokumentene (OV-U150 punkt 1)', () => {
    const s = paaberopt();
    s.send('TE', vederlag(100_000));
    const uten = radene(s.journal);
    for (const spor of ['forhold', 'vederlag', 'frist'] as const) {
      expect(uten.rad[spor].i_dokument).toEqual(INGENTING);
      expect(uten.linja[spor].i_dokument).toEqual(INGENTING);
    }
    s.send('BH', dokument([SVARET, VARSELET]));
    const med = radene(s.journal);
    const ventet = {
      forhold: INGENTING,
      vederlag: { ...INGENTING, svar: true },
      frist: { ...INGENTING, varsel: true },
    };
    for (const spor of ['forhold', 'vederlag', 'frist'] as const) {
      expect(med.rad[spor]).toEqual({ ...uten.rad[spor], i_dokument: ventet[spor] });
      expect(med.linja[spor]).toEqual({ ...uten.linja[spor], i_dokument: ventet[spor] });
    }
    expect(med.rad.vederlag.uten_svar).not.toBeNull();
  });
});

it('hendelsen som sier at dokumentet ikke hører til saken, har tidspunktet fra journalen', () => {
  const s = paaberopt();
  s.send('TE', dokument([KRAVET]));
  s.send('TE', { type: 'ikke_i_saken', retter: sisteHendelse(s) });
  const journal = s.journal;
  expect(lesJournal(journal, KJERNE.leserformat).at(-1)).toMatchObject({
    art: 'ikke_i_saken',
    lagtTilAv: 'TE',
    registrert: journal.at(-1)!.tidsstempel,
  });
});
