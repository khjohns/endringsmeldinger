/** #3629, A3. NS 8407 punkt 33.4, VS-U163 nr. 2, VS-U146 nr. 8–11 og 17, OV-U150 nr. 2–3. */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { tilbudte } from '../kommandoer/handlinger.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import {
  fristvarslerHenvisningenKanVelge,
  fristvarslerIDokumenter,
  punktnavnForFristvarsel,
} from '../innganger/varselvalget.ts';
import { varsleneEtterDato } from '../spor/forhold/utledning.ts';
import type { Dokumentpunkt, Journalrad, VarselOmFristen, Vedlegg } from '../typer.ts';
import { varsleneForFristkravet, varsleneForVederlagskravet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, PAABEROPELSE, svar, vederlagskrav } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';
import { dokument, FAST, paaberopt, type Sak, svikt, tekst } from './omleggingsforloep.ts';

const dato = '2026-09-03';
const ny = '2026-09-04';
type Valg = ReturnType<typeof dokument>;
const krav = (...til: Valg[]) => ({
  ...FRISTKRAV,
  innhold: { ...FRISTKRAV.innhold, viser_til: til },
});
const kort = (...til: Valg[]) => ({ type: 'viser_til_varsel', spor: 'frist', til });
const rett = (varsel: string) => ({ type: 'retting_av_varseldato', varsel, til: ny });
const veier = [
  { navn: 'kravbrev', lag: krav },
  { navn: 'kortbrev', lag: kort },
];

function toPunkter(s: Sak) {
  const p = { art: 'varsel', avsender: 'TE', spor: 'frist', hjemmel: '33.4' };
  // Registrert av BH. Det er avsenderen av det enkelte punktet som teller.
  const rad = s.send('BH', {
    type: 'registrert_brev',
    ...SOM_BREV,
    sendt: dato,
    innhold: [p, p, { ...p, avsender: 'BH' }],
    dokumentasjon: [randomUUID()],
  });
  const valg = (i: number) => ({
    dokument: rad.event_id,
    varsel: (rad.data.innhold as Dokumentpunkt[])[i]!.varsel_id!,
    dato,
  });
  return { rad, a: valg(0), b: valg(1), bh: valg(2) };
}

function lagret(rad: Journalrad) {
  return rad.data.krav
    ? (rad.data.krav as { viser_til: VarselOmFristen[] }[])[0]!.viser_til
    : (rad.data.utsagn as { til: VarselOmFristen[] }[])[0]!.til;
}

function fristkilder(s: Sak) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  return varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!).filter(
    (v) => 'dokument' in v.henvisning
  );
}

