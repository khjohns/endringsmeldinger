/**
 * Kravet mot et bestridt fradrag, utenom bevis-sakene F-3231-1 til F-3231-8: kravet om tilbud i svaret
 * før det gjeldende, og meldingene som sier hvordan totalentreprenøren kan gå videre (#3231).
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import { NYTTELAST_I_VEDERLAGET } from '../spor/vederlag/kommando.ts';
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
  const kjente = u.spor.vederlag.krav.flatMap(
    (k) => k.innhold.kravposter as { id: string; betegnelse: string }[]
  );
  const kravposter = poster.map(({ post, ...p }) => ({
    ...(post ? { id: kjente.find((k) => k.betegnelse === post)!.id } : {}),
    beskrivelse: 'Arbeidet i fradraget',
    ...p,
  }));
  return NYTTELAST_I_VEDERLAGET.kravsperre(
    { type: 'krav', spor: 'vederlag', innhold: { kravposter } },
    u
  );
}

const ETTER_ENHETSPRISER = { oppgjoersform: 'enhetspriser' };
const fastSum = (beloep: number) => ({ oppgjoersform: 'tilbud', beloep });

it('byggherren ba om tilbud i svaret før det gjeldende, og kravposten kan ha fast sum (EO-U69, OV-U103)', async () => {
  const krav: Steg = {
    handling: 'krav',
    sak: 'KOE-2',
    spor: 'vederlag',
    navn: 'K2-v1',
    kravposter: [ETTER_ENHETSPRISER],
  };
  const svar = (handling: 'brev' | 'revisjon', post: Post): Steg => {
    const vurderingene = {
      spor: 'vederlag',
      kravposter: [{ post: 'P1', metode_akseptert: false, ...post }],
    };
    return handling === 'brev'
      ? { handling, sak: 'KOE-2', svar: [{ spor: 'forhold', resultat: 'godkjent' }, vurderingene] }
      : { handling, sak: 'KOE-2', ...vurderingene };
  };
  const regningsarbeid = { oensket_metode: 'regningsarbeid' };
  const uten = await koe2('F-3231-1', 4, [krav, svar('brev', regningsarbeid)]);
  expect(avvisningen(uten, { post: 'P1', ...fastSum(40000) })?.regel).toBe(
    'KRAV_MOT_FRADRAGET_MED_BELOEP'
  );
  const med = await koe2('F-3231-1', 4, [
    krav,
    svar('brev', { krever_tilbud: true }),
    svar('revisjon', regningsarbeid),
  ]);
  expect(med.spor.vederlag.svar).toHaveLength(2);
  expect(avvisningen(med, { post: 'P1', ...fastSum(40000) })).toBeNull();
});

describe('meldingen sier hvordan totalentreprenøren kan gå videre (docs/sprak.md)', () => {
  it('en ny kravpost med fast sum mot et fradrag uten beløp', async () => {
    const u = await koe2('F-3231-1', 4);
    expect(avvisningen(u, ETTER_ENHETSPRISER, fastSum(40000))?.melding).toBe(
      'KOE-en bestrider et fradrag uten beløp, så kravpost nr. 2 kan ikke ha fast sum. Send den etter enhetspriser eller regningsarbeid. Ber byggherren om et tilbud for kravposten, kan den sendes med fast sum.'
    );
  });

  it('en ny kravpost uten fast sum mot et fradrag med beløp', async () => {
    const u = await koe2('F-3231-4', 4);
    expect(avvisningen(u, fastSum(20000), ETTER_ENHETSPRISER)?.melding).toBe(
      'KOE-en bestrider et fradrag med beløp, så kravpost nr. 2 må ha fast sum. Oppgi beløpet totalentreprenøren krever i tillegg.'
    );
    expect(avvisningen(u, fastSum(20000)), 'kontrollsak').toBeNull();
  });
});
