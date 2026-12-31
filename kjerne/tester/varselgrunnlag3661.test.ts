/** De sju varselforløpene i #3659. Dato, dokument og fil prøves hver for seg (VS-U146 punkt 17, VS-U173, VS-U174). */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad } from '../typer.ts';
import { varsleneForVederlagskravet } from '../utledning/varslene.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { PAABEROPELSE, sak, vederlagskrav } from './brevsak.ts';
import { SVIKT } from './innsigelsessak.ts';
import { DELVIS, FAST, postene, type Sak, svarVederlag, tekst } from './omleggingsforloep.ts';

const SENDT = '2026-09-20';
const KRAV = vederlagskrav([FAST]);
const VARSEL = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };
const TREKK = { type: 'trekk', spor: 'vederlag' };
function varslene(s: Sak, nr = -1) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  return varsleneForVederlagskravet(u, u.spor.vederlag.krav.at(nr)!);
}

const filer = (rad: Journalrad) =>
  (rad.data.dokumentasjon as { vedlegg_id: string }[]).map((v) => v.vedlegg_id);

function leggTil(s: Sak, foer?: { dokument: string; punkt: string }) {
  const fil = randomUUID();
  const rad = s.send('TE', {
    type: 'registrert_brev',
    sendt: SENDT,
    innhold: [
      {
        avsender: 'TE',
        art: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.1.2',
        gjelder: 'Fundament',
        ...(foer && { id: foer.punkt }),
      },
    ],
    ...(foer
      ? { retter: foer.dokument, korrespondansetype: 'e_post', beskrivelse: SOM_BREV.beskrivelse }
      : SOM_BREV),
    dokumentasjon: [fil],
  });
  const [punkt] = rad.data.innhold as { id: string; varsel_id: string }[];
  return {
    dokument: rad.event_id,
    punkt: punkt!.id,
    fil,
    valg: { dokument: rad.event_id, varsel: punkt!.varsel_id, dato: SENDT },
  };
}

function medBrev() {
  const s = sak(undefined, undefined, undefined, undefined, [], 1);
  s.send('TE', SVIKT, true);
  const brev = leggTil(s);
  const krav = s.send('TE', vederlagskrav([FAST], { viser_til: [brev.valg] }));
  const post = { ...FAST, id: postene(s)[0]!.id, beloep: 140000 };
  return { s, brev, krav, post };
}

it('D-F1: 34.1.2 i dokument, et lagret krav tåler samme dag, men ikke et senere varsel', () => {
  const { s } = medBrev();
  const krav = s.journal.at(-1)!;
  const [k] = krav.data.krav as { viser_til: { henvisning: { dato: string } }[] }[];
  const h = k!.viser_til[0]!.henvisning;
  h.dato = '2026-10-02';
  expect(varslene(s)).toMatchObject([{ dato: '2026-10-02' }]);
  h.dato = '2026-10-03';
  expect(utledJournal(s.journal, KJERNE).begrensninger).toContainEqual(
    expect.objectContaining({
      hendelse: krav.event_id,
      grunn: expect.stringContaining('datert etter vederlagskravet'),
    })
  );
});

it('V trekk: det nye kravet bygger både på det trukne kravet og på varselet etterpå', () => {
  const s = sak();
  s.send('TE', SVIKT);
  const krav = s.send('TE', KRAV);
  s.send('TE', TREKK);
  const eget = s.send('TE', VARSEL);
  s.send('TE', KRAV);
  expect(varslene(s)).toMatchObject([
    { dokument: krav.event_id, dato: '2026-10-03' },
    { dokument: eget.event_id, dato: '2026-10-05' },
  ]);
});

it('V feil fil: uttrykkelig valg av det opprinnelige varselet bruker den rettede fila bare i det nye brevet', () => {
  const { s, brev, krav, post } = medBrev();
  const rettet = leggTil(s, brev);
  const neste = s.send('TE', vederlagskrav([post], { viser_til: [brev.valg] }));
  expect(varslene(s)).toMatchObject([
    { id: brev.valg.varsel, dokument: rettet.dokument, dato: SENDT },
  ]);
  expect(filer(neste)).toEqual([rettet.fil]);
  expect(filer(krav)).toEqual([brev.fil]);
  expect(varslene(s, 0)).toMatchObject([{ dokument: brev.dokument }]);
});

it('V6: varselet som følger med uten nytt valg har samme fil i vedlegg og brev etter retting', () => {
  const { s, brev, post } = medBrev();
  const rettet = leggTil(s, brev);
  const neste = s.send('TE', vederlagskrav([post]));
  expect(filer(neste)).toEqual([rettet.fil]);
  expect(tekst(neste)).toContain('e-post av 20. september 2026');
  expect(varslene(s)).toMatchObject([
    { id: brev.valg.varsel, dokument: rettet.dokument, dato: SENDT },
  ]);
});