describe.each(veier)('33.4 i $navn', ({ lag }) => {
  function grunnlag() {
    const s = paaberopt();
    const punkter = toPunkter(s);
    if (lag === kort) s.send('TE', FRISTKRAV);
    return { s, ...punkter };
  }

  it('binder filen én gang, fryser begge ID-ene og retter bare det valgte punktet', () => {
    const { s, rad, a, b } = grunnlag();
    expect(a.varsel).not.toBe(b.varsel);
    expect(fristvarslerIDokumenter(s.u())).toMatchObject([
      { valg: a, punktnavn: 'punkt 1', valgt: false },
      { valg: b, punktnavn: 'punkt 2', valgt: false },
    ]);
    const brev = s.send('TE', lag(b, a));
    const fryst = structuredClone(brev);
    expect(tekst(brev)).toMatch(/punkt 2 i .*punkt 1 i /s);
    expect(punktnavnForFristvarsel(s.u(), b.varsel)).toBe('punkt 2');
    expect(brev.data.dokumentasjon).toEqual(rad.data.dokumentasjon);
    expect(lagret(brev)).toEqual(
      [b, a].map(({ varsel, dokument }) => ({
        id: varsel,
        hjemmel: '33.4',
        henvisning: { dokument, dato },
      }))
    );
    const handlinger = tilbudte(s.u(), 'TE').filter((h) => h.type === 'rette_varseldato');
    for (const v of [a, b])
      expect(handlinger).toContainEqual(
        expect.objectContaining({ gjelder: v.varsel, spor: 'frist' })
      );
    const retting = s.send('TE', rett(b.varsel));
    expect(tekst(retting)).toContain('punkt 2 i ');
    expect(tekst(retting)).not.toContain('punkt 1 i ');
    expect(retting.data.utsagn).toMatchObject([{ varsel: b.varsel, fra: dato, til: ny }]);
    expect(fristkilder(s)).toMatchObject([
      { id: b.varsel, henvisning: { dato: ny } },
      { id: a.varsel, henvisning: { dato } },
    ]);
    expect(s.journal.find((r) => r.event_id === brev.event_id)).toEqual(fryst);
  });

  it('leseren kan skille valg av første og andre punkt med samme dato', () => {
    const { s, a, b } = grunnlag();
    const ett = s.visRad('TE', lag(a))!;
    const to = s.visRad('TE', lag(b))!;
    expect(lagret(ett)[0]!.id).not.toBe(lagret(to)[0]!.id);
    expect(tekst(ett)).not.toBe(tekst(to));
  });

  it('rettingsbrevet identifiserer hvilket av de to varslene som får ny dato', () => {
    const { s, a, b } = grunnlag();
    s.send('TE', lag(a, b));
    const ett = s.visRad('TE', rett(a.varsel))!;
    const to = s.visRad('TE', rett(b.varsel))!;
    expect(tekst(ett)).not.toBe(tekst(to));
  });

  it('avviser ukjent punkt, annet reelt dokument og BH-punkt ved innsending og gjenlesing', () => {
    const { s, a, bh } = grunnlag();
    const annet = dokument(s, '33.4', dato);
    const feil = [{ ...a, varsel: randomUUID() }, { ...a, dokument: annet.dokument }, bh];
    for (const v of feil) expect(s.avvist('TE', lag(v))).toBe('UKJENT_VARSEL');
    const brev = s.send('TE', lag(a));
    expect(s.u().forstaatt).toBe(true);
    for (const v of feil) {
      const journal = structuredClone(s.journal);
      const valgt = lagret(journal.at(-1)!)[0]!;
      valgt.id = v.varsel;
      valgt.henvisning = { dokument: v.dokument, dato };
      const u = utledJournal(journal, KJERNE);
      expect(u.begrensninger).toContainEqual(expect.objectContaining({ hendelse: brev.event_id }));
    }
  });

  it('avviser 30. februar som formfeil før brevet lages', () => {
    const { s, a } = grunnlag();
    expect(s.avvist('TE', lag({ ...a, dato: '2026-02-30' }))).toBe('UGYLDIG_FORM');
  });

  it.each(['mangler', 'har feil innholdssum'])(
    'avviser at kildefilen %s ved gjenlesing',
    (feil) => {
      const { s, a } = grunnlag();
      const brev = s.send('TE', lag(a));
      expect(s.u().forstaatt).toBe(true);
      const journal = structuredClone(s.journal);
      const [fil] = journal.at(-1)!.data.dokumentasjon as Vedlegg[];
      if (feil === 'mangler') delete journal.at(-1)!.data.dokumentasjon;
      else fil!.innhold_sha256 = '0'.repeat(64);
      expect(utledJournal(journal, KJERNE).begrensninger).toContainEqual(
        expect.objectContaining({ hendelse: brev.event_id })
      );
    }
  );
});

it('gjenlesing krever at varsel-ID-en identifiserer ett punkt i dokumentet', () => {
  const s = paaberopt();
  const { a, rad } = toPunkter(s);
  s.send('TE', krav(a));
  expect(s.u().forstaatt).toBe(true);
  const journal = structuredClone(s.journal);
  const kopi = journal.find((r) => r.event_id === rad.event_id)!;
  (kopi.data.innhold as Dokumentpunkt[])[1]!.varsel_id = a.varsel;
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});

it('kortbrev avviser eget vedlegg, krav tillater det i tillegg til kildefilen', () => {
  const s = paaberopt();
  const { a, b, rad } = toPunkter(s);
  const ekstra = randomUUID();
  const brev = s.send('TE', { ...krav(a), dokumentasjon: [ekstra] });
  const filer = brev.data.dokumentasjon as Vedlegg[];
  expect(filer).toHaveLength(2);
  expect(filer).toContainEqual(expect.objectContaining({ vedlegg_id: ekstra }));
  expect(filer).toEqual(expect.arrayContaining(rad.data.dokumentasjon as Vedlegg[]));
  expect(s.avvist('TE', { ...kort(b), dokumentasjon: [ekstra] })).toBe('UGYLDIG_FORM');
  const tillegg = s.send('TE', kort(b));
  expect(tillegg.data.dokumentasjon).toEqual(rad.data.dokumentasjon);
  expect(s.u().forstaatt).toBe(true);
  const journal = structuredClone(s.journal);
  (journal.at(-1)!.data.dokumentasjon as Vedlegg[]).push(
    filer.find((v) => v.vedlegg_id === ekstra)!
  );
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});

