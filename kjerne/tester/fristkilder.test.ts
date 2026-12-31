/**
 * NS 8407 punkt 33.4, VS-U163 nr. 2, VS-U146 nr. 10 og 17, MM-U2 og MM-U60 nr. 1–2.
 * Gjenles samme kravbrev før og etter at én opplysning om kildene er endret i en kopi.
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { KJERNE } from '../versjon.ts';
import { FRISTKRAV, PAABEROPELSE, sak, type Data } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';

function kravMedVarsler() {
  const s = sak();
  const paaberopelsen = s.send('TE', PAABEROPELSE);
  const dokument = () =>
    s.send('TE', {
      type: 'registrert_brev',
      innhold: [{ art: 'varsel', avsender: 'TE', spor: 'frist', hjemmel: '33.4' }],
      sendt: '2026-09-02',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
  const valgt = dokument();
  const annet = dokument();
  const [punkt] = valgt.data.innhold as { varsel_id: string }[];
  const brev = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const [utsagn] = brev.data.utsagn as { id: string }[];
  const krav = s.send('TE', {
    ...FRISTKRAV,
    innhold: {
      ...FRISTKRAV.innhold,
      viser_til: [{ varsel: punkt.varsel_id, dokument: valgt.event_id, dato: '2026-09-02' }],
    },
  });
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  expect(u.forstaatt).toBe(true);
  const kilder = u.spor.frist.gjeldendeKrav!.innhold.viser_til;
  expect(kilder).toHaveLength(2);
  expect(kilder).toEqual(
    expect.arrayContaining([
      {
        id: punkt.varsel_id,
        hjemmel: '33.4',
        henvisning: { dokument: valgt.event_id, dato: '2026-09-02' },
      },
      {
        id: utsagn.id,
        hjemmel: '33.4',
        henvisning: { hendelse: brev.event_id, dato: '2026-10-05' },
      },
    ])
  );
  const journal = structuredClone(s.journal);
  const [lagret] = journal.at(-1)!.data.krav as Data[];
  const liste = lagret.viser_til as { id: string; henvisning: Data }[];
  return {
    journal,
    lagret,
    liste,
    krav: krav.event_id,
    dokument: liste.find((v) => v.id === punkt.varsel_id)!,
    brev: liste.find((v) => v.id === utsagn.id)!,
    annet: annet.event_id,
    paaberopelse: paaberopelsen.event_id,
  };
}

describe('kildene i det lagrede fristkravet', () => {
  it('både det valgte dokumentet og det tidligere varselsbrevet kan leses', () => {
    kravMedVarsler();
  });

  it.each<[string, (sak: ReturnType<typeof kravMedVarsler>) => void]>([
    ['ukjent varsel i dokumentet', (s) => (s.dokument.id = randomUUID())],
    ['henvisning til feil dokument', (s) => (s.dokument.henvisning.dokument = s.annet)],
    [
      'henvisning til påberopelsen i stedet for varselbrevet',
      (s) => (s.brev.henvisning.hendelse = s.paaberopelse),
    ],
    ['ukjent brev', (s) => (s.brev.henvisning.hendelse = randomUUID())],
    ['feil sendedato for brevet', (s) => (s.brev.henvisning.dato = '2026-10-04')],
    ['dokumentdato etter kravbrevet', (s) => (s.dokument.henvisning.dato = '2026-10-07')],
    ['samme varsel to ganger', (s) => s.liste.push(structuredClone(s.dokument))],
    [
      'manglende henvisning til det tidligere varselsbrevet',
      (s) => s.liste.splice(s.liste.indexOf(s.brev), 1),
    ],
    ['tom kildeliste', (s) => (s.lagret.viser_til = [])],
    ['slettet kildeliste', (s) => delete s.lagret.viser_til],
  ])('saken er ikke forstått ved %s', (_, endre) => {
    const s = kravMedVarsler();
    endre(s);
    const u = utledJournal(s.journal, KJERNE);
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger).toContainEqual(
      expect.objectContaining({
        hendelse: s.krav,
        grunn: expect.stringMatching(/varsel|varsl|viser_til/i),
      })
    );
  });
});
