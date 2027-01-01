/** Byggherrens svar gjennom godkjenningen: underskriften (GFK-U34 punkt 6) og brevene det gjelder. */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { blankettrammeI } from '../format/leser.ts';
import { rammetekst } from '../frosset/brevhode.ts';
import { maaGodkjennes } from '../kommandoer/godkjenning.ts';
import { forhaandsvis, forhaandsvistBrev, vurder } from '../kommandoer/skriving.ts';
import type { Brevhode, Godkjenning, Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { INNLEGGET, KOE_17, PAABEROPELSE, sak, svar } from './brevsak.ts';

const HODE: Brevhode = {
  prosjektnavn: 'Nye Eksempel skole',
  kontraktsnavn: 'Totalentreprise',
  websak_saksnummer: null,
  avsender: { navn: 'Ola Berg', organisasjon: 'Byggherren KF' },
  mottaker: { navn: 'Per Moen', stilling: null, organisasjon: 'Totalentreprenøren AS' },
  kopi: [],
};
const GODKJENNING: Godkjenning = {
  utarbeidetAv: { navn: 'Kari Lund', stilling: 'Prosjektleder' },
  godkjentAv: { navn: 'Ola Berg', stilling: null },
};

const medPaaberopelse = () => {
  const s = sak(undefined, undefined, undefined, HODE);
  s.send('TE', PAABEROPELSE);
  return s;
};
const avslaget = (s: ReturnType<typeof sak>) => ({
  type: 'brev',
  svar: [
    svar(
      'forhold',
      s.krav('forhold'),
      { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
      {},
      'Pålegget var ikke en endring.'
    ),
  ],
});
const kontekst = (godkjenning?: Godkjenning) => ({
  sakId: medPaaberopelse().journal[0]!.sak_id,
  aktoerId: 'bh',
  part: 'BH' as const,
  teamId: null,
  sakskode: KOE_17,
  kontraktsforkortelse: 'K201',
  brevhode: HODE,
  kontraktsfrister: [],
  endringsordren: undefined,
  tidspunkt: () => new Date('2026-10-05T10:00:00Z'),
  nyId: randomUUID,
  ...(godkjenning ? { godkjenning } : {}),
});
const brevet = (kommando: unknown, journal: Journalrad[], godkjenning?: Godkjenning) => {
  const utfall = forhaandsvis(kommando, kontekst(godkjenning), journal, KJERNE);
  if (!utfall.godtatt) expect.fail(JSON.stringify(utfall));
  return utfall.hendelser[0]!;
};

describe('underskriften i et godkjent svar', () => {
  it('har den som utarbeidet svaret og godkjenneren, med stillingen som er oppgitt, og linjen om godkjenningen', () => {
    const s = medPaaberopelse();
    expect(blankettrammeI(brevet(avslaget(s), s.journal, GODKJENNING))!.underskrift).toEqual({
      overskrift: 'For Byggherren KF',
      navn: [
        { etikett: 'Utarbeidet av', navn: 'Kari Lund', stilling: 'Prosjektleder', telefon: null },
        { etikett: 'Godkjent av', navn: 'Ola Berg', stilling: null, telefon: null },
      ],
      bekreftelse: 'Dokumentet er elektronisk godkjent.',
    });
  });

  it('uten godkjenning står avsenderen alene, uten linjen', () => {
    const s = medPaaberopelse();
    expect(blankettrammeI(brevet(avslaget(s), s.journal))!.underskrift).toEqual({
      overskrift: 'For Byggherren KF',
      navn: [{ etikett: null, navn: 'Ola Berg', stilling: null, telefon: null }],
      bekreftelse: null,
    });
  });

  it('i et brev som ikke er en blankett, står det samme på hver sin linje', () => {
    const ramme = (g?: Godkjenning) =>
      rammetekst(HODE, 'BH', null, [], '5. oktober 2026', g).underskrift;
    expect(ramme(GODKJENNING)).toEqual([
      'Utarbeidet av Kari Lund, Prosjektleder',
      'Godkjent av Ola Berg',
      'Dokumentet er elektronisk godkjent.',
    ]);
    expect(ramme()).toEqual(['Ola Berg']);
  });

  it('et svar som selv oppgir en godkjenning, avvises når serveren ikke har en (GFK-U34 punkt 1)', () => {
    const s = medPaaberopelse();
    const kommando = avslaget(s);
    const send = (vist?: Godkjenning, faktisk?: Godkjenning) =>
      vurder(
        { ...kommando, ...forhaandsvistBrev(brevet(kommando, s.journal, vist)) },
        kontekst(faktisk),
        s.journal,
        KJERNE,
        new Map()
      );
    expect(send(GODKJENNING)).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'ANNEN_BREVTEKST' },
    });
    expect(send(undefined, GODKJENNING)).toMatchObject({
      godtatt: false,
      avvisning: { regel: 'ANNEN_BREVTEKST' },
    });
    expect(send(GODKJENNING, GODKJENNING)).toMatchObject({ godtatt: true });
    expect(send()).toMatchObject({ godtatt: true });
  });
});

describe('brevene som går gjennom godkjenningen (GFK-U34 punkt 1 og 2)', () => {
  it('byggherrens svar gjør det, også et avslag', () => {
    const s = medPaaberopelse();
    expect(maaGodkjennes(brevet(avslaget(s), s.journal))).toBe(true);
  });

  it('byggherrens innlegg og totalentreprenørens brev gjør det ikke', () => {
    const s = medPaaberopelse();
    expect(maaGodkjennes(s.journal[1]!)).toBe(false);
    expect(maaGodkjennes(s.send('BH', { ...INNLEGGET, gjelder: s.journal[1]!.event_id }))).toBe(
      false
    );
  });

  it('et svar i et dokument gjør det ikke (OV-U150 punkt 1)', () => {
    const s = medPaaberopelse();
    const dokumentet = s.send('BH', {
      type: 'registrert_brev',
      innhold: [{ avsender: 'BH', art: 'svar', spor: 'forhold' }],
      sendt: '2026-10-02',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    expect(maaGodkjennes(dokumentet)).toBe(false);
  });
});