it('sen registrering gir valgfri dato til og med kravdagen, også når begge spor tilbyr kortbrev', () => {
  const s = svikt();
  s.send('TE', vederlagskrav([FAST]));
  const brev = s.send('TE', FRISTKRAV);
  const senest = brev.tidsstempel.slice(0, 10);
  const v = dokument(s, '33.4', '2026-10-05');
  expect(tilbudte(s.u(), 'TE').filter((h) => h.type === 'vise_til_varsel')).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ spor: 'vederlag', noekkel: 'vise_til_varsel' }),
      expect.objectContaining({ spor: 'frist', noekkel: 'vise_til_varsel:frist' }),
    ])
  );
  expect(fristvarslerHenvisningenKanVelge(s.u())).toMatchObject([
    { valg: v, senest, fastDato: false },
  ]);
  expect(s.avvist('TE', kort(v))).toBe('VARSEL_ETTER_KRAVET');
  const tillegg = s.send('TE', kort({ ...v, dato: senest }));
  expect(tillegg.data.utsagn).toMatchObject([{ gjelder: s.krav('frist') }]);
  expect(fristkilder(s)).toMatchObject([{ id: v.varsel, henvisning: { dato: senest } }]);
});

describe.each(['vederlag', 'forhold'] as const)('33.4-punkt i frist og %s', (spor) => {
  it.each([true, false])('holder varslene og datoene atskilt, frist først = %s', (fristFoerst) => {
    const s = spor === 'vederlag' ? svikt() : paaberopt();
    const v = dokument(s, '33.4', dato);
    const annet =
      spor === 'vederlag'
        ? vederlagskrav([FAST], { viser_til: [v] })
        : { ...PAABEROPELSE, varsler: [v] };
    for (const k of fristFoerst ? [krav(v), annet] : [annet, krav(v)]) s.send('TE', k);
    const les = () => {
      const u = s.u();
      const k = u.spor[spor].gjeldendeKrav!;
      if (spor === 'vederlag') return varsleneForVederlagskravet(u, k)[0]!;
      const x = varsleneEtterDato(u, k)[0]!;
      return { id: x.id, varsel: x.henvisning.element, dato: x.henvisning.dato };
    };
    const x = les();
    expect(x.id).not.toBe(v.varsel);
    expect(x.varsel).toBe(v.varsel);
    s.send('TE', rett(v.varsel));
    expect(les().dato).toBe(dato);
    expect(fristkilder(s)).toMatchObject([{ id: v.varsel, henvisning: { dato: ny } }]);
    s.send('TE', { ...rett(x.id), til: '2026-09-05' });
    expect(les().dato).toBe('2026-09-05');
    expect(fristkilder(s)).toMatchObject([{ id: v.varsel, henvisning: { dato: ny } }]);
  });
});

it.each([true, false])(
  'begge kortbrev bruker samme 33.4-punkt, frist først = %s',
  (fristFoerst) => {
    const s = svikt();
    const v = dokument(s, '33.4', dato);
    s.send('TE', FRISTKRAV);
    s.send('TE', vederlagskrav([FAST]));
    const penger = { type: 'viser_til_varsel', til: [v] };
    for (const k of fristFoerst ? [kort(v), penger] : [penger, kort(v)]) s.send('TE', k);
    expect(fristkilder(s)).toMatchObject([{ id: v.varsel, henvisning: { dato } }]);
    const u = s.u();
    const [annet] = varsleneForVederlagskravet(u, u.spor.vederlag.gjeldendeKrav!).filter(
      (x) => x.kilde === 'dokument'
    );
    expect(annet).toMatchObject({ dokument: v.dokument, varsel: v.varsel, dato });
    expect(annet!.id).not.toBe(v.varsel);
    s.send('TE', rett(annet!.id));
    expect(fristkilder(s)).toMatchObject([{ id: v.varsel, henvisning: { dato } }]);
  }
);

