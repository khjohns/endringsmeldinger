/**
 * Merket ved et krav som er trukket eller falt bort, i rapporten og i sakslisten (MM-U80, MM-U81,
 * MM-U78). Sakene er skrevet av kjernen, så begge visningene leser den samme journalen.
 */
import { describe, expect, it } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { sakslinjen } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { rapportvisning } from '#lib/components/varden/rapporten.ts';
import { krevd } from '#lib/components/varden/saksliste.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import { lagSakslinje } from './sakslinje';

const paaberopelsen: Handling = {
  handling: 'krav',
  spor: 'forhold',
  hovedkategori: 'endring',
  underkategori: 'irregulaer_endring',
};
const vederlaget = (belop: number): Handling => ({
  handling: 'krav',
  spor: 'vederlag',
  kravposter: [{ belop }],
});
const fristen = (dager: number): Handling => ({
  handling: 'krav',
  spor: 'frist',
  frister: [{ frist_id: 1, dager }],
});
const fristvarselet: Handling = { handling: 'varsel', spor: 'frist' };
const trekk = (spor: string): Handling => ({ handling: 'trekk', spor });
const avslaget: Handling = {
  handling: 'brev',
  svar: [{ spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true }],
};
const innsigelsen: Handling = {
  handling: 'brev',
  svar: [{ spor: 'forhold', resultat: 'godkjent', varslet_i_tide: false }],
};
const godtar: Handling = { handling: 'aksept', spor: 'forhold' };

const MERKENE = ['Trukket', 'Falt bort'];

/** Merket ved vederlagskravet og fristkravet, i rapporten og i sakslisten. */
async function merkene(...steg: Handling[]) {
  const bane = minnebane({ sakstittel: 'Saken' });
  const k = await kjoer({ id: 'merkene', rader: [], start: null, steg, kontroller: [] }, bane);
  const [sak] = await k.sakene();
  const v = rapportvisning(
    rapportsvaret(
      [
        {
          sakId: bane.sakId,
          opprettet: '2026-10-01T08:00:00.000Z',
          sakskode: { kode: 'koe', loepenummer: 1 },
          journal: await bane.journal(),
        },
      ],
      new Date('2026-12-22T09:42:00Z'),
      KJERNE
    )
  );
  const rad = v.grupper.flatMap((g) => g.rader)[0]!;
  const linja = lagSakslinje(sakslinjen(sak!.u));
  return {
    rapporten: (['krevdVederlag', 'krevdFrist'] as const).map(
      (kolonne) =>
        v
          .celle(rad, kolonne, 'alle')
          .flatMap((c) => c.linjer.map((l) => l.tekst))
          .find((t) => MERKENE.includes(t)) ?? null
    ),
    sakslisten: (['vederlag', 'frist'] as const).map((spor) => krevd(linja, spor, false)!.merknad),
  };
}

const begge = (vederlag: string | null, frist: string | null) => ({
  rapporten: [vederlag, frist],
  sakslisten: [vederlag?.toLowerCase() ?? null, frist?.toLowerCase() ?? null],
});
const BEGGE_KRAVENE = [paaberopelsen, vederlaget(180_000), fristen(10)];

describe('merket ved et krav som er trukket eller falt bort', () => {
  it('kravet som er trukket for seg, er fortsatt trukket når påberopelsen trekkes etterpå (MM-U80)', async () => {
    const trukket = [...BEGGE_KRAVENE, trekk('vederlag'), trekk('frist')];
    expect(await merkene(...trukket), 'før påberopelsen er trukket').toEqual(
      begge('Trukket', 'Trukket')
    );
    expect(await merkene(...trukket, trekk('forhold'))).toEqual(begge('Trukket', 'Trukket'));
  });

  it('kravet som er trukket for seg, er fortsatt trukket når avslaget på forholdet godtas etterpå (MM-U80)', async () => {
    expect(await merkene(...BEGGE_KRAVENE, trekk('vederlag'), avslaget, godtar)).toEqual(
      begge('Trukket', 'Falt bort')
    );
  });

  it('kravene er falt bort når påberopelsen trekkes, også fristkravet (MM-U81)', async () => {
    expect(await merkene(...BEGGE_KRAVENE), 'før trekket').toEqual(begge(null, null));
    expect(await merkene(...BEGGE_KRAVENE, trekk('forhold'))).toEqual(
      begge('Falt bort', 'Falt bort')
    );
  });

  it('kravene er falt bort når avslaget på forholdet godtas, også fristkravet (MM-U81)', async () => {
    expect(await merkene(...BEGGE_KRAVENE, avslaget), 'før aksepten').toEqual(begge(null, null));
    expect(await merkene(...BEGGE_KRAVENE, avslaget, godtar)).toEqual(
      begge('Falt bort', 'Falt bort')
    );
  });

  it('trekkes bare det ene kravet før påberopelsen, er det trukket og det andre falt bort (MM-U80, MM-U81)', async () => {
    expect(await merkene(...BEGGE_KRAVENE, trekk('frist'), trekk('forhold'))).toEqual(
      begge('Falt bort', 'Trukket')
    );
  });

  it('et nytt krav etter trekket har ikke merke, og faller bort med påberopelsen (MM-U78)', async () => {
    const nytt = [...BEGGE_KRAVENE, trekk('vederlag'), vederlaget(90_000)];
    expect(await merkene(...nytt)).toEqual(begge(null, null));
    expect(await merkene(...nytt, trekk('forhold'))).toEqual(begge('Falt bort', 'Falt bort'));
  });

  it('kravene som falt bort med innsigelsen etter punkt 32.2, er fortsatt falt bort når påberopelsen trekkes (MM-U78)', async () => {
    const godtatt = [...BEGGE_KRAVENE, innsigelsen, godtar];
    expect(await merkene(...godtatt)).toEqual(begge('Falt bort', 'Falt bort'));
    expect(await merkene(...godtatt, trekk('forhold'))).toEqual(begge('Falt bort', 'Falt bort'));
  });

  it('et varsel uten krav følger påberopelsen i rapporten, og har ikke merke i sakslisten (arbeidsvalget i #3686)', async () => {
    expect(await merkene(paaberopelsen, fristvarselet, trekk('forhold'))).toEqual({
      rapporten: [null, 'Falt bort'],
      sakslisten: [null, null],
    });
  });
});
