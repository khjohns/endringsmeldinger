/**
 * Forlengelsene en sak gir fristene i fristtabellen, som en annen sak i samme kontrakt regner
 * fristen fra (GFK-U19, GFK-U26). Avtalt er dagene i en enighet, også en betinget enighet og en
 * enighet ved sammenfall (GR-U7, GR-U38, GR-U39, KA-U77). Godkjent er dagene i første lag i
 * byggherrens gjeldende svar uten enighet. Dagene byggherren bare har godkjent subsidiært, nevnes
 * som ikke tatt med (GFK-U27, GFK-U28, U-15 i BF-20). Fristtabellen i kjøringen er
 * `FRISTTABELLEN`.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from './bane.ts';
import { kjoer, type Forloep } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import {
  forlengelseneIPostene,
  forlengelseneISaken,
  fristenEtterForlengelsene,
} from '../spor/frist/utledning.ts';
import type { Endringsordrepost } from '../typer.ts';

async function lesingen(steg: Handling[]) {
  const forloep: Forloep = { id: 'forlengelser', rader: [], start: null, steg, kontroller: [] };
  const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }));
  return forlengelseneISaken(await k.utledning(), new Set());
}

/** Dagene som forlenger fristen; de som ikke tas med, må være ingen. */
async function forlengelsene(steg: Handling[]) {
  const { tattMed, ikkeTattMed } = await lesingen(steg);
  expect(ikkeTattMed).toEqual([]);
  return tattMed;
}

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
};
// KA-U79: Overtakelse (1) er registrert, «Rekkverket» er bare angitt med navnet.
const FRISTKRAVET: Handling = {
  handling: 'krav',
  spor: 'frist',
  frister: [
    { frist_id: 1, dager: 10 },
    { navn: 'Rekkverket', dager: 4 },
    { frist_id: 2, dager: 6 },
  ],
  navn: 'K-f1',
};
const forholdet = (resultat: string) => ({
  spor: 'forhold',
  navn: 'S-g1',
  resultat,
  varslet_i_tide: true,
});
const fristen = (vurdering: Record<string, unknown> = {}) => ({
  spor: 'frist',
  navn: 'S-f1',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  ...vurdering,
});
const brevet = (...svar: Record<string, unknown>[]): Handling => ({
  handling: 'brev',
  navn: 'D3',
  svar,
});
const AKSEPT: Handling = { handling: 'aksept', spor: 'frist', navn: 'A1' };

