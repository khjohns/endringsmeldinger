/**
 * NS 8407 punkt 33.1, 33.4, 33.6.1 og 33.6.2. Resultat 7 og 12 i #3629.
 * VS-U169 endrer VS-U165. Innsigelsene som gir tap, har ett felles tall per frist.
 */
import { expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, svar } from './brevsak.ts';
import { type Sak, forhold, godta, svikt, tekst } from './omleggingsforloep.ts';

function medKrav(toFrister = false, foresporsel = false) {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  const henvisning: { hendelse: string; element: string; dato: string }[] = [];
  if (foresporsel) {
    // TE begrunner etter bokstav b før spesifiseringen. Begge innsigelsene kan gjøres gjeldende.
    const rad = s.send('BH', {
      type: 'foresporsel',
      gjelder: 'Når blir tegningene klare?',
      spor: 'frist',
      hjemmel: '33.6.2',
    });
    const [p] = rad.data.utsagn as { id: string }[];
    henvisning.push({ hendelse: rad.event_id, element: p!.id, dato: '2026-10-04' });
    s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: henvisning,
      utdypning: 'Vi venter på nye tegninger.',
    });
  }
  const frister = [{ navn: 'Overtakelse', dager: 14 }];
  if (toFrister) frister.push({ navn: 'Delfrist', dager: 5 });
  const rad = s.send('TE', {
    ...FRISTKRAV,
    innhold: { frister },
    utdypning: 'Tegningene kom to uker for sent.',
  });
  const [k] = rad.data.krav as { frister: { id: string }[] }[];
  const id = k!.frister.map((f) => f.id);
  return { s, id, henvisning };
}

const motVarsel = { frist_varsel_ok: false, vilkar_oppfylt: true, spesifisert_krav_ok: true };
const motBegge = { ...motVarsel, spesifisert_krav_ok: false };
const avslag = { resultat: 'avslaatt', godkjent_dager: 0 };
const fire = { resultat: 'delvis_godkjent', godkjent_dager: 4 };
const fem = { resultat: 'godkjent', godkjent_dager: 5 };
const fjorten = { resultat: 'godkjent', godkjent_dager: 14 };

function brev(
  { s, id }: ReturnType<typeof medKrav>,
  vurdering: Data,
  frister: Data[],
  resultat: Data[]
) {
  const rader = resultat.map((r, i) => ({ gjelder: id[i], ...r }));
  return {
    type: 'brev',
    svar: [svar('frist', s.krav('frist'), { ...vurdering, frister }, { frister: rader })],
  };
}

function standpunktene(rad: Journalrad) {
  const [svar] = rad.data.svar as { standpunkter: Data[] }[];
  return svar!.standpunkter;
}

function dagene(rad: Journalrad) {
  return standpunktene(rad).filter((p) => p.art === 'dager');
}

function godtatt(s: Sak, frister: { gjelder: string; dager: number }[]) {
  const rad = godta(s, 'frist');
  const poster = frister.map(({ gjelder, dager }) => ({ gjelder, godtatt: { dager } }));
  expect(rad.data.utsagn).toMatchObject([{ utfall: { poster } }]);
  expect(
    utledJournal(structuredClone(s.journal), KJERNE).spor.frist.enighet?.grunnlag.utfall.frister
  ).toEqual(frister);
  return rad;
}

it('dagene står i standpunktet også uten innsigelse, og manglende dager kan ikke hentes fra utregningen (FM-50, MM-U2)', () => {
  const k = medKrav();
  const rad = k.s.send(
    'BH',
    brev(k, { ...motVarsel, frist_varsel_ok: true }, [{ dager: 14 }], [fjorten])
  );
  expect(k.s.u().forstaatt).toBe(true);
  expect(dagene(rad)).toMatchObject([{ gjelder: k.id[0], dager: 14 }]);
  const endret = structuredClone(k.s.journal);
  delete dagene(endret.at(-1)!)[0]!.dager;
  expect(utledJournal(endret, KJERNE).begrensninger).toMatchObject([
    { grunn: expect.stringMatching(/dager.*mangler/) },
  ]);
});

