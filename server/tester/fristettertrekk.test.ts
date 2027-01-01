/** F2011l (#3629, kommentar 8180442692), VS-U88 punkt 12–15 og GFK-U24. */
import { expect, it } from 'vitest';
import { FRISTKRAV, PAABEROPELSE, sak, SAK, svar } from '../../kjerne/tester/brevsak.ts';
import { tekst } from '../../kjerne/tester/omleggingsforloep.ts';
import { innholdIFristen } from '../../kjerne/spor/frist/format.ts';
import { forlengelseneISakene } from '../../kjerne/utledning/forlengelsene.ts';
import { fristtabellsvaret } from '../../kjerne/spor/frist/visning.ts';
import { rapporten } from '../../kjerne/utledning/rapport.ts';
import { sakslinjen } from '../../kjerne/utledning/visning.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fristgrunnlaget, fullmaktsverdi } from '../fullmakt.ts';
import type { Fristtabell } from '../kontraktsfrister.ts';

const tabell: Fristtabell = {
  kontraktssum: null,
  satser: { overtakelsesfrist: { beloepPerDag: 5000 }, delfrist: null },
  frister: [
    {
      fristId: 7,
      navn: 'Overtakelse',
      nummer: null,
      dato: '2026-10-31',
      dagmulktbelagt: true,
      fristtype: 'overtakelsesfrist',
      delensVerdi: null,
      sats: 5000,
    },
  ],
};

it.each(['tabellen', 'navnet alene'])(
  'nytt krav etter trekk, TE angir Overtakelse med %s (F2011l)',
  (valg) => {
    const s = sak(undefined, undefined, undefined, undefined, tabell.frister, 9);
    s.send('TE', PAABEROPELSE);
    const foerste = s.send('TE', {
      ...FRISTKRAV,
      innhold: { frister: [{ frist_id: 7, dager: 14 }] },
    });
    const foer = structuredClone(foerste);
    const gammel = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister[0]!;
    expect(foerste.tidsstempel).toContain('2026-10-10');
    expect(tekst(foerste)).toContain('14 dager');
    const trekk = s.send('TE', { type: 'trekk', spor: 'frist' });
    expect(trekk.tidsstempel).toContain('2026-10-11');
    expect(s.u().spor.frist.gjeldendeKrav).toBeNull();

    const registrert = valg === 'tabellen';
    const ny = registrert ? { frist_id: 7, dager: 10 } : { navn: 'Overtakelse', dager: 10 };
    const brev = s.send('TE', { ...FRISTKRAV, innhold: { frister: [ny] } });
    expect(brev.tidsstempel).toContain('2026-10-12');
    expect(tekst(brev)).toMatch(/Overtakelse\s+10 dager/);
    const krav = s.u().spor.frist.gjeldendeKrav!;
    const frist = innholdIFristen(krav).frister[0]!;
    expect(frist).toMatchObject({ navn: 'Overtakelse', dager: 10 });
    if (registrert) expect(frist).toMatchObject({ frist_id: 7, id: gammel.id });
    else {
      expect(frist.frist_id).toBeUndefined();
      expect(frist.id).not.toBe(gammel.id);
    }

    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    const fristsvar = {
      ...svar(
        'frist',
        krav.id,
        {
          frist_varsel_ok: true,
          spesifisert_krav_ok: true,
          vilkar_oppfylt: true,
          frister: [{ dager: 10 }],
        },
        { resultat: 'godkjent', godkjent_dager: 10 }
      ),
      spor: 'frist' as const,
    };
    const grunnlag = fristgrunnlaget(tabell, { tattMed: [], ikkeTattMed: [] }, []);
    const verdi = fullmaktsverdi([fristsvar], s.u(), grunnlag.frister, KJERNE.regler);
    // Blant dagene 1.–10. november er 1. og 8. søndager.
    expect(verdi.beloep).toBe(registrert ? 40000 : null);
    expect(verdi.frister).toEqual([
      registrert
        ? { fristId: 7, dager: 10, hverdager: 8, sats: 5000, verdi: 40000, ikkeVerdsatt: null }
        : {
            fristId: null,
            dager: 10,
            hverdager: null,
            sats: null,
            verdi: null,
            ikkeVerdsatt: 'ikke_registrert',
          },
    ]);
    s.send('BH', { type: 'brev', svar: [fristsvar] });

    // Samme fristtabell, saksliste og rapport for TE og BH etter godkjenningen.
    const u = s.u();
    const lest = fristtabellsvaret(tabell.frister, {
      ...forlengelseneISakene([{ sakId: SAK, u }]),
      ikkeForstaatt: [],
      sakskoder: new Map(),
    });
    expect(lest.frister[0]).toMatchObject({
      frist_id: 7,
      // EO-U77 punkt 1 og 2: dagene står ikke i en endringsordre.
      dato_etter_forlengelsene: '2026-10-31',
      forlengelser: [],
      ikke_tatt_med: registrert ? [{ sak_id: SAK, dager: 10, grunnlag: 'avtalt' }] : [],
    });
    const rad = { betegnelse: 'Overtakelse', dager: 10 };
    expect(sakslinjen(u).frist.krav?.frister).toEqual([rad]);
    const rapport = rapporten([{ sakId: SAK, lest: u.journal, u }], '2026-10-31');
    expect(rapport.koene[0]!.frist.krav?.frister).toEqual([{ ...rad, id: frist.id }]);
    expect(s.journal.find((r) => r.event_id === foerste.event_id)).toEqual(foer);
  }
);
