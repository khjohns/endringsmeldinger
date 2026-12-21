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

/** Kjeden til og med EO-20, med journalene etter sakskoden. */
async function kjeden(forloep: Forloep = KJEDEN): Promise<Map<string, Journalrad[]>> {
  const bane = minnebane();
  const saker = (forloep.saker ?? []).map(({ kode, tittel }) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
  });
  const k = await kjoer({ ...forloep, kontroller: [] }, bane, { saker, til: TIL_EO_20 });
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