it('ett felles tall på 4 dager ved tap, 8 etter punkt 33.6.1 og ellers 14 (VS-U163, VS-U169)', () => {
  const k = medKrav(false, true);
  const v = { ...motBegge, foresporsel_svar_ok: false, foresporsler: k.henvisning };
  const tall = { hvis_tapt: 4, dager_maatte_forstaa: 8, dager: 14 };
  const kommando = brev(k, v, [tall], [fire]);
  const vist = k.s.visRad('BH', kommando);
  const rad = k.s.send('BH', kommando);
  expect(tekst(rad)).toBe(tekst(vist!));
  expect(dagene(rad)).toMatchObject([{ gjelder: k.id[0], ...tall }]);
  const oevrige = standpunktene(rad).filter((p) => p.art !== 'dager');
  expect(
    oevrige
      .filter((p) => p.i_tide === false)
      .map((p) => p.hjemmel)
      .sort()
  ).toEqual(['33.4', '33.6.1', '33.6.2']);
  for (const p of oevrige) {
    expect(p).not.toHaveProperty('hvis_tapt');
    expect(p).not.toHaveProperty('maatte_forstaa');
  }
  for (const hjemmel of ['33.4', '33.6.2', '33.6.1']) expect(tekst(rad)).toContain(hjemmel);
  expect(tekst(rad)).toMatch(/\b4 dager\b/);
  expect(tekst(rad)).toMatch(/\b8 dager\b/);
  expect(tekst(rad)).toMatch(/\b14 dager\b/);
  const aksept = godtatt(k.s, [{ gjelder: k.id[0]!, dager: 4 }]);
  const [a] = aksept.data.utsagn as {
    utfall: { poster: { innsigelser: { hjemmel: string }[] }[] };
  }[];
  expect(a!.utfall.poster[0]!.innsigelser.map((i) => i.hjemmel).sort()).toEqual([
    '33.4',
    '33.6.1',
    '33.6.2',
  ]);
  expect(tekst(aksept)).toMatch(/\b4 dager\b/);
});

it.each(['mangler', 'for_sent', 'for_sent_og_mangler'])(
  'D-14 – byggherren velger «%s» etter 33.4, med ett tall for tapet (VS-U146 punkt 14, VS-U169)',
  (mener) => {
    const k = medKrav();
    const rad = k.s.send(
      'BH',
      brev(k, { ...motVarsel, mener_om_varselet: mener }, [{ dager: 14, hvis_tapt: 4 }], [fire])
    );
    expect(dagene(rad)).toMatchObject([{ gjelder: k.id[0], dager: 14, hvis_tapt: 4 }]);
    const innsigelser = k.s
      .u()
      .spor.frist.gjeldendeSvar!.standpunkter.filter(
        (p) => p.art === 'rettidighet' && p.hjemmel === '33.4'
      );
    expect(innsigelser).toHaveLength(1);
    expect(innsigelser[0]).toMatchObject({ iTide: false, mener });
    const aksept = godtatt(k.s, [{ gjelder: k.id[0]!, dager: 4 }]);
    for (const b of [rad, aksept]) {
      expect(tekst(b)).toContain('33.4');
      expect(tekst(b)).toMatch(/\b4 dager\b/);
      expect(tekst(b).includes('mangler')).toBe(mener !== 'for_sent');
      expect(tekst(b).includes('for sent')).toBe(mener !== 'mangler');
    }
  }
);

it('9 ved tap kan ikke overstige de 8 dagene etter punkt 33.6.1, men 8 ved tap er gyldig (VS-U146 punkt 15, VS-U169)', () => {
  const k = medKrav();
  const kommando = (hvisTapt: number) =>
    brev(
      k,
      motBegge,
      [{ dager: 14, dager_maatte_forstaa: 8, hvis_tapt: hvisTapt }],
      [{ resultat: 'delvis_godkjent', godkjent_dager: 8 }]
    );
  const foer = structuredClone(k.s.journal);
  expect.soft(k.s.avvisning('BH', kommando(9))).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringMatching(
      /hvis_tapt.*(?:flere|overstig|høyere|større|høyst).*(?:måtte forstå|dager_maatte_forstaa|33\.6\.1)/i
    ),
  });
  expect(k.s.journal).toEqual(foer);
  expect(k.s.avvisning('BH', kommando(8))).toBeNull();
});

it.each([false, true])(
  'D-16 – delfristen er uttrykkelig unntatt fra 33.4 (%s), ellers er utelatt tall 0 (VS-U165, VS-U169)',
  (unntatt) => {
    const k = medKrav(true);
    const delfrist = { dager: 5, ...(unntatt && { gjelder_ikke: ['33.4'] }) };
    const rad = k.s.send(
      'BH',
      brev(k, motVarsel, [{ dager: 14, hvis_tapt: 4 }, delfrist], [fire, unntatt ? fem : avslag])
    );
    expect(dagene(rad)).toMatchObject([
      { gjelder: k.id[0], dager: 14, hvis_tapt: 4 },
      { gjelder: k.id[1], ...delfrist },
    ]);
    expect(tekst(rad)).toContain('Delfrist');
    expect(tekst(rad).includes('gjelder ikke')).toBe(unntatt);
    godtatt(k.s, [
      { gjelder: k.id[0]!, dager: 4 },
      { gjelder: k.id[1]!, dager: unntatt ? 5 : 0 },
    ]);
  }
);

