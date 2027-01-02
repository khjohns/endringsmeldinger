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

const linjene = (journalene: ReadonlyMap<string, readonly Journalrad[]>, sak: string): string[] =>
  avsnittene(journalene.get(sak)!).flatMap((a) => a.split('\n'));

const bevissaken = (id: string): Forloep => MAALMODELL.forlop.find((f) => f.id === id)!;

/** Forløpet med feltene i `endret` i hver post i endringsordren i steg `TIL_EO_20`. */
const medSisteEndringsordre = (forloep: Forloep, endret: Record<string, unknown>): Forloep => ({
  ...forloep,
  steg: forloep.steg.map((s, i) =>
    i === TIL_EO_20 - 1
      ? { ...s, poster: (s.poster as Record<string, unknown>[]).map((p) => ({ ...p, ...endret })) }
      : s
  ),
});

describe('brevteksten for bestridelsen og erstatningen (#3175)', () => {
  it('brevet med påberopelsen meddeler utsagnet KOE-en bestrider, og brevet med endringsordren det står i (EO-U54, EO-U55)', async () => {
    const j = await kjeden();
    expect(avsnittene(j.get('KOE-20')!)).toContain(
      'Totalentreprenøren bestrider post V1 i endringsordre EO-14, sendt i brev K201-EO-014-01 av 20. september 2026.'
    );
  });

  it('posten som erstatter, sier hva den erstatter, hva den blir og forskjellen (EO-U57, EO-U73 ledd 2)', async () => {
    const linjer = linjene(await kjeden(), 'EO-20');
    expect(linjer).toContain(
      'Posten erstatter V1 i endringsordre EO-14. Totalentreprenøren bestrider det i sak KOE-20.'
    );
    expect(linjer).toContain(
      'Posten blir 240\u00a0000\u00a0kr. Det er 60\u00a0000\u00a0kr mer enn før.'
    );
  });

  it('posten som erstatter med en annen oppgjørsform, sier hva den erstatter, men ikke forskjellen (EO-U57, EO-U60)', async () => {
    const linjer = linjene(
      await kjeden(medSisteEndringsordre(KJEDEN, { oppgjoersform: 'enhetspriser' })),
      'EO-20'
    );
    expect(linjer).toContain(
      'Posten erstatter V1 i endringsordre EO-14. Totalentreprenøren bestrider det i sak KOE-20.'
    );
    expect(linjer.join('\n')).not.toContain('enn før');
  });

  it('posten om fristen som erstatter, sier dagene per frist og forskjellen (EO-U73 ledd 2)', async () => {
    const forloep = bevissaken('F-3175-K7');
    expect(linjene(await kjeden(forloep, forloep.steg.length), 'EO-30')).toContain(
      'Fristforlengelsen blir 25 dager for frist 2 Overtakelse. Det er 5 dager mer enn før.'
    );
  });

  describe('det samlede oppgjøret når flere poster erstatter (EO-U61, EO-U73 ledd 2)', () => {
    /** Det brevet med EO-2, siste steg i bevis-saken, sier at postene blir. */
    const blir = async (id: string) =>
      linjene(await kjeden(bevissaken(id), bevissaken(id).steg.length), 'EO-2').filter((a) =>
        / (blir|står som før)/.test(a)
      );

    it('to poster på 160 000 og 70 000 kr erstatter V1 på 180 000 kr (F-3175-K3)', async () => {
      expect(await blir('F-3175-K3')).toEqual([
        'Det samlede oppgjøret for V1 i endringsordre EO-1 blir 230\u00a0000\u00a0kr. Det er 50\u00a0000\u00a0kr mer enn før.',
      ]);
    });

    it('en post på 160 000 kr og et avslag mot V1 på 180 000 kr: posten blir 20 000 kr mindre, og brevet sier ikke at V1 står (F-3175-K8)', async () => {
      expect(await blir('F-3175-K8')).toEqual([
        'Posten blir 160\u00a0000\u00a0kr. Det er 20\u00a0000\u00a0kr mindre enn før.',
      ]);
    });

    it('en post uten samlet beløp gir ikke noe samlet oppgjør (F-3175-K9)', async () => {
      expect(await blir('F-3175-K9')).toEqual([]);
    });

    it('V7 erstatter V1 og V2, og V8 erstatter V2: 210 000 mot 180 000 kr (F-3175-K10)', async () => {
      expect(await blir('F-3175-K10')).toEqual([
        'Det samlede oppgjøret for V1 i endringsordre EO-1 og V2 i endringsordre EO-1 blir 210\u00a0000\u00a0kr. Det er 30\u00a0000\u00a0kr mer enn før.',
      ]);
    });
  });

  describe('endringsordren som gjør opp et bestridt fradrag på 100 000 kr (EO-U63, EO-U73)', () => {
    const fradraget = bevissaken('F-3175-4');
    const eo41 = async (forloep: Forloep) => linjene(await kjeden(forloep), 'EO-41');

    it.each([
      [
        100_000,
        'Fradraget blir 100\u00a0000\u00a0kr. Det er det samme som før, og ikke et nytt fradrag.',
      ],
      [70_000, 'Fradraget blir 70\u00a0000\u00a0kr. Det er 30\u00a0000\u00a0kr mindre enn før.'],
      [120_000, 'Fradraget blir 120\u00a0000\u00a0kr. Det er 20\u00a0000\u00a0kr større enn før.'],
    ])('et nytt fradrag på %i kr sier hva det blir og forskjellen', async (beloep, setningen) => {
      expect(await eo41(medSisteEndringsordre(fradraget, { beloep: -beloep }))).toContain(
        setningen
      );
    });

    it('et avslag sier at fradraget står', async () => {
      const linjer = await eo41({
        ...fradraget,
        steg: fradraget.steg.map((s, i) =>
          i === TIL_EO_20 - 1
            ? { ...s, poster: undefined, avslag: [{ navn: 'A8', gjelder: 'K7-v#P1' }] }
            : s
        ),
      });
      expect(linjer).toContain('V2 i endringsordre EO-40 står som før.');
    });
  });

  describe('kravet og svaret på det mot postene som står (EO-U73 ledd 1 og 2)', () => {
    const post = (navn: string, beloep: number | null, mer = {}) => ({
      spor: 'vederlag',
      gjelder: [],
      oppgjoersform: 'tilbud',
      omtale: `Arbeidet i ${navn}.`,
      navn,
      ...(beloep === null ? {} : { beloep }),
      ...mer,
    });
    const v1 = post('V1', 180_000);
    const f1 = {
      spor: 'frist',
      gjelder: [],
      frister: [{ frist_id: 1, dager: 20 }],
      omtale: 'Arbeidet i F1.',
      navn: 'F1',
    };
    const utstedt = (sak: string, omfatter: string[], poster: object[]) => ({
      handling: 'utstede_endringsordre',
      sak,
      sakstittel: `Endringsordren ${sak}`,
      omfatter,
      beskrivelse: 'Endringen byggherren pålegger.',
      poster,
    });
    const bestridelsen = (utsagn: string[]) => ({
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'forhold',
      navn: 'K2-g',
      underkategori: 'endringsordre',
      bestrider: { sak: 'EO-1', utsagn },
    });
    const vederlaget = (...kravposter: object[]) => ({ spor: 'vederlag', kravposter });
    const fristkravet = { spor: 'frist', frister: [{ frist_id: 1, dager: 40 }] };
    const dagene = (dager: number) => ({
      spor: 'frist',
      varsel_i_tide: true,
      spesifisering_i_tide: true,
      hindring: true,
      dager,
    });

    it('to fristposter som erstatter den samme posten, har én setning per frist, med summen av dagene (EO-U59 regel 8)', async () => {
      const frist = (fristId: number, dager: number) => ({ frist_id: fristId, dager });
      const steg = [
        utstedt('EO-1', [], [{ ...f1, frister: [frist(1, 20), frist(2, 5)] }]),
        bestridelsen(['F1']),
        {
          handling: 'krav',
          sak: 'KOE-2',
          navn: 'K2-x',
          spor: 'frist',
          frister: [frist(1, 40)],
        },
        utstedt(
          'EO-2',
          ['KOE-2'],
          [
            { ...f1, navn: 'F2', gjelder: ['K2-x'], frister: [frist(1, 25)] },
            { ...f1, navn: 'F3', erstatter: ['F1'], frister: [frist(1, 10), frist(2, 5)] },
          ]
        ),
      ] as Forloep['steg'];
      const saker = ['EO-1', 'KOE-2', 'EO-2'].map((kode) => ({ kode, tittel: `Saken ${kode}` }));
      const linjer = linjene(await kjeden({ ...KJEDEN, saker, steg }, steg.length), 'EO-2');
      const setning = (dager: number, navn: string, forskjellen: string) =>
        `Det samlede oppgjøret for F1 i endringsordre EO-1 blir ${dager} dager for frist ${navn}. ${forskjellen}`;
      expect(linjer.filter((l) => / blir /.test(l))).toEqual([
        setning(35, '2 Overtakelse', 'Det er 15 dager mer enn før.'),
        setning(5, '3 Mekanisk ferdigstillelse', 'Det er det samme som før.'),
      ]);
    });

    it('kravposten uten beløp sier hvilken av de bestridte postene den gjelder (EO-U75)', async () => {
      const regning = { oppgjoersform: 'regningsarbeid' };
      const steg = [
        utstedt('EO-1', [], [v1, post('V2', 50_000)]),
        bestridelsen(['V1', 'V2']),
        {
          handling: 'krav',
          sak: 'KOE-2',
          navn: 'K2-x',
          ...vederlaget({ bestrider: 'V1', ...regning }, { bestrider: 'V2', ...regning }),
        },
      ] as Forloep['steg'];
      const saker = ['EO-1', 'KOE-2'].map((kode) => ({ kode, tittel: `Saken ${kode}` }));
      const teksten = linjene(await kjeden({ ...KJEDEN, saker, steg }, steg.length), 'KOE-2').join(
        '\n'
      );
      expect(teksten).toMatch(
        /P1[^]*Gjelder\s+V1 i endringsordre EO-1[^]*P2[^]*Gjelder\s+V2 i endringsordre EO-1/
      );
    });

    /** Setningene i kravet og svaret i KOE-2, som bestrider `poster` i EO-1. */
    const setningene = async (poster: { navn: string }[], krav: object, svar: object) => {
      const steg = [
        utstedt('EO-1', [], poster),
        bestridelsen(poster.map((p) => p.navn)),
        { handling: 'krav', sak: 'KOE-2', navn: 'K2-x', ...krav },
        {
          handling: 'brev',
          sak: 'KOE-2',
          navn: 'S2',
          svar: [
            { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' },
            { navn: 'S2-x', ...svar },
          ],
        },
      ] as Forloep['steg'];
      const saker = ['EO-1', 'KOE-2'].map((kode) => ({ kode, tittel: `Saken ${kode}` }));
      const linjer = linjene(await kjeden({ ...KJEDEN, saker, steg }, steg.length), 'KOE-2');
      return linjer.filter((l) => /^Med .+ blir | står som før\.$/.test(l));
    };

    const kravetsSetning =
      'Med kravet blir V1 i endringsordre EO-1 300\u00a0000\u00a0kr. Det er 120\u00a0000\u00a0kr mer enn før.';

    it.each([
      ['avslag', { vurdering: 'avslaatt' }, 'V1 i endringsordre EO-1 står som før.'],
      [
        '240 000 kr',
        { vurdering: 'delvis', godkjent_belop: 240_000 },
        'Med byggherrens svar blir V1 i endringsordre EO-1 240\u00a0000\u00a0kr. Det er 60\u00a0000\u00a0kr mer enn før.',
      ],
      [
        'at posten skal bli 0 kr',
        { vurdering: 'delvis', godkjent_belop: 0, blir_null: true },
        'Med byggherrens svar blir V1 i endringsordre EO-1 0\u00a0kr. Det er 180\u00a0000\u00a0kr mindre enn før.',
      ],
    ])('krav på 300 000 kr mot V1 på 180 000 kr, og svaret er %s', async (_, svar, setningen) => {
      expect(
        await setningene([v1], vederlaget({ belop: 300_000 }), { spor: 'vederlag', ...svar })
      ).toEqual([kravetsSetning, setningen]);
    });

    it('krav på 40 000 kr mot et fradrag på 100 000 kr er det som kommer i tillegg (EO-U58)', async () => {
      const svar = { spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 20_000 };
      expect(await setningene([post('V1', -100_000)], vederlaget({ belop: 40_000 }), svar)).toEqual(
        [
          'Med kravet blir fradraget i V1 i endringsordre EO-1 60\u00a0000\u00a0kr. Det er 40\u00a0000\u00a0kr mindre enn før.',
          'Med byggherrens svar blir fradraget i V1 i endringsordre EO-1 80\u00a0000\u00a0kr. Det er 20\u00a0000\u00a0kr mindre enn før.',
        ]
      );
    });

    it.each([
      ['F1', 'F2', 'F2 i endringsordre EO-1 står som før.'],
      [
        'F1',
        null,
        'Med byggherrens svar blir fristforlengelsen 5 dager for frist 3 Mekanisk ferdigstillelse. Det er det samme som før.',
      ],
    ])(
      'kravet om den ene fristen er avslått, og dagene i %s og %s står (EO-U73 ledd 1)',
      async (_, egenPost, siste) => {
        const frist = (fristId: number, dager: number) => ({ frist_id: fristId, dager });
        const poster = egenPost
          ? [f1, { ...f1, navn: egenPost, frister: [frist(2, 5)] }]
          : [{ ...f1, frister: [frist(1, 20), frist(2, 5)] }];
        const krav = { spor: 'frist', frister: [frist(1, 40), frist(2, 10)] };
        const svar = { ...dagene(0), frister: [{ dager: 30 }, { dager: 0 }] };
        expect((await setningene(poster, krav, svar)).slice(-2)).toEqual([
          'Med byggherrens svar blir fristforlengelsen 30 dager for frist 2 Overtakelse. Det er 10 dager mer enn før.',
          siste,
        ]);
      }
    );

    it('kravet om den ene fristen er trukket, og brevet med trekket sier at endringsordren ikke endres (EO-U84, EO-U97)', async () => {
      const frist = (fristId: number, dager: number) => ({ frist_id: fristId, dager });
      const krav = { handling: 'krav', sak: 'KOE-2', spor: 'frist' };
      const steg = [
        utstedt('EO-1', [], [f1, { ...f1, navn: 'F2', frister: [frist(2, 5)] }]),
        bestridelsen(['F1', 'F2']),
        { ...krav, navn: 'K2-f', frister: [frist(1, 40), frist(2, 10)] },
        { ...krav, navn: 'K2-f2', frister: [frist(2, 12)], trekker: ['Overtakelse'] },
        { ...krav, navn: 'K2-f3', frister: [frist(2, 13)] },
        {
          handling: 'brev',
          sak: 'KOE-2',
          navn: 'S2',
          svar: [
            { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' },
            { navn: 'S2-x', ...dagene(0), frister: [{ dager: 8 }] },
          ],
        },
      ] as Forloep['steg'];
      const saker = ['EO-1', 'KOE-2'].map((kode) => ({ kode, tittel: `Saken ${kode}` }));
      const linjer = linjene(await kjeden({ ...KJEDEN, saker, steg }, steg.length), 'KOE-2');
      expect(linjer.filter((l) => /trekker kravet|^Med .+ blir /.test(l)).slice(-4)).toEqual([
        'Frist 2 Overtakelse: Totalentreprenøren trekker kravet om forlengelse av fristen, fremsatt i brev 2 av 20. september 2026. Trekket endrer ikke fristforlengelsen i endringsordren.',
        'Med kravet blir fristforlengelsen i F2 i endringsordre EO-1 12 dager for frist 3 Mekanisk ferdigstillelse. Det er 7 dager mer enn før.',
        // Det neste brevet sier ikke noe om fristen: Posten kan være gjort opp i en annen sak.
        'Med kravet blir fristforlengelsen i F2 i endringsordre EO-1 13 dager for frist 3 Mekanisk ferdigstillelse. Det er 8 dager mer enn før.',
        'Med byggherrens svar blir fristforlengelsen i F2 i endringsordre EO-1 8 dager for frist 3 Mekanisk ferdigstillelse. Det er 3 dager mer enn før.',
      ]);
    });

    it('to poster får hver sin setning, og posten der kravet er avslått, står (EO-U75)', async () => {
      const kravposter = [
        { belop: 300_000, bestrider: 'V1' },
        { belop: 80_000, bestrider: 'V2' },
      ];
      const svar = {
        spor: 'vederlag',
        kravposter: [
          { post: 'P1', vurdering: 'godkjent' },
          { post: 'P2', vurdering: 'avslaatt' },
        ],
      };
      expect(await setningene([v1, post('V2', 50_000)], vederlaget(...kravposter), svar)).toEqual([
        kravetsSetning,
        'Med kravet blir V2 i endringsordre EO-1 80\u00a0000\u00a0kr. Det er 30\u00a0000\u00a0kr mer enn før.',
        'Med byggherrens svar blir V1 i endringsordre EO-1 300\u00a0000\u00a0kr. Det er 120\u00a0000\u00a0kr mer enn før.',
        'V2 i endringsordre EO-1 står som før.',
      ]);
    });

    it('en post på regningsarbeid har ikke noe beløp å regne fra, og står når kravet avslås', async () => {
      const uten = post('V1', null, { oppgjoersform: 'regningsarbeid' });
      expect(
        await setningene([uten], vederlaget({ belop: 90_000 }), {
          spor: 'vederlag',
          vurdering: 'avslaatt',
        })
      ).toEqual(['V1 i endringsordre EO-1 står som før.']);
    });

    it('et svar som avslår prinsipalt og godkjenner 250 000 kr subsidiært, sier at posten står (KA-U88)', async () => {
      const svar = {
        spor: 'vederlag',
        produktivitet: {
          varslet_i_tide: false,
          begrenset_belop: 0,
          vurdering: 'delvis',
          godkjent_belop: 250_000,
        },
      };
      expect(
        await setningene(
          [{ ...v1, saerskilt: 'produktivitet' } as typeof v1],
          { spor: 'vederlag', produktivitet: 300_000 },
          svar
        )
      ).toEqual([kravetsSetning, 'V1 i endringsordre EO-1 står som før.']);
    });

    it.each([
      [
        30,
        'Med byggherrens svar blir fristforlengelsen 30 dager for frist 2 Overtakelse. Det er 10 dager mer enn før.',
      ],
      [0, 'F1 i endringsordre EO-1 står som før.'],
    ])('krav på 40 dager mot F1 på 20 dager, og svaret er %i dager', async (dager, setningen) => {
      expect(await setningene([f1], fristkravet, dagene(dager))).toEqual([
        'Med kravet blir fristforlengelsen 40 dager for frist 2 Overtakelse. Det er 20 dager mer enn før.',
        setningen,
      ]);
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
