/**
 * Brevteksten for bestridelsen og erstatningen (#3175), og at EO-saken ikke er forstått med en
 * bestridelse av et utsagn den ikke har. Kjeden er bevis-saken F-3175-1: EO-14 har V1 på
 * 180 000 kr, KOE-20 bestrider V1, og EO-20 erstatter V1 med en post på 240 000 kr.
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, MAALMODELL, type Forloep } from './kjoerer.ts';

const KJEDEN = MAALMODELL.forlop.find((f) => f.id === 'F-3175-1')!;
/** Steget der EO-20 sendes, og stegene før det. */
const TIL_EO_20 = 6;

/** Kjeden til og med steget `til`, med journalene etter sakskoden. */
async function kjeden(
  forloep: Forloep = KJEDEN,
  til = TIL_EO_20
): Promise<Map<string, Journalrad[]>> {
  const bane = minnebane();
  const saker = (forloep.saker ?? []).map(({ kode, tittel }) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
  });
  const k = await kjoer({ ...forloep, kontroller: [] }, bane, { saker, til });
  const journalene = [await bane.journal(), ...(await Promise.all(saker.map((s) => s.journal())))];
  return new Map(
    [...k.saker].map(([kode, x]) => [
      kode,
      journalene.find((j) => j.some((r) => r.sak_id === x.sakId)) ?? [],
    ])
  );
}

/** Den låste teksten i brevene i journalen, avsnitt for avsnitt. */
const avsnittene = (journal: readonly Journalrad[]): string[] =>
  journal.flatMap((r) =>
    ((r.data.brevtekst ?? []) as { laast?: string }[]).flatMap((a) => (a.laast ? [a.laast] : []))
  );