describe('forlengelsene i saken (GFK-U26)', () => {
  it('godkjent: dagene i første lag i byggherrens gjeldende svar, for de registrerte fristene', async () => {
    expect(
      await forlengelsene([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('godkjent'), fristen({ dager: 3 })),
      ])
    ).toEqual([
      { fristId: 1, dager: 3, grunnlag: 'godkjent' },
      { fristId: 2, dager: 3, grunnlag: 'godkjent' },
    ]);
  });

  it('avtalt: TE har godtatt svaret (KA-U77)', async () => {
    expect(
      await forlengelsene([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('godkjent'), fristen({ dager: 3 })),
        AKSEPT,
      ])
    ).toEqual([
      { fristId: 1, dager: 3, grunnlag: 'avtalt' },
      { fristId: 2, dager: 3, grunnlag: 'avtalt' },
    ]);
  });

  it('avtalt: byggherren har godkjent alle dagene TE krevde, og partene er enige uten aksept (GR-U7)', async () => {
    expect(
      await forlengelsene([PAABEROPELSE, FRISTKRAVET, brevet(forholdet('godkjent'), fristen())])
    ).toEqual([
      { fristId: 1, dager: 10, grunnlag: 'avtalt' },
      { fristId: 2, dager: 6, grunnlag: 'avtalt' },
    ]);
  });

  it('første lag er null dager når varselet etter § 33.4 kom for sent, så fristen er ikke forlenget, og de subsidiært godkjente dagene nevnes som ikke tatt med (GFK-U27, U-15 i BF-20)', async () => {
    expect(
      await lesingen([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('godkjent'), fristen({ varsel_i_tide: false })),
      ])
    ).toEqual({
      tattMed: [],
      ikkeTattMed: [
        { fristId: 1, dager: 10, grunnlag: 'subsidiaert_i_fristen' },
        { fristId: 2, dager: 6, grunnlag: 'subsidiaert_i_fristen' },
      ],
    });
  });

  it('et nytt krav etter svaret avslutter forlengelsen (HF-U5)', async () => {
    expect(
      await forlengelsene([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('godkjent'), fristen()),
        {
          ...FRISTKRAVET,
          frister: [{ frist_id: 1, dager: 12 }],
          trekker: ['Rekkverket', 'Mekanisk ferdigstillelse'],
          navn: 'K-f2',
        },
      ])
    ).toEqual([]);
  });

  it('et krav uten svar gir ingen forlengelse', async () => {
    expect(await forlengelsene([PAABEROPELSE, FRISTKRAVET])).toEqual([]);
  });

  it('et trukket krav gir ingen forlengelse (KA-U6)', async () => {
    expect(
      await forlengelsene([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('godkjent'), fristen({ dager: 3 })),
        AKSEPT,
        { handling: 'trekk', spor: 'frist' },
      ])
    ).toEqual([]);
  });

  it('subsidiært: et svar uten enighet som er subsidiært til avslaget av forholdet, merkes og forlenger ikke fristen (GFK-U27)', async () => {
    expect(
      await lesingen([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('avslaatt'), fristen({ dager: 3 })),
      ])
    ).toEqual({
      tattMed: [],
      ikkeTattMed: [
        { fristId: 1, dager: 3, grunnlag: 'subsidiaert_til_forholdet' },
        { fristId: 2, dager: 3, grunnlag: 'subsidiaert_til_forholdet' },
      ],
    });
  });

  it('subsidiært: avslår byggherren forholdet etter fristsvaret, tas dagene ut, og fristsvaret er uendret (GFK-U28, GR-U26)', async () => {
    expect(
      await lesingen([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(fristen({ dager: 3 })),
        { handling: 'brev', navn: 'D4', svar: [forholdet('avslaatt')] },
      ])
    ).toEqual({
      tattMed: [],
      ikkeTattMed: [
        { fristId: 1, dager: 3, grunnlag: 'subsidiaert_til_forholdet' },
        { fristId: 2, dager: 3, grunnlag: 'subsidiaert_til_forholdet' },
      ],
    });
  });

  it('avtalt: alle dagene er godkjent subsidiært, og enigheten er betinget (GR-U39)', async () => {
    expect(
      await forlengelsene([PAABEROPELSE, FRISTKRAVET, brevet(forholdet('avslaatt'), fristen())])
    ).toEqual([
      { fristId: 1, dager: 10, grunnlag: 'avtalt' },
      { fristId: 2, dager: 6, grunnlag: 'avtalt' },
    ]);
  });

  it('en enighet uten virkning gir ingen forlengelse: avslaget av forholdet er godtatt (GR-U7, KA-U6)', async () => {
    expect(
      await forlengelsene([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('avslaatt'), fristen()),
        { handling: 'aksept', spor: 'forhold', navn: 'A0' },
      ])
    ).toEqual([]);
  });

  it('en enighet uten virkning gir ingen forlengelse: den påberopte preklusjonen er godtatt, og fristkravet står (GR-U34 punkt 12)', async () => {
    const preklusjon = { ...forholdet('godkjent'), varslet_i_tide: false };
    const steg = [PAABEROPELSE, FRISTKRAVET, brevet(preklusjon, fristen({ dager: 3 }))];
    expect((await lesingen(steg)).ikkeTattMed, 'kontrollsak: før aksepten').toHaveLength(2);
    expect(await lesingen([...steg, { handling: 'aksept', spor: 'forhold', navn: 'A0' }])).toEqual({
      tattMed: [],
      ikkeTattMed: [],
    });
  });

  it('avslaget av forholdet er godtatt, men ikke fristsvaret: dagene har ingen virkning og er ikke et åpent spørsmål (GR-U7, KA-U6)', async () => {
    expect(
      await lesingen([
        PAABEROPELSE,
        FRISTKRAVET,
        brevet(forholdet('avslaatt'), fristen({ dager: 3 })),
        { handling: 'aksept', spor: 'forhold', navn: 'A0' },
      ])
    ).toEqual({ tattMed: [], ikkeTattMed: [] });
  });

  it('avtalt: TE har godtatt svaret før forholdet er avklart, og enigheten er betinget (GR-U7)', async () => {
    expect(
      await forlengelsene([PAABEROPELSE, FRISTKRAVET, brevet(fristen({ dager: 3 })), AKSEPT])
    ).toEqual([
      { fristId: 1, dager: 3, grunnlag: 'avtalt' },
      { fristId: 2, dager: 3, grunnlag: 'avtalt' },
    ]);
  });

  it('ubesvart forhold: en delvis godkjenning uten enighet forlenger ikke fristen (VS-U169, GFK-U29 punkt 8)', async () => {
    expect(await lesingen([PAABEROPELSE, FRISTKRAVET, brevet(fristen({ dager: 3 }))])).toEqual({
      tattMed: [],
      ikkeTattMed: [
        { fristId: 1, dager: 3, grunnlag: 'subsidiaert_til_forholdet' },
        { fristId: 2, dager: 3, grunnlag: 'subsidiaert_til_forholdet' },
      ],
    });
  });
});

