/**
 * Kravet mot et bestridt fradrag, utenom bevis-sakene F-3231-1 til F-3231-5: kravet om tilbud i et
 * svar utenfor rekken, og meldingene som sier hvordan totalentreprenøren kan gå videre (#3231).
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import { NYTTELAST_I_VEDERLAGET } from '../spor/vederlag/kommando.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';
import type { Utledning } from '../utledning/typer.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, MAALMODELL, type Forloep } from './kjoerer.ts';

type Steg = Forloep['steg'][number];
type Post = Record<string, unknown>;

const bevissak = (id: string): Forloep => MAALMODELL.forlop.find((f) => f.id === id)!;

/** KOE-2 etter de `antall` første stegene i bevis-saken `id` og stegene i `mer`. */
async function koe2(id: string, antall: number, mer: Steg[] = []): Promise<Utledning> {
  const forloep = bevissak(id);
  const baner = forloep.saker!.map(({ kode, tittel }) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
  });
  const steg = [...forloep.steg.slice(0, antall), ...mer];
  await kjoer({ ...forloep, steg, kontroller: [] }, minnebane(), { saker: baner });
  const i = forloep.saker!.findIndex((s) => s.kode === 'KOE-2');
  return utled(lesJournal(await baner[i].journal(), KJERNE.leserformat), KJERNE.regler);
}

/** Avvisningen av kravpostene i et krav fra løsningen, med ID-en til en kravpost fra før i `post`. */
function avvisningen(u: Utledning, ...poster: Post[]) {
  const kjente = [...u.spor.vederlag.krav, ...u.spor.vederlag.kravUtenforRekken].flatMap(
    (k) => k.innhold.kravposter as { id: string; betegnelse: string }[]
  );
  const kravposter = poster.map(({ post, ...p }) => ({
    ...(post ? { id: kjente.find((k) => k.betegnelse === post)!.id } : {}),
    beskrivelse: 'Arbeidet i fradraget',
    ...p,
  }));
  return NYTTELAST_I_VEDERLAGET.kravsperre(
    { type: 'krav', spor: 'vederlag', innhold: { kravposter } },
    sakenPaaDagen(u, null),
    '2026-09-25'
  );
}

const ETTER_ENHETSPRISER = { oppgjoersform: 'enhetspriser' };
const fastSum = (beloep: number) => ({ oppgjoersform: 'tilbud', beloep });

it('byggherren ba om tilbud i et svar sendt før det gjeldende, og kravposten kan ha fast sum (EO-U69, OV-U103)', async () => {
  const svar = (navn: string, post: Post, mer: Post = {}): Steg => ({
    handling: 'brev',
    sak: 'KOE-2',
    navn,
    svar: [
      { spor: 'forhold', navn: `${navn}-g`, resultat: 'godkjent' },
      {
        spor: 'vederlag',
        navn: `${navn}-v`,
        kravposter: [{ post: 'P1', metode_akseptert: false, ...post }],
      },
    ],
    ...mer,
  });
  const gjeldende: Steg[] = [
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'vederlag',
      navn: 'K2-v1',
      kravposter: [ETTER_ENHETSPRISER],
      sendt: '2026-09-20',
    },
    { handling: 'tiden_gaar', til: '2026-09-25' },
    svar('D2', { oensket_metode: 'regningsarbeid' }),
  ];
  const uten = await koe2('F-3231-1', 4, gjeldende);
  expect(avvisningen(uten, { post: 'P1', ...fastSum(40000) })?.regel).toBe(
    'KRAV_MOT_FRADRAGET_MED_BELOEP'
  );
  const med = await koe2('F-3231-1', 4, [
    ...gjeldende,
    svar('D1', { krever_tilbud: true }, { sendt: '2026-09-22' }),
  ]);
  expect(med.spor.vederlag.svarUtenforRekken).toHaveLength(1);
  expect(avvisningen(med, { post: 'P1', ...fastSum(40000) })).toBeNull();
});

describe('meldingen sier hvordan totalentreprenøren kan gå videre (docs/sprak.md)', () => {
  it('en ny kravpost med fast sum mot et fradrag uten beløp', async () => {
    const u = await koe2('F-3231-1', 4);
    expect(avvisningen(u, ETTER_ENHETSPRISER, fastSum(40000))?.melding).toBe(
      'KOE-en bestrider et fradrag uten beløp, så kravpost nr. 2 kan ikke ha fast sum. Send den etter enhetspriser eller regningsarbeid. Ber byggherren om et tilbud for kravposten, kan den sendes med fast sum.'
    );
  });

  it('en fast sum som økes mot et fradrag uten beløp', async () => {
    const u = await koe2('F-3231-3', 5);
    expect(
      avvisningen(u, { post: 'P1', ...fastSum(45000) }, { post: 'P2', ...ETTER_ENHETSPRISER })
        ?.melding
    ).toBe(
      'KOE-en bestrider et fradrag uten beløp, så beløpet i kravposten P1 kan stå på 40\u00a0000\u00a0kr eller settes ned, men ikke økes. Krever totalentreprenøren mer, sendes kravposten etter enhetspriser eller regningsarbeid. Ber byggherren om et tilbud for kravposten, kan den sendes med fast sum.'
    );
  });

  it('en kravpost uten fast sum mot et fradrag med beløp', async () => {
    const u = await koe2('F-3231-4', 5);
    const p2 = { post: 'P2', ...fastSum(20000) };
    expect(avvisningen(u, { post: 'P1', oppgjoersform: 'regningsarbeid' }, p2)?.melding).toBe(
      'KOE-en bestrider et fradrag med beløp, så kravposten P1 må ha fast sum. Oppgi beløpet totalentreprenøren krever i tillegg. Kravposten kan også stå uendret, etter enhetspriser uten justering.'
    );
    expect(
      avvisningen(u, { post: 'P1', ...ETTER_ENHETSPRISER }, p2, ETTER_ENHETSPRISER)?.melding
    ).toBe(
      'KOE-en bestrider et fradrag med beløp, så kravpost nr. 3 må ha fast sum. Oppgi beløpet totalentreprenøren krever i tillegg.'
    );
  });
});