describe('brevteksten for bestridelsen og erstatningen (#3175)', () => {
  it('brevet med påberopelsen meddeler utsagnet KOE-en bestrider, og brevet med endringsordren det står i (EO-U54, EO-U55)', async () => {
    const j = await kjeden();
    expect(avsnittene(j.get('KOE-20')!)).toContain(
      'Totalentreprenøren bestrider post V1 i endringsordre EO-14, sendt i brev K201-EO-014-01 av 20. september 2026.'
    );
  });

  it('posten som erstatter, sier hva den erstatter og tillegget mot det (EO-U57)', async () => {
    const tekst = avsnittene((await kjeden()).get('EO-20')!).join('\n');
    expect(tekst).toContain(
      'Posten erstatter V1 i endringsordre EO-14, som totalentreprenøren bestrider i sak KOE-20.'
    );
    expect(tekst).toContain('Tillegget mot det posten erstatter, er 60\u00a0000\u00a0kr.');
  });

  it('posten som erstatter med en annen oppgjørsform, sier hva den erstatter, men ikke noe tillegg (EO-U57, EO-U60)', async () => {
    const steg = KJEDEN.steg.map((s, i) =>
      i === TIL_EO_20 - 1 && s.handling === 'utstede_endringsordre'
        ? {
            ...s,
            poster: (s.poster as Record<string, unknown>[]).map((p) => ({
              ...p,
              oppgjoersform: 'enhetspriser',
            })),
          }
        : s
    );
    const tekst = avsnittene((await kjeden({ ...KJEDEN, steg })).get('EO-20')!).join('\n');
    expect(tekst).toContain(
      'Posten erstatter V1 i endringsordre EO-14, som totalentreprenøren bestrider i sak KOE-20.'
    );
    expect(tekst).not.toContain('Tillegget');
  });

  describe('tillegget for gruppen når flere poster eller avslag erstatter (EO-U61)', () => {
    /** Linjene i brevet med EO-2, siste steg i bevis-saken. */
    const eo2 = async (id: string) => {
      const forloep = MAALMODELL.forlop.find((f) => f.id === id)!;
      return avsnittene((await kjeden(forloep, forloep.steg.length)).get('EO-2')!).flatMap((a) =>
        a.split('\n')
      );
    };

    it('to poster på 160 000 og 70 000 kr som erstatter V1 på 180 000 kr, gir ett tillegg på 50 000 kr for gruppen (F-3175-K3)', async () => {
      const tekst = await eo2('F-3175-K3');
      expect(tekst.filter((a) => a.startsWith('Tillegget'))).toEqual([
        'Tillegget samlet for det som erstatter V1 i endringsordre EO-1, er 50\u00a0000\u00a0kr.',
      ]);
    });

    it('et avslag i gruppen teller 0 kr: en post på 160 000 kr og et avslag mot V1 på 180 000 kr gir −20 000 kr (F-3175-K8)', async () => {
      const tekst = await eo2('F-3175-K8');
      expect(tekst.filter((a) => a.startsWith('Tillegget'))).toEqual([
        'Tillegget samlet for det som erstatter V1 i endringsordre EO-1, er −20\u00a0000\u00a0kr.',
      ]);
    });

    it('en post uten samlet beløp i gruppen gir ikke noe tillegg (F-3175-K9)', async () => {
      const tekst = (await eo2('F-3175-K9')).join('\n');
      expect(tekst).toContain(
        'Posten erstatter V1 i endringsordre EO-1, som totalentreprenøren bestrider i sak KOE-2.'
      );
      expect(tekst).not.toContain('Tillegget');
    });

    it('grupper som overlapper, slås sammen: V7 erstatter V1 og V2, V8 erstatter V2, og tillegget er 210 000 mot 180 000 kr (F-3175-K10)', async () => {
      const tekst = await eo2('F-3175-K10');
      expect(tekst.filter((a) => a.startsWith('Tillegget'))).toEqual([
        'Tillegget samlet for det som erstatter V1 i endringsordre EO-1 og V2 i endringsordre EO-1, er 30\u00a0000\u00a0kr.',
      ]);
    });
  });

  describe('fradraget som erstatter et bestridt fradrag (KF-5 A i #3175)', () => {
    const FRADRAGET = MAALMODELL.forlop.find((f) => f.id === 'F-3175-4')!;
    /** Linjene i brevet med EO-41 når fradraget som erstatter, har `beloep`. */
    const eo41 = async (beloep: number) => {
      const steg = FRADRAGET.steg.map((s, i) =>
        i === 5 && s.handling === 'utstede_endringsordre'
          ? {
              ...s,
              poster: (s.poster as Record<string, unknown>[]).map((p) => ({ ...p, beloep })),
            }
          : s
      );
      return avsnittene(
        (await kjeden({ ...FRADRAGET, steg }, FRADRAGET.steg.length)).get('EO-41')!
      ).flatMap((a) => a.split('\n'));
    };

    it('et fradrag med samme beløp som det bestridte, sier at fradraget står og ikke er et nytt fradrag', async () => {
      const linjer = await eo41(-100000);
      expect(linjer).toContain(
        'Fradraget i V2 i endringsordre EO-40 står. Dette er ikke et nytt fradrag.'
      );
      expect(linjer).toContain('Tillegget mot det posten erstatter, er 0\u00a0kr.');
    });

    it('et fradrag med et annet beløp sier ikke at fradraget står', async () => {
      const linjer = await eo41(-70000);
      expect(linjer.join('\n')).not.toContain('står.');
      expect(linjer).toContain('Tillegget mot det posten erstatter, er 30\u00a0000\u00a0kr.');
    });
  });

  it('EO-saken er ikke forstått når henvisningsraden bestrider et utsagn som ikke er en post eller et avslag i endringsordren (MM-U2)', async () => {
    const journal = (await kjeden()).get('EO-14')!;
    const forstaatt = (rader: Journalrad[]) =>
      utled(lesJournal(rader, KJERNE.leserformat), KJERNE.regler).forstaatt;
    expect(forstaatt(journal)).toBe(true);
    const ukjent = journal.map((r) =>
      r.event_type === 'henvisning_fra_sak' && r.data.art === 'bestridt_i_krav_om_endringsordre'
        ? { ...r, data: { ...r.data, utsagn: ['00000000-0000-4000-8000-000000000000'] } }
        : r
    );
    expect(ukjent).not.toEqual(journal);
    expect(forstaatt(ukjent)).toBe(false);
  });

  it('en ny endringsordre som erstatter et utsagn i en EO-sak kjernen ikke forstår, avvises (MM-U2)', async () => {
    const bane = minnebane();
    const saker = (KJEDEN.saker ?? []).map(({ kode, tittel }) => {
      const sakskode = sakskodeFra(kode);
      return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
    });
    const k = await kjoer({ ...KJEDEN, kontroller: [] }, bane, { saker, til: TIL_EO_20 - 1 });
    const eo14 = k.saker.get('EO-14')!.sakId;
    const eoBane = saker.find((s) => s.sakId === eo14)!;
    const journal = await eoBane.journal();
    const siste = journal.at(-1)!;
    await eoBane.skriv(
      [
        {
          ...siste,
          event_id: '00000000-0000-4000-8000-000000000001',
          event_type: 'hendelse_fra_en_nyere_versjon',
          versjon: siste.versjon + 1,
          data: {},
        },
      ],
      siste.versjon
    );
    const utfall = await k.send(KJEDEN.steg[TIL_EO_20 - 1]);
    expect(utfall?.godtatt).toBe(false);
    expect(utfall && !utfall.godtatt && utfall.avvisning.regel).toBe('SAK_IKKE_FORSTAATT');
  });
});
