/** OV-U148 spørsmål 46 nr. 2, VS-U146, VS-U163 punkt 2 og GFK-U53. */
import { randomUUID } from 'node:crypto';
import type { Foresporselshenvisning as F } from '../typer.ts';
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { kravendringen } from '../utledning/kravendring.ts';
import { varsleneForFristkravet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, INNLEGGET, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { paaberopt, tekst, type Sak } from './omleggingsforloep.ts';

it.each([false, true])(
  'trekk av dagene tar ikke bort varselet i første krav når TE krever dager igjen, nytt varsel = %s',
  (nytt) => {
    const s = paaberopt();
    const foerste = s.send('TE', FRISTKRAV);
    const k1 = s.krav('frist');
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const utkast = {
      ...svar('frist', k1, { varslet_i_tide: false }, {}, null),
      spor: 'frist' as const,
    };
    const brev = { type: 'brev', svar: [utkast] };
    expect(s.avvisning('BH', brev)).toBeNull();
    const versjon = s.journal.length;
    const endring = () => kravendringen(s.u(), versjon, [utkast]);
    expect(endring()).toBeNull();
    const andre = s.send(
      'TE',
      nytt
        ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [{ kravet: true }] } }
        : FRISTKRAV
    );
    const k2 = s.krav('frist');
    const foer = structuredClone(s.journal);
    const lest = utledJournal(foer, KJERNE);
    expect(lest.begrensninger).toEqual([]);
    const krav = lest.spor.frist.gjeldendeKrav!;
    expect(krav.id).toBe(k2);
    expect.soft(varsleneForFristkravet(lest, krav)).toEqual([
      { id: k1, hjemmel: '33.4', henvisning: { hendelse: foerste.event_id, dato: '2026-10-03' } },
      ...(nytt
        ? [
            {
              id: k2,
              hjemmel: '33.4',
              henvisning: { hendelse: andre.event_id, dato: '2026-10-05' },
            },
          ]
        : []),
    ]);
    expect.soft(s.avvist('BH', brev)).toBe('KRAVET_BYGGER_PAA_VARSELET');
    expect(s.journal).toEqual(foer);
    expect.soft(endring()).toEqual({ spor: 'frist', varsel: true, hva: 'endret' });
    s.send('TE', { type: 'trekk', spor: 'frist' });
    expect(s.avvisning('BH', brev)).toBeNull();
    expect.soft(endring()).toEqual({ spor: 'frist', varsel: true, hva: 'endret' });
  }
);

it('ved revisjon må BH fortsatt vurdere forespørselen og et nytt svar fra TE stanser godkjenningen', () => {
  const s = paaberopt();
  const rad = s.send('BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Når kan dere beregne dagene?',
  });
  const f = {
    hendelse: rad.event_id,
    element: (rad.data.utsagn as { id: string }[])[0]!.id,
    dato: '2026-10-03',
  };
  s.send('TE', FRISTKRAV);
  const krav = s.krav('frist');
  const vurdering = { ...FRIST_FULLT[0], foresporsler: [f], foresporsel_svar_ok: true };
  s.send('BH', { type: 'brev', svar: [svar('frist', krav, vurdering, FRIST_FULLT[1])] });
  const erstatter = s.u().spor.frist.gjeldendeSvar!.id;
  const foer = structuredClone(s.journal);
  const rev = { type: 'revisjon', erstatter, svar: svar('frist', krav, ...FRIST_FULLT) };
  expect(s.avvisning('BH', rev)).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringMatching(/foresporsel_svar_ok: mangler .*33.6.2/),
  });
  expect(s.journal).toEqual(foer);
  const utkast = svar(
    'frist',
    krav,
    { ...FRIST_FULLT[0], foresporsel_svar_ok: true },
    FRIST_FULLT[1]
  );
  expect(s.avvisning('BH', { ...rev, svar: utkast })).toBeNull();
  const versjon = s.journal.length;
  const endring = () => kravendringen(s.u(), versjon, [{ ...utkast, spor: 'frist', erstatter }]);
  expect(endring()).toBeNull();
  s.send('TE', {
    type: 'foresporselssvar',
    svarer_paa: [f],
    utdypning: 'Vi venter på tegningene.',
  });
  expect(endring()).toEqual({ spor: 'frist', varsel: false, hva: 'endret' });
});

function epost(s: Sak, dato: string, gammel?: F): F {
  const rad = s.send('BH', {
    type: 'registrert_brev',
    korrespondansetype: 'e_post',
    sendt: dato,
    beskrivelse: 'Når kan pelingen begynne?',
    innhold: [
      { avsender: 'BH', art: 'foresporsel', spor: 'frist', ...(gammel && { id: gammel.element }) },
    ],
    ...(gammel && { retter: gammel.hendelse }),
    dokumentasjon: [randomUUID()],
  });
  return { hendelse: rad.event_id, element: (rad.data.innhold as { id: string }[])[0]!.id, dato };
}

