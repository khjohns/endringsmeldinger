import { describe, expect, it } from 'vitest';
import { lesSaken } from '../proeve/leser.ts';
import { innsigelseneMot, TAPER_KRAVET } from '../proeve/kommando.ts';
import { vederlaget } from '../proeve/utfall.ts';
import type { Vederlagskrav } from '../proeve/format.ts';
import { lagSaken } from './proevesak.ts';
import { Oversetter } from './proevemodell/oversett.ts';
import * as modell from './proevemodell/utfall.ts';

const FORLOEP = Number(process.env.FORLOEP ?? 150);
const STEG = 12;

/** Pseudotilfeldige tall med et fast frø, så et avvik kan kjøres igjen. */
function tilfeldig(froe: number) {
  let s = froe;
  const neste = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const tall = (n: number) => Math.floor(neste() * n);
  return { tall, ja: (p: number) => neste() < p, velg: <T>(x: readonly T[]) => x[tall(x.length)]! };
}
type Terning = ReturnType<typeof tilfeldig>;

function krav(r: Terning, s: ReturnType<typeof lagSaken>) {
  const { varsler, stilling } = s.saken();
  const valgt = (h: string) => {
    const mulige = varsler.filter((v) => v.hjemmel === h).map((v) => v.id);
    const fra = mulige.length && r.ja(0.8) ? [r.velg(mulige)] : ['dette_brevet'];
    return mulige.length && r.ja(0.2) ? [...new Set([...fra, 'dette_brevet'])] : fra;
  };
  const forrige = stilling.vederlag.krav?.poster ?? [];
  return {
    type: 'send_brev',
    krav: {
      poster: Array.from({ length: 1 + r.tall(3) }, (_, i) => {
        const saerskilt = r.ja(0.5);
        return {
          ...(forrige[i] && r.ja(0.7) ? { id: forrige[i]!.id } : {}),
          betegnelse: `P${i + 1}`,
          beskrivelse: 'Arbeid',
          beloep: 1 + r.tall(3),
          ...(saerskilt ? { saerskilt: 'produktivitet' } : {}),
          varsler: {
            '34.1.2': valgt('34.1.2'),
            ...(saerskilt ? { '34.1.3': valgt('34.1.3') } : {}),
          },
        };
      }),
    },
  };
}

function svar(r: Terning, s: ReturnType<typeof lagSaken>, k: Vederlagskrav) {
  const { paaberopt } = s.saken().stilling.forhold;
  const alt = r.ja(0.3);
  const varsler = (k.varsler ?? []).map((v) => {
    const poster = k.poster.filter((p) => p.varsler?.includes(v.id)).map((p) => p.id);
    const mener = alt ? 'ingen' : r.velg(['ingen', 'for_sent', 'mangler'] as const);
    return {
      varsel: v.id,
      mener,
      ...(mener !== 'ingen' && r.ja(0.4) ? { poster: [r.velg(poster)] } : {}),
    };
  });
  const poster = k.poster.map((p) => {
    const krevd = p.oppgjoersform === 'tilbud' ? p.beloep : 0;
    const ellers = alt || r.ja(0.4) ? krevd : r.tall(krevd + 1);
    const ledd = innsigelseneMot(p, { krav: k.id, varsler, poster: [] }, k.varsler ?? [])
      .map(([h]) => h)
      .filter((h) => !TAPER_KRAVET.has(h));
    return {
      post: p.id,
      ellers,
      ...(ledd.length
        ? { hvis: Object.fromEntries(ledd.map((h) => [h, r.tall(ellers + 1)])) }
        : {}),
    };
  });
  return {
    type: 'send_brev',
    svar: {
      ...(r.ja(0.4)
        ? { forhold: { paaberopelse: paaberopt!.id, resultat: r.velg(['godkjent', 'avslaatt']) } }
        : {}),
      vederlag: { krav: k.id, varsler, poster },
    },
  };
}

describe('prøven mot utfallsdelen i modellen (#3498)', () => {
  it(`gir det samme utfallet etter hvert brev i ${FORLOEP} tilfeldige forløp`, () => {
    const sett = { brev: 0, godtatt: 0, godkjent: 0, uten: 0, dokument: 0 };
    for (let froe = 1; froe <= FORLOEP; froe++) {
      const r = tilfeldig(froe);
      const s = lagSaken();
      s.send('TE', 2, {
        type: 'send_brev',
        paaberopelse: {
          hovedkategori: 'svikt',
          underkategori: 'medvirkning',
          klar_over_forholdet: '2026-10-01',
        },
        ...(r.ja(0.7) ? { varsler: [{ hjemmel: '34.1.2' }] } : {}),
      });
      for (let i = 0; i < STEG; i++) {
        const { vederlag } = s.saken().stilling;
        const dag = 3 + i;
        const valg = r.tall(10);
        const foer = s.journal.length;
        const ut =
          valg === 0
            ? s.send('TE', dag, {
                type: 'send_brev',
                varsler: [{ hjemmel: '34.1.3', utgifter: 'produktivitet' }],
              })
            : valg === 1
              ? s.send('TE', dag, {
                  type: 'legg_til_dokument',
                  sendt: '2026-10-02',
                  korrespondansetype: 'e_post',
                  innhold: [
                    { avsender: r.velg(['TE', 'BH']), art: r.velg(['godtakelse', 'svar', 'krav']) },
                  ],
                })
              : valg < 4 || !vederlag.krav
                ? s.send('TE', dag, krav(r, s))
                : valg < 7 && vederlag.svar && !vederlag.aksept
                  ? s.send('TE', dag, { type: 'send_brev', aksept: { svar: vederlag.svar.id } })
                  : s.send('BH', dag, svar(r, s, vederlag.krav));
        expect(s.journal.length, `frø ${froe}, steg ${i}: ${ut}`).toBe(foer + 1);
        sammenlign(s.journal, `frø ${froe}, steg ${i}`, sett);
      }
    }
    expect(
      Object.values(sett).every((n) => n > 50),
      JSON.stringify(sett)
    ).toBe(true);
    if (process.env.FORLOEP) process.stderr.write(`${JSON.stringify(sett)}\n`);
  });
});

function sammenlign(
  journal: Parameters<typeof lesSaken>[0],
  hvor: string,
  sett: Record<string, number>
) {
  const saken = lesSaken(journal);
  const o = new Oversetter(saken);
  let m = modell.NY_SAK;
  let krav: Vederlagskrav | null = null;
  for (const b of saken.brev) {
    m = modell.etter(m, o.brev(b, krav));
    krav = (b.krav?.find((k) => k.spor === 'vederlag') as Vederlagskrav | undefined) ?? krav;
  }
  const vaart = vederlaget(saken.stilling);
  const modellens = modell.sammenfall(m.vederlaget);
  sett[saken.hendelser.at(-1)!.type]!++;
  sett[vaart.sammenfall ? vaart.grunn : 'uten']!++;
  expect(
    vaart.sammenfall
      ? vaart.poster.map((e) => ({
          navn: o.nr(e.post),
          oppgjoer: 'beloep' in e.enige_om ? e.enige_om.beloep : 0,
        }))
      : null,
    hvor
  ).toEqual(modellens);
}
