import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { sak, PAABEROPELSE, FRISTKRAV, svar } from '../../kjerne/tester/brevsak.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

it.each([true, false])(
  'C5 – fullmakten bygger på forespørselen BH valgte i svaret, i tide %s',
  (ok) => {
    const s = sak(
      undefined,
      undefined,
      undefined,
      undefined,
      [{ fristId: 1, nummer: '2', navn: 'Overtakelse' }],
      19
    );
    s.send('TE', PAABEROPELSE);
    const k = s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: 14 }] } });
    expect(k.tidsstempel).toContain('2026-10-20');
    const foer = structuredClone(k);
    const d = s.send('BH', {
      type: 'registrert_brev',
      korrespondansetype: 'e_post',
      sendt: '2026-10-05',
      beskrivelse: 'Tegninger til fasaden',
      innhold: [{ avsender: 'BH', art: 'foresporsel', spor: 'frist' }],
      dokumentasjon: [randomUUID()],
    });
    const henvisning = {
      hendelse: d.event_id,
      element: (d.data.innhold as { id: string }[])[0]!.id,
      dato: '2026-10-05',
    };
    const vurderinger = {
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      frister: [{ dager: 14 }],
      foresporsler: [henvisning],
      foresporsel_svar_ok: ok,
    };
    const nytt = {
      ...svar('frist', s.krav('frist'), vurderinger, {
        resultat: ok ? 'godkjent' : 'avslaatt',
        godkjent_dager: ok ? 14 : 0,
      }),
      spor: 'frist' as const,
    };
    const brev = { type: 'brev', svar: [nytt] };
    expect(s.avvisning('BH', brev)).toBeNull();
    const frister = new Map([
      [1, { dato: '2026-10-31', dagmulktbelagt: true, sats: 5000, tattMed: [], ikkeTattMed: [] }],
    ]);
    expect(fullmaktsverdi([nytt], s.u(), frister, KJERNE.regler)).toMatchObject({
      beloep: 60000,
      frister: [{ fristId: 1, dager: 14, hverdager: 12, verdi: 60000 }],
    });
    s.send('BH', brev);
    expect(s.journal.find((r) => r.event_id === k.event_id)).toEqual(foer);
  }
);