describe('fristen etter forlengelsene (GFK-U19)', () => {
  it('summerer dagene som forlenger fristen, for den fristen', () => {
    expect(
      fristenEtterForlengelsene('2026-12-16', 2, [
        { fristId: 2, dager: 3, grunnlag: 'avtalt' },
        { fristId: 2, dager: 4, grunnlag: 'godkjent' },
        { fristId: 1, dager: 30, grunnlag: 'godkjent' },
      ])
    ).toBe('2026-12-23');
  });
});

describe('A11: KOE-saken i en sendt endringsordre og dagene i postene (EO-U41, EO-U50, #2999)', () => {
  const henvisningen: Handling = {
    handling: 'henvisning',
    art: 'inngaar_i_endringsordre',
    fra_sak: '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20',
    fra_hendelse: '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c7d',
    navn: 'H1',
  };
  const enig = [PAABEROPELSE, FRISTKRAVET, brevet(forholdet('godkjent'), fristen())];

  async function utledningen(steg: Handling[]) {
    const forloep: Forloep = { id: 'forlengelser', rader: [], start: null, steg, kontroller: [] };
    return (await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }))).utledning();
  }

  it('enigheten teller i datoen, men saken er tatt ut for fullmakten, når endringsordren ikke gjengir den (EO-U50, punkt 70)', async () => {
    const u = await utledningen([...enig, henvisningen]);
    expect(forlengelseneISaken(u, new Set())).toEqual({
      tattMed: [
        { fristId: 1, dager: 10, grunnlag: 'avtalt', ikkeForFullmakten: true },
        { fristId: 2, dager: 6, grunnlag: 'avtalt', ikkeForFullmakten: true },
      ],
      ikkeTattMed: [],
    });
  });

  it('saken er tatt helt ut når endringsordren gjengir enigheten (EO-U41)', async () => {
    const u = await utledningen([...enig, henvisningen]);
    expect(forlengelseneISaken(u, new Set([u.spor.frist.enighet!.holder]))).toEqual({
      tattMed: [],
      ikkeTattMed: [],
    });
  });

  it('dager byggherren bare har godkjent, er tatt ut (EO-U50)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet(forholdet('godkjent'), fristen({ dager: 3 })),
      henvisningen,
    ]);
    expect(forlengelseneISaken(u, new Set())).toEqual({ tattMed: [], ikkeTattMed: [] });
  });

  it('dagene i postene telles fra endringsordren: avtalt når posten gjengir enigheten, ellers godkjent', () => {
    const post = (dager: number, gjengir?: string): Endringsordrepost => ({
      id: `p${dager}`,
      art: 'post',
      spor: 'frist',
      gjelder: [],
      omtale: 'x',
      frister: [
        { frist_id: 1, navn: 'Overtakelse', dager },
        { navn: 'Rekkverket', dager: 4 },
      ],
      ...(gjengir ? { gjengir } : {}),
    });
    expect(forlengelseneIPostene([post(10, 'aksepten'), post(0), post(7)])).toEqual({
      tattMed: [
        { fristId: 1, dager: 10, grunnlag: 'avtalt' },
        { fristId: 1, dager: 7, grunnlag: 'godkjent' },
      ],
      gjengitt: new Set(['aksepten']),
    });
  });
});