it('C5 – en ny henvisning flytter forespørselen for de neste brevene, men bevarer de sendte (OV-U150)', () => {
  const s = sak(undefined, undefined, undefined, undefined, [], 19);
  s.send('TE', PAABEROPELSE);
  const kravbrev = s.send('TE', {
    ...FRISTKRAV,
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 14 }] },
    utdypning: 'Pelingen tar to uker lenger.',
  });
  const krav = s.krav('frist');
  const d1 = epost(s, '2026-10-05');
  for (let i = 0; i < 3; i++) s.send('TE', { ...INNLEGGET, gjelder: kravbrev.event_id });
  const mot = (f: F) =>
    svar(
      'frist',
      krav,
      {
        ...FRIST_FULLT[0],
        dager: 14,
        foresporsler: [f],
        foresporsel_svar_ok: false,
        mener_om_svaret: 'mangler',
      },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
  const opprinnelig = s.send('BH', { type: 'brev', svar: [mot(d1)] });
  expect(opprinnelig.tidsstempel.slice(0, 10)).toBe('2026-10-25');
  const s1 = s.u().spor.frist.gjeldendeSvar!.id;
  const foer = structuredClone(s.journal);
  const ny = (f: F) => ({
    type: 'revisjon',
    erstatter: s.u().spor.frist.gjeldendeSvar!.id,
    svar: mot(f),
  });
  const lest = () => utledJournal(structuredClone(s.journal), KJERNE);
  const etter = [{ id: krav, dato: '2026-10-20', frister: [{ dager: 14 }] }];
  const d2 = epost(s, '2026-10-22', d1);
  expect(lest().spor.frist.foresporsler).toMatchObject([
    { hendelse: d1.hendelse, sendt: d1.dato, etterfoelgendeKrav: etter },
  ]);
  const andre = s.send('BH', ny(d2));
  expect(tekst(andre)).toMatch(/e-post[^.]*22\. oktober 2026/);
  const s2 = s.u().spor.frist.gjeldendeSvar!.id;
  expect(lest().spor.frist.foresporsler).toMatchObject([
    { hendelse: d2.hendelse, sendt: d2.dato, etterfoelgendeKrav: [] },
  ]);
  const d3 = epost(s, '2026-10-05', d2);
  expect(d3.element).toBe(d1.element);
  s.send('BH', ny(d3));
  const u = lest();
  expect(u.begrensninger).toEqual([]);
  expect(u.spor.frist.foresporsler).toMatchObject([
    { hendelse: d3.hendelse, sendt: d1.dato, etterfoelgendeKrav: etter },
  ]);
  expect(u.varsleneVedSvaret[s1]).toContainEqual(
    expect.objectContaining({ hjemmel: '33.6.2', sendt: d1.dato, kilde: 'dokument' })
  );
  expect(u.varsleneVedSvaret[s2]).toContainEqual(
    expect.objectContaining({ hjemmel: '33.6.2', sendt: d2.dato, kilde: 'dokument' })
  );
  expect(tekst(opprinnelig)).toMatch(/e-post[^.]*5\. oktober 2026/);
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
});

it('datoen skiller ikke e-post fra et brev samme dag, både hendelse og punkt må stemme', () => {
  const s = paaberopt();
  const rad = s.send('BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Når kan dere beregne dagene?',
  });
  const f = {
    hendelse: rad.event_id,
    element: (rad.data.utsagn as { id: string }[])[0]!.id,
    dato: '2026-10-03',
  };
  const d = epost(s, f.dato);
  const begrunn = (h: F) => ({
    type: 'foresporselssvar',
    svarer_paa: [h],
    utdypning: 'Vi venter på tegningene.',
  });
  const feil = { ...f, hendelse: d.hendelse };
  const foer = structuredClone(s.journal);
  expect(s.avvisning('TE', begrunn(feil))).toMatchObject({
    regel: 'INGEN_FORESPORSEL',
    melding: expect.stringMatching(/forespørsel/i),
  });
  expect(s.journal).toEqual(foer);
  s.send('TE', begrunn(f));
  expect(s.u().begrensninger).toEqual([]);
  const kopi = structuredClone(s.journal);
  (kopi.at(-1)!.data.utsagn as { svarer_paa: F[] }[])[0]!.svarer_paa = [feil];
  const lest = utledJournal(kopi, KJERNE);
  expect(lest.forstaatt).toBe(false);
  expect(lest.begrensninger).toContainEqual(
    expect.objectContaining({ grunn: expect.stringMatching(/byggherrens forespørsel/) })
  );
});