it('RS-26 – 33.4 og 33.6.1 gjelder bare overtakelsen, og delfristen beholder 5 dager', () => {
  const k = medKrav(true);
  const frister = [
    { dager: 14, dager_maatte_forstaa: 6 },
    { dager: 5, gjelder_ikke: ['33.4', '33.6.1'] },
  ];
  const rad = k.s.send('BH', brev(k, motBegge, frister, [avslag, fem]));
  expect(dagene(rad)).toMatchObject(frister);
  expect(tekst(rad)).toMatch(/\b6 dager\b/);
  const aksept = godtatt(k.s, [
    { gjelder: k.id[0]!, dager: 0 },
    { gjelder: k.id[1]!, dager: 5 },
  ]);
  const [a] = aksept.data.utsagn as { utfall: { poster: Data[] } }[];
  expect(a!.utfall.poster[1]).not.toHaveProperty('innsigelser');
});

it.each([
  ['RS-27', false, false, true],
  ['RS-29', true, true, true],
  ['RS-40', false, true, false],
] as const)(
  '%s – uten hindring blir det 0 dager, også når BH angir 14 dersom det var hindring',
  (_, varsel, foresporsel, spesifisering) => {
    const k = medKrav(false, foresporsel);
    const v = {
      frist_varsel_ok: !varsel,
      spesifisert_krav_ok: !spesifisering,
      vilkar_oppfylt: false,
      ...(foresporsel && { foresporsel_svar_ok: false, foresporsler: k.henvisning }),
    };
    const tall = { dager: 14, ...(spesifisering && { dager_maatte_forstaa: 6 }) };
    const rad = k.s.send('BH', brev(k, v, [tall], [avslag]));
    expect.soft(dagene(rad)).toMatchObject([{ gjelder: k.id[0], ...tall }]);
    expect(tekst(rad)).toMatch(
      /ikke til grunn at fremdriften er hindret|ikke har hindret fremdriften/i
    );
    expect(tekst(rad)).toMatch(/\b14 dager\b/);
    if (spesifisering) expect(tekst(rad)).toMatch(/\b6 dager\b/);
    godtatt(k.s, [{ gjelder: k.id[0]!, dager: 0 }]);
  }
);

it.each([
  ['33.4', '33.6.2'],
  ['33.6.2', '33.4'],
])(
  'unntak fra punkt %s på delfristen lar innsigelsen etter punkt %s stå (VS-U165, VS-U169)',
  (unntatt, staar) => {
    const k = medKrav(true, true);
    const v = { ...motVarsel, foresporsel_svar_ok: false, foresporsler: k.henvisning };
    const delfrist = { dager: 5, hvis_tapt: 2, gjelder_ikke: [unntatt] };
    const to = { resultat: 'delvis_godkjent', godkjent_dager: 2 };
    const rad = k.s.send('BH', brev(k, v, [{ dager: 14, hvis_tapt: 4 }, delfrist], [fire, to]));
    expect(dagene(rad)[1]).toMatchObject({ gjelder: k.id[1], ...delfrist });
    const aksept = godtatt(k.s, [
      { gjelder: k.id[0]!, dager: 4 },
      { gjelder: k.id[1]!, dager: 2 },
    ]);
    const [a] = aksept.data.utsagn as { utfall: { poster: Data[] } }[];
    expect(a!.utfall.poster[1]).toMatchObject({ innsigelser: [{ hjemmel: staar }] });
  }
);

it('uten et eget tall er det 0 dager ved tap etter punkt 33.4 (VS-U169)', () => {
  const k = medKrav();
  const rad = k.s.send('BH', brev(k, motVarsel, [{ dager: 14 }], [avslag]));
  expect(tekst(rad)).toContain('Byggherren mener derfor at kravet om fristforlengelse er tapt.');
  godtatt(k.s, [{ gjelder: k.id[0]!, dager: 0 }]);
});

it.each([-3, 2.5])('tallet ved tap kan ikke være %s dager (VS-U169, punkt 33.5)', (hvisTapt) => {
  const k = medKrav();
  const kommando = (tall: number) => brev(k, motVarsel, [{ dager: 14, hvis_tapt: tall }], [fire]);
  const foer = structuredClone(k.s.journal);
  expect.soft(k.s.avvisning('BH', kommando(hvisTapt))).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringMatching(/hvis_tapt.*(?:helt|negativ|minst 0)/i),
  });
  expect(k.s.journal).toEqual(foer);
  expect(k.s.avvisning('BH', kommando(4))).toBeNull();
});