// VS-U146 nr. 8–9. Annen opprinnelig hjemmel er ikke et ukjent punkt.
// TE påberoper det uttrykkelig som 33.4. Om det var tilstrekkelig er opp til partene.
describe.each(veier)('annen hjemmel i $navn', ({ lag }) => {
  it.each([true, false])('34.1.2-punkt som eget 33.4-varsel, frist først = %s', (fristFoerst) => {
    const s = svikt();
    const v = dokument(s, '34.1.2', dato);
    const penger = vederlagskrav([FAST], { viser_til: [v] });
    if (!fristFoerst) s.send('TE', penger);
    if (lag === kort) s.send('TE', FRISTKRAV);
    expect(s.avvist('TE', lag(v))).toBeNull();
    s.send('TE', lag(v));
    if (fristFoerst) s.send('TE', penger);
    const [f] = fristkilder(s);
    expect(f!.id).not.toBe(v.varsel);
    expect(f).toMatchObject({
      hjemmel: '33.4',
      henvisning: { dokument: v.dokument, element: v.varsel, dato },
    });
    expect(s.avvist('TE', kort(v))).toBe('SAMME_VARSEL');
    expect(fristvarslerHenvisningenKanVelge(s.u())).toEqual([]);
    s.send('TE', rett(f!.id));
    const u = s.u();
    expect(varsleneForVederlagskravet(u, u.spor.vederlag.gjeldendeKrav!)).toMatchObject([
      { id: v.varsel, dato },
    ]);
    expect(fristkilder(s)).toMatchObject([{ id: f!.id, henvisning: { dato: ny } }]);
  });
});

it('annen hjemmel beholder punkt, ID og rettet dato i neste krav og i svaret', () => {
  const s = paaberopt();
  const p = { art: 'varsel', avsender: 'TE', spor: 'vederlag', hjemmel: '34.1.2' };
  const d = s.send('BH', {
    type: 'registrert_brev',
    ...SOM_BREV,
    sendt: dato,
    dokumentasjon: [randomUUID()],
    innhold: [{ ...p, avsender: 'BH' }, p, p],
  });
  const [bh, a, b] = d.data.innhold as Dokumentpunkt[];
  const v = { dokument: d.event_id, varsel: a!.varsel_id!, dato };
  s.send('TE', FRISTKRAV);
  expect(fristkilder(s)).toEqual([]);
  expect(fristvarslerHenvisningenKanVelge(s.u())).toMatchObject([
    { valg: v, hjemmel: '34.1.2', punktnavn: 'punkt 2', varselId: null },
    { punktnavn: 'punkt 3' },
  ]);
  const brev = s.send('TE', kort(v));
  const id = lagret(brev)[0]!.id;
  expect(punktnavnForFristvarsel(s.u(), id)).toBe('punkt 2');
  expect(tekst(brev)).toContain('punkt 2 i ');
  expect(tekst(s.send('TE', rett(id)))).toContain('punkt 2 i ');
  expect(fristvarslerIDokumenter(s.u())).toMatchObject([
    { valg: { ...v, dato: ny }, valgt: true, fastDato: true, varselId: id },
    { valg: { varsel: b!.varsel_id }, valgt: false, fastDato: false, varselId: null },
  ]);
  expect(s.avvist('TE', krav(v))).toBe('VARSELDATOEN_KAN_IKKE_ENDRES');
  expect(s.avvist('TE', krav({ ...v, varsel: id }))).toBe('UKJENT_VARSEL');
  const neste = s.send('TE', krav({ ...v, dato: ny }));
  expect(fristkilder(s)).toEqual([
    { id, hjemmel: '33.4', henvisning: { dokument: d.event_id, element: v.varsel, dato: ny } },
  ]);
  expect(tekst(neste)).toContain('punkt 2 i ');
  for (const endring of [
    { id: randomUUID() },
    { id: v.varsel },
    { id: b!.varsel_id },
    ...[bh!.varsel_id, b!.varsel_id, randomUUID()].map((element) => ({
      henvisning: { dokument: d.event_id, element, dato: ny },
    })),
  ]) {
    const kopi = structuredClone(s.journal);
    const brukt = lagret(kopi.at(-1)!).find((x) => x.id === id)!;
    Object.assign(brukt, endring);
    expect(utledJournal(kopi, KJERNE).forstaatt).toBe(false);
  }
  const svarbrev = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], frist_varsel_ok: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      ),
    ],
  });
  expect(tekst(svarbrev)).toContain('punkt 2 i ');
  expect(tekst(svarbrev)).toContain('4. september 2026');
  expect(s.u().forstaatt).toBe(true);
});
