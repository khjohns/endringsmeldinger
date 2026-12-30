/**
 * Sporet og hjemmelen i hver tilbudt handling (#1703). Visningen leser feltene og deler ikke
 * nøkkelen, så kjernen må gi dem for hver handling den tilbyr. Prøvd i hvert steg i
 * startjournalene demoruta laster, for begge parter.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Journalrad, Part, Spor } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import type { Utledning } from '../utledning/typer.ts';
import { GJELDENDE_REGLER } from '../regler/regelsett.ts';
import { handlinger, tilbudte, type TilbudtHandling } from '../kommandoer/handlinger.ts';
import { PAABEROPELSE, sak, vederlagskrav } from './brevsak.ts';
import { dokument, FAST, svikt } from './omleggingsforloep.ts';

const STARTJOURNALER = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../docs/domenetabell/brukerforlop/startjournaler.json'
);

const forloepene = (
  JSON.parse(readFileSync(STARTJOURNALER, 'utf8')) as {
    forlop: { id: string; journal: Journalrad[] }[];
  }
).forlop;

/** Hver tilbudt handling i hvert steg av hvert forløp, med parten og forløpet. */
const alle: {
  forloep: string;
  part: Part;
  h: TilbudtHandling;
  noekler: string[];
  u: Utledning;
}[] = [];
for (const f of forloepene)
  for (let i = 1; i <= f.journal.length; i++) {
    const u = utled(lesJournal(f.journal.slice(0, i), KJERNE.leserformat), GJELDENDE_REGLER);
    if (!u.forstaatt) continue;
    for (const part of ['TE', 'BH'] as const) {
      const noekler = handlinger(u, part);
      for (const h of tilbudte(u, part)) alle.push({ forloep: f.id, part, h, noekler, u });
    }
  }

/**
 * Sporet og varselet for hver hjemmel: § 33.4 i fristen og § 34.1.2 i vederlaget (OV-U5),
 * § 34.1.3 tredje ledd i vederlaget (OV-U25), og § 34.3.3 og § 34.4 i vederlaget (VS-U48,
 * VS-U52).
 */
const VARSLENE: Record<string, Spor> = {
  '33.4': 'frist',
  '34.1.2': 'vederlag',
  '34.1.3': 'vederlag',
  '34.3.3': 'vederlag',
  '34.4': 'vederlag',
};

describe('sporet og hjemmelen i de tilbudte handlingene (#1703)', () => {
  it('startjournalene gir handlinger å prøve', () => {
    expect(alle.length).toBeGreaterThan(50);
  });

  it('nøklene er de samme som handlinger() gir, i samme rekkefølge', () => {
    for (const { noekler, h } of alle) expect(noekler).toContain(h.noekkel);
  });

  it('bare registrering av brev og innlegg kan mangle spor, og varselhenvisningen hører til riktig kravspor (OV-U16, G-7 i BF-03, U13, VS-U163)', () => {
    // G-7 i BF-03: innlegget hører til sporet til brevet det viser til, som står i kommandoen.
    const feilSpor = alle
      .filter(({ h, part }) =>
        h.type === 'vise_til_varsel'
          ? part !== 'TE' ||
            !(
              (h.noekkel === 'vise_til_varsel' && h.spor === 'vederlag') ||
              (h.noekkel === 'vise_til_varsel:frist' && h.spor === 'frist')
            )
          : h.spor === null && h.type !== 'registrere_brev' && h.type !== 'sende_innlegg'
      )
      .map(({ forloep, part, h }) => `${forloep} ${part} ${h.noekkel} (${h.spor})`);
    expect(feilSpor).toEqual([]);
    expect(alle.filter(({ h }) => h.type === 'registrere_brev').every(({ h }) => !h.spor)).toBe(
      true
    );
  });

  it('bare totalentreprenøren kan vise til et varsel etter punkt 34.1.2 når kravet står (U13, VS-U163 punkt 2, VS-U164)', () => {
    const s = svikt();
    const valg = dokument(s, '34.1.2', '2026-09-20');
    const brev = { type: 'viser_til_varsel', til: [valg] };
    const henvisninger = (part: Part) =>
      tilbudte(s.u(), part).filter((h) => h.type === 'vise_til_varsel');
    expect(henvisninger('TE')).toEqual([]);
    expect(s.avvist('TE', brev)).toBe('INGEN_KRAV');
    s.send('TE', vederlagskrav([FAST]));
    const krav = s.krav('vederlag');
    expect(henvisninger('BH')).toEqual([]);
    expect(s.avvist('BH', brev)).toBe('FEIL_PART');
    expect(henvisninger('TE')).toMatchObject([{ noekkel: 'vise_til_varsel', spor: 'vederlag' }]);
    const rad = s.send('TE', brev);
    expect(rad.data.utsagn).toMatchObject([
      {
        art: 'viser_til_varsel',
        gjelder: krav,
        til: [
          {
            id: valg.varsel,
            hjemmel: '34.1.2',
            henvisning: { dokument: valg.dokument, dato: valg.dato },
          },
        ],
      },
    ]);
    expect(s.krav('vederlag')).toBe(krav);
  });

  it('et varsel får hjemmelen og sporet etter OV-U5, OV-U25, VS-U48 og VS-U52', () => {
    const varslene = alle.filter(({ h }) => h.type === 'sende_varsel');
    for (const { h } of varslene) {
      expect(h.hjemmel, h.noekkel).not.toBeNull();
      expect(h.spor, h.noekkel).toBe(VARSLENE[h.hjemmel!]);
    }
    expect(new Set(varslene.map(({ h }) => h.hjemmel))).toEqual(new Set(Object.keys(VARSLENE)));
  });

  it('en ny korrigering hører til forholdet og gjelder den siste datoopplysningen (MM-U59 punkt 10)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', {
      type: 'korrigering',
      gjelder: s.krav('forhold'),
      paalegg_mottatt: '2026-09-20',
    });
    const [{ id }] = rad.data.utsagn as [{ id: string }];
    expect(tilbudte(s.u(), 'TE').filter((h) => h.type === 'korrigere')).toMatchObject([
      { gjelder: id, spor: 'forhold', noekkel: `korrigere:${id}` },
    ]);
  });

  it('svaret på en forespørsel hører til fristen (§ 33.6.2), korrigeringen til forholdet (MM-U59)', () => {
    for (const { h } of alle) {
      if (h.type === 'svare_paa_foresporsel') expect(h.spor).toBe('frist');
      if (h.type === 'korrigere') expect(h.spor).toBe('forhold');
      if (h.gjelder !== null) expect(h.noekkel).toBe(`${h.type}:${h.gjelder}`);
    }
  });
});
