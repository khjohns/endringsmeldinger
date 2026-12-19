import { describe, expect, it } from 'vitest';
import startjournaler from '../../../../docs/domenetabell/brukerforlop/startjournaler.json';
import { FRISTTABELLEN } from '#kjerne/tester/kjoerer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { utledJournal } from '#kjerne/sakstyper/register.ts';
import { brevFor, brevfeltene, harTekst } from '../brevtekst.ts';
import { finn, kjoerBrukerforloep } from '#kjerne/tester/brukerforloep.ts';
import {
  DEMOMERKING,
  DEMOPROSJEKT,
  finnForloep,
  FORLOEP,
  lagDemosak,
  medGjeldendeRegelversjon,
  sakenFinnesVedPunktet,
} from '../demosak.ts';

/** Hver verdi med feltet `regelversjon` i `data`, i alle nivåer. */
function regelversjonene(data: unknown): unknown[] {
  if (Array.isArray(data)) return data.flatMap(regelversjonene);
  if (typeof data !== 'object' || data === null) return [];
  return Object.entries(data).flatMap(([felt, verdi]) =>
    felt === 'regelversjon' ? [verdi] : regelversjonene(verdi)
  );
}

describe('startjournalene i demoruta (#2116)', () => {
  it('en startjournal skrevet med en eldre regelversjon får gjeldende versjon i beslutningsgrunnlaget og aksepten', () => {
    const eldre = KJERNE.regler.versjon - 1;
    const journal = {
      svar: [{ beslutningsgrunnlag: { regelversjon: eldre, linje: 'regelversjon' } }],
      utsagn: [{ art: 'aksept', regelversjon: eldre }],
    };
    expect(medGjeldendeRegelversjon(journal)).toEqual({
      svar: [
        { beslutningsgrunnlag: { regelversjon: KJERNE.regler.versjon, linje: 'regelversjon' } },
      ],
      utsagn: [{ art: 'aksept', regelversjon: KJERNE.regler.versjon }],
    });
  });

  it('forløpene i demoruta har gjeldende regelversjon der startjournalene har en', () => {
    const iFila = regelversjonene(startjournaler);
    expect(iFila.length, 'forutsetning: fila har regelversjoner').toBeGreaterThan(0);
    const iDemoen = regelversjonene(FORLOEP);
    expect(iDemoen).toHaveLength(iFila.length);
    expect(new Set(iDemoen)).toEqual(new Set([KJERNE.regler.versjon]));
  });
});

describe('klokka i demoruta (BF-46 G-1, U-5)', () => {
  /** TE godtar byggherrens svar på fristkravet i demoen, med brevet brevkontrollen lager. */
  async function godtaFristsvaret(forloep: string, punkt: string) {
    const demosak = lagDemosak(finnForloep(forloep)!, punkt, 'TE');
    const saken = await demosak.hent(demosak.sakId, '');
    const journal = demosak.journal();
    const svar = utledJournal(journal, KJERNE).spor.frist.gjeldendeSvar!.id;
    const kommando = { type: 'aksept', spor: 'frist', svar, regelversjon: KJERNE.regler.versjon };
    const brev = brevFor(kommando, demosak.sakId, 'TE', saken.merking!, journal, KJERNE);
    if (!harTekst(brev)) throw new Error(`Brevkontrollen ga ingen tekst: ${JSON.stringify(brev)}`);
    const vist = brevfeltene(brev);
    await demosak.send(demosak.sakId, saken.versjon, '', { ...kommando, ...vist }, '');
    return { tekst: vist.brevtekst.join(' '), sendt: demosak.journal().at(-1)!.tidsstempel };
  }

  // Kilder: BF-46 U-5 og D-3, HF-U23 punkt 7.
  it('etter tiden_gaar lager brevkontrollen teksten med demoens dato, og sendingen godtar den', async () => {
    const { tekst, sendt } = await godtaFristsvaret('BF-46', 'te-etter-akseptfristen');
    expect(sendt.slice(0, 10)).toBe('2026-10-16');
    expect(tekst).toContain('Aksepten er sendt etter akseptfristen 15. oktober 2026');
  });

  // Kilder: BF-46 U-5 og D-3, HF-U23 punkt 2 og 7, LV-U2. Demoens dato er 1. oktober 2026, før
  // akseptfristen; nettleserens klokke er en annen dag.
  it('uten tiden_gaar bruker brevkontrollen demoens dato før akseptfristen, ikke nettleserens', async () => {
    const { tekst, sendt } = await godtaFristsvaret('BF-45', 'te-har-mottatt-svaret');
    expect(sendt.slice(0, 10)).toBe('2026-10-01');
    expect(tekst).toContain('godtar byggherrens svar');
    expect(tekst).not.toContain('etter akseptfristen');
  });
});

