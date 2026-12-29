/**
 * Forløp A–E fra modellforslaget mot kjernen i minnet (#304, #273). Samme
 * bevis-saker går gjennom testbasen i `sprakprove/kjernelagring/lagring.test.ts`.
 */

import { FRISTVARSLER, proevFristvarselet } from './fristvarsel334.ts';
import { describe, expect, it } from 'vitest';
import { minnebane } from './bane.ts';
import { avvikFraFormatet, utenAvsnitt } from './formatprove.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, MAALMODELL } from './kjoerer.ts';

describe('forløp A–E i minnet', () => {
  it.each(FRISTVARSLER)('33.4 – $navn', async (tilfelle) => {
    await proevFristvarselet(minnebane({ opprettet: '2026-09-17T07:00:00Z' }), tilfelle);
  });

  it.each(MAALMODELL.forlop.map((f) => [f.id, f] as const))('%s', async (_id, forloep) => {
    const bane = minnebane();
    // #3175: de andre sakene i forløpet, med koden, som i brukerforløpene (#3057).
    const saker = (forloep.saker ?? []).map(({ kode, tittel }) => {
      const sakskode = sakskodeFra(kode);
      return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
    });
    const k = await kjoer(forloep, bane, {
      paastand: (holder, melding) => expect(holder, melding).toBe(true),
      saker,
    });
    const andre = await Promise.all(saker.map((s) => s.journal()));
    // 7.1.2: hver rad kjernen skrev, har formen i skriveformatet.
    const skrevet = [await bane.journal(), ...andre]
      .flat()
      .filter((r) => k.skrevet.includes(r.event_id));
    expect(skrevet.flatMap(avvikFraFormatet)).toEqual([]);
    // LV-U3: hvert utsagn i et brev appen sendte, står i brevteksten. #3139: brevet med
    // endringsordren har postene i punktene til endringsordren.
    const eo = new Set(
      [...k.saker].filter(([kode]) => kode.startsWith('EO-')).map(([, x]) => x.sakId)
    );
    expect(skrevet.filter((r) => !eo.has(r.sak_id)).flatMap(utenAvsnitt)).toEqual([]);
  });
});