it('V7: et kort brev om flere varsler kan ikke legge til et varsel sendt etter kravet', () => {
  const s = sak();
  s.send('TE', SVIKT);
  s.send('TE', KRAV, true);
  const id = (rad: Journalrad) => (rad.data.utsagn as { id: string }[])[0]!.id;
  const a = id(s.send('TE', VARSEL, true));
  const b = id(s.send('TE', VARSEL));
  const kort = s.send('TE', { type: 'viser_til_varsel', til: [{ varsel: a }, { varsel: b }] });
  expect(varslene(s)).toHaveLength(3);
  s.journal.at(-2)!.tidsstempel = '2026-10-04T10:00:00.000Z';
  kort.tidsstempel = '2026-10-05T10:00:00.000Z';
  const [u] = kort.data.utsagn as { til: { henvisning: { dato: string } }[] }[];
  u!.til[1]!.henvisning.dato = '2026-10-04';
  expect(s.u().begrensninger).toContainEqual(
    expect.objectContaining({
      hendelse: kort.event_id,
      grunn: expect.stringContaining('datert etter vederlagskravet'),
    })
  );
});

it('V8: ved endring kan det trukne kravet ikke skjule et senere fritt varsel', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', KRAV);
  s.send('TE', TREKK);
  expect(datoeneVedVarselet(s.u(), '34.1.2').varselet).toBeNull();
  const eget = s.send('TE', VARSEL);
  s.send('TE', KRAV);
  expect(varslene(s)).toMatchObject([{ dokument: eget.event_id, dato: '2026-10-05' }]);
  expect(datoeneVedVarselet(s.u(), '34.1.2').varselet).toMatchObject({
    dokument: eget.event_id,
    dato: '2026-10-05',
  });
});

it('R2: svaret 5. oktober bruker e-posten som lå til grunn 4. oktober. Kravet 2. oktober beholder brevet', () => {
  const { s, brev, krav, post } = medBrev();
  const rettet = leggTil(s, brev);
  const neste = s.send('TE', vederlagskrav([post]));
  const svar = svarVederlag(
    s,
    { P1: { ...DELVIS, hvis_for_sent: 0 } },
    { hovedkrav_varslet_i_tide: false }
  );
  expect(tekst(krav)).toContain('brev av 20. september 2026');
  for (const rad of [neste, svar]) expect(tekst(rad)).toContain('e-post av 20. september 2026');
  expect(varslene(s, 0)).toMatchObject([{ dokument: brev.dokument }]);
  expect(varslene(s, 1)).toMatchObject([{ dokument: rettet.dokument }]);
  const u = s.u();
  expect(datoeneVedVarselet(u, '34.1.2', u.spor.vederlag.krav[0]!.id).varselet?.dokument).toBe(
    brev.dokument
  );
  expect(datoeneVedVarselet(u, '34.1.2').varselet?.dokument).toBe(rettet.dokument);
  const id = u.spor.vederlag.gjeldendeSvar!.id;
  const historisk = u.varsleneVedSvaret[id];
  expect(historisk).toContainEqual(
    expect.objectContaining({
      hjemmel: '34.1.2',
      kilde: 'dokument',
      dokument: rettet.dokument,
      element: brev.valg.varsel,
      sendt: SENDT,
    })
  );
  const etterSvaret = leggTil(s, rettet);
  expect(s.u().varsleneVedSvaret[id]).toEqual(historisk);
  expect(datoeneVedVarselet(s.u(), '34.1.2').varselet?.dokument).toBe(etterSvaret.dokument);
});

it('to dokumenter med samme dato og filnavn følger hver sin henvisning, også etter retting', () => {
  const s = sak();
  s.send('TE', SVIKT);
  const sammeFilnavn = (foer?: ReturnType<typeof leggTil>) => {
    const brev = leggTil(s, foer);
    const [fil] = s.journal.at(-1)!.data.dokumentasjon as { filnavn: string }[];
    fil!.filnavn = 'varsel.pdf';
    return brev;
  };
  const a = sammeFilnavn();
  const b = sammeFilnavn();
  const krav = s.send('TE', vederlagskrav([FAST], { viser_til: [a.valg, b.valg] }));
  const rettet = sammeFilnavn(a);
  const post = { ...FAST, id: postene(s)[0]!.id, beloep: 140000 };
  const neste = s.send('TE', vederlagskrav([post]));
  expect(filer(krav)).toEqual([a.fil, b.fil]);
  expect(filer(neste)).toEqual([rettet.fil, b.fil]);
  expect(varslene(s)).toMatchObject([
    { id: a.valg.varsel, dokument: rettet.dokument, dato: SENDT },
    { id: b.valg.varsel, dokument: b.dokument, dato: SENDT },
  ]);
});