describe('fristtabellen i demoruta (#2691)', () => {
  it('demoen har fristtabellen fra kjøringen i minnet og saksruta, og en dato for hver frist i den', () => {
    expect(DEMOMERKING.kontraktsfrister).toEqual(FRISTTABELLEN);
    expect(DEMOMERKING.fristdatoer.map((d) => d.fristId)).toEqual(
      FRISTTABELLEN.map((f) => f.fristId)
    );
  });
});

describe('et forløp med flere saker i demoruta (#3057)', () => {
  const BF06B = finnForloep('BF-06B')!;
  const kode = (k: string) => BF06B.saker!.find((s) => s.kode === k)!;

  it('hver sak ved hvert kontrollpunkt har journalen kjøreren skriver dit', async () => {
    for (const p of BF06B.kontrollpunkter) {
      const { k } = await kjoerBrukerforloep(finn('BF-06B'), { til: p.id });
      for (const [koden, bane] of k.saker) {
        const sak = koden === 'KOE-17' ? undefined : kode(koden).sakId;
        const journal = medGjeldendeRegelversjon(await bane.journal());
        expect(lagDemosak(BF06B, p.id, 'TE', sak).journal(), `${p.id} ${koden}`).toEqual(journal);
      }
    }
  });

  it('saken som åpnes, har sin egen kode i merkingen', async () => {
    const eo = lagDemosak(BF06B, 'te-har-mottatt-endringsordren', 'TE', kode('EO-14').sakId);
    const sak = await eo.hent(eo.sakId, DEMOPROSJEKT);
    expect([sak.sakskode, sak.merking?.sakskode]).toEqual([
      { kode: 'eo', loepenummer: 14 },
      { kode: 'eo', loepenummer: 14 },
    ]);
    expect(eo.versjonVedPunktet).toBe(2);
  });

  it('«Knyttet til» finner sakene som finnes ved kontrollpunktet, og ikke EO-saken før den er sendt', async () => {
    const foer = lagDemosak(BF06B, 'bh-skal-sende-endringsordren', 'BH');
    expect(await foer.oppslag(kode('EO-14').sakId)).toBeNull();
    expect(await foer.oppslag(kode('KOE-18').sakId)).toEqual({
      sakId: kode('KOE-18').sakId,
      kode: 'KOE-18',
      tittel: 'Flytting av sjakt for heis B',
    });
    const etter = lagDemosak(BF06B, 'te-har-mottatt-endringsordren', 'TE');
    expect((await etter.oppslag(kode('EO-14').sakId))?.kode).toBe('EO-14');
    expect(await etter.oppslag('en-annen-sak')).toBeNull();
  });

  it('klokka i en sak går fra den siste raden i alle sakene', () => {
    const koe18 = lagDemosak(BF06B, 'te-har-mottatt-endringsordren', 'TE', kode('KOE-18').sakId);
    const siste = [BF06B.journal, ...BF06B.saker!.map((s) => s.journal)]
      .flat()
      .map((r) => r.tidsstempel)
      .sort()
      .at(-1);
    expect(koe18.klokke()).toBe(siste);
  });

  it('demoruta åpner en sak bare når den finnes ved kontrollpunktet', () => {
    const eo = kode('EO-14').sakId;
    expect(sakenFinnesVedPunktet(BF06B, 'bh-skal-sende-endringsordren', eo)).toBe(false);
    expect(sakenFinnesVedPunktet(BF06B, 'te-har-mottatt-endringsordren', eo)).toBe(true);
    expect(
      sakenFinnesVedPunktet(BF06B, 'bh-skal-sende-endringsordren', BF06B.journal[0].sak_id)
    ).toBe(true);
    expect(sakenFinnesVedPunktet(BF06B, 'bh-skal-sende-endringsordren', 'demo-annen-sak')).toBe(
      false
    );
  });

  it('eksempelforlengelsen i en sak utenfor forløpet står ikke i merkingen', async () => {
    const d = lagDemosak(BF06B, 'te-har-mottatt-endringsordren', 'TE');
    const { merking } = await d.hent(d.sakId, DEMOPROSJEKT);
    const fristdatoer = merking?.fristdatoer ?? [];
    expect(fristdatoer.length).toBe(DEMOMERKING.fristdatoer.length);
    expect(fristdatoer.flatMap((f) => f.forlengelser)).toEqual([]);
  });

  it('en sak forløpet ikke har, gir en feil', () => {
    expect(() => lagDemosak(BF06B, 'bh-skal-sende-endringsordren', 'BH', 'ukjent')).toThrow(
      /har ikke saken/
    );
  });
});
